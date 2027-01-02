from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from app.backup import archive
from app.backup.database import expected_schema, schema
from test_articles import open_collection
from test_backups import apply, item, upload
from test_hardware import platform
from test_inventory import observation


class ItemEditionTests(unittest.TestCase):
    def setUp(self):
        self.db = Path(self.enterContext(TemporaryDirectory())) / "collection.db"
        self.extra = {"key": str(uuid4()), "edition": {"edition_label": "Travel edition"}}

    def test_schema_five_keeps_original_copy_and_additional_editions_are_atomic(self):
        with open_collection(self.db) as client:
            item(client, edition={"edition_label": "Boxed"})
            client.post("/items/1/copies", json={"request_id": str(uuid4())}).raise_for_status()
            before = client.get("/items/1").json()
        with closing(sqlite3.connect(self.db)) as db, db:
            db.execute("DROP TABLE item_edition")
            db.execute("PRAGMA user_version=5")
            self.assertEqual(schema(db), expected_schema(5))
        with patch.object(archive, "SCHEMA_VERSION", 5):
            filename = archive.pack(self.db.parent, "database", ["collection.db"], {})
            backup = (self.db.parent / filename).read_bytes()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), before)
            bad = {"description": "Rollback", "additional_editions": [self.extra, {"key": str(uuid4()), "format_id": -1}]}
            self.assertEqual(client.patch("/items/1", json=bad).status_code, 422)
            self.assertEqual(client.get("/items/1").json(), before)
            change = {"additional_editions": [self.extra]}
            for _ in range(2):
                result = client.patch("/items/1", json=change)
                result.raise_for_status()
                extra, = result.json()["additional_editions"]
                self.assertEqual(extra["id"], 2)
            saved = client.patch("/items/1", json={"additional_editions": [
                {"key": self.extra["key"], "barcodes": [{"code": "000123"}]},
            ]}).json()
            self.assertEqual(saved["owned_copies"], before["owned_copies"])
            extra, = saved["additional_editions"]
            self.assertEqual(extra["edition"]["edition_label"], "Travel edition")
            self.assertEqual(extra["barcodes"][0]["code"], "000123")
            self.assertEqual(client.delete("/items/2").status_code, 409)
            item(client)
            self.assertEqual(client.patch("/items/3", json=change).status_code, 409)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            client.delete("/items/1").raise_for_status()
            self.assertEqual(client.get("/items/2").status_code, 404)
            self.assertEqual(item(client)["id"], 4)
            preview = upload(client, backup).json()
            self.assertEqual((preview["source_schema"], preview["target_schema"]), (5, 7))
            apply(client, preview).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), before)

    def test_copy_inventory_and_ownership_follow_selected_release(self):
        with open_collection(self.db) as client:
            part = {"id": str(uuid4()), "kind": "Cartridge", "label": "Travel game"}
            extra = dict(self.extra, components=[part], details={"type_name": "game", "game_platform_id": platform(client)})
            game = item(client, is_owned=False, additional_editions=[extra])
            edition, = game["additional_editions"]
            draft = {"request_id": str(uuid4()), "inventory": [observation(part, "present", case_stamp="001")]}
            self.assertEqual(client.post("/items/1/copies", json=draft).status_code, 422)
            address = f"/items/{edition['id']}/copies"
            client.post(address, json=draft).raise_for_status()
            catalog = client.get("/items/itemlist", params={"is_owned": True}).json()
            self.assertEqual([(row["id"], row["owned_copy_count"]) for row in catalog["items"]], [(1, 1)])
            game = client.get("/items/1").json()
            self.assertEqual(game["owned_copies"], [])
            copy, = game["additional_editions"][0]["owned_copies"]
            self.assertEqual(copy["edition_id"], edition["id"])
            self.assertEqual(copy["inventory"][0]["case_stamps"], ["001"])
            change = {"additional_editions": [{"key": extra["key"], "components": []}]}
            self.assertEqual(client.patch("/items/1", json=change).status_code, 409)
            self.assertEqual(client.get("/items/1").json(), game)
            client.delete("/items/1").raise_for_status()

    def test_every_type_reopens_its_own_edition_details_and_copy(self):
        examples = {
            "book": {"page_count": 256}, "game": {}, "film": {"length": 98}, "board_game": {},
            "journal_issue": {"issue": "Summer", "page_count": 88}, "figurine": {},
            "miniature": {"height": 12, "width": 4}, "lego_set": {"number_of_pieces": 325},
            "hardware": {"kind": "console", "model": "G1", "color": "blue"},
        }
        saved = {}
        with open_collection(self.db) as client:
            for kind, facts in examples.items():
                with self.subTest(kind=kind):
                    primary = {"type_name": kind}
                    if kind == "hardware":
                        primary["kind"] = "console"
                    change = {"key": str(uuid4()), "edition": {"edition_label": "Second"},
                              "details": {"type_name": kind, **facts}, "barcodes": [{"code": "00123"}]}
                    record = item(client, details=primary, additional_editions=[change])
                    path = f"/items/{record['id']}"
                    release, = record["additional_editions"]
                    for field, value in facts.items():
                        self.assertEqual(release["details"][field], value)
                    client.post(f"/items/{release['id']}/copies", json={"request_id": str(uuid4())}).raise_for_status()
                    change = {"key": change["key"], "edition": {"variant": "Blue"}}
                    updated = client.patch(path, json={"additional_editions": [change]})
                    updated.raise_for_status()
                    saved[path] = updated.json()
                    self.assertEqual(saved[path]["owned_copies"], [])
                    extra, = saved[path]["additional_editions"]
                    self.assertEqual(extra["edition"]["variant"], "Blue")
                    self.assertEqual(extra["barcodes"][0]["code"], "00123")
                    self.assertEqual(extra["owned_copies"][0]["edition_id"], release["id"])
            self.assertEqual(client.get("/items/itemlist").json()["total"], 9)
        with open_collection(self.db) as client:
            for path, record in saved.items():
                self.assertEqual(client.get(path).json(), record)

    def test_wrong_subtype_and_incomplete_hardware_are_rejected_before_commit(self):
        with open_collection(self.db) as client:
            item(client, details={"type_name": "book"})
            item(client, details={"type_name": "hardware", "kind": "console"})
            wrong = dict(self.extra, details={"type_name": "film", "length": 90})
            for number, draft in [(1, wrong), (2, self.extra)]:
                path = f"/items/{number}"
                self.assertEqual(client.patch(path, json={"additional_editions": [draft]}).status_code, 409)
                self.assertEqual(client.get(path).json()["additional_editions"], [])

    def test_schema_six_game_links_survive_upgrade(self):
        with open_collection(self.db) as client:
            game = item(client, additional_editions=[self.extra])
            client.post("/items/2/copies", json={"request_id": str(uuid4())}).raise_for_status()
            game = client.get("/items/1").json()
        with closing(sqlite3.connect(self.db)) as db, db:
            for kind, _, table, statement in sorted(expected_schema(6), reverse=True):
                if table == "game_edition" and statement:
                    db.execute(statement)
            db.execute("INSERT INTO game_edition (id,game_id,item_id) SELECT id,parent_id,item_id FROM item_edition")
            db.execute("DROP TABLE item_edition")
            db.execute("PRAGMA user_version=6")
            self.assertEqual(schema(db), expected_schema(6))
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), game)
            self.assertEqual(client.get("/items/itemlist").json()["total"], 1)
