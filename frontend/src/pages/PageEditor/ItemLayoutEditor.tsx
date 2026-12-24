import { useRef, useState } from "react";
import type { ItemRead } from "@types";
import ItemView from "@components/Explorer/explorer_pages/ItemPage/ItemView";
import { SelectField } from "@components/SelectField/SelectField";
import { PageBlocksEditor } from "./PageBlocksEditor";
import { PAGE_THEMES, previewLayout, type DraftItemLayout, type LayoutColumn, type DraftBlock } from "./itemLayout";
import styles from "./PageEditorWorkspace/PageEditorWorkspace.module.css";

export function ItemLayoutEditor({ layout, onChange, item, disabled, onPickingChange, active }: {
  layout: DraftItemLayout; onChange: (layout: DraftItemLayout) => void; item?: ItemRead;
  disabled: boolean; onPickingChange: (picking: boolean) => void; active: boolean;
}) {
  const [picking, setPicking] = useState<LayoutColumn | null>(null);
  const columns = useRef<HTMLDivElement>(null);
  function updateColumn(column: LayoutColumn, blocks: DraftBlock[]) {
    const other = layout.blocks.filter((block) => block.column !== column);
    const updated = blocks.map((block) => ({ ...block, column }));
    onChange({ ...layout, blocks: column === "main" ? [...updated, ...other] : [...other, ...updated] });
  }
  function moveColumn(id: string) {
    const block = layout.blocks.find((block) => block.id === id);
    if (!block) return;
    const column = block.column === "main" ? "sidebar" : "main";
    onChange({ ...layout, blocks: [...layout.blocks.filter((block) => block.id !== id), { ...block, column }] });
    // Moving between lists remounts the controls; keep the keyboard on the moved block.
    window.requestAnimationFrame(() => columns.current?.querySelector<HTMLElement>(`[data-block-id="${id}"]`)?.focus());
  }
  return <>
    <label className={styles.field} htmlFor="item-page-theme">Page theme
      <SelectField id="item-page-theme" value={layout.theme} disabled={disabled}
        onChange={(event) => onChange({ ...layout, theme: event.target.value as DraftItemLayout["theme"] })}>
        {Object.entries(PAGE_THEMES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
    </label>
    <p>Move sections and add your own blocks in either column. Use Move up or Move down, or focus a block and press Alt+Up or Alt+Down. Built-in sections always show the current catalog details.</p>
    <div ref={columns} className={styles.columns}>
      {(["main", "sidebar"] as const).map((column) => <section key={column} aria-label={`${column === "main" ? "Main" : "Side"} column layout`}>
        <h2>{column === "main" ? "Main column" : "Side column"}</h2>
        <PageBlocksEditor label={`${column} column blocks`} blocks={layout.blocks.filter((block) => block.column === column)}
          onChange={(blocks) => updateColumn(column, blocks)} saving={disabled || (picking !== null && picking !== column)}
          onPickingChange={(open) => { setPicking(open ? column : null); onPickingChange(open); }}
          onMoveColumn={moveColumn} />
      </section>)}
    </div>
    <section aria-label="Item page preview">
      <h2>Preview</h2>
      <p>The preview uses saved catalog details. Links stay on this preview while you edit.</p>
      {item && active ? <div className={styles.layoutPreview} onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest("a")) event.preventDefault();
      }}><ItemView item={item} layout={previewLayout(layout)} /></div>
        : !item && <p>Create the item to preview its catalog details here.</p>}
    </section>
  </>;
}
