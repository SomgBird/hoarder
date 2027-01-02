# Backend

Run commands from this directory with the backend's Python environment active:

```sh
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
python -m unittest discover -s tests
python export_openapi.py
```

For a fresh demo collection, run `python -m app.db.seed --examples` from this checkout. The command skips examples if any items exist. A fresh seed includes 15 items across all nine types, 17 editions and 24 copies. Each physical edition has one required part row. Both digital editions have empty expected contents. The LEGO set has one row for all 878 pieces. In Explorer, open **Authored pages → Harbor Routes collection tour**.

- Compare the loose, boxed, partially complete and sealed copies of **Harbor Routes**. Check the boxed cartridge's repair history and its failed and passing save tests. Page Editor shows the edition, expected parts and custom layout.
- Compare the header code, software revision, case stamp, PCB revision, panel position and chip markings in **Copies**. The loose cartridge has a Flash save memory report from the fictional Tideglass reader. Only the shell was inspected on the trading copy.
- Open **Dune** to compare a 544-page paperback with a fictional 600-page illustrated hardcover. Each has one copy.
- Select the boxed PC or Switch download edition of **Lighthouse Lines** in Copy Editor or Explorer. Each has a separate copy. Open the PC edition to compare the expected DVD-ROM game disc and CD-ROM bonus disc in **Info**. Its second-hand copy shows the game disc present and the bonus disc missing.
- Open **Tideglass Cartridge Reader** to compare three fictional units. Expand **Firmware evidence** on the bench and travel readers to see superseded and disputed versions. Edit the loan reader in **Copy Editor** to review an unresolved conflict.
- In **Copy Editor**, choose **Game Boy Advance (Indigo)** and edit each unit to see its fictional private serial. The units share the same model and platform support.
- Open **Tracker** for the owned game and the unowned field guide. The example searches use placeholder destinations on `example.com`. One has a recorded check time.
- Open the repair article and the collection tour to see the same captioned box image. The seed uses the [bundled images](../docs/releases/0.10/fixtures/) for covers, an icon and a copy photo.

## Collection storage and backups

The default collection stays in `backend/data/`. To use a separate collection, set `HOARDER_DATA_DIR` to an absolute local directory before starting Python. For example, from this directory in a POSIX shell, run

```sh
export HOARDER_DATA_DIR="$(mktemp -d)"
uvicorn app.main:app
```

Keep that path to reopen the same collection. Use a dedicated directory on one local filesystem. Run a single server process per root and stop it before using the seed command. The server and CLI hold an exclusive lock. Other programs must leave the DB and media alone. Reload open tabs after a server restart or restore. Full backup requires all referenced files.

Use **Collection → Backup and restore** to download or preview a ZIP. Archives contain private, unencrypted files. Only restore trusted backups. The default limits are 1 GiB and 10,000 files. Configure `HOARDER_BACKUP_MAX_BYTES` and `HOARDER_BACKUP_MAX_FILES` before startup.

