import "./helpers/register-source-loader.mjs";
import { waitFor } from "./helpers/waitFor.mjs";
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
const { CollectionView } = await import("../src/pages/CollectionView/CollectionView.tsx");
const { parseUrl, collectionPath, pageEditorPath } = await import("../src/components/Explorer/locations.ts");

let root, container, page, calls, failSave, failList, failMedia;
const originalFetch = globalThis.fetch;
const text = (body) => ({ id: crypto.randomUUID(), kind: "text", text: body });
const link = (kind, id, title) => ({ id: crypto.randomUUID(), kind: "link", target_kind: kind, target_id: id, target_title: title });
const image = (name) => ({ path: `/media/copies/${name}.png`, caption: name });
const gallery = (entries) => ({ id: crypto.randomUUID(), kind: "gallery", entries });
const names = { item: "Original title", article: "Field guide", franchise: "Harbor Routes" };
const responsePage = (payload) => ({ id: 9, title: payload.title, blocks: payload.blocks.map((block) => block.kind === "link"
  ? { ...block, target_title: names[block.target_kind] } : block) });

beforeEach(() => {
  page = null;
  calls = [];
  failSave = failList = failMedia = false;
  container = document.createElement("div"); document.body.append(container); root = createRoot(container);
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    const method = options.method ?? "GET";
    const payload = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ path, method, payload });
    if (path === "/custom-pages/" && method === "POST" || path === "/custom-pages/9" && method === "PUT") {
      if (failSave) return Response.json({ detail: "Save failed" }, { status: 503 });
      page = responsePage(payload);
      return Response.json(page);
    }
    if (path === "/custom-pages/") return failList ? Response.json({ detail: "List failed" }, { status: 503 })
      : Response.json(page ? [{ id: page.id, title: page.title }] : []);
    if (path === "/custom-pages/9") return page ? Response.json(page) : Response.json({ detail: "Missing" }, { status: 404 });
    if (path === "/items/itemlist") return Response.json({ items: [{ id: 42, title: names.item }], total: 1, limit: 10, offset: 0 });
    if (path === "/items/42") return Response.json(existingItem);
    if (path === "/articles/") return Response.json([{ id: 7, title: names.article }]);
    if (path === "/articles/7") return Response.json({ id: 7, title: names.article, blocks: [text("Guide text")] });
    if (path === "/reference/franchises") return Response.json([{ id: 3, name: names.franchise }]);
    if (path === "/franchise-pages/3") return Response.json({ id: 3, title: names.franchise, introduction: "Franchise intro", members: [] });
    if (path === "/media/") return failMedia ? Response.json({ detail: "Media failed" }, { status: 503 }) : Response.json(
      ["front", "back"].map((name) => ({ name: `${name}.png`, relative_path: `copies/${name}.png`, path: image(name).path, size_bytes: 100, copy_photos: [] })));
    return Response.json([]);
  };
});
afterEach(async () => { await act(() => root.unmount()); container.remove(); globalThis.fetch = originalFetch; });
const app = (path) => h(MemoryRouter, { initialEntries: [path] }, h(Routes, null,
  h(Route, { path: "/page-editor", element: h(PageEditor) }), h(Route, { path: "/collection-view", element: h(CollectionView) })));
const render = (path) => act(async () => { root.render(app(path)); });
const find = (selector, label, scope = container) => [...scope.querySelectorAll(selector)].find((node) => node.textContent.trim() === label);
const button = (label, scope = container) => find("button", label, scope);
const click = (node) => act(async () => { assert.ok(node, "Expected clickable element"); node.click(); });
const type = (node, value) => act(async () => {
  assert.ok(node);
  const prototype = node instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(node, value);
  node.dispatchEvent(new Event("input", { bubbles: true }));
});
const choose = (node, value) => act(async () => { assert.ok(node); node.value = value; node.dispatchEvent(new Event("change", { bubbles: true })); });
const blocks = () => [...container.querySelectorAll('ol[aria-label="Page blocks"] > li')];
const writes = () => calls.filter(({ method }) => method === "POST" || method === "PUT");
const openEditor = () => click(button("Edit", container.querySelector('[aria-label="Explorer commands"]')));
const address = () => container.querySelector('input[id="explorer-address"]') ?? [...container.querySelectorAll("input")].find((node) => node.value.startsWith("collection://"));

