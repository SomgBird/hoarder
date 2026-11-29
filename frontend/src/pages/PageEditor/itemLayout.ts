import { DEFAULT_SECTIONS, type ItemLayoutRead, type ItemLayoutWrite, type LayoutColumn, type SectionName } from "@config/pageLayouts";
export { SECTION_LABELS, PAGE_THEMES } from "@config/pageLayouts";
export type { ItemLayoutRead, ItemLayoutWrite, LayoutColumn } from "@config/pageLayouts";
import type { CustomPageRead } from "@services/customPageService";
import type { DraftImage } from "./GalleryEntryList";
import type { PageTarget } from "./PageLinkPicker";

export type DraftBlock = { column?: LayoutColumn } & (
  | { id: string; kind: "text"; text: string }
  | { id: string; kind: "gallery"; entries: DraftImage[] }
  | { id: string; kind: "link"; target: PageTarget | null }
  | { id: string; kind: "section"; section: SectionName }
);
export type DraftItemLayout = { theme: ItemLayoutWrite["theme"]; blocks: DraftBlock[] };

export function draftBlocks(blocks: (CustomPageRead["blocks"][number] | ItemLayoutRead["blocks"][number])[]): DraftBlock[] {
  return blocks.map((block) => {
    if (block.kind === "gallery") return { ...block, entries: block.entries.map((entry) => ({ ...entry, key: crypto.randomUUID() })) };
    if (block.kind === "link") return { id: block.id, kind: "link", column: "column" in block ? block.column : undefined,
      target: { kind: block.target_kind, id: block.target_id, title: block.target_title } };
    return block;
  });
}

export function defaultItemLayout(): DraftItemLayout {
  return { theme: "classic", blocks: DEFAULT_SECTIONS.map((section, index) => ({
    id: crypto.randomUUID(), kind: "section", section, column: index < 3 ? "main" : "sidebar",
  })) };
}

export function writeBlocks(blocks: DraftBlock[]): ItemLayoutWrite["blocks"] {
  return blocks.map((block, index) => {
    const base = { id: block.id, column: block.column ?? "main" };
    if (block.kind === "section") return { ...base, kind: "section", section: block.section };
    if (block.kind === "text") return { ...base, kind: "text", text: block.text };
    if (block.kind === "link") {
      if (!block.target) throw new Error(`Choose a target for link block ${index + 1}, or remove it.`);
      return { ...base, kind: "link", target_kind: block.target.kind, target_id: block.target.id };
    }
    if (!block.entries.length) throw new Error(`Add an image to gallery block ${index + 1}, or remove it.`);
    return { ...base, kind: "gallery", entries: block.entries.map(({ path, caption }) => ({ path, caption })) };
  });
}

export function previewLayout(layout: DraftItemLayout): ItemLayoutRead {
  return { theme: layout.theme ?? "classic", blocks: layout.blocks.map((block) => {
    const base = { id: block.id, column: block.column ?? "main" };
    if (block.kind === "link") return { ...base, kind: "link", target_kind: block.target?.kind ?? "item",
      target_id: block.target?.id ?? 0, target_title: block.target?.title ?? "Choose a linked record" };
    if (block.kind === "gallery") return { ...base, kind: "gallery", entries: block.entries.map(({ path, caption }) => ({ path, caption })) };
    return { ...block, ...base };
  }) };
}
