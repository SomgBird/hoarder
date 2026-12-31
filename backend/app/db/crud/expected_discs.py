"""Shared disc facts entered in Page Editor, stored in the existing disc profile."""
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas.catalog import EXPECTED_DISC_SOURCE, ExpectedDisc
from app.db.schemas.editions import ComponentWrite


def expected_disc_records(item_id: int):
    return select(DetailRecord).join(CatalogSource, DetailRecord.source_id == CatalogSource.id).where(
        DetailRecord.item_id == item_id, DetailRecord.component_id.is_not(None),
        DetailRecord.kind == "disc", DetailRecord.status == "accepted",
        CatalogSource.method == "manual", CatalogSource.locator == EXPECTED_DISC_SOURCE,
    )


def save_expected_disc(session: Session, item_id: int, draft: ComponentWrite,
                       current: DetailRecord | None) -> UUID | None:
    """Apply a field patch and return the source ID to clean up if the record was cleared."""
    facts = ExpectedDisc.model_validate_json(current.data_json) if current else ExpectedDisc()
    fields = facts.model_dump(exclude_none=True)
    if draft.expected_disc is None:
        fields.clear()
    else:
        fields.update(draft.expected_disc.model_dump(exclude_unset=True))
    updated = ExpectedDisc.model_validate(fields)
    if updated == facts:
        return None
    if updated == ExpectedDisc():
        if current is not None:
            session.delete(current)
            return current.source_id
        return None
    data_json = updated.model_dump_json(exclude_none=True)
    if current:
        current.data_json = data_json
        current.recorded_at = datetime.now(timezone.utc)
    else:
        source = CatalogSource(id=uuid4(), item_id=item_id, method="manual", locator=EXPECTED_DISC_SOURCE)
        session.add(source)
        session.flush()
        session.add(DetailRecord(
            id=uuid4(), item_id=item_id, component_id=draft.id, source_id=source.id,
            kind="disc", schema_rev=1, status="accepted", data_json=data_json, recorded_at=datetime.now(timezone.utc),
        ))
    return None
