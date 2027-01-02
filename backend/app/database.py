# backend/app/database.py
import sqlite3

from sqlalchemy import event, inspect
from sqlalchemy.engine import Engine
from sqlmodel import SQLModel, Session, create_engine

from app.config import DATABASE_URL
from app.names import name_key


@event.listens_for(Engine, "connect")
def configure_sqlite(connection, _record) -> None:
    if isinstance(connection, sqlite3.Connection):
        # Also applies to test engines and every new pooled connection.
        connection.execute("PRAGMA foreign_keys=ON")
        connection.create_function("hoarder_name_key", 1, name_key, deterministic=True)

engine = create_engine(
    DATABASE_URL,
    echo=False,
    connect_args={"check_same_thread": False},
)


SCHEMA_VERSION = 7
SUPPORTED_SCHEMAS = (1, 2, 3, 4, 5, 6, SCHEMA_VERSION)


def create_db_and_tables(target: Engine | None = None) -> None:
    target = target if target is not None else engine
    with target.connect() as connection:
        if connection.exec_driver_sql("PRAGMA user_version").scalar_one() not in (0, SCHEMA_VERSION):
            raise RuntimeError("Unsupported collection schema. Open with a compatible Hoarder version.")
    SQLModel.metadata.create_all(target)
    # create_all does not add columns to existing SQLite tables.
    with target.begin() as connection:
        upgrade_legacy_columns(connection)
        if connection.exec_driver_sql("PRAGMA user_version").scalar_one() == 0:
            connection.exec_driver_sql(f"PRAGMA user_version = {SCHEMA_VERSION}")


def upgrade_legacy_columns(connection):
    block_columns = inspect(connection).get_columns("article_block")
    if "item_id" not in {column["name"] for column in block_columns}:
        connection.exec_driver_sql("ALTER TABLE article_block ADD COLUMN item_id INTEGER")
    if inspect(connection).has_table("gallery_entry"):
        # The parallel 0.7 implementation stored the same entries under a
        # different table/column name. Move them once, preserving block IDs.
        connection.exec_driver_sql("""
            INSERT INTO article_gallery_entry (block_id, position, path, caption)
            SELECT block_id, position, file_path, caption FROM gallery_entry
        """)
        connection.exec_driver_sql("DROP TABLE gallery_entry")
    columns = {column["name"] for column in inspect(connection).get_columns("item")}
    if "date_added" not in columns:
        connection.exec_driver_sql("ALTER TABLE item ADD COLUMN date_added DATE")
    # Older collections already have addresses. Start issuing numbers above
    # their highest live item, even if that item is deleted before the next create.
    connection.exec_driver_sql(
        "INSERT OR IGNORE INTO item_number (id) SELECT id FROM item ORDER BY id DESC LIMIT 1"
    )


def get_session():
    with Session(engine) as session:
        yield session
