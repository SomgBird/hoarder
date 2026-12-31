"""Read and edit a game's shared digital release details and public identifiers."""
from datetime import datetime, timezone
from uuid import uuid4

from sqlmodel import Session, select

from app.db.models.catalog import CatalogIdentifier, CatalogSource, DetailRecord
from app.db.schemas.catalog import (
    DIGITAL_RELEASE_ID_SCHEMES, DIGITAL_RELEASE_SOURCE, DigitalRelease, DigitalReleaseDetails,
)

from .copies import remove_unused_sources


def release_records(model, item_id: int):
    return select(model).join(CatalogSource, CatalogSource.id == model.source_id).where(
        model.item_id == item_id, model.component_id.is_(None), model.copy_id.is_(None),
        CatalogSource.method == "manual", CatalogSource.locator == DIGITAL_RELEASE_SOURCE,
    )


def load_digital_release(session: Session, item_id: int):
    details = session.exec(release_records(DetailRecord, item_id).where(
        DetailRecord.kind == "digital", DetailRecord.status == "accepted",
    )).one_or_none()
    identifiers = session.exec(release_records(CatalogIdentifier, item_id).where(
        CatalogIdentifier.scheme.in_(DIGITAL_RELEASE_ID_SCHEMES.values()),
    ))
    return details, {identifier.scheme: identifier for identifier in identifiers}


def read_release_details(record: DetailRecord | None) -> dict:
    if record is None:
        return {}
    return DigitalReleaseDetails.model_validate_json(record.data_json).model_dump(exclude_none=True)


def read_digital_release(session: Session, item_id: int) -> DigitalRelease | None:
    details, identifiers = load_digital_release(session, item_id)
    fields = read_release_details(details)
    fields.update({
        field: identifiers[scheme].value
        for field, scheme in DIGITAL_RELEASE_ID_SCHEMES.items() if scheme in identifiers
    })
    return DigitalRelease.model_validate(fields) if fields else None


def save_digital_release(session: Session, item_id: int, draft: DigitalRelease | None) -> None:
    changes = draft.model_dump(exclude_unset=True) if draft is not None else DigitalRelease().model_dump()
    if not changes:
        return
    details, identifiers = load_digital_release(session, item_id)
    removed_sources = set()
    detail_changes = {field: changes[field] for field in DigitalReleaseDetails.model_fields.keys() & changes.keys()}
    if detail_changes:
        previous = read_release_details(details)
        updated = {**previous, **detail_changes}
        updated = {field: value for field, value in updated.items() if value is not None}
        if updated != previous:
            if updated:
                save_release_details(session, item_id, details, DigitalReleaseDetails.model_validate(updated))
            elif details is not None:
                removed_sources.add(details.source_id)
                session.delete(details)

    for field, scheme in DIGITAL_RELEASE_ID_SCHEMES.items():
        if field not in changes:
            continue
        value = changes[field]
        identifier = identifiers.get(scheme)
        if value is not None:
            if identifier is None:
                session.add(CatalogIdentifier(
                    id=uuid4(), item_id=item_id, source_id=add_source(session, item_id), scheme=scheme, value=value,
                ))
            else:
                identifier.value = value
        elif identifier is not None:
            removed_sources.add(identifier.source_id)
            session.delete(identifier)
    if removed_sources:
        session.flush()
        remove_unused_sources(session, item_id, source_ids=removed_sources)


def save_release_details(session: Session, item_id: int, record: DetailRecord | None,
                         details: DigitalReleaseDetails) -> None:
    data = details.model_dump_json(exclude_none=True)
    recorded_at = datetime.now(timezone.utc)
    if record is None:
        session.add(DetailRecord(
            id=uuid4(), item_id=item_id, source_id=add_source(session, item_id),
            kind="digital", schema_rev=1, status="accepted", data_json=data, recorded_at=recorded_at,
        ))
    else:
        record.data_json = data
        record.recorded_at = recorded_at


def add_source(session: Session, item_id: int):
    source = CatalogSource(id=uuid4(), item_id=item_id, method="manual", locator=DIGITAL_RELEASE_SOURCE)
    session.add(source)
    session.flush()
    return source.id
