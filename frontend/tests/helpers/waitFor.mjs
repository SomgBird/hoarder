import { act } from "react";
import { setTimeout as delay } from "node:timers/promises";

const WAIT_FOR_UI_TIMEOUT_MS = 3000;
const WAIT_FOR_UI_INTERVAL_MS = 10;

export async function waitFor(condition, description) {
  const deadline = performance.now() + WAIT_FOR_UI_TIMEOUT_MS;
  while (!condition()) {
    if (performance.now() >= deadline) throw new Error(`Timed out waiting for ${description}`);
    await act(async () => { await delay(WAIT_FOR_UI_INTERVAL_MS); });
  }
}
