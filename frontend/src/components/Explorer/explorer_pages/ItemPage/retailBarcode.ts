import JsBarcode from "jsbarcode";
import type { BarcodeRead } from "@types";

const RETAIL_FORMATS = {
  "EAN-13": { format: "EAN13", digits: 13 },
  "EAN-8": { format: "EAN8", digits: 8 },
  "UPC-A": { format: "UPC", digits: 12 },
  "ISBN-13": { format: "EAN13", digits: 13 },
} as const;

const QUIET_ZONE_MODULES = 11;
const VERTICAL_PADDING_MODULES = 3;
const BAR_HEIGHT_MODULES = 69;

type Encoding = { data: string; options: { height: number } };
type Bar = { x: number; width: number; height: number };
type RetailBarcode =
  | { status: "unsupported" | "invalid" }
  | { status: "encoded"; bars: Bar[]; width: number; height: number; top: number };

export function encodeRetailBarcode(barcode: BarcodeRead): RetailBarcode {
  const typeName = barcode.barcode_type?.name;
  if (!typeName || !Object.hasOwn(RETAIL_FORMATS, typeName)) return { status: "unsupported" };

  const { format, digits } = RETAIL_FORMATS[typeName as keyof typeof RETAIL_FORMATS];
  const code = barcode.code.replace(/[ -]/g, "");
  // Require all digits, including the check digit, before passing the value to the encoder.
  if (code.length !== digits || /[^0-9]/.test(code)) return { status: "invalid" };
  if (typeName === "ISBN-13" && !/^(978|979[1-9])/.test(code)) return { status: "invalid" };

  const result: { encodings?: Encoding[] } = {};
  JsBarcode(result, code, {
    format,
    width: 1,
    height: BAR_HEIGHT_MODULES,
    displayValue: false,
    // Invalid checksums leave the encoding empty so the saved value can still be shown.
    valid: () => {},
  });
  if (!result.encodings?.length) return { status: "invalid" };

  const bars: Bar[] = [];
  let offset = QUIET_ZONE_MODULES;
  let tallestBar = 0;
  for (const { data, options: { height } } of result.encodings) {
    for (const run of data.matchAll(/1+/g)) {
      bars.push({ x: offset + run.index, width: run[0].length, height });
    }
    offset += data.length;
    tallestBar = Math.max(tallestBar, height);
  }
  return {
    status: "encoded",
    bars,
    width: offset + QUIET_ZONE_MODULES,
    height: tallestBar + 2 * VERTICAL_PADDING_MODULES,
    top: VERTICAL_PADDING_MODULES,
  };
}
