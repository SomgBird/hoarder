import type { components } from "../types/api.generated";
import { InvalidResponseError, request } from "./client.ts";

export type Wanted = components["schemas"]["WantedRead"];
export type Search = components["schemas"]["SearchRead"];
type SearchWrite = components["schemas"]["SearchWrite"];
type Check = components["schemas"]["SearchCheck"];

export function isDestination(value: string) {
  if (!/^https?:\/\/[^/?#]+/i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password && !value.split("/")[2].includes("@");
  } catch {
    return false;
  }
}

function searchPath(itemId: number, id: string) {
  return `/wanted/${itemId}/searches/${encodeURIComponent(id)}`;
}

export const trackerService = {
  async list(signal?: AbortSignal) {
    const entries = await request<Wanted[]>("/wanted/", { signal });
    if (!Array.isArray(entries) || entries.some(entry => !Number.isSafeInteger(entry?.item?.id)
      || !Array.isArray(entry.searches) || entry.searches.some((search: Search) =>
        typeof search?.id !== "string" || typeof search.name !== "string" || !isDestination(search.url)
        || (search.last_checked_at !== null && !Number.isFinite(Date.parse(search.last_checked_at)))))) {
      throw new InvalidResponseError();
    }
    return entries;
  },
  add: (itemId: number) => request(`/wanted/${itemId}`, { method: "PUT", allowEmpty: true }),
  remove: (itemId: number) => request(`/wanted/${itemId}`, { method: "DELETE", allowEmpty: true }),
  save: ({ itemId, id, draft }: { itemId: number; id: string; draft: SearchWrite }) =>
    request(searchPath(itemId, id), { method: "PUT", body: JSON.stringify(draft), allowEmpty: true }),
  deleteSearch: (itemId: number, id: string) =>
    request(searchPath(itemId, id), { method: "DELETE", allowEmpty: true }),
  check: ({ itemId, id, check, signal }: { itemId: number; id: string; check: Check; signal?: AbortSignal }) =>
    request(searchPath(itemId, id) + "/check", { method: "POST", body: JSON.stringify(check), signal, allowEmpty: true }),
  async verify(itemId: number, search: Search, signal?: AbortSignal) {
    const saved = await request<Search>(searchPath(itemId, search.id), { signal });
    if (saved?.id !== search.id || saved.url !== search.url || !isDestination(saved.url)) {
      throw new Error("Destination changed. Refresh the list and review the new link.");
    }
  },
};
