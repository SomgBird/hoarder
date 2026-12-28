"""Portable, uncompressed ZIP v1. Only regular payload files are admitted."""
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import struct
import unicodedata
from typing import Literal
from zipfile import BadZipFile, ZipFile, ZipInfo, ZIP_STORED

from pydantic import BaseModel, ConfigDict, Field

from app.config import BASE_DIR
from app.database import SCHEMA_VERSION, SUPPORTED_SCHEMAS
from app.errors import AppError, PayloadTooLargeError

Mode = Literal["full", "database", "media"]
CHUNK_BYTES = 1024 ** 2
MAX_BYTES = int(os.getenv("HOARDER_BACKUP_MAX_BYTES", 1024 ** 3))
MAX_FILES = int(os.getenv("HOARDER_BACKUP_MAX_FILES", 10000))
MAX_MANIFEST_BYTES = 8 * CHUNK_BYTES
MAX_PATH_BYTES = 512
MAX_DIRECTORY_BYTES = 16 * CHUNK_BYTES
if not 0 < MAX_BYTES < 2 ** 31 or not 0 < MAX_FILES <= 50000:
    raise ValueError("Backup limits must fit ZIP v1 (under 2 GiB and 1 to 50000 payload files).")


class InvalidBackup(AppError):
    code = "invalid_backup"

    def __init__(self, message="Choose an intact Hoarder v1 backup with a compatible collection."):
        super().__init__(message)


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Member(StrictModel):
    path: str
    size: int = Field(ge=0, le=MAX_BYTES)
    sha256: str = Field(pattern="^[0-9a-f]{64}$")


class Manifest(StrictModel):
    format: Literal["hoarder-backup"]
    format_version: Literal[1]
    mode: Mode
    created_at: str
    app_version: str = Field(min_length=1, max_length=80)
    database_schema_version: int | None
    files: list[Member] = Field(max_length=MAX_FILES)
    references: dict[str, str | None] = Field(max_length=MAX_FILES)


def check_limits(size: int, count: int):
    if size > MAX_BYTES or count > MAX_FILES:
        raise PayloadTooLargeError(f"Backup exceeds {MAX_BYTES:,} bytes or {MAX_FILES:,} files.")


def check_path(path: str):
    parts = path.split("/")
    if path != "collection.db" and (parts[0] != "media" or len(parts) < 2):
        raise InvalidBackup()
    if len(path.encode()) > MAX_PATH_BYTES or len(parts) > 32:
        raise InvalidBackup()
    for part in parts:
        if (not part or part.endswith((" ", ".")) or len(part.encode()) > 255
                or re.search(r'[<>:"\\|?*\x00-\x1f]', part)
                or re.fullmatch(r"CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]", part.split(".")[0].strip(), re.I)):
            raise InvalidBackup("A filename is unsafe or incompatible. Check the media filenames.")


def check_paths(paths):
    seen = {}
    directories = set()
    for path in paths:
        check_path(path)
        prefix = ""
        for part in path.split("/"):
            prefix = f"{prefix}/{part}" if prefix else part
            key = unicodedata.normalize("NFC", prefix).casefold()
            if key in seen and (seen[key] != prefix or key not in directories or prefix == path):
                raise InvalidBackup("The backup contains duplicate or conflicting filenames.")
            seen[key] = prefix
            if prefix != path:
                directories.add(key)


def digest(path: Path) -> str:
    result = sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(CHUNK_BYTES):
            result.update(chunk)
    return result.hexdigest()


def media_files(root: Path, *, limit_size: bool = True, staged: bool = False) -> dict[str, int]:
    files = {}
    size = 0

    def fail(error):
        raise error

    for directory, folders, names in os.walk(root / "media", onerror=fail):
        for entry in folders + names:
            source = Path(directory) / entry
            info = source.lstat()
            if source.is_symlink() or getattr(source, "is_junction", lambda: False)():
                raise InvalidBackup("Remove links from the media folder before backing up or replacing it.")
            path = source.relative_to(root).as_posix()
            check_path(path)
            if stat.S_ISDIR(info.st_mode):
                continue
            if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                raise InvalidBackup("The media folder must contain regular files only.")
            if re.fullmatch(r"media/(covers|icons|copies)/\d+-[0-9a-f]{32}\.tmp", path):
                if staged:
                    raise InvalidBackup()
                continue
            size += info.st_size
            files[path] = info.st_size
            check_limits(size if limit_size else 0, len(files))
    check_paths(files)
    return files


