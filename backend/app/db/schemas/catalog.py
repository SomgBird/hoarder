"""Revision 1 detail vocabulary shared by staged validation and catalog writers."""
from datetime import date
from typing import Annotated, Literal

from pydantic import (
    AfterValidator, AliasChoices, BaseModel, ConfigDict, Field, StringConstraints, create_model, model_validator,
)


Text = Annotated[str, StringConstraints(min_length=1, max_length=4096, pattern=r"\S")]
PrintedMarking = Annotated[str, Field(max_length=256, pattern=r"^[^\r\n\x00]*[^\s\x00][^\r\n\x00]*$")]
EXPECTED_DISC_SOURCE = "page_editor_expected_disc"
EXPECTED_CARTRIDGE_SOURCE = "page_editor_expected_cartridge"
EXPECTED_CARTRIDGE_TERRITORY_SOURCE = "page_editor_expected_cartridge_territory"
EXPECTED_CARTRIDGE_DETAILS_SOURCE = "page_editor_expected_cartridge_details"
Count = Annotated[int, Field(ge=0, le=2**63 - 1)]
Positive = Annotated[int, Field(gt=0, le=2**63 - 1)]
Byte = Annotated[int, Field(ge=0, le=255)]
Quantity = Annotated[float, Field(ge=0, le=1e18, allow_inf_nan=False)]


def validate_event_date(value: str) -> str:
    return date.fromisoformat(value).isoformat()


