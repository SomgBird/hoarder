import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement as h } from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { existingItem } from "./fixtures/item.mjs";

const dom = new JSDOM("<body></body>", { url: "http://localhost" });
for (const key of ["window", "document", "HTMLElement", "Event"]) globalThis[key] = dom.window[key];
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const { CopyEditor } = await import("../src/pages/CopyEditor/CopyEditor.tsx");
const { CollectionView } = await import("../src/pages/CollectionView/CollectionView.tsx");
const { NavBar } = await import("../src/components/NavBar/NavBar.tsx");
const { itemService, referenceService } = await import("../src/services/index.ts");
const good = { id: 4, name: "Good" };
const likeNew = { id: 2, name: "Like New" };
const first = { id: 17, notes: "Gift", condition: { condition_type: good, notes: "Worn box" }, photos: [] };
const second = { id: 21, notes: "Spare", condition: { condition_type: likeNew, notes: null }, photos: [] };
const otherItem = { ...existingItem, id: 43, display_title: "Another game", owned_copies: [] };
let root, container, item;

beforeEach((t) => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  item = { ...existingItem, is_owned: false, owned_copies: [] };
  t.mock.method(itemService, "get", async (id) => {
    if (id === otherItem.id) return structuredClone(otherItem);
    if (id !== item.id) throw new Error("Item not found");
    return structuredClone(item);
  });
  t.mock.method(itemService, "list", async () => ({
    items: [item, otherItem].map((record) => ({ id: record.id, title: record.display_title })),
    total: 2, offset: 0, limit: 20,
  }));
  t.mock.method(referenceService, "conditionTypes", async () => [good, likeNew]);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
});

function HistoryBack() {
  const navigate = useNavigate();
  return h("button", { onClick: () => navigate(-1) }, "History back");
}

const render = (copies, path = "/copy-editor?itemId=42", history = false) => {
  item.owned_copies = copies;
  return act(async () => root.render(h(MemoryRouter, { initialEntries: [path] },
    h(NavBar), history && h(HistoryBack), h(Routes, null,
      h(Route, { path: "/copy-editor", element: h(CopyEditor) }),
      h(Route, { path: "/collection-view", element: h(CollectionView) })))));
};
const button = (name, scope = container) => [...scope.querySelectorAll("button")].find((node) => node.textContent === name);
const click = (name, scope) => act(async () => { const node = button(name, scope); assert.ok(node, name); node.click(); });
const dialog = () => container.querySelector('[role="alertdialog"]');
const copyRow = (id) => button(`Copy #${id}`)?.closest("tr") ?? null;
const details = () => container.querySelector('section[aria-label^="Copy #"][aria-label$=" details"]');
async function copyCommand(id, name) {
  await click(`Copy #${id}`);
  await click(name);
}
const field = (name, scope = container) => [...scope.querySelectorAll("label")].find((label) => label.firstChild.textContent === name).control;
async function change(name, value, scope) {
  const node = field(name, scope);
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), "value").set;
  await act(async () => {
    setter.call(node, value);
    node.dispatchEvent(new Event(node.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
}

test("firmware review allows cancellation and retries the reviewed evidence before showing retained sources", async (t) => {
  item.item_type = { name: "hardware" };
  const entries = [
    { id: "observation-a", value: "A", source_id: "source-a" },
    { id: "observation-b", value: "B", source_id: "source-b" },
  ];
  const resolved = { ...first, installed_firmware: "B", firmware_conflicts: [], firmware_evidence: [
    { ...entries[0], status: "disputed" }, { ...entries[1], status: "accepted" },
  ] };
  const update = t.mock.method(itemService, "updateCopy", async () => {
    if (!update.mock.callCount()) throw new Error("Interrupted");
    return { ...item, owned_copies: [resolved] };
  });
  await render([{ ...first, firmware_conflicts: entries }]);
  await copyCommand(first.id, "Edit copy");
  assert.equal(field("Version to keep").value, "");
  await change("Version to keep", "A");
  await click("Cancel");
  assert.equal(update.mock.callCount(), 0);
  await copyCommand(first.id, "Edit copy");
  assert.equal(field("Version to keep").value, "");
  await change("Version to keep", "B");
  await click("Apply");
  assert.equal(field("Version to keep").value, "B");
  await click("Apply");
  for (const call of update.mock.calls) {
    assert.deepEqual(call.arguments[2].firmware_resolution, { chosen: "B", reviewed: entries });
    assert.ok(!("installed_firmware" in call.arguments[2]));
  }
  assert.equal(field("Installed firmware").value, "B");
  assert.match(container.textContent, /disputed, source source-a/);
  assert.match(container.textContent, /accepted, source source-b/);
});

test("firmware edits survive a failed save and clearing affects only the selected unit", async (t) => {
  item.item_type = { name: "hardware" };
  const saved = { ...first, installed_firmware: "01.0" };
  const update = t.mock.method(itemService, "updateCopy", async () => {
    if (!update.mock.callCount()) throw new Error("Interrupted");
    return { ...item, owned_copies: [{ ...first, installed_firmware: "02.1" }, second] };
  });
  await render([saved, second]);
  await copyCommand(first.id, "Edit copy");
  assert.equal(field("Installed firmware").value, "01.0");
  await change("Installed firmware", "02.1");
  await click("Save copy");
  assert.equal(field("Installed firmware").value, "02.1");
  await click("Save copy");
  assert.equal(update.mock.calls[1].arguments[2].installed_firmware, "02.1");
  assert.ok(!("unit_serial" in update.mock.calls[1].arguments[2]));
  await copyCommand(first.id, "Edit copy");
  await change("Installed firmware", "");
  await click("Save copy");
  assert.equal(update.mock.calls[2].arguments[2].installed_firmware, null);
});

test("a hardware serial stays in the edit form and clearing it sends null", async (t) => {
  item.item_type = { name: "hardware" };
  const saved = { ...first, unit_serial: "00-xY 09" };
  const update = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [first] }));
  await render([saved]);
  assert.ok(!container.textContent.includes(saved.unit_serial));
  await copyCommand(first.id, "Edit copy");
  assert.equal(field("Private serial number").value, saved.unit_serial);
  await change("Private serial number", "Different");
  assert.equal(button("Apply").disabled, false);
  await click("Cancel");
  assert.equal(update.mock.callCount(), 0);
  await copyCommand(first.id, "Edit copy");
  assert.equal(field("Private serial number").value, saved.unit_serial);
  await change("Private serial number", "");
  await click("Save copy");
  assert.equal(update.mock.calls[0].arguments[2].unit_serial, null);
});

