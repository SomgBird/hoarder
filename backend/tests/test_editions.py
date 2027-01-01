from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from app.backup.archive import InvalidBackup
from app.backup.catalog import validate_catalog
from catalog_fixtures import build_collection
from test_articles import open_collection
from test_backups import apply, export, item, upload
from test_hardware import platform


UNKNOWN_DISTRIBUTION = dict.fromkeys((
    "access_model", "delivery", "container", "file_bytes", "runtime", "requirements", "network", "offline",
))


class EditionTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(TemporaryDirectory())).resolve()
        self.db = self.root / "collection.db"
        self.cartridge = {"id": str(uuid4()), "kind": "game", "label": "Cartridge", "medium": "GBA"}
        self.box = {"id": str(uuid4()), "kind": "packaging", "label": "Box"}
        self.manual = {"id": str(uuid4()), "kind": "booklet", "label": "Manual"}

    def test_reorder_retry_and_partial_edits_survive_restart_and_full_restore(self):
        with open_collection(self.db) as client:
            created = item(client, edition={"edition_label": " 01 – USA ", "printing": "002", "packaging": "Box"},
                           components=[self.cartridge, self.box, dict(self.manual, quantity=1, optional=True)])
            self.assertEqual(created["edition"]["edition_label"], " 01 – USA ")
            self.assertIsNone(created["components"][0]["quantity"])
            change = {"edition": {"edition_label": "First", "printing": None},
                      "components": [self.manual, self.cartridge, self.box]}
            for _ in range(2):
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual([row["id"] for row in saved["components"]],
                                 [self.manual["id"], self.cartridge["id"], self.box["id"]])
                self.assertTrue(saved["components"][0]["optional"])
                self.assertEqual(saved["components"][0]["quantity"], 1)
                self.assertEqual(saved["edition"]["packaging"], "Box")
                self.assertIsNone(saved["edition"]["printing"])
            client.patch("/items/1", json={"description": "Unrelated"}).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json()["components"], saved["components"])
            backup = export(client, "full")
            cleared = client.patch("/items/1", json={"components": [], "edition": None}).json()
            self.assertEqual(cleared["components"], [])
            self.assertIsNone(cleared["edition"])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            restored = client.get("/items/1").json()
            self.assertEqual(restored["components"], saved["components"])
            self.assertEqual(restored["edition"]["edition_label"], "First")

    def test_upgrade_adds_facts_without_rewriting_tracker_copies_or_media(self):
        build_collection(self.root, version=2)
        photos = {path: path.read_bytes() for path in (self.root / "media/copies").iterdir()}
        with open_collection(self.db) as client:
            before = client.get("/items/1").json()
            self.assertIsNone(before["edition"])
            self.assertIsNone(before["digital_release"])
            self.assertEqual(before["components"], [])
            wanted = client.get("/wanted/").json()
            client.patch("/items/1", json={"edition": {"series": "New"}, "components": [self.box]}).raise_for_status()
        with open_collection(self.db) as client:
            saved = client.get("/items/1").json()
            self.assertEqual(saved["components"][0]["id"], self.box["id"])
            self.assertEqual(saved["components"][0]["printed_codes"], [])
            self.assertEqual(saved["edition"]["series"], "New")
            self.assertEqual(saved["owned_copies"], before["owned_copies"])
            self.assertEqual(client.get("/wanted/").json(), wanted)
            for path, original in photos.items():
                self.assertEqual(path.read_bytes(), original)

    def test_printed_codes_survive_retry_restart_and_restore_independently_of_copy_headers(self):
        cartridge = dict(self.cartridge, printed_code="AGB-AXVE-USA")
        manual = dict(self.manual, printed_code="001-a / USA")
        with open_collection(self.db) as client:
            created = item(client, components=[cartridge, self.box, manual],
                           details={"type_name": "game", "game_platform_id": platform(client)})
            self.assertEqual([part["printed_codes"] for part in created["components"]],
                             [["AGB-AXVE-USA"], [], ["001-a / USA"]])
            copy = client.post("/items/1/copies", json={"request_id": str(uuid4()), "inventory": [{
                "id": str(uuid4()), "component_id": cartridge["id"], "state": "present",
                "gba_header": {"game_code": "AXVE", "revision": 0},
            }]})
            copy.raise_for_status()
            copies = copy.json()["owned_copies"]
            change = {"components": [self.manual, self.cartridge, dict(self.box, printed_code=" 02-b  USA ")]}
            for _ in range(2):
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual([part["id"] for part in saved["components"]],
                                 [self.manual["id"], self.cartridge["id"], self.box["id"]])
                self.assertEqual([part["printed_codes"] for part in saved["components"]],
                                 [["001-a / USA"], ["AGB-AXVE-USA"], [" 02-b  USA "]])
                self.assertEqual(saved["owned_copies"], copies)
            for invalid in (" ", "BOX\n002", "x" * 257):
                change = {"components": [self.manual, self.cartridge, dict(self.box, printed_code=invalid)]}
                self.assertEqual(client.patch("/items/1", json=change).status_code, 422)
            self.assertEqual(client.get("/items/1").json(), saved)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            backup = export(client, "full")
            change = {"components": [self.cartridge, dict(self.box, printed_code=None)]}
            response = client.patch("/items/1", json=change)
            response.raise_for_status()
            edited = response.json()
            self.assertEqual([part["printed_codes"] for part in edited["components"]], [["AGB-AXVE-USA"], []])
            self.assertEqual(edited["owned_copies"], copies)
            with closing(sqlite3.connect(self.db)) as connection:
                sources = connection.execute("SELECT method FROM catalog_source ORDER BY method").fetchall()
                self.assertEqual(sources, [("manual",), ("manual",)])
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)

    def test_conflicting_printed_codes_block_edits_to_that_code_only(self):
        with open_collection(self.db) as client:
            item(client, components=[dict(self.manual, printed_code="001"), self.box])
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("""
                INSERT INTO catalog_identifier (id,item_id,component_id,source_id,scheme,location,value)
                SELECT ?,item_id,component_id,source_id,scheme,location,'002' FROM catalog_identifier
            """, (uuid4().hex,))
        with open_collection(self.db) as client:
            change = {"components": [dict(self.manual, printed_code=None), self.box]}
            self.assertEqual(client.patch("/items/1", json=change).status_code, 409)
            change = {"components": [self.manual, dict(self.box, printed_code="BOX-001")]}
            response = client.patch("/items/1", json=change)
            response.raise_for_status()
            manual, box = response.json()["components"]
            self.assertCountEqual(manual["printed_codes"], ["001", "002"])
            self.assertEqual(box["printed_codes"], ["BOX-001"])

    def test_expected_disc_details_follow_part_ids_through_retry_restart_and_restore(self):
        install = {"id": str(uuid4()), "kind": "Disc", "label": "Install disc", "quantity": 1}
        play = {"id": str(uuid4()), "kind": "Disc", "label": "Play disc", "quantity": 1}
        with open_collection(self.db) as client:
            formats = client.get("/reference/formats", params={"item_type": "game"}).json()
            optical = next(entry["id"] for entry in formats if entry["name"] == "Optical Disc")
            created = item(client, format_id=optical, components=[install, play, self.manual])
            self.assertTrue(all(part["expected_disc"] is None for part in created["components"]))
            copy = client.post("/items/1/copies", json={"request_id": str(uuid4()), "inventory": [{
                "id": str(uuid4()), "component_id": install["id"], "state": "present", "quantity_seen": 1,
            }]})
            copy.raise_for_status()
            copies = copy.json()["owned_copies"]
            install_disc = {"family": "DVD-ROM", "region": " 01 / NTSC-U ", "catalog_id": " 0001 / Ab ",
                            "original_version": " 001 / Build 0.9 ", "extra_download": True,
                            "required_accessories": "USB adapter and memory card"}
            play_disc = {"family": "BD-ROM", "region": "All", "catalog_id": "0002-B",
                         "original_version": None, "extra_download": False, "required_accessories": "None"}
            # Older game build records have a download status but no accessory field.
            earlier_build = client.patch("/items/1", json={"components": [
                dict(install, expected_disc={"extra_download": True}), play, self.manual,
            ]})
            earlier_build.raise_for_status()
            self.assertIsNone(earlier_build.json()["components"][0]["expected_disc"]["required_accessories"])
            printed_code = "LABEL-07"
            change = {"components": [dict(play, expected_disc=play_disc),
                                     dict(install, printed_code=printed_code, expected_disc=install_disc), self.manual]}
            for _ in range(2):
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual([part["id"] for part in saved["components"]],
                                 [play["id"], install["id"], self.manual["id"]])
                self.assertEqual([part["expected_disc"] for part in saved["components"]],
                                 [play_disc, install_disc, None])
                self.assertEqual(saved["components"][1]["printed_codes"], [printed_code])
                self.assertEqual(saved["owned_copies"], copies)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT COUNT(*) FROM detail_record").fetchone(), (4,))
            for field, invalid_values in (
                ("region", (" ", "EU\nUS", "x" * 257, 1)),
                ("catalog_id", (" ", "ID\n002", "ID\x00", "x" * 257, 1)),
                ("original_version", (" ", "Build\n002", "x" * 257, 1)),
                ("extra_download", ("false", 0, "yes")),
                ("required_accessories", (" ", "Adapter\nCable", "Adapter\x00", "x" * 257, ["Adapter"])),
            ):
                for invalid in invalid_values:
                    response = client.patch("/items/1", json={"components": [
                        play, dict(install, expected_disc={field: invalid}), self.manual,
                    ]})
                    self.assertEqual(response.status_code, 422, response.text)
            book = item(client, details={"type_name": "book"}, components=[self.box])
            invalid = {"components": [dict(self.box, expected_disc=play_disc)]}
            self.assertEqual(client.patch(f"/items/{book['id']}", json=invalid).status_code, 422)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            reordered = client.patch("/items/1", json={"components": [install, play, self.manual]})
            reordered.raise_for_status()
            self.assertEqual([(part["id"], part["expected_disc"]) for part in reordered.json()["components"]],
                             [(install["id"], install_disc), (play["id"], play_disc), (self.manual["id"], None)])
            self.assertEqual(reordered.json()["components"][0]["printed_codes"], [printed_code])
            saved = reordered.json()
            backup = export(client, "full")
            clear_accessories = client.patch("/items/1", json={"components": [
                dict(install, expected_disc={"required_accessories": None}), play, self.manual,
            ]})
            clear_accessories.raise_for_status()
            self.assertEqual([part["expected_disc"] for part in clear_accessories.json()["components"]],
                             [{**install_disc, "required_accessories": None}, play_disc, None])
            self.assertEqual(clear_accessories.json()["owned_copies"], copies)
            changed = client.patch("/items/1", json={"format_id": None, "components": [
                play, dict(install, expected_disc={"region": None, "catalog_id": None, "extra_download": None}),
                self.manual,
            ]})
            changed.raise_for_status()
            self.assertEqual([part["expected_disc"] for part in changed.json()["components"]],
                             [play_disc, {**install_disc, "region": None, "catalog_id": None, "extra_download": None,
                                          "required_accessories": None}, None])
            self.assertEqual(changed.json()["components"][1]["printed_codes"], [printed_code])
            # Removing an unused part clears its editor-owned disc record and source.
            cleared = client.patch("/items/1", json={"components": [dict(install, expected_disc=None), self.manual]})
            cleared.raise_for_status()
            self.assertEqual(cleared.json()["owned_copies"], copies)
            self.assertEqual(cleared.json()["components"][0]["printed_codes"], [printed_code])
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT COUNT(*) FROM detail_record").fetchone(), (0,))
                self.assertEqual(connection.execute("SELECT COUNT(*) FROM catalog_source").fetchone(), (1,))
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)

    def test_expected_cartridge_details_follow_part_ids_through_retry_restart_and_restore(self):
        spare = {"id": str(uuid4()), "kind": "Cartridge", "label": "Bonus cartridge"}
        features = {
            "printed_revision": " Rev. 02 ", "pcb_revision": "BOARD-001", "memory_type": "EEPROM",
            "rtc": False, "sensors": "None", "link_mode": "Link cable",
        }
        unknown_features = dict.fromkeys(features)
        main_details = {"family": " 01 / Game Boy Advance Game Pak ", "territory": " 007 / USA ", **features}
        bonus_details = {"family": "Custom card", "territory": "JPN", **unknown_features, "rtc": True}
        with open_collection(self.db) as client:
            older = item(client, components=[self.cartridge, spare, self.manual],
                         details={"type_name": "game", "game_platform_id": platform(client)})
            self.assertTrue(all(part["expected_cartridge"] is None for part in older["components"]))
            copy = client.post("/items/1/copies", json={"request_id": str(uuid4()), "inventory": [{
                "id": str(uuid4()), "component_id": self.cartridge["id"], "state": "present",
                "pcb_revision": "ACTUAL-002", "gba_header": {"revision": 3},
                "save_memory_report": {"technology": "Flash", "source": "Bench reader"},
            }]})
            copies = copy.raise_for_status().json()["owned_copies"]
            family_only = client.patch("/items/1", json={"components": [
                dict(self.cartridge, expected_cartridge={"family": main_details["family"]}, printed_code="LABEL-01"),
                spare, self.manual,
            ]}).raise_for_status().json()
            self.assertEqual(family_only["components"][0]["expected_cartridge"],
                             {**main_details, **unknown_features, "territory": None})
            payload = {"components": [
                dict(spare, expected_cartridge=bonus_details),
                dict(self.cartridge, expected_cartridge={"territory": main_details["territory"], **features}), self.manual,
            ]}
            for _ in range(2):
                saved = client.patch("/items/1", json=payload).raise_for_status().json()
                self.assertEqual([part["expected_cartridge"] for part in saved["components"]],
                                 [bonus_details, main_details, None])
                self.assertEqual(saved["components"][1]["printed_codes"], ["LABEL-01"])
                self.assertEqual(saved["owned_copies"], copies)
            for key in ("family", "territory", "printed_revision", "pcb_revision", "memory_type", "sensors", "link_mode"):
                for invalid in (" ", "code\n002", "code\x00", "X" * 257, 1):
                    self.assertEqual(client.patch("/items/1", json={"components": [
                        spare, dict(self.cartridge, expected_cartridge={key: invalid}), self.manual,
                    ]}).status_code, 422)
            self.assertEqual(client.patch("/items/1", json={"components": [
                spare, self.cartridge, dict(self.manual, expected_cartridge={"rtc": False}),
            ]}).status_code, 422)
            for invalid in ("false", 0):
                self.assertEqual(client.patch("/items/1", json={"components": [
                    spare, dict(self.cartridge, expected_cartridge={"rtc": invalid}), self.manual,
                ]}).status_code, 422)
            film_part = dict(self.manual, id=str(uuid4()), kind="Cartridge")
            film = item(client, details={"type_name": "film"}, components=[film_part])
            self.assertEqual(client.patch(f"/items/{film['id']}", json={
                "components": [dict(film_part, expected_cartridge={"territory": "USA"})],
            }).status_code, 422)
            self.assertEqual(client.get("/items/1").json(), saved)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            reclassified = dict(self.cartridge, kind="Accessory")
            reordered = client.patch("/items/1", json={
                "components": [reclassified, spare, self.manual],
            }).raise_for_status().json()
            self.assertEqual(
                [(part["id"], part["expected_cartridge"]) for part in reordered["components"]],
                [(self.cartridge["id"], main_details), (spare["id"], bonus_details), (self.manual["id"], None)],
            )
            self.assertEqual(reordered["owned_copies"], copies)
            backup = export(client, "full")
            without_territory = client.patch("/items/1", json={
                "components": [dict(reclassified, expected_cartridge={"territory": None}), spare, self.manual],
            }).raise_for_status().json()
            self.assertEqual(without_territory["components"][0]["expected_cartridge"], dict(main_details, territory=None))
            self.assertEqual(without_territory["components"][1]["expected_cartridge"], bonus_details)
            self.assertEqual(without_territory["owned_copies"], copies)
            without_clock = client.patch("/items/1", json={
                "components": [dict(reclassified, expected_cartridge={"rtc": None}), spare, self.manual],
            }).raise_for_status().json()
            self.assertEqual(without_clock["components"][0]["expected_cartridge"],
                             dict(main_details, territory=None, rtc=None))
            cleared = client.patch("/items/1", json={
                "components": [dict(reclassified, expected_cartridge=None), self.manual],
            }).raise_for_status().json()
            self.assertEqual(cleared["components"][0]["printed_codes"], ["LABEL-01"])
            self.assertIsNone(cleared["components"][0]["expected_cartridge"])
            self.assertEqual(cleared["owned_copies"], copies)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute(
                    "SELECT COUNT(*) FROM detail_record WHERE component_id IS NOT NULL"
                ).fetchone(), (0,))
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), reordered)
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute(
                    "UPDATE detail_record SET data_json=? WHERE json_extract(data_json, '$.family')='Custom card'",
                    ('{"family":" "}',),
                )
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()
                connection.execute(
                    "UPDATE detail_record SET data_json=? WHERE json_extract(data_json, '$.publication_label')=' Rev. 02 '",
                    (r'{"publication_label":"line 1\nline 2"}',),
                )
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()
                connection.execute(
                    "UPDATE detail_record SET data_json=? WHERE json_extract(data_json, '$.territory')='JPN'",
                    ('{"territory":" "}',),
                )
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()

    def test_digital_release_partial_updates_keep_public_ids_through_restart_and_restore(self):
        listing = {"provider": "Harbor Store", "product_id": "00017-a", "package_id": "org.harbor.Game_02"}
        details = {
            **listing, "release_type": None, "version": None, "build": None,
            "os": None, "architecture": None, "download_size": None, **UNKNOWN_DISTRIBUTION,
        }
        with open_collection(self.db) as client:
            formats = client.get("/reference/formats", params={"item_type": "game"}).json()
            digital = next(entry["id"] for entry in formats if entry["name"] == "Digital")
            created = item(client, format_id=digital, digital_release=listing, components=[self.manual])
            self.assertEqual(created["digital_release"], details)
            other = item(client, digital_release={"product_id": listing["product_id"]})
            self.assertEqual(other["digital_release"], {
                "provider": None, "product_id": "00017-a", "package_id": None, "release_type": None,
                "version": None, "build": None, "os": None, "architecture": None, "download_size": None,
                **UNKNOWN_DISTRIBUTION,
            })
            copy = client.post("/items/1/copies", json={"request_id": str(uuid4()), "inventory": [{
                "id": str(uuid4()), "component_id": self.manual["id"], "state": "present",
            }]})
            copy.raise_for_status()
            copies = copy.json()["owned_copies"]
            change = {"format_id": None, "digital_release": {"package_id": " 00020/Windows "}}
            for _ in range(2):
                response = client.patch("/items/1", json=change)
                response.raise_for_status()
                saved = response.json()
                self.assertEqual(saved["digital_release"], {**details, "package_id": " 00020/Windows "})
                self.assertIsNone(saved["format"])
                self.assertEqual(saved["owned_copies"], copies)
                self.assertEqual(saved["components"], created["components"])
            for invalid in ({"product_id": 17}, {"package_id": " "}, {"provider": "Line\nBreak"},
                            {"package_id": "x" * 257}, {"activation_key": "FORBIDDEN-FIELD"}):
                response = client.patch("/items/1", json={"digital_release": invalid})
                self.assertEqual(response.status_code, 422, response.text)
            book = item(client, details={"type_name": "book"})
            response = client.patch(f"/items/{book['id']}", json={"digital_release": listing, "description": "Rollback"})
            self.assertEqual(response.status_code, 422)
            self.assertEqual(client.get(f"/items/{book['id']}").json(), book)
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertCountEqual(connection.execute("""
                    SELECT scheme, value, copy_id, component_id FROM catalog_identifier WHERE item_id=1
                """).fetchall(), [
                    ("store_product", "00017-a", None, None), ("store_package", " 00020/Windows ", None, None),
                ])
                connection.execute("""
                    INSERT INTO catalog_identifier (id, item_id, scheme, value, source_id)
                    SELECT ?, item_id, scheme, 'duplicate', source_id FROM catalog_identifier
                    WHERE item_id=1 AND scheme='store_product'
                """, (uuid4().hex,))
                with self.assertRaisesRegex(InvalidBackup, "digital release identifier"):
                    validate_catalog(connection, version=5)
                connection.rollback()
            backup = export(client, "full")
            partial = client.patch("/items/1", json={"digital_release": {"product_id": None}})
            partial.raise_for_status()
            self.assertEqual(partial.json()["digital_release"], {
                **details, "product_id": None, "package_id": " 00020/Windows ",
            })
            cleared = client.patch("/items/1", json={"digital_release": None})
            cleared.raise_for_status()
            self.assertIsNone(cleared.json()["digital_release"])
            self.assertEqual(cleared.json()["owned_copies"], copies)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertIsNone(connection.execute("SELECT id FROM catalog_source WHERE item_id=1").fetchone())
            apply(client, upload(client, backup).json()).raise_for_status()
        with open_collection(self.db) as client:
            self.assertEqual(client.get("/items/1").json(), saved)
            self.assertEqual(client.get("/items/2").json(), other)

    def test_digital_release_type_preserves_existing_storefront_and_ids(self):
        listing = {"provider": "Harbor Store", "product_id": "ADD-001", "package_id": "org.harbor.AddOn"}
        details = {
            **listing, "version": None, "build": None, "os": None, "architecture": None,
            "download_size": None, **UNKNOWN_DISTRIBUTION,
        }
        with open_collection(self.db) as client:
            base = item(client, digital_release={"release_type": "base_game"})
            self.assertEqual(base["digital_release"], {
                "provider": None, "product_id": None, "package_id": None, "release_type": "base_game",
                "version": None, "build": None, "os": None, "architecture": None, "download_size": None,
                **UNKNOWN_DISTRIBUTION,
            })
            legacy = item(client, digital_release=listing)
            legacy_url = f"/items/{legacy['id']}"
            with closing(sqlite3.connect(self.db)) as connection:
                record = connection.execute(
                    "SELECT id, data_json FROM detail_record WHERE item_id=?", (legacy["id"],),
                ).fetchone()
                self.assertEqual(record[1], '{"provider":"Harbor Store"}')
            self.assertIsNone(legacy["digital_release"]["release_type"])
            for release_type in ("dlc", "bundle", "bundle"):
                response = client.patch(legacy_url, json={"digital_release": {"release_type": release_type}})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], {**details, "release_type": release_type})
            for invalid in ("add_on", "", False):
                response = client.patch(legacy_url, json={"digital_release": {"release_type": invalid}})
                self.assertEqual(response.status_code, 422, response.text)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute(
                    "SELECT id FROM detail_record WHERE item_id=?", (legacy["id"],),
                ).fetchall(), [(record[0],)])
                connection.execute(
                    "UPDATE detail_record SET data_json=? WHERE id=?", ('{"release_type":"trial"}', record[0]),
                )
                with self.assertRaises(InvalidBackup):
                    validate_catalog(connection, version=5)
                connection.rollback()

        with open_collection(self.db) as client:
            expected = {**details, "release_type": "bundle"}
            self.assertEqual(client.get(legacy_url).json()["digital_release"], expected)
            backup = export(client, "full")
            response = client.patch(legacy_url, json={"digital_release": {"provider": None}})
            response.raise_for_status()
            self.assertEqual(response.json()["digital_release"], {**expected, "provider": None})
            response = client.patch(legacy_url, json={"digital_release": {"release_type": None}})
            response.raise_for_status()
            self.assertEqual(response.json()["digital_release"], {**expected, "provider": None, "release_type": None})
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertIsNone(connection.execute("SELECT id FROM detail_record WHERE id=?", (record[0],)).fetchone())
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get(legacy_url).json()["digital_release"], expected)
            self.assertEqual(client.get(f"/items/{base['id']}").json(), base)

    def test_advertised_version_and_build_survive_retry_restart_and_restore(self):
        listing = {"provider": "Harbor Store", "product_id": "00017-a", "release_type": "base_game"}
        advertised = {"version": "v1.02 RC-1", "build": " 00042/Linux "}
        with open_collection(self.db) as client:
            legacy = item(client, digital_release=listing)
            url = f"/items/{legacy['id']}"
            expected = {
                **listing, "package_id": None, "os": None, "architecture": None,
                "download_size": None, **UNKNOWN_DISTRIBUTION, **advertised,
            }
            self.assertEqual(legacy["digital_release"], {**expected, "version": None, "build": None})
            for _ in range(2):
                response = client.patch(url, json={"digital_release": advertised})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], expected)
            for field, value in (("version", 1.02), ("version", " "), ("build", "line\nbreak"), ("build", "x" * 257)):
                response = client.patch(url, json={"digital_release": {field: value}})
                self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            fresh = item(client, digital_release={"build": "00001"})

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            self.assertEqual(client.get(f"/items/{fresh['id']}").json()["digital_release"]["build"], "00001")
            backup = export(client, "full")
            for field in advertised:
                response = client.patch(url, json={"digital_release": {field: None}})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], {**expected, field: None})
                client.patch(url, json={"digital_release": {field: advertised[field]}}).raise_for_status()
            client.patch(url, json={"digital_release": None}).raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)

    def test_advertised_os_and_architecture_preserve_release_details_through_restart_and_restore(self):
        release = {"provider": "Harbor Store", "version": "v1.02", "build": "00042"}
        requirements = {"os": "Windows 11 / Ubuntu 24.04", "architecture": "x86-64 / ARM64"}
        expected = {
            **release, **requirements, "product_id": None, "package_id": None,
            "release_type": None, "download_size": None, **UNKNOWN_DISTRIBUTION,
        }
        with open_collection(self.db) as client:
            legacy = item(client, digital_release=release)
            url = f"/items/{legacy['id']}"
            self.assertEqual(legacy["digital_release"], {**expected, "os": None, "architecture": None})
            fresh = item(client, digital_release={"architecture": "ARM64"})
            self.assertIsNone(fresh["digital_release"]["os"])
            self.assertEqual(fresh["digital_release"]["architecture"], "ARM64")
            for _ in range(2):
                response = client.patch(url, json={"digital_release": requirements})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], expected)
            for invalid in ({"os": "Windows\nLinux"}, {"os": " "}, {"architecture": 64}, {"architecture": "x" * 257}):
                response = client.patch(url, json={"digital_release": invalid})
                self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.get(url).json()["digital_release"], expected)

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            backup = export(client, "full")
            for field, value in requirements.items():
                response = client.patch(url, json={"digital_release": {field: None}})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], {**expected, field: None})
                client.patch(url, json={"digital_release": {field: value}}).raise_for_status()
            client.patch(url, json={"digital_release": None}).raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            self.assertEqual(client.get(f"/items/{fresh['id']}").json(), fresh)

    def test_advertised_download_size_preserves_published_units_through_restart_and_restore(self):
        release = {"provider": "Harbor Store", "build": "00042", "os": "Windows 11", "architecture": "x86-64"}
        with open_collection(self.db) as client:
            legacy = item(client, digital_release=release)
            url = f"/items/{legacy['id']}"
            original = {
                **release, "version": None, "product_id": None, "package_id": None,
                "release_type": None, "download_size": None, **UNKNOWN_DISTRIBUTION,
            }
            self.assertEqual(legacy["digital_release"], original)
            fresh = item(client, digital_release={"download_size": "850 MiB"})
            self.assertEqual(fresh["digital_release"]["download_size"], "850 MiB")
            expected = {**original, "download_size": "Up to 3.5 GB"}
            for _ in range(2):
                response = client.patch(url, json={"digital_release": {"download_size": "Up to 3.5 GB"}})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], expected)
            for invalid in (3.5, " ", "3.5 GB\ninstalled", "x" * 257):
                response = client.patch(url, json={"digital_release": {"download_size": invalid}})
                self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.get(url).json()["digital_release"], expected)

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            backup = export(client, "full")
            response = client.patch(url, json={"digital_release": {"download_size": None}})
            response.raise_for_status()
            self.assertEqual(response.json()["digital_release"], original)
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json()["digital_release"], expected)
            self.assertEqual(client.get(f"/items/{fresh['id']}").json(), fresh)

    def test_digital_distribution_preserves_public_terms_and_requirements_through_restore(self):
        listing = {"provider": "Harbor Store", "release_type": "base_game", "download_size": "3.5 GB"}
        distribution = {
            "access_model": "One-time purchase or included with a subscription",
            "delivery": "Launcher download", "container": "ZIP", "file_bytes": 3_480_260_321,
            "runtime": "Harbor Launcher 2", "requirements": "8 GB RAM and 6 GB free disk space",
            "network": "Required for first launch", "offline": "Single-player after activation",
        }
        with open_collection(self.db) as client:
            legacy = item(client, digital_release=listing)
            url = f"/items/{legacy['id']}"
            original = {
                **listing, "product_id": None, "package_id": None, "version": None, "build": None,
                "os": None, "architecture": None, **UNKNOWN_DISTRIBUTION,
            }
            self.assertEqual(legacy["digital_release"], original)
            fresh = item(client, digital_release={**distribution, "file_bytes": 0})
            self.assertEqual(fresh["digital_release"]["file_bytes"], 0)
            self.assertIsNone(fresh["digital_release"]["download_size"])
            for _ in range(2):
                response = client.patch(url, json={"digital_release": distribution})
                response.raise_for_status()
                saved = response.json()
                self.assertEqual(saved["digital_release"], {**original, **distribution})
                self.assertEqual(saved["is_owned"], legacy["is_owned"])
                self.assertEqual(saved["owned_copies"], [])
            invalid_fields = [
                {"access_model": True}, {"delivery": " "}, {"network": "First launch\nThen offline"},
                {"requirements": "x" * 257}, *[{"file_bytes": value} for value in (-1, True, "42", 1.5, 2**53)],
            ]
            for invalid in invalid_fields:
                response = client.patch(url, json={"digital_release": invalid})
                self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.get(url).json(), saved)

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json(), saved)
            backup = export(client, "full")
            for field, value in distribution.items():
                response = client.patch(url, json={"digital_release": {field: None}})
                response.raise_for_status()
                self.assertEqual(response.json()["digital_release"], {**saved["digital_release"], field: None})
                client.patch(url, json={"digital_release": {field: value}}).raise_for_status()
            client.patch(url, json={"digital_release": None}).raise_for_status()
            apply(client, upload(client, backup).json()).raise_for_status()

        with open_collection(self.db) as client:
            self.assertEqual(client.get(url).json(), saved)
            self.assertEqual(client.get(f"/items/{fresh['id']}").json(), fresh)

    def test_invalid_writes_leave_both_items_unchanged(self):
        with open_collection(self.db) as client:
            first = item(client, components=[self.box])
            second = item(client, components=[self.manual])
            for components, status in [
                (None, 422), ([self.box, self.box], 409), ([self.manual], 409),
                ([dict(self.box, label="  ")], 422), ([dict(self.box, source_id=str(uuid4()))], 422),
                *[([dict(self.box, quantity=value)], 422) for value in (0, True, 1.5, 2**63)],
            ]:
                with self.subTest(components=components):
                    response = client.patch("/items/1", json={"components": components, "description": "Rollback"})
                    self.assertEqual(response.status_code, status, response.text)
            self.assertEqual(client.get("/items/1").json(), first)
            self.assertEqual(client.get("/items/2").json(), second)

    def test_inventory_stays_attached_on_reorder_and_blocks_inconsistent_changes(self):
        with open_collection(self.db) as client:
            item(client, components=[dict(self.box, quantity=1), self.manual])
            client.post("/items/1/copies", json={"request_id": str(uuid4())}).raise_for_status()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("""
                INSERT INTO copy_component (id,item_id,copy_id,component_id,quantity_seen,state)
                VALUES (?,1,1,?,1,'present')
            """, (uuid4().hex, self.box["id"].replace("-", "")))
        with open_collection(self.db) as client:
            saved = client.patch("/items/1", json={"components": [self.manual, self.box]}).json()
            for contents in ([self.manual], [dict(self.box, quantity=2)]):
                response = client.patch("/items/1", json={"components": contents, "description": "Rollback"})
                self.assertEqual(response.status_code, 409)
                self.assertEqual(response.json()["copy_ids"], [1])
                self.assertEqual(client.get("/items/1").json(), saved)
            export(client, "database")

    def test_failure_after_parking_positions_rolls_back_before_retry(self):
        with open_collection(self.db) as client:
            original = item(client, components=[self.manual, self.box])
            with closing(sqlite3.connect(self.db)) as connection:
                connection.execute("""
                    CREATE TRIGGER interrupt BEFORE UPDATE OF position ON component
                    WHEN OLD.position >= 2 AND NEW.position = 0
                    BEGIN SELECT RAISE(ABORT, 'Interrupted'); END
                """)
            change = {"components": [self.box, self.manual], "description": "Reordered"}
            response = client.patch("/items/1", json=change)
            self.assertEqual(response.status_code, 409)
            with closing(sqlite3.connect(self.db)) as connection:
                self.assertEqual(connection.execute("SELECT position FROM component ORDER BY position").fetchall(),
                                 [(0,), (1,)])
                connection.execute("DROP TRIGGER interrupt")
            self.assertEqual(client.get("/items/1").json(), original)
            retried = client.patch("/items/1", json=change)
            retried.raise_for_status()
            self.assertEqual(retried.json()["components"][0]["id"], self.box["id"])

    def test_component_identifier_blocks_removal_and_source_cannot_cross_items(self):
        with open_collection(self.db) as client:
            item(client, components=[self.manual])
            item(client)
        source = uuid4()
        with closing(sqlite3.connect(self.db)) as connection, connection:
            connection.execute("INSERT INTO catalog_source (id,item_id,method) VALUES (?,1,'packaging')", (source.hex,))
            connection.execute("""
                INSERT INTO catalog_identifier (id,item_id,component_id,source_id,scheme,value)
                SELECT ?,1,id,?,'part','001' FROM component
            """, (uuid4().hex, source.hex))
        with open_collection(self.db) as client:
            change = {"edition": {"source_id": str(source)}}
            self.assertEqual(client.patch("/items/2", json=change).status_code, 422)
            saved = client.patch("/items/1", json=change).json()
            self.assertEqual(saved["edition"]["source_id"], str(source))
            blocked = client.patch("/items/1", json={"components": []})
            self.assertEqual(blocked.status_code, 409)
            self.assertEqual(blocked.json()["code"], "component_in_use")
            self.assertEqual(client.get("/items/1").json(), saved)
