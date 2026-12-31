"""Read and edit digital facts recorded for a whole game copy."""
from datetime import datetime, timezone
from uuid import UUID, uuid4

from sqlalchemy import tuple_
from sqlmodel import Session, select

from app.db.models import OwnedCopy
from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas.catalog import (
    DIGITAL_COPY_EVIDENCE_PROFILES, DIGITAL_COPY_EVIDENCE_SOURCE, DIGITAL_COPY_PROFILES, DIGITAL_ENTITLEMENT_SOURCE,
    DigitalCopyEvidence, DigitalCopyFileReport, DigitalEntitlement,
)
from app.db.schemas.parts import OwnedCopyRead, OwnedCopyWrite
from app.errors import InvalidReferenceError


DIGITAL_COPY_FIELDS = {"digital_entitlement", "digital_evidence"}


def _records(item_id: int):
    return select(DetailRecord, CatalogSource.locator).join(CatalogSource, CatalogSource.id == DetailRecord.source_id).where(
        DetailRecord.item_id == item_id, DetailRecord.copy_id.is_not(None), DetailRecord.inventory_id.is_(None),
        DetailRecord.status == "accepted", CatalogSource.method == "manual",
        tuple_(CatalogSource.locator, DetailRecord.kind).in_(list(DIGITAL_COPY_PROFILES)),
    )


def read_digital_copies(session: Session, item_id: int, copies: dict[int, OwnedCopyRead]) -> None:
    for record, locator in session.exec(_records(item_id)):
        copy = copies[record.copy_id]
        details = DIGITAL_COPY_PROFILES[locator, record.kind].model_validate_json(record.data_json)
        if record.kind == "entitlement":
            entitlement = copy.digital_entitlement or DigitalEntitlement()
            copy.digital_entitlement = entitlement.model_copy(update=details.model_dump(exclude_none=True))
        else:
            if copy.digital_evidence is None:
                copy.digital_evidence = DigitalCopyEvidence()
            setattr(copy.digital_evidence, record.kind, details)


def save_digital_copy(session: Session, copy: OwnedCopy, payload: OwnedCopyWrite) -> set[UUID]:
    changes = {}
    if "digital_entitlement" in payload.model_fields_set:
        access = payload.digital_entitlement
        for source in (DIGITAL_ENTITLEMENT_SOURCE, DIGITAL_COPY_EVIDENCE_SOURCE):
            key = (source, "entitlement")
            # Older readers validate the original license and expiry record with a closed schema.
            changes[key] = None if access is None else access.model_dump(
                include=set(DIGITAL_COPY_PROFILES[key].model_fields), exclude_unset=True,
            )
    if "digital_evidence" in payload.model_fields_set:
        draft = payload.digital_evidence
        for kind in DIGITAL_COPY_EVIDENCE_PROFILES:
            if draft is None or kind in draft.model_fields_set:
                field = None if draft is None else getattr(draft, kind)
                changes[DIGITAL_COPY_EVIDENCE_SOURCE, kind] = None if field is None else field.model_dump(exclude_unset=True)
    records = {(locator, record.kind): record for record, locator in session.exec(
        _records(copy.item_id).where(DetailRecord.copy_id == copy.id)
    )}
    removed_sources = set()
    for (locator, kind), draft in changes.items():
        profile = DIGITAL_COPY_PROFILES[locator, kind]
        record = records.get((locator, kind))
        previous = profile.model_validate_json(record.data_json) if record else profile()
        details = profile() if draft is None else profile.model_validate({
            **previous.model_dump(), **draft,
        })
        if isinstance(details, DigitalCopyFileReport) and not details.has_complete_digest():
            raise InvalidReferenceError("copy", copy.id, "Enter both the digest algorithm and file digest, or clear both.")
        if details == previous:
            continue
        if record is not None and not details.model_dump(exclude_none=True):
            session.delete(record)
            removed_sources.add(record.source_id)
        else:
            _store_record(session, copy, locator=locator, kind=kind, record=record,
                          data=details.model_dump_json(exclude_none=True))
    return removed_sources


def _store_record(session: Session, copy: OwnedCopy, *, locator: str, kind: str,
                  record: DetailRecord | None, data: str) -> None:
    recorded_at = datetime.now(timezone.utc)
    if record is not None:
        record.data_json = data
        record.recorded_at = recorded_at
        return
    source = CatalogSource(id=uuid4(), item_id=copy.item_id, method="manual", locator=locator)
    session.add(source)
    session.add(DetailRecord(
        id=uuid4(), item_id=copy.item_id, copy_id=copy.id, source_id=source.id,
        kind=kind, schema_rev=1, status="accepted", data_json=data, recorded_at=recorded_at,
    ))
