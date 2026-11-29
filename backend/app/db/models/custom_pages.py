from uuid import UUID

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, Relationship, SQLModel


class CustomPage(SQLModel, table=True):
    __tablename__ = "custom_page"
    __table_args__ = {"sqlite_autoincrement": True}

    id: int | None = Field(default=None, primary_key=True)
    request_id: UUID = Field(unique=True)
    title: str
    blocks: list["CustomPageBlock"] = Relationship(sa_relationship_kwargs={
        "order_by": "CustomPageBlock.position", "cascade": "all, delete-orphan",
    })


class CustomPageBlock(SQLModel, table=True):
    __tablename__ = "custom_page_block"
    __table_args__ = (UniqueConstraint("page_id", "position"),)

    # The editor assigns a UUID before saving, including blocks added during an edit.
    # Retrying a response lost in transit therefore preserves every block's identity.
    id: UUID = Field(primary_key=True)
    page_id: int = Field(foreign_key="custom_page.id", ondelete="CASCADE")
    position: int
    kind: str
    text: str = ""
    target_kind: str | None = None
    target_id: int | None = None
    entries: list["CustomPageGalleryEntry"] = Relationship(sa_relationship_kwargs={
        "order_by": "CustomPageGalleryEntry.position", "cascade": "all, delete-orphan",
    })


class CustomPageGalleryEntry(SQLModel, table=True):
    __tablename__ = "custom_page_gallery_entry"
    __table_args__ = (UniqueConstraint("block_id", "position"),)

    id: int | None = Field(default=None, primary_key=True)
    block_id: UUID = Field(foreign_key="custom_page_block.id", ondelete="CASCADE")
    position: int
    path: str = Field(index=True)
    caption: str = ""
