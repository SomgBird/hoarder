"""Snapshot live SQLite and accept only the application's own schema on import."""
from contextlib import closing
from functools import lru_cache
from pathlib import Path
import sqlite3
from time import monotonic
from urllib.parse import unquote

from sqlmodel import SQLModel, create_engine

from app.backup.archive import InvalidBackup, MAX_FILES, check_limits, check_path
from app.database import SCHEMA_VERSION


def schema(connection):
    # Bound schema inspection even if a damaged input contains many objects.
    rows = connection.execute("SELECT type, name, tbl_name, sql FROM sqlite_schema ORDER BY type, name")
    result = rows.fetchmany(1025)
    if len(result) > 1024:
        raise InvalidBackup()
    return result


@lru_cache(maxsize=1)
def expected_schema():
    template = create_engine("sqlite://")
    try:
        SQLModel.metadata.create_all(template)
        with template.connect() as connection:
            return schema(connection.connection)
    finally:
        template.dispose()


def snapshot(source: Path, destination: Path):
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
        if schema(saved) == expected_schema():
            return
    normalize_upgrade(destination)


def normalize_upgrade(path: Path):
    # Older CREATE/ALTER statements can differ in column order and constraints.
    # Only a local export may be rebuilt. Never run DDL from an uploaded database.
    target = path.with_suffix(".upgraded")
    with closing(sqlite3.connect(target)) as saved, saved:
        for kind, name, _, statement in sorted(expected_schema(), reverse=True):
            if not name.startswith("sqlite_") and kind in ("table", "index"):
                saved.execute(statement)
        saved.execute("ATTACH DATABASE ? AS legacy", (str(path),))
        names = {row[0] for row in saved.execute("SELECT name FROM legacy.sqlite_schema WHERE type='table'")}
        if names != set(SQLModel.metadata.tables) | {"sqlite_sequence"}:
            raise InvalidBackup("Unrecognized collection tables. Check the installation before exporting.")
        for table in SQLModel.metadata.sorted_tables:
            columns = {row[1] for row in saved.execute(f'PRAGMA legacy.table_info("{table.name}")')}
            if columns != set(table.columns.keys()):
                raise InvalidBackup("Unrecognized collection columns. Check the installation before exporting.")
            fields = ", ".join(f'"{column.name}"' for column in table.columns)
            saved.execute(f'INSERT INTO "{table.name}" ({fields}) SELECT {fields} FROM legacy."{table.name}"')
        saved.execute("DELETE FROM sqlite_sequence")
        saved.execute("INSERT INTO sqlite_sequence SELECT * FROM legacy.sqlite_sequence")
        saved.execute(f"PRAGMA user_version={SCHEMA_VERSION}")
    target.replace(path)


def read_references(path: Path, *, validate: bool) -> set[str]:
    references = set()
    with closing(sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)) as connection:
        connection.execute("PRAGMA trusted_schema=OFF")
        deadline = monotonic() + 120
        connection.set_progress_handler(lambda: int(monotonic() > deadline), 10000)
        if hasattr(connection, "setlimit"):
            connection.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 16 * 1024 ** 2)
        if validate:
            if (connection.execute("PRAGMA user_version").fetchone()[0] != SCHEMA_VERSION
                    or schema(connection) != expected_schema()
                    or connection.execute("PRAGMA integrity_check(1)").fetchone() != ("ok",)
                    or connection.execute("PRAGMA foreign_key_check").fetchone() is not None):
                raise InvalidBackup("The database is damaged or incompatible. Choose a different backup.")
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
