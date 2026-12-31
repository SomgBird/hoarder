"""Initialize a locked collection before admitting any requests or CLI writes."""
from contextlib import closing
from pathlib import Path
import shutil
import sqlite3
from uuid import uuid4

from sqlalchemy.engine import URL
from sqlmodel import Session, create_engine

from app.backup.archive import InvalidBackup
from app.backup.database import (
    FIELD_PHOTO_SCHEMA_VERSION, convert_staged_field_photos, expected_schema, field_photo_schema,
    normalize_upgrade, read_references, schema, snapshot, upgrade_staged,
)
from app.backup.recovery import discard, install, present
from app.backup.service import Backups, require_space
from app.database import SCHEMA_VERSION, SUPPORTED_SCHEMAS, create_db_and_tables, upgrade_legacy_columns
from app.db.seed import seed_builtin
from app.media import migrate_icons


def inspect_local(path: Path) -> tuple[int, bool]:
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as source:
        source.execute("PRAGMA trusted_schema=OFF")
        version = source.execute("PRAGMA user_version").fetchone()[0]
        if version != 0 and version not in SUPPORTED_SCHEMAS:
            raise RuntimeError("Unsupported collection schema. Open with a compatible Hoarder version.")
        if version >= 2:
            has_field_photos = version == FIELD_PHOTO_SCHEMA_VERSION and schema(source) == field_photo_schema()
            return version, has_field_photos
        objects = schema(source)
        tables = {name for kind, name, _, _ in objects if kind == "table"}
        known = {name for kind, name, *_ in expected_schema(1) if kind == "table"}
        if version == 0:
            known.add("gallery_entry")
        known_indexes = {name for kind, name, *_ in expected_schema(1) if kind == "index"}
        if (not ({"item", "item_type"} <= tables or {"article", "article_block"} <= tables)
                or any(kind == "index" and name not in known_indexes and not name.startswith("sqlite_autoindex_")
                       for kind, name, *_ in objects)
                or tables - known or any(kind not in ("table", "index") for kind, *_ in objects)
                or source.execute("PRAGMA integrity_check(1)").fetchone() != ("ok",)
                or source.execute("PRAGMA foreign_key_check").fetchone()):
            raise InvalidBackup("Unrecognized or damaged local collection. Check your database before upgrading.")
        return version, False


def prepare_legacy(backups: Backups, database: Path):
    target = create_engine(URL.create("sqlite", database=str(database)))
    try:
        # Fill only the missing v1 tables. Current metadata may already describe a later catalog.
        with target.begin() as connection:
            connection.exec_driver_sql("BEGIN")
            existing = {row[0] for row in connection.exec_driver_sql("SELECT name FROM sqlite_schema")}
            for kind, name, _, statement in sorted(expected_schema(1), reverse=True):
                if kind == "table" and name not in existing and not name.startswith("sqlite_"):
                    connection.exec_driver_sql(statement)
            upgrade_legacy_columns(connection)
        with Session(target) as session:
            seed_builtin(session, include_hardware=False)
            if session.connection().exec_driver_sql(
                "SELECT 1 FROM item WHERE icon_image_path LIKE '/media/covers/%' LIMIT 1"
            ).first():
                shutil.copytree(backups.root / "media", backups.stage / "media")
                migrate_icons(session, staged_media=backups.stage / "media")
    finally:
        target.dispose()
    normalize_upgrade(database, target_version=1)
    read_references(database, validate=True, version=1)


def initialize(backups: Backups):
    live = backups.root / "collection.db"
    backups.engine.dispose()
    if any(present(live.with_name(live.name + suffix)) for suffix in ("-wal", "-shm", "-journal")):
        raise RuntimeError("Close SQLite tools and recover pending SQLite writes before opening this collection.")
    if not present(live):
        create_db_and_tables(backups.engine)
        with Session(backups.engine) as session:
            seed_builtin(session)
        return
    if not live.is_file() or live.stat().st_nlink != 1:
        raise RuntimeError("The collection requires a regular database file without links.")
    version, has_field_photos = inspect_local(live)
    if version == SCHEMA_VERSION and not has_field_photos:
        read_references(live, validate=True)
        return

    destination = backups.destination()
    total = sum((backups.root / name).stat().st_size for name in destination)
    require_space(backups.work, 3 * total + 3 * live.stat().st_size)
    backups.stage.mkdir()
    try:
        database = backups.stage / live.name
        snapshot(live, database, normalize=False)
        if version == 0:
            prepare_legacy(backups, database)
        if has_field_photos:
            convert_staged_field_photos(database)
        upgrade_staged(database, source_version=max(version, 1), local_legacy=version == 1)
        if backups.destination() != destination:
            raise RuntimeError("Collection changed during upgrade. Close other programs and retry.")
        mode = "full" if (backups.stage / "media").exists() else "database"
        install(backups.root, backups.access, uuid4().hex, mode, destination=destination, upgrade=True)
    finally:
        if not backups.access.failed:
            discard(backups.stage)
