"""Installed firmware belongs to the whole hardware unit."""
from collections import defaultdict
from datetime import datetime, timezone
import json
from uuid import uuid4

from sqlmodel import Session, select

from app.db.models import OwnedCopy
from app.db.models.catalog import CatalogSource, DetailRecord, Hardware
from app.db.schemas.parts import FirmwareObservation, OwnedCopyRead
from app.errors import ConflictError, InvalidReferenceError


def _observations(session: Session, item_id: int, copy_id: int | None = None):
    query = select(DetailRecord).where(
        DetailRecord.item_id == item_id, DetailRecord.copy_id.is_not(None),
        DetailRecord.inventory_id.is_(None), DetailRecord.kind == "machine", DetailRecord.status == "accepted",
    )
    if copy_id is not None:
        query = query.where(DetailRecord.copy_id == copy_id)
    for record in session.exec(query.order_by(DetailRecord.id)):
        facts = json.loads(record.data_json)
        if facts.get("installed_firmware") is not None:
            yield record, facts


def read_firmware(session: Session, item_id: int, copies: dict[int, OwnedCopyRead]) -> None:
    observations = defaultdict(list)
    for record, facts in _observations(session, item_id):
        observations[record.copy_id].append(FirmwareObservation(
            value=facts["installed_firmware"], source_id=record.source_id,
        ))
    for copy_id, entries in observations.items():
        if len({entry.value for entry in entries}) == 1:
            copies[copy_id].installed_firmware = entries[0].value
        else:
            copies[copy_id].firmware_conflicts = entries


def set_firmware(session: Session, copy: OwnedCopy, value: str | None) -> None:
    if session.get(Hardware, copy.item_id) is None:
        raise InvalidReferenceError("hardware", copy.item_id, "Only hardware units have installed firmware.")
    current = list(_observations(session, copy.item_id, copy.id))
    versions = {facts["installed_firmware"] for _, facts in current}
    if len(versions) > 1:
        raise ConflictError("Review conflicting firmware observations before changing the version.")
    if value in versions:
        return
    for record, facts in current:
        # Keep unrelated facts accepted under their original source.
        del facts["installed_firmware"]
        if any(fact is not None for fact in facts.values()):
            record.data_json = json.dumps(facts, ensure_ascii=False, separators=(",", ":"))
        else:
            record.status = "superseded"
    if value is not None:
        source = CatalogSource(id=uuid4(), item_id=copy.item_id, method="manual")
        session.add(source)
        session.add(DetailRecord(
            id=uuid4(), item_id=copy.item_id, copy_id=copy.id, source_id=source.id,
            kind="machine", schema_rev=1, status="accepted", recorded_at=datetime.now(timezone.utc),
            data_json=json.dumps({"installed_firmware": value}),
        ))
