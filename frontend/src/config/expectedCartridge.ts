import type { ItemRead } from "@types";

export type ExpectedCartridge = NonNullable<ItemRead["components"][number]["expected_cartridge"]>;

export const expectedCartridgeFields = [
  ["family", "Cartridge family"],
  ["territory", "Territory code"],
  ["printed_revision", "Printed revision"],
  ["pcb_revision", "Expected board"],
  ["memory_type", "Save technology"],
  ["sensors", "Sensors"],
  ["link_mode", "Link features"],
] as const satisfies readonly [Exclude<keyof ExpectedCartridge, "rtc">, string][];

export const cartridgeSuggestions: Partial<Record<(typeof expectedCartridgeFields)[number][0], string[]>> = {
  family: ["Game Boy Game Pak", "Game Boy Advance Game Pak", "Nintendo DS Game Card", "NES Game Pak",
    "Nintendo Switch Game Card"],
  territory: ["USA", "JPN", "EUR"],
  memory_type: ["SRAM", "EEPROM", "Flash", "Host storage", "None"],
  sensors: ["Tilt", "Gyroscope", "Light sensor", "None"],
  link_mode: ["Link cable", "Single-cartridge multiplayer", "Wireless adapter", "None"],
};

export const cartridgeClockLabel = "Real-time clock";

export function cartridgeClockText(clock: boolean) {
  return clock ? "Present" : "Absent";
}

export function expectedCartridgeFacts(details?: ExpectedCartridge | null) {
  const facts: { key: keyof ExpectedCartridge; label: string; value: string }[] = [];
  for (const [key, label] of expectedCartridgeFields) {
    const value = details?.[key];
    if (value?.trim()) facts.push({ key, label, value });
  }
  if (details?.rtc != null) facts.push({ key: "rtc", label: cartridgeClockLabel, value: cartridgeClockText(details.rtc) });
  return facts;
}
