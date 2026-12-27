"""A pending marker means roll back. Renaming it to the operation receipt commits."""
import json
import logging
import os
from pathlib import Path
import shutil
from uuid import uuid4

from app.backup.archive import Mode, digest
from app.backup.database import read_references
from app.errors import ConflictError
from app.storage import CollectionAccess, ensure_media

logger = logging.getLogger(__name__)
WORKSPACE = ".hoarder-backup"
REPLACEMENTS = {"full": ("collection.db", "media"), "media": ("media",), "database": ("collection.db",)}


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


def sync_tree(root: Path):
    def fail(error):
        raise error

    for directory, _, files in os.walk(root, topdown=False, onerror=fail):
        for name in files:
            with (Path(directory) / name).open("r+b") as stream:
                os.fsync(stream.fileno())
        sync_directory(Path(directory))


def checkpoint(root: Path, destination: dict[str, str]):
    # All sessions are drained, the engine is disposed and SQLite sidecars were ruled out.
    # Keep exact bytes even for an upgraded collection or a component that will stay live.
    previous = root / WORKSPACE / "previous"
    discard(previous)
    previous.mkdir()
    try:
        ensure_media(previous)
        for name, expected in destination.items():
            saved = previous / name
            saved.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(root / name, saved)
            if digest(saved) != expected:
                raise OSError("Could not verify the collection checkpoint")
        sync_tree(previous)
        sync_directory(previous.parent)
    except BaseException:
        discard(previous)
        raise


def present(path: Path) -> bool:
    # Path.exists can also return False for permission errors. Stop recovery on those.
    try:
        path.stat()
    except FileNotFoundError:
        return False
    return True


def recover(root: Path):
    work = root / WORKSPACE
    pending = work / "pending.json"
    try:
        receipt = json.loads(pending.read_text())
    except FileNotFoundError:
        return
    logger.warning("Recovering interrupted collection restore")
    for name in REPLACEMENTS[receipt["mode"]]:
        live = root / name
        staged = work / "stage" / name
        # Both paths exist only before the first move or after a completed rollback.
        # This also covers pending restores from the older move-only installer.
        has_live = present(live)
        if has_live and present(staged):
            continue
        previous = work / "previous" / name
        if not present(previous):
            raise OSError("Missing restore checkpoint")
        if has_live:
            move(live, staged)
        move(previous, live)
    move(pending, work / ("upgrade-failed.json" if receipt.get("upgrade") else "failed.json"))


def prepare_storage(root: Path):
    work = root / WORKSPACE
    paths = (work, root / "media", root / "collection.db")
    if any(path.is_symlink() or getattr(path, "is_junction", lambda: False)() for path in paths):
        raise RuntimeError("The collection requires local directories and a regular database file.")
    work.mkdir(mode=0o700, exist_ok=True)
    sync_directory(root)
    recover(root)
    for directory in ("stage", "export", "previous", "displaced", "retaining"):
        discard(work / directory)
    (work / "preparing.json").unlink(missing_ok=True)
    (work / "upload.zip").unlink(missing_ok=True)


def install(root: Path, access: CollectionAccess, token: str, mode: Mode, *,
            destination: dict[str, str], upgrade: bool = False):
    work = root / WORKSPACE
    pending = work / "pending.json"
    stage = work / "stage"
    displaced = work / "displaced"
    marker_path = work / "preparing.json"
    try:
        sync_tree(stage)
        discard(displaced)
        displaced.mkdir()
        checkpoint(root, destination)
        if upgrade:
            # Retain an independent verified generation across startup cleanup and later restores.
            retained = work / "retaining"
            shutil.copytree(work / "previous", retained)
            if any(digest(retained / name) != value for name, value in destination.items()):
                raise OSError("Could not verify the pre-upgrade copy")
            sync_tree(retained)
            move(retained, work / f"before-upgrade-{token}")
        with marker_path.open("w") as marker:
            receipt = {"token": token, "mode": mode}
            if upgrade:
                receipt["upgrade"] = True
            json.dump(receipt, marker)
            marker.flush()
            os.fsync(marker.fileno())
    except OSError as error:
        logger.warning("Restore preparation failed (%s)", type(error).__name__)
        raise ConflictError(
            "Could not prepare a recovery copy. Your collection is unchanged. "
            "Check disk space and permissions, close open collection files and preview the backup again.",
            code="checkpoint_failed",
        ) from error
    try:
        move(marker_path, pending)
        for name in REPLACEMENTS[mode]:
            move(root / name, displaced / name)
            move(stage / name, root / name)
        if upgrade:
            read_references(root / "collection.db", validate=True)
        pending.replace(work / ("upgrade.json" if upgrade else "last.json"))
        access.generation = uuid4().hex
        sync_directory(work)
    except BaseException:
        try:
            recover(root)
        except BaseException:
            access.failed = True
            logger.error("Restore recovery requires a server restart")
            raise
        raise
    finally:
        if not access.failed:
            try:
                discard(displaced)
            except OSError:
                logger.warning("Could not clean displaced collection files. Will retry on startup.")
    logger.info("Finished %s restore", mode)
