import { Button, Input } from "@react95/core";
import { useEffect, useState } from "react";
import { coverUrl } from "@services";
import { mediaService } from "@services/mediaService";
import type { MediaFileRead } from "@types";
import styles from "./ArticleGallery.module.css";

export function ArticleImagePicker({ onChoose, onCancel }: {
  onChoose: (files: MediaFileRead[]) => void;
  onCancel: () => void;
}) {
  const [result, setResult] = useState<{ files?: MediaFileRead[]; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    mediaService.list(controller.signal).then((files) => {
      if (!controller.signal.aborted) setResult({ files });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : "Could not load images." });
    });
    return () => controller.abort();
  }, [attempt]);
  const label = (file: MediaFileRead) => [file.relative_path, ...file.copy_photos.map((photo) =>
    `${photo.name ?? ""} Copy #${photo.copy_id} ${photo.description ?? ""}`)].join(" · ");
  const matches = result?.files?.filter((file) => label(file).toLocaleLowerCase().includes(query.toLocaleLowerCase()));

  return <div className={styles.picker}>
    <label htmlFor="gallery-image-search">Find collection images</label>
    <Input id="gallery-image-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} />
    {!result && <p role="status">Loading images…</p>}
    {result?.error && <p role="alert">{result.error} <Button type="button"
      onClick={() => { setResult(undefined); setAttempt((n) => n + 1); }}>Retry</Button></p>}
    {matches?.length === 0 && <p role="status">{result?.files?.length ? "No matching images." : "No collection images yet. Add photos in Copy Editor first."}</p>}
    {!!matches?.length && <ul className={styles.choices} aria-label="Collection images">
      {matches.map((file) => <li key={file.path}>
        <label>
          <input type="checkbox" checked={selected.includes(file.path)} onChange={(event) => setSelected((paths) =>
            event.target.checked ? [...paths, file.path] : paths.filter((path) => path !== file.path))} />
          <img src={coverUrl(file.path) ?? undefined} alt="" loading="lazy" />
          <span>{label(file)}</span>
        </label>
      </li>)}
    </ul>}
    <div className={styles.actions}>
      <Button type="button" disabled={!selected.length} onClick={() => onChoose(selected.flatMap((path) =>
        result?.files?.find((file) => file.path === path) ?? []))}>Add selected images ({selected.length})</Button>
      <Button type="button" onClick={onCancel}>Cancel image selection</Button>
    </div>
  </div>;
}
