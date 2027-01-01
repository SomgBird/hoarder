import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { MemoryRouter } from "react-router-dom";

const dom = new JSDOM("<!doctype html><div id='app'></div>", { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createRoot } = await import("react-dom/client");
const { default: Tracker } = await import("../src/pages/Tracker/Tracker.tsx");
const { isDestination, trackerService } = await import("../src/services/trackerService.ts");

const search = {
  id: "20000000-0000-4000-8000-000000000002", name: "Boxed",
  url: "https://example.org/search?q=game&box=yes", last_checked_at: null,
};

test("failed checks retry the same instant and leave the other search unchecked", async (context) => {
  const checks = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    if (path === "/items/itemlist") return Response.json({ items: [], total: 0, offset: 0, limit: 20 });
    if (path === "/wanted/") return Response.json([{
      item: { id: 42, title: "Album", is_owned: true },
      searches: [{ ...search, last_checked_at: checks.length > 1 ? checks[1].checked_at : null },
        { ...search, name: "Loose", id: "30000000-0000-4000-8000-000000000003" }],
    }]);
    assert.equal(path, "/wanted/42/searches/20000000-0000-4000-8000-000000000002/check");
    assert.equal(options.method, "POST");
    checks.push(JSON.parse(options.body));
    if (checks.length === 1) throw new TypeError("offline");
    return new Response(null, { status: 204 });
  });
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(Tracker))));
  const button = label => [...container.querySelectorAll("button")].find(node => node.textContent === label);
  assert.ok(container.querySelector('a[href="/help?topic=tracker&window=1"]'));
  await act(async () => button("Mark checked").click());
  assert.match(container.querySelector('[role="alert"]').textContent, /try again/);
  await act(async () => button("Retry").click());
  assert.equal(checks.length, 2);
  assert.deepEqual(checks[0], checks[1]);
  assert.equal(checks[0].url, search.url);
  assert.ok(Number.isFinite(Date.parse(checks[0].checked_at)));
  assert.equal(container.textContent.match(/Never checked/g).length, 1);
});

test("opening rejects a replaced link and unsafe destinations", async context => {
  context.mock.method(globalThis, "fetch", async () => Response.json({ ...search, url: "https://example.org/new" }));
  await assert.rejects(trackerService.verify(42, search), /Destination changed/);
  assert.equal(isDestination(search.url), true);
  for (const value of ["javascript:alert(1)", "https://name:password@example.org", "https:///missing", "/relative"]) {
    assert.equal(isDestination(value), false);
  }
});

test("filtering and folding visible search lists preserve other items and saved searches", async context => {
  const entries = [
    { item: { id: 42, title: "Album", item_type: "book" }, searches: [search] },
    { item: { id: 51, title: "Cartridge", item_type: "game" }, searches: [{ ...search, name: "Loose" }] },
  ];
  context.mock.method(trackerService, "list", async () => entries);
  context.mock.method(globalThis, "fetch", async () => Response.json({ items: [], total: 0, limit: 20, offset: 0 }));
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(Tracker))));
  const input = container.querySelector('[aria-label="Filter wanted items"]');
  async function filter(value) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new window.Event("input", { bubbles: true }));
    });
  }
  async function click(label) {
    const button = [...container.querySelectorAll("button")].find(node => node.textContent === label);
    await act(async () => button.click());
  }
  const list = container.querySelector('[aria-label="Wanted items"]');
  const titles = () => [...list.querySelectorAll("a")].map(link => link.textContent);
  list.scrollTop = 400;
  await filter("  ALB ");
  assert.equal(list.scrollTop, 0);
  assert.deepEqual(titles(), ["#42 · Album"]);
  await click("Collapse all");
  await click("Clear");
  assert.equal(document.getElementById("searches-42").hidden, true);
  assert.equal(document.getElementById("searches-51").hidden, false);
  await filter("boxed");
  assert.deepEqual(titles(), ["#42 · Album"]);
  await click("Expand all");
  assert.equal(document.getElementById("searches-42").hidden, false);
  await filter("game");
  assert.deepEqual(titles(), ["#51 · Cartridge"]);
  await filter("#42");
  const toggle = list.querySelector("[aria-controls]");
  await act(async () => toggle.click());
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  await click("Add search");
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(input.disabled, true);
  await click("Cancel");
  await filter("missing");
  assert.match(list.textContent, /No matching wanted items/);
  await click("Clear");
  assert.equal(titles().length, 2);
  assert.match(list.textContent, /Boxed/);
  assert.match(list.textContent, /Loose/);
});

