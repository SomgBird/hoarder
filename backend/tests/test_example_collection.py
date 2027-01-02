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
    def test_demo_preserves_linked_copies_tracker_pages_and_media_across_backup_scopes(self):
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
            self.assertEqual(listing["total"], 15)
            self.assertNotIn("00-DEMO", str(listing))
            paths = {row["title"]: f"/items/{row['id']}" for row in listing["items"]}
            required_by_type = {
                "book": "volume", "film": "disc", "board_game": "box", "journal_issue": "issue",
                "figurine": "figure", "miniature": "figure", "lego_set": "piece", "hardware": "device",
            }
            part_ids = set()
            for path in paths.values():
                record = client.get(path).json()
                for release in [record, *record["additional_editions"]]:
                    with self.subTest(release=release["id"]):
                        required = [part for part in release["components"] if not part["optional"]]
                        media_format = (release["format"] or {}).get("name")
                        if media_format == "Digital":
                            self.assertEqual(release["components"], [])
                        else:
                            kind = record["item_type"]["name"]
                            expected = required_by_type.get(kind)
                            if kind == "game":
                                expected = {"Cartridge": "cartridge", "Optical Disc": "disc"}[media_format]
                            self.assertEqual([part["kind"].lower() for part in required], [expected])
                            self.assertEqual(required[0]["quantity"], 878 if kind == "lego_set" else 1)
                            self.assertNotIn(required[0]["id"], part_ids)
                            part_ids.add(required[0]["id"])
                        for copy in release["owned_copies"]:
                            self.assertEqual(copy["edition_id"], release["id"])
            self.assertEqual(len(part_ids), 15)
            book = client.get(paths["Dune"]).json()
            hardcover, = book["additional_editions"]
            self.assertEqual((book["details"]["page_count"], hardcover["details"]["page_count"]), (544, 600))
            self.assertEqual(hardcover["format"]["name"], "Hardcover")
            self.assertEqual(hardcover["owned_copies"][0]["edition_id"], hardcover["id"])
            optical_path = paths["Lighthouse Lines"]
            optical = client.get(optical_path).json()
            download, = optical["additional_editions"]
            self.assertEqual(download["details"]["game_platform"]["name"], "Nintendo Switch")
            self.assertEqual(download["digital_release"]["product_id"], "LIGHT-02")
            self.assertEqual(download["owned_copies"][0]["edition_id"], download["id"])
            self.assertEqual(optical["owned_copies"][0]["edition_id"], optical["id"])
            self.assertEqual(optical["format"]["name"], "Optical Disc")
            self.assertEqual([(part["label"], part["expected_disc"]) for part in optical["components"]], [
                ("Game disc", {"family": "DVD-ROM", "region": "North America",
                               "catalog_id": None, "original_version": None, "extra_download": None,
                               "required_accessories": None}),
                ("Bonus disc", {"family": "CD-ROM", "region": "Worldwide",
                                "catalog_id": None, "original_version": None, "extra_download": None,
                                "required_accessories": None}),
                ("Manual", None),
            ])
            inventory_states = {line["component_id"]: line["state"] for line in optical["owned_copies"][0]["inventory"]}
            self.assertEqual([inventory_states.get(part["id"]) for part in optical["components"]],
                             ["present", "missing", None])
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
            self.assertEqual(loose["save_memory_reports"], [{"technology": "Flash", "source": "Tideglass reader 1.2"}])
            self.assertEqual(cart["save_memory_reports"], [])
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
            archives = {mode: export(client, mode) for mode in ("full", "database", "media")}
            client.delete(hardware_path).raise_for_status()
            apply(client, upload(client, archives["full"]).json()).raise_for_status()
        with open_collection(db) as client:
            self.assertEqual(client.get(paths["Dune"]).json(), book)
            self.assertEqual(client.get(optical_path).json(), optical)
            self.assertEqual(client.get(reader_path).json(), reader)
            self.assertEqual(client.get(hardware_path).json(), hardware)
            self.assertEqual(client.get(paths["Harbor Routes"]).json(), game)
            self.assertEqual(client.get("/wanted/").json(), wanted)
            self.assertEqual(client.get("/custom-pages/1").json(), tour)
            self.assertEqual(inventory(root), original)

            photo = boxed["photos"][0]["file_path"].lstrip("/")
            missing = next(path for path in original if path != photo)
            extra = "media/copies/extra.png"
            (root / photo).write_bytes(b"Different photo bytes")
            (root / missing).unlink()
            (root / extra).write_bytes(b"Destination-only photo bytes")
            changed_media = inventory(root)
            client.patch(paths["Harbor Routes"], json={"description": "Destination edit"}).raise_for_status()
            before = db.read_bytes()
            preview = upload(client, archives["database"]).json()
            self.assertEqual((preview["missing"], preview["conflicts"], preview["removed"]), ([missing], [photo], []))
            self.assertEqual(apply(client, preview).json()["code"], "review_media")
            self.assertEqual(db.read_bytes(), before)
            apply(client, preview, accept=True).raise_for_status()
            self.assertEqual(inventory(root), changed_media)
        with open_collection(db) as client:
            self.assertEqual(inventory(root), changed_media)
            self.assertEqual(client.get(paths["Harbor Routes"]).json(), game)
            self.assertEqual(client.get("/wanted/").json(), wanted)
            self.assertEqual(client.get("/custom-pages/1").json(), tour)
            edit = client.patch(paths["Harbor Routes"], json={"description": "Keep during media restore"})
            edit.raise_for_status()
            wanted_after_edit = client.get("/wanted/").json()
            before = db.read_bytes()
            preview = upload(client, archives["media"]).json()
            self.assertEqual((preview["source_schema"], preview["target_schema"]), (None, None))
            self.assertEqual((preview["missing"], preview["conflicts"], preview["removed"]), ([], [photo], [extra]))
            self.assertEqual(apply(client, preview).json()["code"], "review_media")
            apply(client, preview, accept=True).raise_for_status()
            self.assertEqual(db.read_bytes(), before)
        with open_collection(db) as client:
            self.assertEqual(db.read_bytes(), before)
            self.assertEqual(inventory(root), original)
            self.assertEqual(client.get(paths["Harbor Routes"]).json(), edit.json())
            self.assertEqual(client.get(reader_path).json(), reader)
            self.assertEqual(client.get(hardware_path).json(), hardware)
            self.assertEqual(client.get("/wanted/").json(), wanted_after_edit)
            self.assertEqual(client.get("/custom-pages/1").json(), tour)
