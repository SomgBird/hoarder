"""Snapshot live SQLite and accept only the application's own schema on import."""
from contextlib import closing
from datetime import datetime
from functools import lru_cache
from pathlib import Path
import json
import sqlite3
from time import monotonic
from urllib.parse import unquote
from uuid import UUID

from sqlmodel import SQLModel, create_engine

from app.backup.archive import InvalidBackup, MAX_FILES, check_limits, check_path
from app.backup.catalog import validate_catalog
from app.database import SCHEMA_VERSION
from app.db.schemas.tracker import SearchWrite
from app.db.seed.builtin import HARDWARE_TYPE
from app.names import name_key


FIELD_PHOTO_SCHEMA_VERSION = 5
_FIELD_PHOTO_TABLE = """CREATE TABLE inventory_photo (
	photo_id INTEGER NOT NULL,
	item_id INTEGER NOT NULL,
	copy_id INTEGER NOT NULL,
	inventory_id CHAR(32) NOT NULL,
	field VARCHAR NOT NULL,
	PRIMARY KEY (photo_id),
	FOREIGN KEY(item_id, copy_id, inventory_id) REFERENCES copy_component (item_id, copy_id, id) ON DELETE CASCADE,
	FOREIGN KEY(copy_id, photo_id) REFERENCES copy_photo (owned_copy_id, id) ON DELETE CASCADE,
	CHECK (field IN ('state', 'extra_label', 'quantity_seen', 'notes', 'label_product_code', 'case_stamp', 'pcb_revision', 'panel_position', 'rom_marking', 'flash_marking', 'rtc_marking', 'battery_marking', 'game_code', 'software_revision'))
)""".replace(",\n", ", \n")


def schema(connection):
    # Bound schema inspection even if a damaged input contains many objects.
    rows = connection.execute("SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY type, name")
    result = rows.fetchmany(1025)
    if len(result) > 1024:
        raise InvalidBackup()
    return result


@lru_cache(maxsize=7)
def expected_schema(version=SCHEMA_VERSION):
    historical = {1: "schema_one.json", 2: "schema_two.json", 3: "schema_three.json", 4: "schema_four.json",
                  5: "schema_five.json", 6: "schema_six.json"}
    if version in historical:
        return [tuple(row) for row in json.loads(Path(__file__).with_name(historical[version]).read_text())]
    if version != SCHEMA_VERSION:
        raise InvalidBackup()
    template = create_engine("sqlite://")
    try:
        SQLModel.metadata.create_all(template)
        with template.connect() as connection:
            return schema(connection.connection)
    finally:
        template.dispose()


def field_photo_schema():
    """Exact schema emitted by the interim local field-photo implementation."""
    return [
        (kind, name, table, _FIELD_PHOTO_TABLE if kind == "table" and name == "inventory_photo" else statement)
        for kind, name, table, statement in expected_schema(FIELD_PHOTO_SCHEMA_VERSION)
    ]


def snapshot(source: Path, destination: Path, *, normalize: bool = True):
    deadline = monotonic() + 120

    def progress(status, remaining, total):
        check_limits(total * page_size, 1)
        if monotonic() > deadline:
            raise InvalidBackup("The database snapshot timed out. Close other database tools and retry.")

    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as live, \
            closing(sqlite3.connect(destination)) as saved:
        page_size = live.execute("PRAGMA page_size").fetchone()[0]
        live.backup(saved, pages=256, progress=progress)
        saved.execute("PRAGMA journal_mode=DELETE")
        if not normalize or schema(saved) == expected_schema():
            return
    normalize_upgrade(destination)


def upgrade_staged(path: Path, *, source_version: int, local_legacy: bool = False):
    # Only local v1 collections can have historical ALTER-based definitions.
    references = read_references(path, validate=not local_legacy, version=source_version)
    for version in range(source_version, SCHEMA_VERSION):
        normalize_upgrade(path, source_version=version, target_version=version + 1)
        if read_references(path, validate=True, version=version + 1) != references:
            raise InvalidBackup("The database upgrade changed media references.")