test("a draft previews multiple files, keeps extra IDs and captions on retry and opens the saved originals", async (t) => {
  const files = ["front.png", "back.jpg"].map((name, i) => new File(["image"], name, { type: i ? "image/jpeg" : "image/png" }));
  const photos = files.map((file, i) => ({ id: i + 1, name: file.name, file_path: "/media/copies/" + file.name,
    description: i ? null : "Worn label" }));
  const save = t.mock.method(itemService, "saveCopyWithPhotos", async () => {
    if (save.mock.callCount() === 0) throw new Error("Interrupted upload");
    return { ...item, owned_copies: [{ ...first, photos }] };
  });
  await render([]);
  await click("Add copy");
  assert.ok(!container.textContent.includes("Private serial number"));
  assert.ok(!container.textContent.includes("Installed firmware"));
  await click("Inventory");
  await click("Add extra");
  await change("Extra name", "Insert");
  await click("Photos");
  const picker = container.querySelector('input[aria-label="Add photos"]');
  Object.defineProperty(picker, "files", { value: files });
  await act(async () => picker.dispatchEvent(new Event("change", { bubbles: true })));
  assert.equal(container.querySelectorAll('fieldset img[src^="blob:"]').length, 2);
  await change("Description", "Worn label", container.querySelector('[role="group"][aria-label="front.png"]'));
  await click("General");
  await click("Photos");
  assert.equal(field("Description").value, "Worn label");
  await click(otherItem.display_title);
  await click("Open copies");
  await click("Keep editing", dialog());
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /Interrupted upload/);
  await click("Save copy");
  const [id, draft, uploaded] = save.mock.calls[0].arguments;
  assert.equal(id, item.id);
  assert.ok(draft.inventory[0].id);
  assert.equal(draft.inventory[0].extra_label, "Insert");
  assert.deepEqual(draft.descriptions, ["Worn label", null]);
  assert.deepEqual(uploaded, files);
  assert.deepEqual(save.mock.calls[1].arguments, save.mock.calls[0].arguments);
  assert.match(details().textContent, /Worn label/);
  await act(async () => details().querySelector('[aria-label="Open front.png"]').click());
  const viewer = document.querySelector('[role="dialog"]');
  assert.match(viewer.querySelector('[aria-label="Full size image"] img').src, /\/media\/copies\/front.png$/);
  assert.match(viewer.textContent, /Worn label/);
});

test("removing one saved photo and editing another stay local until Save copy", async (t) => {
  const photos = ["a.png", "b.png"].map((name, i) => ({ id: i + 1, file_path: "/media/copies/" + name, name, description: null }));
  const save = t.mock.method(itemService, "saveCopyWithPhotos", async () => ({
    ...item, owned_copies: [{ ...first, photos: [{ ...photos[1], description: "Back" }] }, second],
  }));
  await render([{ ...first, photos }, second]);
  async function editPhotos() {
    await copyCommand(first.id, "Edit copy");
    await click("Photos");
    await act(async () => container.querySelector('[aria-label="Remove a.png"]').click());
    await change("Description", "Back");
  }
  await editPhotos();
  await click("Cancel");
  assert.equal(details().querySelectorAll("img").length, 2);
  assert.equal(save.mock.callCount(), 0);
  await editPhotos();
  await click("Save copy");
  const [id, draft, uploaded] = save.mock.calls[0].arguments;
  assert.deepEqual([id, draft.copy_id, uploaded], [item.id, first.id, []]);
  assert.deepEqual(draft.changes, [
    { id: 1, file_path: photos[0].file_path, remove: true, description: null },
    { id: 2, file_path: photos[1].file_path, remove: false, description: "Back" },
  ]);
  assert.equal(details().querySelectorAll("img").length, 1);
  assert.ok(copyRow(second.id));
});

test("inventory row photo picks are independent and their saved previews open the viewer", async (t) => {
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }];
  const extra = { id: "insert-row", component_id: null, state: "extra", extra_label: "Insert" };
  const save = t.mock.method(itemService, "saveCopyWithPhotos", async (_id, draft) => {
    if (!save.mock.callCount()) throw new Error("Interrupted upload");
    const [cart] = draft.inventory;
    return { ...item, owned_copies: [{ ...first, inventory: [cart, extra], photos: [
      { id: 1, name: "cart.png", file_path: "/media/copies/cart.png", inventory_id: cart.id },
      { id: 2, name: "insert.png", file_path: "/media/copies/insert.png", inventory_id: extra.id },
    ] }] };
  });
  await render([{ ...first, inventory: [extra] }]);
  await click("Edit copy");
  await click("Inventory");
  for (const [title, name] of [["Cartridge", "cart.png"], ["Insert", "insert.png"]]) {
    const picker = container.querySelector(`input[aria-label="Add photos for ${title}"]`);
    Object.defineProperty(picker, "files", { value: [new File(["image"], name, { type: "image/png" })] });
    await act(async () => picker.dispatchEvent(new Event("change", { bubbles: true })));
    assert.ok(container.querySelector(`[aria-label="Photos for ${title}"] img[src^="blob:"]`));
  }
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /Interrupted upload/);
  await click("Save copy");
  assert.deepEqual(save.mock.calls[1].arguments, save.mock.calls[0].arguments);
  const [, draft] = save.mock.calls[1].arguments;
  assert.deepEqual(draft.inventory.map((row) => row.state), ["unknown", "extra"]);
  assert.deepEqual(draft.photo_inventory_ids, [draft.inventory[0].id, "insert-row"]);
  const [cartRow, insertRow] = details().querySelectorAll('[aria-label^="Inventory of copy"] > li');
  assert.ok(cartRow.querySelector('button[aria-label="Open cart.png"] img[width="44"]'));
  assert.ok(!cartRow.querySelector('button[aria-label="Open insert.png"]'));
  await act(async () => insertRow.querySelector('button[aria-label="Open insert.png"]').click());
  const viewer = document.querySelector('[role="dialog"]');
  assert.match(viewer.querySelector('[aria-label="Full size image"] img').src, /\/media\/copies\/insert.png$/);
  await act(async () => viewer.querySelector('button[aria-label="Close image"]').click());
  assert.equal(document.querySelector('[role="dialog"]'), null);
});

test("a failed save keeps both notes, the grade and the submission ID until the new copy is saved", async (t) => {
  const drafts = [];
  t.mock.method(itemService, "addCopy", async (id, data) => {
    assert.equal(id, existingItem.id);
    drafts.push(data);
    if (drafts.length === 1) throw new Error("Response interrupted");
    return { ...existingItem, is_owned: false, owned_copies: [first] };
  });
  await render([]);
  await click("Add copy");
  await change("Condition grade", "4");
  await change("Condition notes", "Worn box");
  await change("Copy notes", "Gift");
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /Response interrupted/);
  assert.deepEqual(["Condition grade", "Condition notes", "Copy notes"].map((name) => field(name).value), ["4", "Worn box", "Gift"]);
  await click("Save copy");
  assert.ok(drafts[0].request_id);
  assert.deepEqual(drafts[1], drafts[0]);
  assert.match(details().textContent, /Worn box/);
  assert.match(container.textContent, /Owned through 1 recorded copy/);
  await click("Add copy");
  await click("Save copy");
  assert.notEqual(drafts[2].request_id, drafts[0].request_id);
});

