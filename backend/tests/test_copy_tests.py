import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from test_articles import open_collection
from test_backups import apply, export, item, upload
from test_service_events import COPIES, repair


def dated_test(result="pass", *, inventory_id=None, event_date="2026-12-30"):
    return {
        "id": str(uuid4()),
        "inventory_id": inventory_id,
        "data": {"event_date": event_date, "function": "Save retention", "result": result},
    }


class CopyTestEventTests(unittest.TestCase):
    def setUp(self):
        self.db = Path(self.enterContext(TemporaryDirectory())).resolve() / "collection.db"
        self.cartridge = {"id": str(uuid4()), "kind": "game", "label": "GBA cartridge"}
        self.part = {"id": str(uuid4()), "component_id": self.cartridge["id"], "state": "present"}

    def test_repeated_part_tests_and_service_survive_retry_restart_and_restore(self):
        first = dated_test("fail", inventory_id=self.part["id"], event_date="2026-12-29")
        first["data"].update(setup="Cold boot", model="AGB-001", symptom="Save missing", next_check="After service")
        second = dated_test(inventory_id=self.part["id"])
        second["data"]["notes"] = "Cold boot after battery replacement. Save still present."
        whole = dated_test("untested")
        service = repair(inventory_id=self.part["id"], event_date="2026-12-29")
        create = {
            "request_id": str(uuid4()), "inventory": [self.part], "test_events": [first],
            "service_events": [service], "completeness": "complete",
        }
        edit = {"copy_id": 2, "request_id": str(uuid4()), "test_events": [second, whole]}
        multipart = {"draft": json.dumps(edit)}
        with open_collection(self.db) as client:
            item(client, components=[self.cartridge])
            client.post(COPIES, json={"request_id": str(uuid4())}).raise_for_status()
            created = client.post(COPIES, json=create)
            created.raise_for_status()
            self.assertEqual(client.post(COPIES, json=create).json(), created.json())
            saved = client.post(COPIES + "/with-photos", data=multipart)
            saved.raise_for_status()
            expected = saved.json()
            loose, boxed = sorted(expected["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(loose["test_events"], [])
            self.assertEqual(boxed["service_events"][0]["id"], service["id"])
            tests = {event["id"]: event for event in boxed["test_events"]}
            self.assertEqual(set(tests), {first["id"], second["id"], whole["id"]})
            for draft in [first, second, whole]:
                event = tests[draft["id"]]
                self.assertEqual(event["inventory_id"], draft["inventory_id"])
                self.assertEqual({key: value for key, value in event["data"].items() if value is not None}, draft["data"])
                self.assertEqual((event["kind"], event["schema_rev"]), ("test", 1))
            self.assertEqual(len({event["source_id"] for event in tests.values()}), 3)
            self.assertEqual(client.put(COPIES + "/2", json={"test_events": [second]}).json(), expected)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), expected)
            backup = export(client, "full")
            client.delete(COPIES + "/2").raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.post(COPIES, json=create).json(), expected)
            self.assertEqual(client.post(COPIES + "/with-photos", data=multipart).json(), expected)
            self.assertEqual(client.put(COPIES + "/2", json={"test_events": []}).json(), expected)
            removed = client.put(COPIES + "/2", json={"inventory": []})
            removed.raise_for_status()
            self.assertEqual(removed.json()["owned_copies"][1]["test_events"], [tests[whole["id"]]])

    def test_invalid_tests_roll_back_the_service_event_and_copy_edit(self):
        service = repair()
        valid = dated_test("intermittent")
        with open_collection(self.db) as client:
            item(client, components=[self.cartridge])
            client.post(COPIES, json={"request_id": str(uuid4()), "inventory": [self.part]}).raise_for_status()
            before = client.post(COPIES, json={"request_id": str(uuid4())}).json()
            for tests, status, code in [
                ([valid, dated_test(inventory_id=self.part["id"])], 422, "invalid_reference"),
                ([dict(valid, id=service["id"])], 409, "test_event_conflict"),
                ([valid, valid], 409, "duplicate_test_event"),
                ([dated_test(event_date="2026-02-30")], 422, "validation_error"),
                ([dated_test("maybe")], 422, "validation_error"),
                ([dict(valid, data={**valid["data"], "function": " "})], 422, "validation_error"),
            ]:
                with self.subTest(code=code):
                    rejected = client.put(COPIES + "/2", json={
                        "notes": "Edited", "service_events": [service], "test_events": tests,
                    })
                    self.assertEqual(rejected.status_code, status, rejected.text)
                    self.assertEqual(rejected.json()["code"], code)
                    self.assertEqual(client.get("/items/1").json(), before)
            saved = client.put(COPIES + "/2", json={"service_events": [service], "test_events": [valid]})
            saved.raise_for_status()
            changed = dict(valid, data={**valid["data"], "result": "pass"})
            rejected = client.put(COPIES + "/2", json={"test_events": [changed]})
            self.assertEqual(rejected.status_code, 409)
            self.assertEqual(client.get("/items/1").json(), saved.json())
