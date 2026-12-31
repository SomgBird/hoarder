"""Writes for the editable fields of an individual owned copy."""
from hashlib import sha256
from uuid import UUID, uuid4

from sqlalchemy import delete, func, text
from sqlalchemy.dialects.sqlite import insert
from sqlmodel import Session, select

from app.db.models import Condition, ConditionType, CopyPhoto, Item, OwnedCopy
from app.db.models.catalog import (
    CatalogIdentifier, CatalogSource, Component, CopyComponent, DetailRecord, Edition, Hardware, InventoryPhoto, ItemRelation,
    PlatformSupport,
)
from app.db.models.ownership import CopyPhotoEditSubmission, CopySubmission
from app.db.schemas.parts import CopyWithPhotosWrite, OwnedCopyCreate, OwnedCopyWrite
from app.errors import ConflictError, InvalidReferenceError, NotFoundError

from .copy_events import append_copy_events
from .digital_copy import DIGITAL_COPY_FIELDS, save_digital_copy
from .firmware import resolve_firmware, set_firmware
from .inventory import replace_inventory
from .lookups import _require


def _set_serial(session: Session, copy: OwnedCopy, value: str | None) -> None:
    if session.get(Hardware, copy.item_id) is None:
        raise InvalidReferenceError("hardware", copy.item_id, "Only hardware units have unit serials.")
    identifier = session.exec(select(CatalogIdentifier).where(
        CatalogIdentifier.copy_id == copy.id, CatalogIdentifier.scheme == "unit_serial",
        CatalogIdentifier.inventory_id.is_(None),
    )).one_or_none()
    if value is None:
        if identifier is not None:
            session.delete(identifier)
            session.flush()
            remove_unused_sources(session, copy.item_id)
    elif identifier is not None:
        identifier.value = value
    else:
        source = CatalogSource(id=uuid4(), item_id=copy.item_id, method="manual")
        session.add(source)
        session.flush()
        session.add(CatalogIdentifier(
            id=uuid4(), item_id=copy.item_id, copy_id=copy.id, source_id=source.id,
            scheme="unit_serial", value=value,
        ))


def _apply(session: Session, copy: OwnedCopy, payload: OwnedCopyWrite) -> None:
    grade_id = payload.condition_type_id
    if DIGITAL_COPY_FIELDS.intersection(payload.model_fields_set):
        item = session.get(Item, copy.item_id)
        if item.item_type.name != "game":
            raise InvalidReferenceError("item", copy.item_id, "Digital copy details are recorded on game copies.")
        session.flush()
        removed_sources = save_digital_copy(session, copy, payload)
        if removed_sources:
            session.flush()
            remove_unused_sources(session, copy.item_id, source_ids=removed_sources)
    if payload.firmware_resolution is not None:
        if "installed_firmware" in payload.model_fields_set:
            raise ConflictError("Resolve firmware before entering another version.")
        resolve_firmware(session, copy, payload.firmware_resolution)
    if "installed_firmware" in payload.model_fields_set:
        session.flush()
        set_firmware(session, copy, payload.installed_firmware)
    if "unit_serial" in payload.model_fields_set:
        session.flush()
        _set_serial(session, copy, payload.unit_serial)
    if "completeness" in payload.model_fields_set:
        copy.completeness = payload.completeness
    if grade_id is not None:
        grade = _require(session, ConditionType, grade_id, "condition_type")
        if grade.name == "Incomplete":
            grade_id = None
            if "completeness" not in payload.model_fields_set:
                copy.completeness = "incomplete"
    copy.notes = payload.notes
    if grade_id is None and payload.condition_notes is None:
        copy.condition = None
    else:
        if copy.condition is None:
            copy.condition = Condition()
        copy.condition.condition_type_id = grade_id
        copy.condition.notes = payload.condition_notes
    if "inventory" in payload.model_fields_set:
        session.flush()
        replace_inventory(session, copy.item_id, copy.id, payload.inventory)
        session.flush()
        remove_unused_sources(session, copy.item_id)
    for events in (payload.service_events, payload.test_events):
        if events:
            session.flush()
            append_copy_events(session, copy.item_id, copy.id, events)


