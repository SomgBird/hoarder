"""Build disposable collections from application-owned DDL and synthetic producer rows."""
import base64
from contextlib import closing
import json
from pathlib import Path
import sqlite3

from app.backup.database import schema


def read_fixture(name):
    return json.loads(Path(__file__).with_name(name).read_text())


def upgraded_wanted_entries():
    # The original Tracker fixture has no edition, format or platform assignments.
    entries = read_fixture("tracker_fixture.json")["wanted"]
    for entry in entries:
        entry["item"].update(edition_label=None, format_name=None, platform_name=None)
    return entries


def frozen_schema(version):
    filename = {1: "schema_one.json", 2: "schema_two.json", 3: "schema_three.json", 4: "schema_four.json"}[version]
    template = Path(__file__).parents[1] / "app/backup" / filename
    return [tuple(row) for row in json.loads(template.read_text())]


def build_collection(root, *, version):
    objects = frozen_schema(version)
    rows = read_fixture("tracker_fixture.json")["rows"]
    if version == 1:
        # The Tracker release added only these tables. Keep the older shared rows intact.
        del rows["wanted_entry"], rows["saved_search"]
    elif version >= 3:
        rows["item_type"].append([72, "hardware", "Hardware"])
    if version == 4:
        for copy in rows["owned_copy"]:
            copy.append(None)
    with closing(sqlite3.connect(root / "collection.db")) as database, database:
        for _, name, _, statement in sorted(objects, reverse=True):
            if not name.startswith("sqlite_"):
                database.execute(statement)
        if schema(database) != objects:
            raise AssertionError("The frozen schema did not round-trip through SQLite.")
        for table, records in rows.items():
            parameters = ", ".join("?" for _ in records[0])
            database.executemany(f'INSERT INTO "{table}" VALUES ({parameters})', records)
        database.execute(f"PRAGMA user_version={version}")
    (root / "media/copies").mkdir(parents=True)
    (root / "media/covers").mkdir()
    photo_bytes = base64.b64decode(read_fixture("retries.json")["photo"])
    for photo in rows["copy_photo"]:
        (root / photo[2].lstrip("/")).write_bytes(photo_bytes)


def create_pre_alpha(engine, *, missing_prefix):
    with engine.begin() as connection:
        for _, name, table, statement in sorted(frozen_schema(1), reverse=True):
            if not name.startswith("sqlite_") and not table.startswith(missing_prefix):
                connection.exec_driver_sql(statement)
