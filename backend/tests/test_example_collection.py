from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from sqlmodel import Session

from app import database, media
from app.backup.service import inventory
from app.db.seed import seed_examples
from test_articles import open_collection
from test_backups import apply, export, upload


class ExampleCollectionTests(unittest.TestCase):
    def test_demo_preserves_linked_copies_tracker_pages_and_media_through_full_restore(self):
        root = Path(self.enterContext(TemporaryDirectory())).resolve()
        db = root / "collection.db"
        images = root / "media"
        self.enterContext(patch.multiple(media, MEDIA_DIR=images, COPY_PHOTOS_DIR=images / "copies",
                                         COVERS_DIR=images / "covers", ICONS_DIR=images / "icons"))
        with open_collection(db) as client, redirect_stdout(StringIO()):
            with Session(database.engine) as session:
                seed_examples(session)
                original = inventory(root)
                seed_examples(session)
            self.assertEqual(len(original), 4)
            self.assertEqual(inventory(root), original)
            listing = client.get("/items/itemlist").json()
            self.assertEqual(listing["total"], 14)
            self.assertNotIn("00-DEMO", str(listing))
            paths = {row["title"]: f"/items/{row['id']}" for row in listing["items"]}
            game = client.get(paths["Harbor Routes"]).json()
            self.assertEqual(game["page_layout"]["theme"], "midnight")
            self.assertEqual(len(game["components"]), 5)
            copies = game["owned_copies"]
            self.assertEqual(len(copies), 4)
            self.assertEqual({line["state"] for copy in copies for line in copy["inventory"]},
                             {"unknown", "missing", "present", "partial", "substituted", "extra"})
            boxed = next(copy for copy in copies if copy["photos"])
            self.assertEqual(boxed["completeness"], "complete")
            self.assertEqual({event["data"]["result"] for event in boxed["test_events"]}, {"pass", "fail"})
            cart = next(line for line in boxed["inventory"] if line["component_id"] == game["components"][0]["id"])
            self.assertEqual({e["inventory_id"] for e in boxed["service_events"] + boxed["test_events"]}, {cart["id"]})
            self.assertEqual(cart["gba_headers"], [{"game_code": "HRTE", "revision": 0}])
            self.assertEqual(cart["rom_markings"], ["AGB-HRTE-0"])
            self.assertEqual(cart["flash_markings"], [])
            self.assertEqual(cart["panel_positions"], ["I-5"])
            carts = {line["case_stamps"][0]: line for copy in copies for line in copy["inventory"]
                     if line["case_stamps"]}
            self.assertEqual(set(carts), {"12", "07-B", "03-A"})
            loose = carts["07-B"]
            self.assertEqual(loose["gba_headers"], [{"game_code": "HRTE", "revision": 1}])
            self.assertEqual(loose["pcb_revisions"], ["HR-F02-02"])
            self.assertEqual(loose["rom_markings"], ["AGB-HRTE-1"])
            self.assertEqual(loose["flash_markings"], ["HF29L010-15"])
            self.assertFalse(carts["03-A"]["pcb_revisions"])
            self.assertFalse(carts["03-A"]["gba_headers"])
            self.assertEqual(sum(not copy["inventory"] for copy in copies), 1)
            reader_path = paths["Tideglass Cartridge Reader"]
            reader = client.get(reader_path).json()
            units = {unit["unit_serial"]: unit for unit in reader["owned_copies"]}
            self.assertEqual({key: unit["installed_firmware"] for key, unit in units.items()},
                             {"TG-001": "1.2", "TG-002": "1.1", "TG-003": None})
            self.assertNotIn("TG-001", str(listing))
            for serial, previous in [("TG-001", "superseded"), ("TG-002", "disputed")]:
                evidence = units[serial]["firmware_evidence"]
                self.assertEqual({entry["status"] for entry in evidence}, {"accepted", previous})
                self.assertEqual(len({entry["source_id"] for entry in evidence}), 2)
            self.assertEqual({entry["value"] for entry in units["TG-003"]["firmware_conflicts"]}, {"1.2", "1.3"})
            hardware_path = paths["Game Boy Advance (Indigo)"]
            hardware = client.get(hardware_path).json()
            self.assertEqual({c["unit_serial"] for c in hardware["owned_copies"]}, {"00-DEMO-A01", "00-DEMO-B02"})
            wanted = client.get("/wanted/").json()
            self.assertEqual({row["item"]["is_owned"] for row in wanted}, {True, False})
            checks = [s["last_checked_at"] for row in wanted for s in row["searches"]]
            self.assertEqual((len(checks), checks.count(None)), (3, 2))
            tour = client.get("/custom-pages/1").json()
            self.assertEqual(tour["blocks"][2]["entries"][1]["path"], boxed["photos"][0]["file_path"])
            self.assertIn(reader["id"], [block.get("target_id") for block in tour["blocks"]])
            archive = export(client, "full")
            client.delete(hardware_path).raise_for_status()
            apply(client, upload(client, archive).json()).raise_for_status()
        with open_collection(db) as client:
            self.assertEqual(client.get(reader_path).json(), reader)
            self.assertEqual(client.get(hardware_path).json(), hardware)
            self.assertEqual(client.get(paths["Harbor Routes"]).json(), game)
            self.assertEqual(client.get("/wanted/").json(), wanted)
            self.assertEqual(client.get("/custom-pages/1").json(), tour)
            self.assertEqual(inventory(root), original)