test("editing and removal address the chosen copy, and cancelling either action preserves both", async (t) => {
  const updated = { ...second, notes: "Shelf 2" };
  const put = t.mock.method(itemService, "updateCopy", async (itemId, copyId, data) => {
    assert.deepEqual([itemId, copyId, data], [42, second.id, { condition_type_id: 2, notes: "Shelf 2", condition_notes: null }]);
    return { ...existingItem, owned_copies: [first, updated] };
  });
  const remove = t.mock.method(itemService, "removeCopy", async (itemId, copyId) => {
    assert.deepEqual([itemId, copyId], [42, second.id]);
    return { ...existingItem, owned_copies: [first] };
  });
  await render([first, second]);
  await copyCommand(21, "Edit copy");
  await change("Copy notes", "Unsaved");
  await click("Cancel");
  assert.equal(put.mock.callCount(), 0);
  assert.match(details().textContent, /Spare/);
  await copyCommand(21, "Edit copy");
  await change("Copy notes", "Shelf 2");
  await click("Save copy");
  assert.match(details().textContent, /Shelf 2/);
  await copyCommand(21, "Remove copy");
  assert.match(dialog().textContent, /#21 \(Like New\)/);
  await click("Cancel", dialog());
  assert.equal(remove.mock.callCount(), 0);
  assert.ok(copyRow(21));
  await copyCommand(21, "Remove copy");
  await click("Remove copy", dialog());
  assert.equal(copyRow(21), null);
  assert.match(details().textContent, /Worn box/);
});

test("arrow keys select the copy shown in details and Enter opens its properties", async () => {
  await render([first, second]);
  const key = (node, key) => act(async () => node.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true })));
  await key(button("Copy #17"), "ArrowDown");
  assert.equal(document.activeElement, button("Copy #21"));
  assert.equal(button("Copy #21").getAttribute("aria-pressed"), "true");
  assert.match(details().textContent, /Spare/);
  await key(button("Copy #21"), "Enter");
  assert.equal(field("Copy notes").value, "Spare");
  await key(button("General"), "End");
  assert.equal(button("Photos").getAttribute("aria-selected"), "true");
  await click("Cancel");
  assert.equal(document.activeElement, button("Copy #21"));
});

test("Home and End switch the details pane without losing the selected row or its saved records", async () => {
  const copies = Array.from({ length: 40 }, (_, index) => ({ ...first, id: index + 1, notes: "Shelf " + (index + 1) }));
  await render(copies);
  for (const [key, id] of [["End", 40], ["Home", 1]]) {
    const selected = container.querySelector('tbody button[aria-pressed="true"]');
    await act(async () => selected.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true })));
    assert.equal(document.activeElement, button("Copy #" + id));
    assert.equal(details().getAttribute("aria-label"), "Copy #" + id + " details");
    assert.equal(details().querySelector("dd:last-child").textContent, "Good");
    assert.equal(details().querySelector("dl > div:last-child dd").textContent, "Shelf " + id);
  }
});

test("Collection submenu shows both panes and returns a saved copy to its read-only Explorer page", async (t) => {
  const save = t.mock.method(itemService, "addCopy", async (id) => {
    assert.equal(id, item.id);
    item = { ...item, owned_copies: [first] };
    return structuredClone(item);
  });
  await render([], "/collection-view?itemId=42");
  const readOnly = () => container.querySelector('section[aria-label="Owned copies"]');
  assert.match(readOnly().textContent, /No copies recorded/);
  assert.equal(readOnly().querySelector("button, input, select, textarea"), null);
  const nav = [...container.querySelectorAll("nav li")].find((entry) => entry.textContent === "Copy Editor");
  await act(async () => nav.click());
  assert.match(container.textContent, /Open an item in Collection Manager/);
  assert.equal(button("Open copies").disabled, true);
  await click(item.display_title);
  await click("Open copies");
  assert.ok(button(otherItem.display_title));
  await click("Add copy");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 1);
  await click("View in Explorer");
  assert.equal(container.querySelector("h1").textContent, item.display_title);
  assert.match(readOnly().textContent, /Good.*Worn box.*Gift/);
  assert.equal(readOnly().querySelector("button, input, select, textarea"), null);
});

test("Collection Manager stays available when the open item cannot load", async () => {
  await render([], "/copy-editor?itemId=999");
  assert.match(container.querySelector('[role="alert"]').textContent, /Item not found/);
  await click(item.display_title);
  await click("Open copies");
  assert.ok(button("Add copy"));
});

test("row selection and reopening the current item keep a draft; switching asks before discarding it", async (t) => {
  const write = t.mock.method(itemService, "updateCopy");
  await render([first]);
  await copyCommand(first.id, "Edit copy");
  await change("Condition notes", "Split case");
  await change("Copy notes", "A gift");
  await change("Condition grade", "2");
  await click(item.display_title);
  await click("Open copies");
  assert.equal(dialog(), null);
  await click(otherItem.display_title);
  assert.equal(dialog(), null);
  await act(async () => button(otherItem.display_title).dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  assert.equal(document.activeElement, button("Keep editing", dialog()));
  await click("Keep editing", dialog());
  assert.equal(button(item.display_title).getAttribute("aria-current"), "true");
  assert.deepEqual(["Condition notes", "Copy notes", "Condition grade"].map((name) => field(name).value), ["Split case", "A gift", "2"]);
  await act(async () => button(otherItem.display_title).dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })));
  await click("Discard changes", dialog());
  assert.equal(container.querySelector("h1").textContent, otherItem.display_title);
  await click(item.display_title);
  await click("Open copies");
  assert.match(details().textContent, /Worn box/);
  assert.equal(write.mock.callCount(), 0);
});

test("reverting edits or leaving an untouched new form opens the next item directly", async () => {
  await render([first]);
  await copyCommand(first.id, "Edit copy");
  await change("Copy notes", "Different");
  await change("Copy notes", first.notes);
  await click(otherItem.display_title);
  await click("Open copies");
  assert.equal(container.querySelector("h1").textContent, otherItem.display_title);
  await click("Add copy");
  await click(item.display_title);
  await click("Open copies");
  assert.equal(dialog(), null);
  assert.ok(copyRow(first.id));
});

test("a pending save holds the current item and a failed save still protects the draft", async (t) => {
  let reject;
  const save = t.mock.method(itemService, "addCopy", () => new Promise((_, fail) => { reject = fail; }));
  await render([]);
  await click("Add copy");
  await change("Copy notes", "Boxed");
  await click("Save copy");
  await act(async () => button(otherItem.display_title).dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })));
  assert.equal(container.querySelector("h1").textContent, item.display_title);
  assert.equal(dialog(), null);
  await act(async () => reject(new Error("Save failed")));
  await click(otherItem.display_title);
  await click("Open copies");
  await click("Keep editing", dialog());
  assert.equal(field("Copy notes").value, "Boxed");
  save.mock.mockImplementation(async () => ({ ...item, owned_copies: [first] }));
  const previousLoads = itemService.list.mock.callCount();
  await click("Save copy");
  assert.ok(itemService.list.mock.callCount() > previousLoads);
  await click(otherItem.display_title);
  await click("Open copies");
  assert.equal(container.querySelector("h1").textContent, otherItem.display_title);
  assert.equal(dialog(), null);
});

