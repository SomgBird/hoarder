"""Manual GBA header observations scoped to a cartridge in one copy."""
from datetime import datetime, timezone
import json
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models import VideoGame
from app.db.models.catalog import CatalogSource, Component, DetailRecord
from app.db.schemas.inventory import GbaHeader, InventoryRead, InventoryWrite
from app.errors import ConflictError, InvalidReferenceError


def _headers(session: Session, item_id: int, inventory_id: UUID | None = None):
    query = select(DetailRecord).where(
        DetailRecord.item_id == item_id, DetailRecord.inventory_id.is_not(None),
        DetailRecord.kind == "game_header", DetailRecord.status == "accepted",
    )
    if inventory_id is not None:
        query = query.where(DetailRecord.inventory_id == inventory_id)
    for record in session.exec(query.order_by(DetailRecord.id)):
        facts = json.loads(record.data_json)
        if (facts.get("family") or "").casefold() not in {"gba", "game boy advance"}:
            continue
        if facts.get("game_code") is not None or facts.get("revision") is not None:
            yield record, facts, GbaHeader(game_code=facts.get("game_code"), revision=facts.get("revision"))


def read_headers(session: Session, item_id: int, lines: dict[UUID, InventoryRead]) -> None:
    if not lines:
        return
    for record, _, header in _headers(session, item_id):
        readings = lines[record.inventory_id].gba_headers
        if header not in readings:
            readings.append(header)


def replace_header(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    current = list(_headers(session, item_id, line.id))
    header = line.gba_header
    if header is not None:
        game = session.get(VideoGame, item_id)
        platform = game.game_platform if game else None
        part = session.get(Component, line.component_id) if line.component_id else None
        if (not platform or platform.name.strip().casefold() not in {"gba", "game boy advance"}
                or not part or part.kind.strip().casefold() not in {"cartridge", "game"}
                or line.state in {"unknown", "missing"}):
            raise InvalidReferenceError("inventory", str(line.id), "Select an observed GBA cartridge.")

    if current and all(value == header for _, _, value in current):
        return
    if any(value != current[0][2] for _, _, value in current):
        raise ConflictError("Conflicting GBA headers must be reviewed before editing.")
    for record, facts, _ in current:
        record.status = "superseded"
        # Keep any additional header facts accepted with the original source.
        remaining = {key: value for key, value in facts.items() if key not in {"game_code", "revision"}}
        if any(value is not None for key, value in remaining.items() if key != "family"):
            session.add(DetailRecord(
                id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=line.id,
                source_id=record.source_id, recorded_at=record.recorded_at, kind="game_header",
                schema_rev=1, status="accepted", data_json=json.dumps(remaining, ensure_ascii=False, separators=(",", ":")),
            ))
    if header is not None:
        source = CatalogSource(id=uuid4(), item_id=item_id, method="manual")
        session.add(source)
        session.add(DetailRecord(
            id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=line.id,
            source_id=source.id, recorded_at=datetime.now(timezone.utc), kind="game_header",
            schema_rev=1, status="accepted", data_json=json.dumps({"family": "GBA", **header.model_dump(exclude_none=True)}),
        ))