test("Shopping List opens verified searches and offers individual links for blocked tabs", async context => {
  const { default: ShoppingList } = await import("../src/pages/ShoppingList/ShoppingList.tsx");
  const missing = { ...search, id: "missing", name: "Moved", url: "https://example.org/moved" };
  const blocked = { ...search, id: "blocked", name: "Loose", url: "https://example.org/loose" };
  const entries = [{
    item: { id: 42, title: "Album", item_type: "book" }, searches: [search, blocked, missing],
  }, {
    item: { id: 51, title: "Other edition", item_type: "book" }, searches: [],
  }];
  const navigations = [];
  const tabs = [];
  const lookups = [];
  let returnedTab = 0;
  context.mock.method(window, "open", (url, target) => {
    assert.equal(url, "about:blank");
    assert.equal(target, "_blank");
    returnedTab += 1;
    if (returnedTab === 2) return null;
    const tab = {
      opener: window,
      close: () => { tab.closed = true; },
      document: { createElement: () => ({
        click() { navigations.push({ url: this.href, rel: this.rel, opener: tab.opener }); },
      }) },
    };
    tabs.push(tab);
    return tab;
  });
  context.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.method, undefined);
    const path = new URL(url).pathname;
    if (path === "/wanted/") return Response.json(entries);
    const id = path.split("/").at(-1);
    return new Promise(resolve => lookups.push(() => resolve(Response.json(id === missing.id
      ? { ...missing, url: "https://example.org/changed" }
      : entries[0].searches.find(candidate => candidate.id === id)))));
  });
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(ShoppingList))));
  const button = label => [...container.querySelectorAll("button")].find(node => node.textContent.trim() === label);
  assert.ok(container.querySelector('a[href="/collection-view?itemId=42"]'));
  assert.ok(container.querySelector('a[href="/help?topic=shopping&window=1"]'));
  assert.match(container.textContent, /No saved searches/);
  await act(async () => button("Open all searches (3)").click());
  assert.equal(returnedTab, 3);
  assert.equal(lookups.length, 3);
  assert.deepEqual(navigations, []);
  await act(async () => lookups.splice(0).forEach(resolve => resolve()));
  assert.deepEqual(navigations, [{ url: search.url, rel: "noreferrer", opener: null }]);
  assert.equal(tabs[1].closed, true);
  const fallback = container.querySelector('a[target="_blank"]');
  assert.equal(fallback.href, blocked.url);
  assert.equal(fallback.rel, "noopener noreferrer");
  assert.match(container.querySelector('[role="status"]').textContent, /could not be verified/);
  assert.equal(container.textContent.match(/Never checked/g).length, 3);
  await act(async () => button("Refresh").click());
  assert.equal(container.querySelector('a[target="_blank"]'), null);
  await act(async () => button("Open search").click());
  assert.equal(returnedTab, 4);
  assert.equal(lookups.length, 1);
  await act(async () => lookups.shift()());
  assert.equal(navigations.length, 2);
});

test("Shopping List preserves a check across write and reload retries", async context => {
  const { default: ShoppingList } = await import("../src/pages/ShoppingList/ShoppingList.tsx");
  const checks = [];
  let listCalls = 0;
  context.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname;
    if (path === "/wanted/") {
      listCalls += 1;
      if (listCalls === 1 || listCalls === 4) throw new TypeError("offline");
      if (listCalls === 2) return Response.json([]);
      return Response.json([{
        item: { id: 42, title: "Album", item_type: "book" },
        searches: [{ ...search, last_checked_at: checks[0]?.checked_at ?? null }],
      }]);
    }
    assert.equal(path, `/wanted/42/searches/${search.id}/check`);
    assert.equal(options.method, "POST");
    checks.push(JSON.parse(options.body));
    if (checks.length === 1) throw new TypeError("response lost");
    return new Response(null, { status: 204 });
  });
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  const click = async label => act(async () => {
    [...container.querySelectorAll("button")].find(node => node.textContent.trim() === label).click();
  });
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(ShoppingList))));
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not load saved searches/);
  await click("Retry");
  assert.match(container.textContent, /Your wanted list is empty/);
  await click("Refresh");
  await click("Mark checked");
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not record the check/);
  await click("Retry");
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not load saved searches/);
  await click("Retry");
  assert.equal(checks.length, 2);
  assert.deepEqual(checks[0], checks[1]);
  assert.equal(checks[0].url, search.url);
  assert.ok(Number.isFinite(Date.parse(checks[0].checked_at)));
  assert.match(container.textContent, /Last checked/);
});

test("Tracker waits for an explicit catalog selection and resets it on a new lookup", async context => {
  context.mock.method(trackerService, "list", async () => []);
  context.mock.method(globalThis, "fetch", async () => Response.json({
    items: [{ id: 33, title: "Game", item_type: "game" }], total: 1, offset: 0, limit: 20,
  }));
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(Tracker))));
  const button = label => [...container.querySelectorAll("button")].find(node => node.textContent === label);
  assert.equal(container.querySelector("select"), null);
  await act(async () => button("Add wanted item…").click());
  assert.equal(button("Add to wanted").disabled, true);
  const picker = container.querySelector("select");
  await act(async () => {
    picker.value = "33";
    picker.dispatchEvent(new window.Event("change", { bubbles: true }));
  });
  assert.equal(button("Add to wanted").disabled, false);
  const input = container.querySelector("fieldset input");
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, "Gam");
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  assert.equal(button("Add to wanted").disabled, true);
});

test("Shopping List filters the group to unchecked searches and keeps edition details", async context => {
  const { default: ShoppingList } = await import("../src/pages/ShoppingList/ShoppingList.tsx");
  const entries = [{
    item: { id: 42, title: "Album", item_type: "game", platform_name: "PC", format_name: "Disc", edition_label: "Launch" },
    searches: [search, { ...search, id: "two", name: "Manual" },
      { ...search, id: "three", name: "Case", last_checked_at: "2026-12-01T00:00:00Z" }],
  }];
  context.mock.method(trackerService, "list", async () => entries);
  const container = document.getElementById("app");
  const root = createRoot(container);
  context.after(() => act(() => root.unmount()));
  await act(async () => root.render(createElement(MemoryRouter, null, createElement(ShoppingList))));
  const button = label => [...container.querySelectorAll("button")].find(node => node.textContent.trim() === label);
  await act(async () => button("Unchecked (2)").click());
  assert.match(container.textContent, /PC · Disc · Launch/);
  assert.ok(button("Open unchecked searches (2)"));
  assert.doesNotMatch(container.textContent, /Case/);
  assert.equal(container.querySelector("summary").textContent, "example.org");
  assert.ok(container.querySelector("details").textContent.includes(search.url));
  await act(async () => button("All searches (3)").click());
  assert.match(container.textContent, /Case/);
});
