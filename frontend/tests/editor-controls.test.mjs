import "./helpers/register-source-loader.mjs";
import { waitFor } from "./helpers/waitFor.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement, useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { existingItem } from "./fixtures/item.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "FileReader", "File", "Blob", "FormData"]) {
  globalThis[key] = key === "window" ? dom.window : dom.window[key];
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const { ReferencePicker } = await import("../src/pages/PageEditor/PageEditorWorkspace/ReferencePicker.tsx");
const { ReferenceContext, useReferenceData } = await import("../src/pages/PageEditor/PageEditorWorkspace/referenceData.ts");
const { PageEditorWorkspace } = await import("../src/pages/PageEditor/PageEditorWorkspace/PageEditorWorkspace.tsx");
const { ImageUpload } = await import("../src/pages/PageEditor/PageEditorWorkspace/ImageUpload.tsx");
const { PageEditor } = await import("../src/pages/PageEditor/PageEditor.tsx");
const { CollectionView } = await import("../src/pages/CollectionView/CollectionView.tsx");

let root;
let container;
let calls;
let savedPayload;
let failCreate;
let storedItem;
let failLoad;
let failUpdate;
let failGeneration;
const originalFetch = globalThis.fetch;
beforeEach(() => {
  calls = [];
  savedPayload = null;
  failCreate = false;
  failLoad = false;
  failUpdate = false;
  failGeneration = false;
  storedItem = structuredClone(existingItem);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    calls.push({ path: parsed.pathname, method: options.method ?? "GET", body: options.body });
    if (parsed.pathname === "/items/itemlist") return Response.json({
      items: [{ id: 42, title: storedItem.display_title, release_date: storedItem.release_date }], total: 1, offset: 0, limit: 20,
    });
    if (parsed.pathname === "/items/42") {
      if (options.method === "PATCH") {
        if (failUpdate) return Response.json({ detail: "Update failed" }, { status: 500 });
        savedPayload = JSON.parse(options.body);
        if (savedPayload.titles) storedItem.display_title = savedPayload.titles[0].title_text;
        if ("description" in savedPayload) storedItem.description = savedPayload.description;
        if (savedPayload.details) Object.assign(storedItem.details, savedPayload.details);
      } else if (failLoad) return Response.json({ detail: "Item not found" }, { status: 404 });
      return Response.json(storedItem);
    }
    if (parsed.pathname === "/items/42/cover") {
      storedItem.cover_image_path = "/media/covers/uploaded.png";
      return Response.json(storedItem);
    }
    if (parsed.pathname === "/items/42/icon/from-cover") {
      if (failGeneration) return Response.json({ detail: "Generation failed" }, { status: 400 });
      storedItem.icon_image_path = "/media/covers/generated.ico";
      return Response.json(storedItem);
    }
    if (parsed.pathname === "/items/") {
      savedPayload = JSON.parse(options.body);
      return Response.json({ id: 42, ...savedPayload });
    }
    if (options.method === "POST") {
      if (failCreate) return Response.json({ detail: "Could not create entry" }, { status: 400 });
      return Response.json({ id: 9, name: JSON.parse(options.body).name });
    }
    const resource = parsed.pathname.split("/").at(-1);
    const lists = {
      languages: [{ id: 1, code: "en", name: "English" }, { id: 2, code: "ru", name: "Russian" }],
      franchises: [{ id: 7, name: "Existing franchise" }],
      "game-platforms": [{ id: 1, name: "Game Boy Advance" }, { id: 2, name: "Nintendo DS" }, { id: 3, name: "GBA" }],
      formats: parsed.searchParams.get("item_type") === "book" ? [{ id: 3, name: "Hardcover" }] :
        parsed.searchParams.get("item_type") === "film" ? [
          { id: 7, name: "DVD" }, { id: 8, name: "VHS" }, { id: 6, name: "Digital" },
        ] : [
        { id: 4, name: "Cartridge" }, { id: 5, name: "Optical Disc" }, { id: 6, name: "Digital" },
      ],
      genres: [{ id: 5, name: "Fantasy" }],
      tags: [{ id: 8, name: "One, two" }],
      "barcode-types": [{ id: 10, name: "EAN" }],
      "author-roles": [{ id: 12, name: "Writer" }],
      "company-roles": [{ id: 14, name: "Publisher" }],
    };
    return Response.json(lists[resource] ?? []);
  };
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
});

function Harness({ resource, multiple = false }) {
  const data = useReferenceData("book");
  const [value, setValue] = useState(multiple ? [] : "");
  return createElement(ReferenceContext.Provider, { value: data },
    createElement(ReferencePicker, { resource, label: resource, multiple, value, onChange: setValue }),
    createElement("output", null, JSON.stringify(value)));
}
const render = (component) => act(async () => { root.render(component); });
const button = (label, scope = container) => [...scope.querySelectorAll("button")].find((node) => node.textContent.trim() === label);
const click = (node) => act(async () => { assert.ok(node); node.click(); });
const choose = (node, value) => act(async () => {
  assert.ok(node);
  node.value = value;
  node.dispatchEvent(new Event("change", { bubbles: true }));
});
const type = (node, value) => act(async () => {
  const prototype = node instanceof dom.window.HTMLTextAreaElement ? dom.window.HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, "value").set.call(node, value);
  node.dispatchEvent(new Event("input", { bubbles: true }));
});
const section = (title) => [...container.querySelectorAll("details")].find((node) =>
  node.querySelector(":scope > summary")?.firstChild.textContent === title)
  ?? [...container.querySelectorAll("fieldset")].find((node) => node.querySelector(":scope > legend")?.textContent === title);
const tab = (title) => container.querySelector(`[role="tab"][id="editor-tab-${title}"]`);

