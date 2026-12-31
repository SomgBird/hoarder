"""GBA observations scoped to a cartridge in one copy."""
from datetime import datetime, timezone
import json
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models import VideoGame
from app.db.models.catalog import CatalogIdentifier, CatalogSource, Component, DetailRecord
from app.db.schemas.inventory import GbaHeader, InventoryRead, InventoryWrite, SaveMemoryReportRead
from app.errors import ConflictError, InvalidReferenceError


BOARD_FIELDS = {"pcb_revision": "PCB revisions", "panel_position": "panel positions"}
PART_MARKING_FUNCTIONS = {
    "rom_marking": "ROM", "flash_marking": "flash", "rtc_marking": "RTC", "battery_marking": "battery",
}
PRINTED_IDENTIFIERS = {
    "case_stamp": ("stamp", "case", "case stamps"),
    "label_product_code": ("product", "front_label", "label product codes"),
}
CARTRIDGE_FIELDS = {"gba_header", "save_memory_report", *PRINTED_IDENTIFIERS, *BOARD_FIELDS, *PART_MARKING_FUNCTIONS}


def _detail_filters(item_id: int, kind: str, inventory_id: UUID | None):
    filters = (
        DetailRecord.item_id == item_id, DetailRecord.inventory_id.is_not(None),
        DetailRecord.kind == kind, DetailRecord.status == "accepted",
    )
    return filters if inventory_id is None else (*filters, DetailRecord.inventory_id == inventory_id)


def _details(session: Session, item_id: int, kind: str, inventory_id: UUID | None = None):
    query = select(DetailRecord).where(*_detail_filters(item_id, kind, inventory_id)).order_by(DetailRecord.id)
    for record in session.exec(query):
        yield record, json.loads(record.data_json)


def _save_memory_reports(session: Session, item_id: int, inventory_id: UUID | None = None):
    query = (
        select(DetailRecord, CatalogSource.locator)
        .outerjoin(CatalogSource, DetailRecord.source_id == CatalogSource.id)
        .where(*_detail_filters(item_id, "file_report", inventory_id))
        .order_by(DetailRecord.id)
    )
    for record, source in session.exec(query):
        facts = json.loads(record.data_json)
        if facts.get("save_type") is not None:
            yield record, facts, SaveMemoryReportRead(technology=facts["save_type"], source=source)


def _headers(session: Session, item_id: int, inventory_id: UUID | None = None):
    for record, facts in _details(session, item_id, "game_header", inventory_id):
        if (facts.get("family") or "").casefold() not in {"gba", "game boy advance"}:
            continue
        if facts.get("game_code") is not None or facts.get("revision") is not None:
            yield record, facts, GbaHeader(game_code=facts.get("game_code"), revision=facts.get("revision"))


def _printed_identifiers(item_id: int, field: str):
    scheme, location, _ = PRINTED_IDENTIFIERS[field]
    return select(CatalogIdentifier).where(
        CatalogIdentifier.item_id == item_id, CatalogIdentifier.inventory_id.is_not(None),
        CatalogIdentifier.scheme == scheme, CatalogIdentifier.location == location,
    ).order_by(CatalogIdentifier.id)


def _board_values(facts: dict) -> dict[str, str]:
    values = {field: facts[field] for field in BOARD_FIELDS if facts.get(field) is not None}
    function = (facts.get("function") or "").strip().casefold()
    for field, part_function in PART_MARKING_FUNCTIONS.items():
        if function == part_function.casefold() and facts.get("marking") is not None:
            values[field] = facts["marking"]
    return values


def read_cartridges(session: Session, item_id: int, lines: dict[UUID, InventoryRead]) -> None:
    if not lines:
        return
    for record, facts in _details(session, item_id, "board_part"):
        line = lines[record.inventory_id]
        readings = {
            "pcb_revision": line.pcb_revisions, "panel_position": line.panel_positions,
            "rom_marking": line.rom_markings, "flash_marking": line.flash_markings,
            "rtc_marking": line.rtc_markings, "battery_marking": line.battery_markings,
        }
        for field, value in _board_values(facts).items():
            if value not in readings[field]:
                readings[field].append(value)
    for stamp in session.exec(_printed_identifiers(item_id, "case_stamp")):
        lines[stamp.inventory_id].case_stamps.append(stamp.value)
    for label in session.exec(_printed_identifiers(item_id, "label_product_code")):
        lines[label.inventory_id].label_product_codes.append(label.value)
    for record, _, header in _headers(session, item_id):
        readings = lines[record.inventory_id].gba_headers
        if header not in readings:
            readings.append(header)
    for record, _, report in _save_memory_reports(session, item_id):
        reports = lines[record.inventory_id].save_memory_reports
        if report not in reports:
            reports.append(report)


