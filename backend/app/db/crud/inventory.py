"""Validate and replace one copy's observations within its save transaction."""
from sqlmodel import Session, select

from app.db.models.catalog import CatalogSource, Component, CopyComponent
from app.db.schemas.inventory import InventoryWrite
from app.errors import ConflictError, InvalidReferenceError

from .cartridges import CARTRIDGE_FIELDS, update_cartridge
from .observed_discs import update_observed_disc


OBSERVATION_FIELDS = CARTRIDGE_FIELDS | {"observed_disc"}


def count_conflict(state: str, seen: int | None, expected: int | None) -> str | None:
    if state == "partial" and (expected is None or seen is None or seen >= expected):
        return "A partial count must be below a known expected quantity."
    if state == "present" and expected is not None and seen is not None and seen < expected:
        return "Record a short count as partial."
    return None


def validate_references(session: Session, item_id: int, drafts: list[InventoryWrite]) -> None:
    sources = {line.source_id for line in drafts if line.source_id is not None}
    if sources:
        known = session.exec(select(CatalogSource.id).where(CatalogSource.item_id == item_id))
        missing = sources.difference(known)
        if missing:
            raise InvalidReferenceError("catalog_source", str(next(iter(missing))))

    quantities = dict(session.exec(select(Component.id, Component.quantity).where(Component.item_id == item_id)).all())
    seen = set()
    for line in drafts:
        component_id = line.component_id
        if component_id is None:
            continue
        if component_id not in quantities:
            raise InvalidReferenceError("component", str(component_id))
        if component_id in seen:
            raise ConflictError("Record each expected part only once.", code="duplicate_component")
        seen.add(component_id)
        conflict = count_conflict(line.state, line.quantity_seen, quantities[component_id])
        if conflict:
            raise ConflictError(conflict, code="inventory_count")


def replace_inventory(session: Session, item_id: int, copy_id: int, drafts: list[InventoryWrite]) -> None:
    ids = {line.id for line in drafts}
    if len(ids) != len(drafts):
        raise ConflictError("Each observation needs a distinct ID.", code="duplicate_inventory")
    validate_references(session, item_id, drafts)
    rows = session.exec(select(CopyComponent).where(CopyComponent.copy_id == copy_id))
    existing = {row.id: row for row in rows}
    new_ids = ids.difference(existing)
    if new_ids:
        collisions = select(CopyComponent.id).where(CopyComponent.id.in_(new_ids))
        if session.exec(collisions.limit(1)).first() is not None:
            raise ConflictError("An observation belongs to another copy.", code="inventory_owner_mismatch")

    for line in drafts:
        row = existing.get(line.id)
        if row is not None and row.component_id != line.component_id:
            raise ConflictError("An observation cannot change parts.", code="inventory_part_mismatch")

    for removed in existing.keys() - ids:
        session.delete(existing[removed])
    session.flush()
    for line in drafts:
        row = existing.get(line.id)
        if row is None:
            session.add(CopyComponent(item_id=item_id, copy_id=copy_id, **line.model_dump(exclude=OBSERVATION_FIELDS)))
        else:
            row.state = line.state
            row.quantity_seen = line.quantity_seen
            row.extra_label = line.extra_label
            row.sqlmodel_update(line.model_dump(include={"notes", "source_id"}, exclude_unset=True))

    changes = [line for line in drafts if OBSERVATION_FIELDS & line.model_fields_set]
    if changes:
        session.flush()
        for line in changes:
            if CARTRIDGE_FIELDS & line.model_fields_set:
                update_cartridge(session, item_id, copy_id, line)
            if "observed_disc" in line.model_fields_set:
                update_observed_disc(session, item_id, copy_id, line)