test("article galleries select existing copy images, retry, reorder, cancel and open the saved original", async () => {
  const article = { id: 7, title: "Photo notes", blocks: [
    { id: 11, kind: "text", text: "Original text" },
    { id: 12, kind: "item-link", item_id: 42, item_title: "Original title" },
  ] };
  let failMedia = true;
  const baseFetch = globalThis.fetch;
  const images = ["front", "back"].map((name) => ({ name: `${name}.png`, relative_path: `copies/${name}.png`,
    path: `/media/copies/${name}.png`, size_bytes: 100, copy_photos: [{ copy_id: 3, name: `${name}.png`, description: `${name} wear` }] }));
  globalThis.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname;
    if (path === "/media/") return failMedia
      ? Response.json({ detail: "Images failed" }, { status: 500 }) : Response.json(images);
    if (path === "/articles/7") {
      if (options.method === "PATCH") {
        savedPayload = JSON.parse(options.body);
        if (failUpdate) return Response.json({ detail: "Save failed" }, { status: 500 });
        article.blocks = [...article.blocks.filter((block) => block.kind !== "gallery"),
          ...(savedPayload.gallery.length ? [{ id: 13, kind: "gallery", entries: savedPayload.gallery }] : [])];
      }
      return Response.json(article);
    }
    return baseFetch(url, options);
  };
  await render(routed("/page-editor?articleId=7"));
  await click(button("Add images…"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Images failed/);
  assert.equal(button("Save article").disabled, true);
  failMedia = false;
  await click(button("Retry"));
  await type(container.querySelector("#article-image-search"), "front wear");
  const choices = () => container.querySelector('[aria-label="Collection images"]');
  assert.equal(choices().querySelectorAll("li").length, 1);
  assert.match(choices().textContent, /Copy #3/);
  await click(choices().querySelector('input[type="checkbox"]'));
  await type(container.querySelector("#article-image-search"), "back");
  await click(choices().querySelector('input[type="checkbox"]'));
  await click(button("Add selected"));
  const captions = () => [...section("Gallery").querySelectorAll('textarea[aria-label^="Caption for image"]')];
  await type(captions()[0], "Front <wear>");
  await type(captions()[1], "Back caption");
  await click(container.querySelector('[aria-label="Move image 2 up"]'));
  assert.deepEqual(captions().map((input) => input.value), ["Back caption", "Front <wear>"]);
  failUpdate = true;
  await click(button("Save article"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Save failed/);
  assert.equal(captions().length, 2);
  failUpdate = false;
  await click(button("Save article"));
  assert.deepEqual(savedPayload, { gallery: [
    { path: images[1].path, caption: "Back caption" }, { path: images[0].path, caption: "Front <wear>" },
  ] });
  assert.deepEqual([...container.querySelectorAll("figcaption")].map((node) => node.textContent), ["Back caption", "Front <wear>"]);
  await click(container.querySelector('[aria-label="Open gallery image 1: Back caption"]'));
  assert.match(document.querySelector('[aria-label="Full size image"] img').src, /copies\/back.png$/);
  await click(document.querySelector('[aria-label="Close image"]'));
  await click(editButton());
  await click(container.querySelector('[aria-label="Remove image 1"]'));
  await click(button("Cancel"));
  assert.equal(container.querySelectorAll("figcaption").length, 2);
  await click(editButton());
  await click(container.querySelector('[aria-label="Remove image 1"]'));
  await click(button("Save article"));
  assert.deepEqual(savedPayload.gallery, [{ path: images[0].path, caption: "Front <wear>" }]);
  assert.equal(container.querySelector("figcaption").textContent, "Front <wear>");
  assert.equal(container.querySelector("article p").textContent, "Original text");
});

test("property tabs support arrow keys and keep a reference draft when switching away", async () => {
  await render(createElement(PageEditorWorkspace, { initialData: { pageType: "item", itemType: "book", title: "Example" }, onClose() {} }));
  const panel = () => container.querySelector('[role="tabpanel"]:not([hidden])');
  const press = (key) => act(async () => document.activeElement.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", { key, bubbles: true })));
  tab("General").focus();
  await press("ArrowRight");
  assert.equal(document.activeElement, tab("Catalog"));
  assert.equal(panel().id, tab("Catalog").getAttribute("aria-controls"));
  await press("ArrowRight");
  assert.equal(document.activeElement, tab("Edition"));
  assert.equal(panel().id, tab("Edition").getAttribute("aria-controls"));
  await press("ArrowLeft");
  const tags = panel().querySelector('[aria-label="Tags"]').closest("td");
  await click(button("+ Add new", tags));
  await type(tags.querySelector('[aria-label="New tags"]'), "Work in progress");
  tab("Catalog").focus();
  await press("End");
  assert.equal(document.activeElement, tab("Images"));
  assert.equal(panel().querySelectorAll('input[type="file"]').length, 2);
  await press("Home");
  assert.equal(document.activeElement, tab("General"));
  await click(tab("Catalog"));
  assert.equal(panel().querySelector('[aria-label="New tags"]').value, "Work in progress");
  assert.equal(container.querySelectorAll('[role="tab"][tabindex="0"]').length, 1);
});

test("franchises can be selected, created by name, and removed without manual IDs", async () => {
  await render(createElement(Harness, { resource: "franchises", multiple: true }));
  await choose(container.querySelector("select"), "7");
  assert.equal(container.querySelector("output").textContent, '["7"]');
  await click(button("+ Add new"));
  await type(container.querySelector('[aria-label="New franchises"]'), "New franchise");
  await click(button("Add and select"));
  assert.equal(container.querySelector("output").textContent, '["7","9"]');
  assert.match(container.querySelector("ul").textContent, /New franchise/);
  assert.deepEqual(JSON.parse(calls.find((call) => call.method === "POST").body), { name: "New franchise" });
  await click(container.querySelector('[aria-label="Remove Existing franchise"]'));
  assert.equal(container.querySelector("output").textContent, '["9"]');
});

test("failed reference creation keeps the name and allows a retry", async () => {
  await render(createElement(Harness, { resource: "franchises" }));
  await click(button("+ Add new"));
  await type(container.querySelector('[aria-label="New franchises"]'), "Retry franchise");
  failCreate = true;
  await click(button("Add and select"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not create entry/);
  assert.equal(container.querySelector('[aria-label="New franchises"]').value, "Retry franchise");
  failCreate = false;
  await click(button("Add and select"));
  assert.equal(container.querySelector("output").textContent, '"9"');
});

test("languages offer only predefined choices and typing a search never adds a language", async () => {
  await render(createElement(Harness, { resource: "languages" }));
  assert.equal(button("+ Add new"), undefined);
  await type(container.querySelector('input[type="search"]'), "russ");
  assert.deepEqual([...container.querySelectorAll("option")].map((node) => node.value), ["", "ru"]);
  await choose(container.querySelector("select"), "ru");
  await type(container.querySelector('input[type="search"]'), "Made up language");
  assert.equal(container.querySelector("output").textContent, '"ru"');
  assert.equal(calls.some((call) => call.method === "POST"), false);
});

test("editor clears scoped selections on type change and submits chosen languages", async () => {
  await render(createElement(PageEditorWorkspace, { initialData: { pageType: "item", itemType: "book", title: "Example" }, onClose() {} }));
  assert.equal(container.querySelectorAll('input[type="file"]').length, 2);
  assert.equal(container.querySelectorAll('input[aria-label*="ID"], input[aria-label*="path"], input[aria-label*="code"]').length, 0);
  await click(tab("Catalog"));
  await choose(container.querySelector('[aria-label="Format"]'), "3");
  await choose(container.querySelector('[aria-label="Genres"]'), "5");
  await click(tab("General"));
  await choose(container.querySelector('[aria-label="Title language"]'), "ru");
  await click(tab("Languages"));
  await click(button("+ Add", section("Alternative titles")));
  await type(section("Alternative titles").querySelector('[aria-label="Title"]'), "Alternative");
  await choose(section("Alternative titles").querySelector('[aria-label="Language"]'), "en");
  await click(button("+ Add", section("Supported languages")));
  await choose(section("Supported languages").querySelector('[aria-label="Language"]'), "ru");
  await click(tab("General"));
  await choose(container.querySelector('[aria-label="Item type"]'), "game");
  assert.equal(container.querySelector('[aria-label="Format"]').value, "");
  assert.equal(container.querySelector('[aria-label="Genres"]').closest("td").querySelector("ul"), null);
  assert.ok(container.querySelector('[aria-label="Primary platform"]'));
  await click(button("Create"));
  assert.equal(savedPayload.details.type_name, "game");
  assert.equal(savedPayload.format_id, undefined);
  assert.deepEqual(savedPayload.genre_ids, []);
  assert.equal(savedPayload.titles[0].language_code, "ru");
  assert.equal(savedPayload.titles[1].language_code, "en");
  assert.equal(savedPayload.languages[0].language_code, "ru");
  assert.equal("cover_image_path" in savedPayload, false);
  assert.equal("icon_image_path" in savedPayload, false);
});

test("image Browse opens the picker, shows the selected file and permits clearing invalid selections", async (t) => {
  function Upload() {
    const [file, setFile] = useState(null);
    const [error, setError] = useState("");
    return createElement(ImageUpload, { label: "Icon", file, savedPath: null, error,
      onSelect: (next, message) => { setFile(next); setError(message); } });
  }
  await render(createElement(Upload));
  const input = container.querySelector('input[type="file"]');
  const openPicker = t.mock.method(input, "click", () => {});
  await click(container.querySelector('button[aria-label="Browse for icon"]'));
  assert.equal(openPicker.mock.callCount(), 1);
  assert.equal(input.hidden, true);

  Object.defineProperty(input, "files", { configurable: true, value: [new File(["image"], "icon.png", { type: "image/png" })] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  assert.equal(container.querySelector('[role="status"]').textContent, "icon.png");
  await click(button("Clear selection"));
  assert.equal(container.querySelector('[role="status"]').textContent, "No file selected");

  Object.defineProperty(input, "files", { configurable: true, value: [new File(["text"], "file.txt", { type: "text/plain" })] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  assert.match(container.querySelector('[role="alert"]').textContent, /JPEG, PNG or WebP/);
  await click(button("Clear selection"));
  assert.equal(container.querySelector('[role="alert"]'), null);
});

const routed = (path) => createElement(MemoryRouter, { initialEntries: [path] },
  createElement(Routes, null,
    createElement(Route, { path: "/collection-view", element: createElement(CollectionView) }),
    createElement(Route, { path: "/page-editor", element: createElement(PageEditor) })));
const pageTypeLabel = (label) => [...container.querySelectorAll('[role="radiogroup"] label')]
  .find((node) => node.textContent.trim() === label);

const editButton = () => [...container.querySelectorAll('[role="toolbar"] button')].find((node) => node.textContent.trim() === "Edit");

test("item metadata from multiple tabs survives a failed save and retries as one partial update", async () => {
  await render(routed("/page-editor?itemId=42"));
  await type(container.querySelector('[aria-label="Title"]'), "Revised title");
  await click(tab("Edition"));
  await type(container.querySelector('[aria-label="Page count"]'), "400");
  await type(section("Barcodes").querySelector('[aria-label="Code"]'), "0012345678905");
  await click(tab("Languages"));
  await choose(container.querySelector('[aria-label="Display language"]'), "en");

  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(container.querySelector('[aria-label="Display language"]').value, "en");
  await click(tab("Edition"));
  assert.equal(section("Barcodes").querySelector('[aria-label="Code"]').value, "0012345678905");
  await click(tab("General"));
  assert.equal(container.querySelector('[aria-label="Title"]').value, "Revised title");
  assert.equal(container.querySelector('[aria-label="Page count"]').value, "400");

  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter(({ path, method }) => path === "/items/42" && method === "PATCH");
  assert.equal(updates.length, 2);
  assert.deepEqual(JSON.parse(updates[0].body), JSON.parse(updates[1].body));
  assert.equal(savedPayload.titles[0].title_text, "Revised title");
  assert.deepEqual(savedPayload.details, { type_name: "book", page_count: 400 });
  assert.deepEqual(savedPayload.barcodes, [{ code: "0012345678905", barcode_type_id: 10 }]);
  assert.equal(savedPayload.selected_language_code, "en");
  for (const untouched of ["author_credits", "company_credits", "languages", "page_layout", "cover_image_path", "icon_image_path"]) {
    assert.equal(untouched in savedPayload, false, untouched);
  }
});

test("franchise wizard selects an existing franchise and retains an introduction through retry and cancel", async () => {
  const fetchOther = globalThis.fetch;
  const submissions = [];
  const franchise = { id: 7, title: "Existing franchise", introduction: null, members: [] };
  globalThis.fetch = async (url, options = {}) => {
    const { pathname } = new URL(url);
    if (pathname === "/reference/franchises") return Response.json([
      { id: 7, name: franchise.title }, { id: 8, name: "Another franchise" },
    ]);
    if (pathname !== "/franchise-pages/7") return fetchOther(url, options);
    if (options.method === "PUT") {
      const payload = JSON.parse(options.body);
      submissions.push(payload);
      if (submissions.length === 1) throw new Error("Connection lost");
      franchise.introduction = payload.introduction;
    }
    return Response.json(franchise);
  };
  await render(routed("/page-editor"));
  await click(button("New page…"));
  await click(pageTypeLabel("Franchise page"));
  await click(button("Next >"));
  await click(button("Next >"));
  assert.equal(container.querySelector('[role="alert"]').textContent, "Choose a franchise.");
  const search = container.querySelector("#franchise-search");
  const picker = container.querySelector("#franchise-choice");
  const visibleNames = () => [...picker.options].filter((option) => !option.hidden).map((option) => option.text);
  assert.ok(picker.size > 1);
  assert.deepEqual(visibleNames(), ["Another franchise", "Existing franchise"]);
  await type(search, "missing");
  assert.deepEqual(visibleNames(), []);
  assert.equal(container.querySelector('[role="status"]').textContent, "No matching franchises.");
  await type(search, "EXISTING");
  assert.deepEqual(visibleNames(), ["Existing franchise"]);
  await choose(picker, "7");
  await click(button("Next >"));
  await click(button("Finish"));
  const introduction = () => container.querySelector("#franchise-introduction");
  const body = "First paragraph.\n\nSecond paragraph.";
  await type(introduction(), body);
  await click(button("Save franchise page"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Connection lost/);
  assert.equal(introduction().value, body);
  await click(button("Save franchise page"));
  assert.deepEqual(submissions, [{ introduction: body }, { introduction: body }]);
  assert.equal(container.querySelector("article p").textContent, body);
  assert.match(container.querySelector("article").textContent, /No items are assigned/);
  await click(editButton());
  assert.equal(introduction().value, body);
  await type(introduction(), "Discard this draft.");
  await click(button("Cancel"));
  assert.equal(container.querySelector("article p").textContent, body);
  assert.equal(submissions.length, 2);
});

test("Article wizard validates the title, retains a failed draft and opens the saved plain text in Explorer", async () => {
  const fetchOther = globalThis.fetch;
  const submissions = [];
  let article;
  globalThis.fetch = async (url, options) => {
    if (new URL(url).pathname === "/articles/") {
      const payload = JSON.parse(options.body);
      submissions.push(payload);
      if (submissions.length === 1) throw new Error("Connection lost");
      article = { id: 7, title: payload.title, blocks: [{ id: 11, ...payload.blocks[0] }] };
      return Response.json(article);
    }
    if (new URL(url).pathname === "/articles/7") return Response.json(article);
    return fetchOther(url, options);
  };
  await render(routed("/page-editor"));
  await click(button("New page…"));
  await click(pageTypeLabel("Article"));
  await click(button("Next >"));
  assert.equal(container.querySelector("#new-item-type"), null);
  await type(container.querySelector("#new-page-title"), "   ");
  await click(button("Next >"));
  assert.equal(container.querySelector('[role="alert"]').textContent, "Title is required.");
  await type(container.querySelector("#new-page-title"), "  Field notes  ");
  await click(button("Next >"));
  await click(button("Finish"));
  assert.equal(container.querySelector("#article-title").value, "Field notes");
  const body = "First paragraph.\n\nSecond <em>paragraph</em>.";
  await type(container.querySelector("textarea"), body);
  await click(button("Save article"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Connection lost/);
  assert.equal(container.querySelector("textarea").value, body);
  await click(button("Save article"));
  assert.deepEqual(submissions[1], submissions[0]);
  assert.deepEqual(submissions[1].blocks, [{ kind: "text", text: body }]);
  assert.equal(container.querySelector("article h1").textContent, "Field notes");
  assert.equal(container.querySelector("article p").textContent, body);
  assert.equal(container.querySelector("article em"), null);
  assert.ok([...container.querySelectorAll("input")].some((node) => node.value === "collection://article/7"));
});

test("article edits can be cancelled or retarget a link while preserving independently edited text", async () => {
  const article = { id: 7, title: "Catalog notes", blocks: [
    { kind: "text", id: 11, text: "Saved text" },
    { kind: "item-link", id: 12, item_id: 17, item_title: "Former target" },
    { kind: "gallery", id: 13, entries: [
      { path: "/media/copies/back.png", caption: "Back of box" },
      { path: "/media/copies/front.png", caption: "Front of box" },
    ] },
  ] };
  const edits = [];
  const searches = [];
  const fetchOther = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const location = new URL(url);
    if (location.pathname === "/articles/7") {
      if (options?.method === "PATCH") {
        const changes = JSON.parse(options.body);
        edits.push(changes);
        article.title = changes.title;
        Object.assign(article.blocks[1], { item_id: changes.item_id, item_title: storedItem.display_title });
      }
      return Response.json(article);
    }
    if (location.pathname === "/items/itemlist") searches.push(location.searchParams.get("q"));
    return fetchOther(url, options);
  };
  await render(routed("/collection-view?articleId=7"));
  await click(editButton());
  await type(container.querySelector("textarea"), "Discard this");
  await click(button("Remove link"));
  await click(button("Cancel"));
  assert.equal(edits.length, 0);
  assert.equal(container.querySelector("article p").textContent, "Saved text");
  assert.equal(container.querySelector("article a").textContent, "Former target");
  assert.deepEqual([...container.querySelectorAll("article figcaption")].map((caption) => caption.textContent),
    ["Back of box", "Front of box"]);
  assert.match(container.querySelector("article figure a").href, /\/media\/copies\/back\.png$/);

  await click(editButton());
  article.blocks[0].text = "Updated elsewhere";
  await type(container.querySelector("#article-title"), "Revised title");
  await click(button("Change linked item…"));
  await type(container.querySelector("#article-item-search"), "Original");
  await waitFor(() => button("Original title (#42)"), "matching title");
  assert.ok(searches.includes("Original"));
  await click(button("Original title (#42)"));
  await click(button("Save article"));
  assert.deepEqual(edits, [{ title: "Revised title", item_id: 42 }]);
  assert.equal(container.querySelector("article p").textContent, "Updated elsewhere");
  assert.equal(container.querySelector("article a").getAttribute("href"), "/collection-view?itemId=42");
  await click(container.querySelector("article a"));
  assert.equal(container.querySelector("h1").textContent, "Original title");
  await click(button("Back"));
  assert.equal(container.querySelector("article h1").textContent, "Revised title");
  assert.equal(container.querySelectorAll("article figure").length, 2);
});

const galleryMedia = [
  {
    name: "stored-front.png", relative_path: "copies/stored-front.png", path: "/media/copies/stored-front.png",
    size_bytes: 1024, copy_photos: [
      { copy_id: 14, name: "Front.png", description: "Corner wear" },
      { copy_id: 15, name: "Jacket.png", description: null },
    ],
  },
  {
    name: "Back.png", relative_path: "photos/Back.png", path: "/media/photos/Back.png",
    size_bytes: 1024, copy_photos: [],
  },
];
const imageOption = (name) => [...container.querySelectorAll('[aria-label="Collection images"] input')].find((node) =>
  node.getAttribute("aria-label").startsWith(name),
);
const captionInputs = () => [...container.querySelectorAll('[aria-label="Gallery images"] textarea')];
const galleryCaptions = () => [...container.querySelectorAll("article figcaption")].map((node) => node.textContent);

test("an existing article can save, reopen, cancel and remove a gallery of collection images", async () => {
  const originalBlocks = [
    { kind: "text", id: 11, text: "Saved text" },
    { kind: "item-link", id: 12, item_id: 42, item_title: "Original title" },
  ];
  const article = { id: 7, title: "Catalog notes", blocks: originalBlocks };
  const edits = [];
  let mediaLoads = 0;
  const fetchOther = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const { pathname } = new URL(url);
    if (pathname === "/media/") {
      if (++mediaLoads === 1) return Response.json({ detail: "Media unavailable" }, { status: 503 });
      return Response.json(galleryMedia);
    }
    if (pathname === "/articles/7") {
      if (options?.method === "PATCH") {
        const changes = JSON.parse(options.body);
        edits.push(changes);
        if (edits.length === 1) return Response.json({ detail: "Save failed" }, { status: 503 });
        article.blocks = [...originalBlocks, ...(changes.gallery.length
          ? [{ kind: "gallery", id: 13, entries: changes.gallery }] : [])];
      }
      return Response.json(article);
    }
    return fetchOther(url, options);
  };
  const openImages = () => click(button("Add images…"));
  const command = (label) => container.querySelector(`button[aria-label="${label}"]`);
  const search = (value) => type(container.querySelector("#article-image-search"), value);

  await render(routed("/collection-view?articleId=7"));
  await click(editButton());
  assert.equal(mediaLoads, 0);
  await openImages();
  assert.equal(button("Save article").disabled, true);
  assert.match(container.querySelector('[role="alert"]').textContent, /Media unavailable/);
  await click(button("Retry"));
  await click(imageOption("Front.png"));
  await click(button("Cancel selection"));
  assert.equal(captionInputs().length, 0);
  assert.equal(document.activeElement, button("Add images…"));

  await openImages();
  await search("absent");
  assert.match(container.textContent, /No matching images/);
  await search("copy #14");
  assert.equal(imageOption("Back.png"), undefined);
  assert.ok(imageOption("Front.png"));
  await search("jacket.png");
  await click(imageOption("Front.png"));
  await search("back.png");
  await click(imageOption("Back.png"));
  await click(button("Add selected"));
  await type(captionInputs()[0], "Front\nCorner wear");
  await type(captionInputs()[1], "Back of box");
  await click(command("Move image 2 up"));
  assert.deepEqual(captionInputs().map((node) => node.value), ["Back of box", "Front\nCorner wear"]);
  await click(button("Save article"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Save failed/);
  await click(button("Save article"));
  const ordered = [
    { path: galleryMedia[1].path, caption: "Back of box" },
    { path: galleryMedia[0].path, caption: "Front\nCorner wear" },
  ];
  assert.deepEqual(edits, [{ gallery: ordered }, { gallery: ordered }]);
  assert.equal(container.querySelector("article p").textContent, "Saved text");
  assert.equal(container.querySelector("article a").textContent, "Original title");
  assert.deepEqual(galleryCaptions(), ordered.map((entry) => entry.caption));

  await click(editButton());
  assert.deepEqual(captionInputs().map((node) => node.value), ordered.map((entry) => entry.caption));
  await click(command("Remove image 1"));
  await type(captionInputs()[0], "Discard this caption");
  await click(button("Cancel"));
  assert.equal(edits.length, 2);
  assert.deepEqual(galleryCaptions(), ordered.map((entry) => entry.caption));

  await click(editButton());
  await click(command("Remove image 1"));
  await click(button("Save article"));
  assert.deepEqual(edits.at(-1), { gallery: ordered.slice(1) });
  assert.deepEqual(galleryCaptions(), ["Front\nCorner wear"]);
  await click(editButton());
  await click(command("Remove image 1"));
  await click(button("Save article"));
  assert.deepEqual(edits.at(-1), { gallery: [] });
  assert.equal(container.querySelector("article figure"), null);
});

test("a new article includes its selected images on the first save", async () => {
  const fetchOther = globalThis.fetch;
  let article;
  let created;
  globalThis.fetch = async (url, options) => {
    const { pathname } = new URL(url);
    if (pathname === "/media/") return Response.json(galleryMedia);
    if (pathname === "/articles/") {
      created = JSON.parse(options.body);
      article = { id: 7, title: created.title, blocks: created.blocks.map((block, index) => ({ ...block, id: index + 11 })) };
      return Response.json(article, { status: 201 });
    }
    if (pathname === "/articles/7") return Response.json(article);
    return fetchOther(url, options);
  };
  await render(routed("/page-editor?new=article"));
  await click(button("Next >"));
  await type(container.querySelector("#new-page-title"), "Photo notes");
  await click(button("Next >"));
  await click(button("Finish"));
  await click(button("Add images…"));
  await click(imageOption("Front.png"));
  await click(button("Add selected"));
  await type(captionInputs()[0], "Front of copy");
  await click(button("Save article"));
  assert.deepEqual(created.blocks, [
    { kind: "text", text: "" },
    { kind: "gallery", entries: [{ path: galleryMedia[0].path, caption: "Front of copy" }] },
  ]);
  assert.equal(container.querySelector("article h1").textContent, "Photo notes");
  assert.deepEqual(galleryCaptions(), ["Front of copy"]);
});

test("explorer enables Edit for an item, loads the full form, and displays saved changes", async () => {
  await render(routed("/collection-view"));
  assert.equal(editButton().disabled, true);
  await act(async () => container.querySelector('button[aria-current="false"]').dispatchEvent(
    new dom.window.MouseEvent("dblclick", { bubbles: true, detail: 2 }),
  ));
  assert.equal(editButton().disabled, false);
  await click(editButton());
  assert.equal(container.querySelector('input[aria-label="Title"]').value, "Original title");
  assert.equal(container.querySelector('input[aria-label="Short title"]').value, "Original");
  assert.equal(container.querySelector('[aria-label="Item type"]').disabled, true);
  assert.equal(container.querySelector('[aria-label="Format"]').value, "3");
  assert.equal(container.querySelector('[aria-label="Display language"]').value, "ru");
  assert.equal(container.querySelector('[aria-label="Page count"]').value, "320");
  assert.equal(container.querySelector('[aria-label="Description"]').value, "Original description");
  assert.equal(section("Alternative titles").querySelector('[aria-label="Title"]').value, "Другой заголовок");
  assert.equal(section("Supported languages").querySelector('[aria-label="Interface"]').checked, true);
  assert.equal(section("Barcodes").querySelector('[aria-label="Code"]').value, "123456");
  assert.match(section("Authors").textContent, /Existing author/);
  assert.match(section("Companies").textContent, /Existing company/);
  assert.match(section("Cover").querySelector("img").src, /cover.png$/);
  assert.match(section("Icon").querySelector("img").src, /icon.png$/);

  storedItem.description = "Changed in another editor";
  await type(container.querySelector('input[aria-label="Title"]'), "Updated title");
  await type(container.querySelector('input[aria-label="Short title"]'), "Updated");
  await type(container.querySelector('[aria-label="Page count"]'), "");
  await choose(container.querySelector('[aria-label="Format"]'), "");
  await click(button("Save"));
  assert.equal(savedPayload.titles[0].title_text, "Updated title");
  assert.equal(savedPayload.titles[0].short_text, "Updated");
  assert.equal(savedPayload.format_id, null);
  assert.equal(savedPayload.details.page_count, null);
  assert.equal("author_credits" in savedPayload, false);
  assert.match(container.textContent, /Changed in another editor/);
  assert.equal(calls.some((call) => call.method === "POST"), false);
  assert.equal(container.querySelector("h1").textContent, "Updated title");
  assert.equal(editButton().disabled, false);
});

test("editor load and save failures retain a working retry and the entered values", async () => {
  failLoad = true;
  await render(routed("/page-editor?itemId=42"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Item not found/);
  assert.equal(button("Save"), undefined);
  failLoad = false;
  await click(button("Retry"));
  await type(container.querySelector('input[aria-label="Title"]'), "Retry title");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(container.querySelector('input[aria-label="Title"]').value, "Retry title");
  assert.equal(button("Save").disabled, false);
  failUpdate = false;
  await click(button("Save"));
  assert.equal(container.querySelector("h1").textContent, "Retry title");
});

test("cancelling an edit returns to the same item without writing", async () => {
  await render(routed("/page-editor?itemId=42"));
  await type(container.querySelector('input[aria-label="Title"]'), "Unsaved title");
  await click(button("Cancel"));
  assert.equal(container.querySelector("h1").textContent, "Original title");
  assert.equal(calls.some((call) => call.method !== "GET"), false);
});

test("checkbox edits set explicit booleans while untouched unknown flags stay null", async () => {
  storedItem.is_owned = null;
  storedItem.languages = [{ ...storedItem.languages[0], ui: null, text: null, voice: null }];
  await render(routed("/page-editor?itemId=42"));
  const owned = container.querySelector('[aria-label="Owned"]');
  const ui = section("Supported languages").querySelector('[aria-label="Interface"]');
  assert.equal(owned.checked, false);
  assert.equal(ui.checked, false);
  await click(owned);
  await click(owned);
  await click(ui);
  await click(button("Save"));
  assert.equal(savedPayload.is_owned, false);
  assert.deepEqual(savedPayload.languages, [{ language_code: "ru", ui: true, text: null, voice: null }]);
});

const generationCheckbox = () => section("Icon").querySelector('input[type="checkbox"]');
const selectCover = async () => {
  const input = section("Cover").querySelector('input[type="file"]');
  Object.defineProperty(input, "files", { configurable: true, value: [new File(["cover"], "cover.png", { type: "image/png" })] });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
};

test("new pages enable automatic generation when a cover is selected and save all image steps in order", async () => {
  let saved;
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "book", title: "Example" }, onClose() {}, onSaved: (item) => { saved = item; },
  }));
  assert.equal(generationCheckbox().checked, false);
  assert.equal(generationCheckbox().disabled, true);
  await selectCover();
  assert.equal(generationCheckbox().checked, true);
  assert.equal(generationCheckbox().disabled, false);
  assert.equal(section("Icon").querySelector('input[type="file"]').matches(":disabled"), true);
  await click(button("Create"));
  assert.deepEqual(calls.filter((call) => call.method === "POST").map((call) => call.path), ["/items/", "/items/42/cover", "/items/42/icon/from-cover"]);
  assert.equal(saved.icon_image_path, "/media/covers/generated.ico");
});

test("editing defaults generation off and opting in replaces the icon from the saved cover", async () => {
  let saved;
  await render(createElement(PageEditorWorkspace, { existingItem: storedItem, onClose() {}, onSaved: (item) => { saved = item; } }));
  assert.equal(generationCheckbox().checked, false);
  assert.equal(generationCheckbox().disabled, false);
  await click(generationCheckbox());
  await click(button("Save"));
  assert.equal(saved.icon_image_path, "/media/covers/generated.ico");
  assert.deepEqual(calls.filter((call) => call.method !== "GET").map((call) => [call.method, call.path]), [["PATCH", "/items/42"], ["POST", "/items/42/icon/from-cover"]]);
});

test("editing without a cover keeps generation off after selecting a cover until explicitly enabled", async () => {
  await render(createElement(PageEditorWorkspace, { existingItem: { ...storedItem, cover_image_path: null }, onClose() {} }));
  assert.equal(generationCheckbox().disabled, true);
  await selectCover();
  assert.equal(generationCheckbox().disabled, false);
  assert.equal(generationCheckbox().checked, false);
  await click(button("Save"));
  assert.equal(calls.some((call) => call.path.endsWith("/from-cover")), false);
});

test("generation failures keep the checkbox selected and retry without updating the page again", async () => {
  await render(createElement(PageEditorWorkspace, { existingItem: storedItem, onClose() {} }));
  await click(generationCheckbox());
  failGeneration = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Generation failed/);
  assert.equal(generationCheckbox().checked, true);
  assert.match(section("Icon").querySelector("img").src, /icon.png$/);
  failGeneration = false;
  await click(button("Retry image save"));
  assert.equal(calls.filter((call) => call.method === "PATCH").length, 1);
  assert.equal(calls.filter((call) => call.path.endsWith("/from-cover")).length, 2);
  assert.match(section("Icon").querySelector("img").src, /generated.ico$/);
});

test("stalled item creation unlocks the draft and warns before any retry", async (context) => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "book", title: "Unconfirmed draft" }, onClose() {},
  }));
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let attempts = 0;
  globalThis.fetch = (_, { signal }) => new Promise((resolve, reject) => {
    attempts++;
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
  await click(button("Create"));
  assert.equal(button("Creating...").disabled, true);
  await act(async () => context.mock.timers.tick(60_000));
  assert.match(container.querySelector('[role="alert"]').textContent, /timed out.*Check the collection before retrying/);
  assert.equal(container.querySelector('[aria-label="Title"]').value, "Unconfirmed draft");
  assert.equal(button("Create").disabled, false);
  assert.equal(attempts, 1);
});

test("a superseded search cannot overwrite a newer link target", async () => {
  const { ArticleItemPicker } = await import("../src/pages/PageEditor/ArticleItemPicker.tsx");
  const previous = Promise.withResolvers();
  let previousSignal;
  globalThis.fetch = async (url, { signal }) => {
    if (new URL(url).searchParams.get("q") === "latest") {
      return Response.json({ items: [{ id: 2, title: "Latest" }], total: 1 });
    }
    previousSignal = signal;
    return previous.promise;
  };
  await render(createElement(ArticleItemPicker, { onChoose() {}, onCancel() {} }));
  await waitFor(() => previousSignal, "first request");
  await type(container.querySelector("#article-item-search"), "latest");
  assert.equal(previousSignal.aborted, true);
  await waitFor(() => button("Latest (#2)"), "newer result");
  await act(async () => {
    previous.resolve(Response.json({ items: [{ id: 1, title: "Older" }], total: 1 }));
  });
  assert.ok(button("Latest (#2)"));
  assert.equal(button("Older (#1)"), undefined);
});

test("Page Editor opens an existing item and saves at its original address without creating a new item", async () => {
  await render(routed("/page-editor"));
  assert.equal(button("Next >"), undefined);
  await waitFor(() => button("Original title (#42)"), "saved item");
  await click(button("Original title (#42)"));
  assert.equal(container.querySelector('[aria-label="Title"]').value, "Original title");
  await type(container.querySelector('[aria-label="Title"]'), "New edition");
  await click(button("Save"));
  assert.deepEqual(calls.filter(({ method }) => method !== "GET").map(({ path, method }) => [path, method]),
    [["/items/42", "PATCH"]]);
  assert.equal(savedPayload.titles[0].title_text, "New edition");
  assert.ok([...container.querySelectorAll("input")].some((input) => input.value === "collection://item/42"));
});

test("Page Editor retries the list, filters duplicate titles and cancels back to the selected type", async () => {
  let attempts = 0;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const { pathname } = new URL(url);
    requests.push([pathname, options.method ?? "GET"]);
    if (pathname === "/articles/") {
      if (++attempts === 1) throw new Error("Connection lost");
      return Response.json([{ id: 3, title: "Notes" }, { id: 4, title: "Notes" }, { id: 5, title: "Index" }]);
    }
    if (pathname === "/articles/4") return Response.json({
      id: 4, title: "Notes", blocks: [{ id: 11, kind: "text", text: "Second set" }],
    });
    if (pathname === "/franchise-pages/") return Response.json([{ id: 4, title: "Series" }]);
    if (pathname === "/franchise-pages/4") return Response.json({
      id: 4, title: "Series", introduction: "First volume", members: [],
    });
    if (pathname === "/custom-pages/") return Response.json([{ id: 4, title: "Exhibit" }]);
    if (pathname === "/custom-pages/4") return Response.json({ id: 4, title: "Exhibit", blocks: [] });
    throw new Error(`Unexpected request ${pathname}`);
  };
  await render(routed("/page-editor"));
  await click(pageTypeLabel("Article"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Connection lost/);
  await click(button("Retry"));
  const search = container.querySelector("#page-link-search");
  await type(search, "missing");
  assert.equal(container.querySelector('[role="status"]').textContent, "No matching pages.");
  await type(search, " NOTE ");
  assert.equal(button("Index (#5)"), undefined);
  assert.ok(button("Notes (#3)"));
  await click(button("Notes (#4)"));
  assert.equal(container.querySelector("#article-text").value, "Second set");
  await type(container.querySelector("#article-text"), "Not saved");
  await click(button("Cancel"));
  assert.ok(button("Notes (#4)"));
  await click(pageTypeLabel("Franchise page"));
  await click(button("Series (#4)"));
  assert.equal(container.querySelector("#franchise-introduction").value, "First volume");
  await click(button("Cancel"));
  await click(pageTypeLabel("Custom page"));
  await click(button("Exhibit (#4)"));
  assert.equal(container.querySelector("#custom-page-title").value, "Exhibit");
  assert.ok(requests.every(([, method]) => method === "GET"));
});

test("cancelling the wizard brings back the picker and leaves a fresh wizard for the next attempt", async () => {
  await render(routed("/page-editor"));
  await click(pageTypeLabel("Article"));
  assert.match(container.textContent, /No pages of this type yet/);
  await click(button("New page…"));
  await click(button("Next >"));
  assert.equal(container.querySelector("#new-item-type"), null);
  await type(container.querySelector("#new-page-title"), "Discarded draft");
  await click(button("Cancel"));
  await click(button("No"));
  assert.equal(container.querySelector("#new-page-title").value, "Discarded draft");
  await click(button("Cancel"));
  await click(button("Yes"));
  assert.ok(container.querySelector('label[for="page-link-search"]'));
  await click(button("New page…"));
  await click(button("Next >"));
  assert.equal(container.querySelector("#new-page-title").value, "");
});

test("Edition blocks removal for linked copies and keeps the edited draft when restoring a part", async () => {
  const parts = [
    { id: "box", kind: "packaging", label: "Box", quantity: 1 },
    { id: "cart", kind: "game", label: "Cartridge", quantity: 1 },
  ];
  const item = { ...storedItem, components: parts, owned_copies: [{ id: 7, inventory: [{ component_id: "cart" }] }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  await type(field("Part name"), "Printed box");
  await type(field("Printed code"), "BOX-001");
  await click(button("Remove part"));
  assert.equal(button("Remove part").disabled, true);
  assert.match(container.textContent, /Used by copy #7/);
  await click(button("Restore Printed box"));
  assert.equal(field("Part name").value, "Printed box");
  assert.equal(field("Printed code").value, "BOX-001");
  await click(button("Move down", section("Expected contents")));
  assert.equal(field("Expected parts").value, "box");
  await click(button("Save"));
  assert.deepEqual(savedPayload, { components: [
    { id: "cart", kind: "game", label: "Cartridge" },
    { id: "box", kind: "packaging", label: "Printed box", printed_code: "BOX-001" },
  ] });
});

test("Page Editor cancels and retries per-disc accessory edits through the normal item route", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.format = { id: 4, name: "Optical Disc" };
  const disc = { id: "install", label: "Install disc", kind: "Disc" };
  storedItem.components = [{ ...disc, expected_disc: {
    catalog_id: "INST-001", extra_download: false, required_accessories: "USB adapter",
  } }];

  await render(routed("/page-editor?itemId=42"));
  assert.ok(container.querySelector('a[href="/help?topic=edit-item&window=1"]'));
  await click(tab("Edition"));
  const accessories = () => container.querySelector('input[aria-label="Required accessories"]');
  assert.equal(accessories().value, "USB adapter");
  await type(accessories(), "Discard this");
  await click(button("Cancel"));
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  assert.match(container.textContent, /Required accessories USB adapter/);
  await click(editButton());
  await click(tab("Edition"));
  assert.equal(accessories().value, "USB adapter");
  await type(accessories(), "USB adapter and memory card");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(accessories().value, "USB adapter and memory card");
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  const expectedUpdate = { components: [
    { ...disc, expected_disc: { required_accessories: "USB adapter and memory card" } },
  ] };
  assert.deepEqual(updates, [expectedUpdate, expectedUpdate]);
});

test("Page Editor exposes digital release fields and keeps them through a failed save", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.format = { id: 4, name: "Digital" };
  storedItem.digital_release = {
    provider: "Harbor Store", product_id: "00017-a", package_id: "org.harbor.Game_02",
    version: "v1.02 RC-1", build: "00042/Linux",
    os: "Windows 11 / Ubuntu 24.04", architecture: "x86-64 / ARM64",
  };

  await render(routed("/page-editor?itemId=42"));
  assert.ok(container.querySelector('a[href="/help?topic=edit-item&window=1"]'));
  await click(tab("Layout"));
  assert.match(container.textContent, /Storefront:Harbor Store.*Product ID:00017-a.*Package ID:org\.harbor\.Game_02/s);
  assert.match(container.textContent, /Version:v1\.02 RC-1.*Build:00042\/Linux/s);
  assert.match(container.textContent, /Operating system:Windows 11 \/ Ubuntu 24\.04.*Architecture:x86-64 \/ ARM64/s);
  await click(tab("Edition"));
  const field = (name) => section("Digital release").querySelector(`input[aria-label="${name}"]`);
  assert.equal(field("Storefront").value, "Harbor Store");
  assert.equal(field("Product ID").value, "00017-a");
  assert.equal(field("Version").value, "v1.02 RC-1");
  assert.equal(field("Operating system").value, "Windows 11 / Ubuntu 24.04");
  await type(field("Architecture"), "Discard this too");
  await type(field("Build"), "Discard this");
  await click(button("Cancel"));
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  assert.match(container.textContent, /Build:00042\/Linux/);
  assert.match(container.textContent, /Architecture:x86-64 \/ ARM64/);
  await click(editButton());
  await click(tab("Edition"));
  assert.equal(field("Build").value, "00042/Linux");
  await type(field("Build"), "00043/Windows");
  await type(field("Architecture"), "ARM64");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(field("Build").value, "00043/Windows");
  assert.equal(field("Architecture").value, "ARM64");
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  const expected = { digital_release: { build: "00043/Windows", architecture: "ARM64" } };
  assert.deepEqual(updates, [expected, expected]);
});

test("advertised download size appears in both item views and retries an independent clear", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.digital_release = { provider: "Harbor Store", download_size: "Up to 3.5 GB" };

  await render(routed("/page-editor?itemId=42"));
  await click(tab("Layout"));
  assert.match(container.textContent, /Download size:Up to 3\.5 GB/);
  await click(tab("Edition"));
  const sizeInput = () => section("Digital release").querySelector('input[aria-label="Download size"]');
  assert.equal(sizeInput().value, "Up to 3.5 GB");
  await type(sizeInput(), "850 MiB");
  await click(button("Cancel"));
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  assert.match(container.textContent, /Download size:Up to 3\.5 GB/);
  await click(editButton());
  await click(tab("Edition"));
  assert.equal(sizeInput().value, "Up to 3.5 GB");

  await type(sizeInput(), "");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(sizeInput().value, "");
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  const expected = { digital_release: { download_size: null } };
  assert.deepEqual(updates, [expected, expected]);
});

test("digital distribution details appear in both item views and retry only the edited fields", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.digital_release = {
    access_model: "Subscription or purchase", delivery: "Launcher download", container: "ZIP", file_bytes: 0,
    runtime: "Harbor Launcher 2", requirements: "8 GB RAM", network: "First launch", offline: "Single-player",
  };
  const savedRows = [
    "Access model:Subscription or purchase", "Delivery method:Launcher download",
    "Package format:ZIP", "Published package size:0 bytes", "Required runtime:Harbor Launcher 2",
    "System requirements:8 GB RAM", "Network requirements:First launch", "Offline support:Single-player",
  ];
  const checkSavedRows = () => {
    for (const row of savedRows) assert.ok(container.textContent.includes(row), row);
  };

  await render(routed("/page-editor?itemId=42"));
  await click(tab("Layout"));
  checkSavedRows();
  await click(tab("Edition"));
  const bytes = () => section("Digital release").querySelector('input[inputmode="numeric"]');
  const offline = () => section("Digital release").querySelector('input[aria-label="Offline support"]');
  assert.equal(bytes().value, "0");
  await type(offline(), "Discard this");
  await click(button("Cancel"));
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  checkSavedRows();
  await click(editButton());
  await click(tab("Edition"));

  await type(bytes(), "3.5 GB");
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /whole number of bytes/);
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  await type(bytes(), "3480260321");
  await type(offline(), "");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(bytes().value, "3480260321");
  assert.equal(offline().value, "");
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  const expected = { digital_release: { file_bytes: 3480260321, offline: null } };
  assert.deepEqual(updates, [expected, expected]);
});

