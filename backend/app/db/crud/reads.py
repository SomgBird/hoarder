"""Item loading, response assembly, search, sorting, and pagination."""
from datetime import date

from sqlalchemy import func, or_
from sqlalchemy.orm import joinedload, selectinload
from sqlmodel import Session, select

from app.db.models import (
    AuthorRoleItemLink,
    Barcode,
    CompanyRoleItemLink,
    Condition,
    Item,
    ItemLanguageLink,
    ItemType,
    OwnedCopy,
    Title,
)
from app.db.models.catalog import CatalogIdentifier, CopyComponent, Edition, ItemEdition, InventoryPhoto
from app.db.schemas.items import ItemEditionRead
from app.db.schemas.inventory import InventoryRead
from app.db.schemas.editions import EditionRead
from app.db.schemas import ItemListEntryRead, ItemRead, ItemSortDirection, ItemSortField, Page
from app.db.schemas.service_events import ServiceEventRead
from app.errors import NotFoundError
from app.names import name_key

from .cartridges import read_cartridges
from .copy_events import read_copy_events
from .details import _SUBTYPES
from .editions import read_components
from .digital_release import read_digital_release
from .digital_copy import read_digital_copies
from .firmware import read_firmware
from .observed_discs import read_observed_discs
from .platforms import read_platform_support


_ITEM_RELATIONS = (
    selectinload(Item.titles).joinedload(Title.language),
    selectinload(Item.selected_language),
    selectinload(Item.item_type),
    selectinload(Item.format),
    selectinload(Item.language_links).joinedload(ItemLanguageLink.language),
    selectinload(Item.genres),
    selectinload(Item.franchises),
    selectinload(Item.tags),
    selectinload(Item.barcodes).joinedload(Barcode.barcode_type),
    selectinload(Item.owned_copies).options(
        joinedload(OwnedCopy.condition).joinedload(Condition.condition_type),
        selectinload(OwnedCopy.photos),
    ),
    selectinload(Item.author_credits).options(
        joinedload(AuthorRoleItemLink.author),
        joinedload(AuthorRoleItemLink.role),
    ),
    selectinload(Item.company_credits).options(
        joinedload(CompanyRoleItemLink.company),
        joinedload(CompanyRoleItemLink.role),
    ),
)


def _load_item(session: Session, item_id: int) -> Item:
    item = session.exec(
        select(Item)
        .where(Item.id == item_id)
        .options(*_ITEM_RELATIONS)
        # always reload, so collections replaced by an update are re-read from the DB
        .execution_options(populate_existing=True)
    ).first()
    if item is None:
        raise NotFoundError("item", item_id)
    return item


def _to_read(session: Session, item: Item) -> ItemRead:
    from .item_layouts import read_layout

    read = ItemRead.model_validate(item)
    read.platform_support = read_platform_support(session, item.id)
    edition = session.get(Edition, item.id)
    if edition is not None:
        read.edition = EditionRead.model_validate(edition)
    read.components = read_components(session, item.id)
    if read.item_type.name == "game":
        read.digital_release = read_digital_release(session, item.id)
    copies = {copy.id: copy for copy in read.owned_copies}
    if copies:
        for copy in copies.values():
            copy.edition_id = item.id
        if read.item_type.name == "game":
            read_digital_copies(session, item.id, copies)
        read_firmware(session, item.id, copies)
        photos = {photo.id: photo for copy in copies.values() for photo in copy.photos}
        if photos:
            for link in session.exec(select(InventoryPhoto).where(InventoryPhoto.item_id == item.id)):
                photo = photos.get(link.photo_id)
                if photo is not None:
                    photo.inventory_id = link.inventory_id
        serials = select(CatalogIdentifier.copy_id, CatalogIdentifier.value).where(
            CatalogIdentifier.item_id == item.id, CatalogIdentifier.scheme == "unit_serial",
            CatalogIdentifier.inventory_id.is_(None),
        )
        for copy_id, serial in session.exec(serials):
            copies[copy_id].unit_serial = serial
        inventory = select(CopyComponent).where(CopyComponent.item_id == item.id).order_by(CopyComponent.id)
        for line in session.exec(inventory):
            copies[line.copy_id].inventory.append(InventoryRead.model_validate(line))
        lines = {line.id: line for copy in copies.values() for line in copy.inventory}
        read_cartridges(session, item.id, lines)
        if read.item_type.name == "game":
            read_observed_discs(session, item.id, lines)
        for copy_id, event in read_copy_events(session, item.id):
            copy = copies[copy_id]
            if isinstance(event, ServiceEventRead):
                copy.service_events.append(event)
            else:
                copy.test_events.append(event)
    read.page_layout = read_layout(session, item.id)
    spec = _SUBTYPES.get(item.item_type.name)
    if spec is not None:
        detail = session.get(spec.model, item.id)
        if detail is not None:
            read.details = spec.read_schema.model_validate(detail)
    return read


