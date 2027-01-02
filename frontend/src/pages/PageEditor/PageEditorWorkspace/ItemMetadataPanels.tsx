import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { Button } from "@react95/core";
import { ITEM_TYPE_OPTIONS, SUPPORT_LABELS } from "@types";
import { SelectField } from "@components/SelectField/SelectField";
import { EditionGroup } from "./EditionFields";
import { EditorPanel, type EditorSection } from "./EditorTabs";
import { Box, FieldInput, InfoTable, RowsEditor } from "./FormControls";
import { CreditsEditor } from "./CreditsEditor";
import { BARCODE_FIELDS, DESCRIPTION_FIELD, DETAILS_FIELDS, GENERAL_FIELDS, CATALOG_FIELDS, RELEASE_FIELDS,
  DISPLAY_LANGUAGE_FIELD, LANGUAGE_FIELDS, TITLE_FIELDS } from "./pageEditorFields";
import type { Values } from "./itemForm";
import type { ItemEditor } from "./useItemEditor";
import styles from "./PageEditorWorkspace.module.css";

const str = (value: Values[string] | undefined) => typeof value === "string" ? value : "";

export function ItemMetadataPanels({ metadata, active, editing }: {
  metadata: ItemEditor["metadata"]; active: EditorSection; editing: boolean;
}) {
  const { itemType, item, titles, authorCredits, companyCredits,
    changeItemType, setItem, setTitles, setAuthorCredits, setCompanyCredits } = metadata;
  const [mainTitle = {}, ...otherTitles] = titles;
  const setMainTitle = (key: string, value: string) => setTitles([{ ...mainTitle, [key]: value }, ...otherTitles]);
  return <>
    <EditorPanel title="General" active={active}>
      <div className={styles.columns}>
        <Box title="Page title">
          <label className={styles.field}>Title
            <input className={styles.input} aria-label="Title" value={str(mainTitle.title_text)}
              onChange={(e) => setMainTitle("title_text", e.target.value)} />
          </label>
          <label className={styles.field}>Short title
            <FieldInput spec={TITLE_FIELDS[1]} value={mainTitle.short_text}
              onChange={(value) => setMainTitle("short_text", String(value))} />
          </label>
          <div className={styles.field}>Title language
            <FieldInput spec={{ ...TITLE_FIELDS[2], label: "Title language" }} value={mainTitle.language_code}
              onChange={(value) => setMainTitle("language_code", String(value))} />
          </div>
        </Box>
        <Box title="Item details">
          <InfoTable specs={GENERAL_FIELDS}
            values={item} onChange={setItem}>
            <tr><th scope="row">Item type</th><td>
              <SelectField aria-label="Item type" disabled={editing || metadata.multipleEditions}
                value={itemType ?? ""} onChange={(e) => changeItemType(ITEM_TYPE_OPTIONS.find((o) => o.value === e.target.value)?.value ?? null)}>
                {!itemType && <option value="">—</option>}
                {ITEM_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectField>
            </td></tr>
          </InfoTable>
          {itemType === "hardware" && <p>Set model details on Edition. Enter each unit’s serial number and firmware in Copy Editor.</p>}
          {itemType !== "hardware" && <p>Open Edition for formats, dates, barcodes and release details.</p>}
          {metadata.multipleEditions && !editing && <p>Discard extra edition drafts to change the item type.</p>}
        </Box>
      </div>
      <Box title="Description">
        <FieldInput spec={DESCRIPTION_FIELD} value={item.description} onChange={(v) => setItem({ ...item, description: v })} />
      </Box>
    </EditorPanel>

    <EditorPanel title="Catalog" active={active}>
      <Box title="Classification">
        <InfoTable specs={CATALOG_FIELDS}
          values={item} onChange={metadata.changeCatalog} />
      </Box>
    </EditorPanel>

    <EditorPanel title="Languages" active={active}>
      <Box title="Display language">
        <FieldInput spec={DISPLAY_LANGUAGE_FIELD}
          value={item.selected_language_code} onChange={(value) => setItem({ ...item, selected_language_code: value })} />
      </Box>
      <div className={styles.columns}>
        <Box title="Alternative titles">
          <RowsEditor specs={TITLE_FIELDS} rows={otherTitles} onChange={(rows) => setTitles([mainTitle, ...rows])} />
        </Box>
      </div>
    </EditorPanel>

    <EditorPanel title="Credits" active={active}>
      <div className={styles.columns}>
        <Box title="Authors"><CreditsEditor kind="author" rows={authorCredits} onChange={setAuthorCredits} /></Box>
        <Box title="Companies"><CreditsEditor kind="company" rows={companyCredits} onChange={setCompanyCredits} /></Box>
      </div>
    </EditorPanel>
  </>;
}

function PlatformEditor({ metadata }: { metadata: ItemEditor["metadata"] }) {
  const { platforms, setPlatforms, itemType } = metadata;
  function changeRow(index: number, next: Values) {
    setPlatforms(platforms.map((row, position) => position === index ? next : row));
  }
  function addPlatform() {
    setPlatforms([...platforms, {
      id: crypto.randomUUID(), role: itemType === "hardware" ? "accepts" : "target", support: "unknown",
    }]);
  }
  return <Box title="Platform compatibility">
    {itemType === "game" && <p>List other systems that run this release and any compatibility limits.</p>}
    {platforms.map((row, index) => <div className={styles.row} key={str(row.id)}>
      <InfoTable specs={[
        { key: "platform_id", label: itemType === "game" ? "Additional platform" : "Related platform",
          kind: "reference", reference: "game-platforms", required: true },
        { key: "role", label: "Platform relationship", kind: "text", required: true,
          hint: itemType === "game"
            ? "Describe how this game relates to the system. Target means it runs there. Original means it was first released there."
            : undefined },
        { key: "restrictions", label: "Restrictions", kind: "text" },
      ]} values={row} onChange={(next) => changeRow(index, next)}>
        <tr><th scope="row"><CatalogLabel label="Compatibility level" /></th><td>
          <SelectField aria-label="Compatibility level" value={str(row.support)}
            onChange={(event) => changeRow(index, { ...row, support: event.target.value })}>
            {Object.entries(SUPPORT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
        </td></tr>
        <tr><th scope="row"><CatalogLabel label="Source" /></th><td>{str(row.source_method) || "manual"} {str(row.source_locator)}</td></tr>
      </InfoTable>
      <Button type="button" className={styles.button} aria-label={`Remove platform ${index + 1}`}
        onClick={() => setPlatforms(platforms.filter((entry) => entry.id !== row.id))}>Remove</Button>
    </div>)}
    <Button type="button" className={styles.button} onClick={addPlatform}>Add platform</Button>
  </Box>;
}


type EditionPickerProps = Pick<ItemEditor, "metadata" | "releases" | "selected" | "chooseRelease" | "addRelease"
  | "discardRelease" | "gba" | "format" | "references">;

export function EditionPicker({ metadata, releases, selected, chooseRelease, addRelease, discardRelease,
  references, format, gba }: EditionPickerProps) {
  const { item, details, setDetails, changeCatalog } = metadata;
  const current = releases[selected];
  const detailSpecs = metadata.itemType ? DETAILS_FIELDS[metadata.itemType] : [];
  return <>
    <div className={styles.releasePicker}>
      <select className={styles.partsList} size={3} aria-label="Item editions" value={selected}
        onChange={(event) => chooseRelease(Number(event.target.value))}>
        {releases.map((row, index) => {
          const platform = references.options["game-platforms"].find((option) =>
            option.value === row.details.game_platform_id)?.label;
          const medium = references.options.formats.find((option) => option.value === row.fields.format_id)?.label;
          const name = [row.edition.fields.edition_label, platform, medium, row.fields.release_date]
            .filter(Boolean).join(" · ");
          return <option key={row.key} value={index}>{index + 1}. {name || "Unnamed edition"}</option>;
        })}
      </select>
      <div className={styles.releaseCommands}>
        <Button type="button" onClick={addRelease}>Add edition</Button>
        {selected > 0 && !current.saved && <Button type="button" onClick={discardRelease}>Discard draft</Button>}
      </div>
    </div>
    <Box title={`Release ${selected + 1} of ${releases.length}`}>
      <div className={styles.columns} key={current.key}>
        {detailSpecs.length > 0 && <InfoTable specs={detailSpecs} values={details} onChange={setDetails} />}
        <InfoTable specs={RELEASE_FIELDS} values={item} onChange={changeCatalog} />
      </div>
      {gba && <p>To record Game Boy Advance cartridge markings and save memory, use Copy Editor → Inventory.
        {!metadata.requiredPart && " Choose Cartridge under Expected contents first."}</p>}
      {metadata.itemType === "game" && !item.format_id && <p>Cartridge and Optical Disc set up a required part in
        Edition. Digital opens the release fields. Choose Add edition for a different release.</p>}
      {!item.format_id && metadata.itemType === "film" && <p>Disc formats require a Disc. VHS requires a Tape.</p>}
      {!item.format_id && metadata.itemType === "book" && <p>Print bindings and boxed sets require a Volume.</p>}
      {!item.format_id && metadata.itemType === "journal_issue" && <p>Print requires an Issue.</p>}
      {!item.format_id && metadata.itemType === "board_game" && <p>Boxed requires a Box. Add the playing pieces separately.</p>}
      {metadata.itemType === "lego_set" && current.suggestion && current.edition.parts.includes(current.suggestion.part)
        && !current.suggestion.original && <p>Number of pieces sets the expected quantity until you edit the Piece row.</p>}
      {metadata.medium && <p role="status">
        {metadata.requiredPart
          ? <>Expected contents includes a required {metadata.medium} part.
            {metadata.medium === "Cartridge" ? " Open Cartridge details for the family and territory code."
              : metadata.itemType === "game" ? " Open Disc details for the region and intended build." : null}</>
          : <>This edition has no required {metadata.medium} part.{" "}
            <Button type="button" onClick={() => metadata.prepareMedium()}>
              Set up required {metadata.medium}
            </Button></>}
      </p>}
      {metadata.itemType === "game" && format === "digital" && <p>Use Digital release for store and download
        details. Record your license in Copy Editor → Digital access.</p>}
    </Box>
  </>;
}

export function EditionLists({ metadata }: { metadata: ItemEditor["metadata"] }) {
  return <>
    <EditionGroup title="Barcodes" count={metadata.barcodes.length}>
      <RowsEditor specs={BARCODE_FIELDS} rows={metadata.barcodes} onChange={metadata.setBarcodes} />
    </EditionGroup>
    <EditionGroup title="Supported languages" count={metadata.languages.length}>
      <RowsEditor specs={LANGUAGE_FIELDS} rows={metadata.languages} onChange={metadata.setLanguages} />
    </EditionGroup>
    {(metadata.itemType === "game" || metadata.itemType === "hardware") &&
      <EditionGroup title="Platform compatibility" count={metadata.platforms.length}>
        <PlatformEditor metadata={metadata} />
      </EditionGroup>}
  </>;
}
