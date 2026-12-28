"""Save shared facts inside the parent item's write transaction."""
from itertools import count
from uuid import UUID

from sqlmodel import Session, select

from app.db.models.catalog import (
    CatalogIdentifier, CatalogSource, Component, CopyComponent, DetailRecord, Edition, ItemRelation,
)
from app.db.schemas import ItemCreate, ItemUpdate
from app.db.schemas.editions import ComponentWrite
from app.errors import ConflictError, InvalidReferenceError

from .inventory import count_conflict


def save_edition_contents(session: Session, item_id: int, data: ItemCreate | ItemUpdate) -> None:
    sources = {draft.source_id for draft in data.components or [] if draft.source_id is not None}
    if data.edition is not None and data.edition.source_id is not None:
        sources.add(data.edition.source_id)
    if sources:
        known = session.exec(select(CatalogSource.id).where(CatalogSource.item_id == item_id))
        missing = sources.difference(known)
        if missing:
            raise InvalidReferenceError("catalog_source", str(next(iter(missing))))

    if data.components is not None and "components" in data.model_fields_set:
        replace_components(session, item_id, data.components)
    if "edition" in data.model_fields_set:
        edition = session.get(Edition, item_id)
        if data.edition is None:
            if edition is not None:
                session.delete(edition)
        else:
            values = data.edition.model_dump(exclude_unset=True)
            if edition is not None:
                edition.sqlmodel_update(values)
            elif any(value is not None for value in values.values()):
                session.add(Edition(item_id=item_id, **values))


def check_component_changes(session: Session, item_id: int, removed: set[UUID], quantities: dict[UUID, int | None]) -> None:
    if not removed and not quantities:
        return
    affected = set()
    inventory = select(CopyComponent).where(
        CopyComponent.item_id == item_id, CopyComponent.component_id.in_(removed.union(quantities))
    )
    for line in session.exec(inventory):
        if line.component_id in removed:
            affected.add(line.copy_id)
            continue
        if count_conflict(line.state, line.quantity_seen, quantities[line.component_id]):
            affected.add(line.copy_id)
    if affected:
        raise ConflictError("Review the affected copies before changing expected contents.",
                            code="component_in_use", copy_ids=sorted(affected))
    if removed:
        for model in (CatalogIdentifier, DetailRecord, ItemRelation):
            references = select(model.component_id).where(model.item_id == item_id, model.component_id.in_(removed))
            if session.exec(references.limit(1)).first() is not None:
                raise ConflictError("Remove or reassign linked records before removing this component.",
                                    code="component_in_use")


def replace_components(session: Session, item_id: int, drafts: list[ComponentWrite]) -> None:
    ids = {draft.id for draft in drafts}
    if len(ids) != len(drafts):
        raise ConflictError("Each component needs a distinct ID.", code="duplicate_component")
    rows = session.exec(select(Component).where(Component.item_id == item_id))
    existing = {row.id: row for row in rows}
    new_ids = ids.difference(existing)
    if new_ids and session.exec(select(Component.id).where(Component.id.in_(new_ids)).limit(1)).first() is not None:
        raise ConflictError("A component belongs to another item.", code="component_owner_mismatch")

    removed = existing.keys() - ids
    quantities = {draft.id: draft.quantity for draft in drafts if "quantity" in draft.model_fields_set}
    check_component_changes(session, item_id, removed, quantities)

    # Park moving rows outside both orders before assigning final positions.
    occupied = {row.position for row in existing.values()}
    free = (position for position in count(len(drafts)) if position not in occupied)
    for component_id in removed:
        session.delete(existing[component_id])
    for position, draft in enumerate(drafts):
        row = existing.get(draft.id)
        if row is not None and row.position != position:
            row.position = next(free)
    session.flush()

    for position, draft in enumerate(drafts):
        row = existing.get(draft.id)
        if row is None:
            session.add(Component(item_id=item_id, position=position, **draft.model_dump()))
        else:
            row.position = position
            row.sqlmodel_update(draft.model_dump(exclude_unset=True, exclude={"id"}))