CalendarDate = Annotated[str, StringConstraints(pattern=r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$"),
                         AfterValidator(validate_event_date)]
TestResult = Literal["pass", "fail", "intermittent", "untested"]


class DetailFields(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class ExpectedDiscMedia(DetailFields):
    family: PrintedMarking | None = None
    region: PrintedMarking | None = None
    catalog_id: PrintedMarking | None = None


class ExpectedDiscBuild(DetailFields):
    original_version: PrintedMarking | None = None
    extra_download: bool | None = None
    required_accessories: PrintedMarking | None = None


class ExpectedDisc(ExpectedDiscMedia, ExpectedDiscBuild):
    pass


class ExpectedCartridgeFamily(DetailFields):
    family: PrintedMarking | None = None


class ExpectedCartridgeTerritory(DetailFields):
    territory: PrintedMarking | None = None


class ExpectedCartridgeRevision(DetailFields):
    printed_revision: PrintedMarking | None = None


class ExpectedCartridgeReleaseRecord(ExpectedCartridgeRevision):
    # Use the release profile's existing field so earlier schema 5 readers can validate the archive.
    printed_revision: PrintedMarking | None = Field(
        default=None, validation_alias=AliasChoices("publication_label", "printed_revision"),
        serialization_alias="publication_label",
    )


class ExpectedCartridgeBoard(DetailFields):
    pcb_revision: PrintedMarking | None = None


class ExpectedCartridgeFeatures(DetailFields):
    memory_type: PrintedMarking | None = None
    rtc: bool | None = None
    sensors: PrintedMarking | None = None
    link_mode: PrintedMarking | None = None


class ExpectedCartridge(
    ExpectedCartridgeFamily, ExpectedCartridgeTerritory, ExpectedCartridgeRevision,
    ExpectedCartridgeBoard, ExpectedCartridgeFeatures,
):
    pass


EXPECTED_PART_PROFILES = {
    EXPECTED_DISC_SOURCE: {"disc": ExpectedDiscMedia, "game_build": ExpectedDiscBuild},
    EXPECTED_CARTRIDGE_SOURCE: {"cartridge": ExpectedCartridgeFamily},
    EXPECTED_CARTRIDGE_TERRITORY_SOURCE: {"release": ExpectedCartridgeTerritory},
    EXPECTED_CARTRIDGE_DETAILS_SOURCE: {
        "release": ExpectedCartridgeReleaseRecord,
        "board_part": ExpectedCartridgeBoard,
        "cartridge": ExpectedCartridgeFeatures,
    },
}

OBSERVED_DISC_SOURCE = "copy_editor_observed_disc"
READABLE_DISC_SOURCE = "copy_editor_readable_disc"
DISC_TRACK_LAYOUT_SOURCE = "copy_editor_disc_track_layout"
DiscRingKind = Literal["matrix", "mastering", "mould"]
MAX_DISC_RING_MARKS = 64


class ObservedDiscMedia(DetailFields):
    catalog_id: PrintedMarking | None = None
    side: PrintedMarking | None = None
    layers: Annotated[int, Field(ge=1, le=2**53 - 1)] | None = None


class DiscRingMark(DetailFields):
    kind: DiscRingKind
    location: PrintedMarking | None = None
    value: PrintedMarking


class ReadableDiscVolume(DetailFields):
    volume_id: PrintedMarking | None = None


class ReadableDiscBuild(DetailFields):
    original_version: PrintedMarking | None = None


class DiscTrackLayout(DetailFields):
    track_layout: PrintedMarking | None = None


# Keep new fields in separate records so older readers can still validate pressing details.
OBSERVED_DISC_PROFILES = {
    (OBSERVED_DISC_SOURCE, "disc"): ObservedDiscMedia,
    (READABLE_DISC_SOURCE, "disc"): ReadableDiscVolume,
    (READABLE_DISC_SOURCE, "game_build"): ReadableDiscBuild,
    (DISC_TRACK_LAYOUT_SOURCE, "disc"): DiscTrackLayout,
}


class ObservedDisc(ObservedDiscMedia, ReadableDiscVolume, ReadableDiscBuild, DiscTrackLayout):
    ring_marks: list[DiscRingMark] | None = Field(default=None, max_length=MAX_DISC_RING_MARKS)

    @model_validator(mode="after")
    def validate_ring_marks(self):
        marks = self.ring_marks or []
        if len({(mark.kind, mark.location, mark.value) for mark in marks}) != len(marks):
            raise ValueError("Record each ring marking once per location.")
        return self


DIGITAL_RELEASE_SOURCE = "page_editor_digital_release"
DIGITAL_RELEASE_ID_SCHEMES = {"product_id": "store_product", "package_id": "store_package"}
DigitalReleaseType = Literal["base_game", "dlc", "bundle"]
PublishedByteCount = Annotated[int, Field(ge=0, le=2**53 - 1)]


class DigitalReleaseDetails(DetailFields):
    provider: PrintedMarking | None = None
    release_type: DigitalReleaseType | None = None
    version: PrintedMarking | None = None
    build: PrintedMarking | None = None
    os: PrintedMarking | None = None
    architecture: PrintedMarking | None = None
    download_size: PrintedMarking | None = None
    access_model: PrintedMarking | None = None
    delivery: PrintedMarking | None = None
    container: PrintedMarking | None = None
    file_bytes: PublishedByteCount | None = None
    runtime: PrintedMarking | None = None
    requirements: PrintedMarking | None = None
    network: PrintedMarking | None = None
    offline: PrintedMarking | None = None


class DigitalRelease(DigitalReleaseDetails):
    product_id: PrintedMarking | None = None
    package_id: PrintedMarking | None = None


DIGITAL_ENTITLEMENT_SOURCE = "copy_editor_digital_entitlement"


class DigitalEntitlementFacts(DetailFields):
    license: PrintedMarking | None = None
    expiry: CalendarDate | None = None


class DigitalAccessTerms(DetailFields):
    access_start: CalendarDate | None = None
    redemption: Literal["redeemed", "unredeemed", "not_applicable"] | None = None


class DigitalEntitlement(DigitalAccessTerms, DigitalEntitlementFacts):
    pass


DIGITAL_COPY_EVIDENCE_SOURCE = "copy_editor_digital_evidence"


class DigitalCopyAcquisition(DetailFields):
    date: CalendarDate | None = None


class DigitalCopyBuild(DetailFields):
    installed_version: PrintedMarking | None = None
    update_version: PrintedMarking | None = None


class DigitalCopyFileReport(DetailFields):
    checks: Text | None = None
    digest_scheme: Annotated[str, StringConstraints(max_length=64, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_.+-]*$")] | None = None
    digest: PrintedMarking | None = None

    def has_complete_digest(self) -> bool:
        return (self.digest_scheme is None) == (self.digest is None)


class DigitalCopyEvidence(DetailFields):
    acquisition: DigitalCopyAcquisition | None = None
    game_build: DigitalCopyBuild | None = None
    file_report: DigitalCopyFileReport | None = None


DIGITAL_COPY_EVIDENCE_PROFILES = {
    "acquisition": DigitalCopyAcquisition, "game_build": DigitalCopyBuild, "file_report": DigitalCopyFileReport,
}
DIGITAL_COPY_PROFILES = {
    (DIGITAL_ENTITLEMENT_SOURCE, "entitlement"): DigitalEntitlementFacts,
    (DIGITAL_COPY_EVIDENCE_SOURCE, "entitlement"): DigitalAccessTerms,
    **{(DIGITAL_COPY_EVIDENCE_SOURCE, kind): profile for kind, profile in DIGITAL_COPY_EVIDENCE_PROFILES.items()},
}


class LegacyServiceEventFacts(DetailFields):
    event_date: Text | None = None
    work: Text | None = None
    symptom: Text | None = None
    replacement: Text | None = None
    history: Text | None = None
    next_check: Text | None = None


class ServiceEventFacts(LegacyServiceEventFacts):
    pre_service_condition: Text | None = None
    results: Text | None = None
    notes: Text | None = None


class TestEventFacts(DetailFields):
    event_date: Text | None = None
    function: Text | None = None
    setup: Text | None = None
    model: Text | None = None
    symptom: Text | None = None
    next_check: Text | None = None
    result: TestResult | None = None
    notes: Text | None = None


def profile(name: str, labels: str, **typed) -> type[DetailFields]:
    fields = {key: Text for key in labels.split()}
    fields.update(typed)
    return create_model(name, __base__=DetailFields, **{key: (kind | None, None) for key, kind in fields.items()})


PROFILES = {
    "release": profile("Release", "market manufacture_country territory authority rating publication_label "
                       "channel region_scheme region", original_year=Positive, run_size=Positive),
    "measurement": profile("Measurement", "subject axis unit reference", value=Quantity, includes_base=bool,
                           includes_packaging=bool),
    "publication": profile("Publication", "binding board cover trim paper currency printing_key pagination plates "
                           "series_number cover_date supplement layout accessibility modified_date",
                           price_minor=Count, currency_scale=Count, abridged=bool),
    "contents": profile("Contents", "title contributor first_page last_page chapter program",
                        position=Count, start_seconds=Count, duration_seconds=Count),
    "play": profile("Play", "mode rules_revision mechanics online controllers save_method accessory dependencies",
                    min_players=Positive, max_players=Positive, min_minutes=Count, max_minutes=Count, age=Count),
    "print_kit": profile("PrintKit", "file_revision sheet_size duplex_edge stock cutting materials assembly",
                         sheets=Count, scale_percent=Annotated[float, Field(gt=0, le=1e6)]),
    "collectible": profile("Collectible", "character line sculpt pose finish materials color articulation system "
                           "faction unit base build_options theme inventory_revision", spare=bool),
    "cartridge": profile("Cartridge", "family shell connector mapper mirroring memory_type timing enhanced_models "
                         "controller save_support battery_role sensors link_mode", memory_bytes=Count, rtc=bool),
    "game_header": profile("GameHeader", "family internal_title maker_code game_code destination flags unit device "
                           "reserved", revision=Byte, complement=Byte, fixed_byte=Byte, logo_valid=bool,
                           complement_valid=bool, rom_bytes=Count, ram_bytes=Count),
    "game_build": profile("GameBuild", "channel original_version installed_version update_version branch region timing "
                          "delivery_window required_firmware modes host_restrictions", addon=bool, install_bytes=Count,
                          storage_blocks=Count, on_carrier=bool, extra_download=bool,
                          required_accessories=PrintedMarking),
    "board_part": profile("BoardPart", "pcb_revision panel_position designator function maker marking lot date_code "
                          "chemistry purpose inferred_date", capacity_bytes=Count),
    "disc": profile("Disc", "family side role volume_id region_scheme region revision track_layout playback",
                    catalog_id=PrintedMarking, diameter_mm=Quantity, layers=Positive, index=Positive, count=Positive,
                    capacity_bytes=Count),
    "video": profile("Video", "cut censorship standard cassette speed aspect resolution codec gamut hdr",
                     anamorphic=bool, frame_rate_numerator=Positive, frame_rate_denominator=Positive, bit_depth=Positive),
    "track": profile("Track", "type language code codec channels", position=Count, sample_rate=Positive,
                     bitrate=Positive, duration_seconds=Count, commentary=bool, captions=bool, forced=bool,
                     descriptive=bool, default=bool),
    "digital": profile("Digital", "provider delivery access_model version build os architecture runtime requirements "
                       "offline network container", release_type=DigitalReleaseType,
                       download_size=PrintedMarking, file_bytes=Count),
    "machine": profile("Machine", "cpu gpu drive medium display inputs outputs radio connector power firmware "
                       "installed_firmware features accessories", ram_bytes=Count, storage_bytes=Count),
    "inspection": profile("Inspection", "manufacture_country assembly_date seal appearance inscriptions markings "
                          "damage missing_parts replaced_parts print_state assembly_state paint_state observed_date comments"),
    "acquisition": profile("Acquisition", "date origin currency storage_location", amount_minor=Count,
                           currency_scale=Annotated[int, Field(ge=0, le=9)]),
    "entitlement": profile("Entitlement", "license redemption access_start expiry"),
    "test": TestEventFacts,
    "service": ServiceEventFacts,
    "file_report": profile("FileReport", "digest_scheme digest save_type signature checks",
                           scope=Literal["file", "track", "program", "chip"], measured_bytes=Count),
}

COPY_ONLY = {"inspection", "acquisition", "entitlement", "test", "service", "file_report"}
MEDIA = {
    "game_header": {"game"}, "game_build": {"game"}, "cartridge": {"game"},
    "machine": {"hardware"}, "board_part": {"hardware", "game"}, "play": {"game", "board_game"},
}
OBSERVED = {"installed_version", "installed_firmware", "panel_position", "marking", "lot", "date_code"}


def validate_detail(kind: str, data: dict, *, item_type: str, on_copy: bool, inventory: bool,
                    legacy_service: bool = False):
    if kind not in PROFILES or kind in MEDIA and item_type not in MEDIA[kind]:
        raise ValueError("Unsupported catalog profile.")
    if (kind in COPY_ONLY and not on_copy) or (kind == "acquisition" and inventory):
        raise ValueError("Invalid detail owner.")
    profile_type = LegacyServiceEventFacts if kind == "service" and legacy_service else PROFILES[kind]
    facts = profile_type.model_validate(data).model_dump(exclude_none=True)
    if not facts or not on_copy and OBSERVED.intersection(facts):
        raise ValueError("Missing or misplaced fact.")
    for lower, upper in (("min_players", "max_players"), ("min_minutes", "max_minutes"), ("index", "count")):
        if lower in facts and upper in facts and facts[lower] > facts[upper]:
            raise ValueError("Invalid range.")
    if kind == "measurement" and not {"subject", "axis", "value", "unit"} <= facts.keys():
        raise ValueError("Incomplete measurement.")
    if kind == "game_header" and facts.get("family", "").casefold() in {"gba", "game boy advance"}:
        for key, width in (("game_code", 4), ("maker_code", 2)):
            if key in facts and len(facts[key].encode()) != width:
                raise ValueError("Invalid GBA code width.")
        if len(facts.get("internal_title", "").encode()) > 12:
            raise ValueError("GBA title too long.")
