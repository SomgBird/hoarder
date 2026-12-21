import type { components } from "../types/api.generated";
import { API_BASE, InvalidResponseError, request } from "./client.ts";

export type BackupPreview = components["schemas"]["Preview"];
export type BackupMode = BackupPreview["mode"];
type Confirmation = components["schemas"]["Confirmation"];
type Receipt = components["schemas"]["Receipt"];
type RestoreStatus = components["schemas"]["RestoreStatus"];
const STATUS_TIMEOUT_MS = 10_000;
export const backupModes = ["full", "media", "database"] as const satisfies readonly BackupMode[];

export const backupService = {
  async download(mode: BackupMode) {
    const result = await request<components["schemas"]["Download"]>(`/backups/export/${mode}`, { method: "POST" });
    // Let the browser stream the finished file straight to disk.
    const link = document.createElement("a");
    link.href = `${API_BASE}/backups/download/${encodeURIComponent(result.token)}`;
    link.download = result.filename;
    link.click();
    return result.filename;
  },
  async preview(file: File) {
    const result = await request<BackupPreview>("/backups/preview", {
      method: "POST", body: file, headers: { "Content-Type": "application/zip" },
    });
    if (typeof result?.token !== "string" || !result.token || !backupModes.includes(result.mode)
      || !Number.isSafeInteger(result.file_count) || !Number.isSafeInteger(result.size_bytes)
      || typeof result.app_version !== "string" || !Number.isFinite(Date.parse(result.created_at))
      || ![result.missing, result.conflicts, result.removed].every((list) =>
        Array.isArray(list) && list.every((path) => typeof path === "string"))) {
      throw new InvalidResponseError();
    }
    return result;
  },
  cancel: (token: string) => request(`/backups/preview/${encodeURIComponent(token)}`, {
    method: "DELETE", allowEmpty: true,
  }),
  restore: (confirmation: Confirmation) => request<Receipt>("/backups/restore", {
    method: "POST", body: JSON.stringify(confirmation),
  }),
  async status(token: string, signal: AbortSignal) {
    const result = await request<RestoreStatus>("/backups/status", {
      method: "POST", body: JSON.stringify({ token }), cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)]),
    });
    if (result?.state === "restored" || result?.state === "rolled_back") {
      if (result.mode && backupModes.includes(result.mode)) return { state: result.state, mode: result.mode };
    } else if (result?.mode === null && ["busy", "restart_required", "unknown"].includes(result.state)) {
      return { state: result.state, mode: null };
    }
    throw new InvalidResponseError();
  },
};