def convert_staged_field_photos(path: Path):
    version = FIELD_PHOTO_SCHEMA_VERSION
    references = read_references(path, validate=True, version=version, local_field_photos=True)
    normalize_upgrade(path, source_version=version, target_version=version, local_field_photos=True)
    if read_references(path, validate=True, version=version) != references:
        raise InvalidBackup("The database upgrade changed media references.")


def hardware_type_exists(connection):
    canonical, _ = HARDWARE_TYPE
    found = False
    for name, in connection.execute("SELECT name FROM item_type"):
        if not isinstance(name, str):
            raise InvalidBackup()
        if name == canonical:
            found = True
        elif name_key(name) == canonical:
            raise InvalidBackup("An item type conflicts with hardware. Resolve the name in the original collection.")
    return found


def copy_table(saved, table: str, *, added_column: str | None = None, removed_column: str | None = None):
    columns = [row[1] for row in saved.execute(f'PRAGMA main.table_info("{table}")') if row[1] != added_column]
    previous = {row[1] for row in saved.execute(f'PRAGMA legacy.table_info("{table}")')}
    expected = set(columns)
    if removed_column is not None:
        expected.add(removed_column)
    if previous != expected:
        raise InvalidBackup("Unrecognized collection columns. Check the installation before exporting.")
    fields = ", ".join(f'"{name}"' for name in columns)
    saved.execute(f'INSERT INTO "{table}" ({fields}) SELECT {fields} FROM legacy."{table}"')
    count = saved.execute(f'SELECT count(*) FROM legacy."{table}"').fetchone()
    differences = f'SELECT {fields} FROM legacy."{table}" EXCEPT SELECT {fields} FROM "{table}" LIMIT 1'
    if (saved.execute(f'SELECT count(*) FROM "{table}"').fetchone() != count
            or saved.execute(differences).fetchone()):
        raise InvalidBackup()


def migrate_copy_completeness(connection):
    connection.execute("""
        UPDATE owned_copy SET completeness='incomplete'
        WHERE id IN (SELECT c.id FROM condition c JOIN condition_type t ON t.id=c.condition_type_id
                     WHERE t.name='Incomplete')
    """)
    connection.execute("""
        UPDATE condition SET condition_type_id=NULL
        WHERE condition_type_id IN (SELECT id FROM condition_type WHERE name='Incomplete')
    """)


