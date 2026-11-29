from typing import Annotated, Literal
from uuid import UUID, uuid4

from pydantic import Field, PositiveInt, field_validator

from .articles import GalleryEntryRead, GalleryEntryWrite
from .base import NonBlank, _Read, _Strict


class CustomTextBlock(_Strict):
    id: UUID
    kind: Literal["text"]
    text: str


class CustomGalleryBlock(_Strict):
    id: UUID
    kind: Literal["gallery"]
    entries: list[GalleryEntryWrite] = Field(min_length=1)


class PageLinkBlock(_Strict):
    id: UUID
    kind: Literal["link"]
    target_kind: Literal["item", "article", "franchise"]
    target_id: PositiveInt


CustomBlockWrite = Annotated[CustomTextBlock | CustomGalleryBlock | PageLinkBlock, Field(discriminator="kind")]


class CustomPageWrite(_Strict):
    title: NonBlank
    blocks: list[CustomBlockWrite]

    @field_validator("blocks")
    @classmethod
    def unique_blocks(cls, blocks):
        if len({block.id for block in blocks}) != len(blocks):
            raise ValueError("Each block must have its own ID.")
        return blocks


class CustomPageCreate(CustomPageWrite):
    request_id: UUID = Field(default_factory=uuid4)


class CustomTextBlockRead(_Read):
    id: UUID
    kind: Literal["text"]
    text: str


class CustomGalleryBlockRead(_Read):
    id: UUID
    kind: Literal["gallery"]
    entries: list[GalleryEntryRead]


class PageLinkBlockRead(_Read):
    id: UUID
    kind: Literal["link"]
    target_kind: Literal["item", "article", "franchise"]
    target_id: int
    target_title: str | None


class CustomPageSummary(_Read):
    id: int
    title: str


class CustomPageRead(CustomPageSummary):
    blocks: list[Annotated[CustomTextBlockRead | CustomGalleryBlockRead | PageLinkBlockRead, Field(discriminator="kind")]]
