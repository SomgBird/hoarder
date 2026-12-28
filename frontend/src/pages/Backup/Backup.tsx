import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Fieldset, Frame, RadioButton, TitleBar } from "@react95/core";
import { Diskcopy1 } from "@react95/icons";
import { HelpButton } from "@components/HelpButton/HelpButton";
import { backupModes, backupService, type BackupMode, type BackupPreview } from "@services/backupService";
import { ApiError } from "@services/client";
import styles from "./Backup.module.css";

const labels = { full: "Full collection", media: "Media only", database: "Database only" };
const effects = {
  full: "Replace all records and managed media together.",
  media: "Replace all managed media. Keep the current database.",
  database: "Replace all records, layouts and page themes. Keep current media files.",
};
const PENDING_RESTORE = "hoarder.pendingRestore";
// Survives navigation away from Backup, but clears when a reload drops stale collection data.
let submittedInThisDocument: string | null = null;
const restoreAdvice = {
  busy: "The server is still busy. Wait for the operation to finish, then check again.",
  restart_required: "Recovery is incomplete. Close any open collection files, restart the server, then check again.",
  unknown: "No matching restore result was found. Check the collection before starting another restore.",
  unavailable: "Cannot check the restore yet. Reconnect to the server and check again.",
};

type PendingRestore = { token: string; issue?: keyof typeof restoreAdvice };

function readPendingRestore(): PendingRestore | null {
  const token = window.sessionStorage.getItem(PENDING_RESTORE);
  return token ? { token } : null;
}

function clearPendingRestore(token: string) {
  if (submittedInThisDocument === token) submittedInThisDocument = null;
  if (window.sessionStorage.getItem(PENDING_RESTORE) === token) window.sessionStorage.removeItem(PENDING_RESTORE);
}

function Differences({ label, files }: { label: string; files: string[] }) {
  if (!files.length) return null;
  return <details>
    <summary>{label} ({files.length})</summary>
    <ul>{files.map((path) => <li key={path}>{path}</li>)}</ul>
  </details>;
}

function Review({ preview }: { preview: BackupPreview }) {
  return <Frame className={styles.review} bgColor="$inputBackground" boxShadow="$in">
    <strong>{labels[preview.mode]} · Compatible backup</strong>
    <p>{new Date(preview.created_at).toLocaleString()} · Hoarder {preview.app_version}</p>
    {preview.source_schema != null && <p>Database schema {preview.source_schema}
      {preview.source_schema !== preview.target_schema && ` → ${preview.target_schema}`}
      {preview.source_schema === 1 && " · The wanted list will be empty."}
      {preview.source_schema === 2 && " · Restores saved searches and check times from this backup."}</p>}
    <p>{preview.file_count} {preview.file_count === 1 ? "file" : "files"} · {preview.size_bytes.toLocaleString()} bytes</p>
    <p><strong>{effects[preview.mode]}</strong> Existing data in the replaced parts will be lost.</p>
    <Differences label="Missing photos after restore" files={preview.missing} />
    <Differences label="Different or unverified contents" files={preview.conflicts} />
    <Differences label="Files that will be removed" files={preview.removed} />
  </Frame>;
}

