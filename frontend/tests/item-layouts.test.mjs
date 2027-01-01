import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement as h } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { existingItem } from "./fixtures/item.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "KeyboardEvent"]) {
  globalThis[key] = key === "window" ? dom.window : dom.window[key];
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const { PageEditor } = await import("../src/pages/PageEditor/PageEditor.tsx");
const { PageEditorWorkspace } = await import("../src/pages/PageEditor/PageEditorWorkspace/PageEditorWorkspace.tsx");
const { default: BarcodePrint } = await import("../src/pages/BarcodePrint/BarcodePrint.tsx");
const { CollectionView } = await import("../src/pages/CollectionView/CollectionView.tsx");
const { defaultItemLayout, previewLayout } = await import("../src/pages/PageEditor/itemLayout.ts");
let root, container, item, sibling, writes, failSave, failItemLoad;
const originalFetch = globalThis.fetch;
beforeEach(() => {
  item = { ...structuredClone(existingItem), page_layout: null };
  sibling = { ...structuredClone(existingItem), id: 43, display_title: "Other book", page_layout: null };
  writes = []; failSave = false; failItemLoad = false;
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    if (path === "/items/42" && options.method === "PATCH" || path === "/items/" && options.method === "POST") {
      const payload = JSON.parse(options.body); writes.push(payload);
      if (failSave) return Response.json({ detail: "Layout save failed" }, { status: 503 });
      if (payload.page_layout) item.page_layout = { ...payload.page_layout, blocks: payload.page_layout.blocks.map((block) => block.kind === "link"
        ? { ...block, target_title: "Field guide" } : block) };
      if (payload.description !== undefined) item.description = payload.description;
      return Response.json(item);
    }
    if (path === "/items/42") return failItemLoad
      ? Response.json({ detail: "Offline" }, { status: 503 })
      : Response.json(item);
    if (path === "/items/43") return Response.json(sibling);
    if (path === "/items/itemlist") return Response.json({ items: [item, sibling].map(({ id, display_title }) => ({ id, title: display_title })), total: 2, limit: 20, offset: 0 });
    if (path === "/articles/") return Response.json([{ id: 7, title: "Field guide" }]);
    if (path === "/media/") return Response.json(["front", "back"].map((name) => ({ name: `${name}.png`, relative_path: `copies/${name}.png`,
      path: `/media/copies/${name}.png`, size_bytes: 100, copy_photos: [] })));
    const resource = path.split("/").at(-1);
    return Response.json({ languages: [{ id: 1, code: "en", name: "English" }, { id: 2, code: "ru", name: "Russian" }],
      franchises: [{ id: 7, name: "Existing franchise" }], formats: [{ id: 3, name: "Hardcover" }], genres: [{ id: 5, name: "Fantasy" }],
      tags: [{ id: 8, name: "One, two" }], "barcode-types": [{ id: 10, name: "EAN" }],
      "author-roles": [{ id: 12, name: "Writer" }], "company-roles": [{ id: 14, name: "Publisher" }] }[resource] ?? []);
  };
});
afterEach(async () => { await act(() => root.unmount()); container.remove(); globalThis.fetch = originalFetch; });
const app = (path) => h(MemoryRouter, { initialEntries: [path] }, h(Routes, null,
  h(Route, { path: "/page-editor", element: h(PageEditor) }),
  h(Route, { path: "/collection-view", element: h(CollectionView) }),
  h(Route, { path: "/print-barcodes", element: h(BarcodePrint) })));
const render = (path) => act(async () => { root.render(app(path)); });
const find = (selector, label, scope = container) => [...scope.querySelectorAll(selector)].find((node) => node.textContent.trim() === label);
const button = (label, scope = container) => find("button", label, scope);
const click = (node) => act(async () => { assert.ok(node, "Expected clickable element"); node.click(); });
const type = (node, value) => act(async () => {
  const prototype = node instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(node, value); node.dispatchEvent(new Event("input", { bubbles: true }));
});
const choose = (node, value) => act(async () => { node.value = value; node.dispatchEvent(new Event("change", { bubbles: true })); });
const layoutTab = () => click(container.querySelector("#editor-tab-Layout"));
const editorColumn = (column = "main") => container.querySelector(`ol[aria-label="${column} column blocks"]`);
const blocks = (column = "main") => [...editorColumn(column).children];
const view = (scope = container) => scope.querySelector("[data-page-theme]");
const order = (scope = container) => [...view(scope).querySelector(".left_column").children].map((node) => node.dataset.pageBlock);
const openEditor = () => click(button("Edit", container.querySelector('[aria-label="Explorer commands"]')));

