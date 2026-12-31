import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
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
