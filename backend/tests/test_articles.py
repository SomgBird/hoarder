from io import BytesIO
import json
import sqlite3
import unittest
from contextlib import closing, contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session, create_engine
from starlette.routing import Mount

from catalog_fixtures import create_pre_alpha, frozen_schema
from app.db.models import ArticleGalleryEntry, Item, ItemType, Title
from app.main import app


@contextmanager
def open_collection(path, **engine_options):
    engine = create_engine(f"sqlite:///{path}", **engine_options)
    try:
        with patch("app.database.engine", engine), patch("app.main.engine", engine), TestClient(app) as client:
            yield client
    finally:
        engine.dispose()


class ArticleTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "collection.db"
        self.media = self.path.parent / "media"
        photos = self.media / "copies"
        photos.mkdir(parents=True)
        self.enterContext(patch("app.media.MEDIA_DIR", self.media))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", photos))
        self.enterContext(patch("app.routers.media.MEDIA_DIR", self.media))
        static_files = next(route.app for route in app.routes if isinstance(route, Mount) and route.name == "media")
        self.enterContext(patch.object(static_files, "all_directories", [self.media]))
        self.enterContext(patch.object(static_files, "directory", self.media))
        self.body = "  First paragraph.\n\nSecond paragraph with <markup>.  "
        self.payload = {"title": " Field notes ", "blocks": [{"kind": "text", "text": self.body}],
                        "request_id": str(uuid4())}

    def check_round_trip(self):
        with open_collection(self.path) as client:
            response = client.post("/articles/", json=self.payload)
            self.assertEqual(response.status_code, 201, response.text)
            saved = response.json()
            self.assertEqual(saved["title"], "Field notes")
            block, = saved["blocks"]
            self.assertGreater(block["id"], 0)
            self.assertEqual((block["kind"], block["text"]), ("text", self.body))
        with open_collection(self.path) as client:
            self.assertEqual(client.get(f"/articles/{saved['id']}").json(), saved)
            self.assertEqual(client.post("/articles/", json=self.payload).json(), saved)
            self.assertEqual(client.post("/articles/", json={**self.payload, "title": "Changed"}).status_code, 409)

    def test_new_collection_reopens_article_and_replays_save(self):
        self.check_round_trip()

    def test_list_reopens_titles_in_catalog_order_with_stable_ids(self):
        with open_collection(self.path) as client:
            self.assertEqual(client.get("/articles/").json(), [])
            saved = []
            for title in ("Zebra", "alpha", "Alpha"):
                article = client.post("/articles/", json={"title": title, "blocks": self.payload["blocks"]}).json()
                saved.append({"id": article["id"], "title": title})
            self.assertEqual(client.get("/articles/").json(), [saved[1], saved[2], saved[0]])
            client.patch(f"/articles/{saved[0]['id']}", json={"title": "Aardvark"})
        with open_collection(self.path) as client:
            self.assertEqual(client.get("/articles/").json(), [{**saved[0], "title": "Aardvark"}, *saved[1:]])

    def test_collection_with_item_and_copy_gains_articles_on_startup(self):
        engine = create_engine(f"sqlite:///{self.path}")
        create_pre_alpha(engine, missing_prefix="article")
        with Session(engine) as session:
            item = Item(item_type=ItemType(name="book"), titles=[Title(title_text="Existing book")])
            session.add(item)
            session.flush()
            session.connection().exec_driver_sql("INSERT INTO owned_copy (item_id,notes) VALUES (?,?)",
                                                 (item.id, "Original copy"))
            session.commit()
            item_id = item.id
        engine.dispose()
        self.check_round_trip()
        with open_collection(self.path) as client:
            item = client.get(f"/items/{item_id}").json()
            self.assertEqual(item["display_title"], "Existing book")
            self.assertEqual([copy["notes"] for copy in item["owned_copies"]], ["Original copy"])

    def test_invalid_title_blocks_and_missing_article(self):
        with open_collection(self.path) as client:
            for change in ({"title": " \t "}, {"blocks": []}, {"blocks": self.payload["blocks"] * 2},
                           {"blocks": [{"kind": "html", "text": "hello"}]}):
                with self.subTest(change=change):
                    self.assertEqual(client.post("/articles/", json={**self.payload, **change}).status_code, 422)
            response = client.get("/articles/1")
            self.assertEqual(response.status_code, 404)
            self.assertEqual(response.json()["code"], "article_not_found")

    def create_game(self, client, title):
        response = client.post("/items/", json={"details": {"type_name": "game"},
                               "titles": [{"title_text": title, "language_code": "en"}]})
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    def test_link_follows_item_identity_and_edits_preserve_both_block_ids(self):
        with open_collection(self.path) as client:
            first = self.create_game(client, "First game")
            second = self.create_game(client, "Second game")
            self.payload["blocks"].append({"kind": "item-link", "item_id": first})
            saved = client.post("/articles/", json=self.payload).json()
            address = f"/articles/{saved['id']}"
            text, link = saved["blocks"]
            self.assertEqual(link, {"id": link["id"], "kind": "item-link", "item_id": first, "item_title": "First game"})
            client.patch(f"/items/{first}", json={"titles": [{"title_text": "Renamed", "language_code": "en"}]})
            read = client.get(address).json()
            self.assertEqual(read["blocks"], [text, {**link, "item_title": "Renamed"}])
            self.assertEqual(client.post("/articles/", json=self.payload).json(), read)
            # A missing target must roll back title and text changes as well.
            self.assertEqual(client.patch(address, json={"title": "Invalid", "text": "", "item_id": 999}).status_code, 422)
            self.assertEqual(client.get(address).json(), read)
            changes = {"title": "Revised", "text": "New\n\ntext", "item_id": second}
            revised = client.patch(address, json=changes).json()
            self.assertEqual(revised, {**saved, "title": "Revised", "blocks": [
                {**text, "text": changes["text"]}, {**link, "item_id": second, "item_title": "Second game"}]})
            self.assertEqual(client.patch(address, json=changes).json(), revised)
        with open_collection(self.path) as client:
            self.assertEqual(client.get(address).json(), revised)
            self.assertEqual(client.delete(f"/items/{second}").status_code, 204)
            remaining = client.patch(address, json={"title": "After deletion"}).json()
            self.assertEqual(remaining["blocks"], [revised["blocks"][0], {**revised["blocks"][1], "item_title": None}])
            self.assertEqual(client.patch(address, json={"item_id": None}).json()["blocks"], revised["blocks"][:1])

    def test_text_only_article_from_previous_schema_can_gain_a_link(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executescript("""
                CREATE TABLE article (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, request_id CHAR(32) UNIQUE);
                CREATE TABLE article_block (id INTEGER PRIMARY KEY, article_id INTEGER REFERENCES article(id),
                    position INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, UNIQUE(article_id, position));
                INSERT INTO article VALUES (5, 'Old article', '0123456789abcdef0123456789abcdef');
                INSERT INTO article_block VALUES (8, 5, 0, 'text', 'Old text');
            """)
        with open_collection(self.path) as client:
            old = client.get("/articles/5").json()
            game = self.create_game(client, "Linked game")
            updated = client.patch("/articles/5", json={"item_id": game}).json()
            self.assertEqual(old["blocks"], [{"id": 8, "kind": "text", "text": "Old text"}])
            self.assertEqual(updated["blocks"][0], old["blocks"][0])
            self.assertEqual(updated["blocks"][1]["item_id"], game)
            for invalid in ({"title": " "}, {"title": None}, {"text": None}, {"item_id": 0}):
                self.assertEqual(client.patch("/articles/5", json=invalid).status_code, 422)

    def test_gallery_creation_reopens_and_replays_in_a_fresh_collection(self):
        Image.new("RGB", (2, 2), "red").save(self.media / "Front #1.png")
        Image.new("RGB", (2, 2), "blue").save(self.media / "Back.png")
        with open_collection(self.path) as client:
            back, front = client.get("/media/").json()
            entries = [{"path": front["path"], "caption": "Front\nBox wear"}, {"path": back["path"]}]
            self.payload["blocks"].append({"kind": "gallery", "entries": entries})
            response = client.post("/articles/", json=self.payload)
            self.assertEqual(response.status_code, 201, response.text)
            saved = response.json()
            text, gallery = saved["blocks"]
            self.assertEqual(gallery["entries"], [entries[0], {**entries[1], "caption": ""}])
        with open_collection(self.path) as client:
            address = f"/articles/{saved['id']}"
            self.assertEqual(client.get(address).json(), saved)
            self.assertEqual(client.post("/articles/", json=self.payload).json(), saved)
            entries.reverse()
            self.assertEqual(client.post("/articles/", json=self.payload).status_code, 409)
            game = self.create_game(client, "Game")
            edited = client.patch(address, json={"item_id": game, "gallery": entries}).json()
            self.assertEqual([block["kind"] for block in edited["blocks"]], ["text", "item-link", "gallery"])
            self.assertEqual(edited["blocks"][0], text)
            self.assertEqual(edited["blocks"][2], {**gallery, "entries": gallery["entries"][::-1]})
            for invalid_path in ("/media/missing.png", "/media/%2E%2E/Back.png", "https://example.com/Back.png"):
                with self.subTest(path=invalid_path):
                    invalid = {"title": "Invalid edit", "gallery": [{"path": invalid_path}]}
                    response = client.patch(address, json=invalid)
                    self.assertEqual(response.status_code, 422)
                    self.assertEqual(response.json()["code"], "invalid_reference")
                    self.assertEqual(client.get(address).json(), edited)
            self.assertEqual(client.get(front["path"]).content, (self.media / "Front #1.png").read_bytes())

    def test_clearing_a_shared_cover_and_gallery_uses_one_database_connection(self):
        covers = self.media / "covers"
        covers.mkdir()
        image = BytesIO()
        Image.new("RGB", (2, 2), "red").save(image, format="PNG")
        with patch("app.media.COVERS_DIR", covers), open_collection(
            self.path, pool_size=1, max_overflow=0, pool_timeout=0.1,
        ) as client:
            game = self.create_game(client, "Game")
            item_url = f"/items/{game}"
            cover = client.post(f"{item_url}/cover", files={"file": ("box.png", image.getvalue(), "image/png")})
            path = cover.json()["cover_image_path"]
            self.payload["blocks"].append({"kind": "gallery", "entries": [{"path": path}]})
            article = client.post("/articles/", json=self.payload).json()
            directory, name = path.rsplit("/", 1)
            alias = f"{directory}/{name.upper()}"
            response = client.patch(f"/articles/{article['id']}", json={"gallery": [{"path": alias}]})
            self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.patch(item_url, json={"cover_image_path": None}).status_code, 200)
            self.assertEqual(client.get(path).status_code, 200)
            # Older copy and item paths can have alternate casing. Preserve
            # the original only on volumes where that spelling opens it.
            self.assertEqual(client.patch(item_url, json={"cover_image_path": alias}).status_code, 200)
            alias_opens_original = (covers / name.upper()).is_file()
            self.assertEqual(client.patch(f"/articles/{article['id']}", json={"gallery": []}).status_code, 200)
            self.assertEqual(client.get(path).status_code, 200 if alias_opens_original else 404)
            self.assertEqual(client.patch(item_url, json={"cover_image_path": None}).status_code, 200)
            self.assertEqual(client.get(path).status_code, 404)

    def test_gallery_accepts_listed_mixed_case_import_and_preserves_the_file(self):
        name = f"1-{'A' * 32}.PNG"
        source = self.media / "copies" / name
        Image.new("RGB", (2, 2), "blue").save(source)
        original = source.read_bytes()
        with open_collection(self.path) as client:
            listed, = client.get("/media/").json()
            path = listed["path"]
            self.payload["blocks"].append({"kind": "gallery", "entries": [{"path": path}]})
            response = client.post("/articles/", json=self.payload)
            self.assertEqual(response.status_code, 201, response.text)
            article = response.json()
            self.assertEqual(article["blocks"][-1]["entries"][0]["path"], path)

            # Older catalog records can contain a different spelling on a
            # case-insensitive volume. Clearing one must preserve the import.
            item_url = f"/items/{self.create_game(client, 'Game')}"
            self.assertEqual(client.patch(item_url, json={"cover_image_path": path.lower()}).status_code, 200)
            self.assertEqual(client.patch(item_url, json={"cover_image_path": None}).status_code, 200)
            self.assertEqual(client.get(path).content, original)
            self.assertEqual(client.patch(f"/articles/{article['id']}", json={"gallery": []}).status_code, 200)
            self.assertEqual(client.get(path).content, original)

    def test_upgrade_existing_article_with_link_and_keep_each_photo_until_its_last_reference(self):
        with open_collection(self.path) as client:
            game = self.create_game(client, "Game")
            self.payload["blocks"].append({"kind": "item-link", "item_id": game})
            saved = client.post("/articles/", json=self.payload).json()
            photo_files = []
            for name, color in (("front.png", "red"), ("back.png", "blue")):
                image = BytesIO()
                Image.new("RGB", (2, 2), color).save(image, format="PNG")
                photo_files.append(("files", (name, image.getvalue(), "image/png")))
            photos_address = f"/items/{game}/copies/with-photos"
            draft = {"request_id": str(uuid4()), "descriptions": ["Copy front", "Copy back"]}
            response = client.post(photos_address, data={"draft": json.dumps(draft)}, files=photo_files)
            self.assertEqual(response.status_code, 200, response.text)
            copy, = response.json()["owned_copies"]
            front, back = copy["photos"]
            entries = [{"path": photo["file_path"], "caption": caption}
                       for photo, caption in [(back, "Gallery back"), (front, "Gallery front")]]
            originals = [client.get(entry["path"]) for entry in entries]
            for original in originals:
                self.assertEqual(original.status_code, 200)

        # Reproduce the older article schema and preserve the original copy addresses.
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("PRAGMA user_version=0")
            for table in ("item_edition", "inventory_photo", "catalog_identifier", "detail_record", "item_relation", "platform_support", "hardware",
                          "copy_component", "component", "edition", "catalog_source"):
                db.execute(f'DROP TABLE "{table}"')
            db.execute("CREATE TEMP TABLE original_copies AS SELECT id,item_id,notes FROM owned_copy")
            db.execute("DROP TABLE owned_copy")
            db.execute(next(statement for kind, name, _, statement in frozen_schema(1)
                            if kind == "table" and name == "owned_copy"))
            db.execute("INSERT INTO owned_copy (id,item_id,notes) SELECT id,item_id,notes FROM original_copies")
            db.execute("CREATE TEMP TABLE original_photos AS SELECT * FROM copy_photo")
            db.execute("DROP TABLE copy_photo")
            for kind, _, table, statement in reversed(frozen_schema(1)):
                if table == "copy_photo" and kind in ("table", "index"):
                    db.execute(statement)
            db.execute("INSERT INTO copy_photo SELECT * FROM original_photos")
            db.execute("DELETE FROM item_type WHERE name='hardware'")
            db.execute("DROP TABLE saved_search")
            db.execute("DROP TABLE wanted_entry")
            db.execute(f"DROP TABLE {ArticleGalleryEntry.__tablename__}")
        address = f"/articles/{saved['id']}"
        with open_collection(self.path) as client:
            self.assertEqual(client.get(address).json(), saved)
            response = client.patch(address, json={"gallery": entries})
            self.assertEqual(response.status_code, 200, response.text)
            edited = response.json()
            self.assertEqual(edited["id"], saved["id"])
            self.assertEqual(edited["blocks"][:2], saved["blocks"])
            self.assertEqual(edited["blocks"][2]["entries"], entries)

        with open_collection(self.path) as client:
            self.assertEqual(client.get(address).json(), edited)
            self.assertEqual(client.patch(address, json={"gallery": entries}).json(), edited)
            remaining = client.patch(address, json={"gallery": entries[:1]}).json()
            self.assertEqual(remaining["blocks"], [*saved["blocks"], {**edited["blocks"][2], "entries": entries[:1]}])
            remove_back = {"copy_id": copy["id"], "request_id": str(uuid4()),
                           "changes": [{"id": back["id"], "file_path": back["file_path"], "remove": True}]}
            response = client.post(photos_address, data={"draft": json.dumps(remove_back)})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["owned_copies"][0]["photos"], [front])
            self.assertEqual(client.get(front["file_path"]).content, originals[1].content)
            self.assertEqual(client.get(back["file_path"]).content, originals[0].content)
            self.assertEqual(client.patch(address, json={"gallery": []}).json(), saved)
            self.assertEqual(client.get(back["file_path"]).status_code, 404)
            self.assertEqual(client.get(front["file_path"]).content, originals[1].content)


