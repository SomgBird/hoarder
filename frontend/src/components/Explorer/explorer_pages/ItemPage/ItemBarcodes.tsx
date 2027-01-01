import type { ReactNode } from "react";
import type { BarcodeRead } from "@types";
import { encodeRetailBarcode } from "./retailBarcode";
import styles from "./ItemBarcodes.module.css";

const PRINT_MODULE_WIDTH_MM = 0.33;
const SCREEN_MODULE_WIDTH_PX = 2;

export function BarcodeEntry({ barcode, size = "screen" }: { barcode: BarcodeRead; size?: "screen" | "print" }) {
  const symbol = encodeRetailBarcode(barcode);
  const typeName = barcode.barcode_type?.name;

  function displayLength(modules: number) {
    return size === "print" ? `${(modules * PRINT_MODULE_WIDTH_MM).toFixed(2)}mm` : modules * SCREEN_MODULE_WIDTH_PX;
  }

  return <>
    {symbol.status === "encoded" && <svg aria-hidden="true" className={styles.symbol}
      viewBox={`0 0 ${symbol.width} ${symbol.height}`}
      width={displayLength(symbol.width)} height={displayLength(symbol.height)} shapeRendering="crispEdges">
      <rect width={symbol.width} height={symbol.height} fill="#fff" />
      <g fill="#000">
        {symbol.bars.map(bar => <rect key={bar.x} x={bar.x} y={symbol.top}
          width={bar.width} height={bar.height} />)}
      </g>
    </svg>}
    <div><span className={styles.value}>{barcode.code}</span>{typeName && ` (${typeName})`}</div>
    {symbol.status === "invalid" && <small>Text only. Check the digits and barcode type.</small>}
    {symbol.status === "unsupported" && <small>Text only. {typeName
      ? "This barcode type has no symbol in Hoarder." : "Choose a barcode type in Page Editor to show a symbol."}</small>}
  </>;
}

export function ItemBarcodes({ barcodes, actions }: { barcodes: BarcodeRead[]; actions?: ReactNode }) {
  return <>
    <div className={styles.heading}><h2>Barcodes</h2>{actions}</div>
    <ul className={styles.list}>
      {barcodes.map(barcode => <li key={barcode.id}><BarcodeEntry barcode={barcode} /></li>)}
    </ul>
  </>;
}
