from sqlalchemy import func, text
from sqlalchemy.dialects.sqlite import insert
from sqlmodel import Session, select

from app.db.models import Article, ArticleBlock, GalleryEntry, Item
from app.db.schemas.articles import (
    ArticleCreate, ArticleRead, ArticleSummary, ArticleUpdate, GalleryEntryRead, GalleryEntryWrite, GalleryRead, ItemLinkRead, TextBlockRead,
)
from app.errors import ConflictError, InvalidReferenceError, NotFoundError
from app.media import remove_unused_image, require_collection_image

from .reads import display_title_column


def list_articles(session: Session) -> list[ArticleSummary]:
    rows = session.exec(select(Article.id, Article.title).order_by(func.hoarder_name_key(Article.title), Article.id))
    return [ArticleSummary(id=id_, title=title) for id_, title in rows]


def _load(session: Session, article_id: int) -> Article:
    article = session.get(Article, article_id)
    if article is None:
        raise NotFoundError("article", article_id)
    return article


def get_article(session: Session, article_id: int) -> ArticleRead:
    article = _load(session, article_id)
    blocks = []
    for block in article.blocks:
        if block.kind == "item-link":
            title = session.exec(select(display_title_column()).select_from(Item).where(Item.id == block.item_id)).first()
            blocks.append(ItemLinkRead(id=block.id, kind="item-link", item_id=block.item_id, item_title=title))
        elif block.kind == "gallery":
            blocks.append(GalleryRead(id=block.id, kind="gallery", entries=[
                GalleryEntryRead(file_path=entry.file_path, caption=entry.caption) for entry in block.entries
            ]))
        else:
            blocks.append(TextBlockRead.model_validate(block))
    return ArticleRead(id=article.id, title=article.title, blocks=blocks)


def _require_item(session: Session, item_id: int) -> None:
    if session.get(Item, item_id) is None:
        raise InvalidReferenceError("item", item_id, f"Item #{item_id} is no longer available. Choose another item.")


def _gallery_entries(entries: list[GalleryEntryWrite]) -> list[GalleryEntry]:
    for entry in entries:
        require_collection_image(entry.file_path)
    return [GalleryEntry(position=position, **entry.model_dump()) for position, entry in enumerate(entries)]


def create_article(session: Session, payload: ArticleCreate) -> ArticleRead:
    with session.begin():
        statement = insert(Article).values(title=payload.title, request_id=payload.request_id)
        article_id = session.execute(statement.on_conflict_do_nothing(
            index_elements=[Article.request_id]
        ).returning(Article.id)).scalar_one_or_none()
        if article_id is None:
            saved_id = session.exec(select(Article.id).where(Article.request_id == payload.request_id)).one()
            saved = get_article(session, saved_id)
            previous = [block.model_dump(include={"kind", "text", "item_id", "entries"}, exclude_none=True)
                        for block in saved.blocks]
            if saved.title != payload.title or previous != [block.model_dump() for block in payload.blocks]:
                raise ConflictError(f"This draft was already saved at collection://article/{saved.id}.")
            return saved
        for block in payload.blocks:
            if block.kind == "item-link":
                _require_item(session, block.item_id)
            position = {"text": 0, "item-link": 1, "gallery": 2}[block.kind]
            record = ArticleBlock(article_id=article_id, position=position, **block.model_dump(exclude={"entries"}))
            if block.kind == "gallery":
                record.entries = _gallery_entries(block.entries)
            session.add(record)
    return get_article(session, article_id)


def update_article(session: Session, article_id: int, payload: ArticleUpdate) -> ArticleRead:
    removed = set()
    with session.begin():
        # Serialize block additions and media validation against other SQLite writes.
        session.execute(text("BEGIN IMMEDIATE"))
        article = _load(session, article_id)
        if payload.title is not None:
            article.title = payload.title
        if payload.text is not None:
            article.blocks[0].text = payload.text
        if "item_id" in payload.model_fields_set:
            link = next((block for block in article.blocks if block.kind == "item-link"), None)
            if payload.item_id is None:
                if link is not None:
                    article.blocks.remove(link)
            else:
                _require_item(session, payload.item_id)
                if link is None:
                    article.blocks.append(ArticleBlock(position=1, kind="item-link", item_id=payload.item_id))
                else:
                    link.item_id = payload.item_id
        if "gallery" in payload.model_fields_set:
            gallery = next((block for block in article.blocks if block.kind == "gallery"), None)
            entries = _gallery_entries(payload.gallery)
            if gallery is not None:
                removed = {entry.file_path for entry in gallery.entries}
                gallery.entries.clear()
                # Delete old positions before inserting their replacements.
                session.flush()
                if entries:
                    gallery.entries = entries
                else:
                    article.blocks.remove(gallery)
            elif entries:
                article.blocks.append(ArticleBlock(position=2, kind="gallery", entries=entries))
    for path in removed:
        remove_unused_image(session, path)
    return get_article(session, article_id)
