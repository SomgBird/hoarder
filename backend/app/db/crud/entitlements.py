"""Read and edit the entitlement recorded for a whole game copy."""
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models import OwnedCopy
from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas.catalog import DIGITAL_ENTITLEMENT_SOURCE, DigitalEntitlement
from app.db.schemas.parts import OwnedCopyRead


def _records(item_id: int):
    return select(DetailRecord).join(CatalogSource, CatalogSource.id == DetailRecord.source_id).where(
        DetailRecord.item_id == item_id, DetailRecord.copy_id.is_not(None), DetailRecord.inventory_id.is_(None),
        DetailRecord.kind == "entitlement", DetailRecord.status == "accepted",
        CatalogSource.method == "manual", CatalogSource.locator == DIGITAL_ENTITLEMENT_SOURCE,
    )


def read_entitlements(session: Session, item_id: int, copies: dict[int, OwnedCopyRead]) -> None:
    for record in session.exec(_records(item_id)):
        copies[record.copy_id].digital_entitlement = DigitalEntitlement.model_validate_json(record.data_json)


def save_entitlement(session: Session, copy: OwnedCopy, draft: DigitalEntitlement | None) -> UUID | None:
    record = session.exec(_records(copy.item_id).where(DetailRecord.copy_id == copy.id)).one_or_none()
    previous = DigitalEntitlement.model_validate_json(record.data_json) if record else DigitalEntitlement()
    details = DigitalEntitlement() if draft is None else DigitalEntitlement.model_validate({
        **previous.model_dump(), **draft.model_dump(exclude_unset=True),
    })
    if details == previous:
        return None
    if details.license is None and details.expiry is None:
        session.delete(record)
        return record.source_id

    data = details.model_dump_json(exclude_none=True)
    recorded_at = datetime.now(timezone.utc)
    if record is not None:
        record.data_json = data
        record.recorded_at = recorded_at
    else:
        source = CatalogSource(id=uuid4(), item_id=copy.item_id, method="manual", locator=DIGITAL_ENTITLEMENT_SOURCE)
        session.add(source)
        session.add(DetailRecord(
            id=uuid4(), item_id=copy.item_id, copy_id=copy.id, source_id=source.id,
            kind="entitlement", schema_rev=1, status="accepted", data_json=data, recorded_at=recorded_at,
        ))
    return None
