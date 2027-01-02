import { parseSupport, ITEM_TYPE, ITEM_TYPES, type ItemCreate, type ItemDetailsCreate, type ItemRead, type ItemType, type ItemUpdate } from "@types";
import { editionChanges, editionDraft, type EditionDraft } from "./editionForm";

/** Editable control values; API conversion stays separate from field presentation. */
export type Values = Record<string, string | boolean | string[] | null>;

const isBlank = (row: Values) =>
  Object.values(row).every((value) => value === "" || value === false || value == null);


export interface FormState {
  itemType: ItemType;
  item: Values;
  edition: EditionDraft;
  details: Values;
  platforms: Values[];
  titles: Values[];
  languages: Values[];
  barcodes: Values[];
  authorCredits: Values[];
  companyCredits: Values[];
}

/** Convert API references and nullable values to the controls' string values. */
export function itemToFormState(source: ItemRead): FormState {
  const itemType = ITEM_TYPES.find((type) => type === source.item_type.name);
  if (!itemType) throw new Error(`Unsupported item type: ${source.item_type.name}`);
  const details: Values = {};
  for (const [key, value] of Object.entries(source.details ?? {})) {
    if (typeof value === "number" || typeof value === "string") details[key] = String(value);
  }
  if (source.details && "game_platform" in source.details) details.game_platform_id = String(source.details.game_platform?.id ?? "");
  if (source.details && "journal" in source.details) details.journal_id = String(source.details.journal?.id ?? "");
  if (source.details && "scale" in source.details) details.scale_id = String(source.details.scale?.id ?? "");
  return {
    itemType,
    edition: editionDraft(source),
    platforms: (source.platform_support ?? []).map((line) => ({
      id: line.id, platform_id: String(line.platform_id), role: line.role, support: line.support,
      restrictions: line.restrictions ?? "", source_method: line.source_method, source_locator: line.source_locator,
    })),
    item: {
      release_date: source.release_date ?? "",
      is_owned: source.is_owned,
      description: source.description ?? "",
      format_id: String(source.format?.id ?? ""),
      selected_language_code: source.selected_language?.code ?? "",
      genre_ids: source.genres.map((value) => String(value.id)),
      franchise_ids: source.franchises.map((value) => String(value.id)),
      tags: source.tags.map((value) => value.name),
    },
    details,
    titles: [...source.titles].sort((first, second) => first.id - second.id).map((title) => ({
      title_text: title.title_text,
      short_text: title.short_text ?? "",
      language_code: title.language?.code ?? "",
    })),
    languages: source.languages.map((entry) => ({
      language_code: entry.language.code, ui: entry.ui, text: entry.text, voice: entry.voice,
    })),
    barcodes: source.barcodes.map((entry) => ({ code: entry.code, barcode_type_id: String(entry.barcode_type?.id ?? "") })),
    authorCredits: source.author_credits.map((entry, index) => ({
      row_key: `author-${index}`, reference_mode: "existing", author_id: String(entry.author.id), selected_name: entry.author.name,
      role_name: entry.role.name, involvement_date: entry.involvement_date ?? "", comments: entry.comments ?? "",
    })),
    companyCredits: source.company_credits.map((entry, index) => ({
      row_key: `company-${index}`, reference_mode: "existing", company_id: String(entry.company.id), selected_name: entry.company.name,
      role_name: entry.role.name, involvement_date: entry.involvement_date ?? "", comments: entry.comments ?? "",
    })),
  };
}

type FieldValue = Values[string] | undefined;

// An untouched unknown checkbox stays null. Interacting with it sets a boolean.
const parseCheckbox = (value: FieldValue) => value === null ? null : value === true;

function parseOptionalText(value: FieldValue) {
  const trimmedText = typeof value === "string" ? value.trim() : "";
  return trimmedText || undefined;
}

function parseOptionalNumber(value: FieldValue, label: string) {
  const trimmedText = parseOptionalText(value);
  if (trimmedText === undefined) return undefined;
  const parsedNumber = Number(trimmedText);
  if (!Number.isFinite(parsedNumber)) throw new Error(`${label} must be a number.`);
  return parsedNumber;
}

function parseList(value: FieldValue) {
  if (Array.isArray(value)) return value;
  return parseOptionalText(value)?.split(",").map((entry) => entry.trim()).filter(Boolean) ?? [];
}