Even a partial restore needs room for a recovery copy of the entire current database and managed media, in addition to staged files and 8 MiB spare. Hoarder verifies the copy before replacing any files. See the [v1 contract](../docs/specs/BACKUP_RESTORE.md#implementation-and-recovery-policy) for retention and recovery. Leave `.hoarder-backup/` and `.hoarder.lock` in place. If a file is locked during recovery, release the lock and restart the server.

### Upgrading a collection

Download a full backup with the old build before opening an older collection. Startup and the seed CLI automatically upgrade recognized pre-alpha and schema 1 through 6 databases to schema 7. Close other database tools first. Unexpected SQLite sidecars stop startup. Preserve them with the original database for recovery.

The installer stages the conversion and keeps a verified copy under `.hoarder-backup/before-upgrade-<token>/`. The token in `.hoarder-backup/upgrade.json` identifies the last successful upgrade. These directories contain private records and media and are retained across restarts. Allow space for staging and two recovery copies. An interrupted installation rolls back on restart. To return to an older build, stop Hoarder, preserve the newer root separately and copy the retained database and media into a fresh root for the compatible build. Changes made after the upgrade are absent from that copy.

Full and database-only backups include wanted items, search URLs and UTC check times. Restoring a schema 1 ZIP replaces the wanted list with an empty one. Restoring a schema 2 or later ZIP keeps the wanted entries and searches from that backup. The ZIP format remains version 1. New full and database-only exports require a schema 7 reader.

[Schema 3](../docs/releases/alpha-0.2/SCHEMA_THREE.md) adds empty catalog tables and a hardware type. An existing exact `hardware` type keeps its ID and description. A conflicting spelling stops the upgrade so the original can be reviewed. Catalog editing is still in development.

[Schema 4](../docs/specs/CATALOG_DATABASE.md#copy-condition-and-completeness) adds copy completeness and the revised service facts. A legacy Incomplete grade becomes Incomplete completeness with the grade unset. Other grades and existing service observations are preserved.

[Schema 7](../docs/specs/CATALOG_DATABASE.md#multiple-item-editions) extends schema 6 game editions to every type. Each original item and its copies remain the first release. Additional editions have their own record for platform, format, digital details, parts and copy requests. Each item remains one collection entry.

[Schema 5](../docs/specs/CATALOG_DATABASE.md#inventory-row-photos) adds links from existing copy photos to inventory rows. Older photos reopen in the copy’s general photos with their original paths and captions.
Collections created with the interim field-photo layout convert to row-level links at startup and receive the same pre-upgrade recovery checkpoint.

## Structure

```text
app/
  main.py              FastAPI setup and application lifespan
  config.py            Environment settings and media paths
  storage.py           Root ownership and admission during maintenance
  backup/              Snapshot, ZIP validation, preview, installation and recovery
  database.py          Engine, sessions, SQLite setup, table initialization
  errors.py            Application errors and HTTP exception handlers
  names.py             Shared Unicode name normalization
  media.py             Image storage, icon generation, cleanup, legacy migration
  routers/             HTTP endpoints and request handling
    items.py           Catalog endpoints; composes the copy and image routers
    item_copies.py     Copy metadata and multipart photo submissions
    item_images.py     Cover/icon uploads and icon generation
    uploads.py         Shared bounded image-upload reading
  db/
    base.py            Shared item fields
    models/            SQLModel database tables
      items.py         Items and translated titles
      links.py         Language, classification, and type scope associations
      reference.py     Shared reference data
      credits.py       Authors, companies, roles, and item credits
      details.py       Item subtype tables
      barcodes.py       Barcodes and barcode types
      ownership.py     Owned copies, conditions, and photos
      custom_pages.py  Standalone pages, ordered blocks, and gallery references
      item_layouts.py  Per-item section placement, authored blocks, and page themes
    schemas/           API validation and response schemas
      base.py          Common validation and serialization settings
      reference.py     Reference payloads and responses
      details.py       Subtype schemas and discriminated unions
      parts.py         Titles, languages, credits, barcodes, and copies
      items.py         Full item requests and responses
      pagination.py    List entries, sorting, and page envelopes
      media.py         Media listing responses
    crud/              Database operations
      lookups.py       Reference resolution and item type scope checks
      details.py       Subtype registry and detail validation
      relations.py     Related collection builders
      reads.py         Item loading, search, sorting, and pagination
      items.py         Create, update, and delete transactions
      copies.py        Individual copy writes, stable copy numbers, and retried submissions
      reference.py     Reference lists, searches, and creation
    seed/              Builtin reference data and optional example items
```

The `models`, `schemas`, and `crud` packages re-export existing public entry points, so imports
such as `from app.db.models import Item` and `from app.db import crud` remain valid.
Within each package, import helpers from their owning modules. Importing `models`
registers every table and relationship with SQLModel metadata.

Routers handle HTTP concerns; CRUD modules own database queries and transactions.
Lookup and relation builders only flush, leaving commits and rollbacks to the
calling operation.

## Custom pages

`GET /custom-pages/` lists saved titles. `POST /custom-pages/` creates a page with
`title`, `blocks` and an optional UUID `request_id`. Reuse that request ID and the
same block IDs when retrying a create. `GET /custom-pages/{id}` reopens it;
`PUT /custom-pages/{id}` replaces its title and complete ordered block sequence.
An empty sequence is allowed. Explorer uses `collection://custom/{id}`.

Each block has an editor-assigned UUID `id` and a `kind`: `text` with `text`,
`gallery` with a nonempty ordered `entries` list of media `path` and `caption`,
or `link` with `target_kind` (`item`, `article`, or `franchise`) and `target_id`.
Types may repeat in any order. Reordering and editing retain block IDs; a block
cannot belong to two pages. Link responses include the current `target_title`,
or null when its record is unavailable. An unchanged unavailable link can still
be saved while editing the rest of the page. New targets and image references
are validated in the same transaction as the page write.

Custom galleries participate in shared-image cleanup alongside article galleries,
copy attachments and item images. The article API and its existing block IDs and
addresses are unchanged. Startup adds the custom-page tables to older collections.

## Item layouts

Item reads include `page_layout`, which is null for older or uncustomized items.
Create or PATCH an item with `page_layout: {theme, blocks}` to save its presentation
in the same transaction as its catalog edits. Omit it on PATCH to keep the saved
layout, or send null to restore the default. Themes are `classic`, `paper` and
`midnight`, stored with the collection independently of browser desktop settings.

The ordered blocks reuse custom-page UUIDs and text/gallery/link payloads and add
`column` (`main` or `sidebar`, default `main`). A `section` block has a UUID and a
`section` value: `info`, `description`, `copies`, `cover`, `languages` or `barcodes`.
Keep each of these six sections exactly once. They reference live catalog data;
no item metadata or owned copies are copied into the layout. Item-layout gallery
references protect originals from cleanup, including when another owner removes
its reference. Deleting an item removes its layout and cleans only unused images.

To add an item subtype, add its table to `models/details.py`, its create/read
schemas and discriminated union entries to `schemas/details.py`, and its registry
entry to `crud/details.py`. Export the new table and schemas from their packages
and add the item type to `seed/builtin.py`.
