import { isCartridge, isGbaPlatform, partTypes, presetType } from "@config/partTypes";
import { cartridgeChanges, editionDraft, EditionError, invalidPartQuantity, type PartIssue } from "./editionForm";
import { useState } from "react";
import type { ItemRead, ItemType } from "@types";
import { formatEditorStatus, formatSaveError, type SaveStatus } from "./itemSaveStatus";
import { ApiError, InvalidResponseError, type ValidationIssue } from "@services/client";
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
  const [edition, setEdition] = useState(() => initialForm?.edition ?? editionDraft());
  const [platforms, setPlatforms] = useState<Values[]>(initialForm?.platforms ?? []);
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

  const [status, setStatus] = useState<SaveStatus>("idle");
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
  const platform = references.options["game-platforms"].find((entry) => entry.value === details.game_platform_id);
  const gba = itemType === "game" && isGbaPlatform(platform?.label);
  const [partIssue, setPartIssue] = useState<PartIssue>();

  function validateParts(): PartIssue | undefined {
    const types = partTypes(itemType);
    for (const [index, part] of edition.parts.entries()) {
      if (!part.label.trim()) return { index, field: "label", message: "Enter a part name." };
      if (!part.kind.trim()) return { index, field: part.custom ? "custom" : "kind", message: "Choose or enter a part type." };
      const saved = existingItem?.components?.find((entry) => entry.id === part.id);
      if (part.custom) {
        const match = presetType(types, part.kind) ?? (itemType === "game" && isCartridge(part.kind) && "Cartridge");
        if (match && saved?.kind !== part.kind) {
          return { index, field: "custom", message: `Choose ${match} in Part type or enter a different custom type.` };
        }
      }
      if (itemType !== "game" || part.custom || !isCartridge(part.kind)) {
        const changes = cartridgeChanges(part.expected_cartridge, saved?.expected_cartridge);
        if (Object.values(changes).some((value) => value != null)) {
          return { index, field: "kind", message: "Choose Cartridge to save the edited cartridge details or clear them." };
        }
      }
      const count = part.quantity.trim();
      if (invalidPartQuantity(count)) {
        return { index, field: "quantity", message: "Enter a positive whole quantity or leave it blank." };
      }
    }
  }

  const imageItem = savedItem ?? existingItem;
  const hasCover = !!(coverFile || imageItem?.cover_image_path);
  const generateIconFromCover = autoGenerateIcon && hasCover;

  function changeItemType(next: ItemType | null) {
    if (!next || next === itemType) return;
    setItemType(next);
    setPlatforms([]);
    setDetails({}); // subtype fields differ per type, so old values don't apply
    setItem((previous) => ({ ...previous, format_id: "", genre_ids: [] }));
  }

  async function save() {
    if (status !== "idle" || layoutPicking || coverError || iconError || references.loading || references.error || references.pending) return;
    setValidationErrors([]);
    if (!itemType) {
      setError("Item type is required.");
      return;
    }
    const issue = validateParts();
    setPartIssue(issue);
    if (issue) {
      setActive("Edition");
      setError(`Expected contents, part ${issue.index + 1}. ${issue.message}`);
      return;
    }
    setError("");

    const form = { itemType, item, edition, details, platforms, titles, languages, barcodes, authorCredits, companyCredits };
    setStatus(savedItem ? "uploading" : existingItem ? "updating" : "creating");
    let itemSaved = savedItem !== null;
    try {
      const createPayload = existingItem ? null : buildItemCreate(form);
      const updatePayload = existingItem && initialForm ? buildItemUpdate(form, initialForm) : null;
      const payload = updatePayload ?? createPayload;
      if (payload && layoutChanged) payload.page_layout = { theme: layout.theme, blocks: writeBlocks(layout.blocks) };
      const options = {
        cover: coverFile, icon: iconFile, savedItem, generateIconFromCover,
        onSaved(item: ItemRead) {
          itemSaved = true;
          setSavedItem(item);
        },
        onUploading(kind: "cover" | "icon") {
          setUploadKind(kind);
          setStatus("uploading");
        },
        onUploaded(kind: "cover" | "icon") {
          if (kind === "cover") setCoverFile(null);
          else {
            setIconFile(null);
            setAutoGenerateIcon(false);
          }
        },
      };
      const saved = existingItem && updatePayload
        ? await saveExistingItem({ ...options, id: existingItem.id, payload: updatePayload })
        : await saveNewItem({ ...options, payload: createPayload! });
      setSavedItem(saved);
      setStatus("saved");
      onSaved?.(saved);
    } catch (error) {
      setStatus("idle");
      const isUnconfirmed = error instanceof InvalidResponseError || error instanceof TypeError
        || (error instanceof Error && error.name === "TimeoutError");
      let message = error instanceof Error ? error.message : "Failed to save item.";
      if (error instanceof EditionError || (error instanceof ApiError && error.code === "component_in_use")) {
        setActive("Edition");
        if (error instanceof ApiError && error.copyIds.length) {
          message += ` Affected copies include ${error.copyIds.map((id) => `#${id}`).join(", ")}.`;
        }
      }
      setError(formatSaveError({
        message,
        isEditing: !!existingItem, hasCheckpoint: itemSaved, isUnconfirmed,
      }));
      if (itemSaved) setActive("Images");
      if (error instanceof ApiError) setValidationErrors(error.errors);
    }
  }

  const locked = status !== "idle" || references.pending > 0;
  const busy = status === "creating" || status === "updating" || status === "uploading" || references.pending > 0;
  const { saveLabel, statusText } = formatEditorStatus({
    status, uploadKind, generateIconFromCover, isEditing: !!existingItem, hasCheckpoint: !!savedItem,
    hasSavedImages: !!(savedItem?.cover_image_path || savedItem?.icon_image_path),
    hasPendingImages: !!(coverFile || iconFile || generateIconFromCover),
    hasImageError: !!(coverError || iconError),
    isLoadingReferences: references.loading, isAddingReference: references.pending > 0,
  });

  return {
    active, setActive, references, edition, setEdition, gba, partIssue,
    metadata: { itemType, item, details, platforms, titles, languages, barcodes, authorCredits, companyCredits,
      changeItemType, setItem, setDetails, setPlatforms, setTitles, setLanguages, setBarcodes, setAuthorCredits, setCompanyCredits },
    layout, setLayout, setLayoutChanged, layoutPicking, setLayoutPicking,
    savedItem, imageItem, coverFile, coverError, setCoverFile, setCoverError,
    iconFile, iconError, setIconFile, setIconError, hasCover, generateIconFromCover, setAutoGenerateIcon,
    error, validationErrors, locked, busy, save, saveLabel, statusText,
  };
}

export type ItemEditor = ReturnType<typeof useItemEditor>;
