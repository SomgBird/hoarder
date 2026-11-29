from sqlalchemy import func, text
from sqlalchemy.dialects.sqlite import insert
from sqlmodel import Session, select

from app.db.models import Article, Franchise, Item
from app.db.models.custom_pages import CustomPage, CustomPageBlock, CustomPageGalleryEntry
from app.db.schemas.custom_pages import (
    CustomGalleryBlockRead, CustomPageCreate, CustomPageRead, CustomPageSummary,
    CustomPageWrite, CustomTextBlockRead, PageLinkBlockRead,
)
from app.errors import ConflictError, InvalidReferenceError, NotFoundError
from app.media import is_collection_image, remove_unused_images

from .reads import display_title_column


def list_pages(session: Session) -> list[CustomPageSummary]:
    rows = session.exec(select(CustomPage.id, CustomPage.title).order_by(
        func.hoarder_name_key(CustomPage.title), CustomPage.id,
    ))
    return [CustomPageSummary(id=id_, title=title) for id_, title in rows]


def _load(session: Session, page_id: int) -> CustomPage:
    page = session.get(CustomPage, page_id)
    if page is None:
        raise NotFoundError("custom_page", page_id)
    return page


def _target_title(session: Session, kind: str, id_: int) -> str | None:
    if kind == "item":
        query = select(display_title_column()).select_from(Item).where(Item.id == id_)
    elif kind == "article":
        query = select(Article.title).where(Article.id == id_)
    else:
        # A franchise has an address before its introduction is authored.
        query = select(Franchise.name).where(Franchise.id == id_)
    return session.exec(query).first()


def get_page(session: Session, page_id: int) -> CustomPageRead:
    page = _load(session, page_id)
    blocks = []
    for block in page.blocks:
        if block.kind == "text":
            blocks.append(CustomTextBlockRead.model_validate(block))
        elif block.kind == "gallery":
            blocks.append(CustomGalleryBlockRead.model_validate(block))
        else:
            blocks.append(PageLinkBlockRead(
                id=block.id, kind="link", target_kind=block.target_kind, target_id=block.target_id,
                target_title=_target_title(session, block.target_kind, block.target_id),
            ))
    return CustomPageRead(id=page.id, title=page.title, blocks=blocks)


def _set_blocks(session: Session, page: CustomPage, payload: CustomPageWrite) -> set[str]:
    saved = {block.id: block for block in page.blocks}
    previous_paths = {entry.path for block in page.blocks for entry in block.entries}
    paths = set()
    for draft in payload.blocks:
        block = saved.get(draft.id)
        if block is None and session.get(CustomPageBlock, draft.id) is not None:
            raise InvalidReferenceError("block", str(draft.id), "This block belongs to another page.")
        if block is not None and block.kind != draft.kind:
            raise InvalidReferenceError("block", str(draft.id), "Use a new ID when changing a block's kind.")
        if draft.kind == "link":
            unchanged = block is not None and (block.target_kind, block.target_id) == (draft.target_kind, draft.target_id)
            if not unchanged and _target_title(session, draft.target_kind, draft.target_id) is None:
                raise InvalidReferenceError(draft.target_kind, draft.target_id, "The linked record is no longer available. Choose another record.")
        elif draft.kind == "gallery":
            paths.update(entry.path for entry in draft.entries)
    for path in paths - previous_paths:
        if not is_collection_image(path):
            raise InvalidReferenceError("media", path, f"Image {path} is no longer available. Choose another image.")

    # Move saved positions out of the way before swapping two existing blocks.
    for index, block in enumerate(page.blocks):
        block.position = -index - 1
        block.entries.clear()
    session.flush()
    page.title = payload.title
    ordered = []
    for position, draft in enumerate(payload.blocks):
        block = saved.get(draft.id)
        if block is None:
            block = CustomPageBlock(id=draft.id, position=position, kind=draft.kind)
        block.position = position
        if draft.kind == "text":
            block.text = draft.text
        elif draft.kind == "link":
            block.target_kind, block.target_id = draft.target_kind, draft.target_id
        else:
            block.entries = [CustomPageGalleryEntry(position=index, **entry.model_dump())
                             for index, entry in enumerate(draft.entries)]
        ordered.append(block)
    page.blocks = ordered
    return previous_paths - paths


def create_page(session: Session, payload: CustomPageCreate) -> CustomPageRead:
    with session.begin():
        session.execute(text("BEGIN IMMEDIATE"))
        statement = insert(CustomPage).values(title=payload.title, request_id=payload.request_id)
        page = session.execute(statement.on_conflict_do_nothing(
            index_elements=[CustomPage.request_id],
        ).returning(CustomPage)).scalar_one_or_none()
        if page is None:
            saved_id = session.exec(select(CustomPage.id).where(CustomPage.request_id == payload.request_id)).one()
            saved = get_page(session, saved_id)
            previous = [block.model_dump(exclude={"target_title"}) for block in saved.blocks]
            if saved.title != payload.title or previous != [block.model_dump() for block in payload.blocks]:
                raise ConflictError(f"This draft was already saved at collection://custom/{saved.id}.")
            return saved
        _set_blocks(session, page, payload)
        page_id = page.id
    return get_page(session, page_id)


def update_page(session: Session, page_id: int, payload: CustomPageWrite) -> CustomPageRead:
    with session.begin():
        session.execute(text("BEGIN IMMEDIATE"))
        page = _load(session, page_id)
        removed = _set_blocks(session, page, payload)
    remove_unused_images(session, removed)
    return get_page(session, page_id)
