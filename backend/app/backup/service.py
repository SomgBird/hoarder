import asyncio
from contextlib import contextmanager
from dataclasses import dataclass
import json
import logging
from pathlib import Path
import re
import shutil
import sqlite3
from threading import Lock
from time import monotonic
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel
from sqlalchemy.engine import Engine

from app.backup.archive import (
    InvalidBackup, Manifest, Mode, check_limits, digest, media_files, pack, unpack,
)
from app.backup.database import normalize_upgrade, read_references, snapshot
from app.database import SCHEMA_VERSION
from app.backup.recovery import REPLACEMENTS, WORKSPACE, discard, install
from app.errors import AppError, ConflictError
from app.storage import CollectionAccess, StorageBusy, ensure_media

logger = logging.getLogger(__name__)
EXPIRY_SECONDS = 15 * 60
RESERVE_BYTES = 8 * 1024 ** 2
STATUS_LOCK_TIMEOUT_SECONDS = 0.1


class Download(BaseModel):
    token: str
    filename: str


class Preview(BaseModel):
    token: str
    mode: Mode
    app_version: str
    created_at: str
    size_bytes: int
    source_schema: int | None
    target_schema: int | None
    file_count: int
    missing: list[str]
    conflicts: list[str]
    removed: list[str]


class Receipt(BaseModel):
    token: str
    mode: Mode


class RestoreStatus(BaseModel):
    state: Literal["restored", "rolled_back", "busy", "restart_required", "unknown"]
    mode: Mode | None


@dataclass
class StagedRestore:
    preview: Preview
    manifest: Manifest
    destination: dict[str, str]
    candidate: dict[str, str]
    expires: float


def require_space(folder: Path, size: int):
    if shutil.disk_usage(folder).free < size + RESERVE_BYTES:
        raise AppError("Free up disk space on the collection drive and retry.", code="backup_space")


def inventory(root: Path, *, staged: bool = False) -> dict[str, str]:
    return {name: digest(root / name) for name in media_files(root, limit_size=False, staged=staged)}


def validate_stage(stage: Path, manifest: Manifest, candidate: dict[str, str]):
    components = list(stage.iterdir())
    if {path.name for path in components} != set(REPLACEMENTS[manifest.mode]):
        raise InvalidBackup()
    for path in components:
        if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
            raise InvalidBackup()
    payload = {}
    if manifest.mode != "database":
        if not (stage / "media").is_dir():
            raise InvalidBackup()
        payload = inventory(stage, staged=True)
    if manifest.mode != "media":
        database = stage / "collection.db"
        if not database.is_file() or database.stat().st_nlink != 1:
            raise InvalidBackup()
        payload["collection.db"] = digest(database)
    if payload != candidate:
        raise InvalidBackup()


def compare(manifest: Manifest, stage: Path, root: Path, current: dict[str, str]) -> Preview:
    incoming = {entry.path: entry.sha256 for entry in manifest.files}
    if manifest.mode == "media":
        references = read_references(root / "collection.db", validate=False)
        if manifest.references:
            raise InvalidBackup()
    else:
        references = read_references(stage / "collection.db", validate=True, version=manifest.database_schema_version)
        if references != manifest.references.keys():
            raise InvalidBackup()
        if any(value is not None and not re.fullmatch("[0-9a-f]{64}", value)
               for value in manifest.references.values()):
            raise InvalidBackup()
    if manifest.mode == "full" and any(
            name not in incoming or incoming[name] != manifest.references[name] for name in references):
        raise InvalidBackup()
    if manifest.mode == "database":
        final = current
        removed = []
        conflicts = [name for name in references if name in current and current[name] != manifest.references[name]]
    else:
        final = incoming
        removed = sorted(current.keys() - incoming.keys())
        conflicts = [name for name in current.keys() & incoming.keys() if current[name] != incoming[name]]
    return Preview(token=uuid4().hex, mode=manifest.mode, created_at=manifest.created_at,
                   source_schema=manifest.database_schema_version,
                   target_schema=None if manifest.mode == "media" else SCHEMA_VERSION,
                   app_version=manifest.app_version, file_count=len(incoming),
                   size_bytes=sum(entry.size for entry in manifest.files),
                   missing=sorted(references - final.keys()), conflicts=sorted(conflicts), removed=removed)