function requireText(value: FieldValue, label: string) {
  const trimmedText = parseOptionalText(value);
  if (!trimmedText) throw new Error(`${label} is required.`);
  return trimmedText;
}

const nonBlank = (rows: Values[]) => rows.filter((row) => !isBlank(row));

function parseExistingId(value: FieldValue, label: string) {
  const id = parseOptionalNumber(value, label);
  if (id === undefined || !Number.isSafeInteger(id) || id < 1) {
    const entity = label.toLowerCase();
    throw new Error(`Select an existing ${entity} or choose Create new.`);
  }
  return id;
}

function buildDetails(type: ItemType, details: Values): ItemDetailsCreate {
  switch (type) {
    case ITEM_TYPE.book:
      return { type_name: type, page_count: parseOptionalNumber(details.page_count, "Page count") };
    case ITEM_TYPE.game:
      return { type_name: type, game_platform_id: parseOptionalNumber(details.game_platform_id, "Primary platform") };
    case ITEM_TYPE.film:
      return { type_name: type, length: parseOptionalNumber(details.length, "Length") };
    case ITEM_TYPE.board_game:
      return { type_name: type };
    case ITEM_TYPE.journal_issue:
      return {
        type_name: type,
        journal_id: parseOptionalNumber(details.journal_id, "Journal"),
        issue: parseOptionalText(details.issue),
        page_count: parseOptionalNumber(details.page_count, "Page count"),
      };
    case ITEM_TYPE.figurine:
      return { type_name: type, scale_id: parseOptionalNumber(details.scale_id, "Scale") };
    case ITEM_TYPE.miniature:
      return {
        type_name: type,
        height: parseOptionalNumber(details.height, "Height"),
        width: parseOptionalNumber(details.width, "Width"),
        scale_id: parseOptionalNumber(details.scale_id, "Scale"),
      };
    case ITEM_TYPE.hardware:
      return {
        type_name: type, kind: requireText(details.kind, "Device type"),
        family: parseOptionalText(details.family), model: parseOptionalText(details.model),
        revision: parseOptionalText(details.revision), color: parseOptionalText(details.color),
      };
    case ITEM_TYPE.lego_set:
      return { type_name: type, number_of_pieces: parseOptionalNumber(details.number_of_pieces, "Number of pieces") };
    default: {
      const unreachable: never = type; // compile error if a new type is added and not handled here
      throw new Error(`Unhandled item type: ${unreachable}`);
    }
  }
}

function buildPlatforms(rows: Values[]) {
  return rows.map((row) => ({
    id: requireText(row.id, "Platform support ID"),
    platform_id: parseExistingId(row.platform_id, "Platform"),
    role: requireText(row.role, "Platform relationship"),
    support: parseSupport(row.support),
    restrictions: parseOptionalText(row.restrictions) ?? null,
  }));
}

function buildTitles(rows: Values[]) {
  const titles = nonBlank(rows).map((row) => ({
    title_text: requireText(row.title_text, "Title"),
    short_text: parseOptionalText(row.short_text),
    language_code: requireText(row.language_code, "Title language"),
  }));
  if (!titles.length) throw new Error("At least one title is required.");
  return titles;
}

function buildLanguages(rows: Values[]) {
  return nonBlank(rows).map((row) => ({
    language_code: requireText(row.language_code, "Language"),
    ui: parseCheckbox(row.ui),
    text: parseCheckbox(row.text),
    voice: parseCheckbox(row.voice),
  }));
}

function buildBarcodes(rows: Values[]) {
  return nonBlank(rows).map((row) => ({
    code: requireText(row.code, "Barcode"),
    barcode_type_id: parseOptionalNumber(row.barcode_type_id, "Barcode type"),
  }));
}

function buildAuthorCredits(rows: Values[]) {
  return nonBlank(rows).map((row) => ({
    ...(row.reference_mode === "new"
      ? { author_name: requireText(row.author_name, "Author name") }
      : { author_id: parseExistingId(row.author_id, "Author") }),
    role_name: requireText(row.role_name, "Author role"),
    involvement_date: parseOptionalText(row.involvement_date),
    comments: parseOptionalText(row.comments),
  }));
}

