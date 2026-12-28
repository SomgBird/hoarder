from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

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
            client.post("/items/2/copies", json={"request_id": str(uuid4()), "notes": "Private unit"}).raise_for_status()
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
            listing = client.get("/items/itemlist")
            listing.raise_for_status()
            self.assertNotIn("Private unit", listing.text)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/2").json(), saved)
            backup = export(client, "full")
            client.delete("/items/2").raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), game)
            self.assertEqual(client.get("/items/2").json(), saved)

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
