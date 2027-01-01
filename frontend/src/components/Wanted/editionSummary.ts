import type { Wanted } from "@services/trackerService";
import { ITEM_TYPE_LABELS, ITEM_TYPES } from "@/types/itemTypes";

export function editionSummary(item: Wanted["item"]) {
  const type = ITEM_TYPES.find(name => name === item.item_type);
  return [type ? ITEM_TYPE_LABELS[type] : item.item_type, item.platform_name, item.format_name,
    item.edition_label, item.release_date].filter(Boolean).join(" · ");
}
