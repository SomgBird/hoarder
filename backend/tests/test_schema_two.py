"""Rebuild the Tracker producer's synthetic collection without a live checkout or personal data."""
import base64
from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from app.backup import archive
from app.database import SCHEMA_VERSION
from catalog_fixtures import build_collection, read_fixture, upgraded_wanted_entries
from test_articles import open_collection
from test_backups import apply, item, upload


class SchemaTwoTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.database = self.root / "collection.db"
        self.enterContext(patch("app.media.MEDIA_DIR", self.root / "media"))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.root / "media/copies"))
        self.fixture = read_fixture("tracker_fixture.json")
        self.retries = read_fixture("retries.json")
        self.uploads = [(self.retries["multipart"], "front.png"), (self.fixture["edit"], "back.png")]
        self.photo = base64.b64decode(self.retries["photo"])

    def test_fresh_copy_writes_keep_producer_fingerprints(self):
        with open_collection(self.database) as client:
            item(client)
            address = "/items/1/copies"
            client.post(address, json=self.retries["draft"]).raise_for_status()
            for draft, filename in self.uploads:
                self.submit_photo(client, draft, filename).raise_for_status()
            client.post(address, json=self.fixture["retired"]).raise_for_status()
        with closing(sqlite3.connect(self.database)) as database:
            for table in ("copy_submission", "copy_photo_edit_submission"):
                actual = database.execute(f'SELECT * FROM "{table}" ORDER BY rowid').fetchall()
                self.assertEqual([list(row) for row in actual], self.fixture["rows"][table])

    def submit_photo(self, client, draft, filename):
        return client.post("/items/1/copies/with-photos", data={"draft": json.dumps(draft)},
                           files={"files": (filename, self.photo, "image/png")})

    def test_local_tracker_reopens_twice(self):
        build_collection(self.root, version=2)
        self.check_reopened(has_photos=True)

    def test_full_restore_into_empty_collection(self):
        self.restore("full")

    def test_database_restore_into_populated_collection(self):
        self.restore("database")

    def restore(self, mode):
        source = Path(self.enterContext(TemporaryDirectory())).resolve()
        build_collection(source, version=2)
        references = {path.relative_to(source).as_posix(): archive.digest(path)
                      for path in (source / "media/copies").iterdir()}
        paths = ["collection.db"]
        if mode == "full":
            paths.extend(references)
        with patch.object(archive, "SCHEMA_VERSION", 2):
            filename = archive.pack(source, mode, paths, references)
        self.check_archive((source / filename).read_bytes(), mode)

    def check_archive(self, content, mode):
        with open_collection(self.database) as client:
            if mode == "database":
                item(client)
            before = self.database.read_bytes()
            preview = upload(client, content).json()
            self.assertEqual((preview["source_schema"], preview["target_schema"]), (2, SCHEMA_VERSION))
            self.assertEqual(len(preview["missing"]), 2 if mode == "database" else 0)
            client.delete("/backups/preview/" + preview["token"]).raise_for_status()
            self.assertEqual(self.database.read_bytes(), before)
            preview = upload(client, content).json()
            for _ in range(2):
                apply(client, preview, accept=True).raise_for_status()
        self.check_reopened(has_photos=mode == "full")

    def check_reopened(self, *, has_photos):
        for _ in range(2):
            with open_collection(self.database) as client:
                self.assertEqual(client.get("/wanted/").json(), upgraded_wanted_entries())
                with closing(sqlite3.connect(self.database)) as database:
                    self.assertEqual(database.execute("PRAGMA user_version").fetchone(), (SCHEMA_VERSION,))
                    for table, rows in self.fixture["rows"].items():
                        actual = database.execute(f'SELECT * FROM "{table}" ORDER BY rowid').fetchall()
                        if table == "item_type":
                            self.assertEqual(actual.pop(), (9, "hardware", "Hardware"))
                        if table == "owned_copy":
                            rows = [row + [None] for row in rows]
                        self.assertEqual([list(row) for row in actual], rows, table)
                    for table in ("catalog_identifier", "detail_record", "item_relation", "platform_support",
                                  "hardware", "copy_component", "component", "edition", "catalog_source"):
                        self.assertIsNone(database.execute(f'SELECT 1 FROM "{table}"').fetchone(), table)
        self.check_retries(has_photos=has_photos)

    def check_retries(self, *, has_photos):
        with open_collection(self.database) as client:
            address = "/items/1/copies"
            client.post(address, json=self.retries["draft"]).raise_for_status()
            changed = {**self.retries["draft"], "notes": "Different"}
            self.assertEqual(client.post(address, json=changed).status_code, 409)
            self.assertEqual(client.post(address, json=self.fixture["retired"]).status_code, 409)
            for draft, filename in self.uploads:
                for name, status in ((filename, 200), ("different.png", 409)):
                    response = self.submit_photo(client, draft, name)
                    self.assertEqual(response.status_code, status)
            copies = client.post(address, json={"request_id": str(uuid4())}).json()["owned_copies"]
            self.assertEqual([copy["id"] for copy in copies], [1, 2, 4])
            self.assertEqual(copies[1]["notes"], "Inspected")
            self.assertEqual(len(copies[1]["photos"]), 2)
            files = {path.name: path.read_bytes() for path in (self.root / "media/copies").iterdir()}
            expected = {Path(row[2]).name: self.photo for row in self.fixture["rows"]["copy_photo"]}
            self.assertEqual(files, expected if has_photos else {})
