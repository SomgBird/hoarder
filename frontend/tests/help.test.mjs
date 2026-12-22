import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement as h, StrictMode } from "react";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "Event", "MouseEvent", "KeyboardEvent", "localStorage"]) {
  globalThis[key] = key === "window" ? dom.window : dom.window[key];
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.__APP_VERSION__ = "test";
const { createRoot } = await import("react-dom/client");
const { default: App } = await import("../src/App.tsx");
const { HELP_GROUPS, HELP_TOPICS, helpUrl } = await import("../src/config/help.ts");
const { helpArticles } = await import("../src/pages/Help/helpArticles.tsx");
const { HelpLink } = await import("../src/pages/Help/HelpLink.tsx");

let root, container, opened, printed;
const originalFetch = globalThis.fetch;
const originalOpen = window.open;
const originalPrint = window.print;
beforeEach(() => {
  localStorage.clear();
  window.sessionStorage.clear();
  window.history.replaceState({}, "", "/help");
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  opened = [];
  printed = 0;
  window.open = (...args) => { opened.push(args); return null; };
  window.print = () => { printed++; };
  globalThis.fetch = async (url) => new URL(url).pathname === "/items/itemlist"
    ? Response.json({ items: [], total: 0, offset: 0, limit: 20 }) : Response.json([]);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  globalThis.fetch = originalFetch;
  window.open = originalOpen;
  window.print = originalPrint;
});

const render = () => act(async () => { root.render(h(StrictMode, null, h(App))); });
const heading = () => container.querySelector("#help-topic-title");
const topic = (id) => container.querySelector(`[data-help-topic="${id}"] label`);
const folder = (id) => container.querySelector(`[data-help-folder="${id}"]`);
const folderLabel = (id) => folder(id)?.querySelector(":scope > div > label");
const button = (text, scope = container) => [...scope.querySelectorAll("button")].find((node) => node.textContent.trim() === text);
const link = (text, scope = container) => [...scope.querySelectorAll("a")].find((node) => node.textContent.trim() === text);
const click = (node) => act(async () => { assert.ok(node); node.click(); });
const key = (node, value) => act(async () => node.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, cancelable: true })));
const remountAt = async (url, state = null) => {
  await act(() => root.unmount());
  root = createRoot(container);
  window.history.replaceState({ usr: state }, "", url);
  await render();
};
const assertHelpLink = (topicId, scope = container) => {
  const link = scope.querySelector(`a[href="${helpUrl(topicId, true)}"]`);
  assert.ok(link, `Help link for ${topicId}`);
  assert.equal(link.target, "hoarder-help");
  assert.ok(link.getAttribute("aria-label"));
  return link;
};

test("Help opens from the main menu with a React95 contents tree and documentation pane", async () => {
  window.history.replaceState({}, "", "/");
  await render();
  await click([...container.querySelectorAll("nav li")].find((node) => node.textContent === "Help"));
  assert.equal(window.location.pathname, "/help");
  assert.equal(heading().textContent, "Hoarder Help");
  assert.deepEqual([...container.querySelectorAll('[data-help-folder]')].map((node) => node.querySelector("label").textContent),
    ["Getting started", "Collection", "Item pages", "Media", "Appearance"]);
  assert.equal(topic("welcome"), null);
  assert.equal(topic("collection"), null);
  assert.ok(container.querySelector('[role="tree"] svg'));
  assert.match(container.querySelector("article").textContent, /Getting started/);
  assert.equal(button("Back").disabled, true);
  assert.equal(button("Forward").disabled, true);
  assert.equal(button("Up").disabled, true);
  assert.equal(container.querySelector('[aria-label="Folder contents"]').children.length, 5);
});

