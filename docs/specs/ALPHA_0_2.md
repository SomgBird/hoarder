# Alpha 0.2 — Catalog, tracking and printing

**In progress** · [Roadmap checklist](../../ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) · [Active task](../../PLAN.md) · [Database model](CATALOG_DATABASE.md) · [Migration and recovery](CATALOG_DATABASE.md#migration-and-recovery)

**Owner requirements** — Keep wanted tracking ahead of scanning. Expand the database plan to cover the media Hoarder accepts, the details specific to each combination, cartridges such as Game Boy Advance games, consoles and related items. Explain how an existing collection moves forward. Retain shopping and barcode printing.

**Collector outcome** — Save a search for a particular edition before owning it. Later add a loose cartridge and a boxed copy to that item. See the same edition code on both, which manual is missing, which cartridge was tested and which console can run it. Restart or restore and follow the original item link. The notes, photos, tests and serials still belong to the right copy.

**Current implementation** — [SQLite schema 7](CATALOG_DATABASE.md#version-policy) is current. Schema 2 introduced Tracker, 3 added the catalog and hardware, 4 separated completeness from condition, 5 linked photos to inventory rows, 6 added game editions and 7 made [multiple editions available to every type](CATALOG_DATABASE.md#multiple-item-editions). The ZIP format remains version 1.

| Area | Implemented | Remaining |
| --- | --- | --- |
| [Tracker and Shopping List](../releases/alpha-0.2/TRACKER.md#shopping-list) | Wanted items, named searches, check times, inline edition summaries, unchecked filter and group opening with fallback | Compare similarly titled items during release acceptance. |
| [Catalog](#format-implementation-checklist) | Multiple editions on all nine item types, ordered parts, copy inventory, service, tests, hardware basics and detailed game fields | Specialist fields for other formats, broader hardware and game coverage, acquisition and source review |
| [Barcodes](../releases/alpha-0.2/BARCODES.md) | Display, selection and printing through the browser, including decoded PDF samples | Physical printer and scanner checks |
| [Release checks](#database-upgrade-and-release-checks) | [Storage checks](../releases/alpha-0.2/INVENTORY.md#catalog-upgrade-and-backup-verification), [game platform and format choices](../releases/alpha-0.2/INVENTORY.md#game-platform-and-format-choices) and individual workflows | Other format checks and release-wide theme review |

**Window redesign** — [Before and after screenshots](../development/windows/index.html) · [Browser and restart checks](../releases/alpha-0.2/INVENTORY.md#window-redesign). Keep the main menu and Collection Manager expanded. In Copy Editor, expand a row for notes, photos and clearing actions. Use **Service & tests** for dated work and checks.

**Field guide** — [Format implementation checklist](#format-implementation-checklist) · [Wanted list](#wanted-list-and-shopping) · [Existing support](#current-catalog-coverage) · [Books and periodicals](#books-and-periodicals) · [Film](#film-and-recorded-media) · [Tabletop and collectibles](#tabletop-games-and-collectibles) · [Games](#video-game-formats) · [Computers and mobile](#computers-and-mobile-devices) · [Nintendo](#nintendo) · [Sega](#sega) · [Sony](#sony) · [Microsoft](#microsoft) · [Hardware](#consoles-handhelds-and-accessories) · [Printing](#barcode-display-and-printing)

## Current catalog coverage

**Pre-alpha baseline at `b4610cb`** — The [seed](../../backend/app/db/seed/builtin.py), [subtype registry](../../backend/app/db/crud/details.py), [input schemas](../../backend/app/db/schemas/details.py) and [editor fields](../../frontend/src/pages/PageEditor/PageEditorWorkspace/pageEditorFields.ts) agree on eight item types. Sixteen named formats give **20 built-in type/format pairs** because five types share Digital. Three types start without a format list. All eight permit an unset format.

| Type | Existing subtype fields | Seeded formats |
| --- | --- | --- |
| `book` | Page count | Hardcover, Paperback, Mass Market Paperback, Boxed Set, Audiobook, Digital |
| `game` | One optional game platform | Cartridge, Optical Disc, Digital |
| `film` | Length in minutes | DVD, Blu-ray, 4K UHD Blu-ray, VHS, LaserDisc, Digital |
| `board_game` | Type marker only | Boxed, Print & Play, Digital |
| `journal_issue` | Journal, issue text, page count | Print, Digital |
| `figurine` | Scale | None seeded |
| `miniature` | Height, width, scale. The measurement unit is unspecified. | None seeded |
| `lego_set` | Number of pieces | None seeded |

[Format validation](../../backend/app/db/crud/lookups.py) checks the link to the item type. [Game validation](../../backend/app/db/crud/details.py) checks that the platform exists. They are independent, so all **30 × 3 = 90** named game combinations are accepted. Counting unset values too gives **31 × 4 = 124** game combinations on a fresh install. The [reference API](../../backend/app/routers/reference.py) also lets collectors add platforms and [scope formats](../../backend/app/db/crud/reference.py) to any existing type. The tables below enumerate the built-ins. A particular collection can have more. Alpha 0.2 adds [hardware](#hardware-checklist) as a ninth type.

Keep the [shared catalog fields](../../backend/app/db/schemas/items.py) for every type. They include multilingual titles and short titles, display language, UI/text/voice flags, release date, description, cover, icon, genres, franchises, tags, people and company credits with roles, barcodes, ownership and page layout. The DB also keeps date added. [Copies](../../backend/app/db/models/ownership.py) already have numbers, condition, notes and photos. [Managed images](../../backend/app/media.py) are separate from product formats. A photo of a disc is evidence about a copy. A full backup already carries that photo.

**Implemented** — Copy Editor records missing discs, replacement manuals and extras through the [inventory API](CATALOG_DATABASE.md#copy-inventory-api). Explorer and Layout preview show them under Copies. See the [format implementation checklist](#format-implementation-checklist).

## Wanted list and shopping

Keep wanted items and saved marketplace searches available between shopping sessions.

- Add/remove existing catalog items from a persistent wanted list independently of ownership.
- Save multiple named search links, including Avito/eBay URLs. Open one or the full set from an explicit user action. Provide a fallback for blocked popup windows.
- Save **Mark checked** time and display **Last checked**. Display local time. Within each item, [list never-checked searches first, then oldest checks first](../../backend/app/db/crud/tracker.py).
- **Implemented** — Shopping List groups saved searches by wanted item. The item’s catalog number links to its item page. Expand the site name to inspect the URL. Open one search or all visible searches for the item. **Unchecked** limits the list to searches with no check time. If a verified destination could not open, follow its individual link. After reviewing a search, use **Mark checked** in either Shopping List or Tracker. See the [Shopping List verification](../releases/alpha-0.2/TRACKER.md#shopping-list).
- **Reopen check** — add two wanted items/search sets, mark one checked, restart, open a search and remove one entry. Include all new data in backups. Scraping, automatic purchases and price tracking are outside scope.

## What to record for each format

**Implemented layout** — [Show a short form first](../releases/alpha-0.2/INVENTORY.md#compact-edition-form). Add details on demand. Use **Page Editor** for an edition and its expected contents, **Copy Editor** for an individual possession and **Explorer** for reading both. Keep the six existing layout sections. Show edition and component facts in Info, personal details under Copies and printable values under Barcodes.

| Where the collector looks | What can be recorded | What remains uncertain |
| --- | --- | --- |
| Packaging, title page, manual, publisher listing | Edition statement, product line, market, publisher, release, rating and authority, catalog number, variant, original contents and dimensions | A copyright year may predate this printing. Sales market, manufacture country, language and playback restrictions are independent. |
| Each volume, disc, card, board or part | Position, role, medium, printed identifier, expected quantity, variant and any different language or revision | A shared barcode cannot establish a particular pressing or prove which parts came together. |
| One owned copy | Counted contents, seal, inscriptions, serial or lot, defects, repairs, modifications, acquisition date/source/price and currency, storage location and test results with dates | An unopened box has unknown contents. Zero means someone counted and found none. |
| System information, file properties or an existing reader report | Internal ID, version, technical fields, measured bytes, optional digest with algorithm and scope, tool/version and observation date | A file match identifies the measured bytes. It cannot authenticate a shell, packaging, provenance or ownership. |

Record the source beside the value. A collector can transcribe a label, compare a photo, consult a catalog or enter a report result. Preserve conflicting readings for review. Automatic OCR, device readers, bulk imports, external lookups and storing games, books or films are separate work. No opening sealed items or technical report is required. The links below illustrate available evidence. The fields are optional design proposals.

Attach [inventory photos](CATALOG_DATABASE.md#inventory-row-photos) to the row for the part or extra they show. Each row can have multiple photos, with thumbnails that open Image Viewer.

### Format implementation checklist

**In progress** · [Inventory walkthrough](../releases/alpha-0.2/INVENTORY.md) · [Shared fields](#shared-fields-and-copy-inventory) · [Books and journals](#book-and-journal-checklist) · [Film](#film-checklist) · [Tabletop and collectibles](#tabletop-and-collectibles-checklist) · [Games](#game-checklist) · [Hardware](#hardware-checklist)

Checked lines cover only the behavior named. The [storage profiles](../../backend/app/db/schemas/catalog.py) cover more fields than the [item](../../backend/app/db/schemas/items.py) and [copy](../../backend/app/db/schemas/parts.py) forms expose. Generic parts, notes and tests also work on formats whose specialist fields remain open. The unchecked lines summarize proposed fields from the linked tables. Each field is optional for collectors.

For each format, check the edition line once the collector can save the details in Page Editor and reopen them in Explorer Info and Layout preview. Track copy evidence separately in Copy Editor and Copies. Link [release evidence](#database-upgrade-and-release-checks) as each workflow is verified.

#### Shared fields and copy inventory

- [x] Edit [edition name, series, volume, printing, variant, packaging, printed release and date precision](CATALOG_DATABASE.md#edition-and-component-api). Set the exact release date on Edition for every item type.
- [x] Add and reorder expected parts with a name, type, material or format, purpose, expected quantity and optional status. Preserve unknown quantities and protect parts referenced by copies.
- [x] Show the saved edition and expected contents in Explorer Info and Layout preview.
- [x] Save [per-copy counts, notes and inventory states](CATALOG_DATABASE.md#copy-inventory-api) with photos. Distinguish unchecked, present, missing, partial, substituted and extra parts.
- [x] Edit that inventory in Copy Editor and compare copies in Explorer and Layout preview.
- [ ] Record market, manufacture country, rating and authority, product identifiers, dimensions and playback restrictions separately.
- [x] Record a [printed code per expected part](../releases/alpha-0.2/INVENTORY.md#printed-codes-on-expected-parts) independently of copy markings.
- [ ] Record per-part variant, language and revision across formats. Link related editions, bundles and separately cataloged parts.
- [ ] Keep [sources and conflicting readings](CATALOG_DATABASE.md#schema-3--identifiers-evidence-and-observations) available alongside each value.
- [x] Keep [service history and completeness](../releases/alpha-0.2/INVENTORY.md#simplified-service-and-completeness) and [dated tests](../releases/alpha-0.2/INVENTORY.md#dated-test-results) with the copy or applicable part.
- [ ] Add general copy acquisition date, source, price, currency and storage location. Keep private details out of lists, searches and printing. Digital game copies already have a date obtained.

#### Book and journal checklist

[Books and periodicals field guide](#books-and-periodicals)

- [x] Record book page count and journal reference, issue text and page count in the [existing type fields](#current-catalog-coverage).
- [ ] **Hardcover** — Binding, boards, cloth, trim, jacket, slipcase, plates, endpapers, imprint and printed pagination.
- [ ] **Paperback** — Trade size, binding, flaps, cover design, imprint, print run, stock and illustrations.
- [ ] **Mass Market Paperback** — Pocket dimensions, series number, cover price and currency, printing key, inserts and ads.
- [ ] **Boxed Set** — Set identifier, case style and individual titles, editions and ISBNs for ordered volumes.
- [ ] **Audiobook** — Abridgment, performance credits, duration, chapters, carrier sequence, audio format and channels.
- [ ] **Digital book** — Package, publication ID, modified date, layout, navigation, accessibility, reader requirements and store.
- [ ] **Print journal** — Print ISSN, cover and publication dates, special issues, supplements, articles and page ranges.
- [ ] **Digital journal** — Electronic ISSN, ISSN-L, issue and article DOIs, update dates, delivery format and supplements.
- [ ] **Copy evidence** — Reopen markings, wear, mixed printings, missing inserts, playback results, file revisions and access periods.

#### Film checklist

[Film and recorded media field guide](#film-and-recorded-media)

- [x] Record runtime in minutes.
- [ ] **All films** — Production year, cut, censorship, programs and extras, picture specifications and individual audio, subtitle and caption tracks.
- [ ] **DVD** — Sides, region numbers, PAL/NTSC, layers, aspect, anamorphic flag, menus and chapters.
- [ ] **Blu-ray** — Region markings, capacity, codec, resolution, frame rate and 2D/3D presentation.
- [ ] **4K UHD Blu-ray** — HDR, gamut, bit depth, audio mix and independent companion disc and entitlement details.
- [ ] **VHS** — Cassette type, standard, recording speed, Hi-Fi, dubbing, distributor and sleeve style.
- [ ] **LaserDisc** — Diameter, CAV/CLV per side, standard, chapter and frame references, audio and side breaks.
- [ ] **Digital film** — Provider, asset ID, purchase or access model, advertised quality, container, streams and offline support.
- [ ] **Copy evidence** — Reopen disc and tape markings, defects, playback results, redemption status and observed digital quality.

#### Tabletop and collectibles checklist

[Tabletop games and collectibles field guide](#tabletop-games-and-collectibles)

- [x] Record figurine scale, miniature height, width and scale, and advertised LEGO piece count. Existing miniature dimensions have no specified unit.
- [ ] **All board games** — Player and time ranges, age, language dependence, mechanics, rules revision, expansions and requirements.
- [ ] **Boxed** — Rulebook language, decks, pieces by type and color, trays, promos and stretch goals.
- [ ] **Print & Play** — Kit version, file set, page size, scale, duplex settings, cut lines, materials and assembly.
- [ ] **Digital board game** — Service and module IDs, version, supported rules, play modes, player limits and required app.
- [ ] **Figurine** — Character, sculpt and paint credits, pose, material, height with base, articulation, colorway and production run.
- [ ] **Miniature** — System, faction, unit, model count, sculpt, material, size units and reference point, bases, sprues and loadouts.
- [ ] **LEGO set** — Set number, theme, age, inventory revision, part and element IDs, colors, spares, figures, bags and stickers.
- [ ] **Copy evidence** — Reopen counted pieces, substitutions, assembly, painting, modifications, wear and digital module access.

#### Game checklist

[Video game field guide](#video-game-formats) · [Platform and format matrix](#game-platform-and-format-matrix)

- [x] Choose a primary platform and format independently for each edition. Use the compact list above the form on Edition. Select the edition before adding a copy. Record [platform roles, support levels and restrictions](CATALOG_DATABASE.md#hardware-and-platform-support-api).
- [ ] **All games** — Player counts, controls, peripherals, save method, install and network requirements, bundled titles and updates.
- [x] **Cartridge** — Record the [expected cartridge or game card family](CATALOG_DATABASE.md#expected-cartridge-family) on each part and reopen it in Info.
- [x] **Cartridge** — Record the [advertised territory code](CATALOG_DATABASE.md#expected-cartridge-territory-code) on each expected part.
- [x] **Cartridge** — Record the [expected product code and cartridge specifications](CATALOG_DATABASE.md#expected-cartridge-specifications), including printed revision, board, save technology, clock, sensors and link features.
- [x] **Optical Disc** — Enter disc family and region for each expected disc and reopen them in order in Info. See [expected disc details](CATALOG_DATABASE.md#expected-disc-details).
- [x] **Optical Disc** — Record the intended build and whether an additional download is required on each expected disc. Keep an explicit Not required distinct from Unknown.
- [x] **Optical Disc** — Record a shared catalog ID per expected disc independently of its printed code.
- [x] **Optical Disc** — Record [required accessories](CATALOG_DATABASE.md#expected-disc-details) for each expected disc. Keep a confirmed “None” distinct from unknown.
- [x] **Digital game** — Record the [storefront and public product and package IDs](CATALOG_DATABASE.md#digital-game-release).
- [x] **Digital game** — Classify the edition as a base game, DLC or bundle. Preserve Unknown for unclassified editions.
- [x] **Digital game** — Record the [advertised version and build](CATALOG_DATABASE.md#digital-game-release) independently.
- [x] **Digital game** — Record the [advertised operating system and architecture](CATALOG_DATABASE.md#digital-game-release) independently.
- [x] **Digital game** — Record the [advertised download size](CATALOG_DATABASE.md#digital-game-release) with its published unit.
- [x] **Digital game** — Record the [advertised access model, delivery method, package format and published byte count](CATALOG_DATABASE.md#digital-game-release).
- [x] **Digital game** — Record the [advertised runtime, system requirements, network requirements and offline support](CATALOG_DATABASE.md#digital-game-release).
- [x] **Digital copy access** — Record a particular copy’s [acquired entitlement, redemption status, access start and expiry](CATALOG_DATABASE.md#digital-game-copy-access).
- [x] **Digital copy evidence** — Record the date obtained, installed build, applied update, offline checks and a [local report or file digest](CATALOG_DATABASE.md#digital-game-copy-evidence).
- [x] **Optical Disc copy evidence** — Record the [observed pressing](CATALOG_DATABASE.md#observed-game-disc-pressing), including label code, side, layer count and ring markings, on an individual disc.
- [x] **Optical Disc copy evidence** — Record the [readable volume ID and on-disc build](CATALOG_DATABASE.md#readable-game-disc-contents) on that disc and reopen both after restart and full restore.
- [x] **Optical Disc copy evidence** — Record the [observed track layout](CATALOG_DATABASE.md#observed-game-disc-track-layout) on that disc and reopen it after restart and full restore.
- [x] **GBA copy evidence** — Reopen [header game code and software revision](../releases/alpha-0.2/INVENTORY.md#gba-cartridge-headers), case stamp, [label code](../releases/alpha-0.2/INVENTORY.md#gba-front-label-product-codes), PCB revision, panel position, [ROM and flash markings](../releases/alpha-0.2/INVENTORY.md#gba-chip-markings), clock and battery markings, and [save memory type and source](../releases/alpha-0.2/INVENTORY.md#gba-save-memory-reports).
- [ ] **Reader reports** — Extend the [GBA example](#worked-example--game-boy-advance) to additional fields such as internal title, maker code and header check results. Cover other platforms’ observations.
- [x] Verify the [GBA example](#worked-example--game-boy-advance) with a loose copy, boxed copy and compatible handheld after restart and full restore.
- [ ] Verify all 90 named combinations, custom pairs and unset values. Preserve observations when the selection changes.

#### Hardware checklist

[Consoles, handhelds and accessories field guide](#consoles-handhelds-and-accessories)

- [x] Catalog device type, family, model, revision, color and platform compatibility. Show restrictions and source in Info. Add a separate owned unit.
- [ ] **Console or handheld** — Processor, graphics, memory, storage, supported media, drive, display, outputs, wireless, ports and power.
- [ ] **Controller** — Protocol, connector, layout, sensors, rumble, power and receiver requirements.
- [ ] **Adapter, expansion, drive or memory** — Host and target direction, slot, capacity, speed, firmware, pass-through and media limits.
- [ ] **Power, cable or dock** — Input and output ratings, connector, polarity, pins, signals and supported features.
- [x] **Unit evidence** — Save [private serials](../releases/alpha-0.2/INVENTORY.md#private-hardware-serials) and installed firmware. [Resolve firmware conflicts](../releases/alpha-0.2/INVENTORY.md#firmware-review) while retaining sources.
- [ ] **Unit evidence** — Record lots, assembly dates, hardware board revisions and device-specific test details beyond the shared test log.

### Choosing between an edition and a copy

Apply the [field ownership rules](CATALOG_DATABASE.md#field-ownership) to every format and platform below. Store published specifications once. Keep measurements, installed versions and individual markings with the inspected copy or part. A limited run of 500 belongs to the edition. Number 017 belongs to one copy.

| Collector finds | Suggested action |
| --- | --- |
| Same product, different serial, wear, battery, handwritten inscription or missing part | Add a copy and record the difference there. |
| A separately sold game release on another platform, format or market | Choose [Add edition](CATALOG_DATABASE.md#multiple-item-editions) on the same game. Compatibility alone belongs under Platform compatibility. |
| Another format, territory, language edition, cut, separately sold bundle or model variant of the same item | Choose Add edition. Use a separate item when the title or product itself differs. |
| Different disc matrix, software revision, chip vendor or printing key under the same retail code | Start with the observation on that copy. Let the collector choose whether the difference warrants a separately cataloged variant. |
| A box, cartridge and manual with conflicting codes | Preserve all three transcriptions and locations. Flag the mismatch for review without relabeling the edition or declaring a counterfeit. |
| Only a title or a storefront listing | Allow a wanted item without a copy, format or platform. Filling in identifiers later keeps the same address and searches. |

### Books and periodicals

Use the [International ISBN Agency’s assignment guidance](https://www.isbn-international.org/content/isbn-assignment) for separate formats, language editions, sets and volumes. Transcribe the [edition statement](https://www.loc.gov/marc/bibliographic/bd250) and [physical description](https://www.loc.gov/marc/bibliographic/bd300) separately. Preserve a printed pagination like “xii, 340 pages” alongside any numeric count.

| Type | Format | Edition and expected components | Evidence on the copy |
| --- | --- | --- | --- |
| book | Hardcover | Binding material, boards, cloth, trim, jacket, slipcase, illustrated plates, endpapers, imprint, edition and printing line | Jacket present or clipped, spine and hinge wear, foxing, bookplate, signature, numbered limitation |
| book | Paperback | Trade size, binding, flaps, cover design, imprint, print run, page stock and illustrations | Creases, loose pages, spine, reading wear, inscriptions and remainder marks |
| book | Mass Market Paperback | Pocket dimensions, publisher series and number, cover price/currency, printing key, cover variant, inserts and ads | Distributor marks, edge tint, missing inserts or clipped covers |
| book | Boxed Set | Set identifier, case style, ordered volume list, individual titles, editions and ISBNs, maps and extras | Missing, substituted or duplicate volumes, mixed printings, case condition |
| book | Audiobook | Abridgment, narrator and cast credits, language, duration, chapters, disc/tape/file sequence, audio format and channels | Missing discs, playback, file version or access terms. Distinguish the performance from its delivery medium. |
| book | Digital | EPUB/PDF or other package, publication ID, modified date, fixed/reflowable layout, navigation, accessibility, reader requirements, store and edition | File size, revision, observed offline availability and access period |
| journal_issue | Print | Serial title, print ISSN, volume, number as printed, cover date, publication date, special issue/supplement, cover variant, inserts, articles and page ranges | Subscriber or newsstand markings, missing foldouts, supplements or cover disc |
| journal_issue | Digital | Electronic ISSN, optional ISSN-L, volume/issue, issue DOI, article DOIs, release/update dates, PDF/EPUB/web, supplements | Downloaded revision, included files, archive access, expiry and missing supplements |

An [ISSN identifies a serial medium](https://www.issn.org/understanding-the-issn/assignment-rules/the-issn-for-electronic-media/). [ISSN-L groups media](https://www.issn.org/understanding-the-issn/assignment-rules/the-issn-l-for-publications-on-multiple-media/). Keep issue numbers like “7–8” and distinguish [issue and article DOIs](https://www.crossref.org/documentation/principles-practices/journals/). [EPUB 3.3](https://www.w3.org/TR/epub-33/) describes package metadata and layout. A reflowable book can lack a fixed page count.

### Film and recorded media

Record the original production year, edition release, cut, censorship, rating, runtime, feature/extra sequence and packaging. For each program or side, distinguish image aspect, standard, resolution, frame rate and color from the list of audio, commentary, audio description, subtitle and caption tracks. Allow each track its own language and technical data. See the Library of Congress on [sound](https://www.loc.gov/marc/bibliographic/bd344.html), [video](https://www.loc.gov/marc/bibliographic/bd346.html) and [digital files](https://loc.gov/marc/bibliographic/bd347.html), and [MediaInfo’s report fields](https://mediaarea.net/en/MediaInfo/Support/Fields).

| Type | Format | Edition and expected components | Evidence on the copy |
| --- | --- | --- | --- |
| film | DVD | Disc/side, region numbers, PAL/NTSC, layers, aspect, anamorphic flag, menus, chapters, subtitles, sound formats | Ring inscriptions per layer, hub cracks, surface wear and skips at a chapter or layer change |
| film | Blu-ray | Disc role, A/B/C or explicit all-region marking, capacity, codec, resolution, frame rate, 2D/3D, extras, audio and subtitles | Matrix and mastering/mould codes, read test, damage, player used |
| film | 4K UHD Blu-ray | UHD feature, HDR format, color gamut, bit depth, audio mix, companion BD/DVD and digital entitlement as separate components | Check the actual discs, companion region markings, sleeve, slip and whether the offer was redeemed |
| film | VHS | Tape count, cassette type, video standard, recording speed, stereo/Hi-Fi, dubbed or subtitled version, distributor, sleeve style | Spine/face labels, shell, reel and date codes, recording tab, visible mold or damage, observed tracking problems |
| film | LaserDisc | Disc diameter, ordered sides, CAV/CLV per side, standard, chapter/frame references, analog/digital audio, side breaks and gatefold | Mint marks per side, label variant, jacket, visible defects, playback noise and affected side |
| film | Digital | Provider and asset ID, purchase/rental/subscription, advertised cut and quality, container, streams, subtitles, offline support | Actual version and observed resolution, device, access window, file size and digest if available |

[Sony’s region guide](https://www.sony.com/electronics/support/home-video-other-home-video-products/slv-d360p/articles/00029369) distinguishes Blu-ray and UHD. Do not copy a region claim across a combo pack. Use [disc identification conventions](https://support.discogs.com/hc/en-us/articles/360005054893-Database-Guidelines-5-Barcodes-Identifiers) for matrix, mastering and mould marks, and the Illinois preservation guides for [tape](https://psap.library.illinois.edu/collection-id-guide/videotape.html) and [optical media](https://psap.library.illinois.edu/collection-id-guide/opticalmedia).

### Tabletop games and collectibles

For board games, collect player and time ranges, minimum age, designers and artists, language dependence, rules revision, mechanics, base game/expansion relationship and required accessories. Compare the [CATAN edition](https://www.catan.com/catan), [rulebooks](https://www.catan.com/understand-catan/game-rules), a [print-and-play release](https://print-and-play.asmodee.fun/en/blog/14-Unlock-Print-and-Play---Try-for-Free-Unlock-at-home) and an [online implementation](https://en.boardgamearena.com/gamepanel?game=catan).

| Type | Format | Edition and expected components | Evidence on the copy |
| --- | --- | --- | --- |
| board_game | Boxed | Edition, printing, rulebook language, board, cards by deck, pieces by type/color, dice, trays, tokens, promos and stretch goals | Count versus inventory, punched state, sleeves, replacements, written sheets, sorted bags, sealed packs |
| board_game | Print & Play | Kit version, PDF set, page size, scale, duplex/flip, cut lines, material requirements, components to supply and assembly instructions | Printed revision and scale, stock, lamination, cuts, assembled quantities and borrowed pieces |
| board_game | Digital | Service or module ID, version, supported rules and expansions, online/local, real-time/turn-based, player limits, required app | Entitlement, offline access, installed version, available modules and last successful session |
| figurine | None seeded | Manufacturer and line, character, sculptor, paint credits, pose, material, scale, height with base, articulation, colorway, run, exclusive bonuses and swappable parts | Serial/edition number, stand, accessories, seal, paint transfer, fading, leaning, breaks and restoration |
| miniature | None seeded | System, faction, unit, model count, sculpt, material, nominal scale, published size and datum, base shape/size, sprues, loadout options, decals and instructions | Measured size and datum, assembled variants, leftover parts, kitbashing, paint stage, basing, conversions, magnets and missing models |
| lego_set | None seeded | Manufacturer set number, catalog variant, theme, year, age, advertised piece count, inventory revision, part/design/element IDs, colors, spares, figures, instructions, bags and stickers | Count by part and color, substitutions, missing figures, applied stickers, yellowing, box, manuals and build state |

[Good Smile’s release history and bonus information](https://www.goodsmile.com/en/product/5312/Shirotani%2BTadaomi) illustrates why a reissue matters. [Warlord’s frame](https://store.warlordgames.com/products/us-infantry-sprue) and [bases](https://us.warlordgames.com/collections/bases/plastic) illustrate the difference between scale, base and contents. Keep the [LEGO set and piece identifiers](https://www.lego.com/en-gb/service/help-topics/article/identifying-lego-set-and-piece-numbers) and [manufacturer’s set description](https://www.lego.com/en-us/product/main-square-60271) alongside the audited inventory. Do not recalculate the printed piece count from a collector’s tally.

### Video game formats

Record release, publisher, developer, localizer, original and target platforms, market, rating, edition, languages, local/online players, controls, peripherals, save method, install requirements, network dependence, included content and separate updates. An edition can bundle several carriers. A card with a download code can be an insert in a Digital release. A compilation can contain distinct titles.

| Type | Format | Edition and expected components | Evidence on the copy |
| --- | --- | --- | --- |
| game | Cartridge | Cartridge or game card family, product and territory code, printed revision, expected board, save technology, clock, sensors, link features, box and manual variants | Label and back stamp, molded shell code/color, contacts, board, chip markings, battery, internal header, boot/save tests and repairs |
| game | Optical Disc | Disc family, catalog ID, count, order and role (install, data, play, bonus), region, intended build, required install/download and accessories | Label, layer/side and ring codes, pressing, readable volume ID, build, track layout, disc condition and test result |
| game | Digital | Store/service, public product and package IDs, base/DLC/bundle, version, build, OS and architecture, distribution and access model, size, network and offline requirements | Obtained date, entitlement/expiry, installed build, updates, verified offline behavior, local report or file digest. Omit passwords and redeemable keys. |

## Game platform and format matrix

[Verified selection and restart](../releases/alpha-0.2/INVENTORY.md#game-platform-and-format-choices) for all 90 named pairs plus custom and unset choices.

Read each cell **in addition to** the [three format rows](#video-game-formats). These are prompts to investigate for a particular release. They do not certify that every combination shipped, that a store still works or that every model plays a given release.

- **—** means no usual native release on that carrier identified here. Keep the pair selectable. Offer the generic carrier fields and record the actual host, adapter, publisher or custom medium if known.
- **Conditional** distinguishes add-ons, transient broadcasts, downloads, accessories and reissues from ordinary native releases. A later port belongs on its actual host platform with an optional link to the original. An install, patch or temporary multiplayer transfer by itself gives no evidence of a separately owned digital copy.
- With **no platform** keep the carrier details. With **no format** keep platform and release details. With neither, keep the game and common fields. Treat custom formats and platforms the same way until a collector chooses a more specific description. Never change old pairs automatically.

### Computers and mobile devices

| Platform | Cartridge | Optical Disc | Digital |
| --- | --- | --- | --- |
| PC | Conditional · identify the actual host, slot and mapper for cartridge computers | CD/DVD, DOS or Windows target, volume label, hybrid or mixed-mode tracks, installer build, play disc and dependencies | Store app/package, depot, branch, build, OS, CPU/GPU, RAM, storage, launcher, offline mode |
| macOS | — | Mac or hybrid disc, supported system generation, PowerPC/Intel, installer type, volume and disc number | Bundle ID, App Store or other store ID, build, minimum OS, Intel/Apple silicon, universal binary |
| Linux | — | Distribution, architecture, installer, library requirements, volume, CD/DVD set and publisher | Package or app ID, repository/store, architecture, native or compatibility runtime, runtime version, build |
| iOS | — | — | App Store ID, bundle ID, version/build, minimum OS, device family, purchases, subscription and required downloads |
| Android | — | — | Application ID, store, version name and integer version code, minimum/target API, ABI, split packages and asset packs |

Evidence includes [Steam depots](https://partner.steamgames.com/doc/store/application/depots), [a Linux CD release](https://www.mobygames.com/game/69024/linux-spiele-games/), [Apple app identifiers](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/) and [Android versions](https://developer.android.com/studio/publish/versioning). The same app may deliver different builds to different machines.

### Nintendo

| Platform | Cartridge | Optical Disc | Digital |
| --- | --- | --- | --- |
| NES | Label code, pin/region variant, board, mapper, mirroring, PRG and CHR ROM/RAM, save battery, shell and screws | — | Conditional · file release, distributor, target hardware and file header provenance. Separate a later host release. |
| Super Nintendo | SNES/Super Famicom code, board, mapping mode, ROM/RAM sizes, enhancement chip, destination, revision and video timing | — | Conditional · Satellaview program, episode, broadcast date/window, receiver and memory pack |
| Nintendo 64 | NUS code, internal game ID, destination, revision, shell color, save chip or Controller Pak, Expansion Pak and rumble requirements | — | Conditional · identify actual service/host or native file release. Record 64DD magnetic disks as a distinct medium. |
| GameCube | Conditional · Game Boy Player is an adapter, retain the Game Pak’s platform | DOL label, Game Disc ID, maker, disc number, revision, memory blocks and required accessories | Conditional · record download source, receiving system and persistence |
| Wii | — | RVL label, Wii disc ID, revision, layers, region, controller and accessory requirements | WiiWare, Virtual Console or channel, title ID, region, version, storage blocks and delivery history |
| Wii U | — | WUP product code, disc revision, region, supported controllers, GamePad requirement and updates | eShop title ID, product code, version, DLC, storage and controller requirements |
| Nintendo Switch | HAC product code, back marking, card revision, software on card, required download, supported play modes | — | eShop product/title ID, region, version, DLC, download size, supported controllers and modes |
| Game Boy | DMG/CGB label, internal title, mapper, ROM/RAM, battery, clock, licensee, destination, revision, Color and Super Game Boy flags | — | Conditional · file or reissue, distributor and playable host, original model support |
| Game Boy Advance | AGB label, header code and revision, PCB, save chip, RTC, sensors, link support. See [worked example](#worked-example--game-boy-advance). | — | Conditional · multiboot source and receiver, session-only status, or separately distributed file and build |
| Nintendo DS | NTR/TWL code, rear stamp, unit code, card size, version, DSi enhancements, IR, save and Download Play support | — | Conditional · distinguish DSiWare title/region and required DSi hardware from a temporary Download Play session |
| Nintendo 3DS | CTR/KTR code, physical serial, card type, revision, region, save location and New 3DS requirement | — | eShop title ID, region, version, DLC, blocks, model restrictions and delivery history |

For cartridges compare [NES boards](https://nescartdb.com/pcb/view/336) with the [iNES file header](https://docs.rs/cge_nes/latest/cge_nes/rom_loader/ines/header/index.html), [SNES header](https://github.com/alekmaul/pvsneslib/wiki/SNES-ROM-Header), [N64 identifiers](https://github.com/niemasd/GameDB-N64) and [Nintendo 64 accessories](https://www.nintendo.com/en-gb/Hardware/Nintendo-History/Nintendo-64/Accessories/Accessories-627128.html). Handheld evidence includes [Pan Docs](https://github.com/gbdev/pandocs/blob/master/src/The_Cartridge_Header.md), [DS/DSi headers](https://github.com/devkitPro/ndstool/blob/master/source/header.h), [3DS serials](https://gameverifying.com/wiki/cart-based-systems/3ds) and [Switch product codes](https://gameverifying.com/wiki/cart-based-systems/switch). [Switch save data](https://en-americas-support.nintendo.com/app/answers/detail/a_id/22289/) belongs to the system.

For discs and distribution see [Dolphin’s GameCube/Wii metadata](https://github.com/dolphin-emu/dolphin/blob/master/Source/Core/UICommon/GameFile.cpp), [Wii U title codes](https://github.com/xxmichibxx/MetaParserU), [Satellaview history](https://www.timeextension.com/features/the-incredible-story-of-satellaview-nintendos-satellite-modem-snes-add-on) and Nintendo’s descriptions of [Download Play](https://en-americas-support.nintendo.com/app/answers/detail/a_id/636/~/download-play-overview), [Wii Shop](https://en-americas-support.nintendo.com/app/answers/detail/a_id/27560) and [Wii U/3DS eShop](https://en-americas-support.nintendo.com/app/answers/detail/a_id/57847/c/186).

### Sega

| Platform | Cartridge | Optical Disc | Digital |
| --- | --- | --- | --- |
| Sega Genesis | Genesis/Mega Drive label, domestic and overseas titles, product number, version, region flags, peripherals, SRAM range and add-on requirement | Conditional · Sega CD/Mega-CD add-on, disc region, tracks, boot code, number and revision | Conditional · Sega Channel service, territory, catalog month, build and delivery window |
| Sega Saturn | Conditional · record companion ROM, RAM expansion or backup cartridge, capacity and required game disc separately | CD product number, version, disc sequence, area, track layout, ring and optional/required expansion | Conditional · identify service, downloaded content, required base disc and persistence |
| Sega Dreamcast | Conditional · VMU memory device or accessory, record the related game separately | GD-ROM or documented CD variant, product number, version, disc/area flags, VGA, network and VMU requirements | Conditional · downloadable extras or VMU program, source, host game, destination and blocks |

Compare the [Mega Drive header](https://www.plutiedev.com/rom-header), Sega’s [Mega-CD](https://www.sega.jp/history/hard/mega-cd/), [Saturn expansion cartridges](https://www.sega.jp/fb/segahard/ss/ram.html) and [Dreamcast catalog](https://www.sega.jp/history/hard/dreamcast/software.html), [Saturn revision evidence](https://www.satakore.com/revisions.php), [Dreamcast disc fields](https://mc.pp.se/dc/ip0000.bin.html) and the [Video Game History Foundation’s Sega Channel records](https://gamehistory.org/segachannel/).

### Sony

| Platform | Cartridge | Optical Disc | Digital |
| --- | --- | --- | --- |
| PlayStation | — | CD catalog/boot serial per disc, region and timing, data/audio tracks, memory blocks, controller support and budget reprint | Conditional · record Classics service, actual host, storefront ID, original disc ID and version |
| PlayStation 2 | — | CD/DVD, boot serial, region, layer count, disc revision, HDD, network adapter and peripheral support | Conditional · document actual delivery, host, base disc and HDD requirement |
| PlayStation 3 | — | BD product serial, title ID, disc/app version, install size, firmware requirement, edition and on-disc extras | PS Store content/title IDs, region, version, installation, add-ons and entitlement |
| PlayStation 4 | — | BD, CUSA code where present, data/play roles, base build, required download, VR or camera | Store product ID, title ID, region, version, add-ons, entitlement and upgrade terms |
| PlayStation 5 | — | Game disc, PPSA code where present, build, required drive, data/play roles, download and upgrade requirements | Store product and title IDs, native or cross-generation bundle, build, storage and included versions |
| PSP | — | UMD product serial, revision, shell, region label, firmware, Memory Stick needs and drive-equipped model | Store/content ID, version, compatible models, install size and storage |
| PS Vita | PS Vita card, printed product ID, rear code, revision, save location, memory card and touch controls | — | Store/content ID, region, version, memory requirement, cross-buy and device support |

Sources include the [PlayStation 2 Datacenter](https://psxdatacenter.com/psx2/PSX%202%20Datacenter%20site.html), [PS3 serial catalog](https://github.com/niemasd/GameDB-PS3), Sony’s [data/play disc instructions](https://www.playstation.com/en-gb/support/hardware/disc-game-install/), [PSP game guide](https://manuals.playstation.net/document/en/psp/current/game/game.html), [PS Vita quick start guide](https://www.playstation.com/content/dam/global_pdc/en/corporate/support/manuals/psvita-docs/IND_EN_PS%20Vita_PCH-2016_QSG_WEB.pdf#page=10) and store examples of a [PS4 product](https://store.playstation.com/en-us/product/UP0002-CUSA17922_00-TH12RSTANDARD001) and a [cross-generation bundle](https://store.playstation.com/en-us/product/UP1004-PPSA03420_00-GTAVCROSSGENBUND). Keep the full storefront ID separate from the shorter title code.

### Microsoft

| Platform | Cartridge | Optical Disc | Digital |
| --- | --- | --- | --- |
| Xbox | — | Xbox game DVD, label and ring, title ID, version, disc number, region flags, controller and Live support | Conditional · identify add-on or later host release, base game, service and destination |
| Xbox 360 | — | Disc generation, title and media IDs, version, region, disc index/count, install/play role and Kinect needs | Arcade, Games on Demand or add-on, title/content IDs, version and storage |
| Xbox One | — | BD, product and title IDs, disc build, install/download dependence, required peripherals and drive | Store ID, package, version, edition, bundle, entitlement and supported devices |
| Xbox Series X\|S | — | Drive-equipped model required, disc role, on-disc build, Xbox One compatibility, Smart Delivery and download requirement | Store and package IDs, generation-specific build, Smart Delivery, storage, subscription and offline availability |

See [Xbox and Xbox 360 metadata examples](https://github.com/Deterous/ParseXboxMetadata), [Xbox console variants](https://www.xbox.com/en-us/consoles/compare) and [Smart Delivery](https://docs.xbox.com/build/console-features/cross-gen/cross-gen-smart-delivery). Record a drive requirement against a model. The shared Series platform alone cannot establish disc compatibility.

## Worked example — Game Boy Advance

A [documented Pokémon Ruby cartridge from FexCollects in the Game Boy hardware database](https://gbhwdb.gekkio.fi/cartridges/AGB-AXVE-0/fexcollects-1.html) shows several different identifiers on a single object. These are observations of one specimen. A collector entering another copy should start with the fields blank.

| Source | Example or field to capture | Where it belongs |
| --- | --- | --- |
| Front label, box flaps, manual back | Label **AGB-AXVE-USA**. Record each printed part code separately, language, publisher, rating, seal, inserts, distribution variant and package barcode when present. | Edition and expected components. Record a different label on the actual copy too. |
| Exterior | Case stamp **12**, shell mold/model, color, screw, sticker, contacts, wear, label alignment and replacements | Owned cartridge. Keep factory stamps separate from serials and software versions. |
| Board photo, if available | PCB **AGB-E05-01**, panel position **I-5**, board date or markings, component positions, manufacturers and lot codes | This copy’s board. Preserve the marking and any interpreted date separately. |
| Components on that board | ROM marking **AGB-AXVE-0**, flash **MX29L010TC-15**, real-time clock **S-3511A**, crystal and **CR1616** cell | One observation per component. Record save memory and clock power separately. |
| Existing reader report | Internal title **POKEMON RUBY**, game code **AXVE**, revision **0**, complement **0x41**, image size **16,777,216 bytes**, save report **128 KiB flash** | Copy evidence, with reader and date. Promote a corroborated build to edition details only by explicit choice. |
| Test on a known system | Boot, read/write and retain a test save where appropriate, clock progression, link, sensors, sound and intermittent contact. Record test date, hardware and untested functions. | Separate test events. Record existing results without risking the collector’s saves. |

The [GBATEK cartridge header and backup memory reference](https://rust-console.github.io/gbatek-gbaonly/) supports a precise distinction between what a header report can supply and what needs inspection. Offsets below are hexadecimal, relative to the start of a normal cartridge image.

| Header bytes | Record as reported |
| --- | --- |
| `000–003`, `004–09F` | Entry point and logo check status, if reported. No executable or logo bytes needed. |
| `0A0–0AB`, `0AC–0AF`, `0B0–0B1` | Internal title up to 12 bytes, four-character game code, two-character maker code. Preserve leading zeros. |
| `0B2`, `0B3`, `0B4` | Fixed byte (normally `96` hex), main unit code and device type |
| `0B5–0BB`, `0BE–0BF` | Reserved-area status if reported. Leave unexplained values uninterpreted. |
| `0BC`, `0BD` | Software revision byte and header complement byte with reported check result |

The header lacks a save-type field. Keep reported SRAM, EEPROM or flash and capacity, library identifier, measured length, battery chemistry/purpose, RTC, rumble, tilt, gyro and solar sensor evidence distinct. A library string is a clue. A board photograph or a test can contradict it. One byte cannot establish market, language, print run, authenticity or resale value. For other boards see [GBA version markings](https://dumping.guide/carts/nintendo/gba) and [hardware submissions](https://gbhwdb.gekkio.fi/).

**Reopen scenario** — On disposable data, create one edition with cartridge, box and manual. Copy A has just the cartridge. Copy B has all three, an extra insert and a documented battery service. Leave the insert off the shared contents list. Record a different stamp on B and leave A’s battery unknown. Link a compatible handheld. After restart and full restore, both copies show the edition code, only B shows the insert and service, and removing B cannot remove A’s photo or the handheld.

## Consoles, handhelds and accessories

**Implemented type** — Use `hardware` for a console, handheld, controller, adapter, expansion, drive, memory device, power supply, cable or other peripheral. A game platform remains a shared reference. A model/color/bundle is an item. Each machine with its own serial and service history is a copy. Include an accessory as a component when a separate catalog entry would add no useful history. Link a separately collected item when it has its own copies or wanted searches.

| Kind | Model and compatibility | Individual unit and tests |
| --- | --- | --- |
| Console or handheld | Maker, family, model code, market, case/color, edition, release, CPU/GPU, memory, storage, region, supported carriers, drive, display, outputs, wireless, ports, power rating and included pack-ins | Serial, lot, assembly date, motherboard and chip revisions, firmware, shell/screen/drive changes, battery, corrosion, repair log, boot, input, output, charging and read tests |
| Controller or input device | Model, supported platforms, wired/wireless protocol, connector, layout, sensors, rumble, power, required receiver | Serial, stick drift, button, trigger and pairing results, cable, replaced switches, battery and receiver present |
| Adapter, expansion, drive or memory | Host and target, direction, slot, region limits, capacity, speed, required firmware, pass-through and supported media | Board and drive IDs, actual capacity, detected model, read/write or link test, damage and replacements |
| Power, cable or dock | Model, printed input/output ratings, connector, polarity marking, pin family, signal standards, supported features and included leads | Regional plug, markings, missing leads, physical condition and dated test result. Never infer electrical compatibility from plug shape alone. |

Use [GBA console records](https://gbhwdb.gekkio.fi/consoles/agb/) to distinguish case from board revision and [Sony’s model and serial guide](https://www.playstation.com/en-us/support/hardware/ps5-find-serial-model-numbers/) to distinguish shared and individual identifiers. Record support as native, backward compatible, adapter required, limited, incompatible or unknown, with a source and restrictions. For example, [Nintendo documents single-player GBA support on DS and DS Lite](https://en-americas-support.nintendo.com/app/answers/detail/a_id/3900/p/50/c/898). That does not establish link-cable play or support across the entire DS family. Keep [GBA accessories](https://www.nintendo.com/en-gb/Hardware/Nintendo-History/Game-Boy-Advance/Game-Boy-Advance-Accessories/Game-Boy-Advance-Accessories-915562.html) independently identifiable.

## Database upgrade and release checks

**Storage and release targets** — The [database design and migration specification](CATALOG_DATABASE.md) defines keys, types, validation, example records and the recovery procedure. The collector’s original `item.id` remains the edition address. There is no automatic grouping of same-title records.

| Relationship | Persistent change |
| --- | --- |
| Item → zero or one wanted entry → many searches | Schema 2 adds `wanted_entry` and `saved_search`. Last checked belongs to the search. Removal leaves the catalog alone. |
| Item → expected components → inventory per owned copy | Schema 3 adds `edition`, `component` and `copy_component`. A missing manual belongs to the copy. The expected manual code belongs to the component. A differing code belongs to the inventory line. |
| Item → hardware model or related releases | `hardware`, `platform_support` and `item_relation` distinguish a model, a target platform, an add-on, a base game and a bundle. |
| Edition, component, copy or inventory line → sourced facts | `catalog_identifier` separates product, build and serial identifiers from printable barcodes. `detail_record` stores typed format details and dated observations. `catalog_source` records how each was obtained. |

1. Acquire the collection lock, recover interrupted operations and inspect the source before making changes. Take a verified recovery copy. Run the known pre-alpha upgrades for local version 0, then follow the [schema conversion map](CATALOG_DATABASE.md#conversion-map) in staging. A fresh root starts at the current schema.
2. Carry every old field, reference, number reservation, retry receipt, sequence, link and layout forward. Leave new facts unknown. Do not invent a wanted entry from ownership, a console from a platform or a unit from a miniature’s dimensions.
3. For full and database-only ZIPs, check the original manifest, version-specific schema and hashes **before** migrating. Validate the converted database again and bind its new hash to the preview. Media-only retains the DB. Keep the original file unchanged.
4. Verify and install the complete staged result under the recovery journal. On interruption restore the previous generation before reopening. Surface failures and a recovery path. See the [migration procedure](CATALOG_DATABASE.md#migration-and-recovery) and [verification matrix](CATALOG_DATABASE.md#verification-matrix).

- Reopen each format row and the three unformatted collectibles. Exercise all 90 platform/format choices, missing values and a custom pair. Confirm a changed selection preserves earlier observations for review.
- Compare two GBA copies and a compatible machine, a mixed UHD/BD set, a multi-volume book, a double issue, a counted game and an incomplete LEGO set. Record conflicting evidence without overwriting either reading.
- Initialize a fresh root and upgrade pre-alpha, Alpha 0.1 and Tracker fixtures. Restart twice. Restore older and current ZIPs in all applicable scopes. Inject bad inputs, interrupted installs and insufficient space. Compare identities, data and media before and after.
- Verify read-only Explorer, editor preview, Save, Cancel, retry, Help, keyboard and 1200 px/390 px. Keep serials and personal acquisition data out of barcode printouts and marketplace URLs.
- Record actual results in Alpha 0.2 release evidence before marking any of this work verified.

## Barcode display and printing

Reopen the item to see barcode graphics and readable values below Languages. Print supported symbols without the surrounding app windows.

The shared `barcodes` section shows [symbols and saved values](../releases/alpha-0.2/BARCODES.md#barcode-display) in Explorer and Layout preview. The six built-in sections keep their saved placements.

- Render supported stored codes locally with value/type text, leading zeroes, explicit type mapping, validation, readable contrast and spacing.
- Keep Barcodes directly below Languages in the default sidebar. Show Barcodes even if Languages is empty. Honor customized placement. This is the implemented default.
- **Implemented** — EAN-13, EAN-8, UPC-A and ISBN-13 as EAN-13. Rendering ignores spaces and hyphens and requires the complete number with a valid check digit. ISBN-10, ISSN, UPC-E, Other, unknown and invalid values retain their text with an explanation.
- **Implemented** — Choose **Print barcodes…** in Explorer. The sheet starts with all saved entries selected. Use **Select all** or **Clear selection** on multi-code sheets. Clear **Include** for entries to omit and use **Print selected…** to open the browser print preview. The printout contains the item title and selected symbols and values. Selected text-only entries keep their explanations. See [print verification](../releases/alpha-0.2/BARCODES.md#barcode-printing).
- **Reopen check** — save multiple codes, reopen, compare preview/Explorer, print, edit one and reopen. Old items and customized layouts retain data/order.
