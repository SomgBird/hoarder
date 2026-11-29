import { Button, Fieldset, Input } from "@react95/core";
import { useState, type FormEvent } from "react";
import { customPageService, type CustomPageRead, type CustomPageWrite } from "@services/customPageService";
import { PageEditorWindow } from "./PageEditorWindow";
import styles from "./PageEditor.module.css";
import { PageBlocksEditor } from "./PageBlocksEditor";
import { draftBlocks, writeBlocks, type DraftBlock } from "./itemLayout";

export function CustomPageEditor({ initialTitle, existing, onClose, onSaved }: {
  initialTitle: string; existing?: CustomPageRead; onClose: () => void; onSaved: (id: number) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [blocks, setBlocks] = useState<DraftBlock[]>(() => draftBlocks(existing?.blocks ?? []));
  const [picking, setPicking] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || picking) return;
    if (!title.trim()) { setError("Title is required."); return; }
    let entries: CustomPageWrite["blocks"];
    try {
      entries = writeBlocks(blocks).filter((block) => block.kind !== "section").map((block) => {
        const base = { id: block.id };
        if (block.kind === "link") return { ...base, kind: "link", target_kind: block.target_kind, target_id: block.target_id };
        if (block.kind === "gallery") return { ...base, kind: "gallery", entries: block.entries };
        return { ...base, kind: "text", text: block.text };
      });
    }
    catch (cause) { setError((cause as Error).message); return; }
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
      </Fieldset>
      <PageBlocksEditor blocks={blocks} onChange={setBlocks} saving={saving} onPickingChange={setPicking} />
      {error && <p className={styles.message} role="alert">{error}</p>}
      <div className={styles.actions}>
        <Button type="submit" disabled={saving || picking}>{saving ? "Saving…" : "Save custom page"}</Button>
        <Button type="button" disabled={saving} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  </PageEditorWindow>;
}
