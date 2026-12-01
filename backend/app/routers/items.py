"""Catalog reads/writes and composition of item-specific endpoints."""
from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.exceptions import RequestValidationError
from sqlmodel import Session

from app.database import get_session
from app.db import crud
from app.db.schemas import ItemCreate, ItemListEntryRead, ItemRead, ItemSortDirection, ItemSortField, ItemUpdate, Page
from . import item_copies, item_images

router = APIRouter(prefix="/items", tags=["items"])

# Errors (404 item_not_found, 422 invalid_reference, 409 ...) are raised by crud as
# AppError subclasses and turned into JSON by app.errors, so routes stay thin.


# Declared before "/{item_id}" so "itemlist" is not parsed as an id.
@router.get("/itemlist", response_model=Page[ItemListEntryRead])
def item_list(
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    sort_by: ItemSortField | None = None,
    sort_direction: ItemSortDirection = "asc",
    item_type: str | None = Query(None, min_length=1),
    q: str = Query("", description="Text contained in any title or short title, case-insensitive."),
    is_owned: bool | None = None,
    release_date_from: date | None = Query(None, description="Inclusive earliest release date."),
    release_date_to: date | None = Query(None, description="Inclusive latest release date."),
    date_added_from: date | None = Query(None, description="Inclusive earliest date added."),
    date_added_to: date | None = Query(None, description="Inclusive latest date added."),
    session: Session = Depends(get_session),
):
    for field, lower, upper in (
        ("release_date_to", release_date_from, release_date_to),
        ("date_added_to", date_added_from, date_added_to),
    ):
        if lower is not None and upper is not None and lower > upper:
            raise RequestValidationError([{
                "type": "value_error", "loc": ("query", field),
                "msg": "End date must be on or after start date", "input": upper.isoformat(),
            }])
    return crud.get_item_list(
        session, offset, limit, sort_by, sort_direction, item_type, q,
        is_owned=is_owned, release_date_from=release_date_from, release_date_to=release_date_to,
        date_added_from=date_added_from, date_added_to=date_added_to,
    )


@router.get("/{item_id}", response_model=ItemRead)
def get_item(item_id: int, session: Session = Depends(get_session)):
    return crud.get_item(session, item_id)


@router.post("/", response_model=ItemRead, status_code=status.HTTP_201_CREATED)
def create_item(payload: ItemCreate, session: Session = Depends(get_session)):
    return crud.create_item(session, payload)


@router.patch("/{item_id}", response_model=ItemRead)
def update_item(item_id: int, payload: ItemUpdate, session: Session = Depends(get_session)):
    return crud.update_item(session, item_id, payload)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int, session: Session = Depends(get_session)):
    crud.delete_item(session, item_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


router.include_router(item_copies.router)
router.include_router(item_images.router)