def update_cartridge(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    board = line.model_dump(include=BOARD_FIELDS.keys() | PART_MARKING_FUNCTIONS.keys(), exclude_unset=True)
    printed = line.model_dump(include=PRINTED_IDENTIFIERS.keys(), exclude_unset=True)
    if line.gba_header is not None or line.save_memory_report is not None or any(printed.values()) or any(board.values()):
        game = session.get(VideoGame, item_id)
        platform = game.game_platform if game else None
        part = session.get(Component, line.component_id) if line.component_id else None
        if (not platform or platform.name.strip().casefold() not in {"gba", "game boy advance"}
                or not part or part.kind.strip().casefold() not in {"cartridge", "game"}
                or line.state in {"unknown", "missing"}):
            raise InvalidReferenceError("inventory", str(line.id), "Select an observed GBA cartridge.")

    if board:
        _replace_board_markings(session, item_id, copy_id, line.id, board)
    for field, value in printed.items():
        _replace_printed_identifier(session, item_id, copy_id, line.id, field=field, value=value)
    if "gba_header" in line.model_fields_set:
        _replace_header(session, item_id, copy_id, line)
    if "save_memory_report" in line.model_fields_set:
        _replace_save_memory_report(session, item_id, copy_id, line)


def _replace_printed_identifier(session: Session, item_id: int, copy_id: int, inventory_id: UUID,
                                *, field: str, value: str | None) -> None:
    scheme, location, label = PRINTED_IDENTIFIERS[field]
    query = _printed_identifiers(item_id, field).where(CatalogIdentifier.inventory_id == inventory_id)
    current = session.exec(query).all()
    if len(current) > 1:
        raise ConflictError(f"Review multiple {label} before editing.")
    if current:
        if value is None:
            session.delete(current[0])
        else:
            current[0].value = value
    elif value is not None:
        source = CatalogSource(id=uuid4(), item_id=item_id, method="inspection")
        session.add(source)
        session.flush()
        session.add(CatalogIdentifier(
            id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=inventory_id, source_id=source.id,
            scheme=scheme, location=location, value=value,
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


def _replace_save_memory_report(session: Session, item_id: int, copy_id: int, line: InventoryWrite) -> None:
    current = list(_save_memory_reports(session, item_id, line.id))
    draft = line.save_memory_report
    report = SaveMemoryReportRead(**draft.model_dump()) if draft is not None else None
    if current and all(value == report for _, _, value in current):
        return
    if any(value != current[0][2] for _, _, value in current):
        raise ConflictError("Review multiple save memory reports before editing.")
    for record, facts, _ in current:
        _supersede(session, record, facts, {"save_type"}, context={"scope"})
    if report is not None:
        _add_detail(session, item_id, copy_id, line.id, "file_report", "report",
                    {"scope": "file", "save_type": report.technology}, source_locator=report.source)


def _replace_board_markings(session: Session, item_id: int, copy_id: int, inventory_id: UUID,
                            requested: dict[str, str | None]) -> None:
    current = [(record, facts, _board_values(facts))
               for record, facts in _details(session, item_id, "board_part", inventory_id)]
    changes = {}
    for field, value in requested.items():
        readings = {values[field] for _, _, values in current if field in values}
        if len(readings) > 1:
            label = BOARD_FIELDS[field] if field in BOARD_FIELDS else f"{PART_MARKING_FUNCTIONS[field]} markings"
            raise ConflictError(f"Review conflicting {label} before editing.")
        if value != next(iter(readings), None):
            changes[field] = value

    # A single inspection may contain board and part facts. Retire each affected record just once.
    for record, facts, values in current:
        affected = values.keys() & changes.keys()
        if not affected:
            continue
        fields = affected & BOARD_FIELDS.keys()
        if affected & PART_MARKING_FUNCTIONS.keys():
            fields.add("marking")
        _supersede(session, record, facts, fields, context={"function"})

    for field, part_function in PART_MARKING_FUNCTIONS.items():
        if changes.get(field) is not None:
            _add_detail(session, item_id, copy_id, inventory_id, "board_part", "inspection",
                        {"function": part_function, "marking": changes[field]})
    additions = {field: value for field, value in changes.items() if field in BOARD_FIELDS and value is not None}
    if additions:
        _add_detail(session, item_id, copy_id, inventory_id, "board_part", "inspection", additions)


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
                kind: str, method: str, facts: dict, *, source_locator: str | None = None) -> None:
    source = CatalogSource(id=uuid4(), item_id=item_id, method=method, locator=source_locator)
    session.add(source)
    session.add(DetailRecord(
        id=uuid4(), item_id=item_id, copy_id=copy_id, inventory_id=inventory_id,
        source_id=source.id, recorded_at=datetime.now(timezone.utc), kind=kind,
        schema_rev=1, status="accepted", data_json=json.dumps(facts),
    ))
