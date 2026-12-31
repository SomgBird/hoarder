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
from catalog_fixtures import build_collection
from test_articles import open_collection
from test_backups import apply, export, item, upload


COPIES = "/items/1/copies"


def repair(work="Replaced clock battery", *, inventory_id=None, event_date="2026-03-10"):
    return {
        "id": str(uuid4()),
        "inventory_id": inventory_id,
        "data": {"event_date": event_date, "work": work},
    }


class ServiceEventTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.cartridge = {"id": str(uuid4()), "kind": "game", "label": "GBA cartridge"}
        self.part = {"id": str(uuid4()), "component_id": self.cartridge["id"], "state": "present"}

    def test_repeated_part_repairs_survive_retries_restart_and_full_restore(self):
        first = repair(inventory_id=self.part["id"])
        first["data"].update(pre_service_condition="Clock stopped", results="Clock runs", notes="Recheck in winter")
        second = repair(inventory_id=self.part["id"], event_date="2026-11-20")
        whole_copy = repair("Cleaned the case")
        boxed = {
            "request_id": str(uuid4()), "inventory": [self.part], "service_events": [first, whole_copy],
            "completeness": "incomplete",
        }
        multipart = {
            "copy_id": 2, "request_id": str(uuid4()), "service_events": [second], "completeness": "complete",
        }
        with open_collection(self.db) as client:
            item(client, components=[self.cartridge])
            client.post(COPIES, json={"request_id": str(uuid4())}).raise_for_status()
            created = client.post(COPIES, json=boxed)
            created.raise_for_status()
            self.assertEqual(created.json()["owned_copies"][1]["completeness"], "incomplete")
            self.assertEqual(client.post(COPIES, json=boxed).json(), created.json())
            saved = client.post(COPIES + "/with-photos", data={"draft": json.dumps(multipart)})
            saved.raise_for_status()
            expected = saved.json()
            loose, boxed_copy = sorted(expected["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(loose["service_events"], [])
            self.assertEqual(boxed_copy["completeness"], "complete")
            events = {event["id"]: event for event in boxed_copy["service_events"]}
            self.assertEqual(set(events), {first["id"], second["id"], whole_copy["id"]})
            for draft in [first, second, whole_copy]:
                event = events[draft["id"]]
                self.assertEqual(event["inventory_id"], draft["inventory_id"])
                self.assertEqual({key: value for key, value in event["data"].items() if value is not None}, draft["data"])
                self.assertEqual((event["kind"], event["schema_rev"]), ("service", 1))
            self.assertEqual(len({event["source_id"] for event in events.values()}), 3)
            replay = client.put(COPIES + "/2", json={"service_events": [second]})
            self.assertEqual(replay.json(), expected)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), expected)
            backup = export(client, "full")
            client.delete(COPIES + "/2").raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.post(COPIES, json=boxed).json(), expected)
            self.assertEqual(client.post(COPIES + "/with-photos", data={"draft": json.dumps(multipart)}).json(),
                             expected)
            edited = client.put(COPIES + "/2", json={"notes": "Legacy edit"}).json()
            self.assertEqual(edited["owned_copies"][1]["service_events"], boxed_copy["service_events"])
            removed = client.put(COPIES + "/2", json={"inventory": []}).json()
            self.assertEqual(removed["owned_copies"][1]["service_events"], [events[whole_copy["id"]]])
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT method FROM catalog_source").fetchall(), [("manual",)])

    def test_wrong_owner_conflicting_id_and_bad_payload_rollback_whole_edit(self):
        first = repair(inventory_id=self.part["id"])
        with open_collection(self.db) as client:
            item(client, components=[self.cartridge])
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [self.part],
                                     "service_events": [first]}).raise_for_status()
            before = client.post(COPIES, json={"request_id": str(uuid4())}).json()
            draft = {"copy_id": 2, "request_id": str(uuid4()), "notes": "Serviced"}
            valid = repair()
            for events, status, code in [
                ([valid, repair(inventory_id=self.part["id"])], 422, "invalid_reference"),
                ([first], 409, "service_event_conflict"),
                ([valid, valid], 409, "duplicate_service_event"),
                ([repair(event_date="2026-02-30")], 422, "validation_error"),
                ([repair(work=" ")], 422, "validation_error"),
                ([dict(valid, schema_rev=2)], 422, "validation_error"),
                ([dict(valid, data={**valid["data"], "unknown": "value"})], 422, "validation_error"),
            ]:
                with self.subTest(code=code, events=events):
                    rejected = client.post(COPIES + "/with-photos",
                                           data={"draft": json.dumps(dict(draft, service_events=events))})
                    self.assertEqual(rejected.status_code, status, rejected.text)
                    self.assertEqual(rejected.json()["code"], code)
                    self.assertEqual(client.get("/items/1").json(), before)
            changed = dict(first, data={**first["data"], "work": "Different work"})
            self.assertEqual(client.put(COPIES + "/1", json={"service_events": [changed]}).status_code, 409)
            submission = {"draft": json.dumps(dict(draft, service_events=[valid]))}
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute("""
                    CREATE TRIGGER interrupt_service BEFORE INSERT ON detail_record
                    BEGIN SELECT RAISE(ABORT, 'Interrupted'); END
                """)
                self.assertEqual(client.post(COPIES + "/with-photos", data=submission).status_code, 409)
                self.assertEqual(client.get("/items/1").json(), before)
                self.assertEqual(connection.execute("SELECT count(*) FROM catalog_source").fetchone(), (1,))
                connection.execute("DROP TRIGGER interrupt_service")
            response = client.post(COPIES + "/with-photos", data=submission)
            response.raise_for_status()
            self.assertEqual(response.json()["owned_copies"][1]["service_events"][0]["id"], valid["id"])

    def test_schema_two_copy_gains_service_history_without_renumbering(self):
        build_collection(self.root, version=2)
        event = repair()
        with open_collection(self.db) as client:
            original = client.get("/items/1").json()["owned_copies"][0]
            self.assertEqual(original["service_events"], [])
            address = f"{COPIES}/{original['id']}"
            saved = client.put(address, json={"notes": original["notes"], "service_events": [event]})
            saved.raise_for_status()
        with open_collection(self.db) as client:
            copy = client.get("/items/1").json()["owned_copies"][0]
            self.assertEqual((copy["id"], copy["photos"]), (original["id"], original["photos"]))
            self.assertEqual(copy["service_events"][0]["id"], event["id"])

    def test_schema_three_upgrade_and_restore_split_legacy_grade_and_keep_legacy_service_facts(self):
        build_collection(self.root, version=3)
        source_id, event_id = uuid4(), uuid4()
        facts = {"event_date": "2026-01-02", "work": "Replaced battery", "symptom": "Clock stopped",
                 "replacement": "Coin cell", "history": "First repair", "next_check": "Next winter"}
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("INSERT INTO condition (id,condition_type_id,notes) VALUES (1,7,'Box torn'),(2,5,NULL)")
            connection.execute("INSERT INTO catalog_source (id,item_id,method) VALUES (?,1,'manual')", (source_id.hex,))
            connection.execute("""
                INSERT INTO detail_record (id,item_id,copy_id,source_id,kind,schema_rev,data_json,status,recorded_at)
                VALUES (?,1,1,?,'service',1,?,'accepted','2026-01-02 12:00:00')
            """, (event_id.hex, source_id.hex, json.dumps(facts)))
        media = {path.relative_to(self.root).as_posix(): archive.digest(path)
                 for path in (self.root / "media/copies").iterdir()}
        with patch.object(archive, "SCHEMA_VERSION", 3):
            backup = (self.root / archive.pack(self.root, "database", ["collection.db"], media)).read_bytes()

        with open_collection(self.db) as client:
            before = client.get("/items/1").json()
            incomplete, acceptable = sorted(before["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual((incomplete["id"], incomplete["completeness"]), (1, "incomplete"))
            self.assertEqual(incomplete["condition"], {"condition_type": None, "notes": "Box torn"})
            self.assertIsNone(acceptable["completeness"])
            self.assertEqual(acceptable["condition"]["condition_type"]["name"], "Acceptable")
            previous, = incomplete["service_events"]
            self.assertEqual((previous["id"], previous["source_id"]), (str(event_id), str(source_id)))
            self.assertEqual({key: value for key, value in previous["data"].items() if value is not None}, facts)

            updated = client.put(COPIES + "/1", json={
                "condition_type_id": 4, "condition_notes": "Box torn", "completeness": "complete",
            })
            updated.raise_for_status()
            legacy = client.put(COPIES + "/1", json={"condition_type_id": 4, "condition_notes": "Box torn"}).json()
            self.assertEqual(legacy["owned_copies"][0]["completeness"], "complete")
            self.assertEqual(legacy["owned_copies"][0]["condition"]["condition_type"]["name"], "Good")
            cleared = client.put(COPIES + "/1", json={"condition_type_id": 4, "completeness": None}).json()
            self.assertIsNone(cleared["owned_copies"][0]["completeness"])
            self.assertEqual(cleared["owned_copies"][0]["condition"]["condition_type"]["name"], "Good")

            preview = upload(client, backup)
            preview.raise_for_status()
            self.assertEqual((preview.json()["source_schema"], preview.json()["target_schema"]), (3, SCHEMA_VERSION))
            apply(client, preview.json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), before)