test("digital release type shows its saved label and saves a change separately from other edition fields", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.format = null;
  storedItem.digital_release = { provider: "Harbor Store", product_id: "ADD-001", release_type: "dlc" };

  await render(routed("/page-editor?itemId=42"));
  await click(tab("Layout"));
  assert.match(container.textContent, /Release type:DLC/);
  await click(tab("Edition"));
  const typeSelect = () => section("Digital release").querySelector('select[aria-label="Release type"]');
  assert.deepEqual([...typeSelect().options].map((option) => [option.value, option.text]), [
    ["", "Unknown"], ["base_game", "Base game"], ["dlc", "DLC"], ["bundle", "Bundle"],
  ]);
  assert.equal(typeSelect().value, "dlc");
  await choose(typeSelect(), "bundle");
  await click(button("Cancel"));
  assert.equal(calls.some((call) => call.method !== "GET"), false);
  assert.match(container.textContent, /Release type:DLC/);
  await click(editButton());
  await click(tab("Edition"));
  assert.equal(typeSelect().value, "dlc");
  await choose(typeSelect(), "");
  failUpdate = true;
  await click(button("Save"));
  assert.match(container.querySelector('[role="alert"]').textContent, /Update failed/);
  assert.equal(typeSelect().value, "");
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  const clearType = { digital_release: { release_type: null } };
  assert.deepEqual(updates, [clearType, clearType]);
});