def normalize_upgrade(path: Path, *, source_version: int | None = None, target_version: int = SCHEMA_VERSION,
                      local_field_photos: bool = False):
    # Older CREATE/ALTER statements can differ in column order and constraints.
    # Rebuild from trusted definitions, never DDL supplied by an archive.
    target = path.with_suffix(".upgraded")
    with closing(sqlite3.connect(target)) as saved, saved:
        deadline = monotonic() + 120
        saved.set_progress_handler(lambda: int(monotonic() > deadline), 10000)
        saved.execute("PRAGMA trusted_schema=OFF")
        saved.execute("PRAGMA foreign_keys=ON")
        saved.execute("BEGIN")
        saved.execute("PRAGMA defer_foreign_keys=ON")
        for kind, name, _, statement in sorted(expected_schema(target_version), reverse=True):
            if not name.startswith("sqlite_") and kind in ("table", "index"):
                saved.execute(statement)
        saved.execute("ATTACH DATABASE ? AS legacy", (str(path),))
        names = {row[0] for row in saved.execute("SELECT name FROM legacy.sqlite_schema WHERE type='table'")}
        original = expected_schema(target_version if source_version is None else source_version)
        tables = {name for kind, name, *_ in original if kind == "table"}
        if names != tables:
            raise InvalidBackup("Unrecognized collection tables. Check the installation before exporting.")
        migrating_completeness = source_version == 3 and target_version == 4
        for table in sorted(tables - {"sqlite_sequence"}):
            if source_version == 6 and target_version == 7 and table == "game_edition":
                saved.execute("""
                    INSERT INTO item_edition (id, parent_id, item_id)
                    SELECT id, game_id, item_id FROM legacy.game_edition
                """)
                if saved.execute("""
                    SELECT id, game_id, item_id FROM legacy.game_edition
                    EXCEPT SELECT id, parent_id, item_id FROM item_edition LIMIT 1
                """).fetchone():
                    raise InvalidBackup("An edition link changed during conversion.")
                continue
            added_column = "completeness" if migrating_completeness and table == "owned_copy" else None
            removed_column = "field" if local_field_photos and table == "inventory_photo" else None
            copy_table(saved, table, added_column=added_column, removed_column=removed_column)
        if source_version == 2 and target_version == 3 and not hardware_type_exists(saved):
            saved.execute("INSERT INTO item_type (name, description) VALUES (?, ?)", HARDWARE_TYPE)
        if migrating_completeness:
            migrate_copy_completeness(saved)
        saved.execute("DELETE FROM sqlite_sequence")
        copy_table(saved, "sqlite_sequence")
        if (saved.execute("PRAGMA main.foreign_key_check").fetchone()
                or saved.execute("PRAGMA main.integrity_check(1)").fetchone() != ("ok",)):
            raise InvalidBackup()
        saved.execute(f"PRAGMA user_version={target_version}")
    target.replace(path)


def validate_tracker(connection):
    try:
        for instant, in connection.execute("SELECT added_at FROM wanted_entry"):
            datetime.fromisoformat(instant)
        for identity, name, url, checked in connection.execute("SELECT id, name, url, last_checked_at FROM saved_search"):
            if not isinstance(identity, str) or UUID(identity).hex != identity:
                raise InvalidBackup("A saved search has an invalid identity.")
            SearchWrite(name=name, url=url)
            if checked is not None:
                datetime.fromisoformat(checked)
    except (TypeError, ValueError) as error:
        raise InvalidBackup("A wanted entry or saved search is invalid.") from error


def read_references(path: Path, *, validate: bool, version: int = SCHEMA_VERSION,
                    local_field_photos: bool = False) -> set[str]:
    references = set()
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as connection:
        connection.execute("PRAGMA trusted_schema=OFF")
        deadline = monotonic() + 120
        connection.set_progress_handler(lambda: int(monotonic() > deadline), 10000)
        if hasattr(connection, "setlimit"):
            connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 16 * 1024 ** 2)
        if validate:
            definitions = field_photo_schema() if local_field_photos else expected_schema(version)
            if (connection.execute("PRAGMA user_version").fetchone()[0] != version
                    or schema(connection) != definitions
                    or connection.execute("PRAGMA integrity_check(1)").fetchone() != ("ok",)
                    or connection.execute("PRAGMA foreign_key_check").fetchone() is not None):
                raise InvalidBackup("The database is damaged or incompatible. Choose a different backup.")
            if version >= 3:
                if not hardware_type_exists(connection):
                    raise InvalidBackup("The hardware item type is missing.")
                validate_catalog(connection, version=version)
            if version >= 2:
                validate_tracker(connection)
        for (value,) in connection.execute("""
            SELECT cover_image_path FROM item UNION ALL SELECT icon_image_path FROM item
            UNION ALL SELECT file_path FROM copy_photo UNION ALL SELECT path FROM article_gallery_entry
            UNION ALL SELECT path FROM custom_page_gallery_entry UNION ALL SELECT path FROM item_layout_gallery_entry
        """):
            if not value:
                continue
            if not isinstance(value, str):
                raise InvalidBackup()
            relative = unquote(value[7:]) if value.startswith("/media/") else value
            name = "media/" + relative
            check_path(name)
            references.add(name)
            if len(references) > MAX_FILES:
                check_limits(0, len(references))
    return references
