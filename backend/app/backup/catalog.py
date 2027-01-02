"""Check catalog semantics after SQLite verifies the schema and composite foreign keys."""
from datetime import datetime
import json

from pydantic import TypeAdapter

from app.backup.archive import InvalidBackup, unique_object
from app.db.schemas.catalog import (
    DIGITAL_COPY_EVIDENCE_SOURCE, DIGITAL_COPY_PROFILES, DIGITAL_ENTITLEMENT_SOURCE, DIGITAL_RELEASE_ID_SCHEMES,
    DIGITAL_RELEASE_SOURCE, EXPECTED_DISC_SOURCE, EXPECTED_PART_PROFILES, MAX_DISC_RING_MARKS,
    OBSERVED_DISC_PROFILES, OBSERVED_DISC_SOURCE,
    DigitalCopyFileReport, DigitalReleaseDetails, DiscRingMark, PrintedMarking, validate_detail,
)
from app.db.schemas.parts import UnitSerial
from app.names import name_key


def validate_catalog(connection, *, version: int):
    if version >= 7 and connection.execute("""
        SELECT 1 FROM item_edition e
        JOIN item parent ON parent.id=e.parent_id
        JOIN item child ON child.id=e.item_id
        JOIN item_type t ON t.id=child.item_type_id
        LEFT JOIN (
            SELECT id, 'game' AS kind FROM video_game
            UNION ALL SELECT id, 'book' FROM book
            UNION ALL SELECT id, 'film' FROM film
            UNION ALL SELECT id, 'board_game' FROM board_game
            UNION ALL SELECT id, 'journal_issue' FROM journal_issue
            UNION ALL SELECT id, 'figurine' FROM figurine
            UNION ALL SELECT id, 'miniature' FROM miniature
            UNION ALL SELECT id, 'lego_set' FROM lego_set
            UNION ALL SELECT id, 'hardware' FROM hardware
        ) subtype ON subtype.id=child.id AND subtype.kind=t.name
        WHERE parent.item_type_id <> child.item_type_id OR subtype.id IS NULL
            OR e.parent_id IN (SELECT item_id FROM item_edition)
        LIMIT 1
    """).fetchone():
        raise InvalidBackup("An edition must belong directly to an item of the same type.")
    if version == 6 and connection.execute("""
        SELECT 1 FROM game_edition e
        JOIN item i ON i.id IN (e.game_id, e.item_id)
        JOIN item_type t ON t.id=i.item_type_id
        WHERE t.name <> 'game' OR e.game_id IN (SELECT item_id FROM game_edition)
        LIMIT 1
    """).fetchone():
        raise InvalidBackup("An edition must belong directly to a game.")
    if connection.execute("""
        SELECT 1 FROM hardware h JOIN item i ON i.id=h.id JOIN item_type t ON t.id=i.item_type_id
        WHERE t.name <> 'hardware' LIMIT 1
    """).fetchone():
        raise InvalidBackup("A hardware model belongs to another type.")
    if connection.execute("""
        SELECT 1 FROM copy_component c JOIN component p ON p.id=c.component_id
        WHERE (c.state='partial' AND (p.quantity IS NULL OR c.quantity_seen >= p.quantity))
           OR (c.state='present' AND c.quantity_seen < p.quantity) LIMIT 1
    """).fetchone():
        raise InvalidBackup("An inventory count disagrees with its state.")
    if connection.execute("""
        WITH RECURSIVE contents(owner, part) AS (
            SELECT item_id, target_item_id FROM item_relation WHERE kind='bundles'
            UNION
            SELECT c.owner, r.target_item_id FROM contents c
            JOIN item_relation r ON r.item_id=c.part WHERE r.kind='bundles'
        )
        SELECT 1 FROM contents WHERE owner=part LIMIT 1
    """).fetchone():
        raise InvalidBackup("A bundle contains itself.")
    for scheme, in connection.execute("SELECT scheme FROM catalog_identifier WHERE copy_id IS NULL"):
        if not isinstance(scheme, str) or name_key(scheme) in {"serial", "unit_serial", "lot", "matrix", "stamp"}:
            raise InvalidBackup("A copy identifier has no copy.")
    try:
        serial_type = TypeAdapter(UnitSerial)
        units = set()
        for unit, value, hardware, part in connection.execute("""
            SELECT c.copy_id, c.value, h.id, c.inventory_id FROM catalog_identifier c
            LEFT JOIN hardware h ON h.id=c.item_id WHERE c.scheme='unit_serial'
        """):
            if hardware is None or part is not None or unit in units:
                raise InvalidBackup("A unit serial must belong to one distinct hardware copy.")
            serial_type.validate_python(value, strict=True)
            units.add(unit)
        for kind, data, recorded, copy, inventory, item_type in connection.execute("""
            SELECT d.kind, d.data_json, d.recorded_at, d.copy_id, d.inventory_id, t.name
            FROM detail_record d JOIN item i ON i.id=d.item_id JOIN item_type t ON t.id=i.item_type_id
        """):
            if not isinstance(data, str) or not isinstance(recorded, str):
                raise InvalidBackup()
            datetime.fromisoformat(recorded)
            facts = json.loads(data, object_pairs_hook=unique_object)
            validate_detail(kind, facts, item_type=item_type, on_copy=copy is not None,
                            inventory=inventory is not None, legacy_service=version == 3)
        validate_expected_parts(connection)
        validate_digital_releases(connection)
        validate_digital_copies(connection)
        validate_observed_discs(connection)
    except (ValueError, RecursionError) as error:
        raise InvalidBackup("A catalog observation is invalid.") from error


