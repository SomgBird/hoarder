"""Database tables and metadata registration."""

# Import every table so SQLModel metadata and string relationships are registered.
from .catalog import (
    CatalogIdentifier, CatalogSource, Component, CopyComponent, DetailRecord, Edition, Hardware, InventoryPhoto, ItemRelation,
    PlatformSupport,
)
from .articles import Article, ArticleBlock, ArticleGalleryEntry
from .custom_pages import CustomPage, CustomPageBlock, CustomPageGalleryEntry
from .item_layouts import ItemLayout, ItemLayoutBlock, ItemLayoutGalleryEntry
from .links import (
    ItemLanguageLink,
    ItemFranchiseLink,
    ItemGenreLink,
    ItemTagLink,
    ItemTypeFormatLink,
    ItemTypeGenreLink,
)
from .items import (
    Item,
    Title,
)
from .reference import (
    ItemType,
    Format,
    Language,
    Franchise,
    FranchisePage,
    Genre,
    ItemTag,
    Scale,
    Journal,
    GamePlatform,
)
from .credits import (
    Author,
    AuthorRole,
    AuthorRoleItemLink,
    Company,
    CompanyRole,
    CompanyRoleItemLink,
)
from .details import (
    Film,
    BoardGame,
    VideoGame,
    Book,
    JournalIssue,
    Figurine,
    Miniature,
    LegoSet,
)
from .barcodes import (
    BarcodeType,
    Barcode,
)
from .ownership import (
    ConditionType,
    OwnedCopy,
    Condition,
    CopyPhoto,
)

from .tracker import SavedSearch, WantedEntry

__all__ = [
    "CatalogIdentifier", "CatalogSource", "Component", "CopyComponent", "DetailRecord", "Edition", "Hardware",
    "ItemRelation", "PlatformSupport",
    "SavedSearch",
    "WantedEntry",
    "Article",
    "CustomPage",
    "ItemLayout",
    "ItemLayoutBlock",
    "ItemLayoutGalleryEntry",
    "CustomPageBlock",
    "CustomPageGalleryEntry",
    "ArticleBlock",
    "ArticleGalleryEntry",
    "Author",
    "AuthorRole",
    "AuthorRoleItemLink",
    "Barcode",
    "BarcodeType",
    "BoardGame",
    "Book",
    "Company",
    "CompanyRole",
    "CompanyRoleItemLink",
    "Condition",
    "ConditionType",
    "CopyPhoto",
    "Figurine",
    "Film",
    "Format",
    "Franchise",
    "FranchisePage",
    "GamePlatform",
    "Genre",
    "Item",
    "ItemFranchiseLink",
    "ItemGenreLink",
    "ItemLanguageLink",
    "ItemTag",
    "ItemTagLink",
    "ItemType",
    "ItemTypeFormatLink",
    "ItemTypeGenreLink",
    "Journal",
    "JournalIssue",
    "Language",
    "LegoSet",
    "Miniature",
    "OwnedCopy",
    "Scale",
    "Title",
    "VideoGame",
]
