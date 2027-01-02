import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existingItem } from "./fixtures/item.mjs";

const { buildItemCreate, buildItemUpdate, itemToFormState } =
  await import("../src/pages/PageEditor/PageEditorWorkspace/itemForm.ts");
const { movePart } = await import("../src/pages/PageEditor/PageEditorWorkspace/editionForm.ts");
const { editionRows } = await import("../src/components/Explorer/explorer_pages/ItemPage/editionRows.tsx");

const cartridge = { id: "cart", label: "Cartridge", kind: "game" };
const manual = { id: "manual", label: "Manual", kind: "booklet" };
const game = {
  ...existingItem, item_type: { name: "game" }, details: { type_name: "game" },
  edition: { edition_label: "USA", printing: "002", release_label: "2003", release_precision: "year", source_id: "s" },
  components: [
    { ...cartridge, medium: "GBA", role: "Main", quantity: 1, optional: false, source_id: "s",
      printed_codes: ["AGB-AXVE-USA"] },
    { ...manual, medium: null, role: null, quantity: null, optional: true, source_id: null },
  ],
};

test("create sends shared details, optional parts and unknown quantities without source or inventory fields", () => {
  const payload = buildItemCreate(itemToFormState(game));
  assert.deepEqual(payload.edition, { edition_label: "USA", printing: "002", release_label: "2003", release_precision: "year" });
  assert.deepEqual(payload.components, [
    { ...cartridge, medium: "GBA", role: "Main", quantity: 1, optional: false, printed_code: "AGB-AXVE-USA" },
    { ...manual, medium: null, role: null, quantity: null, optional: true },
  ]);
});

test("reorder and retry preserve part IDs and leave unrelated fields and copy observations alone", () => {
  const initial = itemToFormState(game);
  const draft = structuredClone(initial);
  draft.edition.parts = movePart({ parts: draft.edition.parts, index: 0, direction: 1 });
  assert.deepEqual(buildItemUpdate(draft, initial), { components: [manual, cartridge] });
  draft.edition.parts[1].medium = "";
  draft.edition.parts[1].quantity = "";
  draft.edition.parts[1].printed_code = "";
  draft.edition.parts[0].printed_code = " 001-a USA ";
  draft.edition.parts[0].optional = false;
  draft.edition.fields.printing = "  ";
  for (let attempt = 0; attempt < 2; attempt++) {
    assert.deepEqual(buildItemUpdate(draft, initial), {
      edition: { printing: null },
      components: [
        { ...manual, optional: false, printed_code: " 001-a USA " },
        { ...cartridge, medium: null, quantity: null, printed_code: null },
      ],
    });
  }
  draft.edition.parts = [];
  assert.deepEqual(buildItemUpdate(draft, initial).components, []);
});

test("editing a shared label leaves contents omitted and rejects invalid counts only when entered", () => {
  const initial = itemToFormState(game);
  const draft = structuredClone(initial);
  draft.edition.fields.edition_label = "USA revised";
  assert.deepEqual(buildItemUpdate(draft, initial), { edition: { edition_label: "USA revised" } });
  for (const quantity of ["0", "-1", "1.5", "1e3", "9007199254740992"]) {
    draft.edition.parts[0].quantity = quantity;
    assert.throws(() => buildItemUpdate(draft, initial), /Part 1 needs a positive whole quantity/);
  }
  draft.edition.parts[0].quantity = "2";
  draft.edition.parts[1].label = " ";
  assert.throws(() => buildItemUpdate(draft, initial), /Part 2 needs a name and type/);
});

test("digital release fields preserve public ID spelling on create and send only changed fields on edit", () => {
  const listing = { provider: "Harbor Store", product_id: "00017-a", package_id: "org.harbor.Game_02" };
  const initial = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(initial).digital_release, listing);
  assert.deepEqual(buildItemUpdate(initial, initial), {});
  const draft = structuredClone(initial);
  draft.edition.digitalRelease.product_id = "  ";
  draft.edition.digitalRelease.package_id = " 00020/Windows ";
  assert.deepEqual(buildItemUpdate(draft, initial), {
    digital_release: { product_id: null, package_id: " 00020/Windows " },
  });
});

test("digital release type is optional and clearing it leaves the storefront and IDs out of the patch", () => {
  const listing = { provider: "Harbor Store", product_id: "00017-a" };
  const unknown = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(unknown).digital_release, listing);
  const classified = itemToFormState({ ...game, digital_release: { ...listing, release_type: "dlc" } });
  assert.deepEqual(buildItemCreate(classified).digital_release, { ...listing, release_type: "dlc" });
  assert.deepEqual(buildItemUpdate(unknown, classified), { digital_release: { release_type: null } });
});

