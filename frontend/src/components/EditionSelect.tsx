import type { ItemRead } from "@types";
import { SelectField } from "./SelectField/SelectField";

export function EditionSelect({ parentItem, selected, onSelect, disabled, autoFocus }: {
  disabled?: boolean; autoFocus?: boolean;
  parentItem: ItemRead; selected: number; onSelect: (id: number) => void;
}) {
  if (!parentItem.additional_editions?.length) return null;
  return <label>Edition
    <SelectField aria-label="Edition" disabled={disabled} autoFocus={autoFocus} value={selected} onChange={(event) => onSelect(Number(event.target.value))}>
      {[parentItem, ...parentItem.additional_editions].map((release, index) => {
        const platform = release.details?.type_name === "game" ? release.details.game_platform?.name : undefined;
        const name = [release.edition?.edition_label, platform, release.format?.name, release.release_date]
          .filter(Boolean).join(" · ");
        return <option key={release.id} value={release.id}>
          {index + 1}. {name || "Unnamed edition"} ({release.owned_copies.length} {release.owned_copies.length === 1 ? "copy" : "copies"})
        </option>;
      })}
    </SelectField>
  </label>;
}
