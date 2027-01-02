from contextlib import closing
import base64
import json
import multiprocessing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from sqlalchemy.engine import URL
from sqlmodel import create_engine

from app.backup import archive, database, recovery
from app.backup.archive import InvalidBackup
from app.backup.service import Backups, inventory
from app.backup.upgrade import initialize
from app.database import SCHEMA_VERSION
from app.db.schemas.catalog import validate_detail
from app.storage import CollectionAccess, ensure_media, own_collection
from catalog_fixtures import build_collection, read_fixture, upgraded_wanted_entries
from test_articles import open_collection
from test_backups import INTERRUPTED_EXIT_CODE, apply, export, interrupt_after_rename, item, upload


def interrupt_local_upgrade(root, step):
    database_url = URL.create("sqlite", database=str(root / "collection.db"))
    work = root / recovery.WORKSPACE

    def publishes_upgrade(source, target):
        return source.parent in (root, work) or target.parent in (root, work)

    with own_collection(root), interrupt_after_rename(step, matching=publishes_upgrade):
        recovery.prepare_storage(root)
        ensure_media(root)
        initialize(Backups(root, create_engine(database_url), CollectionAccess()))


class CatalogUpgradeTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"

    def test_second_step_interruption_keeps_original_until_both_steps_validate(self):
        build_collection(self.root, version=1)
        before = self.db.read_bytes()
        convert = database.normalize_upgrade
        steps = []

        def interrupt(path, *, source_version, target_version):
            database.read_references(path, validate=True, version=source_version)
            steps.append((source_version, target_version))
            if target_version == 3:
                raise OSError("Interrupted")
            convert(path, source_version=source_version, target_version=target_version)

        with patch.object(database, "normalize_upgrade", interrupt):
            with self.assertRaises(OSError), open_collection(self.db):
                self.fail("Admitted requests during conversion")
        self.assertEqual(steps, [(1, 2), (2, 3)])
        self.assertEqual(self.db.read_bytes(), before)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/wanted/").json(), [])
        checkpoint, = (self.root / recovery.WORKSPACE).glob("before-upgrade-*/collection.db")
        self.assertEqual(checkpoint.read_bytes(), before)

    def test_process_loss_during_local_upgrade_recovers_the_correct_generation(self):
        # Retain the checkpoint, publish pending, move the old DB, install the new DB, commit.
        cases = ("checkpoint", "pending", "old database", "new database", "commit")
        for step, case in enumerate(cases, start=1):
            with self.subTest(case=case):
                root = self.root / str(step)
                root.mkdir()
                build_collection(root, version=2)
                db = root / "collection.db"
                original = db.read_bytes()
                media = inventory(root)
                worker = multiprocessing.get_context("spawn").Process(target=interrupt_local_upgrade, args=(root, step))
                worker.start()
                try:
                    worker.join(timeout=30)
                    self.assertEqual(worker.exitcode, INTERRUPTED_EXIT_CODE)
                finally:
                    if worker.is_alive():
                        worker.kill()
                        worker.join(timeout=5)
                    worker.close()
                with own_collection(root):
                    recovery.prepare_storage(root)
                work = root / recovery.WORKSPACE
                checkpoint, = work.glob("before-upgrade-*/collection.db")
                self.assertEqual(checkpoint.read_bytes(), original)
                self.assertEqual(inventory(checkpoint.parent), media)
                receipt = work / "upgrade.json"
                if case == "commit":
                    self.assertTrue(receipt.is_file())
                    self.assertEqual(database.read_references(db, validate=True), set(media))
                else:
                    self.assertFalse(receipt.exists())
                    self.assertEqual(db.read_bytes(), original)
                for _ in range(2):
                    with open_collection(db) as client:
                        self.assertEqual(client.get("/wanted/").json(), upgraded_wanted_entries())
                        self.assertEqual(inventory(root), media)
                self.assertTrue(receipt.is_file())
                self.assertEqual(checkpoint.read_bytes(), original)

    def test_hardware_name_collision_stops_before_install_and_exact_name_retains_id(self):
        build_collection(self.root, version=2)
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("INSERT INTO item_type VALUES (72, ' Hardware ', 'Custom label')")
        before = self.db.read_bytes()
        with self.assertRaises(InvalidBackup), open_collection(self.db):
            self.fail("Ambiguous hardware type accepted")
        self.assertEqual(self.db.read_bytes(), before)
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("UPDATE item_type SET name='hardware' WHERE id=72")
        for _ in range(2):
            with open_collection(self.db), closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT * FROM item_type WHERE name='hardware'").fetchall(),
                                 [(72, "hardware", "Custom label")])

    def test_original_tracker_archive_rejects_schema_drift_and_invalid_search_before_conversion(self):
        for statement in ("DROP INDEX ix_search_checked_item", "UPDATE saved_search SET url='invalid'"):
            with self.subTest(statement=statement), TemporaryDirectory() as folder:
                source = Path(folder)
                build_collection(source, version=2)
                with closing(sqlite3.connect(source / "collection.db")) as connection, connection:
                    connection.execute(statement)
                references = {path.relative_to(source).as_posix(): archive.digest(path)
                              for path in (source / "media/copies").iterdir()}
                with patch.object(archive, "SCHEMA_VERSION", 2):
                    name = archive.pack(source, "database", ["collection.db"], references)
                with open_collection(self.db) as client, patch.object(database, "normalize_upgrade") as convert:
                    before = self.db.read_bytes()
                    self.assertEqual(upload(client, (source / name).read_bytes()).status_code, 400)
                    convert.assert_not_called()
                    self.assertEqual(self.db.read_bytes(), before)

    def populate(self):
        with open_collection(self.db) as client:
            item(client)
            item(client)
            for number in (1, 1, 2):
                client.post(f"/items/{number}/copies", json={"request_id": str(uuid4())}).raise_for_status()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("PRAGMA foreign_keys=ON")
            connection.execute("INSERT INTO edition (item_id,edition_label) VALUES (1,'Boxed')")
            connection.execute("INSERT INTO catalog_source (id,item_id,method) VALUES (?,1,'inspection')", ("a"*32,))
            connection.execute("""
                INSERT INTO component (id,item_id,position,kind,label,quantity,optional)
                VALUES (?,1,0,'cartridge','Cartridge',1,0)
            """, ("b"*32,))
            connection.execute("""
                INSERT INTO copy_component (id,item_id,copy_id,component_id,quantity_seen,state)
                VALUES (?,1,2,?,1,'present')
            """, ("c"*32, "b"*32))
            connection.execute("""
                INSERT INTO detail_record (id,item_id,copy_id,inventory_id,source_id,kind,schema_rev,data_json,
                                           status,recorded_at)
                VALUES (?,1,2,?,?,'service',1,'{"work":"Battery replacement"}','accepted','2026-01-02 12:00:00')
            """, ("d"*32, "c"*32, "a"*32))

    def test_wrong_owner_invalid_count_and_unreviewed_component_deletion_are_rejected(self):
        self.populate()
        with closing(sqlite3.connect(self.db)) as connection:
            connection.execute("PRAGMA foreign_keys=ON")
            for change in ("UPDATE detail_record SET copy_id=1", "UPDATE copy_component SET copy_id=3",
                           "UPDATE copy_component SET state='missing'", "UPDATE copy_component SET quantity_seen=-1",
                           "UPDATE detail_record SET component_id=inventory_id", "DELETE FROM component"):
                with self.subTest(change=change), self.assertRaises(sqlite3.IntegrityError):
                    connection.execute(change)

    def test_current_schema_round_trip_keeps_inventory_and_cascades_only_removed_copy(self):
        self.populate()
        with open_collection(self.db) as client:
            backup = export(client, "full")
            client.delete("/items/1/copies/2").raise_for_status()
            preview = upload(client, backup).json()
            self.assertEqual((preview["source_schema"], preview["target_schema"]), (SCHEMA_VERSION, SCHEMA_VERSION))
            apply(client, preview).raise_for_status()
        with open_collection(self.db) as client, closing(sqlite3.connect(self.db)) as connection:
            self.assertEqual(connection.execute("SELECT copy_id,data_json FROM detail_record").fetchall(),
                             [(2, '{"work":"Battery replacement"}')])
            client.delete("/items/1/copies/2").raise_for_status()
            for table in ("detail_record", "copy_component", "catalog_source"):
                self.assertIsNone(connection.execute(f"SELECT 1 FROM {table}").fetchone())
            self.assertEqual(connection.execute("SELECT label FROM component").fetchall(), [("Cartridge",)])
            self.assertEqual(connection.execute("SELECT id FROM owned_copy ORDER BY id").fetchall(), [(1,), (3,)])

    def test_local_field_photo_schema_converts_to_row_links_and_keeps_its_checkpoint(self):
        self.enterContext(patch("app.media.MEDIA_DIR", self.root / "media"))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.root / "media/copies"))
        inventory_id = str(uuid4())
        draft = {
            "request_id": str(uuid4()), "descriptions": ["Label", "Stamp"],
            "inventory": [{"id": inventory_id, "state": "extra", "extra_label": "Cartridge"}],
            "photo_inventory_ids": [inventory_id, inventory_id],
        }
        content = base64.b64decode(read_fixture("retries.json")["photo"])
        files = [("files", (name, content, "image/png")) for name in ("label.png", "stamp.png")]
        address = "/items/1/copies/with-photos"
        with open_collection(self.db) as client:
            item(client)
            response = client.post(address, data={"draft": json.dumps(draft)}, files=files)
            response.raise_for_status()
            saved = response.json()
        media = {photo["file_path"]: (self.root / photo["file_path"].lstrip("/")).read_bytes()
                 for photo in saved["owned_copies"][0]["photos"]}
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("DROP TABLE item_edition")
            connection.execute("PRAGMA user_version=5")
            connection.execute("ALTER TABLE inventory_photo RENAME TO row_links")
            historical = [row for row in database.field_photo_schema() if row[2] == "inventory_photo"]
            connection.execute(next(row[3] for row in historical if row[0] == "table"))
            connection.execute("""
                INSERT INTO inventory_photo (photo_id,item_id,copy_id,inventory_id,field)
                SELECT photo_id,item_id,copy_id,inventory_id,
                       CASE WHEN photo_id=(SELECT min(photo_id) FROM row_links) THEN 'label_product_code'
                            ELSE 'case_stamp' END
                FROM row_links
            """)
            connection.execute("DROP TABLE row_links")
            connection.execute(next(row[3] for row in historical if row[0] == "index"))
        previous = self.db.read_bytes()
        with self.assertRaises(InvalidBackup):
            database.read_references(self.db, validate=True)
        for _ in range(2):
            with open_collection(self.db) as client:
                self.assertEqual(client.get("/items/1").json(), saved)
                self.assertEqual(client.post(address, data={"draft": json.dumps(draft)}, files=files).json(), saved)
        checkpoint, = (self.root / recovery.WORKSPACE).glob("before-upgrade-*/collection.db")
        self.assertEqual(checkpoint.read_bytes(), previous)
        self.assertEqual({path: (self.root / path.lstrip("/")).read_bytes() for path in media}, media)
        self.assertEqual(database.read_references(self.db, validate=True), {path.lstrip("/") for path in media})

    def test_archived_gba_fields_preserve_zero_and_reject_wrong_width_type_or_owner(self):
        def validate(data):
            validate_detail("game_header", {"family": "GBA", **data}, item_type="game", on_copy=True, inventory=True)

        validate({"revision": 0, "complement": 65, "game_code": "AXVE", "maker_code": "01", "logo_valid": False})
        for invalid in ({"revision": True}, {"complement": 256}, {"game_code": "ABC"},
                        {"maker_code": "123"}, {"internal_title": "é" * 7}):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                validate(invalid)
        for kind, data in (("service", {"work": "Repair"}), ("machine", {"installed_firmware": "A"}),
                           ("game_build", {"installed_version": "1.2"}), ("unknown", {"value": 1})):
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                validate_detail(kind, data, item_type="game", on_copy=False, inventory=False)

    def test_copy_removal_retains_shared_source_and_item_deletion_cleans_dependencies(self):
        self.populate()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("UPDATE edition SET source_id=?", ("a"*32,))
        with open_collection(self.db) as client, closing(sqlite3.connect(self.db)) as connection:
            client.delete("/items/1/copies/2").raise_for_status()
            self.assertEqual(connection.execute("SELECT method FROM catalog_source").fetchall(), [("inspection",)])
            client.delete("/items/1").raise_for_status()
            self.assertIsNone(connection.execute("SELECT 1 FROM catalog_source").fetchone())
            self.assertEqual(client.get("/items/2").status_code, 200)

    def test_invalid_detail_never_replaces_destination(self):
        with TemporaryDirectory() as folder:
            destination = Path(folder).resolve() / "collection.db"
            self.populate()
            with open_collection(destination) as client:
                before = destination.read_bytes()
                for data in ('{"work":"a","work":"b"}', '{"work":true}', '{}', '{"work":NaN}', '{"serial":"1"}'):
                    with self.subTest(data=data), closing(sqlite3.connect(self.db)) as connection:
                        connection.execute("UPDATE detail_record SET data_json=?", (data,))
                        connection.commit()
                        with TemporaryDirectory() as staging:
                            stage = Path(staging)
                            (stage / "collection.db").write_bytes(self.db.read_bytes())
                            name = archive.pack(stage, "database", ["collection.db"], {})
                            self.assertEqual(upload(client, (stage / name).read_bytes()).status_code, 400)
                        self.assertEqual(destination.read_bytes(), before)