function buildCompanyCredits(rows: Values[]) {
  return nonBlank(rows).map((row) => ({
    ...(row.reference_mode === "new"
      ? { company_name: requireText(row.company_name, "Company name") }
      : { company_id: parseExistingId(row.company_id, "Company") }),
    role_name: requireText(row.role_name, "Company role"),
    involvement_date: parseOptionalText(row.involvement_date),
    comments: parseOptionalText(row.comments),
  }));
}

function buildItemFields(item: Values) {
  return {
    release_date: parseOptionalText(item.release_date),
    description: parseOptionalText(item.description),
    is_owned: parseCheckbox(item.is_owned),
    format_id: parseOptionalNumber(item.format_id, "Format"),
    selected_language_code: parseOptionalText(item.selected_language_code),
    genre_ids: parseList(item.genre_ids).map((id) => parseOptionalNumber(id, "Genre")!),
    franchise_ids: parseList(item.franchise_ids).map((id) => parseOptionalNumber(id, "Franchise")!),
    tags: parseList(item.tags),
  };
}

export function buildItemCreate(form: FormState): ItemCreate {
  return {
    ...buildItemFields(form.item),
    ...editionChanges(form.edition ?? editionDraft()),
    ...(form.platforms?.length ? { platform_support: buildPlatforms(form.platforms) } : {}),
    titles: buildTitles(form.titles),
    languages: buildLanguages(form.languages),
    barcodes: buildBarcodes(form.barcodes),
    author_credits: buildAuthorCredits(form.authorCredits),
    company_credits: buildCompanyCredits(form.companyCredits),
    details: buildDetails(form.itemType, form.details),
  };
}

function differs(current: unknown, initial: unknown) {
  return JSON.stringify(current) !== JSON.stringify(initial);
}

function changedFields(current: Record<string, unknown>, initial: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(current)
    .filter(([key, value]) => differs(value, initial[key]))
    .map(([key, value]) => [key, value ?? null]));
}

/** PATCH replaces a submitted list, so leave untouched lists and fields on the server. */
export function buildItemUpdate(form: FormState, initial: FormState): ItemUpdate {
  const update: ItemUpdate = changedFields(buildItemFields(form.item), buildItemFields(initial.item));
  const details = changedFields(buildDetails(form.itemType, form.details), buildDetails(initial.itemType, initial.details));
  if (Object.keys(details).length) update.details = { type_name: form.itemType, ...details };

  if (differs(form.platforms, initial.platforms)) update.platform_support = buildPlatforms(form.platforms);
  if (differs(form.titles, initial.titles)) update.titles = buildTitles(form.titles);
  if (differs(form.languages, initial.languages)) update.languages = buildLanguages(form.languages);
  if (differs(form.barcodes, initial.barcodes)) update.barcodes = buildBarcodes(form.barcodes);
  if (differs(form.authorCredits, initial.authorCredits)) update.author_credits = buildAuthorCredits(form.authorCredits);
  if (differs(form.companyCredits, initial.companyCredits)) update.company_credits = buildCompanyCredits(form.companyCredits);
  return { ...update, ...editionChanges(form.edition, initial.edition) };
}

/** Only include release-owned values in an additional edition change. */
export function additionalEditionChange(form: FormState, initial?: FormState): Omit<
  NonNullable<ItemUpdate["additional_editions"]>[number], "key"
> {
  const changes = editionChanges(form.edition, initial?.edition);
  const details = changedFields(buildDetails(form.itemType, form.details),
    initial ? buildDetails(initial.itemType, initial.details) : { type_name: form.itemType });
  const format = form.item.format_id;
  const date = form.item.release_date;
  return {
    ...changes,
    ...(Object.keys(details).length && { details: { type_name: form.itemType, ...details } }),
    ...(format !== (initial?.item.format_id ?? "") && { format_id: parseOptionalNumber(format, "Format") ?? null }),
    ...(date !== (initial?.item.release_date ?? "") && { release_date: parseOptionalText(date) ?? null }),
    ...(differs(form.platforms, initial?.platforms ?? []) && { platform_support: buildPlatforms(form.platforms) }),
    ...(differs(form.languages, initial?.languages ?? []) && { languages: buildLanguages(form.languages) }),
    ...(differs(form.barcodes, initial?.barcodes ?? []) && { barcodes: buildBarcodes(form.barcodes) }),
  };
}