test("React95 hints explain edition parts on hover and keyboard focus without changing the draft", async () => {
  const item = { ...storedItem, components: [
    { id: "disc", label: "Disc 1", kind: "disc", role: "installation", quantity: 1 },
  ] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const hint = (label) => [...section("Expected contents").querySelectorAll("[aria-description]")]
    .find((element) => element.textContent.startsWith(label));
  const purpose = hint("Purpose");
  await act(async () => purpose.dispatchEvent(new MouseEvent("mouseover", { bubbles: true })));
  await waitFor(() => purpose.textContent.includes("installation and gameplay"), "React95 part purpose hint");
  await act(async () => purpose.dispatchEvent(new MouseEvent("mouseout", { bubbles: true })));
  assert.equal(purpose.textContent, "Purpose");
  const partType = hint("Part type");
  await act(async () => partType.focus());
  assert.match(partType.querySelector('[role="tooltip"]').textContent, /cartridge, disc, booklet/);
  await act(async () => partType.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  assert.equal(partType.querySelector('[role="tooltip"]'), null);
  await click(button("Save"));
  assert.deepEqual(savedPayload, {});
});

test("digital defaults, editable suggestions and collapsed counts preserve a minimal patch", async () => {
  const item = {
    ...storedItem, item_type: { id: 2, name: "game" }, details: { type_name: "game" },
    format: { id: 9, name: "Digital" }, digital_release: { file_bytes: 0, build: "007" },
  };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const digital = section("Digital release");
  const download = section("Download & distribution");
  const compatibility = section("Compatibility & requirements");
  const field = (name) => digital.querySelector(`input[aria-label="${name}"]`);
  assert.equal(digital.open, true);
  assert.equal(download.open, false);
  assert.equal(download.querySelector("summary").textContent, "Download & distribution (1)");
  assert.equal(digital.querySelector("summary").textContent, "Digital release (2)");
  assert.equal([...digital.querySelectorAll("input, select")].filter((field) => !field.closest("details:not([open])")).length, 5);
  assert.ok([...field("Storefront").list.options].some((option) => option.value === "GOG"));
  assert.ok([...field("Access model").list.options].some((option) => option.value === "Subscription"));
  await type(field("Storefront"), "Local store");
  await type(field("Access model"), "Library loan");
  await click(compatibility.querySelector("summary"));
  assert.equal(compatibility.open, true);
  await type(field("Architecture"), "ARM64");
  await click(compatibility.querySelector("summary"));
  assert.equal(compatibility.open, false);
  assert.equal(compatibility.querySelector("summary").textContent, "Compatibility & requirements (1)");
  await click(digital.querySelector("summary"));
  assert.equal(digital.open, false);
  assert.equal(digital.querySelector("summary").textContent, "Digital release (5)");
  await click(button("Save"));
  assert.deepEqual(savedPayload, { digital_release: {
    provider: "Local store", access_model: "Library loan", architecture: "ARM64",
  } });
});

test("digital hints distinguish similar fields and explain exact bytes in the editor and saved views", async () => {
  storedItem.item_type = { id: 2, name: "game" };
  storedItem.details = { type_name: "game" };
  storedItem.format = { id: 9, name: "Digital" };
  storedItem.digital_release = { file_bytes: 0, version: "1.2", build: "0042" };
  await render(routed("/page-editor?itemId=42"));
  await click(tab("Edition"));
  const digital = section("Digital release");
  const labels = [...digital.querySelectorAll("label")];
  assert.equal(labels.length, 17);
  for (const label of labels) assert.ok(label.closest("[aria-description]"), label.textContent);
  const hint = (name) => labels.find((label) => label.textContent === name).closest("[aria-description]");
  assert.match(hint("Product ID").getAttribute("aria-description"), /private activation key/);
  assert.match(hint("Package ID").getAttribute("aria-description"), /several packages/);
  await click(section("Download & distribution").querySelector("summary"));
  const bytes = hint("Published package size (bytes)");
  await act(async () => bytes.focus());
  const explanation = bytes.querySelector('[role="tooltip"]').textContent;
  assert.match(explanation, /exact byte count.*Download size/);
  const checkReadOnly = () => {
    const label = [...container.querySelectorAll("td [aria-description]")]
      .find((element) => element.textContent === "Published package size");
    assert.equal(label.getAttribute("aria-description"), explanation);
  };
  await click(tab("Layout"));
  checkReadOnly();
  await click(button("Cancel"));
  checkReadOnly();
  assert.equal(calls.some((call) => call.method !== "GET"), false);
});

test("part choices reveal disc details explicitly and retain custom wording across type changes", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    components: [{ id: "play", label: "Play disc", kind: "Soundtrack card" }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const contents = section("Expected contents");
  const picker = contents.querySelector('select[aria-label="Part type"]');
  const custom = () => contents.querySelector('input[aria-required="true"]');
  const disc = () => contents.querySelector("details");
  assert.equal(picker.value, "custom");
  assert.equal(custom().value, "Soundtrack card");
  assert.equal(picker.hasAttribute("aria-describedby"), false);
  await type(custom(), " disc ");
  assert.equal(disc(), null);
  await click(button("Save"));
  assert.match(container.textContent, /Choose Disc in Part type/);
  assert.equal(contents.open, true);
  assert.equal(document.activeElement, custom());
  await type(custom(), "Bonus card");
  await choose(picker, "Disc");
  assert.equal(disc().open, false);
  assert.match(disc().textContent, /0 of 6/);
  await click(disc().querySelector("summary"));
  await choose(disc().querySelector("select"), "false");
  await choose(picker, "custom");
  assert.equal(custom().value, "Bonus card");
  assert.match(disc().textContent, /1 of 6/);
  await choose(picker, "Disc");
  await click(button("Save"));
  assert.deepEqual(savedPayload.components, [
    { id: "play", label: "Play disc", kind: "Disc", expected_disc: { extra_download: false } },
  ]);
});

test("cartridge family survives a type change and saves only from an applicable part", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    components: [{ id: "card", label: "Bonus card", kind: "Manual" }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const contents = section("Expected contents");
  const picker = contents.querySelector('select[aria-label="Part type"]');
  assert.equal(contents.querySelector("details"), null);
  await choose(picker, "Cartridge");
  const group = contents.querySelector("details");
  const family = group.querySelector("input");
  assert.match(group.querySelector("summary").textContent, /^Cartridge details \(0\)/);
  assert.ok([...family.list.options].some((option) => option.value === "Nintendo DS Game Card"));
  await click(group.querySelector("summary"));
  await type(family, "Custom card");
  await choose(picker, "Manual");
  assert.equal(family.readOnly, true);
  assert.equal(family.value, "Custom card");
  await click(button("Save"));
  assert.match(container.textContent, /Choose Cartridge to save the edited cartridge details or clear them/);
  assert.equal(document.activeElement, picker);
  await choose(picker, "Cartridge");
  assert.equal(family.readOnly, false);
  assert.equal(family.value, "Custom card");
  await click(group.querySelector("summary"));
  assert.equal(group.open, false);
  assert.match(group.querySelector("summary").textContent, /^Cartridge details \(1\)/);
  await click(button("Save"));
  assert.deepEqual(savedPayload, { components: [{
    id: "card", label: "Bonus card", kind: "Cartridge", expected_cartridge: { family: "Custom card" },
  }] });
});

test("a retained territory code can be cleared independently of cartridge family and printed code", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    components: [{ id: "cart", label: "Bonus cartridge", kind: "Accessory", printed_codes: ["LABEL-001"],
      expected_cartridge: { family: "Custom card", territory: "007 / USA" } }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const group = section("Expected contents").querySelector("details");
  const [family, territory] = group.querySelectorAll("input");
  assert.match(group.querySelector("summary").textContent, /^Cartridge details \(2\)/);
  assert.equal(territory.value, "007 / USA");
  assert.equal(territory.readOnly, true);
  await click(group.querySelector("summary"));
  await click(button("Clear territory code"));
  assert.equal(group.contains(territory), false);
  assert.equal(family.value, "Custom card");
  assert.match(group.querySelector("summary").textContent, /^Cartridge details \(1\)/);
  await click(group.querySelector("summary"));
  await click(button("Save"));
  assert.deepEqual(savedPayload, { components: [{
    id: "cart", label: "Bonus cartridge", kind: "Accessory", expected_cartridge: { territory: null },
  }] });
});

test("cartridge specifications save from a collapsed group and an absent clock counts as an edit", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    components: [{ id: "cart", label: "Game cartridge", kind: "Cartridge",
      expected_cartridge: { family: "Custom card", territory: "USA" } }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const contents = section("Expected contents");
  const picker = contents.querySelector('[aria-label="Part type"]');
  const group = contents.querySelector("details");
  const getControl = (label) => [...group.querySelectorAll("label")].find((entry) => entry.textContent === label).control;
  await click(group.querySelector("summary"));
  const clock = getControl("Real-time clock");
  assert.equal(clock.value, "");
  await choose(clock, "false");
  await choose(picker, "Manual");
  assert.equal(getControl("Real-time clock").value, "Absent");
  await click(button("Save"));
  assert.match(container.textContent, /Choose Cartridge to save the edited cartridge details/);
  assert.equal(document.activeElement, picker);
  await choose(picker, "Cartridge");
  for (const [label, value] of [["Printed revision", "Rev. 02"], ["Expected board", "BOARD-001"],
    ["Save technology", "EEPROM"], ["Sensors", "None"], ["Link features", "Link cable"]]) {
    await type(getControl(label), value);
  }
  await type(contents.querySelector('[aria-label="Printed code"]'), "LABEL-01");
  await click(group.querySelector("summary"));
  assert.equal(group.open, false);
  assert.match(group.querySelector("summary").textContent, /^Cartridge details \(8\)/);
  await click(button("Save"));
  assert.deepEqual(savedPayload, { components: [{
    id: "cart", label: "Game cartridge", kind: "Cartridge", printed_code: "LABEL-01",
    expected_cartridge: {
      printed_revision: "Rev. 02", pcb_revision: "BOARD-001", memory_type: "EEPROM",
      sensors: "None", link_mode: "Link cable", rtc: false,
    },
  }] });
});

test("platform advice follows the selected primary platform and clears when the platform or type changes", async () => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "game", title: "Example" }, onClose() {},
  }));
  const platform = container.querySelector('[aria-label="Primary platform"]');
  const general = container.querySelector("#editor-panel-General");
  const edition = container.querySelector("#editor-panel-Edition");
  const advice = /To record Game Boy Advance/;
  assert.doesNotMatch(edition.textContent, advice);
  await click(tab("Edition"));
  await click(button("Add part"));
  const picker = container.querySelector('[aria-label="Part type"]');
  const guide = () => document.getElementById(picker.getAttribute("aria-describedby"))?.textContent;
  assert.match(guide(), /Choose Disc/);
  await choose(picker, "Cartridge");
  assert.match(guide(), /product code expected on the cartridge label/);
  assert.doesNotMatch(guide(), /Disc|case stamp/);
  await click(tab("General"));
  for (const value of ["1", "3"]) {
    await choose(platform, value);
    assert.match(edition.textContent, advice);
    assert.match(guide(), /case stamp, software revision and save memory type in Copy Editor/);
    assert.doesNotMatch(guide(), /Disc/);
    await choose(platform, value === "1" ? "2" : "");
    assert.doesNotMatch(edition.textContent, advice);
    assert.doesNotMatch(guide(), /case stamp/);
  }
  await choose(platform, "1");
  await click(tab("Edition"));
  await choose(picker, "Disc");
  assert.match(guide(), /track layout.*Copy Editor → Inventory → Disc pressing/);
  assert.doesNotMatch(guide(), /case stamp/);
  for (const choice of ["Manual", "Box", "Accessory", "custom"]) {
    await choose(picker, choice);
    assert.equal(picker.hasAttribute("aria-describedby"), false);
  }
  await click(tab("General"));
  await choose(container.querySelector('[aria-label="Item type"]'), "hardware");
  assert.doesNotMatch(edition.textContent, advice);
  assert.match(general.textContent, /serial number and firmware/);
});

