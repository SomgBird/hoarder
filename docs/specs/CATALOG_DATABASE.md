# Alpha 0.2 catalog database and migration

**Status — In progress, 2027-01-02.** This is a design for the [Alpha 0.2 milestone](../../ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing). The [media inventory](ALPHA_0_2.md#what-to-record-for-each-format), [game matrix](ALPHA_0_2.md#game-platform-and-format-matrix) and [hardware examples](ALPHA_0_2.md#consoles-handhelds-and-accessories) define the collector-facing fields. See [Tracker and schema 2 verification](../releases/alpha-0.2/TRACKER.md). [Schema 3 storage and migration](../releases/alpha-0.2/SCHEMA_THREE.md) are implemented. Schema 4 added [completeness](#copy-condition-and-completeness) and schema 5 added [inventory photos](#inventory-row-photos). Schema 6 added game editions. Schema 7 supports [editions for all nine types](#multiple-item-editions). See the [editor coverage](ALPHA_0_2.md#format-implementation-checklist) and [active verification task](../../PLAN.md).

**Owner requirements** — Plan a database upgrade covering the current media and their combinations, including a GBA cartridge, consoles and related items. Retain wanted tracking before scanning, named marketplace searches, shopping and barcode printing.

**Proposed boundary** — Continue to use local SQLite, SQLModel, FastAPI and the generated client. Keep the existing item as the independently addressable catalog entry for a game, other release or model. Every item type can group releases on one page. An item can be as vague as a title until the collector knows more. Add structure only as facts become available. Preserve every existing entry, even if two look identical. Follow the [edition and copy examples](ALPHA_0_2.md#choosing-between-an-edition-and-a-copy). No mandatory work/title hierarchy, global deduplication, automatic enrichment or storage of original audiovisual works.

[Tables and keys](#relational-model) · [Detail fields](#typed-detail-records) · [Sample records](#example-records) · [Editor and API](#editing-and-api-contract) · [Version policy](#version-policy) · [Local upgrade](#local-upgrade) · [Conversion map](#conversion-map) · [Restore](#archive-upgrade-and-confirmation) · [Acceptance](#verification-matrix)

## Starting point

| Verified at `b4610cb` | Consequence for 0.2 |
| --- | --- |
| [Item creation](../../backend/app/db/crud/items.py) allocates an `item_number`, then an item and matching subtype row. Existing [detail tables](../../backend/app/db/models/details.py) share the item key. The type cannot change on PATCH. | Extend these records. Keep `item.id`, the primary format, the original `video_game.game_platform_id` and every existing type name. |
| [Format and genre links](../../backend/app/db/models/links.py) scope by item type. [References](../../backend/app/db/crud/reference.py) can have user-defined names and links. | Do not assume numerical seed IDs or a closed platform list. Derive suggested fields from type, format, platform and carrier. |
| [Barcodes](../../backend/app/db/models/barcodes.py) are repeatable. [Writes](../../backend/app/db/crud/relations.py) strip whitespace, and a supplied list can replace rows. | Preserve stored strings exactly on upgrade. Never make a component, search or observation depend on a replaceable barcode row ID. |
| [Owned copies](../../backend/app/db/models/ownership.py) have independent IDs, optional grade, notes and photos. [Copy allocation](../../backend/app/db/crud/copies.py) consults live and reserved numbers. | Leave reservations and request fingerprints intact. Adding inventory cannot allocate a new copy. |
| [Startup](../../backend/app/main.py) recovers first, [initializes schema 0 or 1](../../backend/app/database.py), migrates icons and seeds. The [CLI](../../backend/app/db/seed/__main__.py) has a separate startup path. | Both entry points need one version-aware initializer. Check the source before applying current metadata or seeding. |
| [ZIP validation](../../backend/app/backup/archive.py) and [SQLite inspection](../../backend/app/backup/database.py) accept the current schema only. [Confirmation](../../backend/app/backup/service.py) compares the stage with the original manifest. | A version bump alone would reject existing backups. A migrated DB has different bytes. Retain two verified inventories through confirmation. |

## Relational model

Keep identities, ownership, compatibility, counts, identifiers and searches in indexed relations. The long list of carrier-specific attributes varies between a paperback, a GBA board and a digital stream. Use small versioned, strictly typed records for those details. This keeps the common queries simple and avoids hundreds of mostly empty columns.

```text
item ── 0..1 wanted_entry ── 0..* saved_search
  ├── 1 subtype (eight existing types or hardware)
  ├── 0..* item_edition ── 1 additional release record of the same type
  ├── 0..1 edition per release record
  ├── 0..* platform_support ── 1 game_platform
  ├── 0..* item_relation ── 1 other item
  ├── 0..* component
  └── 0..* owned_copy ────── 0..* copy_component ── 0..1 component

item, component, owned_copy or copy_component
  ├── 0..* catalog_identifier ── 1 catalog_source
  └── 0..* detail_record ────── 1 catalog_source
```

The original record holds the first release. Each additional record owns its own edition facts, compatibility, components and copies. Tolerate old rows with missing optional details. A source can support multiple values. A single supplied part can be recorded without creating another item.

### Field ownership

**Field rules** — First distinguish [shared title data from edition facts](#multiple-item-editions). Ask whether the fact describes the release as supplied or the particular object or license in hand. Then choose the whole or one part. A wanted item can hold the complete specification without any copies. Show shared facts by reference. A new copy starts unchecked even if every other copy matches the specification.

| Field family | Item or expected component | Copy or its inventory line |
| --- | --- | --- |
| Identity and production | Edition, catalog printing, market, model, factory color, retail barcode, part code, published run size | Number within the run, unit serial, lot, assembly date, observed printing key, mold stamp, matrix or differing label |
| Books, films and games | Expected volumes and media, pagination, cut, tracks, region, shipped build and required downloads | Mixed printings, annotations, substituted disc, actual playback, reader report, installed patch or measured file |
| Sets and collectibles | Advertised count, expected parts and spares, nominal scale, dimensions, finish, kit instructions | Count seen, extras, measured size, print settings used, assembly, paint, modifications or damage |
| Hardware and cartridges | Model revision, design specifications, compatibility, required firmware, intended battery function | Board and chip markings, panel position, actual firmware, replaced shell, battery condition, dated tests and service |
| Digital access | Provider, store product ID, offered license terms, supported devices and offline capabilities | Acquired entitlement, redemption, access dates, expiry and observed offline access |
| Money and storage | Printed cover price and currency, advertised storage capacity | Price paid and currency, seller, acquisition date, shelf location and measured capacity |

Copy-specific means independently recorded. Two copies may share a lot, matrix, serial transcription or price. Only the internal copy number identifies the copy across the collection. Never merge or reject copies on these values. A product code called a “serial” by a platform can identify a shared release. Classify it by what it identifies.

Validate the owner of each field on save and staged restore, including identifier schemes. For mixed kinds such as `game_build` and `machine`, split the advertised and observed fields into separate records. Reject installed versions, personal data and inspection results on shared owners. Keep the original evidence on its copy when explicitly accepting a corroborated release fact. Copy only the selected public fields and a source description free of private notes. Editing the specification changes the comparison for copies of the selected edition without rewriting their observations.

### Keys and values

- Existing entity IDs remain integers. New repeatable rows use stable client-assigned UUIDs in the repository’s SQLModel UUID representation. Use the same ID on retry and reorder. PK means primary key, FK means foreign key, UQ means unique. A trailing `?` permits SQL NULL. Unmarked fields are required. Foreign keys are enabled on every connection.
- Text preserves printed punctuation, case, leading zeros and meaningful whitespace. Codes, issue numbers, version labels, serials and dates as printed are text. Use separate normalized lookup values where justified. Store exact calendar dates as ISO dates and event instants as UTC with a consistent precision. A partial publication date stays a label with year/month precision. Never substitute January 1 or today.
- Quantities and positions are integers. Positions start at zero. Known counts are nonnegative, expected quantities positive. Use bounded finite measurements with explicit units and subject (product, box, base, display). Distinguish nominal scale from measured dimensions. Use integer byte counts and durations in seconds for new technical data. Keep the existing film length in minutes. Use minor currency units with a currency code and decimal scale for purchases. Unknown, false and zero remain distinct.
- Put `CHECK` constraints on enums, numeric bounds and required nonblank names. Validate cross-record applicability and ranges in CRUD inside the write transaction and again on staged import. Index referencing columns and test query plans for item, copy, identifier and due-search lookups.

### Schema 2 — Wanted entries

| Table | Columns and constraints | Behavior |
| --- | --- | --- |
| `wanted_entry` | `item_id INTEGER PK FK → item.id`, `added_at UTC` | Zero or one per item. Insert once under concurrent add/retry. Preserve the first timestamp. |
| `saved_search` | `id UUID PK`, `item_id FK → wanted_entry.item_id`, `name TEXT`, `url TEXT`, `position INTEGER`, `last_checked_at UTC?`, UQ `(item_id, position)` | Many per entry. Index `(last_checked_at, item_id)`. A never-checked link has NULL. |

Deleting the item cascades to its wanted entry. Removing the entry also removes its searches after showing the effect, leaving item, copies and ownership untouched. Re-adding starts empty. No new flags on `item`. Shopping List reads the same rows. Start with absolute HTTP(S) destinations with a host and no embedded login. Keep useful query parameters. Never open links automatically or send private copy fields to a search site.

**Mark checked** sets just one search’s instant. Send the same instant on retry, reject implausible input and keep a newer saved instant on an out-of-order retry. Opening a link leaves its timestamp alone. Show local time and **Never checked**, oldest first with NULL first and stable ties. Renaming preserves the timestamp. Changing the destination resets it after explicit review. Use the search ID to target future reminders. If a URL changes, reject an old check against the previous destination.

### Schema 3 — Editions and contents

| Table | Columns and constraints | Meaning |
| --- | --- | --- |
| `edition` | `item_id INTEGER PK FK → item.id`, `edition_label?`, `series?`, `volume_label?`, `printing?`, `variant?`, `packaging?`, `release_label?`, `release_precision?`, `source_id?` | Optional descriptive text. Keep exact release dates on `item`. An edition label or packaging change never renumbers a record. |
| `component` | `id UUID PK`, `item_id FK → item`, `position INTEGER`, `kind TEXT`, `label TEXT`, `medium TEXT?`, `role TEXT?`, `quantity INTEGER?`, `optional BOOLEAN`, `source_id?`, UQ `(item_id,id)` and `(item_id,position)` | One expected content line, such as “disc 2”, “red road ×15”, “map” or “volume II”. A mixed set can contain several media. Use separate rows for components needing distinct evidence. |
| `copy_component` | `id UUID PK`, `item_id`, `copy_id`, `component_id?`, `extra_label?`, `quantity_seen INTEGER?`, `state TEXT`, `notes TEXT?`, `source_id?`, UQ `(item_id,copy_id,id)` and `(item_id,copy_id,component_id)` | One comparison per expected component per copy, plus individually labeled extras. States include unknown, present, missing, partial, substituted and extra. Index `(item_id,component_id)`. |

Add a unique index on the existing `owned_copy(item_id,id)` to support a composite FK without changing the copy PK. Reference `owned_copy(item_id,id)` and `component(item_id,id)` from the matching pairs on `copy_component`. Reject a copy of one game paired with another game’s manual. Also validate ownership in CRUD for a useful error.

- No inventory row means unchecked. A missing part requires a seen count of zero. A present part may have an unknown count. Positive known counts below the expected quantity are partial. A substitute is explicitly indicated even if quantities match. Avoid marking a whole box complete when required contents are unchecked. Leave the collector’s condition grade independent.
- For an unlisted extra require state `extra`, a nonblank `extra_label`, NULL `component_id` and positive or unknown count. SQLite permits multiple such lines per copy. All other states require a component and NULL extra label. Keep extras out of shared contents and completeness calculations. A publisher-listed optional spare remains an expected component. A separately collected release can have an `item_relation`. Neither creates an owned copy automatically.
- Reorder by UUID with collision-safe position updates in one transaction. Preserve component IDs across edits. Show affected copies before deleting a referenced component and require explicit removal or reassignment of observations. A normal change of format or platform never deletes contents.

### Multiple item editions

**Implemented in schema 7** · [Verification](../releases/alpha-0.2/INVENTORY.md#editions-for-every-item-type) · [API](../../backend/app/db/schemas/items.py) · [Database](../../backend/app/db/models/catalog.py)

Each item has a first release and any additional editions. A paperback and hardcover can share a book title. Different film cuts can have independent running times. Use separate editions for a separately sold cartridge and download or a port to a different platform. A download included with a cartridge belongs to the same edition. List systems that run the same release under Platform compatibility.

| Owner | Fields and controls |
| --- | --- |
| Item | Titles and display language, description, genres, franchises, tags, author and company credits, item cover and icon, raw ownership flag, layout and theme |
| Selected edition | Name, format, exact date and printed wording, variant and packaging, supported languages, barcodes, ordered expected parts and applicable type-specific fields |
| Copy of that edition | Condition, completeness, inventory, observations, notes, history, photos, license and installation evidence |

The edition owns book page counts, film length, journal and issue details, figurine scale, miniature dimensions and scale, LEGO piece counts, hardware specifications and game platforms. Board games use the common fields and parts. Only games expose Digital release and game cartridge or disc controls. Games and hardware support platform relationships. Each hardware edition requires Device type.

Page Editor → Edition shows a three-row scrolling list above the form. Add edition starts an independent draft. Switching rows retains edits. Discard draft removes a new additional release before saving. Save writes all edits together. Copy Editor opens the item, then offers the saved editions in its browser and on a blank Add copy form. Switching a blank form loads that release’s inventory. Once entry starts, save or cancel before switching. Copy writes use the release ID, including the original item ID for the first edition. Explorer, Layout preview and barcode printing switch between saved releases. Collection Manager counts copies across editions and displays the original release date. Wanted searches still belong to the item and summarize its first edition.

The original item ID also serves as the first release ID. Each additional release reserves a record number and uses the same item-scoped release, part and copy tables. `item_edition(id, parent_id, item_id)` links a stable UUID to the parent item and one unique additional release. Both numeric keys reference items of the same type. No nesting or cycles are allowed. The parent supplies shared fields. The collection list hides the additional records. Existing items retain their addresses and copy assignments, even when their names match.

POST and PATCH on the item accept `additional_editions` as a list of changes keyed by UUID. A new key adds a release. Retry the same key to update that release. Omitted releases and omitted fields survive. Each included part list replaces only that edition’s membership. Direct item edits and deletion of child records are blocked. Deleting the parent removes the entire group and keeps issued numbers reserved. Saved releases cannot be individually removed or copies reassigned through the editor.

Reads keep the original release fields at the top level and add `additional_editions` in record-number order. Use the selected release’s numeric ID for existing copy routes. Each copy exposes that ID as `edition_id`. The existing inventory constraints enforce matching ownership. The [upgrade](#version-policy) adds the link table without moving original rows.

### Edition form

The [Edition fields](../../frontend/src/pages/PageEditor/PageEditorWorkspace/EditionFields.tsx) start with three shared fields. These defaults guide entry. Every field remains optional and available for every type in its original scope.

| Item type | First fields |
| --- | --- |
| Book, journal issue | Edition name, Series, Volume |
| Film, video game | Edition name, Series, Release as printed |
| Board game | Edition name, Printing, Variant |
| Figurine, miniature, LEGO set, hardware | Edition name, Variant, Packaging |

**Additional edition details** holds the other fields and Date detail. Keep exact Release date on Edition. **Expected contents** opens on demand for any item. Its count is the number of parts, independent of quantities and copy inventory. Other headings count populated fields, including a published zero byte count. Closing a group keeps pending changes. Reopening the editor restores saved values with the default groups open.

### Choosing a game part type

**Owner requirement** — Collectors should be able to tell which choices offer more fields before entering text in Expected contents.

**Implemented** — [EditionEditor](../../frontend/src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx) gives every item type a required Part type picker under Edition → Expected contents → Add part. Manually added parts start unselected. A boxed game can include a manual. [Part types](../../frontend/src/config/partTypes.ts) lists the choices per item type. Every list includes Custom… in the editor.

```text
Part name *           [ Play disc                ]
Part type *           [ Choose a type…         ▾ ]
Choose Disc for region and build details.
Material or format    [ DVD                      ]
```

Games offer **Disc**, **Cartridge**, **Manual**, **Box**, **Accessory** and **Custom…**. Preview specialist choices only while the picker is blank. Disc and Cartridge each open their own groups on request. Cartridge explains that Printed code is the product code expected on the cartridge label. For Game Boy Advance cartridges, including legacy Game rows, direct collectors to Copy Editor → Inventory for the case stamp, software revision and save memory type of an individual cartridge. Other types have no extra guidance under the picker. Edition shows the cartridge guidance only when the primary platform is Game Boy Advance or GBA. Changing or clearing the selection updates the guidance immediately. Hardware has a separate reminder about unit serials and firmware. On Edition, Cartridge, Digital and Optical Disc games point to the matching Edition controls only while the corresponding format is selected.

**Required parts by edition** — Page Editor prepares only the core part implied by the type or format. Each release has its own draft and component IDs.

| Type | Choice | Required part |
| --- | --- | --- |
| Game | Cartridge or Optical Disc | Cartridge or Disc respectively. Legacy Game counts as Cartridge. Platform alone implies neither. |
| Film | DVD, Blu-ray, 4K UHD Blu-ray or LaserDisc | Disc |
| Film | VHS | Tape |
| Book | Hardcover, Paperback, Mass Market Paperback or Boxed Set | Volume. A boxed set starts with unknown quantity. |
| Journal | Print | Issue |
| Board game | Boxed | Box. Playing pieces depend on the game. |
| Figurine or miniature | Any | Figure |
| Hardware | Any | Device |
| LEGO set | Any | Piece. Number of pieces sets the quantity on an untouched suggestion. |

For media without a definite physical format, including Digital, Print & Play and Audiobook, leave contents to the collector. Reuse a required match first, otherwise promote the first optional match or add a named part. Default to one when applicable. Open Expected contents at that row. Change the applicable format or add a second required match before removing, retyping or making the last match optional. Inventory links still prevent removal.

Changing format undoes an untouched suggestion, including an automatic promotion. Keep saved and edited parts. Older editions without a required match offer explicit setup. Loading or saving unrelated changes does not create parts. These are editor rules. The API still accepts partial catalog records.

Use [separate editions](#multiple-item-editions) for distinct releases of a game. Additional platforms indicate compatibility. A bundled download and cartridge can share one item. See [format setup checks](../releases/alpha-0.2/INVENTORY.md#required-game-parts).

After choosing **Disc** on a game, keep focus on the picker. Place one collapsed group after the common fields. The collapsed group previews the fields.

```text
[▸ Disc details (0 of 6)                         ]
Family, region, catalog ID, intended build,
required accessories and required download
```

- Open with click, Enter or Space. Show the existing [six controls](#expected-disc-details) in preview order. Hide the preview while open. Count Not required as filled and Unknown as empty. Opening alone writes nothing. A collector can save a disc without knowing any specialist facts.
- **Custom…** shows a required **Custom part type** input, for example “Soundtrack card”. Typing never changes the form. Keep the text when switching away and back in the draft. On save, if it matches a preset after trimming and ignoring case, identify the matching choice in the validation message. Require an explicit selection for these matches. For games, direct new “Game” entries to Cartridge. Keep the part name and material free-form.
- Map existing preset spellings to the picker without rewriting the stored type on unrelated saves. Show other values verbatim under Custom, including a literal “Custom”. Keep an existing game’s **Game (cartridge)** option on that row. The primary platform still controls GBA reading guidance. Grandfather unchanged saved values. Only the selected type string goes into `components[].kind`. Keep UI state separate and keyed by part ID.
- Switching away from Disc hides an empty group. With saved or drafted facts, retain **Disc details** with its count and “Kept from a previous type. Clear individual fields to remove them.” Keep pending clears through save. When changing a linked disc to another type, explain that saved pressing evidence remains viewable and new disc readings require Disc. Leave inventory untouched.
- Keep drafts through collapse, reorder, selection changes, remove/undo and failed saves. Reveal the affected part and focus the invalid control on validation failure. Cancel discards changes. After restart derive the picker and counts from saved values with groups collapsed. Keep Explorer and Layout preview read-only and free of empty groups.
- Update the Part type hint and contextual Help with the Play disc / Disc / DVD example. At 390 px stack labels and controls and wrap the explanations. Keep the same keyboard order at 1200 px.

**Copy Editor** — [Inventory](../../frontend/src/pages/CopyEditor/CopyInventory.tsx) shows guidance for Disc pressing and GBA cartridge details only when matching parts are listed. Both groups preview their contents. Present, Substituted and eligible Partial rows allow readings. Unchecked, Missing and reclassified rows retain existing readings for review. The [disc](../../backend/app/db/crud/observed_discs.py) and [cartridge](../../backend/app/db/crud/cartridges.py) write rules are unchanged. Digital and hardware fields already use explicit groups or item type choices. See the [conditional field guidelines](../development/CODING_GUIDELINES.md#making-conditional-fields-discoverable).

### Expected disc details

On a game’s **Edition** tab, open **Expected contents** and choose **Disc** as the part type and open **Disc details** to edit that part’s **Disc family** and **Disc region**. This works with optical-disc, mixed-media and custom-format games. Use separate parts for install, play and bonus discs. Their order and purpose come from the expected parts list. Both read-only Info views show the saved details beside each disc.

The item API accepts optional `components[].expected_disc` with `family`, `region`, `catalog_id`, `original_version`, `extra_download` and `required_accessories`. The text fields accept up to 256 characters on one line and preserve the wording as entered. The catalog ID identifies the expected disc in the publisher’s catalog and can be edited independently of the part’s printed code. **Required download** maps to true for Required, false for Not required and null for Unknown. Info shows the requirement when known. Omit a field to preserve it or send null to clear it. Send null for `expected_disc` to clear all editor-managed disc facts.

**Required accessories** records the publisher’s requirements for using a disc. Use descriptive text such as “USB adapter and memory card” or enter “None” if confirmed. Blank means unknown. Record any accessories supplied with the edition as their own expected parts so copy inventory can track them.

Family, region and catalog ID use the `disc` detail profile. The intended build, extra download and required accessories use `game_build`, separately from observed and installed versions. Earlier disc records reopen with omitted facts unknown. Both profiles use schema 5 and a dedicated manual source. Format, part type and order changes preserve the facts. Removing an unused part removes its editor-managed records. Existing copy and independent evidence references still protect a part from removal.

### Expected cartridge family

In Page Editor → Edition → Expected contents, choose **Cartridge** and expand **Cartridge details**. Choose a suggestion or type the advertised cartridge or game card family. Existing **Game (cartridge)** parts can keep their type. The field is available across game formats. Leave it blank when unknown.

The optional `components[].expected_cartridge.family` accepts a single line of up to 256 characters and preserves the submitted wording. Omit the field to preserve a saved family. Send null for the field to clear it. Reordering or reclassifying a part preserves its saved family. A reclassified part shows the family read-only and offers **Clear cartridge family**. To save a new family, choose Cartridge again. Explorer and Layout preview show the family in Info. Copy Editor shows it under **Expected cartridge details** alongside the part’s own observations.

Schema 5 stores the family on the component in a revision 1 `cartridge` detail with a Page Editor source. Older parts reopen with no family until recorded. Backup validation checks the owner, uniqueness and value. Removing an unused part removes its Page Editor profiles. Linked observations continue to protect the part from removal.

### Expected cartridge territory code

Use **Territory code** in **Cartridge details** to record the advertised code for that cartridge or game card, such as `USA`. Choose a suggestion or enter the publisher’s wording. Use **Printed code** for the full product code. The edition market and anything actually read from an owned cartridge stay in their own fields. Leave Territory code blank if unknown. Explorer and Layout preview show it beside the matching expected part. Copy Editor displays it under **Expected cartridge details**.

The API accepts optional `components[].expected_cartridge.territory` as a single line of up to 256 characters with at least one non-whitespace character. Omit it to preserve a saved code or send null for the field to clear it independently. A null `expected_cartridge` clears all cartridge details. Switching the part type retains the saved details. Choose Cartridge to edit them again or use **Clear territory code** on a reclassified part.

The code uses a separate schema 5 `release` detail on the expected component with a Page Editor source. Earlier parts that have a saved family reopen with an unknown territory. Backup validation checks that the code belongs to a distinct game component and validates its value.

### Expected cartridge specifications

Use **Printed code** on the expected part for the complete label product code, including its prefix and suffix. In **Cartridge details**, use **Printed revision** for the separate version printed for the expected part and **Expected board** for its documented board designation. The PCB marking and software header actually read from a copy belong in Copy Editor.

Record **Save technology**, **Real-time clock**, **Sensors** and **Link features** as documented for the expected part. Leave a field empty if unknown. Enter `None` in a text field for a confirmed absence, or choose **Absent** in Real-time clock. A recorded battery marking on an owned unit stays separate from the clock specification.

The API accepts text fields `printed_revision`, `pcb_revision`, `memory_type`, `sensors` and `link_mode` under `components[].expected_cartridge`. They follow the territory code’s text and field patch rules. The optional boolean `rtc` maps to Present, Absent or Unknown when null. Omitting any field preserves it. Clearing a field preserves the other details, printed product code and copy observations. Reclassified parts keep their values visible with an individual clear button.

Schema 5 stores these Page Editor facts in separate revision 1 details on the component. The `release` profile stores the printed revision wording in `publication_label`, the `board_part` profile stores the expected board, and the `cartridge` profile stores the features. Earlier records reopen with the new specifications unknown. Explorer and Layout preview list the saved values in Info. Copy Editor groups them under **Expected cartridge details** on the same row as the observed cartridge.

### Digital game release

Selecting **Digital** in Edition opens this group for games. Physical, custom and unset formats start collapsed and keep the same controls available for mixed releases. Use the [same field groups](../../frontend/src/config/digitalRelease.ts) in the form and both read-only Info views. Omit empty groups in Info.

| Group | Fields |
| --- | --- |
| Digital release | Release type, Storefront, Product ID, Access model, Version |
| Compatibility & requirements | Operating system, Architecture, Required runtime, System requirements, Network requirements, Offline support |
| Download & distribution | Download size, Delivery method, Package format, Published package size (bytes) |
| Technical identifiers | Package ID, Build |

Storefront and Access model offer suggestions and accept custom text. The whole section describes the public offer, so labels state each fact once. Hover over a dotted label or focus it with Tab for an example. Escape dismisses the hint. Digital fields share their explanations with Explorer and Layout preview.

Enter the **Storefront**, **Product ID** and **Package ID** in the **Digital release** section of the game's **Edition** tab. The product ID identifies the public store listing and the package ID identifies the distributed package. Enter public identifiers from the store or publisher and leave unknown fields blank. The fields are available for games with any format, including a custom or unset format. Changing format preserves the saved values. Explorer Info and Layout preview show the saved details.

Choose **Base game**, **DLC** or **Bundle** under **Release type**. Select **Unknown** to clear the classification. Editions saved before this field was introduced reopen as Unknown.

Use **Version** and **Build** for the publisher’s version label and build identifier. Each field is optional and can be cleared independently. Earlier records reopen with both unknown. Observed installations belong with copy evidence.

Use **Operating system** and **Architecture** to record published compatibility for the edition. Either field can list several targets, such as “Windows 11 / Ubuntu 24.04” or “x86-64 / ARM64”. Leave either field blank if unknown. Explorer Info and Layout preview show the saved wording.

Use **Download size** for the size stated by the store or publisher. Include the published unit and any qualifier, as in “Up to 3.5 GB”. Explorer Info and Layout preview show the saved text. Leave the field blank if unknown. Exact file byte counts and installed storage are separate facts.

Use **Access model** for the public offer, such as “One-time purchase or included with a subscription”. Use **Delivery method** for how the title is supplied and **Package format** for the file or installer type. **Published package size (bytes)** stores an exact count when the distributor supplies one. A count of zero is distinct from unknown. The collector’s acquired license, expiry and redemption belong with copy evidence.

Use **Required runtime**, **System requirements**, **Network requirements** and **Offline support** to preserve the publisher’s conditions, including qualifications such as “Single-player after activation”. Verified offline behavior belongs with the particular copy or installation.

The item API accepts optional `digital_release`. The text fields `provider`, `product_id`, `package_id`, `version`, `build`, `os`, `architecture`, `download_size`, `access_model`, `delivery`, `container`, `runtime`, `requirements`, `network` and `offline` accept single-line strings up to 256 characters. Leading zeros, punctuation and case are preserved. The optional `release_type` accepts `base_game`, `dlc` or `bundle`. Optional `file_bytes` accepts a whole number from 0 through 9,007,199,254,740,991 so the browser can represent the exact count. Omit a field to preserve its value, send null for a field to clear it or send `digital_release: null` to clear the whole record.

Edition details use the existing schema 5 `digital` detail profile. Earlier records reopen with previously absent facts unknown. The public IDs use edition-scoped `catalog_identifier` rows with schemes `store_product` and `store_package`. Staged backup validation checks the Page Editor's manual records for valid owners, values and duplicate fields. Identical public IDs on different items are allowed.

#### Digital game copy access

In Copy Editor, expand **Digital access** on General to record a game copy’s acquired entitlement, redemption status, access start and expiry. The group starts collapsed, counts filled fields and retains drafts when collapsed. The group is available with any game format so custom and mixed-format editions can record facts that apply to the whole copy. Record bundled offers on their own inventory lines when that workflow is available. Keep passwords, credentials and activation codes out of the catalog.

The copy API accepts `digital_entitlement` with `license` (up to 256 characters on one line), `access_start` and `expiry` (calendar dates in `YYYY-MM-DD`) and `redemption` (`redeemed`, `unredeemed` or `not_applicable`). Omit a field to preserve its value, send null to clear it or send a null object to clear all access facts. With no recorded expiry, the expiry is unknown. Copy details, Explorer and Layout preview show saved values, including dates in the past.

#### Digital game copy evidence

Expand **Digital evidence** on General to record the date obtained, installed build, applied update and a local report or file digest. Record the wording observed on the copy, including leading zeros in a build. For a file digest, enter both the algorithm and the value already reported by your file tool. Use the local report to name the file and describe the finding. Hoarder stores this evidence as catalog text. Keep private paths out of notes. Access facts, the date obtained and the local report and digest stay out of printed Copies views.

Choose **Record offline test…** to open a dated test draft on the Service & tests tab. Save the result and describe the tested mode and conditions in Notes. Failed and passing checks stay in the copy’s test history. The release’s advertised offline support stays in Info alongside the advertised build.

The copy API accepts `digital_evidence.acquisition.date`, `digital_evidence.game_build.installed_version` and `update_version`, and `digital_evidence.file_report.checks`, `digest_scheme` and `digest`. Omit a group or field to preserve it. Send null to clear a field, group or the whole evidence object. A digest needs both values or neither. Offline checks use the existing `test_events` with their own stable event IDs.

Schema 5 stores these facts in the existing whole-copy `entitlement`, `acquisition`, `game_build` and `file_report` profiles. The editor’s manual sources distinguish its current records from other observations. The original license and expiry record keeps its existing shape so earlier schema 5 builds can still read it. Backup validation checks the owner, uniqueness and typed values. Earlier copies reopen with any unrecorded facts unknown.

### Observed game disc pressing

In Copy Editor, mark a game’s expected disc Present, Partial or Substituted, then expand **Disc pressing** on that inventory row. Enter the code on the disc label, the observed side or the verified layer count. Add each matrix, mastering or mould marking separately. Include the location if known, such as Side A, layer 0 or Clear hub. The same code may appear at different locations. Explorer, Copy Editor details and Layout preview display the transcription with its location on that particular disc. Edition continues to show the shared expected catalog ID.

The copy API accepts `inventory[].observed_disc` with `catalog_id`, `side`, `layers` and up to 64 `ring_marks`, each with a `kind`, optional `location` and `value`. Text fields are single-line transcriptions that preserve spaces, punctuation and leading zeros. Omit a field to keep it, send null to clear it, or replace the ring list to add or remove markings. Exact duplicates at one location are rejected. Null on the object clears the pressing. An omitted pressing stays unknown on older copies. Pressing evidence already recorded stays visible when the item’s format changes or a disc is subsequently marked missing. Removing the inventory observation clears its pressing.

Use the existing revision 1 `disc` detail and inventory-owned catalog identifiers with an inspection source. Backup validation checks the inventory owner, field values and duplicate markings. These records use schema 5.

### Readable game disc contents

In the same **Disc pressing** group, enter the **Volume ID** reported by the disc reader and the **On-disc build** verified on the carrier. Both are optional manual transcriptions. The on-disc build can differ from the intended build in Edition or the installed build and updates recorded for the copy. Explorer, Copy Editor details and Layout preview show both readings on the observed inventory row.

The copy API accepts `volume_id` and `original_version` under `inventory[].observed_disc`. Both follow the same single-line and omit-or-clear rules as the label code. They use schema 5 with separate revision 1 `disc` and `game_build` details from disc inspection. Older observations reopen with both fields unknown. Keeping the new details separate allows earlier builds to read the pressing record.

### Observed game disc track layout

In Page Editor → Edition → Expected contents, choose **Disc** for the expected part. In Copy Editor → Inventory, choose **Present**, **Substituted** or **Partial** when available, then expand **Disc pressing**. Use **Track layout** to transcribe the order and types reported by your reader, for example `01 Data (Mode 1), 02–05 Audio`. Leave it blank if unknown. The reading counts as one filled field and appears on its inventory row in Copy Editor, Explorer and Layout preview.

The copy API accepts `inventory[].observed_disc.track_layout` as a single line of up to 256 characters with at least one non-whitespace character. It preserves leading zeros, spaces and punctuation. Omit it to keep the reading or send null to clear it independently of other pressing facts. Reclassifying the part keeps the reading available for review. Removing the inventory observation removes its pressing evidence.

The field uses a separate revision 1 `disc` detail with an inspection source in schema 5. Earlier observations reopen with the track layout unknown. Staged backup validation checks the owner, value and uniqueness of the inspection record.

### Inventory row photos

Attach one or more photos to an expected-part observation or extra in Copy Editor. Save the copy to upload them. The compact thumbnails open Image Viewer from the Inventory tab, Copy Editor’s saved details, and Copies in Explorer and Layout preview. A photo by itself leaves a previously unchecked part unchecked. Clearing a row keeps its photos under general copy photos. Removing a photo uses the existing shared-media reference checks.

Schema 5 adds `inventory_photo`, with one row per linked `copy_photo` and composite foreign keys that match both the copy and inventory owner. Clearing an observation removes the link and deleting its photo removes the link. The existing `copy_photo` row owns the image path. Multipart copy writes accept `photo_inventory_ids` in upload order with null entries for general photos. Item reads return each photo’s optional `inventory_id`. The copy, links, edits and receipts are saved in the same transaction.

Startup recognizes the interim local schema 5 that stored a field name with each link. It converts those links to row-level attachments in staging and keeps an exact recovery checkpoint. Archive validation still requires the canonical schema 5 layout.

### Schema 3 — Hardware and relationships

| Table | Columns and constraints | Meaning |
| --- | --- | --- |
| `hardware` | `id INTEGER PK FK → item.id`, `kind TEXT`, `family TEXT?`, `model TEXT?`, `revision TEXT?`, `color TEXT?`, `source_id?` | Ninth subtype. Use company credits for the maker. Model is shared. Serial belongs to a copy. Use no format by default. |
| `platform_support` | `id UUID PK`, `item_id FK → item`, `platform_id FK → game_platform`, `role TEXT`, `support TEXT`, `restrictions TEXT?`, `source_id`, UQ `(item_id,platform_id,role)` | Additional game targets and original platforms, hardware hosts or supported game platforms. Index `(platform_id,role,item_id)`. |
| `item_relation` | `id UUID PK`, `item_id FK → item`, `target_item_id FK → item`, `kind TEXT`, `component_id?`, `notes TEXT?`, `source_id?` | Directed links such as `expands`, `requires`, `works_with`, `bundles`, `port_of` and `variant_of`. Optional component belongs to the source item. Index both directions. |

Retain the primary game platform exclusively in `video_game.game_platform_id`. The support table describes additional roles. For hardware, use separate roles for what an adapter plugs into and what it accepts. Support values are native, backward, adapter, limited, incompatible or unknown. Keep restrictions such as “only with drive” visible. Record conflicting or narrower test results as observations. Never infer support transitively or from the existence of a seeded pair.

Reject self-links, duplicate edges with the same endpoints, kind and optional component, and cycles in containment. Use separate unique indexes for links with and without a component, since NULLs are distinct in SQLite. Deleting a target removes only the relationship after review. Its source item, physical inventory and pre-existing authored page links retain their own semantics. A model can be wanted with no owned machine. Multiple consoles can share the same platform.

### Schema 3 — Identifiers, evidence and observations

| Table | Columns and constraints |
| --- | --- |
| `catalog_source` | `id UUID PK`, `item_id FK → item`, `method TEXT`, `locator TEXT?`, `observed_at UTC?`, `tool TEXT?`, `tool_version TEXT?`, `note TEXT?`, UQ `(item_id,id)` |
| `catalog_identifier` | `id UUID PK`, `item_id FK → item`, `component_id?`, `copy_id?`, `inventory_id?`, `scheme TEXT`, `value TEXT`, `location TEXT?`, `source_id`. Index `(scheme,value)` without uniqueness. |
| `detail_record` | `id UUID PK`, `item_id FK → item`, `component_id?`, `copy_id?`, `inventory_id?`, `kind TEXT`, `schema_rev INTEGER`, `data_json TEXT`, `source_id`, `status TEXT`, `recorded_at UTC`. Index `(item_id,kind,status)` and `(copy_id,kind)`. |

Apply the same owner rules to identifiers and detail records.

| `copy_id` | `component_id` | `inventory_id` | Owner and example |
| --- | --- | --- | --- |
| NULL | NULL | NULL | Edition or model, such as a publisher catalog ID |
| NULL | Set | NULL | Expected component, such as the manual part number |
| Set | NULL | NULL | Unit, such as a console serial or acquisition |
| Set | NULL | Set | Inventory line, such as disc 2’s matrix or a loose extra’s stamp |

Enforce these four combinations with a CHECK. Use composite FKs from `(item_id,copy_id)` to `owned_copy(item_id,id)`, `(item_id,component_id)` to `component(item_id,id)` and `(item_id,copy_id,inventory_id)` to `copy_component(item_id,copy_id,id)`. Resolve the expected part through the inventory line when present. All `source_id` links use `(item_id,source_id)` → `catalog_source(item_id,id)`, using `hardware.id` for the hardware owner. Source methods include manual, packaging, publication, catalog, photo, inspection, system, report and test. A source describes where to look, such as “back label” or “publisher listing, page 3”. It owns no media path. Leave image ownership with covers, icons, copy photos and galleries. Do not rely on EXIF surviving [image re-encoding](../../backend/app/media.py).

- Use existing item barcodes for ISBN-10, ISBN-13, ISSN, UPC-A, UPC-E, EAN-8, EAN-13, Other and custom/untyped retail codes. Use scoped identifiers for volume ISBNs, serial-medium links, DOIs, catalog numbers, product/part IDs, release codes, internal title IDs, board markings, serials, lots, store IDs and matrices. Record scheme, issuing system and exact transcription. Distinguish a game’s four-character code from its retail label. Keep duplicate codes across items, exact matches as hints and serials out of printing. No retroactive barcode reclassification.

Page Editor records one printed code per expected part through `components[].printed_code`. Enter text on one line up to 256 characters. Omit to preserve it or send null to clear it. The identifier uses scheme `part`, location `printed` and a manual source attached to the part. Item reads return distinct `printed_codes` for that location. Conflicting values appear in Info and block replacement of that code pending review. Removing an unused part also removes its printed code. Copy inventory and other linked evidence retain their existing removal checks.
- An observation has one source. Split fields from different sources into different observations. Keep reported, accepted, disputed and superseded values distinguishable. A manual entry can start accepted. A reported value needs review before becoming the displayed edition fact. Retain both observations on disagreement. Apply a promotion by copying selected fields with provenance after confirmation. Never move or share a private copy record with another copy.
- Display accepted values for the requested owner. If two accepted observations disagree on the same single-valued field, show both sources and **Needs review** until the collector chooses. Keep repeatable tracks, regions and dated tests distinct. Show identifiers with their scheme and location. An observed stamp, title or product code never silently replaces an existing catalog field. Use the dedicated model, barcode and identifier columns for lookup. Preserve raw report fields as evidence without treating them as additional canonical identifiers.
- Cascade dependent facts when their owning inventory row or copy is explicitly removed. Remove unreferenced sources in the same transaction. Prevent deletion of a source still in use. Item deletion removes all its dependents and relationship edges in dependency order. Keep existing item-number reservations, copy reservation lifetime, shared-image cleanup and unavailable authored links unchanged. Component removal with data needs explicit review in every write path.

### Typed detail records

Use a closed discriminated union of **kind and schema revision** in the [strict API schemas](../../backend/app/db/schemas/base.py). The API sends typed objects. Persist their validated JSON as UTF-8 text with a size bound, valid-object check and positive revision. Reject unknown write fields, malformed JSON, duplicate keys, nonfinite numbers, unbounded lists and mismatched owners. Validate old revisions with their published schemas before an explicit conversion. New kinds or versions that older builds cannot preserve require a storage compatibility change. Define the whole schema 3 vocabulary before exporting schema 3 archives.

The following are proposed revision 1 field groups. Each row can repeat for distinct subjects, tracks or observations. Fields within a group are optional unless needed to identify the subject. Require at least one measured or described fact. Text and enum fields keep the raw wording when interpretation matters. Use separate records for repeatable facts so adding a track or test preserves previous IDs.

| Kind | Allowed subject | Fields and validation |
| --- | --- | --- |
| `release` | Item or component | Market, manufacture country, distributor territory, certification authority and rating, original year, publication label, release channel, run size and region scheme/value. One region or rating per row. |
| `measurement` | Any | Subject, axis or quantity, value, unit, reference point, includes base/packaging. Nonnegative. Keep nominal scale on existing subtype. |
| `publication` | Book, issue, volume or insert | Binding, board/cover, trim, paper, cover price and currency, printing key, pagination label, plates, series number, cover date, supplement, abridgment, layout, accessibility, modified date. Preserve existing page and issue fields. |
| `contents` | Publication, compilation or component | Position, title, contributor as credited, first/last page labels, chapter or program number, start time and duration. Support separately identified articles, extras and audiobooks. |
| `play` | Game or board game | Mode, min/max players, min/max minutes, age, rules revision, mechanics, online requirements, controllers, save method, accessory and dependencies. Ordered ranges with positive player counts. |
| `print_kit` | Board game or printable component | File revision, sheet count, sheet size, scale percentage, duplex edge, stock, cutting, supplied materials and assembly. Positive scale. |
| `collectible` | Figurine, miniature, set or part | Character, line, sculpt, pose, finish, materials, color, articulation, system, faction, unit, base, build options, theme, inventory revision, spare flag. Part and set numbers use identifiers. Counts use component lines. |
| `cartridge` | Game or cartridge component, including a specific copy | Family, shell, connector, mapper, mirroring, memory types/capacities, timing, enhanced models, controller/save support, battery role, RTC, sensors and link mode. Unknown flags remain null. |
| `game_header` | Game or game component, including a specific copy | Platform family, internal titles, maker, game and destination codes, flags, revision, unit/device, fixed byte, reserved status, entry point, logo and complement results, ROM/RAM sizes if reported. Apply platform-specific widths. An iNES file header is a file observation. |
| `game_build` | Game, disc, card or file, including a specific copy | Distribution channel, original/installed/update version, branch, region and timing, base or add-on, delivery window, required firmware, install bytes, storage blocks, data present on carrier, extra download, required accessories, supported modes and host restrictions. Keep installed patches separate from the build shipped on the carrier. |
| `board_part` | Hardware or cartridge, including a specific copy | PCB revision, panel position, reference designator, function, maker, part marking, date/lot text, capacity, chemistry, purpose and inferred date. Record parts independently. |
| `disc` | Disc or side, including a specific copy | Family, diameter, layer count, side, index/count, role, volume ID, region scheme, capacity, revision, track layout, CAV/CLV. Ring identifiers can repeat by layer. |
| `video` | Film, program, tape or side | Cut, censorship, standard, cassette, speed, aspect, anamorphic, resolution, frame rate numerator/denominator, codec, bit depth, gamut and HDR. Positive denominator. |
| `track` | Program, audiobook or component | Position, type, language/code as given, codec, channels, sample rate, bitrate, duration, commentary, captions, forced, descriptive and default flags. Distinguish subtitle and audio languages. |
| `digital` | Edition, component or copy | Provider, game edition release type, delivery mode, access model, version, build, OS, architecture, runtime, minimum requirements, offline/network conditions, advertised download size, file/container and exact bytes. Use identifiers for app, product and package IDs. |
| `machine` | Hardware item or unit | CPU/GPU, RAM/storage, drive, accepted medium, display, inputs, outputs, radio, connector, power markings, firmware, supported features and accessories. Distinguish advertised from observed. |
| `inspection` | Copy or its component | Manufacture country as marked, assembly date, seal, appearance, inscriptions, markings, damage, missing/replaced parts, print/assembly/paint state, observed date and comments. Keep the original condition and notes. |
| `acquisition` | Copy | Date, origin, amount, currency, scale, storage location. Allow a location even when purchase details are unknown. Exclude payment details. |
| `entitlement` | Copy or its component | Acquired license, redemption status, access start and expiry. Attach a bundled digital offer to its inventory line. Exclude credentials and activation codes. |
| `test` | Copy or its component | Event date, function, result (pass, fail, intermittent or untested) and notes. Keep a history of repeated tests. |
| `service` | Copy or its component | Event date, pre-service condition, work, results and notes. Preserve the earlier symptom, replacement, history and next check fields in saved records and retries. |
| `file_report` | Copy or its component | Scope (whole file, track, program or chip), measured bytes, digest scheme and value, reported save type, signature text and check outcomes. Preserve tool/version via source. |

The subject column describes applicable media. Apply the [field ownership rules](#field-ownership) within each medium. For example, use `publication` on a copy for its printing key and `video` on a copy for its observed resolution. Keep `inspection`, `acquisition`, `entitlement`, `test`, `service` and `file_report` restricted to the owners listed above.

**Selection rules** — Start with type-specific fields, then add the primary format, any component medium, and compatible platform prompts from the [matrix](ALPHA_0_2.md#game-platform-and-format-matrix). Use reference IDs resolved in this collection. Never guess from a short name, region suffix or matched barcode. Show a generic form for unrecognized values and allow manual selection of a valid component profile. A saved observation outside the current suggestion list remains visible with its original kind. Explicit edits can retain, correct or remove it. Other item types cannot accept a GBA header accidentally.

**Implemented GBA observations** — On a game with primary platform Game Boy Advance or GBA, record a header on a present, partial or substituted expected part of kind `cartridge` or `game`. An inventory write can omit `gba_header` to preserve the reading, send null to retire it or replace it with a game code, revision or both. Reads return distinct accepted pairs in `gba_headers`. Multiple readings stay visible and block replacement pending review. The existing detail and source tables retain superseded observations while the inventory line exists.

**Implemented GBA case stamps** — The same cartridge lines accept a separate `case_stamp` transcription of up to 256 characters on one line. Preserve leading zeros, case, punctuation and spaces. Omission preserves the value and null clears it. Use a `catalog_identifier` with scheme `stamp`, location `case` and an inspection source. Reads return `case_stamps`. Multiple existing stamps on one line remain read-only. Other locations, header observations and hardware serials are independent.

**Implemented GBA front-label product codes** — Enter `label_product_code` for the text on the front label of an observed cartridge. It accepts one line up to 256 characters and preserves punctuation, case, leading zeros and spaces. Omit the field to preserve it or send null to clear it. Store an inventory-scoped identifier with scheme `product`, location `front_label` and an inspection source. Reads return `label_product_codes`. Multiple readings remain visible and read-only. Copies flags an observed code with no exact match among the expected part’s printed codes, when an expected code is known.

**Implemented GBA PCB revisions** — On an observed cartridge, enter the physical board revision as `pcb_revision` (one line, up to 256 characters). Omit to preserve or send null to clear. Store an inspection source and an accepted `board_part` on the inventory line. Corrections supersede the previous revision while keeping any other facts accepted with their original source and timestamp. Reads return distinct accepted `pcb_revisions`. Conflicting readings remain visible and read-only.

**Implemented GBA panel positions** — Enter the physical position marking as `panel_position` on an observed cartridge. Preserve letters, punctuation and leading zeros on one line up to 256 characters. Reads return distinct accepted `panel_positions`. Omission preserves the field and null clears it. Store new positions and PCB revisions submitted together in one `board_part` inspection. Editing one field preserves the other with its original source. Conflicting values block edits to the affected field only.

**Implemented GBA chip markings** — Use `rom_marking`, `flash_marking` and `rtc_marking` for the text printed on the individual chips of an observed cartridge. Each is optional and accepts one line of up to 256 characters. Omission preserves the previous marking and null clears it. Each chip has its own `board_part` record and inspection source. Store `function` as `ROM`, `flash` or `RTC` and the transcription in `marking`. Reads return distinct accepted `rom_markings`, `flash_markings` and `rtc_markings`. A real-time clock marking leaves clock power and battery purpose unknown. Conflicting readings block changes only to that chip. Do not infer markings from the header or use them to populate shared edition facts.

**Implemented GBA battery cell markings** — Enter `battery_marking` for the text printed on the cell of an observed cartridge, such as CR1616. It accepts one line of up to 256 characters. Omission preserves the reading and null clears it. Each reading uses a separate `board_part` inspection with `function: battery` and the transcription in `marking`. Reads return distinct accepted `battery_markings`, with conflicts read-only. Chemistry, purpose, health and service history require their own evidence.

**Implemented GBA save memory reports** — Enter `save_memory_report` on an observed cartridge with a reported `technology` such as Flash, SRAM or EEPROM and an optional `source` such as the reader name and version. Each accepts one line up to 256 characters. The report uses the existing `file_report.save_type` field with its own `report` source. Omission preserves it. Null supersedes it while keeping other file facts and their source. Reads return distinct accepted `save_memory_reports`. Multiple reports remain visible in Copies and block edits to the report field. A report leaves chip markings, capacity, battery purpose and test results to their own observations.

**Concrete validation example** — For a GBA header report, allow an internal title of up to 12 bytes, an exact four-byte game code, a two-byte maker code and integer revision and complement values from 0 through 255. Omit unavailable values. Do not pad a transcription to make it pass. Preserve an unreadable or nonstandard marking in the source note. A failed reported check is a valid observation. A reader’s file size goes in `file_report`. The clock and save chips belong in separate `board_part` rows. The [byte map](ALPHA_0_2.md#worked-example--game-boy-advance) explains why.

### Example records

These identifiers are shorthand for fixture IDs. The measurements illustrate the [GBA case study](ALPHA_0_2.md#worked-example--game-boy-advance). The inventories, test history and second copy are hypothetical. “Copy 7, C” refers to the inventory ID for cartridge C in copy 7.

| Record | Values after saving |
| --- | --- |
| Item 42 | `game`, format Cartridge, primary platform Game Boy Advance, wanted, one named search. No platform ID is hard-coded. |
| Components C, B, M | Item 42, ordered cartridge, box and manual, expected one of each |
| Copies 7 and 9 | Both reference item 42. Inventory 7 has C=1, B=0, M=0. Inventory 9 has C=1, B=1, M=1 and an extra insert with no expected component. |
| Label source L and identifier | Item 42, C, product code `AGB-AXVE-USA`, observed on a label and accepted for the edition |
| Report source R and detail | Item 42, copy 7, C, `game_header` revision 1, game code `AXVE`, software revision 0, complement byte 65 (hex 41). Schema revision and software revision are unrelated. |
| Inspection source P and details | Item 42, copy 7, C, stamp `12`, PCB `AGB-E05-01`, flash and clock as separate board parts. Battery health unknown. |
| Service source S | Item 42, copy 9, C, dated battery replacement. Copy 7 remains unchanged. |
| Item 55 | `hardware`, handheld, model `AGB-001`, platform support for Game Boy Advance. Unit 11 has its own private serial. No game ownership follows from this link. |

## Editing and API contract

### Edition and component API

**Implemented** — Item creation, PATCH and detail reads support [edition and component fields](../../backend/app/db/schemas/editions.py). The [writer](../../backend/app/db/crud/editions.py) shares the item transaction. Lists and Tracker summaries remain unchanged.

- Omit either property on PATCH to keep it. Send an `edition` object to change individual fields, null for a nullable field to clear it, or `"edition": null` to remove the edition row. Exact dates stay on the item.
- Send `components` in display order. The list replaces membership and order. Use `[]` to clear the list if no components are referenced. Null is invalid. Each line needs a client UUID, kind and label. Reuse that UUID for edits, reordering and PATCH retries. Omitted optional fields retain their values. New lines default to required with unknown quantity. Known quantities are positive integers.
- Source IDs must already belong to the item. Removing a component linked to inventory, an identifier, an observation or a relationship returns 409 `component_in_use`. Changes that would invalidate a saved inventory state also fail. Inventory conflicts include `copy_ids`. No copy observations are changed.

**Implemented in Page Editor** — The [Edition tab](../../frontend/src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx) edits details common to copies of that release and one expected part at a time. Hover or focus a dotted label for a [React95 hint](../../frontend/src/components/CatalogLabel/CatalogLabel.tsx). **Release as printed** and **Date detail** map to `release_label` and `release_precision`. **Part type** and **Purpose** map to `kind` and `role`. Keep exact dates on Edition for all types. Blank quantities remain unknown. Manually added parts start optional. Clear Optional part for an essential part. The [draft](../../frontend/src/pages/PageEditor/PageEditorWorkspace/editionForm.ts) assigns a UUID when the collector adds a part and keeps it through reordering, undo and retry. Unchanged optional fields and source references stay on the server.

- Move up, Move down and Alt+Up or Alt+Down in the list change display order. Restore a removed part before saving to recover its draft. A selected part with recorded inventory shows the affected copy numbers and disables removal.
- If a new reference or conflicting count blocks Save, return to Edition and retain the draft. Show the affected copy numbers supplied by the server.
- [Explorer and Layout preview](../../frontend/src/components/Explorer/explorer_pages/ItemPage/editionRows.tsx) display the saved edition and ordered contents in Info. Preview uses saved catalog data. No layout section or copy observation changes. See [form and display tests](../../frontend/tests/edition.test.mjs).

### Copy inventory API

**Implemented** — JSON copy creation and PUT, multipart creation and edits, and item detail reads share the [inventory contract](../../backend/app/db/schemas/inventory.py). The [writer](../../backend/app/db/crud/inventory.py) commits inventory with the copy, its photos and applicable retry receipt.

- Omit `inventory` to preserve it. A supplied array replaces this copy’s inventory. Send `[]` to clear it. Null is invalid. Match expected contents by component UUID, independent of array order.
- Give each line a stable UUID and state. Supply the expected component UUID or, for an extra, its label. A line cannot switch components or copies. Sources and expected components must belong to the same item. Omitted notes and source IDs survive edits to a retained line. Explicit null clears either.
- Supply the observed count with the state. Missing requires zero, unknown requires a blank count, and partial requires a positive count below a known expectation. Present, substituted and extra allow a blank or positive count. A known short count cannot be present.
- For submissions that omit service events, omitting inventory retains the historical fingerprint. With inventory, `inventory-v1:` precedes the serialized supplied fields. Retry with the same fields, IDs, array order and files. Reusing a receipt with different contents returns 409. See [regression tests](../../backend/tests/test_inventory.py).

### Copy service history API

**Implemented** — Copy creation, PUT and multipart saves accept up to 100 new `service_events` per submission. Item detail returns each copy's accepted service events in recording order. See the [schemas](../../backend/app/db/schemas/service_events.py) and [API tests](../../backend/tests/test_service_events.py).

- Give each event a client UUID and `data` with a calendar date in `event_date` (`YYYY-MM-DD`) and nonblank `work`. Write `pre_service_condition`, `results` and `notes` when known. The defaults are kind `service` and revision 1. Saved events include their recording timestamp and manual source ID.
- Omit `inventory_id` for work on the whole copy. To record work on a part, use the UUID of an inventory line on that copy. The line can be saved in the same request. The event and its source commit with the copy, inventory, photo changes and applicable retry receipt.
- Reuse the UUID and facts when retrying. A matching event is already saved. Reusing an event ID with changed facts or on another copy returns 409. Use distinct UUIDs for repeated repairs. Omitting the array or sending `[]` appends nothing. Explicit removal of an inventory line or copy removes its dependent events and unused sources.
- Receipted submissions that include service events use the `service-events-v1:` fingerprint prefix when completeness is omitted. Earlier receipt formats remain valid.

**Implemented in Copy Editor** — Open **Service & tests** and add an event with its date, part, pre-service condition, work performed, results and notes. The target defaults to the whole copy. The part picker uses recorded inventory, including observations entered in the same draft. Save with the copy or cancel to discard the added events. Copy details, Explorer and Layout preview show earlier symptoms under Pre-service condition and preserve earlier replacement, history and next check details under Notes. See the [walkthrough](../releases/alpha-0.2/INVENTORY.md#dated-service-history-walkthrough).

### Copy test history API

**Implemented** — Copy creation, PUT and multipart saves append up to 100 new `test_events` per submission. The existing `test` profile and observation table store the records under schema 4. Item detail returns each copy’s accepted tests in recording order. See the [schemas](../../backend/app/db/schemas/test_events.py) and [API tests](../../backend/tests/test_copy_tests.py).

- Supply a stable UUID, calendar date (`event_date`), nonblank `function` and `result` of `pass`, `fail`, `intermittent` or `untested`. Use optional `notes` for test context or follow-up. Earlier `setup`, `model`, `symptom` and `next_check` facts remain valid and display under Notes with their labels. The saved record includes a recording timestamp and a source with method `test`.
- Omit `inventory_id` for the whole copy or use an inventory UUID belonging to that copy. A test can target a part added in the same submission. Removing a copy or inventory line also removes its tests and any unused sources.
- Repeating a test uses a new UUID. Retrying a submission reuses its UUIDs and facts. Reusing an ID with different facts or a different owner or kind returns 409. Omission and an empty array append nothing. Receipted writes supplying `test_events` use the `test-events-v1:` prefix. Earlier receipt formats remain valid.

In Copy Editor, choose **Service & tests** and **Add test result**. Set the date, part and function, choose a result and add notes as needed. Saved tests appear in copy details, Explorer and Layout preview alongside service history. See the [walkthrough](../releases/alpha-0.2/INVENTORY.md#dated-test-results).

### Copy condition and completeness

**Implemented in schema 4** — Copy writes and item detail expose `completeness` as `complete`, `incomplete` or null for unknown. Copy Editor shows this beside the physical Condition grade. Both fields stay independent of the part counts in Inventory. Omit completeness to retain the saved value. Explicit null clears it. Receipted submissions with the field use the `copy-completeness-v1:` fingerprint prefix.

Schema 3 archives are checked against their frozen definitions and upgraded in staging. A legacy Incomplete condition grade becomes Incomplete completeness with the physical grade unset, and any condition notes stay with the copy. Other grades retain their meaning and start with unknown completeness. The revised service fields are accepted starting in schema 4. Existing service records retain their IDs, facts and sources.

### Hardware and platform support API

**Private unit serials** — In Copy Editor → General, enter the serial as printed. Both copy write paths accept `unit_serial` as a single line of up to 256 characters. Omission preserves the current value and earlier retry encodings. Null clears it. A supplied field uses the `unit-serial-v1:` receipt format. Store one manual `catalog_identifier` with scheme `unit_serial` per hardware copy. Preserve case, spaces, punctuation and leading zeros. Different units can share a transcription. Staged restore rejects duplicate rows on one unit, invalid values and wrong owners.

Item detail responses, database backups and full backups include the value. Treat these as private. The UI displays it only in the hardware copy form and hides it in print. See [verification](../releases/alpha-0.2/INVENTORY.md#private-hardware-serials).

**Implemented** — Choose Hardware in Page Editor and enter the device type on Edition. Product family, model code, revision and color are optional. Add a unit through the existing copy workflow. A hardware record needs no format or owned unit. The [detail schemas](../../backend/app/db/schemas/details.py) require a nonblank kind on creation and allow partial edits. A serial belongs to a unit and is rejected in model details.

- **Installed firmware** is an optional whole-unit machine observation in schema 4. JSON and multipart writes omit `installed_firmware` to preserve it or send null to clear the current value. Copy Editor trims edited text. [Firmware reads and writes](../../backend/app/db/crud/firmware.py) derive the current version only from accepted whole-unit observations. Conflicting accepted versions show their source IDs and block firmware changes pending review. Other copy edits remain available. See [verification](../releases/alpha-0.2/INVENTORY.md#installed-firmware).
- **Firmware review** uses a separate `firmware_resolution` containing the chosen version and every reviewed observation ID, value and source ID. Omit it to leave a conflict unresolved. The API rejects stale or incomplete reviews and simultaneous version edits. Matching records remain accepted. Other versions become disputed, with unrelated machine facts kept accepted under the same source. The [evidence list](../../frontend/src/components/OwnedCopies/FirmwareEvidence.tsx) also shows superseded versions after a later edit or clear. See [verification](../releases/alpha-0.2/INVENTORY.md#firmware-review).
- Games and hardware accept [platform_support](../../backend/app/db/schemas/platforms.py) on creation and PATCH. Omit the array to keep existing claims, send the full array to replace them or send `[]` to clear. Null is invalid. Preserve line UUIDs on edits and retries. Each line needs a platform ID, role and support level. A platform can have several distinct roles. The primary game platform stays in game details.
- [Writes](../../backend/app/db/crud/platforms.py) reject foreign line and source IDs. A new line without a source gets a manual source in the same transaction. An omitted or null source ID retains the existing source on edits. Omit restrictions to keep them or send null to clear them.
- On Catalog, **Platform compatibility** lists each **Platform relationship** (`role`) and **Compatibility level** (`support`). The relationship defaults to `accepts` on hardware and `target` on games. Compatibility starts unknown. Explorer and Layout preview show the saved platform name, role, support, restrictions and source in Info. No ownership or compatibility is inferred. See [hardware checks](../../backend/tests/test_hardware.py).

### Remaining integration and compatibility

- **Tracker implemented** — [Tracker and Shopping List](../releases/alpha-0.2/TRACKER.md) share wanted entries, named searches and check times. The wanted item summary includes nullable `edition_label`, `format_name` and `platform_name` from existing records. Preserve destination checks and search ordering.
- **Page Editor** — Extend the [item schemas](../../backend/app/db/schemas/items.py), [subtype registry](../../backend/app/db/crud/details.py), [reads](../../backend/app/db/crud/reads.py), CRUD and reference seed. Edition and component edits already share the item transaction. General relationship and source editing remain open. Omitted properties retain stored data. Explicit null clears a nullable scalar. Supplied lists replace only their documented scope after validating IDs and references. Never replace copy observations with an item edit.
- **Copy Editor** — Include inventory and scoped facts in the same save as notes, grade and photos. Reject a child ID already belonging to another item or copy. On new copy creation resolve the new copy number on the server. Commit the parent, children and submission receipt together. Delete only unused uploaded images after rollback or replay. No fact should require a photo.
- **Retry compatibility** — Both [JSON creates](../../backend/app/db/crud/copies.py) and [multipart saves](../../backend/app/routers/item_copies.py) fingerprint serialized models. Keep the historical field order, defaults, exclusions and file-name/content inputs when the new fields are omitted. Pin fixtures from the old serializer. Use a distinct versioned encoding when new data is supplied. Compare retries to the exact original version, without ignoring new facts on a mismatched retry. Never recompute stored hashes during migration. Keep existing item-create behavior distinct from these copy guarantees.
- **Presentation** — Update [type labels](../../frontend/src/types/itemTypes.ts), [editor fields](../../frontend/src/pages/PageEditor/PageEditorWorkspace/pageEditorFields.ts), copy forms, services, [Explorer](../../frontend/src/components/Explorer/explorer_pages/ItemPage/ItemView.tsx) and shared preview. Load detailed facts on the detail path. Collection lists need only a short disambiguator such as format, platform, edition and market. Save/Cancel, back navigation, recoverable errors and retry preserve drafts. Read-only Explorer needs no new required layout section. Show provenance and unknowns without displaying every empty field. Keep serials and purchase details out of lists, print, search URLs and logs. Explain that DB and full backups still contain personal data.
- **Delivery** — Regenerate API types using the backend interpreter via `PYTHON`. Review the diff, never hand-edit generated types, and run the [verification matrix in the workflow](../development/WORKFLOW.md#verification-matrix). New table families are additive. Any future media-owning field must join reference enumeration, deletion checks and partial-restore comparisons before shipping.

## Migration and recovery

### Version policy

Use SQLite [`PRAGMA user_version`](https://sqlite.org/pragma.html#pragma_user_version) as the local migration key. ZIP `format_version` remains 1. Its `database_schema_version` must agree with the SQLite file for DB-bearing modes. The producer’s `app_version` is informational, as [VERSION](../../VERSION) has read 0.2 across multiple schemas.

| Input | At the Tracker step | Current release branch |
| --- | --- | --- |
| New root, no DB | Create canonical 2 and seed | Create canonical 7 and seed |
| Local pre-alpha 0, recognized shape | 0 → 1 → 2 | 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 |
| Local 1 or full/database ZIP with 1 | 1 → 2 | 1 → 2 → 3 → 4 → 5 → 6 → 7 |
| Local 2 or full/database ZIP with 2 | Validate 2 | 2 → 3 → 4 → 5 → 6 → 7 |
| Local 3 or full/database ZIP with 3 | Reject as newer | 3 → 4 → 5 → 6 → 7 |
| Local 4 or full/database ZIP with 4 | Reject as newer | 4 → 5 → 6 → 7 |
| Local 5 or full/database ZIP with 5 | Reject as newer | 5 → 6 → 7 |
| Local 6 or full/database ZIP with 6 | Reject as newer | 6 → 7 |
| Local 7 or full/database ZIP with 7 | Reject as newer | Validate 7 |
| Media-only ZIP, DB version NULL | Validate archive and compare against current references | Same. Never migrate or replace the DB during that restore. |
| Archive 0, unsupported versions, inconsistent manifest, unknown objects or damaged DB | Fail before replacing anything | Same |

Freeze the exact schema for each supported archive version before changing the models. Capture the ordered SQLite object definitions for tables, indexes and internal objects as inspected by [`schema()`](../../backend/app/backup/database.py), plus a synthetic archive produced by the corresponding code. Keep schema 1 fixtures from `b4610cb`, then schema 2 before adding catalog tables. Only the latest template comes from current SQLModel metadata. Match the archive to the declared historical template, including the constraints. Allow known local legacy shapes separately. Never accept an arbitrary uploaded schema just because its column names look plausible.

### Local upgrade

1. **Recover and inspect.** Use the same initializer for the server and seed CLI. Acquire [exclusive root ownership](../../backend/README.md#collection-storage-and-backups) and recover any pending operation before cleanup, seeding, icon moves, migration or serving. An absent database differs from an existing empty or unreadable file. Inspect existing files read-only. Identify recognized version and shape, capture integrity, foreign keys, row counts, sequences, reservation maxima and referenced media. Refuse unsupported inputs without silently initializing a fresh catalog.
2. **Protect the original.** Recommend downloading a full backup on the old build before upgrading. The installer must also provide its own recoverable checkpoint. Budget disk for the old generation, source snapshot, target and temporary journals, staged media if needed and the existing reserve. Close writers. Use the [SQLite backup API](https://www.sqlite.org/backup.html) for a consistent snapshot. Do not copy a live DB with pending WAL writes. Resolve and close SQLite handles before a file switch. Unexpected sidecars, missing permissions or locks must stop installation safely.
3. **Build away from live paths.** In private staging, run the ordered conversions below using application-owned schema definitions. Create explicit transactions including DDL. Copy existing values by named columns, respecting FK order and deferring cyclic references until commit where necessary. Preserve `sqlite_sequence` high-water values, even above the largest surviving row. Use a fresh target for canonicalization when old SQL differs. The [staged converter](../../backend/app/backup/database.py) selects source tables by version and copies their named columns into a trusted target. Future column changes require explicit mappings.
4. **Validate each transition.** Check target shape, required data and counts, [integrity and foreign keys separately](https://sqlite.org/pragma.html#pragma_integrity_check), scope links, typed records, identity comparisons and image-reference sets. Write the step’s `user_version` last in its transaction. Reopen read-only and verify the version, shape and contents. A failed step discards its work. Restart from the untouched source. An already-current database performs no duplicate conversion.
5. **Install under the journal.** For schema-only changes switch only the DB. If a pre-alpha conversion moves icons, stage and switch the complete affected DB/media generation together. Recheck the source, flush and verify the recovery checkpoint before publishing a pending marker or moving live paths. Reuse the [existing recovery sequence](BACKUP_RESTORE.md#implementation-and-recovery-policy) with a distinct upgrade operation/receipt so startup cannot overwrite a collector’s last restore status. Keep a recoverable pre-upgrade copy outside routine staging cleanup through successful reopen and document its location and retention. Do not rely on `previous/` surviving [startup cleanup](../../backend/app/backup/recovery.py).
6. **Reopen or recover.** Validate installed files before marking success, reopen the engine, refresh client generation and only then admit requests. A pending operation rolls back to the full old generation before any new migration attempt. On repeated failure, block access, report the step and preserve recovery files. A committed operation opens the new generation once. Never “downgrade” by editing the version number. To roll back after commitment, retain the newer data separately and reopen the verified pre-upgrade copy with the compatible build. Later edits are absent from that copy.

### Conversion map

| Step | Data change | Invariants to compare |
| --- | --- | --- |
| 0 → 1, local only | Freeze the legacy path against v1 tables. Add missing article block item references and nullable `date_added`. Move legacy `gallery_entry.file_path` to `article_gallery_entry.path` once with block, position and caption. Preserve the existing maximum item number reservation. Stage any legacy cover-to-icon relocation and record its exact old/new mapping. | No invented dates. Retain article IDs and block numbers, text, captions, ordering, shared cover references and original image bytes. Stop on conflicting legacy rows. |
| 1 → 2 | Add empty `wanted_entry`, `saved_search` and their indexes. Normalize known local v1 DDL differences by named-column copy if necessary. | No inferred wishes or search links from tags, ownership, notes or descriptions. No catalog edits. |
| 2 → 3 | Add the copy parent index, edition, component, inventory, hardware, support, relation, source, identifier and detail tables and indexes. Seed only the new hardware type alongside the existing idempotent references. Resolve by exact canonical name, preserve old IDs and descriptions and stop on ambiguous collisions. | No synthetic hardware items, components, observed quantities, IDs for external products or inferred compatibility. Preserve every search ID and checked instant. |
| 3 → 4 | Add copy completeness and move legacy Incomplete grades to it. | Keep other grades, notes and saved service facts. |
| 4 → 5 | Add the inventory photo link table and the copy photo parent key. | Keep existing photo IDs, paths, captions, hashes and retry receipts. Older photos remain general copy photos. |
| 5 → 6 | Add the game edition link table using the [frozen schema 5](../../backend/app/backup/schema_five.json) as input. | Existing games remain separate. Preserve every item, part, copy, retry receipt and media reference. |
| 6 → 7 | Map [schema 6](../../backend/app/backup/schema_six.json) game links into item edition links. | Preserve release UUIDs, parent and child record numbers, copies and inventory. Reject nested and cross-type links. |
| Current → current | Verify and reopen. Run only safe idempotent initialization. | No duplicate seeds, inventory, searches or replays. No unreviewed media path changes. |

Keep all original item and subtype fields in their current columns. Do not convert unitless miniature dimensions to millimeters, a piece count to an audited inventory, a print issue to an integer, a film length to a cut-specific runtime or “Digital” to a particular provider. Preserve null format/platform, custom format scopes, missing subtype details and unusual pairs. Report questionable combinations for review without rewriting them. Copies imply ownership. Preserve the raw `is_owned` value, including NULL, even when the displayed state differs.

Compare all live and retired `item_number` rows, `owned_copy`, `copy_submission` and `copy_photo_edit_submission` receipts, request UUIDs and hashes, grades, notes, paths and photo descriptions. Compare titles and selection, languages and flags, roles/credits, franchises and introductions, genres, tags, reference names and scopes, barcodes and values. Retain article, custom-page and layout IDs, block IDs, positions, columns, captions, unavailable targets, themes and all six built-in sections. Keep browser-local settings outside the collection.

### Archive upgrade and confirmation

The [Alpha 0.1 archive contract](BACKUP_RESTORE.md#archive-v1) describes the shipped reader. Extend it at the following boundaries.

1. **Export** — Snapshot the current canonical schema, verify it and set the corresponding DB version in the manifest. Include all collection tables in full/database scopes. The media-only manifest keeps NULL and no DB members. Older apps should reject newer DB snapshots. Preserve the one-file, unencrypted ZIP boundary.
2. **Validate original input** — Apply all existing path, size, count, hash, manifest and mode checks. For a DB, require a supported integer schema and inspect a bounded read-only copy with trusted schema disabled. Match its version-specific template, integrity, FKs and original media references. Validate full media hashes and DB-only unknown originals under the existing rules. Reject unexpected objects and versions before converting. Never execute archive-supplied DDL, scripts or migrations.
3. **Convert separately** — Retain the verified input manifest and original payload hashes. Build the target from trusted local definitions in a separate install stage and copy data with explicit mappings. Only the DB bytes may change during archive schema conversion. Require equal media paths, reference sets and media bytes. Keep any legacy icon work confined to the local pre-alpha path. Revalidate the converted target as current and compute its own inventory of sizes and hashes. Reserve space for both stages and the checkpoint.
4. **Preview** — Extend `StagedRestore` with the converted inventory. Show source and target DB versions, scope, counts, archive size, changes, retained components and any missing/conflicting/removed files. Compare against the destination under maintenance. Bind the token to the source, converted inventory and destination generation. A cancelled, replaced or expired preview cleans both stages and leaves the collection intact.
5. **Confirm** — Recheck token, generation, destination inventory, available space, acknowledgement and converted inventory. Change `validate_stage` to compare the install candidate with the server’s precomputed target hashes. Comparing it to the original DB hash would reject a correct upgrade. Recomputing expected hashes from an unchecked stage at confirmation would miss tampering. Invalidate a stale preview.
6. **Apply** — Follow the existing lock, drain, checkpoint, pending marker, install, commit, receipt and recovery behavior. Full replaces both components. Database-only replaces the DB and preserves all destination media bytes. Media-only leaves the DB byte-identical. No post-restore seed or icon move may quietly alter those effects. Preserve stale-client rejection, status checks and duplicate confirmation without reapplying. A missing retained photo stays visible as a mismatch.

## Verification matrix

These are acceptance criteria for implementation. Run them only in disposable `HOARDER_DATA_DIR` roots. Use the [current backup tests](../../backend/tests/test_backups.py) and [Alpha 0.1 evidence](../releases/alpha-0.1/README.md) as starting points. Capture a pre-change snapshot of logical rows sorted by key, reference paths, media sizes/hashes and allocator state. Compare those values after conversion, independently of expected differences in SQLite file bytes.

| Case | Required observation |
| --- | --- |
| Fresh, local 0, canonical 1, known ALTER-based 1, populated 2 and current | Run server and CLI startup separately. Restart twice. All converge to the same target schema. The new reference appears once. Compare old data with the conversion map. |
| Schema 1 full/database ZIP with schema 1 and 0.2 producer label | Preview and cancel without changes. Re-preview and apply. Empty tracking for v1, correct built-ins, unchanged IDs and usable links. Repeat with a real Alpha 0.1 producer fixture. |
| Populated 2 and 3 archives | Restore full into empty and populated roots. Reopen searches and checked times, every applicable fact, two different inventories, hardware relationships and shared photos. Re-export and restore again. |
| Partial modes with missing, same-name/different and extra files | Retained bytes match before and after, including restart. Differences require acknowledgement. Broken references stay visible. No merge. |
| Unsupported version, forged version, schema drift, extra objects, malformed profiles, orphan or cross-item child | Reject before install. Reject an edited staged DB even if the original input was valid. Compare live DB/media hashes. |
| Old retries and deletion | Replay a pre-upgrade copy create and multipart edit once. A changed payload conflicts. A removed copy stays removed. A subsequent create skips all applicable retired numbers. Removing the last copy preserves the stored ownership flag. |
| Form coverage | Save and reopen all 20 built-in type/format rows and three types without seeded formats. Exercise 90 named game pairs and 34 additional combinations containing an unset selector, plus custom values. No silent reclassification. |
| Facts, ownership and scopes | Compare the two GBA copies, an uninspected box, a missing manual, duplicate identifiers, two different test dates, swapped disc and limited console support. Reject cross-item links and deletion of referenced parts without review. |
| Copy isolation | Save two copies with the same lot. Change the shared edition label. Restart and restore. Both show the edit, only copy 9 has the extra insert and service. Reject a fact pairing copy 7 with copy 9’s inventory ID and an item-level unit serial. Delete copy 9 and verify its extras disappear while the edition and copy 7 survive. |
| Transactions and failure recovery | Interrupt before/after checkpoint, at each rename, during rollback and after commit. Test low space, locks on Windows, permission failure, concurrent save, stale preview, lost confirmation, same-token retry and stale client. Recover the entire old or committed new generation. |
| UI and release | Verify keyboard, Help, Cancel, retry, preview, themes, print output, 1200 px and 390 px. Run backend tests, frontend tests, lint, build, generated type comparison and restart walkthrough. Record exact commands, versions, failures and skips per the [release template](../development/RELEASE_TEMPLATE.md). |

**Verified prerequisite** — [Schema 2 and the Tracker fixtures](../releases/alpha-0.2/SCHEMA_TWO.md) are frozen at `aa75429`. [Schema 3 conversion](../releases/alpha-0.2/SCHEMA_THREE.md) preserves both historical restore paths. The [item API](#edition-and-component-api) now exposes editions and expected components. The [copy API](#copy-inventory-api) saves per-copy inventory. The [hardware editor](#hardware-and-platform-support-api) supports models and platform roles. Page Editor supports [edition and expected contents](#edition-and-component-api). [Copy Editor inventory and both read-only views](../releases/alpha-0.2/INVENTORY.md) use the same expected part IDs. Unchanged inventory is omitted. Clear observation removes the line on save. Switching a saved line to Unchecked retains its identity and notes.
