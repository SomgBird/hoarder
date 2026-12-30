"""Dated work recorded on a copy or one of its inventory lines."""
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, StringConstraints, model_validator

from .base import _Read, _Strict
from .catalog import ServiceEventFacts, Text


def validate_event_date(value: str) -> str:
    return date.fromisoformat(value).isoformat()


CalendarDate = Annotated[str, StringConstraints(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"),
                         AfterValidator(validate_event_date)]


class DatedServiceFacts(ServiceEventFacts):
    event_date: CalendarDate
    work: Text

    @model_validator(mode="after")
    def validate_storage_size(self):
        if len(self.model_dump_json(exclude_none=True).encode("utf-8")) > 65536:
            raise ValueError("Service event details are too long.")
        return self


class ServiceEventWrite(_Strict):
    id: UUID
    inventory_id: UUID | None = None
    kind: Literal["service"] = "service"
    schema_rev: Literal[1] = 1
    data: DatedServiceFacts


class ServiceEventRead(_Read):
    id: UUID
    inventory_id: UUID | None
    kind: Literal["service"] = "service"
    schema_rev: Literal[1] = 1
    data: ServiceEventFacts
    source_id: UUID
    recorded_at: datetime
