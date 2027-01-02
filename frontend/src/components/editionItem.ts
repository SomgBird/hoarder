import type { ItemRead } from "@types";

export function editionItem(parentItem: ItemRead, id?: number) {
  const release = parentItem.additional_editions?.find((row) => row.id === id);
  return release ? { ...parentItem, ...release, additional_editions: [], is_owned: release.owned_copies.length > 0 } : parentItem;
}
