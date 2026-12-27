from io import BytesIO
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from PIL import Image
from sqlmodel import Session, SQLModel, create_engine

from app.db.models import Article, ArticleBlock, Item, ItemType, Title
from test_articles import open_collection
from test_custom_pages import block


def default_blocks():
    return [block("section", section=name, column="main" if index < 3 else "sidebar")
            for index, name in enumerate(("info", "description", "copies", "cover", "languages", "barcodes"))]


def layout_write(layout):
    return {"theme": layout["theme"], "blocks": [
        {key: value for key, value in entry.items() if key != "target_title"} for entry in layout["blocks"]]}


class ItemLayoutTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "collection.db"
        self.photos = self.path.parent / "media" / "copies"
        self.photos.mkdir(parents=True)
        self.enterContext(patch("app.media.MEDIA_DIR", self.photos.parent))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.photos))

    def create_book(self, client, **values):
        response = client.post("/items/", json={"titles": [{"title_text": "Book", "language_code": "en"}],
            "details": {"type_name": "book", "page_count": 320}, "description": "Original description",
            "cover_image_path": "/media/covers/old.png", "is_owned": False, **values})
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()

    def round_trip(self, item_id=None):
        blocks = default_blocks()
        blocks[1], blocks[2] = blocks[2], blocks[1]
        note = block("text", text="Collector's\n\nnote.", column="main")
        blocks.insert(2, note)
        layout = {"theme": "midnight", "blocks": blocks}
        with open_collection(self.path) as client:
            original = self.create_book(client) if item_id is None else client.get(f"/items/{item_id}").json()
            item_id = original["id"]
            url = f"/items/{item_id}"
            self.assertIsNone(original["page_layout"])
            for _ in range(2):
                response = client.patch(url, json={"page_layout": layout})
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json(), {**original, "page_layout": layout})
        with open_collection(self.path) as client:
            saved = client.get(url).json()
            self.assertEqual(saved, {**original, "page_layout": layout})
            # A normal catalog edit and a newly recorded copy keep the saved placement.
            response = client.patch(url, json={"description": "Revised catalog description"})
            self.assertEqual(response.json()["page_layout"], layout)
            response = client.post(f"{url}/copies", json={"request_id": str(uuid4()), "notes": "New live copy"})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["page_layout"], layout)
            self.assertEqual(response.json()["owned_copies"][0]["notes"], "New live copy")
            layout["blocks"] = [entry for entry in layout["blocks"] if entry["id"] != note["id"]]
            revised = client.patch(url, json={"page_layout": layout}).json()
            self.assertEqual(revised["description"], "Revised catalog description")
            self.assertEqual(revised["cover_image_path"], original["cover_image_path"])
            self.assertEqual(revised["details"], original["details"])
            self.assertEqual(len(revised["owned_copies"]), 1)
            sibling = self.create_book(client)
            self.assertIsNone(sibling["page_layout"])
            self.assertEqual(client.patch(url, json={"page_layout": None}).json()["page_layout"], None)
        with open_collection(self.path) as client:
            self.assertIsNone(client.get(url).json()["page_layout"])

    def test_reopen_layout_and_live_sections_on_fresh_collection(self):
        self.round_trip()

    def test_upgrade_08_keeps_older_item_and_article(self):
        engine = create_engine(f"sqlite:///{self.path}")
        try:
            SQLModel.metadata.create_all(engine, tables=[table for table in SQLModel.metadata.sorted_tables
                                                       if table.name not in {"wanted_entry", "saved_search"}
                                                       and not table.name.startswith("item_layout")])
            with Session(engine) as session:
                item = Item(item_type=ItemType(name="book"), titles=[Title(title_text="Old book")],
                            is_owned=None, description="Old description", cover_image_path="/media/covers/legacy.png")
                article = Article(title="Old article", request_id=uuid4(),
                                  blocks=[ArticleBlock(kind="text", position=0, text="Old text")])
                session.add_all([item, article]); session.commit()
                item_id, article_id, block_id = item.id, article.id, article.blocks[0].id
        finally:
            engine.dispose()
        self.round_trip(item_id)
        with open_collection(self.path) as client:
            self.assertEqual(client.get(f"/articles/{article_id}").json(), {"id": article_id, "title": "Old article",
                "blocks": [{"id": block_id, "kind": "text", "text": "Old text"}]})

    def test_invalid_layout_rolls_back_catalog_and_cannot_borrow_blocks(self):
        with open_collection(self.path) as client:
            original = self.create_book(client)
            url = f"/items/{original['id']}"
            layout = {"theme": "paper", "blocks": default_blocks()}
            for invalid in ({**layout, "theme": "unknown"}, {**layout, "blocks": layout["blocks"][:-1]},
                            {**layout, "blocks": [*layout["blocks"], layout["blocks"][0]]},
                            {**layout, "blocks": [*layout["blocks"], block("link", target_kind="item", target_id=999)]},
                            {**layout, "blocks": [*layout["blocks"], block("gallery", entries=[{"path": "/media/../bad.png"}])]}):
                response = client.patch(url, json={"description": "Must roll back", "page_layout": invalid})
                self.assertEqual(response.status_code, 422, response.text)
                self.assertEqual(client.get(url).json(), original)
            saved = self.create_book(client, page_layout=layout)
            self.assertEqual(layout_write(saved["page_layout"]), layout)
            response = client.patch(url, json={"description": "Must roll back", "page_layout": layout})
            self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(client.get(url).json(), original)

    def test_layout_gallery_survives_original_owner_and_item_deletion_cleans_only_unused_files(self):
        content = BytesIO(); Image.new("RGB", (16, 16), "red").save(content, format="PNG")
        path = f"/media/copies/1-{uuid4().hex}.png"
        source = self.photos / Path(path).name
        source.write_bytes(content.getvalue())
        with open_collection(self.path) as client:
            item = self.create_book(client)
            url = f"/items/{item['id']}"
            article = client.post("/articles/", json={"title": "Source", "blocks": [
                {"kind": "text", "text": ""}, {"kind": "gallery", "entries": [{"path": path}]}]}).json()
            target = client.post("/articles/", json={"title": "Target", "blocks": [{"kind": "text", "text": ""}]}).json()
            layout = {"theme": "paper", "blocks": [*default_blocks(),
                block("gallery", entries=[{"path": path, "caption": "First"}], column="main"),
                block("gallery", entries=[{"path": path, "caption": "Second"}], column="sidebar"),
                block("link", target_kind="article", target_id=target["id"], column="main")]}
            response = client.patch(url, json={"page_layout": layout})
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["page_layout"]["blocks"][-1]["target_title"], "Target")
            client.patch(f"/articles/{target['id']}", json={"title": "Renamed target"})
            self.assertEqual(client.get(url).json()["page_layout"]["blocks"][-1]["target_title"], "Renamed target")
            client.patch(f"/articles/{article['id']}", json={"gallery": []})
            self.assertEqual(source.read_bytes(), content.getvalue())
            exhibit = client.post("/custom-pages/", json={"title": "Shared exhibit", "blocks": [
                block("gallery", entries=[{"path": path}])]}).json()
        with open_collection(self.path) as client:
            self.assertEqual(layout_write(client.get(url).json()["page_layout"]), layout)
            self.assertEqual(client.delete(url).status_code, 204)
            self.assertEqual(source.read_bytes(), content.getvalue())
            client.put(f"/custom-pages/{exhibit['id']}", json={"title": "Empty", "blocks": []})
            self.assertFalse(source.exists())