test("every topic supports direct links and displays its matching article and selected tree entry", async () => {
  for (const [id, title] of Object.entries(HELP_TOPICS)) {
    await remountAt(helpUrl(id));
    assert.equal(heading().textContent, title);
    const group = HELP_GROUPS.find(({ topics }) => topics.includes(id));
    assert.equal(container.querySelector('[aria-label="Help topic path"]').textContent,
      `Hoarder Help › ${group.label} › ${title}`);
    assert.equal(container.querySelector('[role="treeitem"][aria-selected="true"]').getAttribute("data-help-topic"), id);
    assert.equal(topic(id).closest('[data-help-folder]').getAttribute("aria-expanded"), "true");
    assert.match(container.querySelector("article").textContent, new RegExp(helpArticles[id].introduction.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  await remountAt("/help?topic=toString");
  assert.equal(heading().textContent, HELP_TOPICS.welcome);
});

test("tree keyboard navigation, related topics and Back/Forward keep the article and URL together", async () => {
  await render();
  await act(() => folderLabel("collection").focus());
  await key(document.activeElement, "ArrowRight");
  assert.equal(folder("collection").getAttribute("aria-expanded"), "true");
  await key(document.activeElement, "ArrowRight");
  assert.equal(document.activeElement, topic("collection"));
  await key(document.activeElement, "Enter");
  assert.equal(heading().textContent, HELP_TOPICS.collection);
  assert.equal(new URLSearchParams(window.location.search).get("topic"), "collection");
  const body = container.querySelector('article [role="region"]');
  body.scrollTop = 120;
  await click(topic("filters"));
  assert.equal(body.scrollTop, 0);
  assert.equal(container.querySelector('[aria-label="Help topic path"]').textContent,
    "Hoarder Help › Collection › Searching and filtering");
  await click(button("Back"));
  assert.equal(heading().textContent, HELP_TOPICS.collection);
  await click(button("Forward"));
  assert.equal(heading().textContent, HELP_TOPICS.filters);
  await click(link("Collection Manager", container.querySelector("article")));
  assert.equal(heading().textContent, HELP_TOPICS.collection);
  await click(container.querySelector('[aria-label="Hide contents"]'));
  assert.equal(container.querySelector('[role="tree"]'), null);
  await click(container.querySelector('[aria-label="Show contents"]'));
  assert.ok(topic("collection"));
  await click(button("Print"));
  assert.equal(printed, 1);
});

test("tree expansion stays independent from folder selection and topic navigation", async () => {
  await render();
  const rootNode = container.querySelector('[data-help-root]');
  assert.equal(rootNode.getAttribute("aria-expanded"), "true");
  assert.equal(document.getElementById(rootNode.getAttribute("aria-owns")).getAttribute("role"), "group");
  await act(() => rootNode.querySelector("label").focus());
  await key(document.activeElement, "ArrowRight");
  assert.equal(document.activeElement, folderLabel("getting-started"));
  assert.equal(folder("getting-started").getAttribute("aria-level"), "2");
  const toggle = (id) => act(async () => folderLabel(id).dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
  await toggle("item-pages");
  assert.equal(folder("item-pages").getAttribute("aria-expanded"), "true");
  assert.ok(topic("new-item"));
  assert.equal(topic("new-item").closest('[data-help-topic]').getAttribute("aria-level"), "3");
  assert.equal(heading().textContent, "Hoarder Help");
  await act(() => topic("new-item").focus());
  await key(document.activeElement, "ArrowLeft");
  assert.ok(document.activeElement === folderLabel("item-pages"));
  await key(document.activeElement, "ArrowLeft");
  assert.equal(folder("item-pages").getAttribute("aria-expanded"), "false");
  assert.equal(topic("new-item"), null);
  await key(document.activeElement, "Enter");
  assert.equal(heading().textContent, "Item pages");
  assert.equal(folder("item-pages").getAttribute("aria-selected"), "true");
  assert.equal(topic("new-item"), null);
  await key(document.activeElement, "ArrowRight");
  assert.ok(topic("new-item"));
  await toggle("item-pages");
  assert.equal(topic("new-item"), null);
  for (const id of ["getting-started", "collection", "item-pages", "media", "appearance"]) await toggle(id);
  const topics = [...container.querySelectorAll('[data-help-topic]')].map((node) => node.getAttribute("data-help-topic"));
  assert.deepEqual(topics.sort(), Object.keys(HELP_TOPICS).sort());
  await click(topic("color-picker"));
  await toggle("appearance");
  assert.equal(topic("color-picker"), null);
  await click(button("Back"));
  await click(button("Forward"));
  assert.ok(topic("color-picker"));
  assert.equal(folder("appearance").getAttribute("aria-expanded"), "true");
});

test("invalid saved Help histories reset safely and navigation still works", async () => {
  const welcome = { kind: "topic", id: "welcome" };
  const malformed = [
    { pages: [{ kind: "folder", id: "missing" }, welcome], index: 1 },
    { pages: [{ kind: "topic", id: "toString" }, welcome], index: 1 },
    { pages: [null, welcome], index: 1 },
    { pages: [, welcome], index: 1 },
    { pages: { 0: welcome, length: 1 }, index: 0 },
    { pages: [welcome], index: "0" },
    { pages: [welcome], index: 3 },
    { pages: [{ kind: "folder", id: "root" }], index: 0 },
  ];
  for (const helpHistory of malformed) {
    await remountAt(helpUrl("welcome"), { helpHistory });
    assert.equal(heading().textContent, HELP_TOPICS.welcome);
    assert.equal(button("Back").disabled, true);
    assert.equal(button("Forward").disabled, true);
    await click(button("Up"));
    assert.equal(heading().textContent, "Getting started");
    await click(button("Back"));
    assert.equal(heading().textContent, HELP_TOPICS.welcome);
  }
});

test("Help navigation truncates forward history, preserves unrelated URL and state, and ignores duplicate selections", async () => {
  await remountAt("/help?folder=item-pages&window=1&source=test", { source: "retained" });
  const entries = container.querySelector('[aria-label="Folder contents"]');
  await click(link("Creating an item", entries));
  assert.equal(window.history.state.usr.source, "retained");
  assert.equal(new URLSearchParams(window.location.search).get("source"), "test");
  await click(topic("new-item"));
  await click(button("Back"));
  assert.equal(heading().textContent, "Item pages");
  assert.equal(button("Back").disabled, true);
  assert.equal(button("Forward").disabled, false);
  await click(folderLabel("appearance"));
  assert.equal(heading().textContent, "Appearance");
  assert.equal(button("Forward").disabled, true);
  await click(button("Back"));
  assert.equal(heading().textContent, "Item pages");
  await click(button("Forward"));
  assert.equal(heading().textContent, "Appearance");
  assert.equal(new URLSearchParams(window.location.search).get("window"), "1");
  assert.equal(window.history.state.usr.source, "retained");
});

test("Help links preserve native modified clicks, new targets and downloads", async () => {
  const visited = [];
  const renderLink = (props = {}) => act(() => root.render(h(HelpLink, {
    page: { kind: "topic", id: "welcome" }, standalone: true,
    onNavigate: (page) => visited.push(page), ...props,
  }, "Welcome")));
  const dispatch = async (options = {}) => {
    let intercepted;
    // Stop JSDOM navigation after observing whether the React handler claimed it.
    const observe = (event) => { intercepted = event.defaultPrevented; event.preventDefault(); };
    document.addEventListener("click", observe, { once: true });
    await act(() => container.querySelector("a").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...options })));
    return intercepted;
  };
  await renderLink();
  assert.equal(container.querySelector("a").getAttribute("href"), helpUrl("welcome", true));
  for (const option of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) assert.equal(await dispatch({ [option]: true }), false);
  assert.equal(visited.length, 0);
  assert.equal(await dispatch(), true);
  assert.deepEqual(visited, [{ kind: "topic", id: "welcome" }]);
  await renderLink({ target: "hoarder-help" });
  assert.equal(await dispatch(), false);
  await renderLink({ download: "help.html" });
  assert.equal(await dispatch(), false);
  assert.equal(visited.length, 1);
});

test("folders list their topics and support opening, paths, Up, and history", async () => {
  await render();
  const contents = () => container.querySelector('[aria-label="Folder contents"]');
  await click(link("Item pages", contents()));
  assert.equal(heading().textContent, "Item pages");
  assert.equal(folder("item-pages").getAttribute("aria-selected"), "true");
  assert.equal(window.location.search, "?folder=item-pages");
  assert.equal(container.querySelector('[aria-label="Help topic path"]').textContent, "Hoarder Help › Item pages");
  assert.deepEqual([...contents().querySelectorAll("a")].map((entry) => entry.textContent),
    ["Creating an item", "Editing an item", "Covers and icons", "Deleting an item"]);
  const createLink = link("Creating an item", contents());
  assert.equal(createLink.getAttribute("href"), helpUrl("new-item"));
  await click(createLink);
  assert.equal(heading().textContent, HELP_TOPICS["new-item"]);
  assert.ok(heading().closest('article [role="region"]'));
  assert.equal(container.querySelector("article").contains(container.querySelector('[aria-label="Help topic path"]')), false);
  await click(button("Up"));
  assert.equal(heading().textContent, "Item pages");
  await click(button("Back"));
  assert.equal(heading().textContent, HELP_TOPICS["new-item"]);
  await click(button("Back"));
  assert.equal(heading().textContent, "Item pages");
  await click(button("Forward"));
  assert.equal(heading().textContent, HELP_TOPICS["new-item"]);
  await click(link("Item pages", container.querySelector('[aria-label="Help topic path"]')));
  await click(button("Up"));
  assert.equal(heading().textContent, "Hoarder Help");
  assert.equal(button("Up").disabled, true);
  assert.ok(container.querySelector('[data-help-root][aria-selected="true"]'));
  for (const group of HELP_GROUPS) {
    await remountAt(`/help?folder=${group.id}&window=1`);
    assert.equal(heading().textContent, group.label);
    assert.equal(folder(group.id).getAttribute("aria-selected"), "true");
    assert.deepEqual([...contents().querySelectorAll("a")].map((entry) => entry.textContent),
      group.topics.map((id) => HELP_TOPICS[id]));
    await click(link(HELP_TOPICS[group.topics[0]], contents()));
    assert.equal(heading().textContent, HELP_TOPICS[group.topics[0]]);
    assert.equal(new URLSearchParams(window.location.search).get("window"), "1");
    await click(button("Up"));
    assert.equal(heading().textContent, group.label);
  }
});

test("context Help has a standalone layout and preserves its topic while browsing", async () => {
  await remountAt(helpUrl("color-picker", true));
  assert.equal(container.querySelector('[aria-label="Main navigation"]'), null);
  assert.equal(heading().textContent, HELP_TOPICS["color-picker"]);
  await click(topic("settings"));
  assert.equal(new URLSearchParams(window.location.search).get("window"), "1");
  assert.equal(heading().textContent, HELP_TOPICS.settings);
});

test("Help links target the relevant sections from Settings, the color dialog, About and the new item wizard", async () => {
  await remountAt("/settings");
  assertHelpLink("settings");
  await click(container.querySelector("#system-background"));
  const picker = document.querySelector('[role="dialog"][aria-label="Color"]');
  const link = assertHelpLink("color-picker", picker);
  link.addEventListener("click", (event) => event.preventDefault(), { once: true });
  await click(link);
  assert.ok(picker.isConnected);
  assert.equal(window.location.pathname, "/settings");
  await remountAt("/");
  assertHelpLink("about");
  const [collection, pageEditor] = container.querySelectorAll('nav[aria-label="Main navigation"] > ul > li');
  assert.match(collection.textContent, /^Collection/);
  assert.equal(pageEditor.textContent, "Page Editor");
  await click(pageEditor);
  assert.equal(window.location.pathname, "/page-editor");
  assertHelpLink("edit-item");
  await click(button("New page…"));
  assertHelpLink("new-item");
});

test("Collection Manager, filters, Explorer menu and toolbar open their matching help topics", async () => {
  await remountAt("/collection-view");
  assertHelpLink("collection");
  assertHelpLink("explorer");
  await click(button("Filter"));
  assertHelpLink("filters", document.querySelector('[aria-label="Filter collection"]'));
  await click(button("Cancel"));
  const menubar = container.querySelector('[role="menubar"]');
  await click(button("Help", menubar));
  await click(button("Help topics…", menubar));
  await click(button("Help", container.querySelector('[role="toolbar"][data-label-position]') ?? container.querySelectorAll('[role="toolbar"]')[1]));
  assert.deepEqual(opened, [[helpUrl("explorer", true), "hoarder-help"], [helpUrl("explorer", true), "hoarder-help"]]);
  assert.equal(window.location.pathname, "/collection-view");
  await remountAt("/media-viewer");
  assertHelpLink("media");
});

test("Backup warns before leaving an editor and requires separate review of partial media changes", async (context) => {
  await remountAt("/page-editor");
  const backup = [...container.querySelectorAll("nav li")].find((entry) => entry.textContent === "Backup and restore");
  const confirm = context.mock.method(window, "confirm", () => false);
  await click(backup);
  assert.equal(window.location.pathname, "/page-editor");
  confirm.mock.mockImplementation(() => true);
  await key(backup, "Enter");
  assert.equal(window.location.pathname, "/backup");
  assertHelpLink("backup");
  const file = new File(["sample"], "sample.zip");
  const input = container.querySelector('input[type="file"]');
  Object.defineProperty(input, "files", { value: [file] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push([options.method, new URL(url).pathname]);
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    assert.equal(options.body, file);
    assert.equal(options.headers.get("Content-Type"), "application/zip");
    if (requests.length === 1) return Response.json({ detail: "Try again shortly." }, { status: 503 });
    return Response.json({
      mode: "database", file_count: 1, size_bytes: 500000, app_version: "test", created_at: "2026-10-20T10:00:00Z",
      token: "preview-token", missing: ["media/front.jpg"], conflicts: [], removed: [],
    });
  };
  await click(button("Preview backup"));
  assert.equal(container.querySelector('[role="alert"]').textContent, "Try again shortly.");
  await click(button("Preview backup"));
  assert.match(container.textContent, /Keep current media files/);
  assert.match(container.textContent, /media\/front.jpg/);
  const [warning, confirmation] = container.querySelectorAll('input[type="checkbox"]');
  await click(confirmation);
  assert.ok(button("Restore").disabled);
  await click(warning);
  assert.equal(button("Restore").disabled, false);
  await click(button("Cancel"));
  assert.equal(button("Restore"), undefined);
  assert.deepEqual(requests, [["POST", "/backups/preview"], ["POST", "/backups/preview"],
    ["DELETE", "/backups/preview/preview-token"]]);
});

test("Backup keeps the same token until a lost restore response resolves without resubmitting", async () => {
  await remountAt("/backup");
  const file = new File(["example"], "collection.zip");
  const input = container.querySelector('input[type="file"]');
  Object.defineProperty(input, "files", { value: [file] });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
  let result = { state: "busy", mode: null };
  const requests = [];
  globalThis.fetch = async (url, options) => {
    const path = new URL(url).pathname;
    if (path === "/backups/preview") return Response.json({
      mode: "full", file_count: 3, size_bytes: 500000, app_version: "test", created_at: "2026-10-20T10:00:00Z",
      token: "lost-response", missing: [], conflicts: [], removed: [],
    });
    requests.push([path, JSON.parse(options.body)]);
    if (path === "/backups/restore") throw new TypeError("Disconnected");
    return Response.json(result);
  };
  await click(button("Preview backup"));
  await click(container.querySelector('input[type="checkbox"]'));
  await click(button("Restore"));
  assert.match(container.textContent, /server is still busy/);
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), "lost-response");
  assert.ok(input.matches(":disabled"));
  assert.equal(button("Restore"), undefined);
  result = { state: "restart_required", mode: null };
  await click(button("Check restore status"));
  assert.match(container.textContent, /restart the server/);
  result = { state: "rolled_back", mode: "full" };
  await remountAt("/backup");
  assert.match(container.querySelector('[role="alert"]').textContent, /Full collection restore was rolled back/);
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), null);
  assert.ok(!container.querySelector('input[type="file"]').matches(":disabled"));
  assert.deepEqual(requests[0], ["/backups/restore", { token: "lost-response", acknowledge: false }]);
  for (const request of requests.slice(1)) assert.deepEqual(request, ["/backups/status", { token: "lost-response" }]);
});

