import base64
from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from app.backup import recovery
from app.backup.archive import InvalidBackup
from app.backup.database import expected_schema, schema
from app.database import SCHEMA_VERSION
from catalog_fixtures import build_collection, read_fixture
from test_hardware import platform
from test_articles import open_collection
from test_backups import apply, export, item, upload


class TrackerTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.work = self.root / recovery.WORKSPACE
        self.enterContext(patch("app.media.MEDIA_DIR", self.root / "media"))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.root / "media/copies"))

    def test_wanted_titles_include_only_their_own_edition_and_platform(self):
        with open_collection(self.db) as client:
            item(client, edition={"edition_label": "Launch"},
                 details={"type_name": "game", "game_platform_id": platform(client)})
            item(client)
            for number in (1, 2):
                client.put(f"/wanted/{number}").raise_for_status()
            first, second = [entry["item"] for entry in client.get("/wanted/").json()]
            self.assertEqual(first["title"], second["title"])
            self.assertEqual(first["edition_label"], "Launch")
            self.assertEqual(first["platform_name"], "Game Boy Advance")
            self.assertIsNone(second["platform_name"])
            self.assertIsNone(second["edition_label"])

    def test_existing_sqlite_timestamps_are_read_and_compared_as_utc(self):
        with open_collection(self.db) as client:
            item(client)
        search_id = uuid4()
        url = "https://example.org/search"
        with closing(sqlite3.connect(self.db)) as database, database:
            database.execute("INSERT INTO wanted_entry VALUES (1, '2026-01-01 22:51:11.428424')")
            database.execute("""
                INSERT INTO saved_search (id, item_id, name, url, position, last_checked_at)
                VALUES (?, 1, 'Boxed', ?, 0, '2026-01-02 10:00:00.000000')
            """, (search_id.hex, url))
        with open_collection(self.db) as client:
            entry, = client.get("/wanted/").json()
            self.assertEqual(entry["added_at"], "2026-01-01T22:51:11.428424Z")
            self.assertEqual(entry["searches"][0]["last_checked_at"], "2026-01-02T10:00:00Z")
            address = f"/wanted/1/searches/{search_id}"
            client.post(address + "/check", json={
                "url": url, "checked_at": "2026-01-02T13:05:00+03:00",
            }).raise_for_status()
            self.assertEqual(client.get(address).json()["last_checked_at"], "2026-01-02T10:05:00Z")

    def test_independent_searches_survive_restart_and_both_database_restores(self):
        with open_collection(self.db) as client:
            original = [item(client, is_owned=True), item(client)]
            for number in (1, 2):
                client.put(f"/wanted/{number}").raise_for_status()
            initial = client.get("/wanted/").json()
            client.put("/wanted/1").raise_for_status()
            self.assertEqual(client.get("/wanted/").json(), initial)
            first, second = [f"/wanted/1/searches/{uuid4()}" for _ in range(2)]
            draft = {"name": "Boxed", "url": "https://example.org/?q=game&box=yes"}
            for bad in ("javascript:alert(1)", "https://user@example.com", "https:///missing", "http://bad host"):
                self.assertEqual(client.put(first, json={**draft, "url": bad}).status_code, 422)
            client.put(first, json=draft).raise_for_status()
            client.put(second, json={**draft, "name": "Loose"}).raise_for_status()
            for time in ("2026-01-02", "2026-01-01"):
                check = {"url": draft["url"], "checked_at": time + "T13:00:00+03:00"}
                client.post(first + "/check", json=check).raise_for_status()
            previous = client.get(first).json()
            client.put(first, json={**draft, "previous": previous, "name": "Complete"}).raise_for_status()
            saved = client.get("/wanted/").json()
            loose, boxed = saved[0]["searches"]
            self.assertIsNone(loose["last_checked_at"])
            self.assertEqual(boxed["last_checked_at"], "2026-01-02T10:00:00Z")
            self.assertEqual(boxed["name"], "Complete")
            archives = [export(client, mode) for mode in ("database", "full")]
        for archive in archives:
            with open_collection(self.db) as client:
                self.assertEqual(client.get("/wanted/").json(), saved)
                changed = {**draft, "previous": boxed, "url": "https://example.org/new"}
                client.put(first, json=changed).raise_for_status()
                self.assertIsNone(client.get(first).json()["last_checked_at"])
                self.assertEqual(client.post(first + "/check", json=check).status_code, 409)
                client.delete("/wanted/1").raise_for_status()
                self.assertEqual(client.get("/wanted/").json(), saved[1:])
                client.put("/wanted/1").raise_for_status()
                self.assertEqual(client.get("/wanted/").json()[-1]["searches"], [])
                self.assertEqual([client.get(f"/items/{number}").json() for number in (1, 2)], original)
                apply(client, upload(client, archive).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/wanted/").json(), saved)
            client.delete("/items/1").raise_for_status()
            self.assertEqual(client.get("/wanted/").json(), saved[1:])

    def make_old_collection(self):
        fixture = read_fixture("retries.json")
        build_collection(self.root, version=1)
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.executescript("""
                INSERT INTO item_number VALUES(90);
                INSERT INTO sqlite_sequence VALUES('article', 80);
            """)
            self.assertEqual(schema(connection), expected_schema(1))
            receipts = connection.execute("SELECT payload_hash FROM copy_submission ORDER BY request_id").fetchall()
            self.assertEqual([list(row) for row in receipts], fixture["receipts"])
        return fixture

    def replay(self, client, fixture):
        client.post("/items/1/copies", json=fixture["draft"]).raise_for_status()
        response = client.post("/items/1/copies/with-photos", data={"draft": json.dumps(fixture["multipart"])},
                               files={"files": ("front.png", base64.b64decode(fixture["photo"]), "image/png")})
        response.raise_for_status()
        self.assertEqual([copy["id"] for copy in response.json()["owned_copies"]], [1, 2])

    def test_upgrade_rolls_back_before_commit_then_reopens_and_replays_old_submissions(self):
        fixture = self.make_old_collection()
        before = self.db.read_bytes()
        receipt = self.work / "last.json"
        self.work.mkdir()
        receipt.write_text('{"mode":"full","token":"prior"}')
        with patch.object(recovery, "read_references", side_effect=OSError("interrupted")):
            with self.assertRaises(OSError), open_collection(self.db):
                self.fail("Started after failed upgrade")
        self.assertEqual(self.db.read_bytes(), before)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/wanted/").json(), [])
            self.replay(client, fixture)
            self.assertEqual(item(client)["id"], 91)
        with open_collection(self.db), closing(sqlite3.connect(self.db)) as connection:
            self.assertEqual(connection.execute("PRAGMA user_version").fetchone(), (SCHEMA_VERSION,))
            self.assertEqual(connection.execute("SELECT seq FROM sqlite_sequence WHERE name='article'").fetchone(), (80,))
            self.assertEqual(json.loads(receipt.read_text())["token"], "prior")
            self.assertEqual(next(self.work.glob("before-upgrade-*/collection.db")).read_bytes(), before)

    def test_existing_empty_file_is_never_seeded(self):
        self.db.touch()
        with self.assertRaises(InvalidBackup), open_collection(self.db):
            self.fail("Started with an empty file")
        self.assertEqual(self.db.read_bytes(), b"")

    def test_schema_one_preview_cancel_tamper_and_restore(self):
        from app.backup import archive

        fixture = self.make_old_collection()
        with patch.object(archive, "SCHEMA_VERSION", 1):
            name = archive.pack(self.root, "database", ["collection.db"], {
                path.relative_to(self.root).as_posix(): None for path in (self.root / "media/copies").iterdir()
            })
        content = (self.root / name).read_bytes()
        with open_collection(self.db) as client:
            client.put("/wanted/1").raise_for_status()
            before = self.db.read_bytes()
            preview = upload(client, content).json()
            self.assertEqual((preview["source_schema"], preview["target_schema"]), (1, SCHEMA_VERSION))
            client.delete("/backups/preview/" + preview["token"]).raise_for_status()
            self.assertFalse((self.work / "stage").exists())
            preview = upload(client, content).json()
            (self.work / "stage/collection.db").write_bytes(b"changed")
            self.assertEqual(apply(client, preview, accept=True).status_code, 400)
            self.assertEqual(self.db.read_bytes(), before)
            preview = upload(client, content).json()
            apply(client, preview, accept=True).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/wanted/").json(), [])
            self.replay(client, fixture)

    def test_pre_alpha_shared_icon_is_copied_in_staging_and_reopens_once(self):
        self.make_old_collection()
        filename = "1-" + "a" * 32 + ".png"
        cover = self.root / "media/covers" / filename
        cover.write_bytes(b"legacy image")
        path = "/media/covers/" + filename
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("PRAGMA user_version=0")
            connection.execute("UPDATE item SET cover_image_path=?, icon_image_path=?", (path, path))
        for _ in range(2):
            with open_collection(self.db) as client:
                saved = client.get("/items/1").json()
                self.assertEqual(saved["cover_image_path"], path)
                self.assertTrue(saved["icon_image_path"].startswith("/media/icons/"))
                self.assertEqual((self.root / saved["icon_image_path"][1:]).read_bytes(), b"legacy image")
                self.assertEqual(cover.read_bytes(), b"legacy image")
                self.assertEqual(len(list((self.root / "media/icons").iterdir())), 1)

    def test_unsupported_local_input_is_untouched(self):
        self.make_old_collection()
        for statement in ("PRAGMA user_version=9", "PRAGMA user_version=1; CREATE TABLE unknown (id INTEGER)"):
            with closing(sqlite3.connect(self.db)) as database:
                database.executescript(statement)
            original = self.db.read_bytes()
            with self.assertRaises((InvalidBackup, RuntimeError)), open_collection(self.db):
                self.fail("Unsupported collection opened")
            self.assertEqual(self.db.read_bytes(), original)
