"""Shared validation and ordered block writes for custom pages and item layouts."""
from sqlmodel import Session, select

from app.db.models import Article, Franchise, Item
from app.errors import InvalidReferenceError
from app.media import is_collection_image
from .reads import display_title_column


def target_title(session: Session, kind: str, id_: int) -> str | None:
    if kind == "item":
        query = select(display_title_column()).select_from(Item).where(Item.id == id_)
    elif kind == "article":
        query = select(Article.title).where(Article.id == id_)
    else:
        # A franchise has an address before its introduction is authored.
        query = select(Franchise.name).where(Franchise.id == id_)
    return session.exec(query).first()


def replace_blocks(session: Session, page, drafts, block_type, entry_type) -> set[str]:
    saved = {block.id: block for block in page.blocks}
    previous_paths = {entry.path for block in page.blocks for entry in block.entries}
    paths = set()
    for draft in drafts:
        block = saved.get(draft.id)
        if block is None and session.get(block_type, draft.id) is not None:
            raise InvalidReferenceError("block", str(draft.id), "This block belongs to another page.")
        if block is not None and block.kind != draft.kind:
            raise InvalidReferenceError("block", str(draft.id), "Use a new ID when changing a block's kind.")
        if draft.kind == "link":
            unchanged = block is not None and (block.target_kind, block.target_id) == (draft.target_kind, draft.target_id)
            if not unchanged and target_title(session, draft.target_kind, draft.target_id) is None:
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
    ordered = []
    for position, draft in enumerate(drafts):
        block = saved.get(draft.id)
        if block is None:
            block = block_type(id=draft.id, position=position, kind=draft.kind)
        block.position = position
        if hasattr(draft, "column"):
            block.column = draft.column
        if draft.kind == "section":
            block.section = draft.section
        elif draft.kind == "text":
            block.text = draft.text
        elif draft.kind == "link":
            block.target_kind, block.target_id = draft.target_kind, draft.target_id
        else:
            block.entries = [entry_type(position=index, **entry.model_dump())
                             for index, entry in enumerate(draft.entries)]
        ordered.append(block)
    page.blocks = ordered
    return previous_paths - paths
