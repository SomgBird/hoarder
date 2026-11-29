import type { components } from "../types/api.generated";

export type ItemLayoutRead = components["schemas"]["ItemLayoutRead"];
export type ItemLayoutWrite = components["schemas"]["ItemLayoutWrite"];
export type LayoutColumn = "main" | "sidebar";
export type SectionName = components["schemas"]["SectionBlock"]["section"];
export const SECTION_LABELS: Record<SectionName, string> = {
  info: "Info", description: "Description", copies: "Owned copies", cover: "Cover", languages: "Languages", barcodes: "Barcodes",
};
export const DEFAULT_SECTIONS = ["info", "description", "copies", "cover", "languages", "barcodes"] as const;
export const PAGE_THEMES = { classic: "Classic", paper: "Paper", midnight: "Midnight" } as const;