test("closing the window offers to keep a changed draft or return to the open item in Explorer", async () => {
  await render([first]);
  const close = () => act(async () => container.querySelector('button[aria-label="Close Copy Editor"]').click());
  await click("Add copy");
  await change("Copy notes", "Pending note");
  await close();
  await click("Keep editing", dialog());
  assert.equal(field("Copy notes").value, "Pending note");
  await close();
  await click("Discard changes", dialog());
  assert.equal(container.querySelector("h1").textContent, item.display_title);
  assert.ok(container.querySelector('section[aria-label="Owned copies"]'));
});

test("history navigation between editor items also preserves a dirty draft until confirmed", async () => {
  await render([], "/copy-editor?itemId=42", true);
  await click(otherItem.display_title);
  await click("Open copies");
  await click("Add copy");
  await change("Condition notes", "Still editing");
  await click("History back");
  assert.equal(container.querySelector("h1").textContent, otherItem.display_title);
  await click("Keep editing", dialog());
  assert.equal(field("Condition notes").value, "Still editing");
  assert.equal(dialog(), null);
});

const parts = [
  { id: "box", label: "Box", quantity: 1 },
  { id: "cards", label: "Cards", quantity: 4 },
  { id: "manual", label: "Manual", quantity: null },
];
const inventoryGroups = () => container.querySelectorAll("#copy-panel-Inventory fieldset[aria-label]:not(details fieldset)");

test("a short count requires Partial and unobserved parts stay unchecked across a new copy save", async (t) => {
  item.components = parts;
  const save = t.mock.method(itemService, "addCopy", async () => ({
    ...item, owned_copies: [{ ...first, inventory: [
      { id: "one", component_id: "box", state: "missing", quantity_seen: 0 },
      { id: "two", component_id: "cards", state: "partial", quantity_seen: 2 },
    ] }],
  }));
  await render([]);
  await click("Add copy");
  await click("Inventory");
  const [box, cards] = inventoryGroups();
  await change("Status", "missing", box);
  await change("Status", "present", cards);
  await change("Quantity", "2", cards);
  await click("General");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  assert.match(container.querySelector('[role="alert"]').textContent, /choose Partial/);
  assert.equal(button("Inventory").getAttribute("aria-selected"), "true");
  await change("Status", "partial", cards);
  await click("Save copy");
  const { inventory } = save.mock.calls[0].arguments[1];
  assert.deepEqual(inventory.map(({ component_id, state, quantity_seen }) => [component_id, state, quantity_seen]),
    [["box", "missing", 0], ["cards", "partial", 2]]);
  const lines = details().querySelectorAll("li");
  assert.deepEqual([...lines[0].children].map((cell) => cell.textContent), ["Box", "Missing", "0 of 1"]);
  assert.equal(lines[2].querySelector("strong").textContent, "Unchecked");
});

test("board part markings retry together and the battery cell marking clears independently", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }, { id: "box", kind: "box", label: "Box" }];
  const line = { id: "seen", component_id: "cart", state: "present", panel_positions: ["I-5"] };
  const saved = { ...first, inventory: [{ ...line, rom_markings: ["AGB-AXVE-0"],
    flash_markings: ["MX29L010TC-15"], rtc_markings: ["S-3511A"], battery_markings: ["CR1616"] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  save.mock.mockImplementationOnce(async () => { throw new Error("Save failed"); });
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  assert.doesNotMatch(inventoryGroups()[1].textContent, /ROM marking|Flash marking|RTC marking|Battery cell marking/);
  await change("ROM marking", "AGB-AXVE-0");
  await change("Flash marking", "MX29L010TC-15");
  await change("RTC marking", "S-3511A");
  await change("Battery cell marking", "CR1616");
  await click("Save copy");
  assert.equal(field("ROM marking").value, "AGB-AXVE-0");
  assert.equal(field("Battery cell marking").value, "CR1616");
  await click("Save copy");
  assert.match(details().textContent, /ROM marking AGB-AXVE-0.*Flash marking MX29L010TC-15.*RTC marking S-3511A/);
  assert.match(details().textContent, /Battery cell marking CR1616/);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("Flash marking").value, "MX29L010TC-15");
  assert.equal(field("RTC marking").value, "S-3511A");
  assert.equal(field("Battery cell marking").value, "CR1616");
  await change("Battery cell marking", "");
  await click("Save copy");
  await click("Edit copy");
  await click("Inventory");
  await change("ROM marking", "");
  await click("Save copy");
  const writes = save.mock.calls.map((call) => call.arguments[2].inventory[0]);
  assert.deepEqual(writes[0], writes[1]);
  assert.equal(writes[0].rom_marking, "AGB-AXVE-0");
  assert.equal(writes[0].flash_marking, "MX29L010TC-15");
  assert.equal(writes[0].rtc_marking, "S-3511A");
  assert.equal(writes[0].battery_marking, "CR1616");
  assert.equal(writes[2].battery_marking, null);
  for (const unchanged of ["rom_marking", "flash_marking", "rtc_marking", "panel_position"]) {
    assert.ok(!(unchanged in writes[2]));
  }
  assert.equal(writes[3].rom_marking, null);
  for (const unchanged of ["battery_marking", "flash_marking", "rtc_marking", "panel_position"]) {
    assert.ok(!(unchanged in writes[3]));
  }
});

test("panel position saves and clears independently of the cartridge revision", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }, { id: "box", kind: "box", label: "Box" }];
  const line = { id: "seen", component_id: "cart", state: "present", pcb_revisions: ["AGB-E05-01"] };
  const saved = { ...first, inventory: [{ ...line, panel_positions: ["I-5"] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  assert.doesNotMatch(inventoryGroups()[1].textContent, /Panel position/);
  assert.equal(field("Panel position").value, "");
  await change("Panel position", "I-5");
  await click("Save copy");
  assert.match(details().textContent, /PCB revision AGB-E05-01.*Panel position I-5/);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("Panel position").value, "I-5");
  await change("Panel position", "");
  await click("Save copy");
  const writes = save.mock.calls.map((call) => call.arguments[2].inventory[0]);
  assert.deepEqual(writes.map((part) => part.panel_position), ["I-5", null]);
  for (const part of writes) assert.ok(!("pcb_revision" in part));
});

test("PCB revision is a cartridge observation and clears without rewriting the stamp or header", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }, { id: "box", kind: "box", label: "Box" }];
  const line = { id: "seen", component_id: "cart", state: "present", case_stamps: ["12"], gba_headers: [{ revision: 0 }] };
  const saved = { ...first, inventory: [{ ...line, pcb_revisions: ["AGB-E05-01"] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  assert.doesNotMatch(inventoryGroups()[1].textContent, /PCB revision/);
  assert.equal(field("PCB revision").value, "");
  await change("PCB revision", " ");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  await change("PCB revision", "AGB-E05-01");
  await click("Save copy");
  assert.match(details().textContent, /Case stamp 12.*PCB revision AGB-E05-01.*Software revision 0/);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("PCB revision").value, "AGB-E05-01");
  await change("PCB revision", "");
  await click("Save copy");
  assert.deepEqual(save.mock.calls.map((call) => call.arguments[2].inventory[0].pcb_revision), ["AGB-E05-01", null]);
  for (const call of save.mock.calls) {
    const [part] = call.arguments[2].inventory;
    assert.ok(!("case_stamp" in part || "gba_header" in part));
  }
});

