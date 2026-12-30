"""Dated function checks on a copy or one of its inventory lines."""
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import model_validator

from .base import _Read, _Strict
from .catalog import CalendarDate, TestEventFacts, TestResult, Text


class DatedTestFacts(TestEventFacts):
    event_date: CalendarDate
    function: Text
    result: TestResult

    @model_validator(mode="after")
    def validate_storage_size(self):
        if len(self.model_dump_json(exclude_none=True).encode("utf-8")) > 65536:
            raise ValueError("Test event details are too long.")
        return self


class TestEventWrite(_Strict):
    id: UUID
    inventory_id: UUID | None = None
    kind: Literal["test"] = "test"
    schema_rev: Literal[1] = 1
    data: DatedTestFacts


class TestEventRead(_Read):
    id: UUID
    inventory_id: UUID | None
    kind: Literal["test"] = "test"
    schema_rev: Literal[1] = 1
    data: TestEventFacts
    source_id: UUID
    recorded_at: datetime