def get_item(session: Session, item_id: int) -> ItemRead:
    """Raises NotFoundError (-> 404) if the item doesn't exist."""
    read = _to_read(session, _load_item(session, item_id))
    parent = session.exec(select(ItemEdition.parent_id).where(ItemEdition.item_id == item_id)).first()
    if parent is not None:
        shared = _to_read(session, _load_item(session, parent))
        for field in ("titles", "selected_language", "description", "genres", "tags", "franchises",
                      "author_credits", "company_credits", "cover_image_path", "icon_image_path", "page_layout"):
            setattr(read, field, getattr(shared, field))
        return read
    links = select(ItemEdition).where(ItemEdition.parent_id == item_id).order_by(ItemEdition.item_id)
    for link in session.exec(links):
        record = _to_read(session, _load_item(session, link.item_id))
        read.additional_editions.append(ItemEditionRead(
            key=link.id, **{name: getattr(record, name) for name in ItemEditionRead.model_fields if name != "key"}
        ))
    return read


def display_title_column():
    """Catalog title in the selected language, falling back to the first title."""
    in_selected_language = (
        select(Title.title_text)
        .where(Title.item_id == Item.id, Title.language_id == Item.selected_language_id, func.hoarder_name_key(Title.title_text) != "")
        .order_by(Title.id)
        .limit(1)
        .scalar_subquery()
    )
    any_language = (
        select(Title.title_text)
        .where(Title.item_id == Item.id, func.hoarder_name_key(Title.title_text) != "")
        .order_by(Title.id)
        .limit(1)
        .scalar_subquery()
    )
    return func.coalesce(in_selected_language, any_language, "Untitled").label("title")


def item_list_query():
    type_name = (
        select(ItemType.name).where(ItemType.id == Item.item_type_id).scalar_subquery()
    )
    releases = select(ItemEdition.item_id).where(ItemEdition.parent_id == Item.id).correlate(Item)
    owned_copy_count = select(func.count()).select_from(OwnedCopy).where(
        or_(OwnedCopy.item_id == Item.id, OwnedCopy.item_id.in_(releases))
    ).correlate(Item).scalar_subquery()
    return select(
        Item.id,
        display_title_column(),
        type_name.label("item_type"),
        Item.release_date,
        Item.date_added,
        or_(Item.is_owned.is_(True), owned_copy_count > 0).label("is_owned"),
        owned_copy_count.label("owned_copy_count"),
        Item.icon_image_path,
        Item.description,
    )


def get_item_list_entry(session: Session, item_id: int) -> ItemListEntryRead:
    row = session.exec(item_list_query().where(Item.id == item_id)).first()
    if row is None:
        raise NotFoundError("item", item_id)
    return ItemListEntryRead(**row._mapping)


def get_item_list(
    session: Session, offset: int = 0, limit: int = 20,
    sort_by: ItemSortField | None = None, sort_direction: ItemSortDirection = "asc",
    item_type: str | None = None,
    q: str = "",
    *,
    is_owned: bool | None = None,
    release_date_from: date | None = None,
    release_date_to: date | None = None,
    date_added_from: date | None = None,
    date_added_to: date | None = None,
) -> Page[ItemListEntryRead]:
    query = item_list_query()
    count_query = select(func.count()).select_from(Item)
    filters = [Item.id.not_in(select(ItemEdition.item_id))]
    if item_type is not None:
        type_id = select(ItemType.id).where(ItemType.name == item_type).scalar_subquery()
        filters.append(Item.item_type_id == type_id)
    if is_owned is not None:
        filters.append(query.selected_columns.is_owned == is_owned)
    for column, lower, upper in (
        (Item.release_date, release_date_from, release_date_to),
        (Item.date_added, date_added_from, date_added_to),
    ):
        if lower is not None:
            filters.append(column >= lower)
        if upper is not None:
            filters.append(column <= upper)
    search = name_key(q)
    if search:
        # EXISTS keeps one row per item even when several translated titles match.
        matches_title = select(Title.id).where(
            Title.item_id == Item.id,
            or_(
                func.instr(func.hoarder_name_key(Title.title_text), search) > 0,
                func.instr(func.hoarder_name_key(Title.short_text), search) > 0,
            ),
        ).exists()
        filters.append(matches_title)
    if filters:
        query = query.where(*filters)
        count_query = count_query.where(*filters)
    if sort_by is not None:
        column = query.selected_columns[sort_by]
        if sort_by == "title":
            column = func.hoarder_name_key(column)
        order = column.desc() if sort_direction == "desc" else column.asc()
        query = query.order_by(order.nulls_last())
    # Stable ties keep items from moving between pages. Unknown dates go last.
    rows = session.exec(query.order_by(Item.id).offset(offset).limit(limit)).all()
    total = session.exec(count_query).one()
    return Page(
        items=[ItemListEntryRead(**r._mapping) for r in rows],
        total=total,
        offset=offset,
        limit=limit,
    )
