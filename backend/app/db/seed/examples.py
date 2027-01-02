"""Example entries with full info (every item type, every relation) for frontend testing.

Needs the builtin seed first. Not run at app startup: use the CLI
(python -m app.db.seed --examples). Skips itself if any item already exists.
Barcodes and page counts are sample values, not guaranteed accurate.
"""
from datetime import date
from uuid import uuid4

from sqlmodel import Session, SQLModel, select

from app.db import crud
from app.db.crud.copies import create_copy
from app.db.crud.lookups import get_or_create_named
from app.db.models import (
    BarcodeType, ConditionType, Format, Franchise, GamePlatform,
    Genre, Item, Journal, Scale,
)
from app.db.schemas import (
    AuthorCreditCreate, BarcodeCreate, BoardGameDetailsCreate, BookDetailsCreate,
    CompanyCreditCreate, FigurineDetailsCreate, FilmDetailsCreate, GameDetailsCreate,
    ItemCreate, ItemLanguageCreate, JournalIssueDetailsCreate, LegoSetDetailsCreate,
    MiniatureDetailsCreate, TitleCreate,
)
from app.db.schemas.catalog import DigitalRelease, ExpectedDisc
from app.db.schemas.items import ItemEditionWrite, ItemUpdate
from app.db.schemas.editions import ComponentWrite, EditionWrite
from app.db.schemas.inventory import InventoryWrite
from app.db.schemas.parts import OwnedCopyCreate

from .builtin import reference_id as _id
from .harbor import seed_harbor


CATAN_COPIES = [
    dict(condition="Good", notes="Family copy"),
    dict(condition="Like New", condition_notes="Cards are sleeved. All wooden pieces are present.",
         notes="Teaching copy for game nights."),
    dict(condition="Acceptable", condition_notes="One red road is missing. The box has a taped corner.",
         notes="Thrift-store find. Keep for spare pieces."),
    dict(condition=None, notes="Donated to the club. Contents still need counting."),
]

BLADE_RUNNER_COPIES = [
    dict(condition="Very Good", notes="Steelbook"),
    dict(condition="Good", condition_notes="Light scratches on the case. Both discs play.",
         notes="Viewing copy, filed with the science-fiction films."),
    dict(condition="Sealed", condition_notes="Factory wrap intact with the price sticker on the back.",
         notes="Birthday gift. Store with the collector's editions."),
]


def _ids(session, model, values: list[str]) -> list[int]:
    return [_id(session, model, v) for v in values]


def _named(session, model, name: str) -> int:
    """Get-or-create a user-level (non-builtin) row: franchise, journal."""
    return get_or_create_named(session, model, name).id


def _add_copy(session: Session, item_id: int, condition: str | None, notes: str,
              condition_notes: str | None = None) -> None:
    create_copy(session, item_id, OwnedCopyCreate(
        request_id=uuid4(), notes=notes, condition_notes=condition_notes,
        condition_type_id=_id(session, ConditionType, condition) if condition else None,
    ))


def _required_part(kind: str, *, quantity: int = 1) -> ComponentWrite:
    return ComponentWrite(id=uuid4(), kind=kind, label=kind, quantity=quantity, optional=False)