def validate_expected_parts(connection) -> None:
    locators = tuple(EXPECTED_PART_PROFILES.keys() - {EXPECTED_DISC_SOURCE})
    placeholders = ", ".join("?" for _ in locators)
    records = set()
    for component, item_type, locator, kind, data in connection.execute(f"""
        SELECT d.component_id, t.name, s.locator, d.kind, d.data_json FROM detail_record d
        JOIN catalog_source s ON s.id=d.source_id JOIN item i ON i.id=d.item_id
        JOIN item_type t ON t.id=i.item_type_id
        WHERE d.status='accepted' AND s.method='manual'
          AND ((s.locator=? AND d.kind IN ('disc', 'game_build')) OR s.locator IN ({placeholders}))
    """, (EXPECTED_DISC_SOURCE, *locators)):
        owner = (component, locator, kind)
        profile = EXPECTED_PART_PROFILES[locator].get(kind)
        if component is None or owner in records or item_type != "game" or profile is None:
            raise InvalidBackup("An expected part profile must belong to one distinct game component.")
        profile.model_validate_json(data)
        records.add(owner)


def validate_digital_releases(connection) -> None:
    identifiers = set()
    public_id = TypeAdapter(PrintedMarking)
    for item, item_type, copy, component, scheme, value in connection.execute("""
        SELECT c.item_id, t.name, c.copy_id, c.component_id, c.scheme, c.value
        FROM catalog_identifier c JOIN catalog_source s ON s.id=c.source_id
        JOIN item i ON i.id=c.item_id JOIN item_type t ON t.id=i.item_type_id
        WHERE s.method='manual' AND s.locator=?
    """, (DIGITAL_RELEASE_SOURCE,)):
        owner = (item, scheme)
        if (item_type != "game" or copy is not None or component is not None
                or scheme not in DIGITAL_RELEASE_ID_SCHEMES.values() or owner in identifiers):
            raise InvalidBackup("A digital release identifier must belong to one distinct game edition.")
        public_id.validate_python(value, strict=True)
        identifiers.add(owner)
    releases = set()
    for item, item_type, copy, component, data in connection.execute("""
        SELECT d.item_id, t.name, d.copy_id, d.component_id, d.data_json
        FROM detail_record d JOIN catalog_source s ON s.id=d.source_id
        JOIN item i ON i.id=d.item_id JOIN item_type t ON t.id=i.item_type_id
        WHERE d.kind='digital' AND d.status='accepted' AND s.method='manual' AND s.locator=?
    """, (DIGITAL_RELEASE_SOURCE,)):
        if item_type != "game" or copy is not None or component is not None or item in releases:
            raise InvalidBackup("Digital release details must belong to one distinct game edition.")
        DigitalReleaseDetails.model_validate_json(data)
        releases.add(item)


def validate_digital_copies(connection) -> None:
    records = set()
    for copy, component, inventory, item_type, locator, kind, data in connection.execute("""
        SELECT d.copy_id, d.component_id, d.inventory_id, t.name, s.locator, d.kind, d.data_json
        FROM detail_record d JOIN catalog_source s ON s.id=d.source_id
        JOIN item i ON i.id=d.item_id JOIN item_type t ON t.id=i.item_type_id
        WHERE d.status='accepted' AND s.method='manual' AND s.locator IN (?, ?)
    """, (DIGITAL_ENTITLEMENT_SOURCE, DIGITAL_COPY_EVIDENCE_SOURCE)):
        owner = (copy, locator, kind)
        profile = DIGITAL_COPY_PROFILES.get((locator, kind))
        if (copy is None or component is not None or inventory is not None
                or item_type != "game" or profile is None or owner in records):
            raise InvalidBackup("Digital copy details must belong to one distinct game copy per profile.")
        details = profile.model_validate_json(data)
        if isinstance(details, DigitalCopyFileReport) and not details.has_complete_digest():
            raise InvalidBackup("A digital file report has an incomplete digest.")
        records.add(owner)


def validate_observed_discs(connection) -> None:
    locators = tuple(dict.fromkeys(locator for locator, _ in OBSERVED_DISC_PROFILES))
    placeholders = ", ".join("?" for _ in locators)
    parts = set()
    for inventory, item_type, locator, kind, data in connection.execute(f"""
        SELECT d.inventory_id, t.name, s.locator, d.kind, d.data_json FROM detail_record d
        JOIN catalog_source s ON s.id=d.source_id JOIN item i ON i.id=d.item_id
        JOIN item_type t ON t.id=i.item_type_id
        WHERE d.status='accepted' AND s.method='inspection' AND s.locator IN ({placeholders})
    """, locators):
        owner = (inventory, locator, kind)
        profile = OBSERVED_DISC_PROFILES.get((locator, kind))
        if inventory is None or item_type != "game" or profile is None or owner in parts:
            raise InvalidBackup("Observed disc details must belong to one distinct game inventory row per profile.")
        profile.model_validate_json(data)
        parts.add(owner)
    marks_by_part = {}
    for inventory, item_type, scheme, location, value in connection.execute("""
        SELECT c.inventory_id, t.name, c.scheme, c.location, c.value FROM catalog_identifier c
        JOIN catalog_source s ON s.id=c.source_id JOIN item i ON i.id=c.item_id
        JOIN item_type t ON t.id=i.item_type_id
        WHERE s.method='inspection' AND s.locator=?
    """, (OBSERVED_DISC_SOURCE,)):
        if inventory is None or item_type != "game":
            raise InvalidBackup("A ring marking must belong to a game inventory row.")
        DiscRingMark(kind=scheme, location=location, value=value)
        marks = marks_by_part.setdefault(inventory, set())
        key = (scheme, location, value)
        if key in marks or len(marks) >= MAX_DISC_RING_MARKS:
            raise InvalidBackup("A game disc has duplicate or too many ring markings.")
        marks.add(key)
