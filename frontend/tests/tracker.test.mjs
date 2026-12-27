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
