import assert from "node:assert/strict";
import { test } from "node:test";
import { formatEditorStatus, formatSaveError } from "../src/pages/PageEditor/PageEditorWorkspace/itemSaveStatus.ts";

test("editor distinguishes creating, generating, retrying and finishing a partial save", () => {
  assert.deepEqual(formatEditorStatus({ status: "creating" }), { saveLabel: "Creating...", statusText: "Creating..." });
  assert.deepEqual(formatEditorStatus({ status: "uploading", uploadKind: "icon", generateIconFromCover: true }),
    { saveLabel: "Generating icon...", statusText: "Generating icon..." });
  const partial = { status: "idle", hasCheckpoint: true };
  assert.equal(formatEditorStatus({ ...partial, hasPendingImages: true }).saveLabel, "Retry image save");
  assert.equal(formatEditorStatus(partial).saveLabel, "Finish");
  assert.equal(formatSaveError({ ...partial, message: "Too large." }),
    "Item created, but an image could not be saved. Choose another image or retry. Too large.");
});
