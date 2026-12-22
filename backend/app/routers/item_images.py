"""Cover/icon uploads and generated icons for existing catalog items."""
from fastapi import APIRouter, Depends, File, UploadFile
from sqlmodel import Session

from app.database import get_session
from app.db import crud
from app.db.models import Item
from app.db.schemas import ItemRead, ItemUpdate
from app.errors import NotFoundError
from app.media import remove_unused_images, store_cover, store_icon, store_icon_from_cover
from .uploads import read_image

# Mounted under /items by the catalog router.
router = APIRouter()


@router.post("/{item_id}/cover", response_model=ItemRead)
def upload_cover(item_id: int, file: UploadFile = File(...), session: Session = Depends(get_session)):
    return _upload_image(item_id, file, session, "cover")


@router.post("/{item_id}/icon", response_model=ItemRead)
def upload_icon(item_id: int, file: UploadFile = File(...), session: Session = Depends(get_session)):
    return _upload_image(item_id, file, session, "icon")


@router.post("/{item_id}/icon/from-cover", response_model=ItemRead)
def generate_icon_from_cover(item_id: int, session: Session = Depends(get_session)):
    item = session.get(Item, item_id)
    if item is None:
        raise NotFoundError("item", item_id)
    path = store_icon_from_cover(item_id, item.cover_image_path)
    return _replace_image(item_id, path, session, "icon")


def _upload_image(item_id: int, file: UploadFile, session: Session, kind: str):
    item = session.get(Item, item_id)
    if item is None:
        raise NotFoundError("item", item_id)
    path = (store_cover if kind == "cover" else store_icon)(item_id, read_image(file), file.content_type)
    return _replace_image(item_id, path, session, kind)


def _replace_image(item_id: int, path: str, session: Session, kind: str):
    field = f"{kind}_image_path"
    try:
        return crud.update_item(session, item_id, ItemUpdate(**{field: path}))
    except Exception:
        session.rollback()
        remove_unused_images(session, [path])
        raise
