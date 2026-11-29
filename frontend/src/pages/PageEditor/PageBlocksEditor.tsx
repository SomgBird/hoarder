import { Button, Fieldset } from "@react95/core";
import { useRef, useState } from "react";
import { ArticleImagePicker } from "./ArticleImagePicker";
import { GalleryEntryList } from "./GalleryEntryList";
import { PageLinkPicker } from "./PageLinkPicker";
import { SECTION_LABELS, type DraftBlock } from "./itemLayout";
import styles from "./PageEditor.module.css";
import fields from "./PageEditorWorkspace/PageEditorWorkspace.module.css";

export function PageBlocksEditor({ blocks, onChange, saving = false, onPickingChange, label = "Page blocks", onMoveColumn }: {
  blocks: DraftBlock[]; onChange: (blocks: DraftBlock[]) => void; saving?: boolean;
  onPickingChange?: (picking: boolean) => void; label?: string; onMoveColumn?: (id: string) => void;
}) {
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  const picker = openPicker;
  function setPicker(id: string | null) { setOpenPicker(id); onPickingChange?.(id !== null); }
  const [announcement, setAnnouncement] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const addText = useRef<HTMLButtonElement>(null);
  function change(updated: DraftBlock) {
    onChange(blocks.map((block) => block.id === updated.id ? updated : block));
  }
  function focusBlock(id: string) {
    window.requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-block-id="${id}"]`)?.focus());
  }
  function add(kind: "text" | "gallery" | "link") {
    const id = crypto.randomUUID();
    const block: DraftBlock = kind === "text" ? { id, kind, text: "" }
      : kind === "gallery" ? { id, kind, entries: [] } : { id, kind, target: null };
    onChange([...blocks, block]);
    focusBlock(id);
  }
  function move(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= blocks.length) return;
    const ordered = [...blocks];
    [ordered[index], ordered[next]] = [ordered[next], ordered[index]];
    onChange(ordered);
    setAnnouncement(`Block moved to position ${next + 1} of ${blocks.length}.`);
    focusBlock(blocks[index].id);
  }
  function closePicker(id: string) {
    setPicker(null);
    focusBlock(id);
  }
  return <>
    <div className={fields.inline_actions}>
      <Button type="button" ref={addText} disabled={saving || picker !== null} onClick={() => add("text")}>Add text</Button>
      <Button type="button" disabled={saving || picker !== null} onClick={() => add("gallery")}>Add gallery</Button>
      <Button type="button" disabled={saving || picker !== null} onClick={() => add("link")}>Add link</Button>
    </div>
      <ol ref={list} aria-label={label} className={styles.pageBlocks}>
        {blocks.map((block, index) => <li key={block.id}>
          <Fieldset legend={`${index + 1}. ${block.kind === "text" ? "Text" : block.kind === "gallery" ? "Gallery" : block.kind === "section" ? SECTION_LABELS[block.section] : "Link"}`}
            className={styles.articleFields} disabled={saving || (picker !== null && picker !== block.id)}>
            <div tabIndex={0} data-block-id={block.id} role="group" aria-label={`Block ${index + 1}: ${block.kind}`}
              className={styles.blockControls} onKeyDown={(event) => {
                if (event.target === event.currentTarget && event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown") && !picker && !saving) {
                  event.preventDefault(); move(index, event.key === "ArrowUp" ? -1 : 1);
                }
              }}>
              <Button type="button" aria-label={`Move block ${index + 1} up`} disabled={!!picker || index === 0} onClick={() => move(index, -1)}>Move up</Button>
              <Button type="button" aria-label={`Move block ${index + 1} down`} disabled={!!picker || index === blocks.length - 1} onClick={() => move(index, 1)}>Move down</Button>
              <Button type="button" aria-label={`Remove block ${index + 1}`} disabled={!!picker || block.kind === "section"} onClick={() => {
                onChange(blocks.filter(({ id }) => id !== block.id));
                setAnnouncement(`Block ${index + 1} removed.`);
                const adjacent = blocks[index + 1] ?? blocks[index - 1];
                if (adjacent) focusBlock(adjacent.id); else addText.current?.focus();
              }}>Remove block</Button>
            </div>
            {onMoveColumn && <Button type="button" disabled={!!picker} onClick={() => onMoveColumn(block.id)}>
              Move to {block.column === "sidebar" ? "main column" : "side column"}
            </Button>}
            {block.kind === "section" && <p>Live catalog section. Its contents follow the item.</p>}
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
  </>;
}
