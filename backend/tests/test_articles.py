import json
import sqlite3
import unittest
from contextlib import closing, contextmanager
from pathlib import Path
from io import BytesIO
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session, SQLModel, create_engine

from app.db.models import Item, ItemType, OwnedCopy, Title
from app.main import app


@contextmanager
def open_collection(path):
    engine = create_engine(f"sqlite:///{path}")
    try:
        with patch("app.database.engine", engine), patch("app.main.engine", engine), TestClient(app) as client:
            yield client
    finally:
        engine.dispose()


class ArticleTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "collection.db"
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
        tables = [table for table in SQLModel.metadata.sorted_tables if table.name not in ("article", "article_block")]
        SQLModel.metadata.create_all(engine, tables=tables)
        with Session(engine) as session:
            item = Item(item_type=ItemType(name="book"), titles=[Title(title_text="Existing book")],
                        owned_copies=[OwnedCopy(notes="Original copy")])
            session.add(item)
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


class GalleryTests(unittest.TestCase):
    # Keep the gallery cases separate while reusing collection and item helpers.
    def setUp(self):
        ArticleTests.setUp(self)
        self.media_root = self.path.parent / "media"
        self.copies = self.media_root / "copies"
        self.copies.mkdir(parents=True)
        for name in ("app.media.MEDIA_DIR", "app.routers.media.MEDIA_DIR"):
            self.enterContext(patch(name, self.media_root))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.copies))

    create_game = ArticleTests.create_game

    def images(self):
        files = []
        for index, color in enumerate(("red", "blue"), 1):
            path = self.copies / f"1-{index:032x}.png"
            Image.new("RGB", (16, 16), color).save(path)
            files.append({"file_path": f"/media/copies/{path.name}", "caption": f" {color}\ncaption "})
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
                response = client.patch(address, json={"title": "Invalid", "gallery": [{"file_path": path}]})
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
                {"file_path": photo["file_path"], "caption": photo["description"]} for photo in (front, back)]}]}
            response = client.post("/articles/", json=payload)
            self.assertEqual(response.status_code, 201, response.text)
            saved = response.json()
            self.assertEqual(client.post("/articles/", json=payload).json(), saved)
            self.assertEqual(len(client.get("/articles/").json()), 1)
            self.assertEqual(client.post("/articles/", json={**payload, "title": "Different"}).status_code, 409)
            client.patch(f"/articles/{saved['id']}", json={"gallery": [{"file_path": back["file_path"], "caption": "Back"}]})
            self.assertTrue((self.copies / Path(front["file_path"]).name).is_file())
            self.assertEqual(client.delete(f"/items/{item}/copies/{copy['id']}").status_code, 200)
            self.assertFalse((self.copies / Path(front["file_path"]).name).exists())
            self.assertTrue((self.copies / Path(back["file_path"]).name).is_file())
        with open_collection(self.path) as client:
            self.assertEqual(client.get(f"/articles/{saved['id']}").json()["blocks"][-1]["entries"], [
                {"file_path": back["file_path"], "caption": "Back"}])
