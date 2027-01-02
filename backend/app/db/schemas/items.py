"""Item creation, partial updates, and full item responses."""
from datetime import date
from uuid import UUID
from typing import Annotated, List, Optional

from pydantic import AliasChoices, Field as PField, computed_field, field_validator
from pydantic.json_schema import SkipJsonSchema

from app.db.base import ItemBase

from .base import _Read, _Strict
from .catalog import DigitalRelease
from .details import ItemDetailsCreate, ItemDetailsRead, ItemDetailsUpdate
from .platforms import PlatformSupportRead, PlatformSupportWrite
from .editions import ComponentRead, ComponentWrite, EditionRead, EditionWrite
from .parts import (
    AuthorCreditCreate,
    AuthorCreditRead,
    BarcodeCreate,
    BarcodeRead,
    CompanyCreditCreate,
    CompanyCreditRead,
    ItemLanguageCreate,
    ItemLanguageRead,
    OwnedCopyRead,
    TitleCreate,
    TitleRead,
)
from .reference import FormatRead, FranchiseRead, GenreRead, ItemTypeRead, LanguageRead, TagRead
from .item_layouts import ItemLayoutRead, ItemLayoutWrite


class ItemEditionWrite(_Strict):
    key: UUID
    edition: EditionWrite | None = None
    release_date: date | None = None
    format_id: int | None = None
    details: ItemDetailsUpdate | SkipJsonSchema[None] = None
    components: list[ComponentWrite] = []
    platform_support: list[PlatformSupportWrite] = []
    digital_release: DigitalRelease | None = None
    languages: list[ItemLanguageCreate] = []
    barcodes: list[BarcodeCreate] = []


class ItemEditionRead(_Read):
    key: UUID
    id: int
    edition: EditionRead | None
    release_date: date | None
    format: FormatRead | None
    details: ItemDetailsRead
    components: list[ComponentRead]
    platform_support: list[PlatformSupportRead]
    digital_release: DigitalRelease | None
    languages: list[ItemLanguageRead]
    barcodes: list[BarcodeRead]
    owned_copies: list[OwnedCopyRead]


class ItemRead(ItemBase, _Read):
    additional_editions: list[ItemEditionRead] = []
    id: int
    edition: EditionRead | None = None
    digital_release: DigitalRelease | None = None
    platform_support: list[PlatformSupportRead] = []
    components: list[ComponentRead] = []
    page_layout: ItemLayoutRead | None = None
    item_type: ItemTypeRead
    format: Optional[FormatRead] = None
    selected_language: Optional[LanguageRead] = None

    # No defaults on purpose: if the ORM attribute is missing or misnamed this should
    # fail loudly instead of quietly returning an empty list.
    titles: List[TitleRead]
    # ORM attribute is `language_links` (carries the ui/text/voice flags); API name is `languages`.
    languages: List[ItemLanguageRead] = PField(
        validation_alias=AliasChoices("language_links", "languages")
    )
    genres: List[GenreRead]
    franchises: List[FranchiseRead]
    tags: List[TagRead]
    barcodes: List[BarcodeRead]
    owned_copies: List[OwnedCopyRead]
    author_credits: List[AuthorCreditRead]
    company_credits: List[CompanyCreditRead]

    details: ItemDetailsRead | None = None

    @computed_field
    @property
    def display_title(self) -> str:
        ordered = sorted(self.titles, key=lambda title: title.id)
        if self.selected_language is not None:
            for title in ordered:
                if title.language and title.language.id == self.selected_language.id and title.title_text.strip():
                    return title.title_text
        return next((title.title_text for title in ordered if title.title_text.strip()), "Untitled")


class ItemCreate(ItemBase, _Strict):
    additional_editions: list[ItemEditionWrite] = []
    edition: EditionWrite | None = None
    digital_release: DigitalRelease | None = None
    platform_support: list[PlatformSupportWrite] = []
    components: list[ComponentWrite] = []
    page_layout: ItemLayoutWrite | None = None
    format_id: int | None = None
    selected_language_code: str | None = None
    languages: List[ItemLanguageCreate] = []
    titles: List[TitleCreate] = PField(min_length=1)
    genre_ids: List[int] = []
    franchise_ids: List[int] = []
    tags: List[str] = PField(default=[], description="tag names; created if missing")
    barcodes: List[BarcodeCreate] = []
    author_credits: List[AuthorCreditCreate] = []
    company_credits: List[CompanyCreditCreate] = []

    details: ItemDetailsCreate


class ItemUpdate(_Strict):
    """Partial update. Omitted = leave alone; a list = replace the whole collection.
    `details` is partial too, and its type_name must match the item's current type."""

    additional_editions: list[ItemEditionWrite] = []
    edition: EditionWrite | None = None
    digital_release: DigitalRelease | None = None
    platform_support: list[PlatformSupportWrite] | SkipJsonSchema[None] = None
    components: list[ComponentWrite] | SkipJsonSchema[None] = None
    page_layout: ItemLayoutWrite | None = PField(default=None, description="Omit to keep the layout; null restores the default page.")
    release_date: date | None = None
    cover_image_path: str | None = None
    icon_image_path: str | None = None
    is_owned: bool | None = None
    description: str | None = None

    format_id: int | None = None
    selected_language_code: str | None = None
    languages: List[ItemLanguageCreate] | None = None
    # Omission keeps existing titles; explicit null is rejected by the validator.
    titles: Annotated[List[TitleCreate], PField(min_length=1)] | SkipJsonSchema[None] = None
    genre_ids: List[int] | None = None
    franchise_ids: List[int] | None = None
    tags: List[str] | None = None
    barcodes: List[BarcodeCreate] | None = None
    author_credits: List[AuthorCreditCreate] | None = None
    company_credits: List[CompanyCreditCreate] | None = None

    details: ItemDetailsUpdate | None = None

    @field_validator("titles", "components", "platform_support")
    @classmethod
    def _list_cannot_be_null(cls, value, info):
        if value is None:
            raise ValueError(f"{info.field_name} cannot be null; omit the field to keep existing values")
        return value