test("Edition prepares a required game part, drops untouched suggestions and retains edited mixed media", async () => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "game", title: "Example" }, onClose() {},
  }));
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  await click(tab("Edition"));
  const format = field("Format");
  await choose(format, "5");
  assert.match(container.textContent, /region and intended build/);
  await choose(format, "4");
  assert.match(container.textContent, /Cartridge details for the family/);
  assert.doesNotMatch(container.textContent, /region and intended build/);
  await click(tab("Edition"));
  assert.equal(section("Expected contents").open, true);
  const list = field("Expected parts");
  assert.equal(list.options.length, 1);
  const id = list.value;
  assert.equal(field("Part type").value, "Cartridge");
  assert.equal(field("Part type").disabled, true);
  assert.equal(field("Optional part").disabled, true);
  assert.equal(button("Remove part").disabled, true);
  await type(field("Part name"), "Main card");
  await click(tab("Edition"));
  await choose(format, "6");
  assert.equal(section("Digital release").open, true);
  assert.equal(field("Part type").disabled, false);
  await choose(format, "");
  assert.equal(list.value, id);
  await choose(format, "4");
  assert.equal(list.options.length, 1);
  await click(button("Create"));
  assert.equal(savedPayload.format_id, 4);
  assert.deepEqual(savedPayload.components, [{ id, kind: "Cartridge", label: "Main card", quantity: 1, optional: false }]);
});

