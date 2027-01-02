"""A fictional collection linking one edition, its handheld, a field guide and a repair log."""
from datetime import datetime, timezone
import json
from pathlib import Path
from uuid import uuid4

from sqlmodel import Session

from app import media
from app.db import crud
from app.db.crud import articles, copies, custom_pages, franchise_pages, tracker
from app.db.crud.firmware import resolve_firmware, set_firmware
from app.db.models import BarcodeType, ConditionType, CopyPhoto, Format, GamePlatform, OwnedCopy
from app.db.models.catalog import CatalogSource, DetailRecord
from app.db.schemas import ItemCreate, ItemUpdate
from app.db.schemas.articles import ArticleCreate
from app.db.schemas.custom_pages import CustomPageCreate
from app.db.schemas.parts import FirmwareResolution, OwnedCopyCreate
from app.db.schemas.tracker import SearchCheck, SearchWrite

from .builtin import reference_id


FIXTURES = Path(__file__).resolve().parents[4] / "docs/releases/0.10/fixtures"


def _track(session, item_id, searches):
    tracker.set_wanted(session, item_id, enabled=True)
    for name, query, checked in searches:
        search_id = uuid4()
        url = f"https://example.com/search?q={query}"
        tracker.save_search(session, item_id, search_id, SearchWrite(name=name, url=url))
        if checked:
            tracker.mark_checked(session, item_id, search_id, SearchCheck(url=url, checked_at=checked))


def _copy(session, item_id, **fields):
    copies.create_copy(session, item_id, OwnedCopyCreate(request_id=uuid4(), **fields))


def _event(day, part=None, **facts):
    return dict(id=uuid4(), inventory_id=part, data=dict(event_date=day, **facts))


def _line(component, state, count, notes=None, **observations):
    return dict(id=uuid4(), component_id=component, state=state, quantity_seen=count, notes=notes, **observations)


def _game_copies(session, game, good, sealed):
    cart, box, manual, charts, card = [part.id for part in game.components]
    loose = _line(cart, "present", 1, "Later board with flash memory.", case_stamp="07-B",
                  pcb_revision="HR-F02-02", panel_position="B-03", rom_marking="AGB-HRTE-1",
                  flash_marking="HF29L010-15", gba_header={"game_code": "HRTE", "revision": 1},
                  save_memory_report={"technology": "Flash", "source": "Tideglass reader 1.2"})
    _copy(session, game.id, notes="Loose cartridge from the flea market.", condition_type_id=good,
          condition_notes="Label rubbed along the top.", completeness="incomplete",
          inventory=[loose, _line(box, "missing", 0), _line(manual, "missing", 0),
                     _line(charts, "missing", 0), _line(card, "unknown", None)])
    chip = _line(cart, "present", 1, "Original board with battery-backed save memory.", case_stamp="12",
                 pcb_revision="HR-S01-01", panel_position="I-5", rom_marking="AGB-HRTE-0",
                 gba_header={"game_code": "HRTE", "revision": 0})
    part = chip["id"]
    _copy(session, game.id, notes="Boxed copy with both charts. Save battery replaced.",
          condition_type_id=good, condition_notes="Lower left corner of the box is creased.",
          completeness="complete",
          inventory=[chip, _line(box, "present", 1), _line(manual, "present", 1),
                     _line(charts, "present", 2), _line(card, "present", 1),
                     dict(id=uuid4(), state="extra", extra_label="Shop launch postcard", quantity_seen=1)],
          service_events=[
              _event("2025-04-03", part, pre_service_condition="Save slot empty after power off.",
                     work="Replaced the save battery.", results="Save survived a cold start.",
                     notes="Kept the original shell."),
              _event("2025-04-06", part, work="Cleaned edge contacts.", results="Booted on first try.")],
          test_events=[
              _event("2025-04-02", part, function="Save retention", result="fail", notes="Lost after five minutes."),
              _event("2025-04-04", part, function="Save retention", result="pass", notes="Reopened the harbor overnight.")])
    _copy(session, game.id, notes="Trading copy. Still looking for the west chart.", completeness="incomplete",
          inventory=[_line(cart, "present", 1, "Shell inspected only. Board unchecked.", case_stamp="03-A"),
                     _line(box, "present", 1),
                     _line(manual, "substituted", 1, "Photocopy"), _line(charts, "partial", 1, "East only"),
                     _line(card, "missing", 0)])
    _copy(session, game.id, notes="Unopened. Contents have not been checked.", condition_type_id=sealed)