test("custom wizard validates, adds repeated text and all link targets, retries and reopens at a stable address", async () => {
  await render("/page-editor?new=custom");
  await click(button("Next >"));
  await click(button("Next >"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Title is required/);
  await type(container.querySelector("#new-page-title"), "Exhibit");
  await click(button("Next >")); await click(button("Finish"));
  await click(button("Add text")); await type(blocks()[0].querySelector("textarea"), "First\n\nparagraph.");
  await click(button("Add text")); await type(blocks()[1].querySelector("textarea"), "Second <script>plain text</script>");
  for (const kind of ["item", "article", "franchise"]) {
    await click(button("Add link"));
    if (kind === "item") {
      await click(button("Save custom page"));
      assert.match(container.querySelector('[role="alert"]').textContent, /Choose a target for link block 3/);
    }
    const entry = blocks().at(-1);
    await click(button("Choose link…", entry));
    if (kind === "item") await waitFor(() => button(`${names.item} (#42)`, entry), "item link target");
    else await choose(container.querySelector("#page-link-kind"), kind);
    await click(button(`${names[kind]} (#${kind === "item" ? 42 : kind === "article" ? 7 : 3})`, entry));
  }
  failSave = true;
  await click(button("Save custom page"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Save failed/);
  assert.equal(blocks().length, 5);
  failSave = false;
  await click(button("Save custom page"));
  const [first, retry] = writes();
  assert.deepEqual(first.payload, retry.payload);
  assert.equal(new Set(retry.payload.blocks.map(({ id }) => id)).size, 5);
  assert.equal(address().value, "collection://custom/9");
  assert.equal(container.querySelector("article h1").textContent, "Exhibit");
  assert.match(container.querySelector("article").textContent, /First\n\nparagraph/);
  assert.equal(container.querySelector("article script"), null);
  for (const kind of ["item", "article", "franchise"]) {
    assert.equal(find("article a", names[kind]).getAttribute("href"), `/collection-view?${kind}Id=${kind === "item" ? 42 : kind === "article" ? 7 : 3}`);
  }
  assert.deepEqual(parseUrl("collection://custom/9"), { page: "custom", id: 9 });
  assert.equal(collectionPath({ page: "custom", id: 9 }), "/collection-view?customId=9");
  assert.equal(pageEditorPath({ page: "custom", id: 9 }), "/page-editor?customId=9");
});

test("repeated galleries edit independently, select existing images, validate and keep draft content on failure", async () => {
  page = { id: 9, title: "Galleries", blocks: [gallery([image("front")]), text("Between"), gallery([image("back")])] };
  await render("/page-editor?customId=9");
  await type(blocks()[0].querySelector("textarea"), "Front detail");
  await type(blocks()[2].querySelector("textarea"), "Back detail");
  assert.notEqual(blocks()[0].querySelector("textarea").id, blocks()[2].querySelector("textarea").id);
  failMedia = true;
  await click(button("Add images…", blocks()[0]));
  assert.match(blocks()[0].querySelector('[role="alert"]').textContent, /Media failed/);
  failMedia = false; await click(button("Retry", blocks()[0]));
  const checkboxes = blocks()[0].querySelectorAll('input[type="checkbox"]');
  await click(checkboxes[1]); await click(button("Add selected", blocks()[0]));
  await click(blocks()[0].querySelector('[aria-label="Move image 2 up"]'));
  await click(button("Add gallery"));
  await click(button("Save custom page"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Add an image to gallery block 4/);
  assert.equal(writes().length, 0);
  await click(button("Remove block", blocks()[3]));
  failSave = true; await click(button("Save custom page"));
  assert.equal(blocks()[2].querySelector("textarea").value, "Back detail");
  failSave = false; await click(button("Save custom page"));
  assert.deepEqual(page.blocks[0].entries, [{ ...image("back"), caption: "" }, { ...image("front"), caption: "Front detail" }]);
  assert.deepEqual(page.blocks[2].entries, [{ ...image("back"), caption: "Back detail" }]);
  assert.equal(container.querySelectorAll("article figure").length, 3);
  assert.deepEqual([...container.querySelectorAll("article figcaption")].map((node) => node.textContent), ["Front detail", "Back detail"]);
});

test("keyboard block moves retain identity and focus; cancel discards a reorder and removal before saving a revised sequence", async () => {
  const original = { id: 9, title: "Order", blocks: [text("First"), gallery([image("front")]), text("Last"), link("item", 999, null)] };
  page = structuredClone(original);
  await render("/page-editor?customId=9");
  const controls = blocks()[1].querySelector('[role="group"]');
  await act(async () => {
    controls.focus(); controls.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", altKey: true, bubbles: true, cancelable: true }));
  });
  await waitFor(() => document.activeElement.dataset.blockId === original.blocks[1].id, "moved block focus");
  assert.equal(document.activeElement.dataset.blockId, original.blocks[1].id);
  assert.equal(blocks()[0].querySelector('[role="group"]').dataset.blockId, original.blocks[1].id);
  await click(button("Remove block", blocks()[2]));
  await click(button("Cancel"));
  assert.equal(writes().length, 0);
  assert.deepEqual(page, original);
  assert.match(container.querySelector("article").textContent, /Linked item #999 is unavailable/);
  await openEditor();
  assert.equal(blocks().length, 4);
  await click(blocks()[1].querySelector('[aria-label="Move block 2 up"]'));
  await click(button("Remove block", blocks()[2]));
  await click(button("Save custom page"));
  assert.deepEqual(page.blocks.map(({ id }) => id), [original.blocks[1].id, original.blocks[0].id, original.blocks[3].id]);
  assert.equal(writes()[0].path, "/custom-pages/9");
  assert.equal(writes()[0].method, "PUT");
});

test("Explorer finds custom pages, recovers list failures, follows article and franchise links with Back, and opens editing", async () => {
  page = { id: 9, title: "Harbor exhibit", blocks: [link("article", 7, names.article), link("franchise", 3, names.franchise)] };
  failList = true;
  await render("/collection-view?page=pages");
  assert.match(container.textContent, /Could not load authored pages/);
  failList = false;
  await click(container.querySelector('[aria-label="Refresh"]'));
  await click(find("a", page.title));
  assert.equal(address().value, "collection://custom/9");
  for (const kind of ["article", "franchise"]) {
    await click(find("article a", names[kind]));
    assert.match(address().value, new RegExp(`collection://${kind}/`));
    await click(button("Back"));
    assert.equal(container.querySelector("article h1").textContent, page.title);
  }
  await openEditor();
  assert.equal(container.querySelector("#custom-page-title").value, page.title);
});

test("missing custom pages explain the address and let the editor return to Explorer", async () => {
  await render("/page-editor?customId=9");
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not load custom/);
  await click(button("Cancel"));
  assert.match(container.textContent, /Custom page not found/);
});