class GalleryTests(unittest.TestCase):
    # Keep the gallery cases separate while reusing collection and item helpers.
    def setUp(self):
        ArticleTests.setUp(self)
        self.copies = self.media / "copies"

    create_game = ArticleTests.create_game

    def test_merge_migrates_local_gallery_and_accepts_its_draft_field(self):
        entries = self.images()
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executescript("""
                CREATE TABLE article (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, request_id CHAR(32) UNIQUE);
                CREATE TABLE article_block (id INTEGER PRIMARY KEY, article_id INTEGER REFERENCES article(id),
                    position INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, item_id INTEGER,
                    UNIQUE(article_id, position));
                CREATE TABLE gallery_entry (id INTEGER PRIMARY KEY, block_id INTEGER REFERENCES article_block(id),
                    position INTEGER NOT NULL, file_path TEXT NOT NULL, caption TEXT NOT NULL,
                    UNIQUE(block_id, position));
                INSERT INTO article VALUES (50, 'Saved locally', '0123456789abcdef0123456789abcdef');
                INSERT INTO article_block VALUES (80, 50, 0, 'text', 'Original text', NULL);
                INSERT INTO article_block VALUES (81, 50, 1, 'item-link', '', 999);
                INSERT INTO article_block VALUES (82, 50, 2, 'gallery', '', NULL);
            """)
            for position, entry in enumerate(entries):
                db.execute("INSERT INTO gallery_entry VALUES (?, 82, ?, ?, ?)",
                           (position + 1, position, entry["path"], entry["caption"]))
        with open_collection(self.path) as client:
            saved = client.get("/articles/50").json()
            self.assertEqual(saved, {"id": 50, "title": "Saved locally", "blocks": [
                {"id": 80, "kind": "text", "text": "Original text"},
                {"id": 81, "kind": "item-link", "item_id": 999, "item_title": None},
                {"id": 82, "kind": "gallery", "entries": entries}]})
            for entry in entries:
                self.assertEqual(client.get(entry["path"]).status_code, 200)
            # A retry from a browser with the old draft shape remains valid.
            legacy_entries = [{"file_path": entry["path"], "caption": entry["caption"]} for entry in entries]
            retried = client.post("/articles/", json={
                "request_id": "0123456789abcdef0123456789abcdef", "title": "Saved locally", "blocks": [
                    {"kind": "text", "text": "Original text"}, {"kind": "item-link", "item_id": 999},
                    {"kind": "gallery", "entries": legacy_entries}],
            })
            self.assertEqual(retried.status_code, 201, retried.text)
            self.assertEqual(retried.json(), saved)
            response = client.patch("/articles/50", json={"gallery": legacy_entries})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json(), saved)
            legacy_create = {"request_id": str(uuid4()), "title": "Old browser draft", "blocks": [
                {"kind": "text", "text": ""}, {"kind": "gallery", "entries": legacy_entries}]}
            created = client.post("/articles/", json=legacy_create)
            self.assertEqual(created.status_code, 201, created.text)
            self.assertEqual(client.post("/articles/", json=legacy_create).json(), created.json())
        with open_collection(self.path) as client:
            self.assertEqual(client.get("/articles/50").json(), saved)
            # Cleanup consults migrated galleries when the final copy is gone.
            from app.media import remove_unused_images
            engine = create_engine(f"sqlite:///{self.path}")
            try:
                with Session(engine) as session:
                    remove_unused_images(session, [entry["path"] for entry in entries])
            finally:
                engine.dispose()
            for entry in entries:
                self.assertEqual(client.get(entry["path"]).status_code, 200)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM article_gallery_entry WHERE block_id = 82").fetchone()[0], 2)
            self.assertEqual(db.execute("SELECT name FROM sqlite_master WHERE name = 'gallery_entry'").fetchall(), [])

    def images(self):
        files = []
        for index, color in enumerate(("red", "blue"), 1):
            path = self.copies / f"1-{index:032x}.png"
            Image.new("RGB", (16, 16), color).save(path)
            files.append({"path": f"/media/copies/{path.name}", "caption": f" {color}\ncaption "})
        return files

    def check_gallery_round_trip(self):
        entries = self.images()
        with open_collection(self.path) as client:
            item = self.create_game(client, "Photographed game")
            original = client.post("/articles/", json={**self.payload, "blocks": [
                *self.payload["blocks"], {"kind": "item-link", "item_id": item}]}).json()
            address = f"/articles/{original['id']}"
            response = client.patch(address, json={"gallery": entries})
            self.assertEqual(response.status_code, 200, response.text)
            saved = response.json()
            self.assertEqual(saved["blocks"][:2], original["blocks"])
            gallery = saved["blocks"][2]
            self.assertEqual(gallery["entries"], entries)
            self.assertEqual(client.patch(address, json={"gallery": entries}).json(), saved)
            # Invalid references roll back the whole edit and never delete valid files.
            for path in ("https://example.com/image.png", "/media/../outside.png", "/media/copies/missing.png",
                         "/media/copies/%2e%2e/secret.png", "/media/copies\\outside.png", "/media/.hidden.png"):
                response = client.patch(address, json={"title": "Invalid", "gallery": [{"path": path}]})
                self.assertEqual(response.status_code, 422, response.text)
                self.assertEqual(client.get(address).json(), saved)
            self.assertEqual(client.patch(address, json={"gallery": None}).status_code, 422)
        with open_collection(self.path) as client:
            self.assertEqual(client.get(address).json(), saved)
            # Keep both files referenced elsewhere when replacing this gallery.
            sibling = client.post("/articles/", json={"title": "Shared", "blocks": [
                {"kind": "text", "text": ""}, {"kind": "gallery", "entries": entries}]}).json()
            changes = {"gallery": [{**entries[1], "caption": "New back"}, entries[0]], "item_id": None}
            revised = client.patch(address, json=changes).json()
            self.assertEqual(revised["blocks"], [original["blocks"][0], {**gallery, "entries": changes["gallery"]}])
            relinked = client.patch(address, json={"item_id": item}).json()
            self.assertEqual([block["kind"] for block in relinked["blocks"]], ["text", "item-link", "gallery"])
            self.assertEqual(client.patch(address, json={"gallery": []}).json()["blocks"], relinked["blocks"][:2])
            self.assertTrue(all(path.is_file() for path in self.copies.iterdir()))
            # Once the final gallery is removed, generated originals can be cleaned up.
            self.assertEqual(client.patch(f"/articles/{sibling['id']}", json={"gallery": []}).status_code, 200)
            self.assertEqual(list(self.copies.iterdir()), [])

    def test_gallery_round_trip_in_fresh_collection(self):
        self.check_gallery_round_trip()

    def test_gallery_round_trip_upgrades_06_article(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executescript("""
                CREATE TABLE article (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, request_id CHAR(32) UNIQUE);
                CREATE TABLE article_block (id INTEGER PRIMARY KEY, article_id INTEGER REFERENCES article(id),
                    position INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, item_id INTEGER,
                    UNIQUE(article_id, position));
                INSERT INTO article VALUES (50, 'Original', '0123456789abcdef0123456789abcdef');
                INSERT INTO article_block VALUES (80, 50, 0, 'text', 'Original text', NULL);
                INSERT INTO article_block VALUES (81, 50, 1, 'item-link', '', 999);
            """)
        self.check_gallery_round_trip()
        with open_collection(self.path) as client:
            original = {"id": 50, "title": "Original", "blocks": [
                {"id": 80, "kind": "text", "text": "Original text"},
                {"id": 81, "kind": "item-link", "item_id": 999, "item_title": None}]}
            self.assertEqual(client.get("/articles/50").json(), original)
            entries = self.images()
            upgraded = client.patch("/articles/50", json={"gallery": entries}).json()
            self.assertEqual(upgraded["blocks"][:2], original["blocks"])
            self.assertEqual(upgraded["blocks"][2]["entries"], entries)
        with open_collection(self.path) as client:
            self.assertEqual(client.get("/articles/50").json(), upgraded)

    def test_gallery_create_retry_and_copy_cleanup_in_both_directions(self):
        output = BytesIO()
        Image.new("RGB", (16, 16), "red").save(output, format="PNG")
        with open_collection(self.path) as client:
            item = self.create_game(client, "Shared photos")
            # Save actual copy attachments, then reuse them in an article.
            response = client.post(f"/items/{item}/copies/with-photos", data={"draft": json.dumps({
                "request_id": str(uuid4()), "notes": "Original copy", "descriptions": ["Front", "Back"],
            })}, files=[("files", (name, output.getvalue(), "image/png")) for name in ("front.png", "back.png")])
            self.assertEqual(response.status_code, 200, response.text)
            copy = response.json()["owned_copies"][0]
            front, back = copy["photos"]
            payload = {**self.payload, "blocks": [*self.payload["blocks"], {"kind": "gallery", "entries": [
                {"path": photo["file_path"], "caption": photo["description"]} for photo in (front, back)]}]}
            response = client.post("/articles/", json=payload)
            self.assertEqual(response.status_code, 201, response.text)
            saved = response.json()
            self.assertEqual(client.post("/articles/", json=payload).json(), saved)
            self.assertEqual(len(client.get("/articles/").json()), 1)
            self.assertEqual(client.post("/articles/", json={**payload, "title": "Different"}).status_code, 409)
            client.patch(f"/articles/{saved['id']}", json={"gallery": [{"path": back["file_path"], "caption": "Back"}]})
            self.assertTrue((self.copies / Path(front["file_path"]).name).is_file())
            self.assertEqual(client.delete(f"/items/{item}/copies/{copy['id']}").status_code, 200)
            self.assertFalse((self.copies / Path(front["file_path"]).name).exists())
            self.assertTrue((self.copies / Path(back["file_path"]).name).is_file())
        with open_collection(self.path) as client:
            self.assertEqual(client.get(f"/articles/{saved['id']}").json()["blocks"][-1]["entries"], [
                {"path": back["file_path"], "caption": "Back"}])
