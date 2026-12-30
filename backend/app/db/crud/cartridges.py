"""GBA headers, board revisions and case stamps scoped to a cartridge in one copy."""
from datetime import datetime, timezone
import json
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models import VideoGame
from app.db.models.catalog import CatalogIdentifier, CatalogSource, Component, DetailRecord
from app.db.schemas.inventory import GbaHeader, InventoryRead, InventoryWrite
from app.errors import ConflictError, InvalidReferenceError


def _details(session: Session, item_id: int, kind: str, inventory_id: UUID | None = None):
    query = select(DetailRecord).where(
        DetailRecord.item_id == item_id, DetailRecord.inventory_id.is_not(None),
        DetailRecord.kind == kind, DetailRecord.status == "accepted",
    )
    if inventory_id is not None:
        query = query.where(DetailRecord.inventory_id == inventory_id)
    for record in session.exec(query.order_by(DetailRecord.id)):
        yield record, json.loads(record.data_json)


def _headers(session: Session, item_id: int, inventory_id: UUID | None = None):
    for record, facts in _details(session, item_id, "game_header", inventory_id):
        if (facts.get("family") or "").casefold() not in {"gba", "game boy advance"}:
            continue
        if facts.get("game_code") is not None or facts.get("revision") is not None:
            yield record, facts, GbaHeader(game_code=facts.get("game_code"), revision=facts.get("revision"))


def _case_stamps(item_id: int):
    return select(CatalogIdentifier).where(
        CatalogIdentifier.item_id == item_id, CatalogIdentifier.inventory_id.is_not(None),
        CatalogIdentifier.scheme == "stamp", CatalogIdentifier.location == "case",
    ).order_by(CatalogIdentifier.id)


def read_cartridges(session: Session, item_id: int, lines: dict[UUID, InventoryRead]) -> None:
    if not lines:
        return
    for record, facts in _details(session, item_id, "board_part"):
        revision = facts.get("pcb_revision")
        revisions = lines[record.inventory_id].pcb_revisions
        if revision is not None and revision not in revisions:
            revisions.append(revision)
    for stamp in session.exec(_case_stamps(item_id)):
        lines[stamp.inventory_id].case_stamps.append(stamp.value)
    for record, _, header in _headers(session, item_id):
        readings = lines[record.inventory_id].gba_headers
        if header not in readings:
            readings.append(header)


def update_cartridge(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    if line.gba_header is not None or line.case_stamp is not None or line.pcb_revision is not None:
        game = session.get(VideoGame, item_id)
        platform = game.game_platform if game else None
        part = session.get(Component, line.component_id) if line.component_id else None
        if (not platform or platform.name.strip().casefold() not in {"gba", "game boy advance"}
                or not part or part.kind.strip().casefold() not in {"cartridge", "game"}
                or line.state in {"unknown", "missing"}):
            raise InvalidReferenceError("inventory", str(line.id), "Select an observed GBA cartridge.")

    if "pcb_revision" in line.model_fields_set:
        _replace_board_revision(session, item_id, copy_id, line)
    if "case_stamp" in line.model_fields_set:
        _replace_stamp(session, item_id, copy_id, line)
    if "gba_header" in line.model_fields_set:
        _replace_header(session, item_id, copy_id, line)


def _replace_stamp(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    stamps = session.exec(_case_stamps(item_id).where(CatalogIdentifier.inventory_id == line.id)).all()
    if len(stamps) > 1:
        raise ConflictError("Review multiple case stamps before editing.")
    if stamps:
        if line.case_stamp is None:
            session.delete(stamps[0])
        else:
            stamps[0].value = line.case_stamp
    elif line.case_stamp is not None:
        source = CatalogSource(id=uuid4(), item_id=item_id, method="inspection")
        session.add(source)
        session.flush()
        session.add(CatalogIdentifier(
            id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=line.id, source_id=source.id,
            scheme="stamp", location="case", value=line.case_stamp,
        ))


def _replace_header(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    current = list(_headers(session, item_id, line.id))
    header = line.gba_header
    if current and all(value == header for _, _, value in current):
        return
    if any(value != current[0][2] for _, _, value in current):
        raise ConflictError("Conflicting GBA headers must be reviewed before editing.")
    for record, facts, _ in current:
        _supersede(session, record, facts, {"game_code", "revision"}, context={"family"})
    if header is not None:
        _add_detail(session, item_id, copy_id, line.id, "game_header", "manual",
                    {"family": "GBA", **header.model_dump(exclude_none=True)})


def _replace_board_revision(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    current = [(record, facts) for record, facts in _details(session, item_id, "board_part", line.id)
               if facts.get("pcb_revision") is not None]
    revisions = {facts["pcb_revision"] for _, facts in current}
    if len(revisions) > 1:
        raise ConflictError("Review conflicting PCB revisions before editing.")
    if line.pcb_revision in revisions:
        return
    for record, facts in current:
        _supersede(session, record, facts, {"pcb_revision"})
    if line.pcb_revision is not None:
        _add_detail(session, item_id, copy_id, line.id, "board_part", "inspection",
                    {"pcb_revision": line.pcb_revision})


def _supersede(session: Session, record: DetailRecord, facts: dict, fields: set[str],
               *, context: set[str] | None = None) -> None:
    record.status = "superseded"
    # Other observations in the same record keep their original source and timestamp.
    remaining = {key: value for key, value in facts.items() if key not in fields and value is not None}
    if remaining.keys() - (context or set()):
        session.add(DetailRecord(
            id=uuid4(), item_id=record.item_id, copy_id=record.copy_id, inventory_id=record.inventory_id,
            source_id=record.source_id, recorded_at=record.recorded_at, kind=record.kind,
            schema_rev=record.schema_rev, status="accepted",
            data_json=json.dumps(remaining, ensure_ascii=False, separators=(",", ":")),
        ))


def _add_detail(session: Session, item_id: int, copy_id: int, inventory_id: UUID,
                kind: str, method: str, facts: dict) -> None:
    source = CatalogSource(id=uuid4(), item_id=item_id, method=method)
    session.add(source)
    session.add(DetailRecord(
        id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=inventory_id,
        source_id=source.id, recorded_at=datetime.now(timezone.utc), kind=kind,
        schema_rev=1, status="accepted", data_json=json.dumps(facts),
    ))
