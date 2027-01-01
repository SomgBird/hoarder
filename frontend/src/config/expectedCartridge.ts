import type { ItemRead } from "@types";

type ExpectedCartridge = NonNullable<ItemRead["components"][number]["expected_cartridge"]>;

export const expectedCartridgeFields = [
  ["family", "Cartridge family"],
  ["territory", "Territory code"],
] as const satisfies readonly [keyof ExpectedCartridge, string][];

export const cartridgeSuggestions = {
  family: ["Game Boy Game Pak", "Game Boy Advance Game Pak", "Nintendo DS Game Card", "NES Game Pak",
    "Nintendo Switch Game Card"],
  territory: ["USA", "JPN", "EUR"],
} satisfies Record<keyof ExpectedCartridge, string[]>;
