from collections import defaultdict
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import text
from sqlmodel import Session, select

from app.db.models import Edition, Format, GamePlatform, Item, SavedSearch, VideoGame, WantedEntry
from app.db.schemas.tracker import SearchCheck, SearchRead, SearchWrite, WantedRead
from app.errors import ConflictError, NotFoundError
from .reads import item_list_query


def describe_search(search: SavedSearch) -> SearchRead:
    return SearchRead(id=search.id, name=search.name, url=search.url,
                      last_checked_at=search.last_checked_at)


def wanted(session: Session) -> list[WantedRead]:
    searches = defaultdict(list)
    for search in session.exec(select(SavedSearch).order_by(SavedSearch.last_checked_at, SavedSearch.position)):
        searches[search.item_id].append(describe_search(search))
    query = (
        item_list_query()
        .add_columns(WantedEntry.added_at, Edition.edition_label, Format.name.label("format_name"),
                     GamePlatform.name.label("platform_name"))
        .join(WantedEntry, WantedEntry.item_id == Item.id)
        .outerjoin(Edition, Edition.item_id == Item.id)
        .outerjoin(Format, Format.id == Item.format_id)
        .outerjoin(VideoGame, VideoGame.id == Item.id)
        .outerjoin(GamePlatform, GamePlatform.id == VideoGame.game_platform_id)
        .order_by(WantedEntry.added_at, Item.id)
    )
    return [WantedRead(item=row._mapping, added_at=row.added_at,
                       searches=searches[row.id]) for row in session.exec(query)]


def set_wanted(session: Session, item_id: int, *, enabled: bool):
    session.execute(text("BEGIN IMMEDIATE"))
    entry = session.get(WantedEntry, item_id)
    if enabled and not entry:
        if not session.get(Item, item_id):
            raise NotFoundError("item", item_id)
        session.add(WantedEntry(item_id=item_id, added_at=datetime.now(timezone.utc)))
    elif not enabled and entry:
        session.delete(entry)
    session.commit()


def save_search(session: Session, item_id: int, search_id: UUID, draft: SearchWrite):
    # Serialize position allocation and compare against the version the collector reviewed.
    session.execute(text("BEGIN IMMEDIATE"))
    entry = session.get(WantedEntry, item_id)
    if not entry:
        raise NotFoundError("wanted_entry", item_id)
    search = session.get(SavedSearch, search_id)
    if search and search.item_id == item_id and (search.name, search.url) == (draft.name, draft.url):
        return
    if not search and draft.previous is None:
        last = session.exec(select(SavedSearch.position).where(
            SavedSearch.item_id == item_id).order_by(SavedSearch.position.desc()).limit(1)).first()
        search = SavedSearch(id=search_id, item_id=item_id, name=draft.name, url=draft.url,
                             position=0 if last is None else last + 1)
    elif search and search.item_id == item_id and draft.previous == describe_search(search):
        if search.url != draft.url:
            search.last_checked_at = None
        search.name, search.url = draft.name, draft.url
    else:
        raise ConflictError("Search changed. Refresh Tracker and review the saved link.")
    session.add(search)
    session.commit()


def existing_search(session: Session, item_id: int, search_id: UUID) -> SavedSearch:
    search = session.get(SavedSearch, search_id)
    if not search or search.item_id != item_id:
        raise NotFoundError("saved_search", str(search_id))
    return search


def mark_checked(session: Session, item_id: int, search_id: UUID, check: SearchCheck):
    session.execute(text("BEGIN IMMEDIATE"))
    search = existing_search(session, item_id, search_id)
    if search.url != check.url:
        raise ConflictError("Destination changed. Refresh Tracker and check the new link.")
    checked = check.checked_at
    if search.last_checked_at is None or checked > search.last_checked_at:
        search.last_checked_at = checked
    session.commit()


def remove_search(session: Session, item_id: int, search_id: UUID):
    session.execute(text("BEGIN IMMEDIATE"))
    search = session.get(SavedSearch, search_id)
    if search and search.item_id == item_id:
        session.delete(search)
    session.commit()
