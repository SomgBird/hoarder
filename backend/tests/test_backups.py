from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from hashlib import sha256
from io import BytesIO
import json
import multiprocessing
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Event
import unittest
from unittest.mock import patch
from uuid import uuid4
from zipfile import ZipFile, ZipInfo

from PIL import Image

from app.backup import recovery
from app.backup.service import RESERVE_BYTES
from app.main import app
from app.media import remove_unused_images
from app.storage import CollectionAccess, own_collection
from test_articles import open_collection
from test_item_layouts import default_blocks


INTERRUPTED_EXIT_CODE = 71


@contextmanager
def interrupt_after_rename(step, *, matching=None):
    # Exit in the child without unwinding the installer's exception handlers.
    replace = Path.replace
    remaining = step

    def interrupt_after_replace(source, target):
        nonlocal remaining
        result = replace(source, target)
        if matching is not None and not matching(source, target):
            return result
        remaining -= 1
        if remaining == 0:
            os._exit(INTERRUPTED_EXIT_CODE)
        return result

    with patch.object(Path, "replace", interrupt_after_replace):
        yield


def interrupt_install(root, preview, destination, step):
    with own_collection(root), interrupt_after_rename(step):
        recovery.install(root, CollectionAccess(), preview["token"], preview["mode"], destination=destination)


def status(client, preview):
    response = client.post("/backups/status", json={"token": preview["token"]})
    response.raise_for_status()
    return response.json()


def export(client, mode):
    response = client.post(f"/backups/export/{mode}")
    if response.status_code != 200:
        raise AssertionError(response.text)
    result = client.get("/backups/download/" + response.json()["token"])
    if result.status_code != 200:
        raise AssertionError(result.text)
    return result.content


def upload(client, archive):
    return client.post("/backups/preview", content=archive, headers={"Content-Type": "application/zip"})


def apply(client, preview, *, accept=False):
    return client.post("/backups/restore", json={"token": preview["token"], "acknowledge": accept})


def item(client, **fields):
    response = client.post("/items/", json={"titles": [{"title_text": "Album", "language_code": "en"}],
                                           "details": {"type_name": "game"}, **fields})
    if response.status_code != 201:
        raise AssertionError(response.text)
    return response.json()


class BackupTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.media = self.root / "media"
        self.work = self.root / ".hoarder-backup"
        self.enterContext(patch("app.media.MEDIA_DIR", self.media))
        self.enterContext(patch("app.media.COVERS_DIR", self.media / "covers"))

    def test_import_has_no_side_effects_and_cli_cannot_reset_an_open_collection(self):
        root = self.root / "独立 collection"
        options = dict(env={**os.environ, "HOARDER_DATA_DIR": str(root)}, capture_output=True)
        subprocess.run([sys.executable, "-c", "import app.main"], check=True, **options)
        self.assertFalse(root.exists())
        command = [sys.executable, "-m", "app.db.seed"]
        subprocess.run(command, check=True, **options)
        original = (root / "collection.db").read_bytes()
        with own_collection(root):
            result = subprocess.run([*command, "--reset"], **options)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b"Cannot lock", result.stderr)
        self.assertEqual((root / "collection.db").read_bytes(), original)

    def test_empty_scopes_have_exact_payload_hashes_and_restore(self):
        with open_collection(self.db) as client:
            for mode in ("full", "database", "media"):
                archive = export(client, mode)
                with ZipFile(BytesIO(archive)) as content:
                    manifest = json.loads(content.read("manifest.json"))
                    self.assertEqual(manifest["mode"], mode)
                    payload = [] if mode == "media" else ["collection.db"]
                    self.assertCountEqual(content.namelist(), ["manifest.json", *payload])
                    for member in manifest["files"]:
                        data = content.read(member["path"])
                        self.assertEqual(len(data), member["size"])
                        self.assertEqual(sha256(data).hexdigest(), member["sha256"])
                preview = upload(client, archive).json()
                self.assertEqual(apply(client, preview).status_code, 200)

    def test_upgraded_full_restore_preserves_shared_media_layout_retries_and_retired_numbers(self):
        with closing(sqlite3.connect(self.db)) as connection:
            connection.executescript("""
                CREATE TABLE article (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, request_id CHAR(32) UNIQUE);
                CREATE TABLE article_block (id INTEGER PRIMARY KEY, article_id INTEGER REFERENCES article(id),
                    position INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, UNIQUE(article_id, position));
                INSERT INTO article VALUES (5, 'Old article', '0123456789abcdef0123456789abcdef');
                INSERT INTO article_block VALUES (8, 5, 0, 'text', 'Old text');
            """)
        with open_collection(self.db) as client:
            photo = self.media / "保存" / "game #1.png"
            photo.parent.mkdir()
            photo.write_bytes(b"original")
            path = "/media/%E4%BF%9D%E5%AD%98/game%20%231.png"
            blocks = [*default_blocks(), {"id": str(uuid4()), "kind": "gallery", "column": "main",
                                          "entries": [{"path": path, "caption": "Photo"}]}]
            record = item(client, cover_image_path=path, page_layout={"theme": "paper", "blocks": blocks})
            address = f"/items/{record['id']}"
            retired = item(client)["id"]
            client.delete(f"/items/{retired}")
            draft = {"notes": "Kept", "request_id": str(uuid4())}
            client.post(address + "/copies", json=draft)
            other = client.post(address + "/copies", json={"request_id": str(uuid4())}).json()
            removed = other["owned_copies"][-1]["id"]
            client.delete(f"{address}/copies/{removed}")
            saved = client.get(address).json()
            archive = export(client, "full")
        destination = self.root / "fresh" / "collection.db"
        with open_collection(destination) as client:
            old_generation = client.get("/articles/").headers["X-Hoarder-Generation"]
            preview = upload(client, archive).json()
            self.assertEqual(preview["missing"], [])
            result = apply(client, preview)
            self.assertEqual(result.status_code, 200, result.text)
            self.assertEqual(client.delete(address, headers={"X-Hoarder-Generation": old_generation}).status_code, 409)
        with open_collection(destination) as client:
            self.assertEqual(client.get("/articles/5").json()["blocks"][0]["id"], 8)
            self.assertEqual(client.get(address).json(), saved)
            self.assertEqual((destination.parent / photo.relative_to(self.root)).read_bytes(), b"original")
            self.assertEqual(client.post(address + "/copies", json=draft).json(), saved)
            created = client.post(address + "/copies", json={"request_id": str(uuid4())}).json()
            self.assertGreater(created["owned_copies"][-1]["id"], removed)
            new_id = item(client)["id"]
            self.assertGreater(new_id, retired)
            self.assertEqual(apply(client, preview).json(), result.json())
            self.assertEqual(client.get(f"/items/{new_id}").status_code, 200)

    def test_partial_restores_to_empty_installations_do_not_invent_records_or_photos(self):
        with open_collection(self.db) as client:
            (self.media / "original.jpg").write_bytes(b"original")
            saved = item(client, cover_image_path="/media/original.jpg")
            database = export(client, "database")
            media = export(client, "media")

        with open_collection(self.root / "records" / "collection.db") as client:
            preview = upload(client, database).json()
            self.assertEqual(preview["missing"], ["media/original.jpg"])
            self.assertEqual(apply(client, preview).json()["code"], "review_media")
            self.assertEqual(apply(client, preview, accept=True).status_code, 200)
            self.assertEqual(client.get("/items/1").json(), saved)
            self.assertFalse((self.root / "records/media/original.jpg").exists())

        with open_collection(self.root / "photos" / "collection.db") as client:
            preview = upload(client, media).json()
            self.assertEqual(preview["missing"], [])
            self.assertEqual(apply(client, preview).status_code, 200)
            self.assertEqual((self.root / "photos/media/original.jpg").read_bytes(), b"original")
            self.assertEqual(client.get("/items/1").status_code, 404)

    def test_partial_restore_requires_review_and_keeps_other_component_bytes(self):
        with open_collection(self.db) as client:
            photo = self.media / "cover.jpg"
            photo.write_bytes(b"original")
            record = item(client, cover_image_path="/media/cover.jpg")
            database = export(client, "database")
            media = export(client, "media")
            photo.write_bytes(b"changed")
            client.delete(f"/items/{record['id']}")
            preview = upload(client, database).json()
            self.assertEqual(preview["conflicts"], ["media/cover.jpg"])
            self.assertEqual(apply(client, preview).status_code, 409)
            self.assertEqual(apply(client, preview, accept=True).status_code, 200)
            self.assertEqual(photo.read_bytes(), b"changed")
            newer = self.media / "new.jpg"
            newer.write_bytes(b"added")
            item(client, cover_image_path="/media/new.jpg")
            before = self.db.read_bytes()
            preview = upload(client, media).json()
            self.assertEqual(preview["removed"], ["media/new.jpg"])
            self.assertEqual(preview["missing"], ["media/new.jpg"])
            self.assertEqual(preview["conflicts"], ["media/cover.jpg"])
            self.assertEqual(apply(client, preview, accept=True).status_code, 200)
            self.assertEqual(self.db.read_bytes(), before)
            self.assertFalse(newer.exists())
            self.assertEqual(photo.read_bytes(), b"original")
            self.assertEqual(client.post("/backups/export/full").status_code, 400)

    def test_cancel_expiry_and_collection_edits_invalidate_confirmation(self):
        with open_collection(self.db) as client:
            archive = export(client, "full")
            preview = upload(client, archive).json()
            client.delete("/backups/preview/" + preview["token"])
            self.assertEqual(apply(client, preview).status_code, 409)
            preview = upload(client, archive).json()
            with patch("app.backup.service.monotonic", return_value=float("inf")):
                self.assertEqual(apply(client, preview).status_code, 409)
            preview = upload(client, archive).json()
            saved = item(client)
            self.assertEqual(apply(client, preview).json()["code"], "preview_stale")
            self.assertEqual(client.get(f"/items/{saved['id']}").json(), saved)
            preview = upload(client, archive).json()
            (self.media / "new.jpg").write_bytes(b"new")
            self.assertEqual(apply(client, preview).json()["code"], "preview_stale")

    def test_untrusted_archives_fail_before_mutation(self):
        with open_collection(self.db) as client:
            photo = self.media / "image.png"
            photo.write_bytes(b"file")
            archive = export(client, "full")
            before = self.db.read_bytes()
            with patch("app.backup.archive.MAX_BYTES", 25):
                self.assertEqual(upload(client, archive).status_code, 413)
            self.assertEqual(upload(client, b"garbage").status_code, 400)
            with ZipFile(BytesIO(archive)) as source:
                for problem in ("hash", "version", "traversal", "link", "case", "schema", "duplicate"):
                    manifest = json.loads(source.read("manifest.json"))
                    damaged = BytesIO()
                    with ZipFile(damaged, "w") as result:
                        for member in list(manifest["files"]):
                            name = member["path"]
                            content = source.read(name)
                            info = ZipInfo(name)
                            if name == "media/image.png":
                                if problem == "traversal":
                                    info = ZipInfo("media/../outside")
                                    member["path"] = info.filename
                                if problem == "link":
                                    info.external_attr = 0o120777 << 16
                                if problem == "hash":
                                    content = b"oops"
                                if problem == "case":
                                    result.writestr("media/IMAGE.png", content)
                                    manifest["files"].append({**member, "path": "media/IMAGE.png"})
                            if problem == "schema" and name == "collection.db":
                                fake = self.root / "fake.db"
                                fake.write_bytes(content)
                                with closing(sqlite3.connect(fake)) as db:
                                    db.execute("CREATE VIEW surprise AS SELECT * FROM item")
                                content = fake.read_bytes()
                                member.update(size=len(content), sha256=sha256(content).hexdigest())
                            result.writestr(info, content)
                        if problem == "version":
                            manifest["format_version"] = 2
                        if problem == "duplicate":
                            manifest["files"].append(manifest["files"][0])
                        result.writestr("manifest.json", json.dumps(manifest))
                    with self.subTest(problem=problem):
                        self.assertEqual(upload(client, damaged.getvalue()).status_code, 400)
                        self.assertEqual(before, self.db.read_bytes())
                        self.assertEqual(photo.read_bytes(), b"file")

    def test_snapshot_waits_for_cover_replacement_and_cleanup_and_rejects_a_racing_delete(self):
        with open_collection(self.db) as client, ThreadPoolExecutor(max_workers=2) as workers:
            ready, release = Event(), Event()
            previous = "media/covers/1-" + "a" * 32 + ".png"
            (self.root / previous).write_bytes(b"obsolete")
            record = item(client, cover_image_path="/" + previous)
            address = f"/items/{record['id']}"
            access = app.state.access

            def pause_before_cleanup(session, paths):
                ready.set()
                self.assertTrue(release.wait(timeout=10))
                remove_unused_images(session, paths)

            image = BytesIO()
            Image.new("RGB", (3, 3), "blue").save(image, format="PNG")
            files = {"file": ("cover.png", image.getvalue(), "image/png")}
            with patch("app.db.crud.items.remove_unused_images", side_effect=pause_before_cleanup):
                writer = workers.submit(client.post, address + "/cover", files=files)
                self.assertTrue(ready.wait(timeout=10))
                backup = workers.submit(export, client, "full")
                try:
                    with access.condition:
                        self.assertTrue(access.condition.wait_for(lambda: access.busy, timeout=5))
                    self.assertEqual(client.delete(address).status_code, 503)
                    self.assertFalse(backup.done())
                finally:
                    release.set()
                saved = writer.result(timeout=10).json()
            cover = saved["cover_image_path"].lstrip("/")
            with ZipFile(BytesIO(backup.result(timeout=10))) as archive:
                self.assertNotIn(previous, archive.namelist())
                self.assertEqual(archive.read(cover), (self.root / cover).read_bytes())
                self.assertEqual(list(json.loads(archive.read("manifest.json"))["references"]), [cover])
            self.assertEqual(client.get(address).json(), saved)

    def test_every_scope_checkpoints_the_complete_pair_before_the_first_live_move(self):
        previous = self.work / "previous"
        photo = self.media / "covers" / "saved.jpg"
        original_move = recovery.move
        with open_collection(self.db) as client:
            for mode in ("database", "media", "full"):
                with self.subTest(mode=mode):
                    archive = export(client, mode)
                    item(client, description=mode)
                    photo.write_bytes(mode.encode())
                    before = self.db.read_bytes()
                    preview = upload(client, archive).json()
                    moved = []

                    def check_before_move(source, target):
                        if source.parent == self.root:
                            if not moved:
                                self.assertTrue((self.work / "pending.json").exists())
                                self.assertEqual((previous / "collection.db").read_bytes(), before)
                                self.assertEqual((previous / "media/covers/saved.jpg").read_bytes(), mode.encode())
                                self.assertFalse((previous / "collection.db").samefile(self.db))
                                self.assertFalse((previous / "media/covers/saved.jpg").samefile(photo))
                            moved.append(source.name)
                        original_move(source, target)

                    with patch("app.backup.recovery.move", side_effect=check_before_move):
                        response = apply(client, preview, accept=True)
                    self.assertEqual(response.status_code, 200, response.text)
                    expected = {"database": ["collection.db"], "media": ["media"], "full": ["collection.db", "media"]}
                    self.assertEqual(moved, expected[mode])
                    self.assertFalse((self.work / "displaced").exists())
                    self.assertEqual((previous / "collection.db").read_bytes(), before)
                    self.assertEqual((previous / "media/covers/saved.jpg").read_bytes(), mode.encode())
        with open_collection(self.db):
            self.assertFalse(previous.exists())

    def test_invalid_stage_insufficient_space_and_corrupt_checkpoint_leave_live_files_untouched(self):
        photo = self.media / "photo.jpg"
        with open_collection(self.db) as client:
            archive = export(client, "database")
            current = item(client)
            photo.write_bytes(b"original")
            before = self.db.read_bytes()
            preview = upload(client, archive).json()
            (self.work / "stage/collection.db-wal").write_bytes(b"unexpected")
            self.assertEqual(apply(client, preview).json()["code"], "invalid_backup")
            preview = upload(client, archive).json()
            (self.work / "stage/collection.db").write_bytes(b"changed")
            self.assertEqual(apply(client, preview).json()["code"], "invalid_backup")
            preview = upload(client, archive).json()
            with patch("app.backup.service.shutil.disk_usage") as usage:
                usage.return_value.free = RESERVE_BYTES + len(before) + len(b"original") - 1
                self.assertEqual(apply(client, preview).json()["code"], "backup_space")

            copy_file = shutil.copyfile

            def corrupt_copy(source, target):
                copy_file(source, target)
                if source == photo:
                    target.write_bytes(b"damaged!")

            with patch("app.backup.recovery.shutil.copyfile", side_effect=corrupt_copy):
                result = apply(client, preview)
                self.assertEqual(result.status_code, 409)
                self.assertEqual(result.json()["code"], "checkpoint_failed")
            for name in ("pending.json", "last.json", "failed.json", "previous"):
                self.assertFalse((self.work / name).exists())
            self.assertEqual(self.db.read_bytes(), before)
            self.assertEqual(photo.read_bytes(), b"original")
            self.assertEqual(client.get("/items/1").json(), current)
            retry = upload(client, archive).json()
            self.assertEqual(apply(client, retry).status_code, 200)

    def test_checkpoint_blocks_racing_writes_and_competing_restore(self):
        ready, release = Event(), Event()
        copy_file = shutil.copyfile

        def pause_copy(source, target):
            if source == self.db:
                ready.set()
                self.assertTrue(release.wait(timeout=10))
            copy_file(source, target)

        with open_collection(self.db) as client, ThreadPoolExecutor(max_workers=1) as workers:
            archive = export(client, "full")
            item(client)
            preview = upload(client, archive).json()
            with patch("app.backup.recovery.shutil.copyfile", side_effect=pause_copy):
                restore = workers.submit(apply, client, preview)
                try:
                    self.assertTrue(ready.wait(timeout=10))
                    self.assertEqual(client.delete("/items/1").status_code, 503)
                    self.assertEqual(client.get("/media/cover.jpg").status_code, 503)
                    self.assertEqual(apply(client, preview).status_code, 503)
                    self.assertEqual(status(client, preview)["state"], "busy")
                finally:
                    release.set()
                self.assertEqual(restore.result(timeout=10).status_code, 200)
            self.assertEqual(client.get("/items/1").status_code, 404)
            self.assertEqual(status(client, preview)["state"], "restored")

    def test_maintenance_blocks_api_and_static_files_and_rolls_back_open_file_failure(self):
        with open_collection(self.db) as client:
            archive = export(client, "full")
            item(client)
            (self.media / "kept.jpg").write_bytes(b"original")
            before = self.db.read_bytes()
            preview = upload(client, archive).json()
            with app.state.access.maintenance():
                for result in (client.get("/media/kept.jpg"), client.delete("/items/1"), client.get("/items/1")):
                    self.assertEqual(result.status_code, 503)
            move = recovery.move

            def locked(source, target):
                if source == self.media:
                    raise PermissionError()
                move(source, target)

            with patch("app.backup.recovery.move", side_effect=locked):
                self.assertEqual(apply(client, preview).json()["code"], "backup_storage")
            self.assertEqual(before, self.db.read_bytes())
            self.assertEqual((self.media / "kept.jpg").read_bytes(), b"original")
            retry = upload(client, archive).json()
            with patch("app.backup.service.shutil.disk_usage") as usage:
                usage.return_value.free = 0
                self.assertEqual(client.post("/backups/export/full").json()["code"], "backup_space")
                self.assertEqual(apply(client, retry).json()["code"], "backup_space")
            self.assertEqual(before, self.db.read_bytes())
            self.assertEqual((self.media / "kept.jpg").read_bytes(), b"original")

    def test_interrupted_rollback_requires_restart_and_preserves_prior_success(self):
        with open_collection(self.db) as client:
            archive = export(client, "full")
            earlier = upload(client, archive).json()
            receipt = apply(client, earlier).json()
            current = item(client)
            preview = upload(client, archive).json()
            with app.state.backups.lock:
                self.assertEqual(status(client, preview), {"state": "busy", "mode": None})
            self.assertEqual(status(client, preview), {"state": "unknown", "mode": None})
            move = recovery.move

            def lock_media_and_rollback(source, target):
                if source == self.media or source.parent.name == "previous":
                    raise PermissionError()
                move(source, target)

            with patch("app.backup.recovery.move", side_effect=lock_media_and_rollback):
                self.assertEqual(apply(client, preview).json()["code"], "backup_storage")
            self.assertEqual(status(client, preview), {"state": "restart_required", "mode": None})
            self.assertEqual(client.get("/items/1").status_code, 503)

        with open_collection(self.db) as client:
            self.assertEqual(status(client, preview), {"state": "rolled_back", "mode": "full"})
            self.assertEqual(status(client, earlier), {"state": "restored", "mode": "full"})
            self.assertEqual(client.get("/backups/last").json(), receipt)
            self.assertEqual(apply(client, preview).status_code, 409)
            self.assertEqual(client.get("/items/1").json(), current)

    @unittest.skipUnless(os.name == "nt", "Requires Windows file sharing semantics")
    def test_windows_open_database_blocks_replacement_until_closed(self):
        with open_collection(self.db) as client:
            archive = export(client, "database")
            current = item(client)
            preview = upload(client, archive).json()
            with self.db.open("rb"):
                self.assertEqual(apply(client, preview).json()["code"], "backup_storage")
            self.assertEqual(status(client, preview), {"state": "rolled_back", "mode": "database"})
            self.assertEqual(client.get("/items/1").json(), current)
            retry = upload(client, archive).json()
            self.assertEqual(apply(client, retry).status_code, 200)
            self.assertEqual(client.get("/items/1").status_code, 404)

    def test_process_loss_after_each_install_rename_recovers_one_complete_collection(self):
        for mode in ("full", "database", "media"):
            with self.subTest(mode=mode):
                self.check_interrupted_restore(mode)

    def check_interrupted_restore(self, mode):
        photo = self.media / "cover.jpg"
        with open_collection(self.db) as client:
            photo.write_bytes(b"new")
            if client.get("/items/1").status_code == 404:
                item(client, cover_image_path="/media/cover.jpg")
            replacement = client.patch("/items/1", json={"description": "New"}).json()
            archive = export(client, mode)
            photo.write_bytes(b"original")
            original = client.patch("/items/1", json={"description": "Original"}).json()

        # Publish pending, move each selected component out and in, then publish the receipt.
        commit_step = 6 if mode == "full" else 4
        for step in range(1, commit_step + 1):
            with self.subTest(step=step):
                with open_collection(self.db) as client:
                    preview = upload(client, archive).json()
                    destination = app.state.backups.destination()
                worker = multiprocessing.get_context("spawn").Process(
                    target=interrupt_install, args=(self.root, preview, destination, step))
                worker.start()
                try:
                    worker.join(timeout=30)
                    self.assertEqual(worker.exitcode, INTERRUPTED_EXIT_CODE)
                finally:
                    if worker.is_alive():
                        worker.kill()
                        worker.join(timeout=5)
                    worker.close()

                committed = step == commit_step
                with open_collection(self.db) as client:
                    expected = "restored" if committed else "rolled_back"
                    self.assertEqual(status(client, preview), {"state": expected, "mode": mode})
                    restored_db = committed and mode != "media"
                    restored_photo = committed and mode != "database"
                    self.assertEqual(client.get("/items/1").json(), replacement if restored_db else original)
                    self.assertEqual(photo.read_bytes(), b"new" if restored_photo else b"original")
