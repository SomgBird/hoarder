"""Collection builders shared by item creation and partial updates."""
from sqlmodel import Session

from app.db.models import (
    AuthorRoleItemLink,
    Barcode,
    BarcodeType,
    CompanyRoleItemLink,
    ItemLanguageLink,
    ItemTag,
    Title,
)
from app.db.schemas import (
    AuthorCreditCreate,
    BarcodeCreate,
    CompanyCreditCreate,
    ItemLanguageCreate,
    TitleCreate,
)
from app.errors import InvalidReferenceError

from .lookups import (
    _require,
    get_language,
    get_or_create_author_role,
    get_or_create_company_role,
    get_or_create_named,
    resolve_author,
    resolve_company,
)


def _build_language_links(
    session: Session, languages: list[ItemLanguageCreate]
) -> list[ItemLanguageLink]:
    links: dict[str, ItemLanguageLink] = {}
    for language in languages:
        if language.language_code in links:
            continue
        links[language.language_code] = ItemLanguageLink(
            language_id=get_language(session, language.language_code).id,
            ui=language.ui,
            text=language.text,
            voice=language.voice,
        )
    return list(links.values())


def _build_titles(session: Session, titles: list[TitleCreate]) -> list[Title]:
    return [
        Title(
            title_text=title.title_text,
            short_text=title.short_text,
            language_id=get_language(session, title.language_code).id,
        )
        for title in titles
    ]


def _build_tags(session: Session, names: list[str]) -> list[ItemTag]:
    tags: dict[int, ItemTag] = {}
    for name in names:
        tag = get_or_create_named(session, ItemTag, name)
        tags[tag.id] = tag
    return list(tags.values())


def _build_barcodes(session: Session, barcodes: list[BarcodeCreate]) -> list[Barcode]:
    records: list[Barcode] = []
    for barcode in barcodes:
        if barcode.barcode_type_id is not None:
            _require(session, BarcodeType, barcode.barcode_type_id, "barcode_type")
        code = "".join(barcode.code.split())
        if not code:
            raise InvalidReferenceError("barcode", barcode.code, "Barcode is empty")
        records.append(Barcode(code=code, barcode_type_id=barcode.barcode_type_id))
    return records


def _build_author_credits(
    session: Session, credits: list[AuthorCreditCreate]
) -> list[AuthorRoleItemLink]:
    links: list[AuthorRoleItemLink] = []
    seen: set[tuple[int, int]] = set()
    for credit in credits:
        author = resolve_author(session, author_id=credit.author_id, name=credit.author_name)
        role = get_or_create_author_role(session, credit.role_name)
        if (author.id, role.id) in seen:
            continue
        seen.add((author.id, role.id))
        links.append(
            AuthorRoleItemLink(
                author_id=author.id,
                role_id=role.id,
                involvement_date=credit.involvement_date,
                comments=credit.comments,
            )
        )
    return links


def _build_company_credits(
    session: Session, credits: list[CompanyCreditCreate]
) -> list[CompanyRoleItemLink]:
    links: list[CompanyRoleItemLink] = []
    seen: set[tuple[int, int]] = set()
    for credit in credits:
        company = resolve_company(
            session, company_id=credit.company_id, name=credit.company_name
        )
        role = get_or_create_company_role(session, credit.role_name)
        if (company.id, role.id) in seen:
            continue
        seen.add((company.id, role.id))
        links.append(
            CompanyRoleItemLink(
                company_id=company.id,
                role_id=role.id,
                involvement_date=credit.involvement_date,
                comments=credit.comments,
            )
        )
    return links
