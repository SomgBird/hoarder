"""Transactional item creation, updates, and deletion."""
from sqlalchemy import delete as sa_delete, text
from sqlmodel import Session, select

from app.db.models.catalog import ItemEdition
from app.db.schemas.items import ItemEditionWrite

from app.db.models import Franchise, Item
from app.db.models.items import ItemNumber
from app.db.schemas import ItemCreate, ItemRead, ItemUpdate
from app.errors import ConflictError, NotFoundError
from app.media import remove_unused_images

from .copies import remove_unused_sources
from .platforms import replace_platform_support, require_item_source
from .details import _SUBTYPES, _detail_values
from .editions import save_edition_contents
from .lookups import (
    _language_or_none,
    _require_many,
    _resolve_format,
    _resolve_genres,
    get_item_type,
)
from .reads import _load_item, get_item
from .relations import (
    _build_author_credits,
    _build_barcodes,
    _build_company_credits,
    _build_language_links,
    _build_tags,
    _build_titles,
)
from .item_layouts import set_layout, layout_image_paths


def create_item(session: Session, data: ItemCreate) -> ItemRead:
    try:
        if data.page_layout is not None:
            session.execute(text("BEGIN IMMEDIATE"))
        type_name = data.details.type_name
        item_type = get_item_type(session, type_name)
        spec = _SUBTYPES[type_name]
        # Run every lookup/validation BEFORE building the Item: queries autoflush, and a
        # half-built Item already linked to persistent rows triggers SAWarnings.
        detail_values = _detail_values(session, spec, data.details)
        number = ItemNumber()
        session.add(number)
        session.flush()
        item = Item(
            id=number.id,
            release_date=data.release_date,
            cover_image_path=data.cover_image_path,
            icon_image_path=data.icon_image_path,
            is_owned=data.is_owned,
            description=data.description,
            item_type=item_type,
            format=_resolve_format(session, item_type, data.format_id),
            selected_language=_language_or_none(session, data.selected_language_code),
            language_links=_build_language_links(session, data.languages),
            titles=_build_titles(session, data.titles),
            genres=_resolve_genres(session, item_type, data.genre_ids),
            franchises=_require_many(session, Franchise, data.franchise_ids, "franchise"),
            tags=_build_tags(session, data.tags),
            barcodes=_build_barcodes(session, data.barcodes),
            author_credits=_build_author_credits(session, data.author_credits),
            company_credits=_build_company_credits(session, data.company_credits),
        )
        if detail_values.get("source_id") is not None:
            require_item_source(session, item.id, detail_values["source_id"])
        detail = spec.model(item=item, **detail_values)
        session.add(item)
        session.add(detail)
        if data.page_layout is not None:
            session.flush()
            set_layout(session, item.id, data.page_layout)
        if data.platform_support:
            session.flush()
            replace_platform_support(session, item.id, type_name, data.platform_support)
        if data.edition is not None or data.components or "digital_release" in data.model_fields_set:
            session.flush()
            save_edition_contents(session, item.id, data, item_type=type_name)
        _save_editions(session, item, data.additional_editions)
        session.commit()
        item_id = item.id
    except Exception:
        session.rollback()
        raise
    return get_item(session, item_id)