test("older item pages keep their original sections and columns without introducing a layout", async () => {
  await render("/collection-view?itemId=42");
  assert.equal(view().dataset.pageTheme, "classic");
  assert.deepEqual(order(), ["info", "description", "copies"]);
  assert.deepEqual([...view().querySelector(".right_column").children].map((node) => node.dataset.pageBlock), ["cover", "languages", "barcodes"]);
  assert.match(view().textContent, /320/);
  assert.deepEqual([...view().querySelector('[data-page-block="languages"] tbody tr').children]
    .map((cell) => cell.textContent), ["Russian", "✓", "✓", ""]);
  assert.equal(view().querySelector('img[alt="Original title"]').getAttribute("src").endsWith("/media/covers/cover.png"), true);
  await openEditor(); await click(button("Save"));
  assert.equal(writes.length, 1); assert.equal("page_layout" in writes[0], false);
  assert.equal(item.page_layout, null);
});

test("layout reorders built-in sections by keyboard, previews a note and theme, retries, cancels and keeps copies live", async () => {
  await render("/page-editor?itemId=42"); await layoutTab();
  const copies = blocks()[2].querySelector('[role="group"]');
  await act(async () => { copies.focus(); copies.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true, cancelable: true })); });
  assert.match(blocks()[1].textContent, /Owned copies/);
  assert.equal(button("Remove block", blocks()[1]).disabled, true);
  await click(button("Add text", editorColumn().parentElement));
  await type(blocks()[3].querySelector("textarea"), "Collector's\n\nnote.");
  await click(button("Move up", blocks()[3]));
  await choose(container.querySelector("#item-page-theme"), "paper");
  const preview = container.querySelector('[aria-label="Item page preview"]');
  const expected = order(preview);
  assert.deepEqual(expected.filter((id) => ["info", "copies", "description"].includes(id)), ["info", "copies", "description"]);
  assert.equal(view(preview).dataset.pageTheme, "paper");
  assert.match(preview.textContent, /Collector's\n\nnote/);
  await click(find("a", "Existing franchise", preview));
  assert.ok(container.querySelector("#editor-panel-Layout")); // preview link never leaves the draft
  failSave = true; await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Layout save failed/);
  assert.equal(container.querySelector("#item-page-theme").value, "paper");
  failSave = false; await click(button("Save"));
  assert.deepEqual(writes[0], writes[1]); assert.deepEqual(Object.keys(writes[1]), ["page_layout"]);
  assert.deepEqual(order(), expected); assert.equal(view().dataset.pageTheme, "paper");
  const saved = structuredClone(item.page_layout);
  item.owned_copies = [{ id: 2, notes: "Freshly added copy", condition: null, photos: [] }];
  await click(container.querySelector('[aria-label="Refresh"]'));
  assert.match(view().textContent, /Freshly added copy/); assert.deepEqual(order(), expected);
  await openEditor(); await layoutTab();
  await choose(container.querySelector("#item-page-theme"), "midnight");
  await click(button("Remove block", blocks()[2]));
  await click(button("Cancel"));
  assert.equal(writes.length, 2); assert.deepEqual(item.page_layout, saved);
  assert.equal(view().dataset.pageTheme, "paper"); assert.match(view().textContent, /Collector's/);
  await openEditor(); await layoutTab();
  await click(button("Remove block", blocks()[2])); await click(button("Save"));
  assert.deepEqual(order(), ["info", "copies", "description"]);
  assert.match(view().textContent, /Original description/); assert.match(view().textContent, /320/);
  const input = [...container.querySelectorAll("input")].find((node) => node.value.startsWith("collection://"));
  await type(input, "collection://item/43");
  await act(async () => input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  assert.equal(view().dataset.pageTheme, "classic"); assert.deepEqual(order(), ["info", "description", "copies"]);
});