test("a differing cartridge label retries and clears without changing the expected code, stamp or header", async (t) => {
  const expected = "AGB-AXVE-USA";
  const observed = "AGB-AXVE-EUR";
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [
    { id: "cart", kind: "cartridge", label: "Cartridge", printed_codes: [expected] },
    { id: "box", kind: "box", label: "Box" },
  ];
  const line = {
    id: "seen", component_id: "cart", state: "present", case_stamps: ["012"], gba_headers: [{ game_code: "AXVE" }],
  };
  const original = { ...first, inventory: [line] };
  const saved = { ...first, inventory: [{ ...line, label_product_codes: [observed] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  save.mock.mockImplementationOnce(async () => { throw new Error("Save failed"); });
  await render([original]);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("Label product code").value, "");
  assert.match(inventoryGroups()[0].textContent, /Expected printed code AGB-AXVE-USA/);
  assert.doesNotMatch(inventoryGroups()[1].textContent, /Label product code/);
  await change("Label product code", observed);
  await click("Save copy");
  assert.equal(field("Label product code").value, observed);
  await click("Save copy");
  assert.match(details().textContent, /Label product code AGB-AXVE-EUR.*Label differs from expected printed code AGB-AXVE-USA/);
  assert.match(details().textContent, /Case stamp 012.*Game code AXVE/);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("Label product code").value, observed);
  await change("Label product code", "");
  save.mock.mockImplementation(async () => ({ ...item, owned_copies: [original] }));
  await click("Save copy");
  assert.doesNotMatch(details().textContent, /Label product code|Label differs/);
  const writes = save.mock.calls.map((call) => call.arguments[2].inventory[0]);
  assert.deepEqual(writes[0], writes[1]);
  assert.deepEqual(writes.map((part) => part.label_product_code), [observed, observed, null]);
  for (const part of writes) {
    assert.ok(!("case_stamp" in part || "gba_header" in part || "printed_code" in part));
  }
});

test("a save memory report keeps its source through retry and can be cleared independently", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }];
  const line = { id: "seen", component_id: "cart", state: "present", flash_markings: ["MX29L010TC-15"] };
  const report = { technology: "Flash", source: "Reader 1.2" };
  const saved = { ...first, inventory: [{ ...line, save_memory_reports: [report] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  save.mock.mockImplementationOnce(async () => { throw new Error("Save failed"); });
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  await change("Save memory source", report.source);
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  await change("Reported save memory type", report.technology);
  await click("Save copy");
  assert.equal(field("Save memory source").value, report.source);
  await click("Save copy");
  assert.match(details().textContent, /Reported save memory type Flash · Source Reader 1\.2/);
  await click("Edit copy");
  await click("Inventory");
  await change("Reported save memory type", "");
  await change("Save memory source", "");
  await click("Save copy");
  const writes = save.mock.calls.map((call) => call.arguments[2].inventory[0]);
  assert.deepEqual(writes.map((part) => part.save_memory_report), [report, report, null]);
  assert.deepEqual(writes[0], writes[1]);
  assert.ok(writes.every((part) => !("flash_marking" in part)));
});

test("case stamps keep leading zeros, survive failed saves and clear independently of headers", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }, { id: "box", kind: "box", label: "Box" }];
  const line = { id: "seen", component_id: "cart", state: "present", gba_headers: [{ revision: 0 }] };
  const saved = { ...first, inventory: [{ ...line, case_stamps: ["012-a B"] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  save.mock.mockImplementationOnce(async () => { throw new Error("Save failed"); });
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  assert.doesNotMatch(inventoryGroups()[1].textContent, /Case stamp/);
  await change("Case stamp", "012-a B");
  await click("Save copy");
  assert.equal(field("Case stamp").value, "012-a B");
  await click("Save copy");
  for (const call of save.mock.calls) {
    const [part] = call.arguments[2].inventory;
    assert.equal(part.case_stamp, "012-a B");
    assert.ok(!("gba_header" in part));
  }
  assert.match(details().textContent, /Case stamp 012-a B.*Software revision 0/);
  await click("Edit copy");
  await click("Inventory");
  await change("Case stamp", "");
  await click("Save copy");
  assert.equal(save.mock.calls[2].arguments[2].inventory[0].case_stamp, null);
});

test("GBA headers validate bytes, keep revision zero and omit unchanged readings", async (t) => {
  item.details = { type_name: "game", game_platform: { name: "Game Boy Advance" } };
  item.components = [{ id: "cart", kind: "cartridge", label: "Cartridge" }, { id: "box", kind: "packaging", label: "Box" }];
  const line = { id: "seen", component_id: "cart", state: "present" };
  const saved = { ...first, inventory: [{ ...line, gba_headers: [{ game_code: "AXVE", revision: 0 }] }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  await render([{ ...first, inventory: [line] }]);
  await click("Edit copy");
  await click("Inventory");
  await change("GBA game code", "ABC");
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /four-byte/);
  await change("GBA game code", "AXVE");
  await change("Software revision", "256");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  await change("Software revision", "0");
  await click("Save copy");
  assert.deepEqual(save.mock.calls[0].arguments[2].inventory[0].gba_header, { game_code: "AXVE", revision: 0 });
  assert.match(details().textContent, /Game code AXVE.*Software revision 0/);
  await click("Edit copy");
  await click("Inventory");
  assert.equal(field("Software revision").value, "0");
  const options = field("Part notes", inventoryGroups()[0]).closest("details");
  assert.equal(options.open, false);
  options.open = true;
  await change("Part notes", "Tested", inventoryGroups()[0]);
  options.open = false;
  assert.match(options.querySelector("summary").textContent, /Notes \(1\)/);
  await click("Save copy");
  assert.ok(!("gba_header" in save.mock.calls[1].arguments[2].inventory[0]));
  await click("Edit copy");
  await click("Inventory");
  await change("GBA game code", "");
  await change("Software revision", "");
  await click("Save copy");
  assert.equal(save.mock.calls[2].arguments[2].inventory[0].gba_header, null);
});

test("editing a substitution preserves its identity, supports cancellation and clears the last observation explicitly", async (t) => {
  item.components = parts;
  const saved = { ...first, inventory: [{ id: "replacement", component_id: "manual",
    state: "substituted", notes: "Reprint", quantity_seen: null, source_id: "inspection" }] };
  const save = t.mock.method(itemService, "updateCopy", async () => ({ ...item, owned_copies: [saved] }));
  await render([saved]);
  await click("Edit copy");
  await click("Inventory");
  await click("Clear observation");
  await click("Cancel");
  assert.match(details().textContent, /Reprint/);
  await click("Edit copy");
  await change("Copy notes", "Gift from Sam");
  await click("Save copy");
  assert.ok(!("inventory" in save.mock.calls[0].arguments[2]));
  await click("Edit copy");
  await click("Inventory");
  await change("Part notes", "", inventoryGroups()[2]);
  await click("Save copy");
  assert.deepEqual(save.mock.calls[1].arguments[2].inventory, [{ id: "replacement", component_id: "manual",
    extra_label: null, state: "substituted", notes: null, quantity_seen: null }]);
  await click("Edit copy");
  await click("Inventory");
  await click("Clear observation");
  await click("Save copy");
  assert.deepEqual(save.mock.calls[2].arguments[2].inventory, []);
});

test("Explorer matches observations by part ID in edition order and keeps extra notes on the right copy", async () => {
  item.components = parts;
  await render([
    { ...first, inventory: [{ id: "loose", component_id: "box", state: "missing", quantity_seen: 0 }] },
    { ...second, inventory: [
      { id: "insert", state: "extra", extra_label: "Insert", notes: "Signed" },
      { id: "replacement", component_id: "manual", state: "substituted" },
      { id: "boxed", component_id: "box", state: "present", quantity_seen: 1 },
    ] },
  ], "/collection-view?itemId=42");
  const lines = (id) => [...container.querySelectorAll(`[aria-label="Inventory of copy #${id}"] li`)]
    .map((line) => line.textContent);
  assert.deepEqual(lines(17), ["Box · expected 1 — Missing · seen 0", "Cards · expected 4 — Unchecked", "Manual — Unchecked"]);
  assert.deepEqual(lines(21), ["Box · expected 1 — Present · seen 1", "Cards · expected 4 — Unchecked",
    "Manual — Substituted", "Insert — ExtraSigned"]);
  assert.equal(container.querySelector('[aria-label="Owned copies"] input, [aria-label="Owned copies"] select'), null);
});

const serviceGroups = () => container.querySelectorAll("#copy-panel-Service fieldset");

test("repeated repairs keep their draft IDs through save retry and appear only on the serviced copy", async (t) => {
  item.components = parts;
  const inventory = [{ id: "boxed", component_id: "box", state: "present", quantity_seen: 1 }];
  const save = t.mock.method(itemService, "updateCopy", async () => {
    if (save.mock.callCount() === 0) throw new Error("Response interrupted");
    item.owned_copies = [first, { ...second, inventory, service_events: [
      { id: "saved-first", inventory_id: "boxed", data: { event_date: "2026-03-10", work: "Fixed hinge" } },
      { id: "saved-second", inventory_id: "boxed", data: { event_date: "2026-11-20", work: "Fixed hinge" } },
    ] }];
    return structuredClone(item);
  });
  await render([first, { ...second, inventory }]);
  await copyCommand(second.id, "Edit copy");
  await click("Service & tests");
  await click("Add service event");
  assert.equal(document.activeElement, field("Service date", serviceGroups()[0]));
  await click("General");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  assert.equal(button("Service & tests").getAttribute("aria-selected"), "true");
  assert.match(container.querySelector('[role="alert"]').textContent, /needs a date/);
  await click("Add service event");
  for (const [index, date] of ["2026-03-10", "2026-11-20"].entries()) {
    const group = serviceGroups()[index];
    await change("Service date", date, group);
    await change("Serviced part", "boxed", group);
    await change("Work performed", "Fixed hinge", group);
  }
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /Response interrupted/);
  await click("Save copy");
  const [itemId, copyId, payload] = save.mock.calls[0].arguments;
  assert.deepEqual([itemId, copyId], [42, second.id]);
  assert.equal("inventory" in payload, false);
  assert.equal(new Set(payload.service_events.map((event) => event.id)).size, 2);
  assert.deepEqual(payload.service_events.map(({ inventory_id, data }) => [inventory_id, data]), [
    ["boxed", { event_date: "2026-03-10", work: "Fixed hinge" }],
    ["boxed", { event_date: "2026-11-20", work: "Fixed hinge" }],
  ]);
  assert.deepEqual(save.mock.calls[1].arguments, save.mock.calls[0].arguments);
  await click("View in Explorer");
  assert.equal(container.querySelector('[aria-label="Service history of copy #17"]'), null);
  const history = container.querySelector('[aria-label="Service history of copy #21"]');
  assert.deepEqual([...history.querySelectorAll("time")].map((date) => date.textContent), ["2026-03-10", "2026-11-20"]);
  assert.match(history.textContent, /Box · expected 1Work performed · Fixed hinge/);
  assert.equal(history.querySelector("button, input, select, textarea"), null);
});

test("a repair cannot target an observation cleared in the same draft and Cancel preserves saved history", async (t) => {
  item.components = parts;
  const saved = {
    ...first, inventory: [{ id: "observed", component_id: "box", state: "present", quantity_seen: 1 }],
    service_events: [{ id: "old", inventory_id: "observed", data: { event_date: "2026-01-01", work: "Original" } }],
  };
  const save = t.mock.method(itemService, "updateCopy");
  await render([saved]);
  await click("Edit copy");
  await click("Service & tests");
  await click("Add service event");
  await change("Service date", "2026-12-30");
  await change("Serviced part", "observed");
  await change("Work performed", "Draft repair");
  await click("Inventory");
  assert.match(inventoryGroups()[0].textContent, /also removes its service history/);
  await click("Clear observation");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  assert.match(container.querySelector('[role="alert"]').textContent, /needs an inventory observation or Whole copy/);
  assert.equal(field("Serviced part").selectedOptions[0].textContent, "Part no longer recorded");
  await click("Cancel");
  assert.match(details().textContent, /Original/);
  assert.doesNotMatch(details().textContent, /Draft repair/);
});

test("condition and completeness are independent and service sends the simplified fields", async (t) => {
  const legacyGrade = { id: 7, name: "Incomplete" };
  referenceService.conditionTypes.mock.mockImplementation(async () => [good, likeNew, legacyGrade]);
  const save = t.mock.method(itemService, "updateCopy", async () => {
    item.owned_copies = [{ ...first, completeness: "incomplete", service_events: [{
      id: "saved", inventory_id: null, data: {
        event_date: "2026-12-30", work: "Replaced gasket", pre_service_condition: "Cracked",
        results: "Moves freely", notes: "Spare part from donor",
      },
    }] }];
    return structuredClone(item);
  });
  await render([first]);
  await click("Edit copy");
  assert.deepEqual([...field("Condition grade").options].map((option) => option.textContent), ["Ungraded", "Good", "Like New"]);
  await change("Completeness", "incomplete");
  await click("Service & tests");
  await click("Add service event");
  const expectedLabels = ["Service date", "Serviced part", "Pre-service condition", "Work performed", "Results", "Notes"];
  assert.deepEqual([...serviceGroups()[0].querySelectorAll("label")].map((label) => label.firstChild.textContent), expectedLabels);
  await change("Service date", "2026-12-30");
  await change("Pre-service condition", "Cracked");
  await change("Work performed", "Replaced gasket");
  await change("Results", "Moves freely");
  await change("Notes", "Spare part from donor", serviceGroups()[0]);
  await click("Save copy");
  const [, , payload] = save.mock.calls[0].arguments;
  assert.equal(payload.condition_type_id, good.id);
  assert.equal(payload.completeness, "incomplete");
  assert.deepEqual(payload.service_events[0].data, {
    event_date: "2026-12-30", work: "Replaced gasket", pre_service_condition: "Cracked",
    results: "Moves freely", notes: "Spare part from donor",
  });
  await click("View in Explorer");
  assert.match(container.querySelector('[aria-label="Copy #17"]').textContent, /Copy #17 · Good/);
  assert.match(container.querySelector('[aria-label="Copy #17"]').textContent, /Completeness · Incomplete/);
  assert.match(container.querySelector('[aria-label="Service history of copy #17"]').textContent, /Results · Moves freely/);
});

test("dated tests validate, keep their IDs on retry and reopen alongside service history", async (t) => {
  item.components = parts;
  const inventory = [{ id: "boxed", component_id: "box", state: "present", quantity_seen: 1 }];
  const service_events = [{ id: "repair", data: { event_date: "2026-12-29", work: "Fixed hinge" } }];
  const boxed = { ...second, inventory, service_events };
  const save = t.mock.method(itemService, "updateCopy", async () => {
    if (save.mock.callCount() === 0) throw new Error("Response interrupted");
    item.owned_copies = [first, { ...boxed, test_events: [
      { id: "before", inventory_id: "boxed", data: { event_date: "2026-12-29", function: "Hinge", result: "fail",
        setup: "Cold test", model: "Revision B", symptom: "Catches", next_check: "After repair" } },
      { id: "after", inventory_id: "boxed", data: { event_date: "2026-12-30", function: "Hinge", result: "pass",
        notes: "Opens smoothly after repair." } },
    ] }];
    return structuredClone(item);
  });
  await render([first, boxed]);
  await copyCommand(second.id, "Edit copy");
  await click("Service & tests");
  await click("Add test result");
  assert.equal(document.activeElement, field("Test date"));
  assert.deepEqual([...serviceGroups()[0].querySelectorAll("label")].map((label) => label.firstChild.textContent),
    ["Test date", "Tested part", "Function", "Result", "Notes"]);
  await change("Test date", "2026-12-29");
  await change("Function", "Hinge");
  await change("Tested part", "boxed");
  await click("General");
  await click("Save copy");
  assert.equal(save.mock.callCount(), 0);
  assert.equal(button("Service & tests").getAttribute("aria-selected"), "true");
  assert.match(container.querySelector('[role="alert"]').textContent, /needs a result/);
  await change("Result", "fail");
  await click("Add test result");
  const after = [...serviceGroups()].find((group) => group.querySelector("legend").textContent === "Test 2");
  assert.ok(after);
  await change("Test date", "2026-12-30", after);
  await change("Function", "Hinge", after);
  await change("Tested part", "boxed", after);
  await change("Result", "pass", after);
  await change("Notes", "Opens smoothly after repair.", after);
  await click("Save copy");
  assert.match(container.querySelector('[role="alert"]').textContent, /interrupted/i);
  await click("Save copy");
  const [, copyId, payload] = save.mock.calls[0].arguments;
  assert.equal(copyId, second.id);
  assert.equal("service_events" in payload, false);
  assert.equal(new Set(payload.test_events.map((event) => event.id)).size, 2);
  assert.deepEqual(payload.test_events.map(({ inventory_id, data }) => [inventory_id, data]), [
    ["boxed", { event_date: "2026-12-29", function: "Hinge", result: "fail" }],
    ["boxed", { event_date: "2026-12-30", function: "Hinge", result: "pass", notes: "Opens smoothly after repair." }],
  ]);
  assert.deepEqual(save.mock.calls[1].arguments, save.mock.calls[0].arguments);
  await click("Edit copy");
  await click("Inventory");
  assert.match(inventoryGroups()[0].textContent, /also removes its test history/);
  await click("Clear observation");
  await click("Cancel");
  assert.match(details().textContent, /Result · Pass.*Result · Fail/s);
  await click("View in Explorer");
  assert.equal(container.querySelector('[aria-label="Test history of copy #17"]'), null);
  const history = container.querySelector('[aria-label="Test history of copy #21"]');
  assert.match(history.textContent, /Box · expected 1Function · HingeResult · Fail.*Result · Pass/s);
  assert.match(history.textContent, /Notes · Test setup: Cold test\nTest model: Revision B\nSymptom: Catches\nNext check: After repair/);
  assert.match(history.textContent, /Notes · Opens smoothly after repair\./);
  assert.equal(history.querySelector("button, input, select, textarea"), null);
  assert.match(container.querySelector('[aria-label="Service history of copy #21"]').textContent, /Fixed hinge/);
});

test("inventory progress excludes extras and unchecked notes, and clearing a part restores focus", async () => {
  item.components = parts;
  await render([]);
  await click("Add copy");
  await click("Inventory");
  const [box, cards] = inventoryGroups();
  const progress = container.querySelector('#copy-panel-Inventory [aria-live="polite"]');
  await change("Part notes", "Check later", cards);
  await change("Status", "missing", box);
  await click("Add extra");
  assert.equal(document.activeElement, field("Extra name"));
  assert.equal(progress.textContent, "1 of 3 parts checked · 1 extra");
  await click("Remove extra");
  assert.equal(document.activeElement, button("Add extra"));
  await click("Clear observation", box);
  assert.equal(document.activeElement, field("Status", box));
  assert.equal(progress.textContent, "0 of 3 parts checked");
});

test("the editor interleaves saved repairs and tests by date and keeps new drafts outside the log", async () => {
  item.components = parts;
  await render([{ ...first,
    inventory: [{ id: "seen", component_id: "box", state: "present" }],
    service_events: [{ id: "repair", inventory_id: "seen", data: { event_date: "2026-12-02", work: "Fixed hinge" } }],
    test_events: [
      { id: "before", data: { event_date: "2026-12-01", function: "Latch", result: "fail" } },
      { id: "after", data: { event_date: "2026-12-03", function: "Latch", result: "pass", setup: "Cold" } },
    ],
  }]);
  await click("Edit copy");
  await click("Service & tests");
  await click("Add test result");
  const rows = [...container.querySelectorAll('[aria-label="Saved history"] details')];
  assert.deepEqual(rows.map((row) => row.querySelector("time").textContent), ["2026-12-03", "2026-12-02", "2026-12-01"]);
  assert.match(rows[0].querySelector("summary").textContent, /Whole copyLatch · Pass/);
  assert.match(rows[1].querySelector("summary").textContent, /BoxFixed hinge/);
  rows[0].querySelector("summary").click();
  assert.ok(rows[0].open);
  assert.match(rows[0].textContent, /Test setup: Cold/);
  assert.equal(rows[0].querySelector("input"), null);
});

test("Apply keeps a new copy open and later edits use its saved ID without replaying inventory or history", async (t) => {
  item.components = parts;
  const saved = { ...second, notes: "Shelf", inventory: [
    { id: "observed", component_id: "box", state: "present", quantity_seen: 1 },
  ], service_events: [{ id: "repair", data: { event_date: "2026-12-30", work: "Cleaned" } }] };
  const create = t.mock.method(itemService, "addCopy", async () => ({ ...item, owned_copies: [first, saved] }));
  const update = t.mock.method(itemService, "updateCopy", async () => ({
    ...item, owned_copies: [first, { ...saved, notes: "Cabinet" }],
  }));
  await render([first]);
  await click("Add copy");
  await change("Copy notes", "Shelf");
  await click("Inventory");
  await change("Status", "present");
  await change("Quantity", "1");
  await click("Service & tests");
  await click("Add service event");
  await change("Service date", "2026-12-30");
  await change("Work performed", "Cleaned");
  await click("Apply");
  assert.equal(button("Service & tests").getAttribute("aria-selected"), "true");
  assert.equal(document.activeElement, button("Service & tests"));
  assert.equal(serviceGroups().length, 0);
  assert.match(container.querySelector('[aria-label="Saved history"] summary').textContent, /Cleaned/);
  assert.equal(button("Apply").disabled, true);
  await click("General");
  await change("Copy notes", "Cabinet");
  await click("Apply");
  assert.equal(create.mock.callCount(), 1);
  assert.deepEqual(update.mock.calls[0].arguments, [42, 21, {
    condition_type_id: 2, notes: "Cabinet", condition_notes: null,
  }]);
  await change("Copy notes", "Discard");
  await click("Cancel");
  assert.match(details().textContent, /Cabinet/);
  assert.doesNotMatch(details().textContent, /Discard/);
});

test("Apply retries the same photo upload and uses a fresh receipt for the next caption edit", async (t) => {
  const photo = { id: 5, name: "cover.png", file_path: "/media/copies/cover.png" };
  const save = t.mock.method(itemService, "saveCopyWithPhotos", async () => {
    if (!save.mock.callCount()) throw new Error("Response interrupted");
    return { ...item, owned_copies: [{ ...first, photos: [photo] }] };
  });
  await render([first]);
  await click("Edit copy");
  await click("Photos");
  const picker = container.querySelector('input[aria-label="Add photos"]');
  Object.defineProperty(picker, "files", { value: [new File(["front"], photo.name, { type: "image/png" })] });
  await act(async () => picker.dispatchEvent(new Event("change", { bubbles: true })));
  await click("Apply");
  assert.match(container.querySelector('[role="alert"]').textContent, /interrupted/);
  await click("Apply");
  assert.deepEqual(save.mock.calls[0].arguments, save.mock.calls[1].arguments);
  await change("Description", "Front");
  await click("Save copy");
  const [, data, files] = save.mock.calls[2].arguments;
  assert.notEqual(data.request_id, save.mock.calls[1].arguments[1].request_id);
  assert.deepEqual(files, []);
  assert.deepEqual(data.changes, [{ id: 5, file_path: photo.file_path, remove: false, description: "Front" }]);
});

test("legacy GBA and disc rows explain status requirements and keep readings after reclassification", async () => {
  item.item_type = { name: "game" };
  item.details = { type_name: "game", game_platform: { name: " GBA " } };
  item.components = [
    { id: "cart", kind: " Game ", label: "Cartridge" },
    { id: "disc", kind: " DISC ", label: "Bonus disc" },
    { id: "old", kind: "Box", label: "Reclassified" },
  ];
  await render([{ ...first, inventory: [{ id: "seen", component_id: "old", state: "present", case_stamps: ["001"] }] }]);
  await click("Edit copy");
  await click("Inventory");
  const [cart, disc, old] = inventoryGroups();
  assert.match(cart.textContent, /choose Present/);
  assert.match(disc.textContent, /choose Present/);
  assert.match(disc.querySelector("summary").textContent, /volume ID/);
  const group = cart.querySelector("details");
  assert.equal(group.open, false);
  assert.match(group.textContent, /GBA cartridge details/);
  assert.ok(group.querySelector("input").matches(":disabled"));
  assert.match(old.textContent, /read-only/);
  assert.ok([...old.querySelectorAll("input")].some((input) => input.value === "001" && input.matches(":disabled")));
});

test("clearing a track layout from a collapsed pressing group sends only that pressing change", async (t) => {
  item.item_type = { name: "game" };
  item.components = [{ id: "disc", kind: "disc", label: "Game disc" }];
  const line = { id: "seen", component_id: "disc", state: "present" };
  const remainingPressing = { catalog_id: "DISC-01", volume_id: "GAME_01" };
  const save = t.mock.method(itemService, "updateCopy", async () => ({
    ...item, owned_copies: [{ ...first, inventory: [{ ...line, observed_disc: remainingPressing }] }],
  }));
  await render([{
    ...first, inventory: [{ ...line, observed_disc: { ...remainingPressing, track_layout: "01 Data, 02 Audio" } }],
  }]);
  await click("Edit copy");
  await click("Inventory");
  const group = inventoryGroups()[0].querySelector("details");
  assert.match(group.querySelector("summary").textContent, /^Disc pressing \(3\)/);
  group.open = true;
  assert.equal(field("Track layout", group).value, "01 Data, 02 Audio");
  await change("Track layout", "", group);
  assert.match(group.querySelector("summary").textContent, /^Disc pressing \(2\)/);
  group.open = false;
  await click("Save copy");
  assert.equal(save.mock.callCount(), 1);
  assert.deepEqual(save.mock.calls[0].arguments[2].inventory, [{
    ...line, extra_label: null, quantity_seen: null, notes: null, observed_disc: { track_layout: null },
  }]);
  assert.match(details().textContent, /Disc label code DISC-01.*Volume ID GAME_01/);
  assert.doesNotMatch(details().textContent, /Track layout/);
});

test("Add copy selects the edition before entry and retries against its release ID", async (t) => {
  const release = { id: 91, key: "blue", edition: { edition_label: "Blue" }, owned_copies: [],
    components: [{ id: "book", label: "Blue booklet", kind: "Manual" }] };
  item.additional_editions = [release];
  const save = t.mock.method(itemService, "addCopy", async () => {
    if (!save.mock.callCount()) throw new Error("Interrupted");
    return { ...item, ...release, owned_copies: [second], additional_editions: [] };
  });
  await render([first]);
  await click("Add copy");
  await change("Edition", "91");
  await click("Inventory");
  assert.match(container.textContent, /Blue booklet/);
  await click("General");
  await change("Copy notes", "Spare");
  assert.equal(field("Edition").disabled, true);
  await click("Save copy");
  await click("Save copy");
  assert.deepEqual(save.mock.calls.map((call) => call.arguments[0]), [91, 91]);
  assert.equal(save.mock.calls[0].arguments[1].request_id, save.mock.calls[1].arguments[1].request_id);
  assert.ok(copyRow(second.id));
  await change("Edition", "42");
  assert.ok(copyRow(first.id));
  assert.equal(copyRow(second.id), null);
});
