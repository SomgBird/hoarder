"""Shared part facts entered in Page Editor."""
from collections import defaultdict
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import tuple_
from sqlmodel import Session, select

from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas.catalog import EXPECTED_PART_PROFILES, DetailFields


def expected_part_records(item_id: int):
    profiles = [(locator, kind) for locator, kinds in EXPECTED_PART_PROFILES.items() for kind in kinds]
    return select(DetailRecord, CatalogSource.locator).join(CatalogSource, DetailRecord.source_id == CatalogSource.id).where(
        DetailRecord.item_id == item_id, DetailRecord.component_id.is_not(None),
        DetailRecord.status == "accepted", CatalogSource.method == "manual",
        tuple_(CatalogSource.locator, DetailRecord.kind).in_(profiles),
    )


def load_expected_parts(session: Session, item_id: int, *, component_ids: set[UUID] | None = None):
    query = expected_part_records(item_id)
    if component_ids is not None:
        query = query.where(DetailRecord.component_id.in_(component_ids))
    records = defaultdict(lambda: defaultdict(dict))
    for record, locator in session.exec(query):
        records[record.component_id][locator][record.kind] = record
    return records


def read_expected_part_fields(locator: str, records: dict[str, DetailRecord]) -> dict:
    fields = {}
    for kind, record in records.items():
        profile = EXPECTED_PART_PROFILES[locator][kind]
        fields.update(profile.model_validate_json(record.data_json).model_dump(exclude_none=True))
    return fields


def save_expected_part(session: Session, *, item_id: int, component_id: UUID, locator: str,
                       draft: DetailFields | None, records: dict[str, DetailRecord]) -> set[UUID]:
    """Apply a field patch and return the source IDs whose records were cleared."""
    changes = draft.model_dump(exclude_unset=True) if draft is not None else None
    removed_sources = set()
    for kind, profile in EXPECTED_PART_PROFILES[locator].items():
        current = records.get(kind)
        facts = profile.model_validate_json(current.data_json) if current else profile()
        fields = facts.model_dump(exclude_none=True)
        if changes is None:
            fields.clear()
        else:
            fields.update({key: changes[key] for key in profile.model_fields.keys() & changes.keys()})
        updated = profile.model_validate(fields)
        if updated == facts:
            continue
        if updated.model_dump(exclude_none=True):
            if current:
                current.data_json = updated.model_dump_json(exclude_none=True, by_alias=True)
                current.recorded_at = datetime.now(timezone.utc)
            else:
                add_expected_part_record(session, item_id=item_id, component_id=component_id,
                                         locator=locator, kind=kind, fields=updated)
        elif current:
            session.delete(current)
            removed_sources.add(current.source_id)
    return removed_sources


def add_expected_part_record(session: Session, *, item_id: int, component_id: UUID, locator: str,
                             kind: str, fields: DetailFields) -> None:
    source = CatalogSource(id=uuid4(), item_id=item_id, method="manual", locator=locator)
    session.add(source)
    session.flush()
    session.add(DetailRecord(
        id=uuid4(), item_id=item_id, component_id=component_id, source_id=source.id, kind=kind,
        schema_rev=1, status="accepted", data_json=fields.model_dump_json(exclude_none=True, by_alias=True),
        recorded_at=datetime.now(timezone.utc),
    ))
