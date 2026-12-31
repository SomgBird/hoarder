"""Owned-copy endpoints, including atomic metadata and photo submissions."""
from hashlib import sha256
from pathlib import PureWindowsPath
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import Json
from sqlmodel import Session

from app.database import get_session
from app.db import crud
from app.db.crud import copies
from app.db.models import CopyPhoto
from app.db.schemas import ItemRead
from app.db.schemas.parts import CopyWithPhotosWrite, OwnedCopyCreate, OwnedCopyWrite
from app.errors import AppError
from app.media import remove_unused_images, store_copy_photo
from .uploads import read_image

# Mounted under /items by the catalog router.
router = APIRouter()


@router.post("/{item_id}/copies", response_model=ItemRead)
def create_copy(item_id: int, payload: OwnedCopyCreate, session: Session = Depends(get_session)):
    copies.create_copy(session, item_id, payload)
    return crud.get_item(session, item_id)


@router.post("/{item_id}/copies/with-photos", response_model=ItemRead)
def save_copy_with_photos(
    item_id: int,
    draft: Annotated[Json[CopyWithPhotosWrite], Form()],
    files: Annotated[list[UploadFile], File()] = [],
    session: Session = Depends(get_session),
):
    if len(files) != len(draft.descriptions):
        raise AppError("Supply one description per uploaded photo. A description can be empty.")
    if draft.photo_inventory_ids is not None and len(files) != len(draft.photo_inventory_ids):
        raise AppError("Supply one inventory ID per uploaded photo. An ID can be empty.")
    fingerprint = sha256(copies.submission_bytes(draft))
    uploads = []
    try:
        for file, description in zip(files, draft.descriptions):
            content = read_image(file)
            name = PureWindowsPath(file.filename or "Photo").name
            try:
                path = store_copy_photo(item_id, content, file.content_type)
            except AppError as error:
                raise AppError(f"{name}: {error.message}", code=error.code) from error
            uploads.append(CopyPhoto(file_path=path, name=name, description=description))
            fingerprint.update(sha256(name.encode()).digest())
            fingerprint.update(sha256(content).digest())
        unused = copies.save_copy_with_photos(session, item_id, draft, uploads, fingerprint.hexdigest())
    except Exception:
        session.rollback()
        remove_unused_images(session, (photo.file_path for photo in uploads))
        raise
    remove_unused_images(session, unused)
    return crud.get_item(session, item_id)


@router.put("/{item_id}/copies/{copy_id}", response_model=ItemRead)
def update_copy(item_id: int, copy_id: int, payload: OwnedCopyWrite, session: Session = Depends(get_session)):
    copies.update_copy(session, item_id, copy_id, payload)
    return crud.get_item(session, item_id)


@router.delete("/{item_id}/copies/{copy_id}", response_model=ItemRead)
def delete_copy(item_id: int, copy_id: int, session: Session = Depends(get_session)):
    unused = copies.delete_copy(session, item_id, copy_id)
    remove_unused_images(session, unused)
    return crud.get_item(session, item_id)
