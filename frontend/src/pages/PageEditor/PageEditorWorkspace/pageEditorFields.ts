import { ITEM_TYPE, type ItemType } from "@types";
import type { ReferenceResource } from "../../../services/referenceService";

type FieldKind = "text" | "textarea" | "number" | "date" | "bool" | "reference";

export interface FieldSpec {
  key: string; // must match the backend key exactly: payloads are strict
  label: string;
  kind: FieldKind;
  required?: boolean;
  hint?: string;
  reference?: ReferenceResource;
  multiple?: boolean;
}

// Item properties grouped by editor tab.
const RELEASE_DATE: FieldSpec = { key: "release_date", label: "Release date", kind: "date" };
const FORMAT: FieldSpec = { key: "format_id", label: "Format", kind: "reference", reference: "formats" };
export const RELEASE_FIELDS = [FORMAT, RELEASE_DATE];

export const GENERAL_FIELDS: FieldSpec[] = [
  { key: "is_owned", label: "Owned", kind: "bool" },
];

export const CATALOG_FIELDS: FieldSpec[] = [
  { key: "genre_ids", label: "Genres", kind: "reference", reference: "genres", multiple: true },
  { key: "franchise_ids", label: "Franchises", kind: "reference", reference: "franchises", multiple: true },
  { key: "tags", label: "Tags", kind: "reference", reference: "tags", multiple: true },
];

export const DISPLAY_LANGUAGE_FIELD: FieldSpec = {
  key: "selected_language_code", label: "Display language", kind: "reference", reference: "languages",
};

export const DESCRIPTION_FIELD: FieldSpec = {
  key: "description", label: "Description", kind: "textarea",
};

// ---------- repeatable lists ----------
export const TITLE_FIELDS: FieldSpec[] = [
  { key: "title_text", label: "Title", kind: "text", required: true },
  { key: "short_text", label: "Short title", kind: "text" },
  { key: "language_code", label: "Language", kind: "reference", reference: "languages", required: true },
];

export const LANGUAGE_FIELDS: FieldSpec[] = [
  { key: "language_code", label: "Language", kind: "reference", reference: "languages", required: true },
  { key: "ui", label: "Interface", kind: "bool" },
  { key: "text", label: "Text", kind: "bool" },
  { key: "voice", label: "Voice", kind: "bool" },
];

export const BARCODE_FIELDS: FieldSpec[] = [
  { key: "code", label: "Code", kind: "text", required: true },
  { key: "barcode_type_id", label: "Barcode type", kind: "reference", reference: "barcode-types" },
];

export const CREDIT_FIELDS: FieldSpec[] = [
  { key: "role_name", label: "Role", kind: "reference", reference: "author-roles", required: true },
  { key: "involvement_date", label: "Involvement date", kind: "date" },
  { key: "comments", label: "Comments", kind: "text" },
];

// ---------- subtype fields ----------
export const DETAILS_FIELDS: Record<ItemType, FieldSpec[]> = {
  [ITEM_TYPE.book]: [{ key: "page_count", label: "Page count", kind: "number" }],
  [ITEM_TYPE.game]: [{ key: "game_platform_id", label: "Primary platform", kind: "reference", reference: "game-platforms" }],
  [ITEM_TYPE.film]: [{ key: "length", label: "Length (minutes)", kind: "number" }],
  [ITEM_TYPE.board_game]: [],
  [ITEM_TYPE.journal_issue]: [
    { key: "journal_id", label: "Journal", kind: "reference", reference: "journals" },
    { key: "issue", label: "Issue", kind: "text" },
    { key: "page_count", label: "Page count", kind: "number" },
  ],
  [ITEM_TYPE.figurine]: [{ key: "scale_id", label: "Scale", kind: "reference", reference: "scales" }],
  [ITEM_TYPE.miniature]: [
    { key: "height", label: "Height", kind: "number" },
    { key: "width", label: "Width", kind: "number" },
    { key: "scale_id", label: "Scale", kind: "reference", reference: "scales" },
  ],
  [ITEM_TYPE.hardware]: [
    { key: "kind", label: "Device type", kind: "text", required: true },
    { key: "family", label: "Product family", kind: "text" },
    { key: "model", label: "Model", kind: "text" },
    { key: "revision", label: "Revision", kind: "text" },
    { key: "color", label: "Color", kind: "text" },
  ],
  [ITEM_TYPE.lego_set]: [{ key: "number_of_pieces", label: "Number of pieces", kind: "number" }],
};
