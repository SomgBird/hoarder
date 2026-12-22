import type { ItemCreate, ItemRead, ItemUpdate } from "../../../types/item.ts";
import { itemService } from "../../../services/itemService.ts";

type ImageKind = "cover" | "icon";

interface SaveOptions {
  savedItem?: ItemRead | null;
  cover?: File | null;
  icon?: File | null;
  generateIconFromCover?: boolean;
  onSaved: (item: ItemRead) => void;
  onUploading: (kind: ImageKind) => void;
  onUploaded?: (kind: ImageKind) => void;
}

/** Remember successful steps so retries only save the remaining images. */
export async function saveNewItem({ payload, ...options }: SaveOptions & { payload: ItemCreate }) {
  const item = options.savedItem ?? await itemService.create(payload);
  if (!options.savedItem) options.onSaved(item);
  return uploadImages(item, options);
}

/** A retry after an image failure must not repeat the PATCH or recreate credits. */
export async function saveExistingItem({ id, payload, ...options }: SaveOptions & { id: number; payload: ItemUpdate }) {
  const item = options.savedItem ?? await itemService.update(id, payload);
  if (!options.savedItem) options.onSaved(item);
  return uploadImages(item, options);
}

async function uploadImages(item: ItemRead, options: SaveOptions): Promise<ItemRead> {
  const { cover, icon, generateIconFromCover, onUploading, onSaved, onUploaded } = options;
  const manualIcon = generateIconFromCover ? null : icon;
  for (const [kind, file] of [["cover", cover], ["icon", manualIcon]] as const) {
    if (!file) continue;
    onUploading(kind);
    const upload = kind === "cover" ? itemService.uploadCover : itemService.uploadIcon;
    item = await upload(item.id, file);
    onSaved(item);
    onUploaded?.(kind);
  }
  if (generateIconFromCover) {
    onUploading("icon");
    item = await itemService.generateIconFromCover(item.id);
    onSaved(item);
    onUploaded?.("icon");
  }
  return item;
}
