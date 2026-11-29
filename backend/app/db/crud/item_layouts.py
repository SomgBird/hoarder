from sqlmodel import Session

from app.db.models.item_layouts import ItemLayout, ItemLayoutBlock, ItemLayoutGalleryEntry
from app.db.schemas.item_layouts import ItemLayoutRead, ItemLayoutWrite
from .authored_blocks import replace_blocks, target_title


def layout_image_paths(session: Session, item_id: int) -> set[str]:
    layout = session.get(ItemLayout, item_id)
    return {entry.path for block in layout.blocks for entry in block.entries} if layout else set()


def read_layout(session: Session, item_id: int) -> ItemLayoutRead | None:
    layout = session.get(ItemLayout, item_id)
    if layout is None:
        return None
    blocks = []
    for block in layout.blocks:
        values = {"id": block.id, "kind": block.kind, "column": block.column}
        if block.kind == "section":
            values["section"] = block.section
        elif block.kind == "text":
            values["text"] = block.text
        elif block.kind == "gallery":
            values["entries"] = [{"path": entry.path, "caption": entry.caption} for entry in block.entries]
        else:
            values.update(target_kind=block.target_kind, target_id=block.target_id,
                          target_title=target_title(session, block.target_kind, block.target_id))
        blocks.append(values)
    return ItemLayoutRead(theme=layout.theme, blocks=blocks)


def set_layout(session: Session, item_id: int, payload: ItemLayoutWrite | None) -> set[str]:
    layout = session.get(ItemLayout, item_id)
    if payload is None:
        paths = layout_image_paths(session, item_id)
        if layout is not None:
            session.delete(layout)
        return paths
    if layout is None:
        layout = ItemLayout(item_id=item_id)
        session.add(layout)
    removed = replace_blocks(session, layout, payload.blocks, ItemLayoutBlock, ItemLayoutGalleryEntry)
    layout.theme = payload.theme
    return removed
