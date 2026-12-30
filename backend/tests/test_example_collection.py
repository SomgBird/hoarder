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
            self.assertEqual(listing["total"], 13)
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
            hardware_path = paths["Game Boy Advance (Indigo)"]
            hardware = client.get(hardware_path).json()
            self.assertEqual({c["unit_serial"] for c in hardware["owned_copies"]}, {"00-DEMO-A01", "00-DEMO-B02"})
            wanted = client.get("/wanted/").json()
            self.assertEqual({row["item"]["is_owned"] for row in wanted}, {True, False})
            checks = [s["last_checked_at"] for row in wanted for s in row["searches"]]
            self.assertEqual((len(checks), checks.count(None)), (3, 2))
            tour = client.get("/custom-pages/1").json()
            self.assertEqual(tour["blocks"][2]["entries"][1]["path"], boxed["photos"][0]["file_path"])
            archive = export(client, "full")
            client.delete(hardware_path).raise_for_status()
            apply(client, upload(client, archive).json()).raise_for_status()
        with open_collection(db) as client:
            self.assertEqual(client.get(hardware_path).json(), hardware)
            self.assertEqual(client.get(paths["Harbor Routes"]).json(), game)
            self.assertEqual(client.get("/wanted/").json(), wanted)
            self.assertEqual(client.get("/custom-pages/1").json(), tour)
            self.assertEqual(inventory(root), original)