test("Backup retains an unresolved check across network and malformed replies, then confirms the saved scope", async () => {
  window.sessionStorage.setItem("hoarder.pendingRestore", "last-operation");
  let result = null;
  globalThis.fetch = async () => {
    if (!result) throw new TypeError("Offline");
    return Response.json(result);
  };
  await remountAt("/backup");
  assert.match(container.textContent, /Reconnect/);
  result = { state: "restored", mode: null };
  await click(button("Check restore status"));
  assert.match(container.textContent, /Reconnect/);
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), "last-operation");
  result = { state: "restored", mode: "media" };
  await click(button("Check restore status"));
  assert.match(container.textContent, /Media only restored/);
  assert.equal(button("Check restore status"), undefined);
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), null);
});

test("An unknown restore result remains visible until the collector dismisses it", async () => {
  window.sessionStorage.setItem("hoarder.pendingRestore", "older-operation");
  globalThis.fetch = async () => Response.json({ state: "unknown", mode: null });
  await remountAt("/backup");
  assert.match(container.textContent, /No matching restore result/);
  assert.ok(button("Download backup").matches(":disabled"));
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), "older-operation");
  await click(button("Dismiss"));
  assert.ok(!button("Download backup").matches(":disabled"));
  assert.equal(window.sessionStorage.getItem("hoarder.pendingRestore"), null);
});
