import type { ItemType } from "@types";

export function partTypes(type: ItemType | null): string[] {
  switch (type) {
    case "game": return ["Disc", "Cartridge", "Manual", "Box", "Accessory"];
    case "film": return ["Disc", "Tape", "Booklet", "Case"];
    case "book":
    case "journal_issue": return ["Volume", "Issue", "Insert", "Supplement", "Slipcase"];
    case "board_game": return ["Board", "Card", "Token", "Die", "Miniature", "Rulebook", "Box"];
    case "hardware": return ["Device", "Controller", "Cable", "Adapter", "Manual", "Box"];
    case "lego_set": return ["Piece", "Brick", "Minifigure", "Sticker sheet", "Manual", "Box"];
    case "figurine":
    case "miniature": return ["Figure", "Base", "Accessory", "Box"];
    default: return ["Manual", "Box", "Accessory"];
  }
}

export function presetType(types: string[], kind: string) {
  return types.find((type) => type.toLowerCase() === kind.trim().toLowerCase());
}

export function isGbaPlatform(name?: string) {
  return ["gba", "game boy advance"].includes(name?.trim().toLowerCase() ?? "");
}

export function isDisc(kind?: string) {
  return kind?.trim().toLowerCase() === "disc";
}

export function isCartridge(kind?: string) {
  return ["cartridge", "game"].includes(kind?.trim().toLowerCase() ?? "");
}