def pack(folder: Path, mode: Mode, paths: list[str], references: dict[str, str | None]) -> str:
    now = datetime.now(timezone.utc)
    filename = f"hoarder-{mode}-{now:%Y-%m-%dT%H%M%SZ}.zip"
    manifest = Manifest(
        format="hoarder-backup", format_version=1, mode=mode, created_at=now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        app_version=(BASE_DIR.parent / "VERSION").read_text().strip(),
        database_schema_version=SCHEMA_VERSION if mode != "media" else None,
        files=[Member(path=name, size=(folder / name).stat().st_size, sha256=digest(folder / name))
               for name in paths],
        references=references,
    )
    encoded = manifest.model_dump_json().encode()
    if len(encoded) > MAX_MANIFEST_BYTES:
        raise PayloadTooLargeError("The backup manifest exceeds 8 MiB.")
    size = sum(member.size for member in manifest.files) + len(encoded)
    names = [*paths, "manifest.json"]
    if sum(46 + len(name.encode()) for name in names) > MAX_DIRECTORY_BYTES:
        raise PayloadTooLargeError("The backup directory exceeds 16 MiB.")
    overhead = 22 + sum(76 + 2 * len(name.encode()) for name in names)
    check_limits(size + overhead, len(paths))
    with ZipFile(folder / filename, "x", allowZip64=False) as archive:
        for path in paths:
            archive.write(folder / path, path)
        archive.writestr("manifest.json", encoded)
    return filename


def unique_object(pairs):
    result = dict(pairs)
    if len(pairs) != len(result):
        raise InvalidBackup()
    return result


def check_directory(source: Path):
    # Bound the central directory before ZipFile allocates an object for each entry.
    size = source.stat().st_size
    check_limits(size, 0)
    if size < 22:
        raise InvalidBackup()
    with source.open("rb") as stream:
        stream.seek(-22, 2)
        signature, disk, start, entries, count, length, offset, comment = struct.unpack("<4s4H2LH", stream.read())
        if (signature != b"PK\x05\x06" or disk or start or entries != count or comment
                or offset + length != size - 22 or length > MAX_DIRECTORY_BYTES or count > MAX_FILES + 1):
            raise InvalidBackup()
        stream.seek(offset)
        for _ in range(count):
            header = stream.read(46)
            if header[:4] != b"PK\x01\x02":
                raise InvalidBackup()
            name, extra, comment = struct.unpack_from("<3H", header, 28)
            if name > MAX_PATH_BYTES or extra or comment:
                raise InvalidBackup()
            stream.seek(name, 1)
        if stream.tell() != size - 22:
            raise InvalidBackup()


def check_member(info: ZipInfo):
    if (info.orig_filename != info.filename or info.is_dir() or info.flag_bits & ~0x800
            or info.compress_type != ZIP_STORED or info.compress_size != info.file_size
            or stat.S_IFMT(info.external_attr >> 16) not in (0, stat.S_IFREG)
            or info.external_attr & 0x410):
        raise InvalidBackup()


def unpack(source: Path, stage: Path) -> Manifest:
    try:
        check_directory(source)
        with ZipFile(source) as archive:
            names = archive.namelist()
            if len(set(names)) != len(names) or names.count("manifest.json") != 1:
                raise InvalidBackup()
            for info in archive.infolist():
                check_member(info)
            if archive.getinfo("manifest.json").file_size > MAX_MANIFEST_BYTES:
                raise InvalidBackup()
            raw = json.loads(archive.read("manifest.json").decode(), object_pairs_hook=unique_object)
            manifest = Manifest.model_validate(raw)
            if type(raw["format_version"]) is not int:
                raise InvalidBackup()
            created = datetime.strptime(manifest.created_at, "%Y-%m-%dT%H:%M:%SZ")
            if created.strftime("%Y-%m-%dT%H:%M:%SZ") != manifest.created_at:
                raise InvalidBackup()
            paths = [member.path for member in manifest.files]
            check_paths(paths)
            has_db = manifest.mode != "media"
            if (set(names) != {*paths, "manifest.json"} or ("collection.db" in paths) != has_db
                    or manifest.database_schema_version not in (SUPPORTED_SCHEMAS if has_db else (None,))
                    or (manifest.mode == "database" and len(paths) != 1)):
                raise InvalidBackup()
            check_limits(sum(member.size for member in manifest.files), len(paths))
            for member in manifest.files:
                if archive.getinfo(member.path).file_size != member.size:
                    raise InvalidBackup()
                destination = stage / member.path
                destination.parent.mkdir(exist_ok=True, parents=True)
                with archive.open(member.path) as stream, destination.open("xb") as output:
                    remaining = member.size
                    while chunk := stream.read(CHUNK_BYTES):
                        remaining -= len(chunk)
                        if remaining < 0:
                            raise InvalidBackup()
                        output.write(chunk)
                if remaining or digest(destination) != member.sha256:
                    raise InvalidBackup()
            return manifest
    except (BadZipFile, ValueError, KeyError, EOFError, RecursionError, NotImplementedError,
            struct.error, OverflowError) as error:
        raise InvalidBackup() from error
