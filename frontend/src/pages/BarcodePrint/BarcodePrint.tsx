import { useEffect, useState } from "react";
import { Button, Checkbox, Frame, TitleBar } from "@react95/core";
import { Printer } from "@react95/icons";
import { Link, useSearchParams } from "react-router-dom";
import { editionItem } from "@components/editionItem";
import { EditionSelect } from "@components/EditionSelect";
import { BarcodeEntry } from "@components/Explorer/explorer_pages/ItemPage/ItemBarcodes";
import { collectionPath, parseRecordId } from "@components/Explorer/locations";
import { HelpButton } from "@components/HelpButton/HelpButton";
import { ApiError, itemService } from "@services";
import type { ItemRead } from "@types";
import styles from "./BarcodePrint.module.css";

type ItemResult = { item: ItemRead } | { error: string };

function PrintSheet({ item }: { item: ItemRead }) {
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const selectedCount = item.barcodes.length - excluded.size;
  const title = `#${item.id} · ${item.display_title}`;

  function includeBarcode(id: number, include: boolean) {
    setExcluded(previous => {
      const next = new Set(previous);
      if (include) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return <>
    <h1>Barcodes for {title}</h1>
    {item.barcodes.length === 0 ? <p>No saved barcodes. Add them in Page Editor → Edition.</p> : <>
      <div className={styles.controls}>
        <p>Choose the entries to print. Text-only entries print their saved value and explanation.</p>
      </div>
      <div className={`${styles.actions} ${styles.controls}`}>
        {item.barcodes.length > 1 && <>
          <Button disabled={!excluded.size} onClick={() => setExcluded(new Set())}>Select all</Button>
          <Button disabled={!selectedCount} onClick={() => setExcluded(new Set(item.barcodes.map(entry => entry.id)))}>
            Clear selection
          </Button>
        </>}
        <Button disabled={selectedCount === 0} onClick={() => window.print()}>Print selected…</Button>
        <span role="status">{selectedCount} of {item.barcodes.length} selected</span>
      </div>
      <ul aria-label="Saved barcodes" className={styles.entries}>
        {item.barcodes.map(barcode => {
          const isSelected = !excluded.has(barcode.id);
          const description = barcode.barcode_type ? `${barcode.code} (${barcode.barcode_type.name})` : barcode.code;
          return <li key={barcode.id} data-selected={isSelected}>
            <div className={styles.controls}>
              <Checkbox checked={isSelected} aria-label={`Include ${description}`}
                onChange={event => includeBarcode(barcode.id, event.target.checked)}>{`Include ${description}`}</Checkbox>
            </div>
            <BarcodeEntry barcode={barcode} size="print" />
          </li>;
        })}
      </ul>
    </>}
  </>;
}

function SavedBarcodes({ itemId }: { itemId: number }) {
  const [params] = useSearchParams();
  const [selected, setSelected] = useState(parseRecordId(params.get("editionId")) ?? undefined);
  const [result, setResult] = useState<ItemResult>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    itemService.get(itemId, controller.signal).then(item => {
      if (!controller.signal.aborted) setResult({ item });
    }).catch(error => {
      if (controller.signal.aborted) return;
      setResult({ error: error instanceof ApiError && error.status === 404
        ? "This item could not be found." : "Could not load the saved barcodes." });
    });
    return () => controller.abort();
  }, [itemId, attempt]);

  if (!result) return <p role="status">Loading saved barcodes…</p>;
  if ("error" in result) return <div role="alert" className={styles.screenOnly}>
    <p>{result.error}</p>
    <Button onClick={() => {
      setResult(undefined);
      setAttempt(previous => previous + 1);
    }}>Retry</Button>
  </div>;
  const item = editionItem(result.item, selected);
  return <>
    <div className={styles.screenOnly}>
      <EditionSelect parentItem={result.item} selected={item.id} onSelect={setSelected} />
    </div>
    <PrintSheet key={item.id} item={{ ...item, id: itemId }} />
  </>;
}

export default function BarcodePrint() {
  const [params] = useSearchParams();
  const itemId = parseRecordId(params.get("itemId"));
  const backPath = itemId ? collectionPath({ page: "item", id: itemId }) : "/collection-view";
  return <Frame as="main" data-barcode-print className={styles.sheet} bgColor="$material" boxShadow="$out" padding="$3">
    <div className={styles.screenOnly}>
      <TitleBar title="Print barcodes" icon={<Printer variant="16x16_4" />}>
        <TitleBar.OptionsBox><HelpButton topic="explorer" label="Help: Print barcodes" /></TitleBar.OptionsBox>
      </TitleBar>
      <p><Link to={backPath}>{itemId ? "Return to item" : "Open Collection Manager"}</Link></p>
    </div>
    {itemId ? <SavedBarcodes key={itemId} itemId={itemId} /> : <p>Open an item in Explorer to print its barcodes.</p>}
  </Frame>;
}
