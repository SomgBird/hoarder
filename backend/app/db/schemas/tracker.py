from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit
from uuid import UUID

from pydantic import AwareDatetime, HttpUrl, field_validator

from .base import NonBlank, _Read, _Strict
from .pagination import ItemListEntryRead


class Destination(_Strict):
    url: NonBlank

    @field_validator("url")
    @classmethod
    def validate_destination(cls, value: str) -> str:
        parts = urlsplit(value)
        if (parts.scheme not in ("http", "https") or not parts.hostname or "@" in parts.netloc
                or "\\" in value or any(char.isspace() or not char.isprintable() for char in value)):
            raise ValueError("Enter an absolute HTTP or HTTPS address without login details.")
        HttpUrl(value)
        return value


class SearchWrite(Destination):
    name: NonBlank
    previous: "SearchRead | None" = None


class SearchCheck(Destination):
    checked_at: AwareDatetime

    @field_validator("checked_at")
    @classmethod
    def plausible_time(cls, value: datetime) -> datetime:
        if value.year < 2000 or value > datetime.now(timezone.utc) + timedelta(minutes=5):
            raise ValueError("Check the clock and try again.")
        return value.astimezone(timezone.utc)


class SearchRead(_Read):
    id: UUID
    name: str
    url: str
    last_checked_at: AwareDatetime | None


class WantedItemRead(ItemListEntryRead):
    edition_label: str | None = None
    format_name: str | None = None
    platform_name: str | None = None


class WantedRead(_Read):
    item: WantedItemRead
    added_at: AwareDatetime
    searches: list[SearchRead]
