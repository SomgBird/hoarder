from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Event
import unittest
from unittest.mock import patch
from uuid import uuid4
from zipfile import ZipFile, ZipInfo

from app.backup import recovery
from app.main import app
from app.storage import own_collection
from test_articles import open_collection
from test_item_layouts import default_blocks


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

    def test_snapshot_drains_a_writer_and_rejects_a_racing_delete(self):
        with open_collection(self.db) as client, ThreadPoolExecutor(max_workers=2) as workers:
            ready, release = Event(), Event()
            record = item(client)
            address = f"/items/{record['id']}"
            access = app.state.access

            def finishing_upload():
                access.enter(None)
                try:
                    ready.set()
                    self.assertTrue(release.wait(timeout=10))
                    (self.media / "new.png").write_bytes(b"complete")
                finally:
                    access.leave()

            writer = workers.submit(finishing_upload)
            self.assertTrue(ready.wait(timeout=10))
            backup = workers.submit(export, client, "full")
            try:
                with access.condition:
                    self.assertTrue(access.condition.wait_for(lambda: access.busy, timeout=5))
                self.assertEqual(client.delete(address).status_code, 503)
                self.assertFalse(backup.done())
            finally:
                release.set()
            writer.result(timeout=10)
            with ZipFile(BytesIO(backup.result(timeout=10))) as archive:
                self.assertEqual(archive.read("media/new.png"), b"complete")
            self.assertEqual(client.get(address).json(), record)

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
            with patch("app.backup.service.shutil.disk_usage") as usage:
                usage.return_value.free = 0
                self.assertEqual(client.post("/backups/export/full").json()["code"], "backup_space")

    def test_recovery_before_startup_at_every_rename_boundary(self):
        for step in range(5):
            with self.subTest(step=step):
                root = self.root / str(step)
                work = root / recovery.WORKSPACE
                previous = work / "previous"
                stage = work / "stage"
                previous.mkdir(parents=True)
                for folder, value in [(root, b"original"), (stage, b"new")]:
                    (folder / "media").mkdir(parents=True)
                    (folder / "collection.db").write_bytes(value)
                    (folder / "media" / "cover.jpg").write_bytes(value)
                (work / "pending.json").write_text("{}")
                moves = [(root / "collection.db", previous / "collection.db"),
                         (stage / "collection.db", root / "collection.db"),
                         (root / "media", previous / "media"), (stage / "media", root / "media")]
                for source, target in moves[:step]:
                    source.replace(target)
                recovery.prepare_storage(root)
                recovery.prepare_storage(root)
                self.assertEqual((root / "collection.db").read_bytes(), b"original")
                self.assertEqual((root / "media" / "cover.jpg").read_bytes(), b"original")
