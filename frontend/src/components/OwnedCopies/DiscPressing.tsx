import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import { discPressingFields, ringKindLabels, type ObservedDisc } from "./discPressingFields";
import styles from "./OwnedCopies.module.css";

export function DiscPressing({ disc }: { disc?: ObservedDisc | null }) {
  if (!disc) return null;
  return <>
    {discPressingFields.map(([key, label]) => disc[key] != null && <div key={key}>
      <CatalogLabel label={label} /> <span className={styles.printedCode}>{disc[key]}</span>
    </div>)}
    {disc.ring_marks?.map(({ kind, location, value }) => <div key={JSON.stringify([kind, location, value])}>
      <CatalogLabel label={ringKindLabels[kind]} />{" "}
      {location && <span className={styles.printedCode}>{location} · </span>}
      <span className={styles.printedCode}>{value}</span>
    </div>)}
  </>;
}