def _apply_changes(session: Session, item: Item, data: ItemUpdate) -> set[str | None]:
    item_id = item.id
    item_type = item.item_type
    sent = data.model_fields_set  # tells "omitted" apart from "explicit null"
    previous_images = {getattr(item, field) for field in ("cover_image_path", "icon_image_path") if field in sent}
    for name in ("release_date", "cover_image_path", "icon_image_path", "is_owned", "description"):
        if name in sent:
            setattr(item, name, getattr(data, name))
    if "format_id" in sent:
        item.format = _resolve_format(session, item_type, data.format_id)
    if "selected_language_code" in sent:
        item.selected_language = _language_or_none(session, data.selected_language_code)
    if data.languages is not None:
        item.language_links = _build_language_links(session, data.languages)
    if data.titles is not None:
        item.titles = _build_titles(session, data.titles)
    if data.genre_ids is not None:
        item.genres = _resolve_genres(session, item_type, data.genre_ids)
    if data.franchise_ids is not None:
        item.franchises = _require_many(session, Franchise, data.franchise_ids, "franchise")
    if data.tags is not None:
        item.tags = _build_tags(session, data.tags)
    if data.barcodes is not None:
        item.barcodes = _build_barcodes(session, data.barcodes)
    if data.author_credits is not None:
        item.author_credits = _build_author_credits(session, data.author_credits)
    if data.company_credits is not None:
        item.company_credits = _build_company_credits(session, data.company_credits)

    if data.details is not None:
        if data.details.type_name != item_type.name:
            raise ConflictError(
                f"Item {item_id} is a '{item_type.name}'; cannot apply '{data.details.type_name}' details",
                code="item_type_mismatch",
            )
        spec = _SUBTYPES[item_type.name]
        detail = session.get(spec.model, item_id)
        values = _detail_values(session, spec, data.details, only_set=True)
        if values.get("source_id") is not None:
            require_item_source(session, item_id, values["source_id"])
        if detail is None:  # item without a subtype row (shouldn't happen, but heal it)
            session.add(spec.model(item=item, **values))
        else:
            for column, value in values.items():
                setattr(detail, column, value)
    if {"edition", "components", "digital_release"} & sent:
        save_edition_contents(session, item_id, data, item_type=item_type.name)
    if data.platform_support is not None:
        replace_platform_support(session, item_id, item_type.name, data.platform_support)
    if data.platform_support is not None or (data.details and "source_id" in data.details.model_fields_set):
        session.flush()
        remove_unused_sources(session, item_id)
    if "page_layout" in sent:
        previous_images.update(set_layout(session, item_id, data.page_layout))
    return previous_images


def _save_editions(session: Session, parent: Item, changes: list[ItemEditionWrite]) -> None:
    if not changes:
        return
    if len({change.key for change in changes}) != len(changes):
        raise ConflictError("Each edition must have a distinct key.")
    session.flush()
    for change in changes:
        link = session.get(ItemEdition, change.key)
        if link is None:
            number = ItemNumber()
            session.add(number)
            session.flush()
            record = Item(id=number.id, item_type=parent.item_type)
            session.add(record)
            type_name = parent.item_type.name
            if type_name == "hardware" and (not change.details or not getattr(change.details, "kind", None)):
                raise ConflictError("A hardware edition needs a device type.")
            if change.details is None:
                session.add(_SUBTYPES[type_name].model(item=record))
            session.flush()
            session.add(ItemEdition(id=change.key, parent_id=parent.id, item_id=record.id))
        elif link.parent_id == parent.id:
            record = _load_item(session, link.item_id)
        else:
            raise ConflictError("This edition already belongs to another item.")
        fields = change.model_dump(exclude_unset=True, exclude={"key"})
        _apply_changes(session, record, ItemUpdate.model_validate(fields))
        session.flush()


def _require_root(session: Session, item_id: int) -> None:
    if session.exec(select(ItemEdition).where(ItemEdition.item_id == item_id)).first():
        raise ConflictError("Edit this edition through its parent item.")


def update_item(session: Session, item_id: int, data: ItemUpdate) -> ItemRead:
    """Partial update. Omitted fields are untouched; a list replaces the whole collection."""
    if {"additional_editions", "page_layout", "edition", "components", "digital_release", "platform_support", "details"} & data.model_fields_set:
        session.execute(text("BEGIN IMMEDIATE"))
    item = _load_item(session, item_id)
    try:
        _require_root(session, item_id)
        previous_images = _apply_changes(session, item, data)
        _save_editions(session, item, data.additional_editions)
        session.commit()
    except Exception:
        session.rollback()
        raise
    remove_unused_images(session, previous_images)
    return get_item(session, item_id)


def delete_item(session: Session, item_id: int) -> None:
    """Raises NotFoundError (-> 404) if the item doesn't exist."""
    item = session.get(Item, item_id)
    if item is None:
        raise NotFoundError("item", item_id)
    _require_root(session, item_id)
    previous_images = set()
    try:
        links = session.exec(select(ItemEdition).where(ItemEdition.parent_id == item_id)).all()
        records = [_load_item(session, link.item_id) for link in links]
        session.exec(sa_delete(ItemEdition).where(ItemEdition.parent_id == item_id))
        for record in [*records, item]:
            previous_images.update({
                record.cover_image_path, record.icon_image_path,
                *(photo.file_path for copy in record.owned_copies for photo in copy.photos),
                *layout_image_paths(session, record.id),
            })
            for spec in _SUBTYPES.values():
                session.exec(sa_delete(spec.model).where(spec.model.id == record.id))
            session.delete(record)
        session.commit()
    except Exception:
        session.rollback()
        raise
    remove_unused_images(session, previous_images)