export default function Backup() {
  const [mode, setMode] = useState<BackupMode>("full");
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [acknowledge, setAcknowledge] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(readPendingRestore);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const checking = !!pending && !pending.issue;
  const alert = pending?.issue ? restoreAdvice[pending.issue] : error;
  const picker = useRef<HTMLInputElement>(null);
  const needsReview = preview && preview.mode !== "full"
    && !!(preview.conflicts.length || preview.missing.length || preview.removed.length);

  useEffect(() => {
    if (!pending || pending.issue) return;
    const { token } = pending;
    const check = new AbortController();
    backupService.status(token, check.signal).then(({ state, mode }) => {
      if (check.signal.aborted) return;
      if (state === "restored") {
        if (submittedInThisDocument === token) {
          window.location.reload();
          return;
        }
        setStatus(`${labels[mode]} restored. Reload any other open Hoarder tabs.`);
      } else if (state === "rolled_back") {
        setError(`${labels[mode]} restore was rolled back. Hoarder recovered the previous collection. `
          + "Close any open collection files and preview the backup again to retry.");
      } else {
        setPending({ token, issue: state });
        return;
      }
      clearPendingRestore(token);
      setPending(null);
    }).catch(() => {
      if (!check.signal.aborted) setPending({ token, issue: "unavailable" });
    });
    return () => check.abort();
  }, [pending]);

  function dismissUnknown() {
    if (pending?.issue !== "unknown") return;
    clearPendingRestore(pending.token);
    setPending(null);
  }

  async function run(message: string, action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setStatus(message);
    try {
      await action();
    } catch (failure) {
      setStatus("");
      setError(failure instanceof ApiError ? failure.detail : "Connection interrupted. Reload to check the result.");
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    const filename = await backupService.download(mode);
    setStatus(`Download requested for ${filename}. Check your browser’s downloads.`);
  }

  async function inspect() {
    if (!file) return;
    setPreview(await backupService.preview(file));
    setConfirmed(false);
    setAcknowledge(false);
    setStatus("Review the replacement details. Nothing has changed yet.");
  }

  async function cancel() {
    if (!preview) return;
    await backupService.cancel(preview.token);
    setPreview(null);
    setFile(null);
    if (picker.current) picker.current.value = "";
    setStatus("Preview cancelled.");
  }

  async function restore() {
    if (!preview || !confirmed || (needsReview && !acknowledge)) return;
    window.sessionStorage.setItem(PENDING_RESTORE, preview.token);
    submittedInThisDocument = preview.token;
    try {
      await backupService.restore({ token: preview.token, acknowledge });
    } catch (failure) {
      setPreview(null);
      if (failure instanceof ApiError && (failure.status === 409 || failure.code === "backup_space"
        || failure.code === "invalid_backup")) {
        clearPendingRestore(preview.token);
        throw failure;
      }
      setPending({ token: preview.token });
      setStatus("");
      return;
    }
    // Navigation can unmount this screen while the restore is still running.
    if (picker.current) window.location.reload();
  }

  return (
    <Frame className={styles.window} bgColor="$material" boxShadow="$out" padding="$3">
      <TitleBar title="Backup and restore" icon={<Diskcopy1 variant="16x16_4" />}>
        <TitleBar.OptionsBox><HelpButton topic="backup" /></TitleBar.OptionsBox>
      </TitleBar>
      <div className={styles.body} aria-busy={busy || checking}>
        <Fieldset legend="Save a backup" className={styles.group} disabled={busy || !!pending || !!preview}>
          <div className={styles.scopes}>
            {backupModes.map((value) => <RadioButton key={value} name="scope" value={value}
              className={styles.scope} checked={mode === value} onChange={() => setMode(value)}>
              {labels[value]}
            </RadioButton>)}
          </div>
          <p>{mode === "full" ? "All records, layouts, page themes and managed media."
            : mode === "media" ? "Originals, icons and photos only. No records."
            : "All records, layouts, page themes and photo references. No media files."}</p>
          <p>Browser wallpaper, colors and table columns stay in this browser.</p>
          <Button onClick={() => run("Preparing backup…", download)}>Download backup</Button>
        </Fieldset>
        <Fieldset legend="Restore from a file" className={styles.group} disabled={busy || !!pending}>
          <p>Choose a trusted Hoarder ZIP. Preview it before replacing any data.</p>
          <div className={styles.fileRow}>
            <Frame className={styles.filename} bgColor="$inputBackground" boxShadow="$in" role="status">
              {file?.name || "No backup selected"}
            </Frame>
            <Button type="button" disabled={!!preview} onClick={() => picker.current?.click()}>Browse…</Button>
          </div>
          <input ref={picker} hidden type="file" accept=".zip,application/zip"
            disabled={!!preview} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          {preview ? <>
            <Review preview={preview} />
            {needsReview && <Checkbox className={styles.confirmation} checked={acknowledge}
              onChange={(event) => setAcknowledge(event.target.checked)}>
              I accept the listed differences. Photos may be missing or incorrect.
            </Checkbox>}
            <Checkbox className={styles.confirmation} checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}>
              I saved my edits in all tabs and want to replace the data shown above.
            </Checkbox>
            <div className={styles.actions}>
              <Button disabled={!confirmed || (needsReview && !acknowledge)}
                onClick={() => run("Restoring collection…", restore)}>Restore</Button>
              <Button onClick={() => run("Cancelling…", cancel)}>Cancel</Button>
            </div>
          </> : <Button disabled={!file} onClick={() => run("Checking backup…", inspect)}>Preview backup</Button>}
        </Fieldset>
        <Frame className={styles.status} boxShadow="$in" role={alert ? "alert" : "status"}>
          {checking ? "Checking restore status…" : alert || status || "Ready"}
        </Frame>
        {pending?.issue && <div className={styles.actions}>
          <Button onClick={() => setPending({ token: pending.token })}>Check restore status</Button>
          {pending.issue === "unknown" && <Button onClick={dismissUnknown}>Dismiss</Button>}
        </div>}
      </div>
    </Frame>
  );
}
