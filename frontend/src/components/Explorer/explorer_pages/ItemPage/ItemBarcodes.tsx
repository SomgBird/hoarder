import type { BarcodeRead } from "@types";
import { encodeRetailBarcode } from "./retailBarcode";
import styles from "./ItemBarcodes.module.css";

export function ItemBarcodes({ barcodes }: { barcodes: BarcodeRead[] }) {
  return <>
    <h2>Barcodes</h2>
    <ul className={styles.list}>
      {barcodes.map(barcode => {
        const symbol = encodeRetailBarcode(barcode);
        const typeName = barcode.barcode_type?.name;
        return <li key={barcode.id}>
          {symbol.status === "encoded" && <svg aria-hidden="true" className={styles.symbol}
            viewBox={`0 0 ${symbol.width} ${symbol.height}`}
            width={2 * symbol.width} height={2 * symbol.height} shapeRendering="crispEdges">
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
        </li>;
      })}
    </ul>
  </>;
}
