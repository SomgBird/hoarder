from io import BytesIO
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from uuid import uuid4

from PIL import Image
from sqlmodel import Session, SQLModel, create_engine

from app.db.models import Article, ArticleBlock, Franchise, FranchisePage, Item, ItemType, OwnedCopy, Title
from test_articles import open_collection


def block(kind, **values):
    return {"id": str(uuid4()), "kind": kind, **values}


def write(page):
    return {"title": page["title"], "blocks": [
        {key: value for key, value in entry.items() if key != "target_title"} for entry in page["blocks"]
    ]}


class CustomPageTests(unittest.TestCase):
    def setUp(self):
        self.path = Path(self.enterContext(TemporaryDirectory())) / "collection.db"
        self.photos = self.path.parent / "media" / "copies"
        self.photos.mkdir(parents=True)
        self.enterContext(patch("app.media.MEDIA_DIR", self.photos.parent))
        self.enterContext(patch("app.media.COPY_PHOTOS_DIR", self.photos))

    def check_round_trip(self):
        payload = {"title": " Exhibit ", "request_id": str(uuid4()), "blocks": [
            block("text", text="First\n\nparagraph."), block("text", text="  Second <text>  "),
        ]}
        with open_collection(self.path) as client:
            self.assertEqual(client.get("/custom-pages/").json(), [])
            response = client.post("/custom-pages/", json=payload)
            self.assertEqual(response.status_code, 201, response.text)
            saved = response.json()
            self.assertEqual(saved["blocks"], payload["blocks"])
            self.assertEqual(saved["title"], "Exhibit")
            self.assertEqual(client.post("/custom-pages/", json=payload).json(), saved)
            self.assertEqual(client.post("/custom-pages/", json={**payload, "title": "Other"}).status_code, 409)
            url = f"/custom-pages/{saved['id']}"
        with open_collection(self.path) as client:
            self.assertEqual(client.get(url).json(), saved)
            draft = {"title": "Revised", "blocks": [saved["blocks"][1], block("text", text="Inserted"), saved["blocks"][0]]}
            for _ in range(2):
                response = client.put(url, json=draft)
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(write(response.json()), draft)
            self.assertEqual(client.get("/custom-pages/").json(), [{"id": saved["id"], "title": "Revised"}])
        with open_collection(self.path) as client:
            self.assertEqual(write(client.get(url).json()), draft)
            self.assertEqual(client.put(url, json={"title": "Empty", "blocks": []}).json()["blocks"], [])

    def test_fresh_collection_preserves_order_ids_and_save_retries(self):
        self.check_round_trip()

    def test_upgrade_preserves_08_item_article_franchise_and_copy(self):
        engine = create_engine(f"sqlite:///{self.path}")
        try:
            SQLModel.metadata.create_all(engine, tables=[table for table in SQLModel.metadata.sorted_tables
                                                       if table.name not in {"wanted_entry", "saved_search"}
                                                       and not table.name.startswith("custom_page")])
            with Session(engine) as session:
                franchise = Franchise(name="Shared franchise")
                item = Item(item_type=ItemType(name="book"), titles=[Title(title_text="Old book")],
                            franchises=[franchise], is_owned=False, owned_copies=[OwnedCopy(notes="Old copy")])
                article = Article(title="Old article", request_id=uuid4(),
                                  blocks=[ArticleBlock(position=0, kind="text", text="Original")])
                session.add_all([item, article])
                session.flush()
                session.add(FranchisePage(franchise_id=franchise.id, introduction="Old introduction"))
                session.commit()
                item_id, article_id, franchise_id = item.id, article.id, franchise.id
        finally:
            engine.dispose()
        with open_collection(self.path) as client:
            original = [client.get(url).json() for url in (
                f"/items/{item_id}", f"/articles/{article_id}", f"/franchise-pages/{franchise_id}")]
        self.check_round_trip()
        with open_collection(self.path) as client:
            self.assertEqual([client.get(url).json() for url in (
                f"/items/{item_id}", f"/articles/{article_id}", f"/franchise-pages/{franchise_id}")], original)

    def test_links_resolve_current_titles_and_keep_unavailable_addresses(self):
        with open_collection(self.path) as client:
            item = client.post("/items/", json={"details": {"type_name": "book"},
                "titles": [{"title_text": "Book", "language_code": "en"}]}).json()
            article = client.post("/articles/", json={"title": "Article", "blocks": [{"kind": "text", "text": ""}]}).json()
            franchise = client.post("/reference/franchises", json={"name": "Franchise"}).json()
            payload = {"title": "Links", "request_id": str(uuid4()), "blocks": [
                block("link", target_kind=kind, target_id=record["id"])
                for kind, record in (("item", item), ("article", article), ("franchise", franchise))]}
            saved = client.post("/custom-pages/", json=payload).json()
            url = f"/custom-pages/{saved['id']}"
            self.assertEqual([entry["target_title"] for entry in saved["blocks"]], ["Book", "Article", "Franchise"])
            client.patch(f"/items/{item['id']}", json={"titles": [{"title_text": "Renamed", "language_code": "en"}]})
            client.patch(f"/articles/{article['id']}", json={"title": "Renamed article"})
            revised = client.get(url).json()
            self.assertEqual([entry["target_title"] for entry in revised["blocks"]], ["Renamed", "Renamed article", "Franchise"])
            self.assertEqual(client.post("/custom-pages/", json=payload).json(), revised)
            client.delete(f"/items/{item['id']}")
            revised = client.get(url).json()
            self.assertIsNone(revised["blocks"][0]["target_title"])
            # Reordering or editing other blocks must still work after a target is removed.
            draft = write(revised)
            draft["blocks"].reverse()
            self.assertEqual(client.put(url, json=draft).status_code, 200)
            invalid = {"title": "Invalid", "blocks": [block("link", target_kind="item", target_id=item["id"])]}
            self.assertEqual(client.put(url, json=invalid).status_code, 422)
            self.assertEqual(write(client.get(url).json()), draft)

    def test_validation_rolls_back_and_blocks_cannot_be_borrowed(self):
        with open_collection(self.path) as client:
            payload = {"title": "Page", "blocks": [block("text", text="Saved")]}
            saved = client.post("/custom-pages/", json=payload).json()
            url = f"/custom-pages/{saved['id']}"
            for changes in ({"title": " "}, {"blocks": [*payload["blocks"], *payload["blocks"]]},
                            {"blocks": [block("link", target_kind="custom", target_id=1)]},
                            {"blocks": [block("gallery", entries=[])]},
                            {"blocks": [block("gallery", entries=[{"path": "/media/../secret.png"}])]}):
                response = client.put(url, json={**payload, **changes})
                self.assertEqual(response.status_code, 422, response.text)
                self.assertEqual(client.get(url).json(), saved)
            response = client.post("/custom-pages/", json=payload)
            self.assertEqual(response.status_code, 422, response.text)
            self.assertEqual(len(client.get("/custom-pages/").json()), 1)
            self.assertEqual(client.get("/custom-pages/999").status_code, 404)
            self.assertEqual(client.put("/custom-pages/999", json=payload).status_code, 404)

    def test_repeated_galleries_protect_images_shared_with_copies_and_articles(self):
        output = BytesIO()
        Image.new("RGB", (16, 16), "red").save(output, format="PNG")
        with open_collection(self.path) as client:
            item = client.post("/items/", json={"details": {"type_name": "book"},
                "titles": [{"title_text": "Photos", "language_code": "en"}]}).json()
            response = client.post(f"/items/{item['id']}/copies/with-photos", data={"draft": json.dumps({
                "request_id": str(uuid4()), "descriptions": ["Front", "Back"],
            })}, files=[("files", (name, output.getvalue(), "image/png")) for name in ("front.png", "back.png")])
            self.assertEqual(response.status_code, 200, response.text)
            copy = response.json()["owned_copies"][0]
            entries = [{"path": photo["file_path"], "caption": photo["description"]} for photo in copy["photos"]]
            saved = client.post("/custom-pages/", json={"title": "Gallery", "blocks": [
                block("gallery", entries=entries), block("text", text="Between"), block("gallery", entries=entries[::-1]),
            ]}).json()
            url = f"/custom-pages/{saved['id']}"
            article = client.post("/articles/", json={"title": "Shared", "blocks": [
                {"kind": "text", "text": ""}, {"kind": "gallery", "entries": entries}]}).json()
            self.assertEqual(client.delete(f"/items/{item['id']}/copies/{copy['id']}").status_code, 200)
            self.assertEqual(client.patch(f"/articles/{article['id']}", json={"gallery": []}).status_code, 200)
            self.assertEqual(len(list(self.photos.iterdir())), 2)
        with open_collection(self.path) as client:
            self.assertEqual(client.get(url).json(), saved)
            draft = write(saved)
            draft["blocks"] = [draft["blocks"][2], draft["blocks"][1]]
            draft["blocks"][0]["entries"] = [entries[1]]
            for _ in range(2):
                response = client.put(url, json=draft)
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(write(response.json()), draft)
            self.assertFalse((self.photos / Path(entries[0]["path"]).name).exists())
            self.assertEqual((self.photos / Path(entries[1]["path"]).name).read_bytes(), output.getvalue())
            # A remaining gallery owner protects the image after removing this page's block.
            sibling = client.post("/custom-pages/", json={"title": "Sibling", "blocks": [block("gallery", entries=[entries[1]])]}).json()
            self.assertEqual(client.put(url, json={"title": "Empty", "blocks": []}).status_code, 200)
            self.assertEqual(len(list(self.photos.iterdir())), 1)
            client.put(f"/custom-pages/{sibling['id']}", json={"title": "Empty", "blocks": []})
            self.assertEqual(list(self.photos.iterdir()), [])
