"""Save shared facts inside the parent item's write transaction."""
from collections import defaultdict
from itertools import count
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models.catalog import (
    CatalogIdentifier, CatalogSource, Component, CopyComponent, DetailRecord, Edition, ItemRelation,
)
from app.db.schemas import ItemCreate, ItemUpdate
from app.db.schemas.catalog import (
    EXPECTED_CARTRIDGE_DETAILS_SOURCE, EXPECTED_CARTRIDGE_SOURCE, EXPECTED_CARTRIDGE_TERRITORY_SOURCE,
    EXPECTED_DISC_SOURCE, ExpectedCartridge, ExpectedDisc,
)
from app.db.schemas.editions import ComponentRead, ComponentWrite
from app.errors import ConflictError, InvalidReferenceError

from .copies import remove_unused_sources
from .digital_release import save_digital_release
from .expected_parts import expected_part_records, load_expected_parts, read_expected_part_fields, save_expected_part
from .inventory import count_conflict


PRINTED_PART_SCHEME = "part"
PRINTED_PART_LOCATION = "printed"
CARTRIDGE_LOCATORS = (
    EXPECTED_CARTRIDGE_SOURCE, EXPECTED_CARTRIDGE_TERRITORY_SOURCE, EXPECTED_CARTRIDGE_DETAILS_SOURCE,
)
EXPECTED_PART_FIELDS = {"expected_disc": (EXPECTED_DISC_SOURCE,), "expected_cartridge": CARTRIDGE_LOCATORS}
COMPONENT_DETAIL_FIELDS = set(EXPECTED_PART_FIELDS) | {"printed_code"}


def printed_part_codes(item_id: int):
    return select(CatalogIdentifier).where(
        CatalogIdentifier.item_id == item_id, CatalogIdentifier.component_id.is_not(None),
        CatalogIdentifier.scheme == PRINTED_PART_SCHEME, CatalogIdentifier.location == PRINTED_PART_LOCATION,
    ).order_by(CatalogIdentifier.id)


def read_components(session: Session, item_id: int) -> list[ComponentRead]:
    parts = select(Component).where(Component.item_id == item_id).order_by(Component.position)
    reads = {row.id: ComponentRead.model_validate(row) for row in session.exec(parts)}
    if reads:
        for identifier in session.exec(printed_part_codes(item_id)):
            codes = reads[identifier.component_id].printed_codes
            if identifier.value not in codes:
                codes.append(identifier.value)
        for component_id, groups in load_expected_parts(session, item_id).items():
            if EXPECTED_DISC_SOURCE in groups:
                fields = read_expected_part_fields(EXPECTED_DISC_SOURCE, groups[EXPECTED_DISC_SOURCE])
                reads[component_id].expected_disc = ExpectedDisc(**fields)
            cartridge_fields = {}
            for locator in CARTRIDGE_LOCATORS:
                cartridge_fields.update(read_expected_part_fields(locator, groups.get(locator, {})))
            if cartridge_fields:
                reads[component_id].expected_cartridge = ExpectedCartridge(**cartridge_fields)
    return list(reads.values())


def save_edition_contents(session: Session, item_id: int, data: ItemCreate | ItemUpdate, *, item_type: str) -> None:
    if "digital_release" in data.model_fields_set:
        if item_type != "game":
            raise InvalidReferenceError("digital_release", item_type, "Digital release details are available for games.")
        save_digital_release(session, item_id, data.digital_release)

    sources = {draft.source_id for draft in data.components or [] if draft.source_id is not None}
    if data.edition is not None and data.edition.source_id is not None:
        sources.add(data.edition.source_id)
    if sources:
        known = session.exec(select(CatalogSource.id).where(CatalogSource.item_id == item_id))
        missing = sources.difference(known)
        if missing:
            raise InvalidReferenceError("catalog_source", str(next(iter(missing))))

    if data.components is not None and "components" in data.model_fields_set:
        if item_type != "game" and any(
            part.expected_disc and part.expected_disc.model_dump(exclude_none=True) for part in data.components
        ):
            raise InvalidReferenceError("expected_disc", item_type, "Expected disc details are available for games.")
        for part in data.components:
            if part.expected_cartridge and part.expected_cartridge.model_dump(exclude_none=True) and (
                item_type != "game" or part.kind.strip().casefold() not in {"cartridge", "game"}
            ):
                raise InvalidReferenceError("expected_cartridge", str(part.id), "Choose Cartridge in Part type.")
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


