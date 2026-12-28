"""Observations about a single owned copy."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Strict, model_validator

from .base import _Read, _Strict
from .catalog import Count, Text


class InventoryWrite(_Strict):
    id: UUID
    component_id: UUID | None = None
    extra_label: Text | None = None
    state: Literal["unknown", "present", "missing", "partial", "substituted", "extra"]
    quantity_seen: Annotated[Count, Strict()] | None = None
    notes: str | None = None
    source_id: UUID | None = None

    @model_validator(mode="after")
    def validate_observation(self):
        if self.state == "extra":
            if self.component_id is not None or self.extra_label is None:
                raise ValueError("Give an extra its own label without an expected component.")
        elif self.component_id is None or self.extra_label is not None:
            raise ValueError("Select an expected component without an extra label.")

        if self.state == "unknown":
            if self.quantity_seen is not None:
                raise ValueError("Leave the count blank for an unchecked part.")
        elif self.state == "missing":
            if self.quantity_seen != 0:
                raise ValueError("A missing part needs a count of zero.")
        elif self.quantity_seen == 0 or (self.state == "partial" and self.quantity_seen is None):
            raise ValueError("Use a positive count for observed parts.")
        return self


class InventoryRead(InventoryWrite, _Read):
    pass