def seed_optical_game(session: Session) -> None:
    game_disc = ComponentWrite(
        id=uuid4(), kind="Disc", label="Game disc", quantity=1, role="Install and play",
        expected_disc=ExpectedDisc(family="DVD-ROM", region="North America"),
    )
    bonus_disc = ComponentWrite(
        id=uuid4(), kind="Disc", label="Bonus disc", quantity=1, optional=True, role="Developer interviews",
        expected_disc=ExpectedDisc(family="CD-ROM", region="Worldwide"),
    )
    created = crud.create_item(session, ItemCreate(
        description="A fictional game about guiding ships through fog.",
        additional_editions=[ItemEditionWrite(
            key=uuid4(), edition=EditionWrite(edition_label="Switch download"),
            format_id=_id(session, Format, "Digital"),
            details=GameDetailsCreate(type_name="game", game_platform_id=_id(session, GamePlatform, "Nintendo Switch")),
            digital_release=DigitalRelease(provider="Harbor Store", product_id="LIGHT-02"),
        )],
        format_id=_id(session, Format, "Optical Disc"),
        titles=[TitleCreate(title_text="Lighthouse Lines", language_code="en")],
        details=GameDetailsCreate(type_name="game", game_platform_id=_id(session, GamePlatform, "PC")),
        edition=EditionWrite(edition_label="Boxed PC edition"),
        components=[game_disc, bonus_disc, ComponentWrite(id=uuid4(), kind="Manual", label="Manual", quantity=1, optional=True)],
    ))
    create_copy(session, created.id, OwnedCopyCreate(
        request_id=uuid4(), condition_type_id=_id(session, ConditionType, "Good"),
        completeness="incomplete", notes="Second-hand copy. The previous owner kept the bonus disc.",
        inventory=[
            InventoryWrite(id=uuid4(), component_id=game_disc.id, state="present", quantity_seen=1),
            InventoryWrite(id=uuid4(), component_id=bonus_disc.id, state="missing", quantity_seen=0),
        ],
    ))
    create_copy(session, created.additional_editions[0].id, OwnedCopyCreate(
        request_id=uuid4(), notes="Download edition on the travel console.",
    ))
    print(f"inserted #{created.id} [game] Lighthouse Lines")


