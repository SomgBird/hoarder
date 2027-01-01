"""Evidence transcribed from a game disc on one inventory line."""
from collections.abc import Mapping
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import tuple_
from sqlmodel import Session, select

from app.db.models import Item
from app.db.models.catalog import CatalogIdentifier, CatalogSource, Component, DetailRecord
from app.db.schemas.catalog import OBSERVED_DISC_PROFILES, OBSERVED_DISC_SOURCE, DetailFields, DiscRingMark, ObservedDisc
from app.db.schemas.inventory import InventoryRead, InventoryWrite
from app.errors import InvalidReferenceError


def _detail_rows(item_id: int):
    return select(DetailRecord, CatalogSource.locator).join(CatalogSource, CatalogSource.id == DetailRecord.source_id).where(
        DetailRecord.item_id == item_id, DetailRecord.inventory_id.is_not(None),
        DetailRecord.status == "accepted", CatalogSource.method == "inspection",
        tuple_(CatalogSource.locator, DetailRecord.kind).in_(list(OBSERVED_DISC_PROFILES)),
    )


def _ring_rows(item_id: int):
    return select(CatalogIdentifier).join(CatalogSource, CatalogSource.id == CatalogIdentifier.source_id).where(
        CatalogIdentifier.item_id == item_id, CatalogIdentifier.inventory_id.is_not(None),
        CatalogSource.method == "inspection", CatalogSource.locator == OBSERVED_DISC_SOURCE,
    )


def _read_mark(row: CatalogIdentifier) -> DiscRingMark:
    return DiscRingMark(kind=row.scheme, location=row.location, value=row.value)


def read_observed_discs(session: Session, item_id: int, lines: Mapping[UUID, InventoryRead]) -> None:
    if not lines:
        return
    for record, locator in session.exec(_detail_rows(item_id)):
        line = lines[record.inventory_id]
        details = OBSERVED_DISC_PROFILES[locator, record.kind].model_validate_json(record.data_json)
        disc = line.observed_disc or ObservedDisc()
        line.observed_disc = disc.model_copy(update=details.model_dump(exclude_none=True))
    rings = _ring_rows(item_id).order_by(CatalogIdentifier.scheme, CatalogIdentifier.location, CatalogIdentifier.value)
    for row in session.exec(rings):
        line = lines[row.inventory_id]
        if line.observed_disc is None:
            line.observed_disc = ObservedDisc()
        if line.observed_disc.ring_marks is None:
            line.observed_disc.ring_marks = []
        line.observed_disc.ring_marks.append(_read_mark(row))


def update_observed_disc(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    draft = line.observed_disc
    changes = None if draft is None else draft.model_dump(exclude_unset=True, exclude={"ring_marks"})
    if (changes and any(changes.values())) or (draft is not None and draft.ring_marks):
        item = session.get(Item, item_id)
        part = session.get(Component, line.component_id) if line.component_id is not None else None
        if (not part or part.kind.strip().casefold() != "disc" or item.item_type.name != "game"
                or line.state in {"missing", "unknown"}):
            raise InvalidReferenceError("inventory", str(line.id), "Select an observed game disc.")

    records = {(locator, record.kind): record for record, locator in session.exec(
        _detail_rows(item_id).where(DetailRecord.inventory_id == line.id)
    )}
    owner = (item_id, copy_id, line.id)
    for (locator, kind), profile in OBSERVED_DISC_PROFILES.items():
        record = records.get((locator, kind))
        previous = profile.model_validate_json(record.data_json) if record else profile()
        updated = profile() if changes is None else profile.model_validate({
            **previous.model_dump(),
            **{key: changes[key] for key in profile.model_fields.keys() & changes.keys()},
        })
        if updated != previous:
            _save_details(session, owner=owner, locator=locator, kind=kind, record=record, facts=updated)
    if draft is None or "ring_marks" in draft.model_fields_set:
        marks = draft.ring_marks if draft else None
        _save_rings(session, owner=owner, marks=marks or [])


def _make_source(session: Session, item_id: int, locator: str) -> UUID:
    source = CatalogSource(id=uuid4(), item_id=item_id, method="inspection", locator=locator)
    session.add(source)
    session.flush()
    return source.id


def _save_details(session: Session, *, owner: tuple[int, int, UUID], locator: str, kind: str,
                  record: DetailRecord | None, facts: DetailFields) -> None:
    item_id, copy_id, inventory_id = owner
    if not facts.model_dump(exclude_none=True):
        if record is not None:
            session.delete(record)
    elif record is not None:
        record.data_json = facts.model_dump_json(exclude_none=True)
        record.recorded_at = datetime.now(timezone.utc)
    else:
        session.add(DetailRecord(
            id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=inventory_id,
            source_id=_make_source(session, item_id, locator), kind=kind, schema_rev=1, status="accepted",
            data_json=facts.model_dump_json(exclude_none=True), recorded_at=datetime.now(timezone.utc),
        ))


def _save_rings(session: Session, *, owner: tuple[int, int, UUID], marks: list[DiscRingMark]) -> None:
    item_id, copy_id, inventory_id = owner
    rows = session.exec(_ring_rows(item_id).where(CatalogIdentifier.inventory_id == inventory_id)).all()
    saved = {(row.scheme, row.location, row.value): row for row in rows}
    requested = {(mark.kind, mark.location, mark.value) for mark in marks}
    for key in saved.keys() - requested:
        session.delete(saved[key])
    added = requested - saved.keys()
    if added:
        source_id = _make_source(session, item_id, OBSERVED_DISC_SOURCE)
        for kind, location, value in added:
            session.add(CatalogIdentifier(
                id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=inventory_id,
                source_id=source_id, scheme=kind, location=location, value=value,
            ))