test("a legacy game cartridge is reused and a failed format change retries with the same inventory link", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" }, format: null,
    components: [{ id: "original", kind: "game", label: "Card", optional: true }],
    owned_copies: [{ id: 7, inventory: [{ component_id: "original" }] }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const format = container.querySelector('[aria-label="Format"]');
  await choose(format, "4");
  await choose(format, "");
  assert.equal(container.querySelector('[aria-label="Optional part"]').checked, true);
  await choose(format, "4");
  failUpdate = true;
  await click(button("Save"));
  failUpdate = false;
  await click(button("Save"));
  const expected = { format_id: 4, components: [{ id: "original", kind: "game", label: "Card", optional: false }] };
  assert.deepEqual(calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body)),
    [expected, expected]);
});

test("existing cartridge releases without parts are unchanged until setup is requested", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    format: { id: 4, name: "Cartridge" }, components: [] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  assert.equal(container.querySelector('[aria-label="Part type"]'), null);
  await click(button("Set up required Cartridge"));
  await click(tab("Edition"));
  assert.equal(container.querySelector('[aria-label="Part type"]').value, "Cartridge");
  await click(button("Save"));
  assert.equal(savedPayload.components.length, 1);
  assert.equal(savedPayload.format_id, undefined);
});

test("game editions have independent drafts and one shared title, catalog and retry identity", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" },
    format: null, components: [], edition: { edition_label: "Original" } };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  await click(tab("Edition"));
  const list = field("Item editions");
  assert.equal(list.size, 3);
  assert.equal(field("Format").closest('[role="tabpanel"]').id, "editor-panel-Edition");
  assert.equal(field("Primary platform").closest('[role="tabpanel"]').id, "editor-panel-Edition");
  assert.equal(field("Release date").closest('[role="tabpanel"]').id, "editor-panel-Edition");
  await click(button("Add edition"));
  await type(field("Edition name"), "Handheld");
  await choose(field("Primary platform"), "2");
  await choose(field("Format"), "4");
  const partId = field("Expected parts").value;
  await click(button("Add edition"));
  await choose(field("Format"), "6");
  await type(field("Storefront"), "Digital store");
  await choose(list, "0");
  assert.equal(field("Edition name").value, "Original");
  assert.equal(field("Format").value, "");
  await choose(list, "1");
  assert.equal(field("Expected parts").value, partId);
  assert.equal(field("Primary platform").value, "2");
  await click(tab("General"));
  await type(field("Title"), "Shared game");
  failUpdate = true;
  await click(button("Save"));
  failUpdate = false;
  await click(button("Save"));
  const updates = calls.filter((call) => call.method === "PATCH").map((call) => JSON.parse(call.body));
  assert.deepEqual(updates[0], updates[1]);
  const [card, download] = savedPayload.additional_editions;
  assert.notEqual(card.key, download.key);
  assert.equal(savedPayload.titles[0].title_text, "Shared game");
  assert.equal(savedPayload.components, undefined);
  assert.equal(card.titles, undefined);
  assert.equal(card.details.game_platform_id, 2);
  assert.equal(card.components[0].id, partId);
  assert.equal(download.components, undefined);
  assert.equal(download.digital_release.provider, "Digital store");
});

