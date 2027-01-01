import base64
from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from app.backup.archive import InvalidBackup
from app.backup.catalog import validate_catalog
from catalog_fixtures import build_collection, read_fixture
from test_articles import open_collection
from test_hardware import platform
from test_backups import apply, export, item, upload


COPIES = "/items/1/copies"


def observation(component, state, **fields):
    return {"id": str(uuid4()), "component_id": component["id"], "state": state, **fields}


class InventoryTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.photos = self.root / "media/copies"
        self.enterContext(patch("app.media.MEDIA_DIR", self.root / "media"))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.photos))
        self.photo = base64.b64decode(read_fixture("retries.json")["photo"])
        self.cart = {"id": str(uuid4()), "kind": "game", "label": "GBA cartridge"}
        self.box = {"id": str(uuid4()), "kind": "packaging", "label": "Box", "quantity": 1}
        self.extra = {"id": str(uuid4()), "state": "extra", "extra_label": "Insert"}

    def submit(self, client, draft):
        return client.post(COPIES + "/with-photos", data={"draft": json.dumps(draft)},
                           files={"files": ("front.png", self.photo, "image/png")})

    def test_game_disc_evidence_follows_inventory_through_retries_and_restore(self):
        game_disc = {"id": str(uuid4()), "kind": "disc", "label": "Game disc",
                     "expected_disc": {"catalog_id": "RETAIL-01", "family": "DVD-ROM", "original_version": "1.00"}}
        bonus_disc = {"id": str(uuid4()), "kind": "disc", "label": "Bonus disc"}
        matrix = {"kind": "matrix", "location": "Side A, layer 0", "value": " 001-A "}
        second_matrix = {"kind": "matrix", "location": "Side A, layer 1", "value": " 001-A "}
        mould = {"kind": "mould", "location": None, "value": "IFPI 0007"}
        pressing = {"catalog_id": "LABEL-002", "side": "A", "layers": 2,
                    "volume_id": " 0007_GAME ", "original_version": "01.02-004",
                    "track_layout": " 01 Data (Mode 1), 02–05 Audio ",
                    "ring_marks": [matrix, second_matrix, mould]}
        game = observation(game_disc, "substituted", observed_disc=pressing)
        bonus = observation(bonus_disc, "present", observed_disc={
            "volume_id": "0007_BONUS", "track_layout": "01 Audio",
            "ring_marks": [{"kind": "mastering", "location": None, "value": "IFPI L007"}],
        })
        legacy = {"request_id": str(uuid4()), "inventory": [observation(game_disc, "present")]}
        draft = {"request_id": str(uuid4()), "inventory": [game, bonus], "descriptions": ["Game disc"],
                 "photo_inventory_ids": [game["id"]]}
        with open_collection(self.db) as client:
            item(client, components=[game_disc, bonus_disc, self.box])
            response = client.post(COPIES, json=legacy)
            response.raise_for_status()
            first, = response.json()["owned_copies"]
            self.assertIsNone(first["inventory"][0]["observed_disc"])
            response = self.submit(client, draft)
            self.assertEqual(response.status_code, 200, response.text)
            saved = response.json()
            self.assertEqual(self.submit(client, draft).json(), saved)
            self.assertEqual(client.post(COPIES, json=legacy).json(), saved)
            second = saved["owned_copies"][1]
            observed = {row["id"]: row["observed_disc"] for row in second["inventory"]}
            self.assertEqual(observed[game["id"]], pressing)
            self.assertEqual(observed[bonus["id"]]["volume_id"], "0007_BONUS")
            self.assertEqual(observed[bonus["id"]]["track_layout"], "01 Audio")
            self.assertIsNone(observed[bonus["id"]]["original_version"])
            self.assertEqual(observed[bonus["id"]]["ring_marks"], bonus["observed_disc"]["ring_marks"])
            self.assertEqual(second["photos"][0]["inventory_id"], game["id"])
            photo_bytes = {path.name: path.read_bytes() for path in self.photos.iterdir()}
            address = f"{COPIES}/{second['id']}"
            for invalid in (
                dict(game, state="missing", quantity_seen=0),
                dict(game, observed_disc={"layers": 0}),
                dict(game, observed_disc={"volume_id": "0001\n0002"}),
                dict(game, observed_disc={"original_version": " "}),
                dict(game, state="unknown", observed_disc={"original_version": "1.02"}),
                dict(game, state="unknown", observed_disc={"track_layout": pressing["track_layout"]}),
                dict(game, observed_disc={"track_layout": "01 Data\n02 Audio"}),
                dict(game, observed_disc={"track_layout": " "}),
                dict(game, observed_disc={"track_layout": "A" * 257}),
                observation(self.box, "present", observed_disc={"track_layout": "01 Audio"}),
                dict(game, observed_disc={"ring_marks": [matrix, matrix]}),
                observation(self.box, "present", observed_disc=pressing),
            ):
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
                self.assertEqual(client.get("/items/1").json(), saved)
            response = client.patch("/items/1", json={"components": [bonus_disc, game_disc, self.box]})
            response.raise_for_status()
            reordered = response.json()
            self.assertEqual([part["id"] for part in reordered["components"]], [bonus_disc["id"], game_disc["id"], self.box["id"]])
            self.assertEqual(reordered["owned_copies"], saved["owned_copies"])

        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), reordered)
            backup = export(client, "full")
            without_volume = dict(pressing, volume_id=None)
            without_build = dict(without_volume, original_version=None)
            without_layout = dict(without_build, track_layout=None)
            for patch, expected in (
                ({"notes": "Reviewed disc"}, pressing),
                ({"observed_disc": {"volume_id": None}}, without_volume),
                ({"observed_disc": {"original_version": None}}, without_build),
                ({"observed_disc": {"track_layout": None}}, without_layout),
                ({"observed_disc": {"catalog_id": None, "ring_marks": [second_matrix, mould]}},
                 dict(without_layout, catalog_id=None, ring_marks=[second_matrix, mould])),
                ({"observed_disc": {"ring_marks": None}}, dict(without_layout, catalog_id=None, ring_marks=None)),
                ({"observed_disc": None}, None),
            ):
                for _ in range(2):
                    response = client.put(address, json={"inventory": [dict(
                        {key: value for key, value in game.items() if key != "observed_disc"}, **patch,
                    ), {key: value for key, value in bonus.items() if key != "observed_disc"}]})
                    response.raise_for_status()
                    updated = response.json()
                    self.assertEqual(updated["owned_copies"][0], first)
                    rows = {row["id"]: row["observed_disc"] for row in updated["owned_copies"][1]["inventory"]}
                    self.assertEqual(rows, {game["id"]: expected, bonus["id"]: observed[bonus["id"]]})
                    self.assertEqual(updated["components"], reordered["components"])
                    self.assertEqual(updated["owned_copies"][1]["photos"], second["photos"])
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(self.submit(client, draft).json(), reordered)
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, photo_bytes)
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute("""
                    UPDATE detail_record SET data_json='{"volume_id":" "}'
                    WHERE json_extract(data_json, '$.volume_id')='0007_BONUS'
                """)
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()
                connection.execute("""
                    UPDATE detail_record SET data_json='{"track_layout":""}'
                    WHERE json_extract(data_json, '$.track_layout')='01 Audio'
                """)
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()
                connection.execute("UPDATE catalog_identifier SET location=NULL WHERE scheme='matrix'")
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()

    def test_upgraded_collection_can_record_pressing_without_replacing_legacy_copies(self):
        build_collection(self.root, version=4)
        disc = {"id": str(uuid4()), "kind": "disc", "label": "Bonus disc"}
        with open_collection(self.db) as client:
            before = client.get("/items/1").json()["owned_copies"]
            client.patch("/items/1", json={"components": [disc]}).raise_for_status()
            line = observation(disc, "present", observed_disc={"catalog_id": "0002"})
            response = client.put(f"{COPIES}/{before[0]['id']}", json={
                "notes": before[0]["notes"], "inventory": [line],
            })
            response.raise_for_status()
            updated = response.json()
            self.assertEqual(updated["owned_copies"][0]["id"], before[0]["id"])
            self.assertEqual(updated["owned_copies"][0]["photos"], before[0]["photos"])
            self.assertEqual(updated["owned_copies"][1:], before[1:])
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), updated)
            copy, *other_copies = updated["owned_copies"]
            self.assertEqual(copy["inventory"][0]["observed_disc"], {
                "catalog_id": "0002", "side": None, "layers": None, "ring_marks": None,
                "volume_id": None, "original_version": None, "track_layout": None,
            })
            response = client.put(f"{COPIES}/{copy['id']}", json={
                "inventory": [dict(line, observed_disc={
                    "volume_id": "DISC_0002", "original_version": "0.02", "track_layout": "01 Data",
                })],
            })
            response.raise_for_status()
            edited, *unchanged = response.json()["owned_copies"]
            self.assertEqual(edited["inventory"][0]["id"], line["id"])
            self.assertEqual(edited["inventory"][0]["observed_disc"], {
                "catalog_id": "0002", "side": None, "layers": None, "ring_marks": None,
                "volume_id": "DISC_0002", "original_version": "0.02", "track_layout": "01 Data",
            })
            self.assertEqual(edited["photos"], copy["photos"])
            self.assertEqual(unchanged, other_copies)

    def test_row_photos_keep_their_owner_on_retry_restart_and_full_restore(self):
        expected = observation(self.cart, "unknown")
        extra = self.extra
        files = [("files", (name, self.photo, "image/png")) for name in ("cart.png", "insert.png", "overall.png")]
        draft = {
            "request_id": str(uuid4()), "descriptions": ["Cartridge", "Insert", "Overall"],
            "inventory": [expected, extra], "photo_inventory_ids": [expected["id"], extra["id"], None],
        }
        with open_collection(self.db) as client:
            item(client, components=[self.cart])
            response = client.post(COPIES + "/with-photos", data={"draft": json.dumps(draft)}, files=files)
            response.raise_for_status()
            saved = response.json()
            copy, = saved["owned_copies"]
            self.assertEqual({photo["name"]: photo["inventory_id"] for photo in copy["photos"]},
                             {"cart.png": expected["id"], "insert.png": extra["id"], "overall.png": None})
            self.assertEqual(next(row["state"] for row in copy["inventory"] if row["id"] == expected["id"]), "unknown")
            paths = {path.name: path.read_bytes() for path in self.photos.iterdir()}
            repeated = client.post(COPIES + "/with-photos", data={"draft": json.dumps(draft)}, files=files)
            self.assertEqual(repeated.json(), saved)
            changed = dict(draft, photo_inventory_ids=[extra["id"], expected["id"], None])
            self.assertEqual(client.post(COPIES + "/with-photos", data={"draft": json.dumps(changed)},
                                         files=files).status_code, 409)
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, paths)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            other = client.post(COPIES, json={"request_id": str(uuid4())})
            other.raise_for_status()
            copy_id = copy["id"]
            other_id = next(entry["id"] for entry in other.json()["owned_copies"] if entry["id"] != copy_id)
            invalid = {"request_id": str(uuid4()), "copy_id": other_id, "notes": "Roll back",
                       "photo_inventory_ids": [extra["id"]], "descriptions": [None]}
            response = client.post(COPIES + "/with-photos", data={"draft": json.dumps(invalid)}, files=files[:1])
            self.assertEqual(response.status_code, 422)
            self.assertEqual(client.get("/items/1").json(), other.json())
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, paths)
            backup = export(client, "full")
            response = client.put(f"{COPIES}/{copy_id}", json={"inventory": [expected]})
            response.raise_for_status()
            edited = next(entry for entry in response.json()["owned_copies"] if entry["id"] == copy_id)
            self.assertEqual({photo["name"]: photo["inventory_id"] for photo in edited["photos"]},
                             {"cart.png": expected["id"], "insert.png": None, "overall.png": None})
            cart_photo = next(photo for photo in edited["photos"] if photo["name"] == "cart.png")
            removal = {"request_id": str(uuid4()), "copy_id": copy_id, "changes": [{
                "id": cart_photo["id"], "file_path": cart_photo["file_path"], "remove": True,
            }]}
            response = client.post(COPIES + "/with-photos", data={"draft": json.dumps(removal)})
            response.raise_for_status()
            self.assertFalse((self.photos / Path(cart_photo["file_path"]).name).exists())
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), other.json())
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, paths)

    def test_schema_four_upgrade_keeps_existing_copy_photos_as_general_photos(self):
        build_collection(self.root, version=4)
        photos = {path.name: path.read_bytes() for path in self.photos.iterdir()}
        self.assertTrue(photos)
        with open_collection(self.db) as client:
            response = client.get("/items/1")
            response.raise_for_status()
            saved = [photo for copy in response.json()["owned_copies"] for photo in copy["photos"]]
            self.assertTrue(saved)
            self.assertTrue(all(photo["inventory_id"] is None for photo in saved))
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, photos)
            export(client, "full")

    def test_label_product_code_survives_retry_restart_and_restore_on_its_cartridge(self):
        expected = "AGB-AXVE-USA"
        printed = " 00-AGB-AXVE  EUR "
        header = {"game_code": "AXVE", "revision": 0}
        line = observation(self.cart, "substituted")
        draft = {"request_id": str(uuid4()), "descriptions": ["Front label"], "inventory": [
            dict(line, label_product_code=printed, case_stamp="012 A", gba_header=header),
        ]}
        with open_collection(self.db) as client:
            item(client, components=[dict(self.cart, printed_code=expected), self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            first_draft = {"request_id": str(uuid4()), "inventory": [
                observation(self.cart, "present", label_product_code=expected),
            ]}
            client.post(COPIES, json=first_draft).raise_for_status()
            response = self.submit(client, draft)
            response.raise_for_status()
            saved = response.json()
            self.assertEqual(self.submit(client, draft).json(), saved)
            first, second = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(first["inventory"][0]["label_product_codes"], [expected])
            self.assertEqual(second["inventory"][0]["label_product_codes"], [printed])
            address = COPIES + "/" + str(second["id"])
            for invalid in [
                dict(line, label_product_code=" "), dict(line, label_product_code="A\nB"),
                dict(line, label_product_code="a" * 257), dict(line, state="unknown", label_product_code="A"),
                dict(line, state="missing", label_product_code="A"),
                observation(self.box, "present", label_product_code="A"),
            ]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            changed = dict(draft, inventory=[dict(draft["inventory"][0], label_product_code="changed")])
            self.assertEqual(self.submit(client, changed).status_code, 409)
            with closing(sqlite3.connect(self.db)) as connection:
                codes = connection.execute("""
                    SELECT identifier.value, source.method, identifier.component_id
                    FROM catalog_identifier AS identifier JOIN catalog_source AS source ON source.id=identifier.source_id
                    WHERE identifier.copy_id=? AND identifier.scheme='product' AND identifier.location='front_label'
                """, (second["id"],)).fetchall()
                self.assertEqual(codes, [(printed, "inspection", None)])
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for fields, readings in [
                ({"notes": "Label checked"}, [printed]),
                ({"label_product_code": "AGB-AXVE-EUR"}, ["AGB-AXVE-EUR"]),
                ({"label_product_code": None}, []),
            ]:
                response = client.put(address, json={"inventory": [dict(line, **fields)]})
                response.raise_for_status()
                updated = response.json()
                untouched, edited = sorted(updated["owned_copies"], key=lambda copy: copy["id"])
                self.assertEqual(untouched, first)
                self.assertEqual(updated["components"], saved["components"])
                part, = edited["inventory"]
                self.assertEqual(part["label_product_codes"], readings)
                self.assertEqual(part["case_stamps"], ["012 A"])
                self.assertEqual(part["gba_headers"], [header])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(self.submit(client, draft).json(), saved)

    def test_multiple_label_product_codes_block_changes_to_that_field_only(self):
        line = observation(self.cart, "present")
        with open_collection(self.db) as client:
            item(client, components=[self.cart], details={"type_name": "game", "game_platform_id": platform(client)})
            response = client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [
                dict(line, label_product_code="AGB-AXVE-USA"),
            ]})
            response.raise_for_status()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("""
                INSERT INTO catalog_identifier (id,item_id,copy_id,inventory_id,source_id,scheme,location,value)
                SELECT ?,item_id,copy_id,inventory_id,source_id,scheme,location,'AGB-AXVE-EUR' FROM catalog_identifier
            """, (uuid4().hex,))
        with open_collection(self.db) as client:
            address = COPIES + "/1"
            blocked = client.put(address, json={"inventory": [dict(line, label_product_code=None)]})
            self.assertEqual(blocked.status_code, 409)
            response = client.put(address, json={"inventory": [dict(line, case_stamp="12")]})
            response.raise_for_status()
            part, = response.json()["owned_copies"][0]["inventory"]
            self.assertCountEqual(part["label_product_codes"], ["AGB-AXVE-USA", "AGB-AXVE-EUR"])
            self.assertEqual(part["case_stamps"], ["12"])

    def test_save_memory_report_survives_retry_restart_and_restore_on_its_cartridge(self):
        report = {"technology": "Flash", "source": "Reader 1.2"}
        line = observation(self.cart, "present", flash_marking="MX29L010TC-15",
                           gba_header={"game_code": "AXVE", "revision": 0})
        draft = {"request_id": str(uuid4()), "descriptions": ["Cartridge"],
                 "inventory": [dict(line, save_memory_report=report)]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            old_copy = client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [
                observation(self.cart, "present", flash_marking="MX29L010TC-15"),
            ]})
            old_copy.raise_for_status()
            response = self.submit(client, draft)
            response.raise_for_status()
            saved = response.json()
            self.assertEqual(self.submit(client, draft).json(), saved)
            first, second = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(first["inventory"][0]["save_memory_reports"], [])
            part, = second["inventory"]
            self.assertEqual(part["save_memory_reports"], [report])
            address = f'{COPIES}/{second["id"]}'
            for invalid in [
                dict(line, save_memory_report={"technology": " "}),
                dict(line, save_memory_report={"technology": "Flash", "source": "a\nb"}),
                dict(line, state="unknown", flash_marking=None, gba_header=None, save_memory_report=report),
                observation(self.box, "present", save_memory_report=report),
            ]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            changed = dict(draft, inventory=[dict(line, save_memory_report=None)])
            self.assertEqual(self.submit(client, changed).status_code, 409)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            identity = {key: line[key] for key in ("id", "component_id", "state")}
            corrected = {"technology": "EEPROM", "source": None}
            for fields, reports in [({}, [report]), ({"save_memory_report": corrected}, [corrected]),
                                    ({"save_memory_report": None}, [])]:
                for _ in range(2):
                    response = client.put(address, json={"inventory": [dict(identity, **fields)]})
                    response.raise_for_status()
                    untouched, edited = sorted(response.json()["owned_copies"], key=lambda copy: copy["id"])
                    self.assertEqual(untouched, first)
                    self.assertEqual(edited["inventory"], [dict(part, save_memory_reports=reports)])
            with closing(sqlite3.connect(self.db)) as db:
                sources = db.execute("""
                    SELECT s.method, s.locator, d.status FROM detail_record d
                    JOIN catalog_source s ON s.id = d.source_id WHERE d.kind = 'file_report'
                """).fetchall()
                self.assertCountEqual(sources, [("report", "Reader 1.2", "superseded"), ("report", None, "superseded")])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            self.assertEqual(self.submit(client, draft).json(), saved)

    def test_save_memory_edits_preserve_other_file_facts_and_leave_conflicts_visible(self):
        line = observation(self.cart, "present")
        report = {"technology": "Flash", "source": "Reader 1.2"}
        with open_collection(self.db) as client:
            item(client, components=[self.cart], details={"type_name": "game", "game_platform_id": platform(client)})
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [
                dict(line, save_memory_report=report),
            ]}).raise_for_status()
        facts = {"scope": "file", "measured_bytes": 4096}
        with closing(sqlite3.connect(self.db)) as connection, connection:
            source_id, = connection.execute("SELECT source_id FROM detail_record").fetchone()
            connection.execute("UPDATE detail_record SET data_json=?", (json.dumps(dict(facts, save_type="Flash")),))
        with open_collection(self.db) as client:
            address = f"{COPIES}/1"
            corrected = {"technology": "EEPROM", "source": "Reader 1.3"}
            client.put(address, json={"inventory": [dict(line, save_memory_report=corrected)]}).raise_for_status()
            with closing(sqlite3.connect(self.db)) as connection, connection:
                data_json, = connection.execute("""
                    SELECT data_json FROM detail_record WHERE source_id=? AND status='accepted'
                """, (source_id,)).fetchone()
                self.assertEqual(json.loads(data_json), facts)
                connection.execute("UPDATE detail_record SET status='accepted' WHERE status='superseded'")
            response = client.put(address, json={"inventory": [dict(line, save_memory_report=None)]})
            self.assertEqual(response.status_code, 409)
            response = client.put(address, json={"inventory": [dict(line, case_stamp="12")]})
            response.raise_for_status()
            part, = response.json()["owned_copies"][0]["inventory"]
            self.assertCountEqual(part["save_memory_reports"], [report, corrected])
            self.assertEqual(part["case_stamps"], ["12"])

    def test_board_part_markings_have_separate_sources_and_survive_retry_restart_and_restore(self):
        line = observation(self.cart, "present")
        inspected = dict(line, rom_marking="AGB-AXVE-0", flash_marking="MX29L010TC-15",
                         rtc_marking="S-3511A", battery_marking="CR1616", panel_position="I-5")
        draft = {"request_id": str(uuid4()), "descriptions": ["Chips"], "inventory": [inspected]}

        def marking_records():
            with closing(sqlite3.connect(self.db)) as db:
                rows = db.execute("SELECT id, source_id, data_json FROM detail_record "
                                  "WHERE kind='board_part' AND status='accepted'")
                records = [(key, source, json.loads(data)) for key, source, data in rows]
                return [record for record in records if "marking" in record[2]]

        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [
                observation(self.cart, "present")]}).raise_for_status()
            self.submit(client, draft).raise_for_status()
            saved = self.submit(client, draft).json()
            other, boxed = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            for field in ("rom_markings", "flash_markings", "rtc_markings", "battery_markings"):
                self.assertEqual(other["inventory"][0][field], [])
            self.assertEqual(boxed["inventory"][0]["rom_markings"], ["AGB-AXVE-0"])
            self.assertEqual(boxed["inventory"][0]["flash_markings"], ["MX29L010TC-15"])
            self.assertEqual(boxed["inventory"][0]["rtc_markings"], ["S-3511A"])
            self.assertEqual(boxed["inventory"][0]["battery_markings"], ["CR1616"])
            address = COPIES + "/" + str(boxed["id"])
            for invalid in [dict(line, rom_marking=" "), dict(line, flash_marking="a" * 257),
                            dict(line, state="missing", rtc_marking="X"), dict(line, rtc_marking=" "),
                            dict(line, state="unknown", flash_marking="X"),
                            observation(self.box, "present", rom_marking="Y"),
                            dict(line, battery_marking="CR\n1616"), dict(line, state="missing", battery_marking="CR1616"),
                            observation(self.box, "present", battery_marking="CR1616")]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            changed = dict(draft, inventory=[dict(inspected, rom_marking="B")])
            self.assertEqual(self.submit(client, changed).status_code, 409)
            records = marking_records()
            self.assertEqual(len({source for _, source, _ in records}), 4)
            self.assertCountEqual([facts for _, _, facts in records], [
                {"function": "ROM", "marking": "AGB-AXVE-0"}, {"function": "flash", "marking": "MX29L010TC-15"},
                {"function": "RTC", "marking": "S-3511A"}, {"function": "battery", "marking": "CR1616"}])
            flash = next(row for row in records if row[2]["function"] == "flash")
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for part_function, field, corrected in [
                ("battery", "battery_marking", "CR2025"),
                ("RTC", "rtc_marking", "S-3511B"),
            ]:
                unaffected = [row for row in marking_records() if row[2]["function"] != part_function]
                for marking, expected in [(corrected, [corrected]), (None, [])]:
                    result = client.put(address, json={"inventory": [dict(line, **{field: marking})]})
                    result.raise_for_status()
                    untouched, edited = sorted(result.json()["owned_copies"], key=lambda copy: copy["id"])
                    self.assertEqual(untouched, other)
                    self.assertEqual(edited["inventory"][0][f"{field}s"], expected)
                    for record in unaffected:
                        self.assertIn(record, marking_records())
            for fields, rom, memory in [
                ({"rom_marking": "00-b"}, ["00-b"], ["MX29L010TC-15"]),
                ({"rom_marking": None}, [], ["MX29L010TC-15"]),
                ({"flash_marking": None, "rom_marking": "C"}, ["C"], []),
            ]:
                for _ in range(2):
                    result = client.put(address, json={"inventory": [dict(line, **fields)]})
                    result.raise_for_status()
                    untouched, edited = sorted(result.json()["owned_copies"], key=lambda copy: copy["id"])
                    self.assertEqual(untouched, other)
                    part, = edited["inventory"]
                    self.assertEqual(part["rom_markings"], rom)
                    self.assertEqual(part["flash_markings"], memory)
                    self.assertEqual(part["panel_positions"], ["I-5"])
                    if memory:
                        self.assertIn(flash, marking_records())
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(self.submit(client, draft).json(), saved)
            self.assertCountEqual(marking_records(), records)

    def test_panel_position_changes_independently_or_together_with_board_revision(self):
        line = observation(self.cart, "present")
        draft = {"request_id": str(uuid4()), "inventory": [dict(line, panel_position="01-b", pcb_revision="A")]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            saved = client.post(COPIES, json=draft).json()
            copy, = saved["owned_copies"]
            address = COPIES + "/" + str(copy["id"])
            self.assertEqual(copy["inventory"][0]["panel_positions"], ["01-b"])
            for invalid in [dict(line, panel_position=" "), dict(line, panel_position="x" * 257),
                            dict(line, state="unknown", panel_position="I-5"),
                            observation(self.box, "present", panel_position="I-5")]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            self.assertEqual(client.post(COPIES, json=draft).json(), saved)
            for fields, positions, revisions in [
                ({"panel_position": "I-5"}, ["I-5"], ["A"]),
                ({"panel_position": None}, [], ["A"]),
                ({"pcb_revision": "B", "panel_position": "J-3"}, ["J-3"], ["B"]),
                ({"pcb_revision": None, "panel_position": "K-6"}, ["K-6"], []),
            ]:
                for _ in range(2):
                    result = client.put(address, json={"inventory": [dict(line, **fields)]})
                    result.raise_for_status()
                    part, = result.json()["owned_copies"][0]["inventory"]
                    self.assertEqual(part["panel_positions"], positions)
                    self.assertEqual(part["pcb_revisions"], revisions)

    def test_board_revision_keeps_other_board_facts_and_survives_restore(self):
        line = observation(self.cart, "present")
        header = {"game_code": "AXVE", "revision": 0}
        inspected = dict(line, pcb_revision="AGB-E05-01", panel_position="I-5", case_stamp="12", gba_header=header)
        draft = {"request_id": str(uuid4()), "descriptions": ["Board"], "inventory": [inspected]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [
                observation(self.cart, "present")]}).raise_for_status()
            self.submit(client, draft).raise_for_status()
            saved = self.submit(client, draft).json()
            other, boxed = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(other["inventory"][0]["panel_positions"], [])
            self.assertEqual(boxed["inventory"][0]["panel_positions"], ["I-5"])
            self.assertEqual(other["inventory"][0]["pcb_revisions"], [])
            self.assertEqual(boxed["inventory"][0]["pcb_revisions"], ["AGB-E05-01"])
            address = COPIES + "/" + str(boxed["id"])
            for invalid in [dict(line, pcb_revision=" "), dict(line, pcb_revision="a" * 257),
                            dict(line, state="unknown", pcb_revision="A"),
                            observation(self.box, "present", pcb_revision="B")]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            changed = dict(draft, inventory=[dict(inspected, pcb_revision="B")])
            self.assertEqual(self.submit(client, changed).status_code, 409)

        with closing(sqlite3.connect(self.db)) as db:
            source, = db.execute("SELECT source_id FROM detail_record WHERE kind='board_part'").fetchone()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for fields, expected in [({}, ["AGB-E05-01"]), ({"pcb_revision": "02-b"}, ["02-b"]),
                                     ({"pcb_revision": "02-b"}, ["02-b"]), ({"pcb_revision": None}, [])]:
                result = client.put(address, json={"inventory": [dict(line, **fields)]})
                result.raise_for_status()
                untouched, edited = sorted(result.json()["owned_copies"], key=lambda copy: copy["id"])
                self.assertEqual(untouched, other)
                self.assertEqual(edited["inventory"][0]["panel_positions"], ["I-5"])
                self.assertEqual(edited["inventory"][0]["pcb_revisions"], expected)
                self.assertEqual(edited["inventory"][0]["case_stamps"], ["12"])
                self.assertEqual(edited["inventory"][0]["gba_headers"], [header])
            with closing(sqlite3.connect(self.db)) as db:
                rows = db.execute("SELECT source_id, data_json FROM detail_record "
                                  "WHERE kind='board_part' AND status='accepted'").fetchall()
                self.assertEqual([(key, json.loads(data)) for key, data in rows], [(source, {"panel_position": "I-5"})])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(self.submit(client, draft).json(), saved)

    def test_case_stamp_is_independent_of_header_and_other_cartridges(self):
        header = {"game_code": "AXVE", "revision": 0}
        line = observation(self.cart, "present")
        draft = {"request_id": str(uuid4()), "inventory": [dict(line, case_stamp="012-a B", gba_header=header)]}
        other = {"request_id": str(uuid4()), "descriptions": ["Front"],
                 "inventory": [observation(self.cart, "present", case_stamp="12")]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            client.post(COPIES, json=draft).raise_for_status()
            saved = self.submit(client, other).json()
            first, second = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(first["inventory"][0]["case_stamps"], ["012-a B"])
            self.assertEqual(first["inventory"][0]["gba_headers"], [header])
            self.assertEqual(second["inventory"][0]["case_stamps"], ["12"])
            self.assertEqual(second["inventory"][0]["gba_headers"], [])
            address = COPIES + "/" + str(first["id"])
            for value in [" ", "A\nB", "a" * 257, 12]:
                invalid = dict(line, case_stamp=value)
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            box = observation(self.box, "present", case_stamp="99")
            self.assertEqual(client.put(address, json={"inventory": [line, box]}).status_code, 422)
            changed = dict(draft, inventory=[dict(line, case_stamp="99", gba_header=header)])
            self.assertEqual(client.post(COPIES, json=changed).status_code, 409)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for fields, expected in [({"notes": "Seen"}, ["012-a B"]), ({"case_stamp": "12"}, ["12"]),
                                     ({"case_stamp": None}, [])]:
                result = client.put(address, json={"inventory": [dict(line, **fields)]})
                result.raise_for_status()
                updated, untouched = sorted(result.json()["owned_copies"], key=lambda copy: copy["id"])
                self.assertEqual(updated["inventory"][0]["case_stamps"], expected)
                self.assertEqual(updated["inventory"][0]["gba_headers"], [header])
                self.assertEqual(untouched, second)
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.post(COPIES, json=draft).json(), saved)
            self.assertEqual(self.submit(client, other).json(), saved)

    def test_header_stays_on_one_cartridge_after_retry_restart_and_restore(self):
        header = {"game_code": "AXVE", "revision": 0}
        line = observation(self.cart, "present", gba_header=header)
        draft = {"request_id": str(uuid4()), "descriptions": ["Front"], "inventory": [line]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [observation(self.cart, "present")]}).raise_for_status()
            self.submit(client, draft).raise_for_status()
            saved = self.submit(client, draft).json()
            loose, boxed = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(loose["inventory"][0]["gba_headers"], [])
            self.assertEqual(boxed["inventory"][0]["gba_headers"], [header])
            address = COPIES + "/" + str(boxed["id"])
            for invalid in [{"game_code": "ABC"}, {"game_code": "ABCDE"}, {"revision": True},
                            {"revision": -1}, {"revision": 256}, {"revision": 1.5}, {}]:
                response = client.put(address, json={"inventory": [dict(line, gba_header=invalid)]})
                self.assertEqual(response.status_code, 422, response.text)
            for invalid in [observation(self.box, "present", gba_header=header),
                            dict(line, state="missing", quantity_seen=0)]:
                self.assertEqual(client.put(address, json={"inventory": [invalid]}).status_code, 422)
            self.assertEqual(client.get("/items/1").json(), saved)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            plain = {key: value for key, value in line.items() if key != "gba_header"}
            for fields, expected in [({}, [header]), ({"gba_header": {"revision": 255}},
                                     [{"game_code": None, "revision": 255}]), ({"gba_header": None}, [])]:
                result = client.put(address, json={"inventory": [dict(plain, **fields)]})
                result.raise_for_status()
                copy = next(c for c in result.json()["owned_copies"] if c["id"] == boxed["id"])
                self.assertEqual(copy["inventory"][0]["gba_headers"], expected)
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(self.submit(client, draft).json(), saved)

    def test_independent_copies_and_replays_after_restart_and_full_restore(self):
        loose = {"request_id": str(uuid4()), "inventory": [
            observation(self.cart, "present"), observation(self.box, "missing", quantity_seen=0)]}
        boxed = {"request_id": str(uuid4()), "descriptions": ["Front"], "inventory": [
            observation(self.box, "present", quantity_seen=1), self.extra]}
        with open_collection(self.db) as client:
            item(client, components=[self.cart, self.box])
            client.post(COPIES, json=loose).raise_for_status()
            self.submit(client, boxed).raise_for_status()
            saved = client.patch("/items/1", json={"edition": {"edition_label": "USA"}}).json()
            first, second = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            counts = {line["state"]: line["quantity_seen"] for line in first["inventory"]}
            self.assertEqual(counts, {"present": None, "missing": 0})
            self.assertCountEqual([line["extra_label"] for line in second["inventory"]], ["Insert", None])
            self.assertEqual(len(second["photos"]), 1)
            original = {path: path.read_bytes() for path in self.photos.iterdir()}
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            remaining = client.delete(COPIES + "/2").json()
            self.assertEqual(remaining["owned_copies"], [first])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.post(COPIES, json=loose).json(), saved)
            self.assertEqual(self.submit(client, boxed).json(), saved)
            self.assertEqual(client.post(COPIES, json=dict(loose, inventory=[])).status_code, 409)
            self.assertEqual(self.submit(client, dict(boxed, inventory=[])).status_code, 409)
            self.assertEqual({path: path.read_bytes() for path in self.photos.iterdir()}, original)

    def test_invalid_photo_edit_rolls_back_receipt_notes_and_upload(self):
        with open_collection(self.db) as client:
            item(client, components=[self.cart])
            item(client, components=[self.box])
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [self.extra]}).raise_for_status()
            before = client.post(COPIES, json={"request_id": str(uuid4())}).json()
            edit = {"request_id": str(uuid4()), "copy_id": 2, "notes": "New", "descriptions": [None]}
            for line, status in [(self.extra, 409), (observation(self.box, "present"), 422),
                                 (dict(self.extra, id=str(uuid4()), source_id=str(uuid4())), 422)]:
                rejected = self.submit(client, dict(edit, inventory=[line]))
                self.assertEqual(rejected.status_code, status, rejected.text)
                self.assertEqual(client.get("/items/1").json(), before)
                self.assertFalse(list(self.photos.iterdir()))
            corrected = dict(edit, inventory=[observation(self.cart, "substituted")])
            result = self.submit(client, corrected)
            result.raise_for_status()
            self.assertEqual(self.submit(client, corrected).json(), result.json())
            self.assertEqual(len(list(self.photos.iterdir())), 1)

    def test_upgrade_preserves_unchecked_and_legacy_writes_preserve_inventory(self):
        build_collection(self.root, version=2)
        with open_collection(self.db) as client:
            saved = client.patch("/items/1", json={"components": [self.cart]}).json()
            copy = saved["owned_copies"][0]
            self.assertEqual(copy["inventory"], [])
            address = COPIES + "/" + str(copy["id"])
            line = observation(self.cart, "unknown", notes="Sealed")
            client.put(address, json={"inventory": [line]}).raise_for_status()
            client.put(address, json={"notes": "Legacy write"}).raise_for_status()
            old = read_fixture("retries.json")["draft"]
            self.assertEqual(client.post(COPIES, json=dict(old, inventory=[])).status_code, 409)
        with open_collection(self.db) as client:
            saved = client.get("/items/1").json()["owned_copies"][0]
            self.assertEqual(saved["inventory"][0]["notes"], "Sealed")
            self.assertEqual(saved["photos"], copy["photos"])
            cleared = client.put(address, json={"inventory": []}).json()
            self.assertEqual(cleared["owned_copies"][0]["inventory"], [])

    def test_rejected_counts_or_duplicate_ids_do_not_reserve_a_copy(self):
        with open_collection(self.db) as client:
            item(client, components=[dict(self.box, quantity=2)])
            part = observation(self.box, "partial", quantity_seen=1)
            request_id = str(uuid4())
            for lines, status in [
                (None, 422), ([part, self.extra, self.extra], 409), ([part, dict(part, id=str(uuid4()))], 409),
                ([dict(part, state="present")], 409), ([dict(part, quantity_seen=2)], 409),
                ([dict(part, state="missing")], 422), ([dict(self.extra, extra_label=" ")], 422),
                *[([dict(part, quantity_seen=count)], 422) for count in [0, None, False, -1, 1.5, 2**63]],
            ]:
                with self.subTest(lines=lines):
                    result = client.post(COPIES, json={"request_id": request_id, "inventory": lines})
                    self.assertEqual(result.status_code, status, result.text)
            saved = client.post(COPIES, json={"request_id": request_id, "inventory": [part]}).json()
            self.assertEqual([copy["id"] for copy in saved["owned_copies"]], [1])

    def test_failed_replacement_restores_deleted_lines_and_allows_retry(self):
        with open_collection(self.db) as client:
            item(client, components=[self.cart])
            line = observation(self.cart, "unknown", notes="Unopened")
            before = client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [line]}).json()
            change = {"notes": "Opened", "inventory": [self.extra]}
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute("""
                    CREATE TRIGGER interrupt BEFORE INSERT ON copy_component
                    BEGIN SELECT RAISE(ABORT, 'Interrupted'); END
                """)
                self.assertEqual(client.put(COPIES + "/1", json=change).status_code, 409)
                self.assertEqual(client.get("/items/1").json(), before)
                connection.execute("DROP TRIGGER interrupt")
            saved = client.put(COPIES + "/1", json=change).json()
            self.assertEqual([row["id"] for row in saved["owned_copies"][0]["inventory"]], [self.extra["id"]])
            edited = client.put(COPIES + "/1", json={"inventory": [dict(self.extra, extra_label="Map")]}).json()
            self.assertEqual(edited["owned_copies"][0]["inventory"][0]["extra_label"], "Map")
