import { Button, Fieldset, Input } from "@react95/core";
import { useRef, useState, type FormEvent } from "react";
import { customPageService, type CustomPageRead, type CustomPageWrite } from "@services/customPageService";
import { ArticleImagePicker } from "./ArticleImagePicker";
import { GalleryEntryList, type DraftImage } from "./GalleryEntryList";
import { PageLinkPicker, type PageTarget } from "./PageLinkPicker";
import { PageEditorWindow } from "./PageEditorWindow";
import styles from "./PageEditor.module.css";
import fields from "./PageEditorWorkspace/PageEditorWorkspace.module.css";

type DraftBlock =
  | { id: string; kind: "text"; text: string }
  | { id: string; kind: "gallery"; entries: DraftImage[] }
  | { id: string; kind: "link"; target: PageTarget | null };

export function CustomPageEditor({ initialTitle, existing, onClose, onSaved }: {
  initialTitle: string; existing?: CustomPageRead; onClose: () => void; onSaved: (id: number) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [blocks, setBlocks] = useState<DraftBlock[]>(() => existing?.blocks.map((block) => {
    if (block.kind === "gallery") return { ...block, entries: block.entries.map((entry) => ({ ...entry, key: crypto.randomUUID() })) };
    if (block.kind === "link") return { id: block.id, kind: "link", target: { kind: block.target_kind, id: block.target_id, title: block.target_title } };
    return block;
  }) ?? []);
  const [picker, setPicker] = useState<string | null>(null);
  const [requestId] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const addText = useRef<HTMLButtonElement>(null);

  function change(updated: DraftBlock) {
    setBlocks((previous) => previous.map((block) => block.id === updated.id ? updated : block));
  }
  function focusBlock(id: string) {
    window.requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-block-id="${id}"]`)?.focus());
  }
  function add(kind: DraftBlock["kind"]) {
    const id = crypto.randomUUID();
    const block: DraftBlock = kind === "text" ? { id, kind, text: "" }
      : kind === "gallery" ? { id, kind, entries: [] } : { id, kind, target: null };
    setBlocks((previous) => [...previous, block]);
    focusBlock(id);
  }
  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= blocks.length) return;
    const ordered = [...blocks];
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
    setBlocks(ordered);
    setAnnouncement(`Block moved to position ${next + 1} of ${blocks.length}.`);
    focusBlock(blocks[index].id);
  }
  function closePicker(id: string) {
    setPicker(null);
    focusBlock(id);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || picker) return;
    if (!title.trim()) { setError("Title is required."); return; }
    const entries: CustomPageWrite["blocks"] = [];
    for (const [index, block] of blocks.entries()) {
      if (block.kind === "link") {
        if (!block.target) { setError(`Choose a target for link block ${index + 1}, or remove it.`); return; }
        entries.push({ id: block.id, kind: "link", target_kind: block.target.kind, target_id: block.target.id });
      } else if (block.kind === "gallery") {
        if (!block.entries.length) { setError(`Add an image to gallery block ${index + 1}, or remove it.`); return; }
        entries.push({ id: block.id, kind: "gallery", entries: block.entries.map(({ path, caption }) => ({ path, caption })) });
      } else entries.push(block);
    }
    setSaving(true);
    setError("");
    const payload = { title: title.trim(), blocks: entries };
    try {
      const saved = existing ? await customPageService.update(existing.id, payload)
        : await customPageService.create({ ...payload, request_id: requestId });
      onSaved(saved.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save custom page.");
      setSaving(false);
    }
  }

  return <PageEditorWindow editing={!!existing} onClose={onClose} busy={saving}>
    <form onSubmit={save}>
      <Fieldset legend="Custom page" className={styles.articleFields} disabled={saving}>
        <label htmlFor="custom-page-title">Title</label>
        <Input id="custom-page-title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <p>Add blocks to build your exhibit. Use Move up and Move down, or focus a block and press Alt+Up or Alt+Down.</p>
        <div className={fields.inline_actions}>
          <Button type="button" ref={addText} disabled={picker !== null} onClick={() => add("text")}>Add text</Button>
          <Button type="button" disabled={picker !== null} onClick={() => add("gallery")}>Add gallery</Button>
          <Button type="button" disabled={picker !== null} onClick={() => add("link")}>Add link</Button>
        </div>
      </Fieldset>
      <ol ref={list} aria-label="Page blocks" className={styles.pageBlocks}>
        {blocks.map((block, index) => <li key={block.id}>
          <Fieldset legend={`${index + 1}. ${block.kind === "text" ? "Text" : block.kind === "gallery" ? "Gallery" : "Link"}`}
            className={styles.articleFields} disabled={saving || (picker !== null && picker !== block.id)}>
            <div tabIndex={0} data-block-id={block.id} role="group" aria-label={`Block ${index + 1}: ${block.kind}`}
              className={styles.blockControls} onKeyDown={(event) => {
                if (event.target === event.currentTarget && event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown") && !picker && !saving) {
                  event.preventDefault(); move(index, event.key === "ArrowUp" ? -1 : 1);
                }
              }}>
              <Button type="button" aria-label={`Move block ${index + 1} up`} disabled={!!picker || index === 0} onClick={() => move(index, -1)}>Move up</Button>
              <Button type="button" aria-label={`Move block ${index + 1} down`} disabled={!!picker || index === blocks.length - 1} onClick={() => move(index, 1)}>Move down</Button>
              <Button type="button" aria-label={`Remove block ${index + 1}`} disabled={!!picker} onClick={() => {
                setBlocks((previous) => previous.filter(({ id }) => id !== block.id));
                setAnnouncement(`Block ${index + 1} removed.`);
                const adjacent = blocks[index + 1] ?? blocks[index - 1];
                if (adjacent) focusBlock(adjacent.id); else addText.current?.focus();
              }}>Remove block</Button>
            </div>
            {block.kind === "text" && <>
              <label htmlFor={`text-${block.id}`}>Text</label>
              <textarea id={`text-${block.id}`} className={fields.textarea} rows={5} value={block.text}
                onChange={(event) => change({ ...block, text: event.target.value })} />
            </>}
            {block.kind === "gallery" && <>
              <Button type="button" aria-expanded={picker === block.id} onClick={() => setPicker(picker === block.id ? null : block.id)}>Add images…</Button>
              {picker === block.id && <ArticleImagePicker onCancel={() => closePicker(block.id)} onChoose={(paths) => {
                change({ ...block, entries: [...block.entries, ...paths.map((path) => ({ path, caption: "", key: crypto.randomUUID() }))] });
                closePicker(block.id);
              }} />}
              <GalleryEntryList gallery={block.entries} onChange={(entries) => change({ ...block, entries })} />
            </>}
            {block.kind === "link" && <>
              {block.target && <p>Linked {block.target.kind}: {block.target.title ?? "Unavailable record"} (#{block.target.id})</p>}
              {picker === block.id ? <PageLinkPicker onCancel={() => closePicker(block.id)} onChoose={(target) => {
                change({ ...block, target }); closePicker(block.id);
              }} /> : <Button type="button" onClick={() => setPicker(block.id)}>{block.target ? "Change link…" : "Choose link…"}</Button>}
            </>}
          </Fieldset>
        </li>)}
      </ol>
      <p className={styles.blockStatus} role="status">{announcement}</p>
      {error && <p className={styles.message} role="alert">{error}</p>}
      <div className={styles.actions}>
        <Button type="submit" disabled={saving || picker !== null}>{saving ? "Saving…" : "Save custom page"}</Button>
        <Button type="button" disabled={saving} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </PageEditorWindow>;
}