test("an existing additional edition edits its own barcode and keeps undo across release switches", async () => {
  const item = { ...storedItem, item_type: { name: "game" }, details: { type_name: "game" }, format: null,
    components: [], additional_editions: [{
      id: 75, key: "blue", edition: { edition_label: "Blue" }, details: { type_name: "game" },
      components: [{ id: "booklet", kind: "Manual", label: "Blue manual" }],
      format: { id: 6, name: "Digital" }, languages: [], barcodes: [{ code: "001" }], owned_copies: [],
    }] };
  await render(createElement(PageEditorWorkspace, { existingItem: item, onClose() {} }));
  await click(tab("Edition"));
  const list = container.querySelector('[aria-label="Item editions"]');
  await choose(list, "1");
  await click(button("Remove part"));
  await choose(list, "0");
  await choose(list, "1");
  await click(button("Restore Blue manual"));
  await type(section("Barcodes").querySelector('[aria-label="Code"]'), "002");
  await choose(list, "0");
  await click(button("Save"));
  assert.deepEqual(savedPayload, { additional_editions: [{ key: "blue", barcodes: [{ code: "002" }] }] });
});

test("an empty edition draft blocks a save and can be discarded independently", async () => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "game", title: "Example" }, onClose() {},
  }));
  await click(tab("Edition"));
  await click(button("Add edition"));
  await click(button("Create"));
  assert.equal(savedPayload, null);
  assert.match(container.textContent, /Edition 2 is empty/);
  await click(button("Discard draft"));
  await click(button("Create"));
  assert.equal(savedPayload.additional_editions, undefined);
});

