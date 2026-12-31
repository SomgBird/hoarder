import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from catalog_fixtures import build_collection, read_fixture
from test_articles import open_collection
from test_backups import apply, export, item, upload


COPIES = "/items/1/copies"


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
            self.assertEqual(second["digital_entitlement"], entitlement)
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
                             {"license": "Prepaid access", "expiry": entitlement["expiry"]})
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
                    self.assertEqual(updated["owned_copies"][1]["digital_entitlement"], expected)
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
            entitlement = {"license": "Purchase", "expiry": None}
            updated = client.put(COPIES + "/2", json={
                "notes": original[2]["notes"], "digital_entitlement": {"license": "Purchase"},
            })
            updated.raise_for_status()
        with open_collection(self.db) as client:
            copies = {copy["id"]: copy for copy in client.get("/items/1").json()["owned_copies"]}
            self.assertEqual(copies, {**original, 2: dict(original[2], digital_entitlement=entitlement)})
            self.assertEqual({path.name: path.read_bytes() for path in self.photos.iterdir()}, original_photos)
