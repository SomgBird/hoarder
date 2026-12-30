from contextlib import closing
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from app.backup import archive
from catalog_fixtures import build_collection
from test_articles import open_collection
from test_backups import apply, export, item, upload


MODEL = {"type_name": "hardware", "kind": "handheld", "model": "AGB-001", "color": "Indigo"}


def platform(client, name="Game Boy Advance"):
    response = client.post("/reference/game-platforms", json={"name": name})
    response.raise_for_status()
    return response.json()["id"]


def claim(platform_id, role="accepts"):
    return {"id": str(uuid4()), "platform_id": platform_id, "role": role, "support": "native"}


class HardwareTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"

    def test_handheld_and_separate_unit_survive_restore_without_granting_game_ownership(self):
        with open_collection(self.db) as client:
            gba = platform(client)
            game = item(client, details={"type_name": "game", "game_platform_id": gba}, is_owned=False)
            support = claim(gba)
            model = item(client, details=MODEL, platform_support=[support], is_owned=False)
            self.assertEqual(model["owned_copies"], [])
            line = model["platform_support"][0]
            self.assertEqual(line["source_method"], "manual")
            self.assertEqual(line["platform"]["name"], "Game Boy Advance")
            self.assertEqual(model["details"]["model"], "AGB-001")
            unit = {"request_id": str(uuid4()), "notes": "Private unit", "unit_serial": "00-aB 07"}
            for _ in range(2):
                client.post("/items/2/copies", json=unit).raise_for_status()
            self.assertEqual(client.post("/items/2/copies", json=dict(unit, unit_serial="B")).status_code, 409)
            change = {"details": {"type_name": "hardware", "color": None, "revision": "01"},
                      "platform_support": [dict(support, support="limited", restrictions="Single player")]}
            for _ in range(2):
                response = client.patch("/items/2", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual(saved["platform_support"][0]["source_id"], line["source_id"])
                self.assertEqual(saved["details"]["kind"], "handheld")
                self.assertIsNone(saved["details"]["color"])
                self.assertEqual(saved["owned_copies"][0]["notes"], "Private unit")
                self.assertEqual([c["unit_serial"] for c in saved["owned_copies"]], ["00-aB 07"])
            listing = client.get("/items/itemlist")
            listing.raise_for_status()
            self.assertNotIn("Private unit", listing.text)
            self.assertNotIn("00-aB 07", listing.text)
            self.assertEqual(client.get("/items/itemlist", params={"q": "00-aB 07"}).json()["total"], 0)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/2").json(), saved)
            backup = export(client, "full")
            client.delete("/items/2").raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), game)
            self.assertEqual(client.get("/items/2").json(), saved)

    def test_firmware_is_per_unit_and_survives_retries_restart_and_full_restore(self):
        with open_collection(self.db) as client:
            item(client, details=MODEL)
            item(client, details={"type_name": "game"})
            path = "/items/1/copies"
            draft = {"request_id": str(uuid4()), "installed_firmware": "01.0-beta", "unit_serial": "A"}
            for _ in range(2):
                client.post(path, json=draft).raise_for_status()
            changed = dict(draft, installed_firmware="02")
            self.assertEqual(client.post(path, json=changed).status_code, 409)
            self.assertEqual(client.post("/items/2/copies", json={
                "request_id": str(uuid4()), "installed_firmware": "02",
            }).status_code, 422)
            for version in [" ", "X" * 4097]:
                self.assertEqual(client.put(path + "/1", json={"installed_firmware": version}).status_code, 422)
            client.post(path, json={"request_id": str(uuid4())}).raise_for_status()
            edit = {"copy_id": 2, "request_id": str(uuid4()), "installed_firmware": "Custom 2"}
            for _ in range(2):
                client.post(path + "/with-photos", data={"draft": json.dumps(edit)}).raise_for_status()
            saved = client.put(path + "/1", json={"notes": "Bench"}).json()
            self.assertEqual({unit["id"]: unit["installed_firmware"] for unit in saved["owned_copies"]},
                             {1: "01.0-beta", 2: "Custom 2"})
            self.assertNotIn("installed_firmware", saved["details"])
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for version in ["Updated", None]:
                units = client.put(path + "/1", json={"installed_firmware": version}).json()["owned_copies"]
                self.assertEqual({unit["id"]: unit["installed_firmware"] for unit in units},
                                 {1: version, 2: "Custom 2"})
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)

    def test_conflicting_accepted_firmware_preserves_both_sources_and_blocks_overwrite(self):
        with open_collection(self.db) as client:
            item(client, details=MODEL)
            for version in ["A", "B"]:
                client.post("/items/1/copies", json={
                    "request_id": str(uuid4()), "installed_firmware": version,
                }).raise_for_status()
            with closing(sqlite3.connect(self.db)) as db:
                db.execute("UPDATE detail_record SET copy_id=1 WHERE copy_id=2")
                db.commit()
            saved = client.get("/items/1").json()
            unit = next(copy for copy in saved["owned_copies"] if copy["id"] == 1)
            self.assertIsNone(unit["installed_firmware"])
            self.assertEqual({entry["value"] for entry in unit["firmware_conflicts"]}, {"A", "B"})
            self.assertEqual(len({entry["source_id"] for entry in unit["firmware_conflicts"]}), 2)
            response = client.put("/items/1/copies/1", json={"installed_firmware": "C"})
            self.assertEqual(response.status_code, 409)
            self.assertEqual(client.get("/items/1").json(), saved)

    def test_firmware_review_preserves_sources_and_other_machine_facts_after_restore(self):
        with open_collection(self.db) as client:
            item(client, details=MODEL)
            for version in ["A", "B", "B", "C"]:
                client.post("/items/1/copies", json={
                    "request_id": str(uuid4()), "installed_firmware": version,
                }).raise_for_status()
            with closing(sqlite3.connect(self.db)) as db:
                db.execute("UPDATE detail_record SET data_json=? WHERE copy_id=1",
                           (json.dumps({"installed_firmware": "A", "cpu": "ARM"}),))
                db.execute("UPDATE detail_record SET copy_id=1 WHERE copy_id IN (2,3)")
                db.commit()
            path = "/items/1/copies/1"
            saved = client.get("/items/1").json()
            units = {unit["id"]: unit for unit in saved["owned_copies"]}
            entries = units[1]["firmware_conflicts"]
            self.assertEqual(len(entries), 3)
            resolution = {"chosen": "B", "reviewed": entries}
            payload = {"firmware_resolution": resolution, "notes": "Reviewed"}
            for invalid in [
                dict(resolution, chosen="C"), dict(resolution, reviewed=entries[:2]),
                dict(resolution, reviewed=entries + entries[:1]),
                dict(resolution, reviewed=[dict(entries[0], source_id=str(uuid4())), *entries[1:]]),
                dict(resolution, reviewed=[dict(entries[0], value="Changed"), *entries[1:]]),
            ]:
                self.assertEqual(client.put(path, json=dict(payload, firmware_resolution=invalid)).status_code, 409)
            self.assertEqual(client.put(path, json=dict(payload, installed_firmware=None)).status_code, 409)
            self.assertEqual(client.put("/items/1/copies/4", json=payload).status_code, 409)
            self.assertEqual(client.get("/items/1").json(), saved)
            draft = dict(payload, request_id=str(uuid4()), copy_id=1)
            for _ in range(2):
                client.post("/items/1/copies/with-photos", data={"draft": json.dumps(draft)}).raise_for_status()
            resolved = client.put(path, json=payload).json()
            unit = next(copy for copy in resolved["owned_copies"] if copy["id"] == 1)
            self.assertEqual(unit["installed_firmware"], "B")
            self.assertEqual(unit["firmware_conflicts"], [])
            self.assertEqual(unit["firmware_evidence"], [
                dict(entry, status="accepted" if entry["value"] == "B" else "disputed") for entry in entries
            ])
            stale = dict(payload, firmware_resolution=dict(resolution, chosen="A"))
            self.assertEqual(client.put(path, json=stale).status_code, 409)
            with closing(sqlite3.connect(self.db)) as db:
                facts = db.execute("SELECT data_json FROM detail_record WHERE copy_id=1 AND status='accepted'")
                self.assertIn({"cpu": "ARM"}, [json.loads(row[0]) for row in facts])
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), resolved)
            backup = export(client, "full")
            client.delete("/items/1").raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), resolved)

    def test_unit_serial_is_optional_private_and_independent_even_when_identical(self):
        with open_collection(self.db) as client:
            item(client, details=MODEL)
            item(client, details={"type_name": "game"})
            for path, serial in [("2", "Secret"), ("1", "  "), ("1", "Secret\n01"), ("1", "A" * 257)]:
                response = client.post(f"/items/{path}/copies", json={"request_id": str(uuid4()), "unit_serial": serial})
                self.assertEqual(response.status_code, 422)
                self.assertNotIn("Secret", response.text)
            for _ in range(2):
                client.post("/items/1/copies", json={"request_id": str(uuid4()), "unit_serial": "Same"}).raise_for_status()
            draft = {"request_id": str(uuid4()), "copy_id": 1, "unit_serial": " 001-X "}
            for _ in range(2):
                client.post("/items/1/copies/with-photos", data={"draft": json.dumps(draft)}).raise_for_status()
            path = "/items/1/copies/1"
            for fields, expected in [({"notes": "Changed"}, " 001-X "), ({"unit_serial": None}, None)]:
                copies = client.put(path, json=fields).json()["owned_copies"]
                self.assertEqual({c["id"]: c["unit_serial"] for c in copies}, {1: expected, 2: "Same"})

    def test_upgraded_collection_rejects_duplicate_unit_serial_rows_before_restore(self):
        build_collection(self.root, version=2)
        with open_collection(self.db) as client:
            model = item(client, details=MODEL)
            path = f"/items/{model['id']}"
            saved = client.post(path + "/copies", json={"request_id": str(uuid4()), "unit_serial": "001",
                                                        "installed_firmware": "A"})
            saved.raise_for_status()
            backup = export(client, "database")
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client, TemporaryDirectory() as folder:
            self.assertEqual(client.get(path).json(), saved.json())
            stage = Path(folder)
            with closing(sqlite3.connect(self.db)) as source, closing(sqlite3.connect(stage / "collection.db")) as db:
                source.backup(db)
                db.execute("""
                    INSERT INTO catalog_identifier (id,item_id,copy_id,source_id,scheme,value)
                    SELECT ?,item_id,copy_id,source_id,scheme,'Another' FROM catalog_identifier
                    WHERE scheme='unit_serial'
                """, (uuid4().hex,))
                db.commit()
            name = archive.pack(stage, "database", ["collection.db"], {})
            self.assertEqual(upload(client, (stage / name).read_bytes()).status_code, 400)
            self.assertEqual(client.get(path).json(), saved.json())

    def test_invalid_claims_do_not_change_other_fields_or_steal_another_source(self):
        with open_collection(self.db) as client:
            support = claim(platform(client))
            model = item(client, details=MODEL, platform_support=[support])
            source = model["platform_support"][0]["source_id"]
            other = item(client, details=MODEL)
            local = claim(support["platform_id"])
            for lines, status in [
                (None, 422), ([support], 409), ([local, dict(local, role="host")], 409),
                ([local, dict(local, id=str(uuid4()), role=" Accepts ")], 409),
                ([dict(local, source_id=source)], 422), ([dict(local, platform_id=999999)], 422),
                ([dict(local, role=" ")], 422), ([dict(local, support="maybe")], 422),
            ]:
                with self.subTest(lines=lines):
                    response = client.patch("/items/2", json={"details": dict(MODEL, color="Red"),
                                                              "platform_support": lines})
                    self.assertEqual(response.status_code, status, response.text)
                    self.assertEqual(client.get("/items/2").json(), other)
            for fields in [{"source_id": source}, {"serial": "Private"}, {"kind": None}, {"kind": " "}]:
                response = client.patch("/items/2", json={"details": dict(MODEL, **fields)})
                self.assertEqual(response.status_code, 422)
            self.assertEqual(client.get("/items/1").json(), model)

    def test_upgraded_game_keeps_primary_and_tracker_when_support_changes(self):
        build_collection(self.root, version=2)
        with open_collection(self.db) as client:
            wanted = client.get("/wanted/").json()
            primary = platform(client)
            custom = platform(client, "Custom target")
            game = item(client, details={"type_name": "game", "game_platform_id": primary})
            address = f"/items/{game['id']}"
            lines = [claim(custom, "target"), claim(custom, "original")]
            saved = client.patch(address, json={"platform_support": lines}).json()
            self.assertEqual(saved["details"], game["details"])
            swapped = [dict(lines[0], role="original"), dict(lines[1], role="target")]
            changed = client.patch(address, json={"platform_support": swapped}).json()
            self.assertEqual(changed["platform_support"][0]["id"], lines[0]["id"])
            self.assertEqual(client.patch(address, json={"platform_support": [claim(primary, "primary")]}).status_code, 409)
            self.assertEqual(client.patch(address, json={"description": "Other"}).json()["platform_support"],
                             changed["platform_support"])
            cleared = client.patch(address, json={"platform_support": []}).json()
            self.assertEqual(cleared["platform_support"], [])
            self.assertEqual(cleared["details"], game["details"])
            self.assertEqual(client.get("/wanted/").json(), wanted)