test("advertised version and build keep their spelling and can be cleared independently", () => {
  const listing = { provider: "Harbor Store", product_id: "00017-a", version: "v1.02 RC-1", build: " 00042/Linux " };
  const initial = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(initial).digital_release, listing);
  for (const field of ["version", "build"]) {
    const draft = structuredClone(initial);
    draft.edition.digitalRelease[field] = "";
    assert.deepEqual(buildItemUpdate(draft, initial), { digital_release: { [field]: null } });
  }
});

test("advertised operating system and architecture accept multiple targets and clear independently", () => {
  const listing = { version: "v1.02", build: "00042", os: "Windows 11 / Ubuntu 24.04", architecture: "x86-64 / ARM64" };
  const initial = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(initial).digital_release, listing);
  for (const field of ["os", "architecture"]) {
    const draft = structuredClone(initial);
    draft.edition.digitalRelease[field] = "";
    assert.deepEqual(buildItemUpdate(draft, initial), { digital_release: { [field]: null } });
  }
});

test("download size preserves the published wording on create and clears independently on edit", () => {
  const listing = { build: "00042", download_size: "Up to 3.5 GB" };
  const initial = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(initial).digital_release, listing);
  const draft = structuredClone(initial);
  draft.edition.digitalRelease.download_size = " ";
  assert.deepEqual(buildItemUpdate(draft, initial), { digital_release: { download_size: null } });
});

test("digital distribution keeps published wording, exact byte counts and independent clears", () => {
  const listing = {
    release_type: "base_game", access_model: "One-time purchase or included with a subscription",
    delivery: "Launcher download", container: "ZIP", file_bytes: 3480260321,
    runtime: "Harbor Launcher 2", requirements: "8 GB RAM and 6 GB free disk space",
    network: "Required for first launch", offline: "Single-player after activation",
  };
  const initial = itemToFormState({ ...game, digital_release: listing });
  assert.deepEqual(buildItemCreate(initial).digital_release, listing);
  assert.deepEqual(buildItemUpdate(initial, initial), {});
  const draft = structuredClone(initial);
  draft.edition.digitalRelease.access_model = "";
  draft.edition.digitalRelease.file_bytes = "0";
  assert.deepEqual(buildItemUpdate(draft, initial), { digital_release: { access_model: null, file_bytes: 0 } });
  draft.edition.digitalRelease.file_bytes = "";
  assert.deepEqual(buildItemUpdate(draft, initial), { digital_release: { access_model: null, file_bytes: null } });
  for (const invalid of ["-1", "1.5", "1e3", "9007199254740992", "3.5 GB"]) {
    draft.edition.digitalRelease.file_bytes = invalid;
    assert.throws(() => buildItemUpdate(draft, initial), /whole number of bytes/);
  }
});

test("Info shows ordered expected parts, an optional unknown count and no editing controls", () => {
  const rows = editionRows(game);
  assert.equal(rows.find((row) => row.label === "Printing").value, "002");
  const html = renderToStaticMarkup(rows.find((row) => row.label === "Expected contents").value);
  assert.match(html, /Cartridge.*× 1.*game · GBA · Main.*Manual.*Quantity unknown.*optional/);
  assert.match(html, /Cartridge.*Printed code <span[^>]*>AGB-AXVE-USA<\/span>.*Manual/);
  assert.doesNotMatch(html, /<button|<input|source_id/);
  assert.deepEqual(editionRows({ edition: null, components: [] }), []);
});

