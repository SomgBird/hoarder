from sqlalchemy import func, text
from sqlalchemy.dialects.sqlite import insert
from sqlmodel import Session, select

from app.db.models.custom_pages import CustomPage, CustomPageBlock, CustomPageGalleryEntry
from app.db.schemas.custom_pages import (
    CustomGalleryBlockRead, CustomPageCreate, CustomPageRead, CustomPageSummary,
    CustomPageWrite, CustomTextBlockRead, PageLinkBlockRead,
)
from app.errors import ConflictError, NotFoundError
from app.media import remove_unused_images

from .authored_blocks import target_title, replace_blocks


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
                target_title=target_title(session, block.target_kind, block.target_id),
            ))
    return CustomPageRead(id=page.id, title=page.title, blocks=blocks)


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
        replace_blocks(session, page, payload.blocks, CustomPageBlock, CustomPageGalleryEntry)
        page_id = page.id
    return get_page(session, page_id)


def update_page(session: Session, page_id: int, payload: CustomPageWrite) -> CustomPageRead:
    with session.begin():
        session.execute(text("BEGIN IMMEDIATE"))
        page = _load(session, page_id)
        page.title = payload.title
        removed = replace_blocks(session, page, payload.blocks, CustomPageBlock, CustomPageGalleryEntry)
    remove_unused_images(session, removed)
    return get_page(session, page_id)
