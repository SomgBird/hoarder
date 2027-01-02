"""Shared specifications and observations scoped to an item, component or copy."""
from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKeyConstraint, Index, UniqueConstraint, text
from sqlmodel import Field, Relationship, SQLModel


def uuid_key():
    return CheckConstraint("typeof(id) = 'text' AND length(id) = 32 AND id NOT GLOB '*[^0-9a-f]*'")


class ItemEdition(SQLModel, table=True):
    """Additional release records use the same copy and catalog keys as the original item."""
    __tablename__ = "item_edition"
    __table_args__ = (uuid_key(), CheckConstraint("item_id <> parent_id"))

    id: UUID = Field(primary_key=True)
    parent_id: int = Field(foreign_key="item.id", index=True)
    item_id: int = Field(foreign_key="item.id", unique=True)


def source_key(owner="item_id"):
    return ForeignKeyConstraint([owner, "source_id"], ["catalog_source.item_id", "catalog_source.id"])


def component_key():
    return ForeignKeyConstraint(["item_id", "component_id"], ["component.item_id", "component.id"])


def copy_key():
    return ForeignKeyConstraint(["item_id", "copy_id"], ["owned_copy.item_id", "owned_copy.id"], ondelete="CASCADE")


class CatalogSource(SQLModel, table=True):
    __tablename__ = "catalog_source"
    __table_args__ = (
        uuid_key(),
        UniqueConstraint("item_id", "id"),
        CheckConstraint("method IN ('manual','packaging','publication','catalog','photo','inspection','system','report','test')"),
    )
    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item.id", ondelete="CASCADE")
    method: str
    locator: str | None = None
    observed_at: datetime | None = None
    tool: str | None = None
    tool_version: str | None = None
    note: str | None = None


class Edition(SQLModel, table=True):
    __tablename__ = "edition"
    __table_args__ = (source_key(), CheckConstraint("release_precision IN ('year','month','day','label')"))
    item_id: int = Field(primary_key=True, foreign_key="item.id", ondelete="CASCADE")
    edition_label: str | None = None
    series: str | None = None
    volume_label: str | None = None
    printing: str | None = None
    variant: str | None = None
    packaging: str | None = None
    release_label: str | None = None
    release_precision: str | None = None
    source_id: UUID | None = None


class Component(SQLModel, table=True):
    __tablename__ = "component"
    __table_args__ = (
        uuid_key(),
        source_key(), UniqueConstraint("item_id", "id"), UniqueConstraint("item_id", "position"),
        CheckConstraint("typeof(position) = 'integer' AND position >= 0"),
        CheckConstraint("quantity IS NULL OR (typeof(quantity) = 'integer' AND quantity > 0)"),
        CheckConstraint("trim(label) <> '' AND trim(kind) <> '' AND optional IN (0,1)"),
    )
    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item.id", ondelete="CASCADE")
    position: int
    kind: str
    label: str
    medium: str | None = None
    role: str | None = None
    quantity: int | None = None
    optional: bool
    source_id: UUID | None = None


class CopyComponent(SQLModel, table=True):
    __tablename__ = "copy_component"
    __table_args__ = (
        uuid_key(),
        source_key(), copy_key(), component_key(),
        UniqueConstraint("item_id", "copy_id", "id"), UniqueConstraint("item_id", "copy_id", "component_id"),
        Index("ix_inventory_component", "item_id", "component_id"),
        CheckConstraint("state IN ('unknown','present','missing','partial','substituted','extra')"),
        CheckConstraint("quantity_seen IS NULL OR (typeof(quantity_seen) = 'integer' AND quantity_seen >= 0)"),
        CheckConstraint("""
            (state = 'extra' AND component_id IS NULL AND extra_label IS NOT NULL AND trim(extra_label) <> '')
            OR (state <> 'extra' AND component_id IS NOT NULL AND extra_label IS NULL)
        """),
        CheckConstraint("""
            (state = 'missing' AND quantity_seen IS 0)
            OR (state = 'unknown' AND quantity_seen IS NULL)
            OR (state = 'partial' AND quantity_seen IS NOT NULL AND quantity_seen > 0)
            OR (state IN ('present','substituted','extra') AND (quantity_seen IS NULL OR quantity_seen > 0))
        """),
    )
    id: UUID = Field(primary_key=True)
    item_id: int
    copy_id: int
    component_id: UUID | None = None
    extra_label: str | None = None
    quantity_seen: int | None = None
    state: str
    notes: str | None = None
    source_id: UUID | None = None