test("item layouts reuse galleries and link selection, preserve both columns and save independent blocks", async () => {
  item.page_layout = previewLayout(defaultItemLayout());
  await render("/page-editor?itemId=42"); await layoutTab();
  await click(button("Add gallery", editorColumn().parentElement));
  await click(button("Add images…", blocks()[3]));
  const inputs = blocks()[3].querySelectorAll('input[type="checkbox"]');
  await click(inputs[0]); await click(inputs[1]); await click(button("Add selected", blocks()[3]));
  await type(blocks()[3].querySelector('textarea[aria-label="Caption for image 1"]'), "Front detail");
  await click(button("Move to side column", blocks()[3]));
  assert.equal(blocks("sidebar").length, 4);
  await click(button("Add link", editorColumn().parentElement));
  await click(button("Choose link…", blocks()[3]));
  await choose(container.querySelector("#page-link-kind"), "article");
  await click(button("Field guide (#7)", blocks()[3]));
  await click(button("Save"));
  assert.equal(find("a", "Field guide", view()).getAttribute("href"), "/collection-view?articleId=7");
  assert.equal(view().querySelectorAll(".right_column figure").length, 2);
  assert.match(view().querySelector(".right_column").textContent, /Front detail/);
  const gallery = item.page_layout.blocks.find((block) => block.kind === "gallery");
  assert.equal(gallery.column, "sidebar"); assert.deepEqual(gallery.entries.map(({ path }) => path), ["/media/copies/front.png", "/media/copies/back.png"]);
});

test("new items can save a chosen layout and authored text with their first catalog write", async () => {
  let saved;
  await act(async () => root.render(h(MemoryRouter, null, h(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "book", title: "New book" }, onClose() {}, onSaved(value) { saved = value; },
  }))));
  await layoutTab(); await choose(container.querySelector("#item-page-theme"), "midnight");
  await click(button("Add text", editorColumn().parentElement)); await type(blocks()[3].querySelector("textarea"), "New note");
  await click(button("Create"));
  assert.equal(writes[0].page_layout.theme, "midnight");
  assert.equal(writes[0].page_layout.blocks.filter((block) => block.kind === "section").length, 6);
  assert.equal(saved.page_layout.blocks.find((block) => block.kind === "text").text, "New note");
});

test("moving a block between columns retains keyboard focus and allows another keyboard move", async () => {
  await render("/page-editor?itemId=42"); await layoutTab();
  const original = blocks()[1].querySelector('[role="group"]');
  const id = original.dataset.blockId;
  await act(async () => button("Move to side column", blocks()[1]).focus());
  await click(button("Move to side column", blocks()[1]));
  await act(async () => { await new Promise((resolve) => window.requestAnimationFrame(resolve)); });
  assert.equal(document.activeElement.dataset.blockId, id);
  assert.ok(editorColumn("sidebar").contains(document.activeElement));
  await act(async () => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowUp", altKey: true, bubbles: true, cancelable: true,
  })));
  assert.equal(blocks("sidebar").at(-2).querySelector('[role="group"]').dataset.blockId, id);
  await click(button("Move to main column", blocks("sidebar").at(-2)));
  await act(async () => { await new Promise((resolve) => window.requestAnimationFrame(resolve)); });
  assert.equal(document.activeElement.dataset.blockId, id);
  assert.ok(blocks().at(-1).contains(document.activeElement));
  await click(button("Save"));
  assert.deepEqual(order(), ["info", "copies", "description"]);
  assert.equal(item.page_layout.blocks.find((block) => block.id === id).column, "main");
});