test("disc details follow ordered part IDs and a blank clears only the edited field", () => {
  const install = { id: "install", label: "Install disc", kind: "Disc", quantity: 1 };
  const play = { id: "play", label: "Play disc", kind: "Disc", quantity: 1 };
  const opticalGame = {
    ...game,
    components: [
      { ...install, expected_disc: { family: "DVD-ROM", region: "NTSC-U/C", extra_download: true } },
      { ...play, expected_disc: { family: "BD-ROM", region: "All", original_version: " 001-B ", extra_download: false } },
      { ...manual, quantity: null },
    ],
  };
  const initial = itemToFormState(opticalGame);
  const draft = structuredClone(initial);
  draft.edition.parts = movePart({ parts: draft.edition.parts, index: 0, direction: 1 });
  draft.edition.parts[1].expected_disc.region = "";
  draft.edition.parts[1].expected_disc.extra_download = null;
  const { quantity: _installCount, ...installIdentity } = install;
  const { quantity: _playCount, ...playIdentity } = play;
  assert.deepEqual(buildItemUpdate(draft, initial), {
    components: [playIdentity, { ...installIdentity, expected_disc: { region: null, extra_download: null } }, manual],
  });
  draft.edition.parts[1].expected_disc.extra_download = false;
  assert.equal(buildItemUpdate(draft, initial).components[1].expected_disc.extra_download, false);
  const rows = editionRows({ ...opticalGame, components: [opticalGame.components[1], opticalGame.components[0], manual] });
  const html = renderToStaticMarkup(rows.find((row) => row.label === "Expected contents").value);
  assert.match(html, /Play disc.*Disc family <span[^>]*>BD-ROM<\/span>.*Disc region <span[^>]*>All<\/span>/);
  assert.match(html, /All.*Intended build.* 001-B .*Download not required.*Install disc.*DVD-ROM.*NTSC-U\/C.*Download required.*Manual/);
  assert.doesNotMatch(html, /Manual.*Download/);
  assert.equal((html.match(/Disc family/g) ?? []).length, 2);
});

test("disc catalog IDs and accessory requirements can be edited independently after reordering", async (context) => {
  const install = { id: "install", label: "Install disc", kind: "Disc" };
  const play = { id: "play", label: "Play disc", kind: "Disc" };
  const parts = [
    { ...install, printed_codes: ["LABEL-07"], expected_disc: {
      catalog_id: "0001 / Ab", required_accessories: "USB adapter and memory card",
    } },
    { ...play, expected_disc: { catalog_id: "0002-B", required_accessories: "None" } },
  ];
  const initial = itemToFormState({ ...game, components: parts });
  const dom = new JSDOM("<!doctype html><div id='app'></div>");
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import("react-dom/client");
  const { EditionEditor } = await import("../src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx");
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => {
    act(() => root.unmount());
    dom.window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  let draft;
  function Editor() {
    const [edition, setEdition] = useState(initial.edition);
    draft = { ...initial, edition };
    return createElement(EditionEditor, { value: edition, onChange: setEdition, itemType: "game", digitalFormat: false });
  }
  await act(async () => root.render(createElement(Editor)));
  const list = container.querySelector('select[aria-label="Expected parts"]');
  await act(async () => list.dispatchEvent(new window.KeyboardEvent("keydown", {
    key: "ArrowDown", altKey: true, bubbles: true,
  })));
  assert.deepEqual([...list.options].map((option) => option.value), ["play", "install"]);
  assert.equal(container.querySelector(".partCaption").textContent, `Part 2 of 2 · ${initial.edition.parts[0].label}`);
  const catalogId = container.querySelector('input[aria-label="Disc catalog ID"]');
  const accessories = container.querySelector('input[aria-label="Required accessories"]');
  assert.equal(catalogId.value, "0001 / Ab");
  assert.equal(accessories.value, "USB adapter and memory card");
  assert.equal(container.querySelector('input[aria-label="Printed code"]').value, "LABEL-07");
  async function enterText(input, value) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  }
  await enterText(catalogId, " 0003 / Ab ");
  assert.deepEqual(buildItemUpdate(draft, initial), {
    components: [play, { ...install, expected_disc: { catalog_id: " 0003 / Ab " } }],
  });
  await enterText(catalogId, " ");
  assert.deepEqual(buildItemUpdate(draft, initial).components[1].expected_disc, { catalog_id: null });
  await enterText(catalogId, "0001 / Ab");
  await enterText(accessories, " USB adapter only ");
  assert.deepEqual(buildItemUpdate(draft, initial), {
    components: [play, { ...install, expected_disc: { required_accessories: " USB adapter only " } }],
  });
  await enterText(accessories, " ");
  assert.deepEqual(buildItemUpdate(draft, initial).components[1].expected_disc, { required_accessories: null });

  const rows = editionRows({ ...game, components: [parts[1], parts[0], manual] });
  const html = renderToStaticMarkup(rows.find((row) => row.label === "Expected contents").value);
  assert.match(html, /Play disc.*Disc catalog ID.*0002-B.*Install disc.*Disc catalog ID.*0001 \/ Ab.*Printed code.*LABEL-07/);
  assert.equal((html.match(/Disc catalog ID/g) ?? []).length, 2);
  assert.match(html, /Play disc.*Required accessories <span[^>]*>None<\/span>.*Install disc.*Required accessories <span[^>]*>USB adapter and memory card<\/span>.*Manual/);
  assert.equal((html.match(/Required accessories/g) ?? []).length, 2);
});

