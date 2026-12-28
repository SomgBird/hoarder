import "./helpers/register-source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";

const dom = new JSDOM("<!doctype html><div id='app'></div>", { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const { createRoot } = await import("react-dom/client");
const { default: Backup } = await import("../src/pages/Backup/Backup.tsx");

test("Browse shows the selected backup, preserves restore confirmation gates, and clears the cancelled file", async (t) => {
  const archive = new dom.window.File(["archive"], "old photos.zip", { type: "application/zip" });
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ path: new URL(url).pathname, method: options.method, body: options.body });
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json({
      token: "preview-token", mode: "media", app_version: "0.1.0-alpha",
      created_at: "2026-12-01T12:00:00Z", file_count: 1, size_bytes: 1024,
      missing: [], conflicts: [], removed: ["media/covers/old.png"],
    });
  });

  const container = document.getElementById("app");
  const root = createRoot(container);
  t.after(() => act(() => root.unmount()));
  await act(() => root.render(createElement(Backup)));

  const button = (label) => [...container.querySelectorAll("button")].find((control) => control.textContent === label);
  const filename = [...container.querySelectorAll('[role="status"]')]
    .find((status) => status.textContent === "No backup selected");
  assert.ok(filename);
  const picker = container.querySelector('input[type="file"]');
  const openPicker = t.mock.method(picker, "click", () => {});
  assert.equal(button("Preview backup").disabled, true);
  await act(() => button("Browse…").click());
  assert.equal(openPicker.mock.callCount(), 1);

  Object.defineProperty(picker, "files", { value: [archive] });
  await act(() => picker.dispatchEvent(new dom.window.Event("change", { bubbles: true })));
  assert.equal(filename.textContent, archive.name);
  await act(async () => button("Preview backup").click());
  assert.deepEqual(requests, [{ path: "/backups/preview", method: "POST", body: archive }]);
  assert.equal(button("Browse…").disabled, true);
  assert.equal(container.querySelector("summary").textContent, "Files that will be removed (1)");

  const [acknowledge, confirm] = container.querySelectorAll('input[type="checkbox"]');
  const restore = button("Restore");
  assert.equal(restore.disabled, true);
  await act(() => confirm.click());
  assert.equal(restore.disabled, true);
  await act(() => acknowledge.click());
  assert.equal(restore.disabled, false);

  await act(async () => button("Cancel").click());
  assert.deepEqual(requests.at(-1), { path: "/backups/preview/preview-token", method: "DELETE", body: undefined });
  assert.equal(filename.textContent, "No backup selected");
  assert.equal(button("Browse…").disabled, false);
  assert.equal(button("Preview backup").disabled, true);
});

for (const source of [1, 2, 3]) {
  test(`schema ${source} preview explains the correct Tracker effect`, async (t) => {
    t.mock.method(globalThis, "fetch", async () => Response.json({
      token: "preview-token", mode: "full", app_version: "0.2.0-alpha",
      source_schema: source, target_schema: 3, created_at: "2026-12-01T12:00:00Z",
      file_count: 1, size_bytes: 1024, missing: [], conflicts: [], removed: [],
    }));
    const container = document.getElementById("app");
    const root = createRoot(container);
    t.after(() => act(() => root.unmount()));
    await act(() => root.render(createElement(Backup)));
    const picker = container.querySelector('input[type="file"]');
    Object.defineProperty(picker, "files", { value: [new dom.window.File(["archive"], "collection.zip")] });
    await act(() => picker.dispatchEvent(new dom.window.Event("change", { bubbles: true })));
    const preview = [...container.querySelectorAll("button")].find((button) => button.textContent === "Preview backup");
    await act(async () => preview.click());
    const text = container.textContent;
    assert.ok(text.includes(source === 3 ? "Database schema 3" : `Database schema ${source} → 3`));
    assert.equal(text.includes("wanted list will be empty"), source === 1);
    assert.equal(text.includes("Restores saved searches"), source === 2);
  });
}