def submission_bytes(payload: OwnedCopyCreate) -> bytes:
    excluded = set() if isinstance(payload, CopyWithPhotosWrite) else {"request_id"}
    if "digital_evidence" in payload.model_fields_set:
        return b"digital-evidence-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("digital_evidence")
    if "digital_entitlement" in payload.model_fields_set:
        return b"digital-entitlement-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("digital_entitlement")
    if isinstance(payload, CopyWithPhotosWrite) and payload.photo_inventory_ids is not None:
        return b"inventory-photos-v1:" + payload.model_dump_json(exclude_unset=True).encode()
    excluded.add("photo_inventory_ids")
    if "firmware_resolution" in payload.model_fields_set:
        return b"firmware-resolution-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("firmware_resolution")
    if "installed_firmware" in payload.model_fields_set:
        return b"installed-firmware-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("installed_firmware")
    if "unit_serial" in payload.model_fields_set:
        return b"unit-serial-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("unit_serial")
    if "test_events" in payload.model_fields_set:
        return b"test-events-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("test_events")
    if "completeness" in payload.model_fields_set:
        return b"copy-completeness-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("completeness")
    if "service_events" in payload.model_fields_set:
        return b"service-events-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()
    excluded.add("service_events")
    if "inventory" not in payload.model_fields_set:
        # Preserve the original JSON and multipart receipt formats byte for byte.
        return payload.model_dump_json(exclude=excluded | {"inventory"}).encode()
    # Omission and explicit null have different effects on observation notes and sources.
    return b"inventory-v1:" + payload.model_dump_json(exclude=excluded, exclude_unset=True).encode()


def create_copy(session: Session, item_id: int, payload: OwnedCopyCreate) -> None:
    content = submission_bytes(payload)
    try:
        _new_copy(session, item_id, payload, sha256(content).hexdigest())
        session.commit()
    except Exception:
        session.rollback()
        raise


def _new_copy(session: Session, item_id: int, payload: OwnedCopyCreate, fingerprint: str) -> OwnedCopy | None:
    if session.get(Item, item_id) is None:
        raise NotFoundError("item", item_id)
    # Allocate in one SQLite write. Include legacy copies and retired numbers
    # so a delayed edit or removal can never address a replacement on this item.
    last_copy = select(func.coalesce(func.max(OwnedCopy.id), 0)).scalar_subquery()
    last_reserved = select(func.coalesce(func.max(CopySubmission.copy_id), 0)).scalar_subquery()
    reserve = insert(CopySubmission).values(
        copy_id=func.max(last_copy, last_reserved) + 1, item_id=item_id,
        request_id=payload.request_id, payload_hash=fingerprint,
    ).on_conflict_do_nothing(index_elements=[CopySubmission.request_id]).returning(CopySubmission.copy_id)
    copy_id = session.execute(reserve).scalar_one_or_none()
    if copy_id is not None:
        copy = OwnedCopy(id=copy_id, item_id=item_id)
        session.add(copy)
        _apply(session, copy, payload)
        return copy
    # ON CONFLICT did no work. Release SQLite's write lock before replaying.
    session.rollback()
    receipt = session.exec(select(CopySubmission).where(CopySubmission.request_id == payload.request_id)).one()
    if receipt.item_id != item_id or receipt.payload_hash != fingerprint:
        raise ConflictError("This submission was already saved. Refresh Explorer to edit the saved copy.")
    if session.get(OwnedCopy, receipt.copy_id) is None:
        raise ConflictError("The saved copy has since been removed. Start a new copy to add another.")
    session.rollback()  # End the receipt lookup before cleaning up any replayed uploads.
    return None


def _get_copy(session: Session, item_id: int, copy_id: int) -> OwnedCopy:
    copy = session.get(OwnedCopy, copy_id)
    if copy is None or copy.item_id != item_id:
        raise NotFoundError("owned_copy", copy_id)
    return copy


