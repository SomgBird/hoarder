"""Shared edition fields and ordered expected contents."""
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, Strict, StrictBool

from .base import _Read, _Strict
from .catalog import ExpectedCartridge, ExpectedDisc, Positive, PrintedMarking, Text


class EditionWrite(_Strict):
    edition_label: Text | None = None
    series: Text | None = None
    volume_label: Text | None = None
    printing: Text | None = None
    variant: Text | None = None
    packaging: Text | None = None
    release_label: Text | None = None
    release_precision: Literal["year", "month", "day", "label"] | None = None
    source_id: UUID | None = None


class EditionRead(EditionWrite, _Read):
    pass


class ComponentFields(_Strict):
    id: UUID
    kind: Text
    label: Text
    medium: Text | None = None
    role: Text | None = None
    quantity: Annotated[Positive, Strict()] | None = None
    optional: StrictBool = False
    source_id: UUID | None = None
    expected_disc: ExpectedDisc | None = None
    expected_cartridge: ExpectedCartridge | None = None


class ComponentWrite(ComponentFields):
    printed_code: PrintedMarking | None = None


class ComponentRead(ComponentFields, _Read):
    printed_codes: list[str] = Field(default_factory=list)
