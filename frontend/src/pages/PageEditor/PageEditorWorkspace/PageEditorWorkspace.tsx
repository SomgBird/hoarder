import { Button, Checkbox, Frame } from "@react95/core";
import { FilePen, Save } from "@react95/icons";
import { ITEM_TYPE_LABELS, type ItemRead } from "@types";
import { PageEditorWindow } from "../PageEditorWindow";
import { EditorPanel, EditorTabs } from "./EditorTabs";
import { Box } from "./FormControls";
import { ImageUpload } from "./ImageUpload";
import { ItemLayoutEditor } from "../ItemLayoutEditor";
import { ReferenceContext } from "./referenceData";
import { EditionEditor } from "./EditionEditor";
import { EditionLists, EditionPicker, ItemMetadataPanels } from "./ItemMetadataPanels";
import { useItemEditor, type ItemEditorSource } from "./useItemEditor";
import styles from "./PageEditorWorkspace.module.css";

type PageEditorWorkspaceProps = ItemEditorSource & {
  onClose: () => void;
  onSaved?: (item: ItemRead) => void;
};

export function PageEditorWorkspace({ onClose, onSaved, ...source }: PageEditorWorkspaceProps) {
  const { existingItem } = source;
  const editor = useItemEditor(source, onSaved);
  const {
    active, setActive, format, references, edition, setEdition, gba, partIssue, metadata, layout, setLayout, setLayoutChanged, layoutPicking, setLayoutPicking,
    savedItem, imageItem, coverFile, coverError, setCoverFile, setCoverError,
    iconFile, iconError, setIconFile, setIconError, hasCover, generateIconFromCover, setAutoGenerateIcon,
    error, validationErrors, locked, busy, save, saveLabel, statusText,
  } = editor;
  const release = editor.releases[editor.selected];
  const typeName = metadata.itemType ? ITEM_TYPE_LABELS[metadata.itemType] : "Item";

  return <ReferenceContext.Provider value={references}>
    <PageEditorWindow className={styles.workspace} onClose={onClose} busy={busy} editing={!!existingItem}>
      <header className={styles.identity}>
        <FilePen variant="32x32_4" aria-hidden="true" />
        <div><h1>{String(metadata.titles[0]?.title_text ?? "") || "Untitled item"}</h1>
          <span>{typeName} · {imageItem ? `Item #${imageItem.id}` : "New item"}</span></div>
      </header>

      <EditorTabs active={active} onSelect={setActive} />
      <Frame className={styles.sheet} bgColor="$material" boxShadow="$out">
        <fieldset disabled={locked || savedItem !== null} className={styles.field_group}>
          <EditorPanel title="Edition" active={active}>
            {metadata.itemType && <EditionPicker {...editor} />}
            <EditionEditor key={release.key} value={edition} onChange={setEdition} item={release.saved} gba={gba} issue={partIssue}
              medium={metadata.medium} requiredPart={metadata.requiredPart}
              itemType={metadata.itemType} digitalFormat={format === "digital"} />
            {metadata.itemType && <EditionLists key={`lists-${release.key}`} metadata={metadata} />}
          </EditorPanel>
          <ItemMetadataPanels metadata={metadata} active={active} editing={!!existingItem} />
        </fieldset>
        <fieldset disabled={locked || savedItem !== null} className={styles.field_group}>
          <EditorPanel title="Layout" active={active}>
            <ItemLayoutEditor layout={layout} onChange={(next) => { setLayout(next); setLayoutChanged(true); }}
              item={imageItem} active={active === "Layout"} disabled={locked || savedItem !== null} onPickingChange={setLayoutPicking} />
          </EditorPanel>
        </fieldset>
        <fieldset disabled={locked} className={styles.field_group}>
          <EditorPanel title="Images" active={active}>
            <div className={styles.columns}>
              <Box title="Cover">
                <ImageUpload label="Cover" file={coverFile} savedPath={imageItem?.cover_image_path ?? null} error={coverError}
                  onSelect={(file, message) => { setCoverFile(file); setCoverError(message); }} />
              </Box>
              <Box title="Icon">
                <Checkbox className={styles.generateIcon} checked={generateIconFromCover} disabled={!hasCover}
                  onChange={(event) => {
                    setAutoGenerateIcon(event.target.checked);
                    if (event.target.checked) { setIconFile(null); setIconError(""); }
                  }}>
                  Generate icon from cover
                </Checkbox>
                <p className={styles.icon_help}>{hasCover
                  ? "Creates 16×16, 32×32 and 64×64 sizes when saving. Replaces the current icon."
                  : "Upload a cover to generate an icon."}</p>
                <fieldset disabled={generateIconFromCover} className={styles.field_group}>
                  <ImageUpload label="Icon" file={iconFile} savedPath={imageItem?.icon_image_path ?? null} error={iconError}
                    onSelect={(file, message) => { setIconFile(file); setIconError(message); setAutoGenerateIcon(false); }} />
                </fieldset>
              </Box>
            </div>
          </EditorPanel>
        </fieldset>
      </Frame>

      {references.error && <div role="alert" className={styles.notice}>
        Could not load selection lists. {references.error} <Button onClick={references.retry}>Retry</Button>
      </div>}
      {error && <div role="alert" className={styles.notice}>
        {error}
        {validationErrors.length > 0 && <ul>{validationErrors.map((issue, index) => (
          <li key={index}>{issue.loc.filter((part) => part !== "body").map((part) => typeof part === "number" ? `#${part + 1}` : part.replaceAll("_", " ")).join(" / ")}: {issue.msg}</li>
        ))}</ul>}
      </div>}
      <div className={styles.actions}>
        <Button className={styles.save} onClick={save} disabled={locked || layoutPicking || !!coverError || !!iconError || references.loading || !!references.error}>
          <Save variant="16x16_4" aria-hidden="true" />{saveLabel}
        </Button>
        <Button onClick={onClose} disabled={busy}>{savedItem ? "Close" : "Cancel"}</Button>
      </div>
      <div role="status" className={styles.statusbar}>{statusText}</div>
    </PageEditorWindow>
  </ReferenceContext.Provider>;
}
