from typing import Literal
from uuid import UUID, uuid4

from pydantic import Field, PositiveInt, field_validator
from pydantic.json_schema import SkipJsonSchema

from .base import NonBlank, _Read, _Strict


class TextBlockCreate(_Strict):
    kind: Literal["text"]
    text: str


class ItemLinkCreate(_Strict):
    kind: Literal["item-link"]
    item_id: PositiveInt


class GalleryEntryWrite(_Strict):
    file_path: str
    caption: str = ""


class GalleryCreate(_Strict):
    kind: Literal["gallery"]
    entries: list[GalleryEntryWrite] = Field(min_length=1)


class ArticleCreate(_Strict):
    request_id: UUID = Field(default_factory=uuid4)
    title: NonBlank
    blocks: list[TextBlockCreate | ItemLinkCreate | GalleryCreate] = Field(min_length=1, max_length=3)

    @field_validator("blocks")
    @classmethod
    def validate_order(cls, blocks):
        kinds = [block.kind for block in blocks]
        if kinds not in (["text"], ["text", "item-link"], ["text", "gallery"], ["text", "item-link", "gallery"]):
            raise ValueError("Use one text block, an optional item link and an optional gallery, in that order.")
        return blocks


class ArticleUpdate(_Strict):
    title: NonBlank | SkipJsonSchema[None] = None
    text: str | SkipJsonSchema[None] = None
    item_id: PositiveInt | None = Field(default=None, description="Omit to keep the link, null to remove it.")
    gallery: list[GalleryEntryWrite] | SkipJsonSchema[None] = Field(
        default=None, description="Omit to keep the gallery; an empty list removes it."
    )

    @field_validator("title", "text", "gallery")
    @classmethod
    def reject_null(cls, value):
        if value is None:
            raise ValueError("Omit this field to keep its saved value.")
        return value


class TextBlockRead(_Read):
    id: int
    kind: Literal["text"]
    text: str


class ItemLinkRead(_Read):
    id: int
    kind: Literal["item-link"]
    item_id: int
    item_title: str | None


class ArticleSummary(_Read):
    id: int
    title: str


class GalleryRead(_Read):
    id: int
    kind: Literal["gallery"]
    entries: list["GalleryEntryRead"]


class GalleryEntryRead(_Read):
    file_path: str
    caption: str


class ArticleRead(ArticleSummary):
    blocks: list[TextBlockRead | ItemLinkRead | GalleryRead]
