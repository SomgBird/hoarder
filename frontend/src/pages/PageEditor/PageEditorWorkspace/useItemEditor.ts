import { useState } from "react";
import type { ItemRead, ItemType } from "@types";
import { ApiError, type ValidationIssue } from "@services/client";
import type { EditorSection } from "./EditorTabs";
import type { PageData } from "../pageTypes";
import { saveExistingItem, saveNewItem } from "./saveNewItem";
import { defaultItemLayout, draftBlocks, writeBlocks, type DraftItemLayout } from "../itemLayout";
import { useReferenceData } from "./referenceData";
import { buildItemCreate, buildItemUpdate, itemToFormState, type Values } from "./itemForm";

export type ItemEditorSource = { initialData: PageData; existingItem?: never } | { initialData?: never; existingItem: ItemRead };

/** Own the draft and successful-write checkpoints across image retries. */
export function useItemEditor({ initialData, existingItem }: ItemEditorSource, onSaved?: (item: ItemRead) => void) {
  const [active, setActive] = useState<EditorSection>("General");
  const [initialForm] = useState(() => existingItem ? itemToFormState(existingItem) : null);
  const [itemType, setItemType] = useState<ItemType | null>(initialForm?.itemType ?? initialData?.itemType ?? null);
  const [item, setItem] = useState<Values>(initialForm?.item ?? { is_owned: false });
  const [details, setDetails] = useState<Values>(initialForm?.details ?? {});
  const [titles, setTitles] = useState<Values[]>(initialForm?.titles ?? [
    { title_text: initialData?.title ?? "", short_text: "", language_code: "en" },
  ]);
  const [languages, setLanguages] = useState<Values[]>(initialForm?.languages ?? []);
  const [barcodes, setBarcodes] = useState<Values[]>(initialForm?.barcodes ?? []);
  const [authorCredits, setAuthorCredits] = useState<Values[]>(initialForm?.authorCredits ?? []);
  const [companyCredits, setCompanyCredits] = useState<Values[]>(initialForm?.companyCredits ?? []);
  const [layout, setLayout] = useState<DraftItemLayout>(() => existingItem?.page_layout
    ? { theme: existingItem.page_layout.theme, blocks: draftBlocks(existingItem.page_layout.blocks) } : defaultItemLayout());
  const [layoutChanged, setLayoutChanged] = useState(false);
  const [layoutPicking, setLayoutPicking] = useState(false);

  const [status, setStatus] = useState<"idle" | "creating" | "updating" | "uploading" | "saved">("idle");
  // A successful write is a checkpoint if a later image upload needs a retry.
  const [savedItem, setSavedItem] = useState<ItemRead | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverError, setCoverError] = useState("");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconError, setIconError] = useState("");
  const [autoGenerateIcon, setAutoGenerateIcon] = useState(!existingItem);
  const [uploadKind, setUploadKind] = useState<"cover" | "icon">("cover");
  const [error, setError] = useState("");
  const [validationErrors, setValidationErrors] = useState<ValidationIssue[]>([]);
  const references = useReferenceData(itemType);
  const imageItem = savedItem ?? existingItem;
  const hasCover = !!(coverFile || imageItem?.cover_image_path);
  const generateIconFromCover = autoGenerateIcon && hasCover;

  const changeItemType = (next: ItemType | null) => {
    if (!next || next === itemType) return;
    setItemType(next);
    setDetails({}); // subtype fields differ per type, so old values don't apply
    setItem((previous) => ({ ...previous, format_id: "", genre_ids: [] }));
  };

  const save = async () => {
    if (status !== "idle" || layoutPicking || coverError || iconError || references.loading || references.error || references.pending) return;
    setValidationErrors([]);
    if (!itemType) {
      setError("Item type is required.");
      return;
    }
    setError("");

    const form = { itemType, item, details, titles, languages, barcodes, authorCredits, companyCredits };
    setStatus(savedItem ? "uploading" : existingItem ? "updating" : "creating");
    let itemSaved = savedItem !== null;
    try {
      const createPayload = existingItem ? null : buildItemCreate(form);
      const updatePayload = existingItem && initialForm ? buildItemUpdate(form, initialForm) : null;
      const payload = updatePayload ?? createPayload;
      if (payload && layoutChanged) payload.page_layout = { theme: layout.theme, blocks: writeBlocks(layout.blocks) };
      const remember = (item: ItemRead) => {
        itemSaved = true;
        setSavedItem(item);
      };
      const uploading = (kind: "cover" | "icon") => { setUploadKind(kind); setStatus("uploading"); };
      const uploaded = (kind: "cover" | "icon") => {
        if (kind === "cover") setCoverFile(null);
        else { setIconFile(null); setAutoGenerateIcon(false); }
      };
      const saved = existingItem && updatePayload
        ? await saveExistingItem(existingItem.id, updatePayload, coverFile, savedItem, remember, uploading, iconFile, uploaded, generateIconFromCover)
        : await saveNewItem(createPayload!, coverFile, savedItem, remember, uploading, iconFile, uploaded, generateIconFromCover);
      setSavedItem(saved);
      setStatus("saved");
      onSaved?.(saved);
    } catch (e) {
      setStatus("idle");
      const message = e instanceof Error ? e.message : "Failed to save item.";
      setError(itemSaved ? `Item ${existingItem ? "updated" : "created"}, but an image could not be saved. Choose another image or retry. ${message}` : message);
      if (itemSaved) setActive("Images");
      if (e instanceof ApiError) setValidationErrors(e.errors);
    }
  };

  const locked = status !== "idle" || references.pending > 0;
  const busy = status === "creating" || status === "updating" || status === "uploading" || references.pending > 0;
  const saveLabel = status === "creating" ? "Creating..."
    : status === "updating" ? "Saving..."
    : status === "uploading" ? (uploadKind === "icon" && generateIconFromCover ? "Generating icon..." : `Uploading ${uploadKind}...`)
    : savedItem && status !== "saved" ? (coverFile || iconFile || generateIconFromCover ? "Retry image save" : "Finish")
    : existingItem ? "Save" : "Create";

  const statusText = status === "saved"
    ? (savedItem?.cover_image_path || savedItem?.icon_image_path ? "Item and images saved." : existingItem ? "Item updated." : "Item created.")
    : references.loading ? "Loading selection lists…" : references.pending ? "Adding entry…"
    : busy ? saveLabel : coverError || iconError ? "Check the file selection on the Images tab." : "Ready";

  return {
    active, setActive, references,
    metadata: { itemType, item, details, titles, languages, barcodes, authorCredits, companyCredits,
      changeItemType, setItem, setDetails, setTitles, setLanguages, setBarcodes, setAuthorCredits, setCompanyCredits },
    layout, setLayout, setLayoutChanged, layoutPicking, setLayoutPicking,
    savedItem, imageItem, coverFile, coverError, setCoverFile, setCoverError,
    iconFile, iconError, setIconFile, setIconError, hasCover, generateIconFromCover, setAutoGenerateIcon,
    error, validationErrors, locked, busy, save, saveLabel, statusText,
  };
}

export type ItemEditor = ReturnType<typeof useItemEditor>;