test("each item type starts with three relevant fields and retains every secondary field", async () => {
  const { EditionFields } = await import("../src/pages/PageEditor/PageEditorWorkspace/EditionFields.tsx");
  const value = itemToFormState(game).edition;
  const media = ["Edition name", "Series", "Release as printed"];
  const print = ["Edition name", "Series", "Volume"];
  const objects = ["Edition name", "Variant", "Packaging"];
  const expected = {
    game: media, film: media, book: print, journal_issue: print,
    hardware: objects, figurine: objects, miniature: objects, lego_set: objects,
    board_game: ["Edition name", "Printing", "Variant"],
  };
  for (const [itemType, labels] of Object.entries(expected)) {
    const html = renderToStaticMarkup(createElement(EditionFields, { value, itemType, digitalFormat: false }));
    const document = new JSDOM(html).window.document;
    const fields = [...document.querySelectorAll("input, select")];
    assert.equal(fields.length, itemType === "game" ? 25 : 8, itemType);
    assert.deepEqual(fields.filter((field) => !field.closest("details:not([open])"))
      .map((field) => field.getAttribute("aria-label")), labels, itemType);
    assert.equal(document.querySelector('[aria-label="Printing"]').value, "002");
    assert.equal(document.querySelectorAll("details[open]").length, 0);
    document.defaultView.close();
  }
});

test("read-only release headers only introduce populated groups and preserve zero bytes", () => {
  const rows = editionRows({ digital_release: { provider: "Harbor", file_bytes: 0, build: "001" } });
  assert.deepEqual(rows.map(({ heading, label }) => [heading, label]), [
    ["Digital release", "Storefront"], ["Download & distribution", "Published package size"],
    ["Technical identifiers", "Build"],
  ]);
  assert.equal(rows[1].value, "0 bytes");
});

test("every catalog type offers relevant part choices and preserves an unlisted part on an unrelated save", async () => {
  const { EditionEditor } = await import("../src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx");
  const { editionDraft, editionChanges } = await import("../src/pages/PageEditor/PageEditorWorkspace/editionForm.ts");
  const examples = {
    game: "Cartridge", film: "Tape", book: "Volume", journal_issue: "Issue", board_game: "Die",
    hardware: "Controller", lego_set: "Brick", figurine: "Base", miniature: "Figure",
  };
  for (const [itemType, example] of Object.entries(examples)) {
    const source = { components: [{ id: "part", label: "Insert", kind: " Custom " }] };
    const value = editionDraft(source);
    const html = renderToStaticMarkup(createElement(EditionEditor, { itemType, value, onChange() {} }));
    const dom = new JSDOM(html);
    const picker = dom.window.document.querySelector('select[aria-label="Part type"]');
    assert.equal(picker.value, "custom");
    assert.ok([...picker.options].some((option) => option.value === example), itemType);
    assert.equal(dom.window.document.querySelector('input[aria-required="true"]').value, " Custom ");
    value.parts[0].custom = true;
    value.fields.series = "New series";
    assert.deepEqual(editionChanges(value, editionDraft(source)), { edition: { series: "New series" } });
    dom.window.close();
  }
});

test("only the core part is implied by each seeded format or physical subtype", async () => {
  const { requiredPartKind } = await import("../src/pages/PageEditor/PageEditorWorkspace/editionForm.ts");
  const { partTypes } = await import("../src/config/partTypes.ts");
  const cases = {
    game: { cartridge: "Cartridge", "optical disc": "Disc" },
    film: { dvd: "Disc", "blu-ray": "Disc", "4k uhd blu-ray": "Disc", laserdisc: "Disc", vhs: "Tape" },
    book: { paperback: "Volume", hardcover: "Volume", "mass market paperback": "Volume",
      "boxed set": "Volume", audiobook: undefined },
    board_game: { boxed: "Box", "print & play": undefined },
    journal_issue: { print: "Issue" },
  };
  for (const [type, formats] of Object.entries(cases)) {
    for (const [format, kind] of Object.entries(formats)) {
      assert.equal(requiredPartKind(type, format), kind);
      if (kind) assert.ok(partTypes(type).includes(kind));
    }
    for (const format of [undefined, "digital", "custom"]) assert.equal(requiredPartKind(type, format), undefined);
  }
  for (const [type, kind] of Object.entries({ hardware: "Device", lego_set: "Piece", miniature: "Figure", figurine: "Figure" })) {
    assert.equal(requiredPartKind(type), kind);
    assert.ok(partTypes(type).includes(kind));
  }
  assert.equal(requiredPartKind("book", "cartridge"), undefined);
});
