import type { ItemRead, ItemCreate, ItemUpdate, ItemListPage, ItemOrdering, ItemFilters } from '../types/item.ts';
import type { ItemType } from '../types/itemTypes.ts';
import type { CopyWithPhotosWrite, OwnedCopyCreate, OwnedCopyWrite } from '../types/item.ts';
import { InvalidResponseError, request } from './client.ts'

const PATH = "/items";

interface ListOptions {
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
  ordering?: ItemOrdering;
  itemType?: ItemType;
  query?: string;
  filters?: ItemFilters;
}

async function requestItem(path: string, { expectedId, ...options }: RequestInit & { expectedId?: number }) {
  const item = await request<ItemRead>(path, options);
  if (!Number.isSafeInteger(item?.id) || item.id <= 0 || (expectedId !== undefined && item.id !== expectedId)) {
    throw new InvalidResponseError();
  }
  return item;
}

export const itemService = {
  list({ offset = 0, limit = 20, signal, ordering, itemType, query, filters }: ListOptions = {}) {
    const params = new URLSearchParams({ offset: String(offset), limit: String(limit) });
    if (ordering) {
      params.set("sort_by", ordering.sortBy);
      params.set("sort_direction", ordering.direction);
    }
    if (itemType) params.set("item_type", itemType);
    if (query?.trim()) params.set("q", query.trim());
    for (const [key, value] of Object.entries(filters ?? {})) {
      if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
    }
    return request<ItemListPage>(`${PATH}/itemlist?${params}`, { signal });
  },

  get: (id: number, signal?: AbortSignal) => requestItem(`${PATH}/${id}`, { expectedId: id, signal }),

  create: (data: ItemCreate) =>
    requestItem(`${PATH}/`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: number, data: ItemUpdate) =>
    requestItem(`${PATH}/${id}`, {
      expectedId: id,
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  delete: (id: number) =>
    request(`${PATH}/${id}`, { method: "DELETE", allowEmpty: true }),

  addCopy: (itemId: number, data: OwnedCopyCreate) =>
    requestItem(`${PATH}/${itemId}/copies`, { expectedId: itemId, method: "POST", body: JSON.stringify(data) }),

  updateCopy: (itemId: number, copyId: number, data: OwnedCopyWrite) =>
    requestItem(`${PATH}/${itemId}/copies/${copyId}`, { expectedId: itemId, method: "PUT", body: JSON.stringify(data) }),

  removeCopy: (itemId: number, copyId: number) =>
    requestItem(`${PATH}/${itemId}/copies/${copyId}`, { expectedId: itemId, method: "DELETE" }),

  saveCopyWithPhotos: (itemId: number, draft: CopyWithPhotosWrite, files: File[]) => {
    const form = new FormData();
    form.append("draft", JSON.stringify(draft));
    for (const file of files) form.append("files", file);
    return requestItem(`${PATH}/${itemId}/copies/with-photos`, { expectedId: itemId, method: "POST", body: form });
  },

  uploadCover: (id: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return requestItem(`${PATH}/${id}/cover`, {
      expectedId: id,
      method: "POST",
      body: form,
    });
  },
  uploadIcon: (id: number, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return requestItem(`${PATH}/${id}/icon`, { expectedId: id, method: "POST", body: form });
  },
  generateIconFromCover: (id: number) =>
    requestItem(`${PATH}/${id}/icon/from-cover`, { expectedId: id, method: "POST" }),
};