def _firmware_examples(session: Session, gba: int) -> int:
    reader = crud.create_item(session, ItemCreate(
        titles=[dict(title_text="Tideglass Cartridge Reader", language_code="en")],
        components=[dict(id=uuid4(), kind="Device", label="Device", quantity=1)],
        details=dict(type_name="hardware", kind="Cartridge reader", family="Tideglass", model="TG-1",
                     color="Sea green", revision="B"),
        platform_support=[dict(id=uuid4(), platform_id=gba, role="reads", support="limited",
                               restrictions="Reads cartridge headers only. Cannot run games.")],
        description="A fictional workshop reader. Compare the updated, reviewed and unresolved units in Copies.",
        tags=["demo", "workshop"],
    ))
    _copy(session, reader.id, unit_serial="TG-001", installed_firmware="1.0",
          notes="Bench reader. Updated from 1.0 to 1.2 after a failed header read.")
    _copy(session, reader.id, unit_serial="TG-002", installed_firmware="1.1",
          notes="Travel reader. The settings screen confirmed 1.1 after a conflicting report.")
    _copy(session, reader.id, unit_serial="TG-003", installed_firmware="1.2",
          notes="Loan reader. Compare both readings in Copy Editor before choosing a version.")
    units = {unit.unit_serial: unit.id for unit in crud.get_item(session, reader.id).owned_copies}
    set_firmware(session, session.get(OwnedCopy, units["TG-001"]), "1.2")

    # A normal edit supersedes the old value. These independent reports must coexist for review.
    for serial, version in [("TG-002", "1.0"), ("TG-003", "1.3")]:
        source = CatalogSource(id=uuid4(), item_id=reader.id, method="report", locator="Workshop diagnostic log")
        session.add(source)
        session.add(DetailRecord(
            id=uuid4(), item_id=reader.id, copy_id=units[serial], source_id=source.id,
            kind="machine", schema_rev=1, status="accepted", recorded_at=datetime.now(timezone.utc),
            data_json=json.dumps({"installed_firmware": version}),
        ))
    session.flush()
    travel = next(unit for unit in crud.get_item(session, reader.id).owned_copies if unit.id == units["TG-002"])
    resolve_firmware(session, session.get(OwnedCopy, travel.id),
                     FirmwareResolution(chosen="1.1", reviewed=travel.firmware_conflicts))
    session.commit()
    return reader.id


def _exhibit(session, game_id, guide_id, handheld_id, reader_id, gallery):
    session.commit()
    article = articles.create_article(session, ArticleCreate(title="The disappearing save", blocks=[
        dict(kind="text", text="The boxed cartridge lost its save after five minutes without power. "
             "A new battery kept the same voyage overnight. Compare the two dated tests in Copies."),
        dict(kind="item-link", item_id=game_id), dict(kind="gallery", entries=gallery),
    ]))
    session.commit()
    page = custom_pages.create_page(session, CustomPageCreate(title="Harbor Routes collection tour", blocks=[
        dict(id=uuid4(), kind="text", text="Compare the loose cartridge with the boxed copy in Copies. "
             "Both report HRTE. The loose cartridge has software revision 1 and flash memory. The boxed copy has software revision 0 "
             "and a battery repair. Only the stamp was checked on the trading copy. The fourth copy is sealed."),
        dict(id=uuid4(), kind="link", target_kind="item", target_id=game_id),
        dict(id=uuid4(), kind="gallery", entries=gallery),
        dict(id=uuid4(), kind="link", target_kind="article", target_id=article.id),
        dict(id=uuid4(), kind="link", target_kind="item", target_id=handheld_id),
        dict(id=uuid4(), kind="text", text="Open Firmware evidence on the Tideglass readers. "
             "The bench unit has an update and the travel unit has a disputed reading. "
             "Open the loan unit in Copy Editor to review its two versions."),
        dict(id=uuid4(), kind="link", target_kind="item", target_id=reader_id),
        dict(id=uuid4(), kind="text", text="Open Tracker for the missing west chart and the wanted field guide."),
        dict(id=uuid4(), kind="link", target_kind="item", target_id=guide_id),
    ]))
    print(f"Open collection://custom/{page.id} for the Harbor Routes collection tour.")