def check_component_changes(session: Session, item_id: int, *,
                            removed: set[UUID], quantities: dict[UUID, int | None]) -> None:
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
        managed_codes = printed_part_codes(item_id).with_only_columns(CatalogIdentifier.id).order_by(None)
        for model in (CatalogIdentifier, DetailRecord, ItemRelation):
            references = select(model.component_id).where(model.item_id == item_id, model.component_id.in_(removed))
            if model is CatalogIdentifier:
                references = references.where(CatalogIdentifier.id.not_in(managed_codes))
            if model is DetailRecord:
                managed_parts = expected_part_records(item_id).with_only_columns(DetailRecord.id)
                references = references.where(DetailRecord.id.not_in(managed_parts))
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
    check_component_changes(session, item_id, removed=removed, quantities=quantities)

    code_edits = [draft for draft in drafts if "printed_code" in draft.model_fields_set]
    detail_edits = [draft for draft in drafts if EXPECTED_PART_FIELDS.keys() & draft.model_fields_set]
    detail_ids = removed | {draft.id for draft in detail_edits}
    part_details = load_expected_parts(session, item_id, component_ids=detail_ids) if detail_ids else {}
    edited_codes = {draft.id for draft in code_edits}
    removed_codes = removed | {draft.id for draft in code_edits if draft.printed_code is None}
    codes_by_part = defaultdict(list)
    if removed or edited_codes:
        codes = printed_part_codes(item_id).where(CatalogIdentifier.component_id.in_(removed | edited_codes))
        for identifier in session.exec(codes):
            codes_by_part[identifier.component_id].append(identifier)
    removed_sources = set()
    for component_id in removed:
        for group in part_details.get(component_id, {}).values():
            for record in group.values():
                removed_sources.add(record.source_id)
                session.delete(record)
        for identifier in codes_by_part[component_id]:
            session.delete(identifier)
    if removed:
        # Identifiers reference the component without a cascading delete.
        session.flush()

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
            session.add(Component(item_id=item_id, position=position,
                                  **draft.model_dump(exclude=COMPONENT_DETAIL_FIELDS)))
        else:
            row.position = position
            row.sqlmodel_update(draft.model_dump(exclude_unset=True, exclude=COMPONENT_DETAIL_FIELDS | {"id"}))
    if code_edits or detail_edits:
        session.flush()
        for draft in code_edits:
            replace_printed_code(session, item_id, draft, codes_by_part[draft.id])
        for draft in detail_edits:
            groups = part_details.get(draft.id, {})
            for field in EXPECTED_PART_FIELDS.keys() & draft.model_fields_set:
                for locator in EXPECTED_PART_FIELDS[field]:
                    removed_sources.update(save_expected_part(
                        session, item_id=item_id, component_id=draft.id, locator=locator,
                        draft=getattr(draft, field), records=groups.get(locator, {}),
                    ))
    removed_sources.update(identifier.source_id for part_id in removed_codes for identifier in codes_by_part[part_id])
    if removed_sources:
        session.flush()
        remove_unused_sources(session, item_id, source_ids=removed_sources)


def replace_printed_code(session: Session, item_id: int, draft: ComponentWrite,
                         current: list[CatalogIdentifier]) -> None:
    code = draft.printed_code
    if len({identifier.value for identifier in current}) > 1:
        raise ConflictError("Review conflicting printed codes before editing this part.")
    for identifier in current:
        if code is None:
            session.delete(identifier)
        else:
            identifier.value = code
    if not current and code is not None:
        source = CatalogSource(id=uuid4(), item_id=item_id, method="manual")
        session.add(source)
        session.flush()
        session.add(CatalogIdentifier(
            id=uuid4(), item_id=item_id, component_id=draft.id, source_id=source.id,
            scheme=PRINTED_PART_SCHEME, location=PRINTED_PART_LOCATION, value=code,
        ))
