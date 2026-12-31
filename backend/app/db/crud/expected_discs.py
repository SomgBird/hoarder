"""Shared disc facts entered in Page Editor, using the disc and game build profiles."""
from collections import defaultdict
from datetime import datetime, timezone
import json
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas.catalog import EXPECTED_DISC_PROFILES, EXPECTED_DISC_SOURCE, DetailFields, ExpectedDisc
from app.db.schemas.editions import ComponentWrite


def expected_disc_records(item_id: int):
    return select(DetailRecord).join(CatalogSource, DetailRecord.source_id == CatalogSource.id).where(
        DetailRecord.item_id == item_id, DetailRecord.component_id.is_not(None),
        DetailRecord.kind.in_(EXPECTED_DISC_PROFILES), DetailRecord.status == "accepted",
        CatalogSource.method == "manual", CatalogSource.locator == EXPECTED_DISC_SOURCE,
    )


def load_expected_discs(session: Session, item_id: int, *, component_ids: set[UUID] | None = None):
    query = expected_disc_records(item_id)
    if component_ids is not None:
        query = query.where(DetailRecord.component_id.in_(component_ids))
    records = defaultdict(dict)
    for record in session.exec(query):
        records[record.component_id][record.kind] = record
    return records


def read_expected_disc(records: dict[str, DetailRecord]) -> ExpectedDisc:
    fields = {}
    for record in records.values():
        fields.update(json.loads(record.data_json))
    return ExpectedDisc.model_validate(fields)


def save_expected_disc(session: Session, item_id: int, draft: ComponentWrite,
                       records: dict[str, DetailRecord]) -> set[UUID]:
    """Apply a field patch and return the source IDs whose records were cleared."""
    changes = draft.expected_disc.model_dump(exclude_unset=True) if draft.expected_disc is not None else None
    removed_sources = set()
    for kind, profile in EXPECTED_DISC_PROFILES.items():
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
                current.data_json = updated.model_dump_json(exclude_none=True)
                current.recorded_at = datetime.now(timezone.utc)
            else:
                add_expected_disc_record(session, item_id, draft.id, kind, updated)
        elif current:
            session.delete(current)
            removed_sources.add(current.source_id)
    return removed_sources


def add_expected_disc_record(session: Session, item_id: int, component_id: UUID, kind: str, fields: DetailFields) -> None:
    source = CatalogSource(id=uuid4(), item_id=item_id, method="manual", locator=EXPECTED_DISC_SOURCE)
    session.add(source)
    session.flush()
    session.add(DetailRecord(
        id=uuid4(), item_id=item_id, component_id=component_id, source_id=source.id, kind=kind,
        schema_rev=1, status="accepted", data_json=fields.model_dump_json(exclude_none=True),
        recorded_at=datetime.now(timezone.utc),
    ))