test("every item type keeps release fields and copy-specific controls on the correct edition", async () => {
  const cases = [
    ["book", "Page count", "page_count", 256],
    ["film", "Length (minutes)", "length", 112],
    ["journal_issue", "Issue", "issue", "13A"],
    ["miniature", "Height", "height", 32],
    ["lego_set", "Number of pieces", "number_of_pieces", 504],
    ["hardware", "Device type", "kind", "handheld"],
    ["board_game"], ["figurine"], ["game"],
  ];
  for (const [kind, label, key, value] of cases) {
    savedPayload = null;
    const item = { ...storedItem, item_type: { name: kind }, details: { type_name: kind,
      ...(kind === "hardware" ? { kind: "console" } : {}) }, format: null, components: [] };
    await render(createElement(PageEditorWorkspace, { key: kind, existingItem: item, onClose() {} }));
    await click(tab("Edition"));
    const panel = container.querySelector("#editor-panel-Edition");
    const field = (name) => panel.querySelector(`[aria-label="${name}"]`);
    assert.ok(field("Format") && field("Release date") && field("Item editions"), kind);
    assert.equal(!!section("Platform compatibility"), ["hardware", "game"].includes(kind));
    assert.equal(!!section("Digital release"), kind === "game");
    assert.equal(!!field("Scale"), ["miniature", "figurine"].includes(kind));
    await click(button("Add edition"));
    await type(field("Edition name"), "Second");
    if (label) await type(field(label), String(value));
    await choose(field("Item editions"), "0");
    await click(button("Save"));
    const [release] = savedPayload.additional_editions;
    assert.deepEqual(release.edition, { edition_label: "Second" });
    assert.deepEqual(release.details, key ? { type_name: kind, [key]: value } : undefined);
    assert.equal(savedPayload.details, undefined);
  }
});

test("piece counts follow the current set until its expected quantity is edited", async () => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "lego_set", title: "Garden" }, onClose() {},
  }));
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  await click(tab("Edition"));
  await type(field("Number of pieces"), "150");
  assert.equal(field("Expected quantity").value, "150");
  const id = field("Expected parts").value;
  await type(field("Expected quantity"), "140");
  await type(field("Number of pieces"), "160");
  await click(button("Add edition"));
  await type(field("Number of pieces"), "30");
  await click(button("Add part"));
  assert.equal(field("Optional part").checked, true);
  await choose(field("Part type"), "Manual");
  await type(field("Part name"), "Guide");
  await choose(field("Item editions"), "0");
  assert.equal(field("Expected quantity").value, "140");
  await click(button("Create"));
  assert.deepEqual(savedPayload.components, [{ id, kind: "Piece", label: "Piece", quantity: 140, optional: false }]);
  const [piece, guide] = savedPayload.additional_editions[0].components;
  assert.notEqual(piece.id, id);
  assert.equal(piece.quantity, 30);
  assert.equal(guide.optional, true);
});

test("film format changes replace only untouched media within the selected edition", async () => {
  await render(createElement(PageEditorWorkspace, {
    initialData: { pageType: "item", itemType: "film", title: "Winter" }, onClose() {},
  }));
  const field = (name) => container.querySelector(`[aria-label="${name}"]`);
  await click(tab("Edition"));
  await choose(field("Format"), "7");
  const disc = field("Expected parts").value;
  assert.equal(field("Part type").value, "Disc");
  assert.doesNotMatch(container.textContent, /region and intended build/);
  await click(button("Add edition"));
  await choose(field("Format"), "7");
  await choose(field("Format"), "8");
  assert.equal(field("Part type").value, "Tape");
  assert.equal(field("Optional part").disabled, true);
  assert.equal(field("Expected parts").options.length, 1);
  await choose(field("Format"), "6");
  assert.equal(field("Expected parts").textContent, "No parts recorded");
  await choose(field("Item editions"), "0");
  assert.equal(field("Expected parts").value, disc);
  await click(button("Create"));
  assert.deepEqual(savedPayload.components, [{ id: disc, kind: "Disc", label: "Disc", quantity: 1, optional: false }]);
  assert.equal(savedPayload.additional_editions[0].components, undefined);
});