class Backups:
    def __init__(self, root: Path, engine: Engine, access: CollectionAccess):
        self.root = root
        self.engine = engine
        self.access = access
        self.work = root / WORKSPACE
        self.stage = self.work / "stage"
        self.upload = self.work / "upload.zip"
        self.export = self.work / "export"
        self.lock = Lock()
        self.restore: StagedRestore | None = None
        self.download: Download | None = None
        self.download_expiry = 0.0

    @contextmanager
    def operation(self):
        if not self.lock.acquire(blocking=False):
            raise StorageBusy()
        try:
            if self.access.failed:
                raise StorageBusy()
            self.expire()
            yield
        except (OSError, sqlite3.Error) as error:
            logger.warning("Backup storage error (%s)", type(error).__name__)
            raise AppError("Check the backup, disk space and permissions. Close any open collection files and retry.",
                           code="backup_storage") from error
        finally:
            self.lock.release()

    async def clean_expired(self):
        while True:
            await asyncio.sleep(60)
            try:
                await asyncio.to_thread(self.clean_once)
            except OSError:
                logger.warning("Could not remove expired backup files")

    def clean_once(self):
        if self.lock.acquire(blocking=False):
            try:
                if not self.access.failed:
                    self.expire()
            finally:
                self.lock.release()

    def expire(self):
        if self.restore and self.restore.expires <= monotonic():
            self.cancel(self.restore.preview.token)
        if self.download and self.download_expiry <= monotonic():
            self.clear_download()

    def clear_download(self):
        self.download = None
        discard(self.export)

    def create(self, mode: Mode) -> Download:
        self.clear_download()
        self.export.mkdir()
        try:
            with self.access.maintenance():
                sizes = media_files(self.root, limit_size=mode != "database")
                paths = [] if mode == "database" else sorted(sizes)
                total = sum(sizes[name] for name in paths)
                if mode != "media":
                    paths.append("collection.db")
                    total += (self.root / "collection.db").stat().st_size
                check_limits(total, len(paths))
                require_space(self.work, 2 * total)
                for name in paths:
                    target = self.export / name
                    if name == "collection.db":
                        snapshot(self.root / name, target)
                    else:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copyfile(self.root / name, target)
                references = {}
                if mode == "database":
                    names = read_references(self.export / "collection.db", validate=True)
                    references = {name: digest(self.root / name) if name in sizes else None for name in names}
            if mode == "full":
                names = read_references(self.export / "collection.db", validate=True)
                if names - sizes.keys():
                    raise InvalidBackup("A referenced photo is missing. Repair the link or export the database only.")
                references = {name: digest(self.export / name) for name in names}
            filename = pack(self.export, mode, paths, references)
            self.download = Download(token=uuid4().hex, filename=filename)
            self.download_expiry = monotonic() + EXPIRY_SECONDS
            return self.download
        finally:
            if self.download is None:
                self.clear_download()

    def destination(self):
        self.engine.dispose()
        for suffix in ("-wal", "-shm", "-journal"):
            if (self.root / ("collection.db" + suffix)).exists():
                raise ConflictError("Close other SQLite connections and restart Hoarder before restoring.")
        return {**inventory(self.root), "collection.db": digest(self.root / "collection.db")}

    def inspect(self) -> Preview:
        self.restore = None
        discard(self.stage)
        self.stage.mkdir()
        try:
            require_space(self.work, self.upload.stat().st_size)
            manifest = unpack(self.upload, self.stage)
            if manifest.mode != "database":
                ensure_media(self.stage)
            with self.access.maintenance():
                destination = self.destination()
                current = {name: value for name, value in destination.items() if name != "collection.db"}
                preview = compare(manifest, self.stage, self.root, current)
            candidate = {entry.path: entry.sha256 for entry in manifest.files}
            if manifest.database_schema_version == 1:
                database = self.stage / "collection.db"
                require_space(self.work, 3 * database.stat().st_size)
                normalize_upgrade(database, from_one=True)
                if read_references(database, validate=True) != manifest.references.keys():
                    raise InvalidBackup()
                candidate["collection.db"] = digest(database)
            self.restore = StagedRestore(preview, manifest, destination, candidate, monotonic() + EXPIRY_SECONDS)
            return preview
        finally:
            if self.restore is None:
                discard(self.stage)

    def cancel(self, token: str):
        if self.restore and self.restore.preview.token == token:
            self.restore = None
            discard(self.stage)

    def _receipt(self, name: str) -> Receipt | None:
        try:
            return Receipt(**json.loads((self.work / name).read_text()))
        except FileNotFoundError:
            return None

    def last(self) -> Receipt | None:
        return self._receipt("last.json")

    def status(self, token: str) -> RestoreStatus:
        # Never report a missing receipt while the installer can still publish it.
        if not self.lock.acquire(timeout=STATUS_LOCK_TIMEOUT_SECONDS):
            return RestoreStatus(state="busy", mode=None)
        try:
            if self.access.failed:
                return RestoreStatus(state="restart_required", mode=None)
            committed = self.last()
            if committed and committed.token == token:
                return RestoreStatus(state="restored", mode=committed.mode)
            failed = self._receipt("failed.json")
            if failed and failed.token == token:
                return RestoreStatus(state="rolled_back", mode=failed.mode)
            return RestoreStatus(state="unknown", mode=None)
        finally:
            self.lock.release()

    def apply(self, token: str, *, acknowledge: bool) -> Receipt:
        last = self.last()
        if last and last.token == token:
            return last
        restore = self.restore
        if not restore or restore.preview.token != token:
            raise ConflictError("Preview expired or cancelled. Choose the backup again.", code="preview_expired")
        preview = restore.preview
        if preview.mode != "full" and (preview.missing or preview.conflicts or preview.removed) and not acknowledge:
            raise ConflictError("Review and accept the media differences first.", code="review_media")
        with self.access.maintenance():
            if self.destination() != restore.destination:
                self.cancel(token)
                raise ConflictError("Collection changed. Preview the backup again.", code="preview_stale")
            try:
                validate_stage(self.stage, restore.manifest, restore.candidate)
            except InvalidBackup:
                self.cancel(token)
                raise
            checkpoint_bytes = sum((self.root / name).stat().st_size for name in restore.destination)
            require_space(self.work, checkpoint_bytes)
            try:
                install(self.root, self.access, token, preview.mode, destination=restore.destination)
            finally:
                if not self.access.failed:
                    self.cancel(token)
            return Receipt(token=token, mode=preview.mode)
