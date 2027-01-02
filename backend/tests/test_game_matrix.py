from itertools import product
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from test_articles import open_collection
from test_backups import item
from test_hardware import platform
from test_inventory import observation


PLATFORMS = {
    "PC", "macOS", "Linux", "iOS", "Android",
    "NES", "Super Nintendo", "Nintendo 64", "GameCube", "Wii", "Wii U", "Nintendo Switch",
    "Game Boy", "Game Boy Advance", "Nintendo DS", "Nintendo 3DS",
    "Sega Genesis", "Sega Saturn", "Sega Dreamcast",
    "PlayStation", "PlayStation 2", "PlayStation 3", "PlayStation 4", "PlayStation 5", "PSP", "PS Vita",
    "Xbox", "Xbox 360", "Xbox One", "Xbox Series X|S",
}


def choices(client, path):
    response = client.get("/reference/" + path)
    response.raise_for_status()
    return {entry["name"]: entry["id"] for entry in response.json()}


class GameMatrixTests(unittest.TestCase):
    def setUp(self):
        self.db = Path(self.enterContext(TemporaryDirectory())) / "collection.db"

    def test_each_platform_and_format_reopens_independently_including_custom_and_unset(self):
        pairs = {}
        with open_collection(self.db) as client:
            self.assertEqual(set(choices(client, "game-platforms")), PLATFORMS)
            formats_path = "formats?item_type=game"
            self.assertEqual(set(choices(client, formats_path)), {"Cartridge", "Optical Disc", "Digital"})
            platform(client, "Harbor Console")
            client.post("/reference/formats", json={"name": "Data tape", "item_type": "game"}).raise_for_status()
            platforms = choices(client, "game-platforms")
            formats = choices(client, formats_path)
            self.assertIn("Harbor Console", platforms)
            self.assertIn("Data tape", formats)
            for system, medium in product([*platforms, None], [*formats, None]):
                with self.subTest(system=system, medium=medium):
                    saved = item(client, format_id=formats.get(medium),
                                 details={"type_name": "game", "game_platform_id": platforms.get(system)})
                    pairs[saved["id"]] = (system, medium)
        self.assertEqual(len(pairs), 160)
        with open_collection(self.db) as client:
            for number, (system, medium) in pairs.items():
                with self.subTest(system=system, medium=medium):
                    response = client.get(f"/items/{number}")
                    response.raise_for_status()
                    saved = response.json()
                    self.assertEqual((saved["details"]["game_platform"] or {}).get("name"), system)
                    self.assertEqual((saved["format"] or {}).get("name"), medium)

    def test_reclassification_keeps_original_cartridge_readings_on_the_same_copy(self):
        with open_collection(self.db) as client:
            formats = choices(client, "formats?item_type=game")
            part = {"id": str(uuid4()), "kind": "Cartridge", "label": "Game card"}
            item(client, components=[part], format_id=formats["Cartridge"],
                 details={"type_name": "game", "game_platform_id": platform(client)})
            reading = observation(part, "present", case_stamp="007", gba_header={"game_code": "AXVE", "revision": 0})
            response = client.post("/items/1/copies", json={"inventory": [reading], "request_id": str(uuid4())})
            response.raise_for_status()
            copies = response.json()["owned_copies"]
            inventory, = copies[0]["inventory"]
            self.assertEqual(inventory["id"], reading["id"])
            self.assertEqual(inventory["case_stamps"], ["007"])
            self.assertEqual(inventory["gba_headers"], [{"game_code": "AXVE", "revision": 0}])
            for system, medium in [(platform(client, "Nintendo DS"), formats["Digital"]), (None, None)]:
                change = {"details": {"type_name": "game", "game_platform_id": system}, "format_id": medium}
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual((saved["details"]["game_platform"] or {}).get("id"), system)
                self.assertEqual((saved["format"] or {}).get("id"), medium)
                self.assertEqual(saved["owned_copies"], copies)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