def seed_harbor(session: Session, *, nintendo: int, franchise: int) -> None:
    gba = reference_id(session, GamePlatform, "Game Boy Advance")
    gb = reference_id(session, GamePlatform, "Game Boy")
    ds = reference_id(session, GamePlatform, "Nintendo DS")
    good = reference_id(session, ConditionType, "Good")
    sealed = reference_id(session, ConditionType, "Sealed")
    handheld = crud.create_item(session, ItemCreate(
        titles=[dict(title_text="Game Boy Advance (Indigo)", language_code="en")],
        components=[dict(id=uuid4(), kind="Device", label="Device", quantity=1)],
        details=dict(type_name="hardware", kind="Handheld", family="Game Boy", model="AGB-001",
                     color="Indigo", revision="01"),
        platform_support=[dict(id=uuid4(), platform_id=gba, role="accepts", support="native"),
                          dict(id=uuid4(), platform_id=gb, role="accepts", support="backward")],
        company_credits=[dict(company_id=nintendo, role_name="Manufacturer")],
        description="Two demonstration units of the same model. Open Edit copy for each fictional serial.",
        tags=["demo", "handheld"],
    ))
    _copy(session, handheld.id, unit_serial="00-DEMO-A01", condition_type_id=good, notes="Bench unit",
          service_events=[_event("2025-03-14", work="Cleaned the power switch.", results="Stable power.")],
          test_events=[_event("2025-03-13", function="Power switch", result="intermittent"),
                       _event("2025-03-15", function="Power switch", result="pass")])
    _copy(session, handheld.id, unit_serial="00-DEMO-B02", notes="Spare unit",
          test_events=[_event("2025-03-15", function="Link port", result="untested", notes="No cable available.")])

    guide = crud.create_item(session, ItemCreate(
        titles=[dict(title_text="Harbor Routes Field Guide", language_code="en")],
        components=[dict(id=uuid4(), kind="Volume", label="Volume", quantity=1)],
        details=dict(type_name="book", page_count=96), format_id=reference_id(session, Format, "Paperback"), is_owned=False,
        edition=dict(edition_label="Pocket guide", printing="Second printing"),
        tags=["demo"], franchise_ids=[franchise], description="Wanted for the fold-out map of the west channel.",
    ))
    guide_cover = media.store_cover(guide.id, (FIXTURES / "book.png").read_bytes(), "image/png")
    crud.update_item(session, guide.id, ItemUpdate(cover_image_path=guide_cover))
    _track(session, guide.id, [("Pocket guide with map", "harbor+routes+guide", None)])

    game = crud.create_item(session, ItemCreate(
        titles=[dict(title_text="Harbor Routes", language_code="en")],
        details=dict(type_name="game", game_platform_id=gba), format_id=reference_id(session, Format, "Cartridge"), franchise_ids=[franchise],
        languages=[dict(language_code="en", ui=True, text=True)], selected_language_code="en",
        description="Chart a passage between the islands before the fog closes in. "
                    "This fictional release includes separate east and west navigation charts.",
        tags=["demo", "navigation"], barcodes=[dict(code="HR-AGB-001", barcode_type_id=reference_id(session, BarcodeType, "Other"))],
        edition=dict(edition_label="Navigator edition", series="Island passages", volume_label="Vol. 1",
                     printing="First printing", variant="Blue label", packaging="Folding carton",
                     release_label="2003-05", release_precision="month"),
        platform_support=[dict(id=uuid4(), platform_id=ds, role="playable on", support="limited",
                               restrictions="Single player only. No link cable mode.")],
        components=[dict(id=uuid4(), kind=kind, label=label, quantity=count, medium=medium, role=role,
                         optional=kind != "cartridge")
                    for kind, label, count, medium, role in [
                        ("cartridge", "Game cartridge", 1, "ROM cartridge", "Game"),
                        ("box", "Retail box", 1, "Cardboard", "Packaging"),
                        ("manual", "Instruction booklet", 1, "Paper", "Instructions"),
                        ("map", "Navigation charts", 2, "Paper", "East and west maps"),
                        ("card", "Registration card", 1, "Paper", "Optional insert")]],
    ))
    _game_copies(session, game, good, sealed)
    cover = media.store_cover(game.id, (FIXTURES / "game.png").read_bytes(), "image/png")
    box = media.store_copy_photo(game.id, (FIXTURES / "worn-box.png").read_bytes(), "image/png")
    boxed = next(copy for copy in crud.get_item(session, game.id).owned_copies if copy.service_events)
    session.add(CopyPhoto(owned_copy_id=boxed.id, file_path=box, name="worn-box.png", description="Creased box corner"))
    session.commit()
    gallery = [dict(path=cover, caption="Navigator edition"), dict(path=box, caption="Wear on the boxed copy")]
    blocks = [dict(id=uuid4(), kind="section", section=name, column="main" if i < 3 else "sidebar")
              for i, name in enumerate(("info", "copies", "description", "cover", "barcodes", "languages"))]
    blocks.insert(1, dict(id=uuid4(), kind="link", target_kind="item", target_id=handheld.id))
    blocks.append(dict(id=uuid4(), kind="gallery", entries=gallery, column="sidebar"))
    crud.update_item(session, game.id, ItemUpdate(cover_image_path=cover,
                     icon_image_path=media.store_icon_from_cover(game.id, cover),
                     page_layout=dict(theme="midnight", blocks=blocks)))
    _track(session, game.id, [("Replacement west chart", "harbor+routes+west+chart", "2025-04-07T14:30:00Z"),
                              ("Original manual", "harbor+routes+manual", None)])
    franchise_pages.save_franchise_page(session, franchise, "A cartridge game and its companion guide. "
                                        "The game is on the shelf. The guide is still on the wanted list.")
    reader_id = _firmware_examples(session, gba)
    _exhibit(session, game.id, guide.id, handheld.id, reader_id, gallery)
