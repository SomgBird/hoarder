"""Platform claims and their sources share the item's transaction."""
from uuid import UUID, uuid4

from sqlmodel import Session, select

from app.db.models import CatalogSource, GamePlatform, PlatformSupport
from app.db.schemas.platforms import PlatformSupportRead, PlatformSupportWrite
from app.errors import ConflictError, InvalidReferenceError
from app.names import name_key

from .lookups import _require_many


def read_platform_support(session: Session, item_id: int) -> list[PlatformSupportRead]:
    query = (
        select(PlatformSupport, GamePlatform, CatalogSource)
        .join(GamePlatform, GamePlatform.id == PlatformSupport.platform_id)
        .join(CatalogSource, CatalogSource.id == PlatformSupport.source_id)
        .where(PlatformSupport.item_id == item_id)
        .order_by(PlatformSupport.role, GamePlatform.name, PlatformSupport.id)
    )
    return [
        PlatformSupportRead(**row.model_dump(exclude={"item_id"}), platform=platform,
                            source_method=source.method,
                            source_locator=source.locator)
        for row, platform, source in session.exec(query)
    ]


def require_item_source(session: Session, item_id: int, source_id: UUID) -> None:
    source = session.get(CatalogSource, source_id)
    if source is None or source.item_id != item_id:
        raise InvalidReferenceError("catalog_source", str(source_id))


def replace_platform_support(session: Session, item_id: int, type_name: str,
                             drafts: list[PlatformSupportWrite]) -> None:
    if drafts and type_name not in {"game", "hardware"}:
        raise ConflictError("Only games and hardware support platforms.", code="item_type_mismatch")
    ids = {line.id for line in drafts}
    roles = {(line.platform_id, name_key(line.role)) for line in drafts}
    if len(ids) != len(drafts) or len(roles) != len(drafts):
        raise ConflictError("Use distinct IDs and one entry per platform and role.", code="duplicate_support")
    if type_name == "game" and any(role == "primary" for _, role in roles):
        raise ConflictError("Set the primary game platform in game details.", code="primary_platform")
    _require_many(session, GamePlatform, [line.platform_id for line in drafts], "game_platform")
    rows = session.exec(select(PlatformSupport).where(PlatformSupport.item_id == item_id))
    existing = {row.id: row for row in rows}
    new_ids = ids.difference(existing)
    if new_ids:
        collision = select(PlatformSupport.id).where(PlatformSupport.id.in_(new_ids))
        if session.exec(collision.limit(1)).first() is not None:
            raise ConflictError("Platform support belongs to another item.", code="support_owner_mismatch")

    replacements = []
    for line in drafts:
        previous = existing.get(line.id)
        values = line.model_dump(exclude_unset=True)
        if line.source_id is not None:
            require_item_source(session, item_id, line.source_id)
        elif previous is None:
            source = CatalogSource(id=uuid4(), item_id=item_id, method="manual")
            session.add(source)
            values["source_id"] = source.id
        if previous is not None:
            if line.source_id is None:
                values.pop("source_id", None)
            values = previous.model_dump(exclude={"item_id"}) | values
        replacements.append(PlatformSupport(item_id=item_id, **values))

    # Release unique platform/role pairs before inserting the same UUIDs in swapped roles.
    for row in existing.values():
        session.delete(row)
    session.flush()
    session.add_all(replacements)
