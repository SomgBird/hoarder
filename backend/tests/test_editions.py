from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from catalog_fixtures import build_collection
from test_articles import open_collection
from test_backups import apply, export, item, upload


class EditionTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.cartridge = {"id": str(uuid4()), "kind": "game", "label": "Cartridge", "medium": "GBA"}
        self.box = {"id": str(uuid4()), "kind": "packaging", "label": "Box"}
        self.manual = {"id": str(uuid4()), "kind": "booklet", "label": "Manual"}

    def test_reorder_retry_and_partial_edits_survive_restart_and_full_restore(self):
        with open_collection(self.db) as client:
            created = item(client, edition={"edition_label": " 01 – USA ", "printing": "002", "packaging": "Box"},
                           components=[self.cartridge, self.box, dict(self.manual, quantity=1, optional=True)])
            self.assertEqual(created["edition"]["edition_label"], " 01 – USA ")
            self.assertIsNone(created["components"][0]["quantity"])
            change = {"edition": {"edition_label": "First", "printing": None},
                      "components": [self.manual, self.cartridge, self.box]}
            for _ in range(2):
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual([row["id"] for row in saved["components"]],
                                 [self.manual["id"], self.cartridge["id"], self.box["id"]])
                self.assertTrue(saved["components"][0]["optional"])
                self.assertEqual(saved["components"][0]["quantity"], 1)
                self.assertEqual(saved["edition"]["packaging"], "Box")
                self.assertIsNone(saved["edition"]["printing"])
            client.patch("/items/1", json={"description": "Unrelated"}).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json()["components"], saved["components"])
            backup = export(client, "full")
            cleared = client.patch("/items/1", json={"components": [], "edition": None}).json()
            self.assertEqual(cleared["components"], [])
            self.assertIsNone(cleared["edition"])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            restored = client.get("/items/1").json()
            self.assertEqual(restored["components"], saved["components"])
            self.assertEqual(restored["edition"]["edition_label"], "First")

    def test_upgrade_adds_facts_without_rewriting_tracker_copies_or_media(self):
        build_collection(self.root, version=2)
        photos = {path: path.read_bytes() for path in (self.root / "media/copies").iterdir()}
        with open_collection(self.db) as client:
            before = client.get("/items/1").json()
            self.assertIsNone(before["edition"])
            self.assertEqual(before["components"], [])
            wanted = client.get("/wanted/").json()
            client.patch("/items/1", json={"edition": {"series": "New"}, "components": [self.box]}).raise_for_status()
        with open_collection(self.db) as client:
            saved = client.get("/items/1").json()
            self.assertEqual(saved["components"][0]["id"], self.box["id"])
            self.assertEqual(saved["edition"]["series"], "New")
            self.assertEqual(saved["owned_copies"], before["owned_copies"])
            self.assertEqual(client.get("/wanted/").json(), wanted)
            for path, original in photos.items():
                self.assertEqual(path.read_bytes(), original)

    def test_invalid_writes_leave_both_items_unchanged(self):
        with open_collection(self.db) as client:
            first = item(client, components=[self.box])
            second = item(client, components=[self.manual])
            for components, status in [
                (None, 422), ([self.box, self.box], 409), ([self.manual], 409),
                ([dict(self.box, label="  ")], 422), ([dict(self.box, source_id=str(uuid4()))], 422),
                *[([dict(self.box, quantity=value)], 422) for value in (0, True, 1.5, 2**63)],
            ]:
                with self.subTest(components=components):
                    response = client.patch("/items/1", json={"components": components, "description": "Rollback"})
                    self.assertEqual(response.status_code, status, response.text)
            self.assertEqual(client.get("/items/1").json(), first)
            self.assertEqual(client.get("/items/2").json(), second)

    def test_inventory_stays_attached_on_reorder_and_blocks_inconsistent_changes(self):
        with open_collection(self.db) as client:
            item(client, components=[dict(self.box, quantity=1), self.manual])
            client.post("/items/1/copies", json={"request_id": str(uuid4())}).raise_for_status()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("""
                INSERT INTO copy_component (id,item_id,copy_id,component_id,quantity_seen,state)
                VALUES (?,1,1,?,1,'present')
            """, (uuid4().hex, self.box["id"].replace("-", "")))
        with open_collection(self.db) as client:
            saved = client.patch("/items/1", json={"components": [self.manual, self.box]}).json()
            for contents in ([self.manual], [dict(self.box, quantity=2)]):
                response = client.patch("/items/1", json={"components": contents, "description": "Rollback"})
                self.assertEqual(response.status_code, 409)
                self.assertEqual(response.json()["copy_ids"], [1])
                self.assertEqual(client.get("/items/1").json(), saved)
            export(client, "database")

    def test_failure_after_parking_positions_rolls_back_before_retry(self):
        with open_collection(self.db) as client:
            original = item(client, components=[self.manual, self.box])
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute("""
                    CREATE TRIGGER interrupt BEFORE UPDATE OF position ON component
                    WHEN OLD.position >= 2 AND NEW.position = 0
                    BEGIN SELECT RAISE(ABORT, 'Interrupted'); END
                """)
            change = {"components": [self.box, self.manual], "description": "Reordered"}
            response = client.patch("/items/1", json=change)
            self.assertEqual(response.status_code, 409)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT position FROM component ORDER BY position").fetchall(),
                                 [(0,), (1,)])
                connection.execute("DROP TRIGGER interrupt")
            self.assertEqual(client.get("/items/1").json(), original)
            retried = client.patch("/items/1", json=change)
            retried.raise_for_status()
            self.assertEqual(retried.json()["components"][0]["id"], self.box["id"])

    def test_component_identifier_blocks_removal_and_source_cannot_cross_items(self):
        with open_collection(self.db) as client:
            item(client, components=[self.manual])
            item(client)
        source = uuid4()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("INSERT INTO catalog_source (id,item_id,method) VALUES (?,1,'packaging')", (source.hex,))
            connection.execute("""
                INSERT INTO catalog_identifier (id,item_id,component_id,source_id,scheme,value)
                SELECT ?,1,id,?,'part','001' FROM component
            """, (uuid4().hex, source.hex))
        with open_collection(self.db) as client:
            change = {"edition": {"source_id": str(source)}}
            self.assertEqual(client.patch("/items/2", json=change).status_code, 422)
            saved = client.patch("/items/1", json=change).json()
            self.assertEqual(saved["edition"]["source_id"], str(source))
            blocked = client.patch("/items/1", json={"components": []})
            self.assertEqual(blocked.status_code, 409)
            self.assertEqual(blocked.json()["code"], "component_in_use")
            self.assertEqual(client.get("/items/1").json(), saved)
