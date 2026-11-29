from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field, model_validator

from .base import _Read, _Strict
from .custom_pages import (
    CustomTextBlock, CustomGalleryBlock, PageLinkBlock,
    CustomTextBlockRead, CustomGalleryBlockRead, PageLinkBlockRead,
)

SectionName = Literal["info", "description", "copies", "cover", "languages", "barcodes"]
ColumnName = Literal["main", "sidebar"]
ThemeName = Literal["classic", "paper", "midnight"]
SECTIONS = {"info", "description", "copies", "cover", "languages", "barcodes"}


class SectionBlock(_Strict):
    id: UUID
    kind: Literal["section"]
    section: SectionName
    column: ColumnName = "main"


class LayoutTextBlock(CustomTextBlock):
    column: ColumnName = "main"


class LayoutGalleryBlock(CustomGalleryBlock):
    column: ColumnName = "main"


class LayoutLinkBlock(PageLinkBlock):
    column: ColumnName = "main"


class ItemLayoutWrite(_Strict):
    theme: ThemeName = "classic"
    blocks: list[Annotated[SectionBlock | LayoutTextBlock | LayoutGalleryBlock | LayoutLinkBlock, Field(discriminator="kind")]]

    @model_validator(mode="after")
    def complete_sections(self):
        if len({block.id for block in self.blocks}) != len(self.blocks):
            raise ValueError("Each block must have its own ID.")
        sections = [block.section for block in self.blocks if block.kind == "section"]
        if len(sections) != len(SECTIONS) or set(sections) != SECTIONS:
            raise ValueError("Keep each built-in section exactly once.")
        return self


class SectionBlockRead(_Read):
    id: UUID
    kind: Literal["section"]
    section: SectionName
    column: ColumnName


class LayoutTextBlockRead(CustomTextBlockRead):
    column: ColumnName


class LayoutGalleryBlockRead(CustomGalleryBlockRead):
    column: ColumnName


class LayoutLinkBlockRead(PageLinkBlockRead):
    column: ColumnName


class ItemLayoutRead(_Read):
    theme: ThemeName
    blocks: list[Annotated[SectionBlockRead | LayoutTextBlockRead | LayoutGalleryBlockRead | LayoutLinkBlockRead, Field(discriminator="kind")]]
