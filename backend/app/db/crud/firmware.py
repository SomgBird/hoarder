"""Installed firmware belongs to the whole hardware unit."""
from collections import defaultdict
from datetime import datetime, timezone
import json
from uuid import uuid4

from sqlmodel import Session, select

from app.db.models import OwnedCopy
from app.db.models.catalog import CatalogSource, DetailRecord, Hardware
from app.db.schemas.parts import FirmwareEvidence, FirmwareObservation, FirmwareResolution, OwnedCopyRead
from app.errors import ConflictError, InvalidReferenceError


def _observations(session: Session, item_id: int, copy_id: int | None = None):
    query = select(DetailRecord).where(
        DetailRecord.item_id == item_id, DetailRecord.copy_id.is_not(None),
        DetailRecord.inventory_id.is_(None), DetailRecord.kind == "machine", DetailRecord.status.in_(("accepted", "disputed", "superseded")),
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
        observation = FirmwareObservation(
            id=record.id, value=facts["installed_firmware"], source_id=record.source_id,
        )
        copies[record.copy_id].firmware_evidence.append(FirmwareEvidence(
            **observation.model_dump(), status=record.status,
        ))
        if record.status == "accepted":
            observations[record.copy_id].append(observation)
    for copy_id, entries in observations.items():
        if len({entry.value for entry in entries}) == 1:
            copies[copy_id].installed_firmware = entries[0].value
        else:
            copies[copy_id].firmware_conflicts = entries


def set_firmware(session: Session, copy: OwnedCopy, value: str | None) -> None:
    if session.get(Hardware, copy.item_id) is None:
        raise InvalidReferenceError("hardware", copy.item_id, "Only hardware units have installed firmware.")
    current = [(record, facts) for record, facts in _observations(session, copy.item_id, copy.id)
               if record.status == "accepted"]
    versions = {facts["installed_firmware"] for _, facts in current}
    if len(versions) > 1:
        raise ConflictError("Review conflicting firmware observations before changing the version.")
    if value in versions:
        return
    for record, facts in current:
        _retire_firmware(session, record, facts, "superseded")
    if value is not None:
        source = CatalogSource(id=uuid4(), item_id=copy.item_id, method="manual")
        session.add(source)
        session.add(DetailRecord(
            id=uuid4(), item_id=copy.item_id, copy_id=copy.id, source_id=source.id,
            kind="machine", schema_rev=1, status="accepted", recorded_at=datetime.now(timezone.utc),
            data_json=json.dumps({"installed_firmware": value}),
        ))


def _retire_firmware(session: Session, record: DetailRecord, facts: dict, status: str) -> None:
    # Status applies to a whole record. Keep other machine facts accepted with their original provenance.
    version = facts.pop("installed_firmware")
    if any(fact is not None for fact in facts.values()):
        session.add(DetailRecord(
            id=uuid4(), item_id=record.item_id, copy_id=record.copy_id, source_id=record.source_id,
            kind="machine", schema_rev=record.schema_rev, status="accepted", recorded_at=record.recorded_at,
            data_json=json.dumps(facts, ensure_ascii=False, separators=(",", ":")),
        ))
        record.data_json = json.dumps({"installed_firmware": version})
    record.status = status


def resolve_firmware(session: Session, copy: OwnedCopy, resolution: FirmwareResolution) -> None:
    rows = {record.id: (record, facts) for record, facts in _observations(session, copy.item_id, copy.id)}
    reviewed = {entry.id: entry for entry in resolution.reviewed}
    versions = {entry.value for entry in resolution.reviewed}
    if len(reviewed) != len(resolution.reviewed) or len(versions) < 2 or resolution.chosen not in versions:
        raise ConflictError("Choose one of the conflicting firmware versions.")
    stale = ConflictError("Firmware evidence changed. Reopen the copy and review the versions again.")
    for entry in reviewed.values():
        if entry.id not in rows:
            raise stale
        record, facts = rows[entry.id]
        if record.source_id != entry.source_id or facts["installed_firmware"] != entry.value:
            raise stale
    accepted = {key for key, (record, _) in rows.items() if record.status == "accepted"}
    selected = {entry.id for entry in reviewed.values() if entry.value == resolution.chosen}
    alternatives = reviewed.keys() - selected
    if accepted == selected and all(rows[key][0].status == "disputed" for key in alternatives):
        return  # A PUT retry after the original response was lost.
    if accepted != reviewed.keys():
        raise stale
    for key in alternatives:
        record, facts = rows[key]
        _retire_firmware(session, record, facts, "disputed")
