from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.database import get_session
from app.db.crud import tracker
from app.db.schemas.tracker import SearchCheck, SearchRead, SearchWrite, WantedRead

router = APIRouter(prefix="/wanted", tags=["tracker"])
Database = Annotated[Session, Depends(get_session)]
SEARCH = "/{item_id}/searches/{search_id}"


@router.get("/")
def list_wanted(session: Database) -> list[WantedRead]:
    return tracker.wanted(session)


@router.put("/{item_id}", status_code=204)
def add_wanted(item_id: int, session: Database):
    tracker.set_wanted(session, item_id, enabled=True)


@router.delete("/{item_id}", status_code=204)
def remove_wanted(item_id: int, session: Database):
    tracker.set_wanted(session, item_id, enabled=False)


@router.get(SEARCH)
def get_search(item_id: int, search_id: UUID, session: Database) -> SearchRead:
    return tracker.describe_search(tracker.existing_search(session, item_id, search_id))


@router.put(SEARCH, status_code=204)
def save_search(item_id: int, search_id: UUID, draft: SearchWrite, session: Database):
    tracker.save_search(session, item_id, search_id, draft)


@router.delete(SEARCH, status_code=204)
def remove_search(item_id: int, search_id: UUID, session: Database):
    tracker.remove_search(session, item_id, search_id)


@router.post(SEARCH + "/check", status_code=204)
def mark_checked(item_id: int, search_id: UUID, check: SearchCheck, session: Database):
    tracker.mark_checked(session, item_id, search_id, check)
