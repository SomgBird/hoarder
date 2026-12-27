"""Tracker instants are stored as UTC without an offset in SQLite."""
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import DateTime, Index, TypeDecorator, UniqueConstraint
from sqlmodel import Field, SQLModel


class TrackerInstant(TypeDecorator):
    """Keep SQLite DATETIME values in UTC across SQLModel versions."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.utcoffset() is None:
            raise ValueError("Tracker timestamps require a timezone.")
        return value.astimezone(timezone.utc).replace(tzinfo=None)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.utcoffset() is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class WantedEntry(SQLModel, table=True):
    __tablename__ = "wanted_entry"

    item_id: int = Field(primary_key=True, foreign_key="item.id", ondelete="CASCADE")
    added_at: datetime = Field(sa_type=TrackerInstant)


class SavedSearch(SQLModel, table=True):
    __tablename__ = "saved_search"
    __table_args__ = (
        UniqueConstraint("item_id", "position"),
        Index("ix_search_checked_item", "last_checked_at", "item_id"),
    )

    id: UUID = Field(primary_key=True)
    item_id: int = Field(foreign_key="wanted_entry.item_id", ondelete="CASCADE")
    name: str
    url: str
    position: int
    last_checked_at: datetime | None = Field(default=None, sa_type=TrackerInstant)
