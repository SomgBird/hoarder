export const API_BASE = (import.meta.env?.VITE_API_BASE ?? "http://127.0.0.1:8000").replace(/\/+$/, "");

export interface ValidationIssue {
  loc: (string | number)[];
  msg: string;
  type?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly detail: string;
  readonly errors: ValidationIssue[];
  readonly copyIds: number[];

  constructor(status: number, statusText: string, body: unknown) {
    const data = body && typeof body === "object" ? body as Record<string, unknown> : {};
    const detail = typeof data.detail === "string" ? data.detail : `Request failed: ${status} ${statusText}`;
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = typeof data.code === "string" ? data.code : undefined;
    this.detail = detail;
    this.copyIds = Array.isArray(data.copy_ids)
      ? data.copy_ids.filter((id): id is number => Number.isSafeInteger(id) && id > 0)
      : [];
    const issues = Array.isArray(data.errors) ? data.errors : Array.isArray(data.detail) ? data.detail : [];
    this.errors = issues.filter((issue): issue is ValidationIssue =>
      issue && typeof issue === "object" && Array.isArray(issue.loc) &&
      issue.loc.every((part: unknown) => typeof part === "string" || typeof part === "number") &&
      typeof issue.msg === "string",
    );
  }
}

const REQUEST_TIMEOUT_MS = 60_000;
const BACKUP_TIMEOUT_MS = 15 * 60_000;
const GENERATION_HEADER = "X-Hoarder-Generation";
let collectionGeneration: string | null = null;

export class InvalidResponseError extends Error {
  constructor(cause?: unknown) {
    super("The server returned an invalid response.", { cause });
  }
}

export function request(path: string, options: RequestInit & { allowEmpty: true }): Promise<void>;
export function request<T>(path: string, options?: RequestInit): Promise<T>;
export async function request(path: string, options: RequestInit & { allowEmpty?: boolean } = {}): Promise<unknown> {
  const { signal: caller, allowEmpty, ...init } = options;
  const headers = new Headers(init.headers);
  const isBackup = path.startsWith("/backups/");
  if (!isBackup && collectionGeneration) headers.set(GENERATION_HEADER, collectionGeneration);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const deadline = new AbortController();
  const signal = caller ? AbortSignal.any([caller, deadline.signal]) : deadline.signal;
  const timer = setTimeout(() => {
    deadline.abort(new DOMException("The request timed out.", "TimeoutError"));
  }, isBackup ? BACKUP_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(API_BASE + path, { ...init, signal, headers });
    // Keep the generation first seen by this tab. A stale draft must never follow a restore.
    if (!isBackup) collectionGeneration ??= response.headers.get(GENERATION_HEADER);
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      signal.throwIfAborted();
      throw new ApiError(response.status, response.statusText, body);
    }
    if (response.status === 204) {
      if (allowEmpty) return;
      throw new InvalidResponseError();
    }
    return await response.json();
  } catch (error) {
    // A body read may reject with AbortError even when the original cause was a timeout.
    signal.throwIfAborted();
    if (error instanceof SyntaxError) throw new InvalidResponseError(error);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
