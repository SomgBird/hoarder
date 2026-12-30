"""Persist manual service events and load them for copy details."""
from datetime import datetime, timezone
import json
from uuid import uuid4

from sqlmodel import Session, select

from app.db.models.catalog import CatalogSource, CopyComponent, DetailRecord
from app.db.schemas.service_events import ServiceEventRead, ServiceEventWrite
from app.errors import ConflictError, InvalidReferenceError


def append_service_events(
    session: Session, item_id: int, copy_id: int, drafts: list[ServiceEventWrite],
) -> None:
    ids = {draft.id for draft in drafts}
    if len(ids) != len(drafts):
        raise ConflictError("Each service event needs a distinct ID.", code="duplicate_service_event")

    existing = select(DetailRecord).where(DetailRecord.id.in_(ids))
    saved = {row.id: row for row in session.exec(existing)}
    parts = select(CopyComponent.id).where(CopyComponent.item_id == item_id, CopyComponent.copy_id == copy_id)
    inventory_ids = set(session.exec(parts))
    for draft in drafts:
        data = draft.data.model_dump(exclude_none=True)
        previous = saved.get(draft.id)
        if previous is not None:
            if (
                previous.item_id != item_id or previous.copy_id != copy_id
                or previous.inventory_id != draft.inventory_id or previous.kind != draft.kind
                or previous.schema_rev != draft.schema_rev or previous.status != "accepted"
                or json.loads(previous.data_json) != data
            ):
                raise ConflictError("This service event ID is already in use.", code="service_event_conflict")
            continue
        if draft.inventory_id is not None and draft.inventory_id not in inventory_ids:
            raise InvalidReferenceError("copy_component", str(draft.inventory_id))
        source = CatalogSource(id=uuid4(), item_id=item_id, method="manual")
        session.add(source)
        session.add(DetailRecord(
            id=draft.id, item_id=item_id, copy_id=copy_id, inventory_id=draft.inventory_id,
            source_id=source.id, kind=draft.kind, schema_rev=draft.schema_rev,
            data_json=draft.data.model_dump_json(exclude_none=True), status="accepted",
            recorded_at=datetime.now(timezone.utc),
        ))


def read_service_events(session: Session, item_id: int):
    events = select(DetailRecord).where(
        DetailRecord.item_id == item_id, DetailRecord.copy_id.is_not(None),
        DetailRecord.kind == "service", DetailRecord.status == "accepted",
    ).order_by(DetailRecord.recorded_at, DetailRecord.id)
    for event in session.exec(events):
        # SQLite stores the UTC timestamp without its offset.
        recorded_at = event.recorded_at
        if recorded_at.tzinfo is None:
            recorded_at = recorded_at.replace(tzinfo=timezone.utc)
        yield event.copy_id, ServiceEventRead(
            id=event.id, inventory_id=event.inventory_id, data=json.loads(event.data_json),
            source_id=event.source_id, recorded_at=recorded_at,
        )