def seed_examples(session: Session) -> None:
    if session.exec(select(Item.id).limit(1)).first() is not None:
        print("items already exist, skipping examples")
        return

    en = lambda *flags: ItemLanguageCreate(language_code="en", ui=True, text=True, voice=("voice" in flags) or None)
    dune = _named(session, Franchise, "Dune")
    zelda = _named(session, Franchise, "The Legend of Zelda")
    # Explicit identities let several credits refer to the same person/company.
    frank_herbert = crud.resolve_author(session, name="Frank Herbert").id
    nintendo = crud.resolve_company(session, name="Nintendo").id

    bonsai_pieces = 878
    items: list[tuple[ItemCreate, list[dict]]] = [
        # ---- books
        (ItemCreate(
            release_date=date(2005, 8, 2), is_owned=True,
            description="Sample: a book with two titles, a barcode, tags, credits and an owned copy.",
            format_id=_id(session, Format, "Paperback"),
            components=[_required_part("Volume")],
            titles=[TitleCreate(title_text="Dune", language_code="en"),
                    TitleCreate(title_text="Дюна", language_code="ru")],
            languages=[ItemLanguageCreate(language_code="en", text=True),
                       ItemLanguageCreate(language_code="ru", text=True)],
            selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Science Fiction", "Adventure"]),
            franchise_ids=[dune],
            tags=["favorites", "reread"],
            barcodes=[BarcodeCreate(code="978-0-441-01359-3", barcode_type_id=_id(session, BarcodeType, "ISBN-13"))],
            author_credits=[AuthorCreditCreate(author_id=frank_herbert, role_name="Writer")],
            company_credits=[CompanyCreditCreate(company_name="Ace Books", role_name="Publisher")],
            details=BookDetailsCreate(type_name="book", page_count=544),
        ), [dict(condition="Good", notes="Bought second-hand", condition_notes="Spine slightly creased")]),
        # Same author again, selected explicitly by id.
        (ItemCreate(
            release_date=date(2008, 5, 1), is_owned=False,
            description="Sample: wishlist item (not owned) sharing author and franchise with Dune.",
            format_id=_id(session, Format, "Hardcover"),
            components=[_required_part("Volume")],
            titles=[TitleCreate(title_text="Dune Messiah", language_code="en")],
            languages=[ItemLanguageCreate(language_code="en", text=True)],
            selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Science Fiction"]),
            franchise_ids=[dune], tags=["wishlist"],
            author_credits=[AuthorCreditCreate(author_id=frank_herbert, role_name="writer")],
            details=BookDetailsCreate(type_name="book", page_count=256),
        ), []),
        # ---- video games
        (ItemCreate(
            release_date=date(2017, 3, 3), is_owned=True,
            description="Sample: a game with platform, several credit kinds and one company in two roles.",
            format_id=_id(session, Format, "Cartridge"),
            components=[_required_part("Cartridge")],
            titles=[TitleCreate(title_text="The Legend of Zelda: Breath of the Wild", short_text="BotW", language_code="en")],
            languages=[ItemLanguageCreate(language_code="en", ui=True, text=True, voice=True),
                       ItemLanguageCreate(language_code="ja", ui=True, text=True, voice=True)],
            selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Action", "Adventure", "Open World"]),
            franchise_ids=[zelda], tags=["favorites"],
            barcodes=[BarcodeCreate(code="045496590420", barcode_type_id=_id(session, BarcodeType, "UPC-A"))],
            author_credits=[AuthorCreditCreate(author_name="Hidemaro Fujibayashi", role_name="Director"),
                            AuthorCreditCreate(author_name="Eiji Aonuma", role_name="Producer")],
            # one company in two roles is allowed: role_id is part of the link's PK
            company_credits=[CompanyCreditCreate(company_id=nintendo, role_name="Developer"),
                             CompanyCreditCreate(company_id=nintendo, role_name="Publisher")],
            details=GameDetailsCreate(type_name="game", game_platform_id=_id(session, GamePlatform, "Nintendo Switch")),
        ), [dict(condition="Like New", notes="Launch copy")]),
        (ItemCreate(
            release_date=date(2017, 2, 24), is_owned=True,
            description="Sample: digital game, no physical copy.",
            format_id=_id(session, Format, "Digital"),
            titles=[TitleCreate(title_text="Hollow Knight", language_code="en")],
            languages=[en()], selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Metroidvania", "Action"]),
            tags=["indie", "inspiration"],
            company_credits=[CompanyCreditCreate(company_name="Team Cherry", role_name="Developer")],
            details=GameDetailsCreate(type_name="game", game_platform_id=_id(session, GamePlatform, "PC")),
        ), []),
        # ---- film
        (ItemCreate(
            release_date=date(1982, 6, 25), is_owned=True,
            description="Sample: a film with runtime and crew credits.",
            format_id=_id(session, Format, "Blu-ray"),
            components=[_required_part("Disc")],
            titles=[TitleCreate(title_text="Blade Runner", language_code="en")],
            languages=[en("voice")], selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Science Fiction", "Thriller"]),
            tags=["rewatch"],
            author_credits=[AuthorCreditCreate(author_name="Ridley Scott", role_name="Director"),
                            AuthorCreditCreate(author_name="Hampton Fancher", role_name="Screenwriter"),
                            AuthorCreditCreate(author_name="Vangelis", role_name="Composer")],
            company_credits=[CompanyCreditCreate(company_name="The Ladd Company", role_name="Production Company")],
            details=FilmDetailsCreate(type_name="film", length=117),
        ), BLADE_RUNNER_COPIES),
        # ---- board game
        (ItemCreate(
            release_date=date(1995, 1, 1), is_owned=True,
            description="Sample: board game, no subtype fields yet.",
            format_id=_id(session, Format, "Boxed"),
            components=[_required_part("Box")],
            titles=[TitleCreate(title_text="Catan", language_code="en")],
            languages=[en()], selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Strategy", "Eurogame"]),
            author_credits=[AuthorCreditCreate(author_name="Klaus Teuber", role_name="Game Designer")],
            company_credits=[CompanyCreditCreate(company_name="Kosmos", role_name="Publisher")],
            details=BoardGameDetailsCreate(type_name="board_game"),
        ), CATAN_COPIES),
        # ---- journal issue
        (ItemCreate(
            release_date=date(1988, 7, 1), is_owned=True,
            description="Sample: a journal issue linked to its journal.",
            format_id=_id(session, Format, "Print"),
            components=[_required_part("Issue")],
            titles=[TitleCreate(title_text="Nintendo Power, Issue 1", short_text="NP #1", language_code="en")],
            languages=[en()], selected_language_code="en",
            genre_ids=_ids(session, Genre, ["Gaming Magazine"]),
            company_credits=[CompanyCreditCreate(company_name="Nintendo of America", role_name="Publisher")],
            details=JournalIssueDetailsCreate(
                type_name="journal_issue", journal_id=_named(session, Journal, "Nintendo Power"),
                issue="Vol. 1, Jul/Aug 1988", page_count=96),
        ), [dict(condition="Acceptable", notes="Yellowed pages")]),
        # ---- figurine
        (ItemCreate(
            release_date=date(2022, 3, 1), is_owned=True,
            description="Sample: figurine with scale and franchise.",
            titles=[TitleCreate(title_text="Link (Breath of the Wild) 1/7 Scale Figure", language_code="en")],
            languages=[en()], selected_language_code="en",
            franchise_ids=[zelda], tags=["shelf"],
            company_credits=[CompanyCreditCreate(company_name="Good Smile Company", role_name="Manufacturer")],
            components=[_required_part("Figure")],
            details=FigurineDetailsCreate(type_name="figurine", scale_id=_id(session, Scale, "1:7", key="scale")),
        ), [dict(condition="Sealed", notes="Still in box")]),
        # ---- miniature
        (ItemCreate(
            release_date=date(2019, 6, 1), is_owned=True,
            description="Sample: miniature with size and scale (height/width in mm).",
            titles=[TitleCreate(title_text="Ironclad Dwarf Warrior", language_code="en")],
            languages=[en()], selected_language_code="en",
            tags=["unpainted"],
            company_credits=[CompanyCreditCreate(company_name="Reaper Miniatures", role_name="Manufacturer")],
            components=[_required_part("Figure")],
            details=MiniatureDetailsCreate(
                type_name="miniature", height=32.0, width=20.0, scale_id=_id(session, Scale, "28 mm", key="scale")),
        ), []),
        # ---- lego
        (ItemCreate(
            release_date=date(2021, 1, 1), is_owned=True,
            description="Sample: LEGO set with piece count.",
            titles=[TitleCreate(title_text="LEGO Icons Bonsai Tree (10281)", language_code="en")],
            languages=[en()], selected_language_code="en",
            tags=["shelf"],
            company_credits=[CompanyCreditCreate(company_name="The LEGO Group", role_name="Manufacturer")],
            components=[_required_part("Piece", quantity=bonsai_pieces)],
            details=LegoSetDetailsCreate(type_name="lego_set", number_of_pieces=bonsai_pieces),
        ), [dict(condition="Like New", notes="Built once")]),
    ]

    first_book = None
    for data, copies in items:
        created = crud.create_item(session, data)
        if first_book is None and data.details.type_name == "book":
            first_book = created.id
        for copy in copies:
            _add_copy(session, created.id, **copy)
        print(f"inserted #{created.id} [{created.item_type.name}] {created.titles[0].title_text}")

    seed_harbor(session, nintendo=nintendo, franchise=_named(session, Franchise, "Harbor Routes"))
    seed_optical_game(session)
    # Append after the original sample records to preserve their collection addresses.
    book = crud.update_item(session, first_book, ItemUpdate(additional_editions=[ItemEditionWrite(
        key=uuid4(), edition=EditionWrite(edition_label="Illustrated sample"),
        format_id=_id(session, Format, "Hardcover"),
        components=[_required_part("Volume")],
        details=BookDetailsCreate(type_name="book", page_count=600),
        languages=[ItemLanguageCreate(language_code="en", text=True)],
    )]))
    _add_copy(session, book.additional_editions[0].id, "Good", "Illustrated hardcover on the reading shelf.")