def update_copy(session: Session, item_id: int, copy_id: int, payload: OwnedCopyWrite) -> None:
    try:
        if (({"inventory", "completeness", "unit_serial", "installed_firmware"} | DIGITAL_COPY_FIELDS)
                .intersection(payload.model_fields_set)
                or payload.firmware_resolution or payload.service_events or payload.test_events):
            session.execute(text("BEGIN IMMEDIATE"))
        copy = _get_copy(session, item_id, copy_id)
        _apply(session, copy, payload)
        session.commit()
    except Exception:
        session.rollback()
        raise


def save_copy_with_photos(session: Session, item_id: int, payload: CopyWithPhotosWrite,
                          uploads: list[CopyPhoto], fingerprint: str) -> set[str]:
    """Commit notes and attachments together. Return files that may be discarded."""
    if payload.copy_id is None:
        copy = _new_copy(session, item_id, payload, fingerprint)
        if copy is None:
            return {photo.file_path for photo in uploads}
    else:
        copy = _get_copy(session, item_id, payload.copy_id)
        receipt = insert(CopyPhotoEditSubmission).values(
            request_id=payload.request_id, copy_id=copy.id, payload_hash=fingerprint,
        ).on_conflict_do_nothing().returning(CopyPhotoEditSubmission.request_id)
        if session.execute(receipt).scalar_one_or_none() is None:
            session.rollback()
            previous = session.get(CopyPhotoEditSubmission, payload.request_id)
            if previous is None or previous.copy_id != payload.copy_id or previous.payload_hash != fingerprint:
                raise ConflictError("This submission was already used for a different copy edit.")
            session.rollback()
            return {photo.file_path for photo in uploads}
        _apply(session, copy, payload)

    removed = set()
    existing = {photo.id: photo for photo in copy.photos}
    for change in payload.changes:
        photo = existing.pop(change.id, None)
        if photo is None or photo.file_path != change.file_path:
            raise ConflictError("The selected photo has changed. Reopen the copy and try again.")
        if change.remove:
            removed.add(photo.file_path)
            copy.photos.remove(photo)
        else:
            photo.description = change.description
    copy.photos.extend(uploads)
    if payload.photo_inventory_ids:
        session.flush()
        for photo, inventory_id in zip(uploads, payload.photo_inventory_ids, strict=True):
            if inventory_id is None:
                continue
            line = session.get(CopyComponent, inventory_id)
            if line is None or line.item_id != item_id or line.copy_id != copy.id:
                raise InvalidReferenceError("inventory", str(inventory_id), "Select a part on this copy.")
            session.add(InventoryPhoto(photo_id=photo.id, item_id=item_id, copy_id=copy.id,
                                       inventory_id=line.id))
    session.commit()
    return removed


def remove_unused_sources(session: Session, item_id: int, *, source_ids: set[UUID] | None = None) -> None:
    unused = delete(CatalogSource).where(CatalogSource.item_id == item_id)
    if source_ids is not None:
        unused = unused.where(CatalogSource.id.in_(source_ids))
    for model in (CatalogIdentifier, Component, CopyComponent, DetailRecord, Edition, Hardware,
                  ItemRelation, PlatformSupport):
        unused = unused.where(~select(model.source_id).where(model.source_id == CatalogSource.id).exists())
    session.execute(unused.execution_options(synchronize_session=False))


def delete_copy(session: Session, item_id: int, copy_id: int) -> set[str]:
    receipt = session.get(CopySubmission, copy_id)
    if receipt and receipt.item_id == item_id and session.get(OwnedCopy, copy_id) is None:
        return set()  # A retry after a successful removal.
    copy = _get_copy(session, item_id, copy_id)
    if receipt is None:
        session.add(CopySubmission(copy_id=copy_id, item_id=item_id))
    paths = {photo.file_path for photo in copy.photos}
    session.delete(copy)
    session.flush()
    remove_unused_sources(session, item_id)
    session.commit()
    return paths
