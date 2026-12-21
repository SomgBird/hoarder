"""A pending marker always means roll back. Renaming it to last.json commits."""
import json
import logging
import os
from pathlib import Path
from uuid import uuid4
import shutil

from app.storage import CollectionAccess

logger = logging.getLogger(__name__)
WORKSPACE = ".hoarder-backup"
COMPONENTS = ("collection.db", "media")


def sync_directory(directory: Path):
    if os.name == "nt":
        return
    descriptor = os.open(directory, os.O_RDONLY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def move(source: Path, target: Path):
    source.replace(target)
    sync_directory(target.parent)
    if source.parent != target.parent:
        sync_directory(source.parent)


def discard(directory: Path):
    if directory.exists():
        shutil.rmtree(directory)


def recover(root: Path):
    work = root / WORKSPACE
    pending = work / "pending.json"
    if not pending.exists():
        return
    logger.warning("Recovering interrupted collection restore")
    for name in COMPONENTS:
        previous = work / "previous" / name
        if previous.exists():
            live = root / name
            if live.exists():
                move(live, work / "stage" / name)
            move(previous, live)
    move(pending, work / "failed.json")


def prepare_storage(root: Path):
    work = root / WORKSPACE
    paths = (work, root / "media", root / "collection.db")
    if any(path.is_symlink() or getattr(path, "is_junction", lambda: False)() for path in paths):
        raise RuntimeError("The collection requires local directories and a regular database file.")
    work.mkdir(mode=0o700, exist_ok=True)
    sync_directory(root)
    recover(root)
    for directory in ("stage", "export", "previous"):
        discard(work / directory)
    (work / "upload.zip").unlink(missing_ok=True)


def install(root: Path, access: CollectionAccess, token: str, mode: str):
    work = root / WORKSPACE
    previous = work / "previous"
    pending = work / "pending.json"
    stage = work / "stage"
    replacements = {"full": COMPONENTS, "media": ("media",), "database": ("collection.db",)}
    previous.mkdir()
    for directory, _, files in os.walk(stage, topdown=False):
        for name in files:
            with (Path(directory) / name).open("r+b") as stream:
                os.fsync(stream.fileno())
        sync_directory(Path(directory))
    marker_path = work / "preparing.json"
    with marker_path.open("w") as marker:
        json.dump({"token": token, "mode": mode}, marker)
        marker.flush()
        os.fsync(marker.fileno())
    try:
        move(marker_path, pending)
        for name in replacements[mode]:
            move(root / name, previous / name)
            move(stage / name, root / name)
        pending.replace(work / "last.json")
    except BaseException:
        try:
            recover(root)
        except BaseException:
            access.failed = True
            logger.error("Restore recovery requires a server restart")
            raise
        raise
    access.generation = uuid4().hex
    sync_directory(work)
    logger.info("Finished %s restore", mode)
