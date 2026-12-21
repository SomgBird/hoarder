import { useEffect, useRef, useState } from "react";
import { Button, Frame, TitleBar } from "@react95/core";
import { Diskcopy1 } from "@react95/icons";
import { HelpButton } from "@components/HelpButton/HelpButton";
import { backupService, type BackupMode, type BackupPreview } from "@services/backupService";
import { ApiError } from "@services/client";
import styles from "./Backup.module.css";

const modes = ["full", "media", "database"] as const;
const labels = { full: "Full collection", media: "Media only", database: "Database only" };
const effects = {
  full: "Replace all records and managed media together.",
  media: "Replace all managed media. Keep the current database.",
  database: "Replace all records, layouts and page themes. Keep current media files.",
};
const PENDING_RESTORE = "hoarder.pendingRestore";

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
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const needsReview = preview && preview.mode !== "full"
    && !!(preview.conflicts.length || preview.missing.length || preview.removed.length);

  useEffect(() => {
    const pending = window.sessionStorage.getItem(PENDING_RESTORE);
    if (!pending) return;
    let active = true;
    backupService.last().then((last) => {
      if (!active) return;
      if (last?.token === pending) {
        setStatus(`${labels[last.mode]} restored. Reload any other open Hoarder tabs.`);
      } else {
        setError("Restore could not be confirmed. Check the collection before trying again.");
      }
      window.sessionStorage.removeItem(PENDING_RESTORE);
    }).catch(() => {
      if (active) setError("Cannot check restore status yet. Reload this page to check again.");
    });
    return () => { active = false; };
  }, []);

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
    try {
      await backupService.restore({ token: preview.token, acknowledge });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        window.sessionStorage.removeItem(PENDING_RESTORE);
        setPreview(null);
      }
      throw failure;
    }
    // Navigation can unmount this screen while the restore is still running.
    if (picker.current) window.location.reload();
  }

  return (
    <Frame className={styles.window} bgColor="$material" boxShadow="$out" padding="$3">
      <TitleBar title="Backup and restore" icon={<Diskcopy1 variant="16x16_4" />}>
        <TitleBar.OptionsBox><HelpButton topic="backup" /></TitleBar.OptionsBox>
      </TitleBar>
      <div className={styles.body} aria-busy={busy}>
        <fieldset disabled={busy || !!preview}>
          <legend>Save a backup</legend>
          {modes.map((value) => <label key={value}>
            <input type="radio" name="scope" checked={mode === value} onChange={() => setMode(value)} />
            {labels[value]}
          </label>)}
          <p>{mode === "full" ? "All records, layouts, page themes and managed media."
            : mode === "media" ? "Originals, icons and photos only. No records."
            : "All records, layouts, page themes and photo references. No media files."}</p>
          <p>Browser wallpaper, colors and table columns stay in this browser.</p>
          <Button onClick={() => run("Preparing backup…", download)}>Download backup</Button>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Restore from a file</legend>
          <p>Choose a trusted Hoarder ZIP. Preview it before replacing any data.</p>
          <input ref={picker} type="file" aria-label="Backup file" accept=".zip,application/zip"
            disabled={!!preview} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          {preview ? <>
            <Review preview={preview} />
            {needsReview && <label>
              <input type="checkbox" checked={acknowledge} onChange={(event) => setAcknowledge(event.target.checked)} />
              I accept the listed differences. Photos may be missing or incorrect.
            </label>}
            <label>
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              I saved my edits in all tabs and want to replace the data shown above.
            </label>
            <div className={styles.actions}>
              <Button disabled={!confirmed || (needsReview && !acknowledge)}
                onClick={() => run("Restoring collection…", restore)}>Restore</Button>
              <Button onClick={() => run("Cancelling…", cancel)}>Cancel</Button>
            </div>
          </> : <Button disabled={!file} onClick={() => run("Checking backup…", inspect)}>Preview backup</Button>}
        </fieldset>
        <Frame className={styles.status} boxShadow="$in" role={error ? "alert" : "status"}>
          {error || status || "Ready"}
        </Frame>
      </div>
    </Frame>
  );
}
