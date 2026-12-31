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
from test_backups import apply, export, item, upload


COPIES = "/items/1/copies"


def access_read(**values):
    return {"license": None, "expiry": None, "access_start": None, "redemption": None, **values}


class DigitalEntitlementTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.photos = self.root / "media/copies"
        self.enterContext(patch("app.media.MEDIA_DIR", self.root / "media"))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.photos))

    def test_copy_entitlement_survives_retry_restart_and_full_restore(self):
        legacy = {"request_id": str(uuid4()), "notes": "Other copy"}
        entitlement = {"license": "Subscription", "expiry": "2028-02-29"}
        draft = {"request_id": str(uuid4()), "digital_entitlement": entitlement}
        release = {"access_model": "Purchase or subscription"}
        with open_collection(self.db) as client:
            item(client, digital_release=release)
            older = client.post(COPIES, json=legacy)
            older.raise_for_status()
            first, = older.json()["owned_copies"]
            self.assertIsNone(first["digital_entitlement"])
            response = client.post(COPIES, json=draft)
            response.raise_for_status()
            saved = response.json()
            self.assertEqual(client.post(COPIES, json=draft).json(), saved)
            self.assertEqual(client.post(COPIES, json=legacy).json(), saved)
            untouched, second = sorted(saved["owned_copies"], key=lambda copy: copy["id"])
            self.assertEqual(untouched, first)
            self.assertEqual(second["digital_entitlement"], access_read(**entitlement))
            address = f"{COPIES}/{second['id']}"

            for invalid in ({"expiry": "2027-02-29"}, {"expiry": "2028-02-29T00:00:00Z"},
                            {"license": "  "}, {"license": "line\nbreak"}, {"license": "x" * 257},
                            {"activation_key": "unsupported"}):
                self.assertEqual(client.put(address, json={"digital_entitlement": invalid}).status_code, 422)
            self.assertEqual(client.get("/items/1").json(), saved)

            photo = base64.b64decode(read_fixture("retries.json")["photo"])
            edit = {
                "request_id": str(uuid4()), "copy_id": second["id"], "descriptions": ["Receipt illustration"],
                "digital_entitlement": {"license": "Prepaid access"},
            }
            files = {"files": ("receipt.png", photo, "image/png")}
            response = client.post(COPIES + "/with-photos", data={"draft": json.dumps(edit)}, files=files)
            response.raise_for_status()
            saved = response.json()
            self.assertEqual(saved["owned_copies"][1]["digital_entitlement"],
                             access_read(license="Prepaid access", expiry=entitlement["expiry"]))
            self.assertEqual(client.post(COPIES + "/with-photos", data={"draft": json.dumps(edit)},
                                         files=files).json(), saved)
            edit["digital_entitlement"]["expiry"] = None
            self.assertEqual(client.post(COPIES + "/with-photos", data={"draft": json.dumps(edit)},
                                         files=files).status_code, 409)

        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            for payload, expected in (
                ({"notes": "Checked"}, {"license": "Prepaid access", "expiry": entitlement["expiry"]}),
                ({"digital_entitlement": {"license": None}}, {"license": None, "expiry": entitlement["expiry"]}),
                ({"digital_entitlement": {"license": "Purchase", "expiry": None}},
                 {"license": "Purchase", "expiry": None}),
                ({"digital_entitlement": None}, None),
            ):
                for _ in range(2):
                    response = client.put(address, json=payload)
                    response.raise_for_status()
                    updated = response.json()
                    self.assertEqual(updated["owned_copies"][0], first)
                    self.assertEqual(updated["owned_copies"][1]["digital_entitlement"],
                                     access_read(**expected) if expected else None)
                    self.assertEqual(updated["owned_copies"][1]["photos"], saved["owned_copies"][1]["photos"])
                    self.assertEqual(updated["digital_release"]["access_model"], release["access_model"])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            self.assertEqual(client.post(COPIES, json=draft).json(), saved)

    def test_non_game_write_leaves_no_copy_or_receipt(self):
        with open_collection(self.db) as client:
            item(client, details={"type_name": "book"})
            draft = {"request_id": str(uuid4()), "digital_entitlement": {"license": "Subscription"}}
            self.assertEqual(client.post(COPIES, json=draft).status_code, 422)
            self.assertEqual(client.get("/items/1").json()["owned_copies"], [])
            del draft["digital_entitlement"]
            response = client.post(COPIES, json=draft)
            response.raise_for_status()
            copy, = response.json()["owned_copies"]
            self.assertIsNone(copy["digital_entitlement"])

    def test_upgraded_collection_keeps_copy_ids_and_existing_media(self):
        build_collection(self.root, version=4)
        original_photos = {path.name: path.read_bytes() for path in self.photos.iterdir()}
        with open_collection(self.db) as client:
            saved = client.get("/items/1").json()
            original = {copy["id"]: copy for copy in saved["owned_copies"]}
            self.assertEqual(set(original), {1, 2})
            self.assertTrue(all(copy["digital_entitlement"] is None for copy in original.values()))
            entitlement = access_read(license="Purchase")
            updated = client.put(COPIES + "/2", json={
                "notes": original[2]["notes"], "digital_entitlement": {"license": "Purchase"},
            })
            updated.raise_for_status()
        with open_collection(self.db) as client:
            copies = {copy["id"]: copy for copy in client.get("/items/1").json()["owned_copies"]}
            self.assertEqual(copies, {**original, 2: dict(original[2], digital_entitlement=entitlement)})
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, original_photos)

    def test_build_report_and_offline_history_survive_retry_restart_and_restore(self):
        advertised = {"build": "0007", "offline": "Single-player advertised"}
        access = {
            "license": "Purchase", "expiry": "2029-12-31", "access_start": "2028-01-01", "redemption": "redeemed",
        }
        evidence = {
            "acquisition": {"date": "2027-12-29"},
            "game_build": {"installed_version": "0009/PC", "update_version": "Hotfix 2"},
            "file_report": {"checks": "Installer from local archive", "digest_scheme": "CRC32", "digest": "00AA005F"},
        }
        failed_test = {"id": str(uuid4()), "data": {
            "function": "Offline play", "event_date": "2028-01-01", "result": "fail", "notes": "Launcher asked to sign in",
        }}
        passed_test = {"id": str(uuid4()), "data": {
            "function": "Offline play", "event_date": "2028-01-02", "result": "pass", "notes": "Single-player after sign-in",
        }}
        with open_collection(self.db) as client:
            game = item(client, digital_release=advertised)
            older = client.post(COPIES, json={"request_id": str(uuid4()), "digital_entitlement": {"license": "Purchase"}})
            older.raise_for_status()
            first, = older.json()["owned_copies"]
            self.assertIsNone(first["digital_evidence"])
            self.assertEqual(first["digital_entitlement"], access_read(license="Purchase"))
            draft = {"request_id": str(uuid4()), "digital_entitlement": access,
                     "digital_evidence": evidence, "test_events": [failed_test]}
            response = client.post(COPIES, json=draft)
            response.raise_for_status()
            created = response.json()
            self.assertEqual(client.post(COPIES, json=draft).json(), created)
            address = COPIES + "/2"
            edit = {"request_id": str(uuid4()), "copy_id": 2, "test_events": [passed_test],
                    "digital_evidence": {"game_build": {"update_version": "Hotfix 3"}}}
            response = client.post(COPIES + "/with-photos", data={"draft": json.dumps(edit)})
            response.raise_for_status()
            saved = response.json()
            self.assertEqual(client.post(COPIES + "/with-photos", data={"draft": json.dumps(edit)}).json(), saved)
            self.assertEqual(saved["owned_copies"][0], first)
            self.assertEqual(saved["owned_copies"][1]["digital_entitlement"], access)
            expected = {**evidence, "game_build": dict(evidence["game_build"], update_version="Hotfix 3")}
            self.assertEqual(saved["owned_copies"][1]["digital_evidence"], expected)
            self.assertEqual(saved["digital_release"], game["digital_release"])
            self.assertEqual([event["data"]["result"] for event in saved["owned_copies"][1]["test_events"]],
                             ["fail", "pass"])
            for invalid in (
                {"file_report": {"digest": None}, "acquisition": {"date": None}},
                {"file_report": {"digest_scheme": "invalid scheme"}},
                {"acquisition": {"date": "2027-02-29"}},
            ):
                self.assertEqual(client.put(address, json={"digital_evidence": invalid}).status_code, 422)
                self.assertEqual(client.get("/items/1").json(), saved)

        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            cleared = client.put(address, json={"digital_evidence": {"file_report": {
                "digest": None, "digest_scheme": None,
            }}, "digital_entitlement": {"redemption": None}})
            cleared.raise_for_status()
            edited = cleared.json()["owned_copies"][1]
            self.assertEqual(edited["digital_evidence"]["file_report"],
                             {"checks": evidence["file_report"]["checks"], "digest_scheme": None, "digest": None})
            self.assertEqual(edited["digital_entitlement"], dict(access, redemption=None))
            response = client.put(address, json={"digital_evidence": None})
            response.raise_for_status()
            self.assertIsNone(response.json()["owned_copies"][1]["digital_evidence"])
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            with closing(sqlite3.connect(self.db)) as connection, connection:
                original_access, = connection.execute("""
                    SELECT d.data_json FROM detail_record d JOIN catalog_source s ON s.id=d.source_id
                    WHERE d.copy_id=2 AND d.kind='entitlement' AND s.locator='copy_editor_digital_entitlement'
                """).fetchone()
                self.assertEqual(json.loads(original_access), {"license": "Purchase", "expiry": "2029-12-31"})
                connection.execute("""
                    UPDATE detail_record SET data_json='{"digest":"00AA005F"}' WHERE kind='file_report'
                """)
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