test("Explorer and the layout preview show barcode symbols in the saved section", async () => {
  const retail = [
    ["978-0-441-01359-3", "ISBN-13"],
    ["045496590420", "UPC-A"],
    ["4006381333931", "EAN-13"],
    ["96385074", "EAN-8"],
    ["4006381333932", "EAN-13"],
    ["400638133393", "EAN-13"],
    ["979-0-2600-0043-8", "ISBN-13"],
    ["0441013597", "ISBN-10"],
    ["045496590420", null],
  ];
  item.barcodes = retail.map(([code, name], index) => ({
    id: index + 1,
    code,
    barcode_type: name ? { id: index + 1, name } : null,
  }));
  await render("/collection-view?itemId=42");
  const section = () => view().querySelector('[data-page-block="barcodes"]');
  assert.equal(section().previousElementSibling.dataset.pageBlock, "languages");
  const entries = [...section().querySelectorAll("li")];
  assert.deepEqual(entries.map(entry => entry.querySelector("span").textContent), retail.map(([code]) => code));
  const symbols = [...section().querySelectorAll("svg")];
  assert.deepEqual(symbols.map(symbol => symbol.getAttribute("viewBox").split(" ")[2]), ["117", "117", "117", "89"]);
  assert.ok(symbols.every(symbol => symbol.querySelectorAll("g rect").length >= 20));
  assert.equal(new Set(symbols.map(symbol => symbol.innerHTML)).size, 4);
  assert.match(entries[4].textContent, /Check the digits/);
  assert.match(entries[5].textContent, /Check the digits/);
  assert.match(entries[6].textContent, /Check the digits/);
  assert.match(entries[7].textContent, /ISBN-10.*Text only/);
  assert.match(entries[8].textContent, /Choose a barcode type/);
  assert.equal(writes.length, 0);

  item.languages = [];
  await click(container.querySelector('[aria-label="Refresh"]'));
  assert.equal(view().querySelector('[data-page-block="languages"]'), null);
  assert.equal(section().querySelectorAll("svg").length, 4);
  const explorerBarcodes = section().querySelector("ul").innerHTML;
  await openEditor();
  await layoutTab();
  await choose(container.querySelector("#item-page-theme"), "midnight");
  const barcodes = blocks("sidebar").find(block => /Barcodes/.test(block.textContent));
  await click(button("Move to main column", barcodes));
  const preview = container.querySelector('[aria-label="Item page preview"]');
  assert.equal(view(preview).dataset.pageTheme, "midnight");
  assert.deepEqual(order(preview), ["info", "description", "copies", "barcodes"]);
  const previewSection = view(preview).querySelector('[data-page-block="barcodes"]');
  assert.equal(previewSection.querySelector("ul").innerHTML, explorerBarcodes);
  await click(button("Save"));
  assert.deepEqual(order(), ["info", "description", "copies", "barcodes"]);
  assert.deepEqual(Object.keys(writes[0]), ["page_layout"]);
  assert.equal(section().querySelectorAll("svg").length, 4);
});

test("Explorer prints the chosen barcode rows and resets the selection when reopened", async (context) => {
  item.barcodes = [
    { id: 1, code: "045496590420", barcode_type: { id: 2, name: "UPC-A" } },
    { id: 3, code: "0441013597", barcode_type: { id: 4, name: "ISBN-10" } },
  ];
  const jobs = [];
  context.mock.method(window, "print", () => {
    jobs.push([...container.querySelectorAll('li[data-selected="true"]')].map(row => row.querySelector("span.value").textContent));
  });

  await render("/collection-view?itemId=42");
  await click(find("a", "Print barcodes…"));
  const sheet = container.querySelector("[data-barcode-print]");
  assert.match(sheet.textContent, /2 of 2 selected/);
  assert.match(sheet.textContent, /Text only/);
  assert.equal(sheet.querySelector('[data-selected] svg').getAttribute("width"), "38.61mm");

  const [upc, isbn] = sheet.querySelectorAll('input[type="checkbox"]');
  assert.equal(upc.getAttribute("aria-label"), "Include 045496590420 (UPC-A)");
  await click(button("Clear selection"));
  assert.equal(button("Print selected…").disabled, true);
  assert.equal(upc.checked || isbn.checked, false);
  await click(button("Select all"));
  assert.equal(upc.checked && isbn.checked, true);
  await click(isbn);
  await click(button("Print selected…"));
  await click(upc);
  assert.equal(button("Print selected…").disabled, true);
  await click(isbn);
  await click(button("Print selected…"));
  assert.deepEqual(jobs, [["045496590420"], ["0441013597"]]);

  await click(find("a", "Return to item"));
  await click(find("a", "Print barcodes…"));
  assert.match(container.querySelector("[data-barcode-print]").textContent, /2 of 2 selected/);
  assert.equal(writes.length, 0);
});

test("print sheet recovers from a failed item load and explains an empty barcode list", async () => {
  item.barcodes = [];
  failItemLoad = true;
  await render("/print-barcodes?itemId=42");
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not load the saved barcodes/);
  failItemLoad = false;
  await click(button("Retry"));
  assert.match(container.textContent, /No saved barcodes/);
  assert.equal(button("Print selected…"), undefined);
  assert.equal(writes.length, 0);
});
