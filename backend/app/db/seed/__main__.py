"""CLI. Run from backend/:

    python -m app.db.seed                    # builtin reference data only (same as app startup)
    python -m app.db.seed --examples         # builtin + example items
    python -m app.db.seed --reset --examples # wipe the DB file first
"""
import argparse

from sqlmodel import Session

from app.backup.recovery import prepare_storage
from app.config import DATA_DIR, DB_PATH
from app.storage import CollectionAccess, ensure_media, own_collection
from app.database import engine
from app.backup.service import Backups
from app.backup.upgrade import initialize
from app.db.seed import seed_builtin, seed_examples


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset", action="store_true", help="delete the DB file first")
    parser.add_argument("--examples", action="store_true", help="also insert example items")
    args = parser.parse_args()

    with own_collection(DATA_DIR):
        prepare_storage(DATA_DIR)
        ensure_media(DATA_DIR)
        try:
            seed(args)
        finally:
            engine.dispose()


def seed(args) -> None:
    if args.reset and DB_PATH.exists():
        engine.dispose()
        DB_PATH.unlink()
        print(f"removed {DB_PATH}")

    initialize(Backups(DATA_DIR, engine, CollectionAccess()))
    with Session(engine) as session:
        seed_builtin(session)
        print("builtin data ready")
        if args.examples:
            seed_examples(session)


if __name__ == "__main__":
    main()