class InventoryPhoto(SQLModel, table=True):
    __tablename__ = "inventory_photo"
    __table_args__ = (
        ForeignKeyConstraint(["item_id", "copy_id", "inventory_id"],
                             ["copy_component.item_id", "copy_component.copy_id", "copy_component.id"],
                             ondelete="CASCADE"),
        ForeignKeyConstraint(["copy_id", "photo_id"], ["copy_photo.owned_copy_id", "copy_photo.id"], ondelete="CASCADE"),
        Index("ix_inventory_photo_inventory", "item_id", "copy_id", "inventory_id"),
    )
    photo_id: int = Field(primary_key=True, sa_column_kwargs={"autoincrement": False})
    item_id: int
    copy_id: int
    inventory_id: UUID


class Hardware(SQLModel, table=True):
    __tablename__ = "hardware"
    __table_args__ = (source_key("id"), CheckConstraint("trim(kind) <> ''"))
    id: int = Field(primary_key=True, foreign_key="item.id", ondelete="CASCADE")
    item: "Item" = Relationship()
    kind: str
    family: str | None = None
    model: str | None = None
    revision: str | None = None
    color: str | None = None
    source_id: UUID | None = None


class PlatformSupport(SQLModel, table=True):
    __tablename__ = "platform_support"
    __table_args__ = (
        uuid_key(),
        source_key(), UniqueConstraint("item_id", "platform_id", "role"),
        Index("ix_support_platform", "platform_id", "role", "item_id"),
        CheckConstraint("trim(role) <> ''"),
        CheckConstraint("support IN ('native','backward','adapter','limited','incompatible','unknown')"),
    )
    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item.id", ondelete="CASCADE")
    platform_id: int = Field(foreign_key="game_platform.id")
    role: str
    support: str
    restrictions: str | None = None
    source_id: UUID


class ItemRelation(SQLModel, table=True):
    __tablename__ = "item_relation"
    __table_args__ = (
        uuid_key(),
        source_key(), component_key(), CheckConstraint("item_id <> target_item_id AND trim(kind) <> ''"),
        Index("uq_relation_item", "item_id", "target_item_id", "kind",
              unique=True, sqlite_where=text("component_id IS NULL")),
        Index("uq_relation_component", "item_id", "target_item_id", "kind", "component_id",
              unique=True, sqlite_where=text("component_id IS NOT NULL")),
        Index("ix_relation_component", "item_id", "component_id"),
    )
    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item.id", ondelete="CASCADE")
    target_item_id: int = Field(foreign_key="item.id", ondelete="CASCADE", index=True)
    kind: str
    component_id: UUID | None = None
    notes: str | None = None
    source_id: UUID | None = None


def owner_constraints(table):
    return (
        source_key(), copy_key(), component_key(),
        ForeignKeyConstraint(["item_id", "copy_id", "inventory_id"],
                             ["copy_component.item_id", "copy_component.copy_id", "copy_component.id"],
                             ondelete="CASCADE"),
        CheckConstraint("(copy_id IS NULL OR component_id IS NULL) AND (inventory_id IS NULL OR copy_id IS NOT NULL)"),
        Index(f"ix_{table}_component", "item_id", "component_id"),
        Index(f"ix_{table}_inventory", "item_id", "copy_id", "inventory_id"),
        Index(f"ix_{table}_source", "item_id", "source_id"),
    )


class CatalogFact(SQLModel):
    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="item.id", ondelete="CASCADE")
    component_id: UUID | None = None
    copy_id: int | None = None
    inventory_id: UUID | None = None
    source_id: UUID


class CatalogIdentifier(CatalogFact, table=True):
    __tablename__ = "catalog_identifier"
    __table_args__ = (
        uuid_key(),
        *owner_constraints("catalog_identifier"),
        CheckConstraint("trim(scheme) <> '' AND trim(value) <> ''"),
        Index("ix_identifier_value", "scheme", "value"),
    )
    scheme: str
    value: str
    location: str | None = None


class DetailRecord(CatalogFact, table=True):
    __tablename__ = "detail_record"
    __table_args__ = (
        uuid_key(),
        *owner_constraints("detail_record"),
        CheckConstraint("schema_rev = 1 AND trim(kind) <> '' AND length(CAST(data_json AS BLOB)) BETWEEN 2 AND 65536"),
        CheckConstraint("status IN ('reported','accepted','disputed','superseded')"),
        Index("ix_detail_item", "item_id", "kind", "status"),
        Index("ix_detail_copy", "copy_id", "kind"),
    )
    kind: str
    schema_rev: int
    data_json: str
    status: str
    recorded_at: datetime
