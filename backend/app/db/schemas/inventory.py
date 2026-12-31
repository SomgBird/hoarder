"""Observations about a single owned copy."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, Strict, model_validator

from .base import _Read, _Strict
from .catalog import Byte, Count, ObservedDisc, PrintedMarking, Text, validate_detail


class GbaHeader(_Strict):
    game_code: Text | None = None
    revision: Annotated[Byte, Strict()] | None = None

    @model_validator(mode="after")
    def validate_header(self):
        if self.game_code is None and self.revision is None:
            raise ValueError("Enter a game code or revision.")
        validate_detail("game_header", {"family": "GBA", **self.model_dump(exclude_none=True)},
                        item_type="game", on_copy=True, inventory=True)
        return self


class SaveMemoryReportWrite(_Strict):
    technology: PrintedMarking
    source: PrintedMarking | None = None


class SaveMemoryReportRead(_Read):
    technology: str
    source: str | None = None


class InventoryLine(_Strict):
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


class InventoryWrite(InventoryLine):
    observed_disc: ObservedDisc | None = None
    gba_header: GbaHeader | None = None
    case_stamp: PrintedMarking | None = None
    label_product_code: PrintedMarking | None = None
    pcb_revision: PrintedMarking | None = None
    panel_position: PrintedMarking | None = None
    rom_marking: PrintedMarking | None = None
    flash_marking: PrintedMarking | None = None
    rtc_marking: PrintedMarking | None = None
    battery_marking: PrintedMarking | None = None
    save_memory_report: SaveMemoryReportWrite | None = None


class InventoryRead(InventoryLine, _Read):
    observed_disc: ObservedDisc | None = None
    rom_markings: list[str] = Field(default_factory=list)
    flash_markings: list[str] = Field(default_factory=list)
    rtc_markings: list[str] = Field(default_factory=list)
    battery_markings: list[str] = Field(default_factory=list)
    panel_positions: list[str] = Field(default_factory=list)
    pcb_revisions: list[str] = Field(default_factory=list)
    case_stamps: list[str] = Field(default_factory=list)
    label_product_codes: list[str] = Field(default_factory=list)
    gba_headers: list[GbaHeader] = Field(default_factory=list)
    save_memory_reports: list[SaveMemoryReportRead] = Field(default_factory=list)
