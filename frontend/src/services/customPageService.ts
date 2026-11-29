import type { components } from "../types/api.generated";
import { request } from "./client";

export type CustomPageRead = components["schemas"]["CustomPageRead"];
export type CustomPageSummary = components["schemas"]["CustomPageSummary"];
export type CustomPageCreate = components["schemas"]["CustomPageCreate"];
export type CustomPageWrite = components["schemas"]["CustomPageWrite"];
export type PageLink = components["schemas"]["PageLinkBlockRead"];

export const customPageService = {
  list: (signal?: AbortSignal) => request<CustomPageSummary[]>("/custom-pages/", { signal }),
  get: (id: number, signal?: AbortSignal) => request<CustomPageRead>(`/custom-pages/${id}`, { signal }),
  create: (page: CustomPageCreate) =>
    request<CustomPageRead>("/custom-pages/", { method: "POST", body: JSON.stringify(page) }),
  update: (id: number, page: CustomPageWrite) =>
    request<CustomPageRead>(`/custom-pages/${id}`, { method: "PUT", body: JSON.stringify(page) }),
};
