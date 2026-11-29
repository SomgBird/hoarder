from uuid import UUID

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


class ItemLayout(SQLModel, table=True):
    __tablename__ = "item_layout"

    item_id: int = Field(primary_key=True, foreign_key="item.id", ondelete="CASCADE")
    theme: str = "classic"
    blocks: list["ItemLayoutBlock"] = Relationship(sa_relationship_kwargs={
        "order_by": "ItemLayoutBlock.position", "cascade": "all, delete-orphan",
    })


class ItemLayoutBlock(SQLModel, table=True):
    __tablename__ = "item_layout_block"
    __table_args__ = (UniqueConstraint("item_id", "position"),)

    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item_layout.item_id", ondelete="CASCADE")
    position: int
    kind: str
    column: str = "main"
    section: str | None = None
    text: str = ""
    target_kind: str | None = None
    target_id: int | None = None
    entries: list["ItemLayoutGalleryEntry"] = Relationship(sa_relationship_kwargs={
        "order_by": "ItemLayoutGalleryEntry.position", "cascade": "all, delete-orphan",
    })


class ItemLayoutGalleryEntry(SQLModel, table=True):
    __tablename__ = "item_layout_gallery_entry"
    __table_args__ = (UniqueConstraint("block_id", "position"),)

    id: int | None = Field(default=None, primary_key=True)
    block_id: UUID = Field(foreign_key="item_layout_block.id", ondelete="CASCADE")
    position: int
    path: str = Field(index=True)
    caption: str = ""
