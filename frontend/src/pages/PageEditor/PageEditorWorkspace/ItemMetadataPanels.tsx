import { ITEM_TYPE_OPTIONS } from "@types";
import { SelectField } from "@components/SelectField/SelectField";
import { EditorPanel, type EditorSection } from "./EditorTabs";
import { Box, FieldInput, InfoTable, RowsEditor } from "./FormControls";
import { CreditsEditor } from "./CreditsEditor";
import { BARCODE_FIELDS, DESCRIPTION_FIELD, DETAILS_FIELDS, GENERAL_FIELDS, CATALOG_FIELDS,
  DISPLAY_LANGUAGE_FIELD, LANGUAGE_FIELDS, TITLE_FIELDS } from "./pageEditorFields";
import type { Values } from "./itemForm";
import type { ItemEditor } from "./useItemEditor";
import styles from "./PageEditorWorkspace.module.css";

const str = (value: Values[string] | undefined) => typeof value === "string" ? value : "";

export function ItemMetadataPanels({ metadata, active, editing }: {
  metadata: ItemEditor["metadata"]; active: EditorSection; editing: boolean;
}) {
  const { itemType, item, details, titles, languages, barcodes, authorCredits, companyCredits,
    changeItemType, setItem, setDetails, setTitles, setLanguages, setBarcodes, setAuthorCredits, setCompanyCredits } = metadata;
  const [mainTitle = {}, ...otherTitles] = titles;
  const setMainTitle = (key: string, value: string) => setTitles([{ ...mainTitle, [key]: value }, ...otherTitles]);
  const detailSpecs = itemType ? DETAILS_FIELDS[itemType] : [];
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
              <SelectField aria-label="Item type" disabled={editing}
                value={itemType ?? ""} onChange={(e) => changeItemType(ITEM_TYPE_OPTIONS.find((o) => o.value === e.target.value)?.value ?? null)}>
                {!itemType && <option value="">—</option>}
                {ITEM_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </SelectField>
            </td></tr>
          </InfoTable>
          {detailSpecs.length > 0 && <InfoTable specs={detailSpecs} values={details} onChange={setDetails} />}
        </Box>
      </div>
      <Box title="Description">
        <FieldInput spec={DESCRIPTION_FIELD} value={item.description} onChange={(v) => setItem({ ...item, description: v })} />
      </Box>
    </EditorPanel>

    <EditorPanel title="Catalog" active={active}>
      <Box title="Classification">
        <InfoTable specs={CATALOG_FIELDS} values={item} onChange={setItem} />
      </Box>
      <Box title="Barcodes"><RowsEditor specs={BARCODE_FIELDS} rows={barcodes} onChange={setBarcodes} /></Box>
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
        <Box title="Languages"><RowsEditor specs={LANGUAGE_FIELDS} rows={languages} onChange={setLanguages} /></Box>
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
