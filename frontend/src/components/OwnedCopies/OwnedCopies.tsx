import { useState, type ReactNode } from "react";
import { ImageViewer } from "@components/ImageViewer/ImageViewer";
import { copyPhotoUrl } from "@services";
import type { CopyPhotoRead, ItemRead, OwnedCopyRead } from "@types";
import { describePart, inventoryRows, stateLabels } from "./inventory";
import { FirmwareEvidence } from "./FirmwareEvidence";
import { CopyServiceHistory } from "./CopyServiceHistory";
import { CopyTestHistory } from "./CopyTestHistory";
import { CopyDigitalFacts } from "./CopyDigitalFacts";
import { DiscPressing } from "./DiscPressing";
import { describeCompleteness } from "./completeness";
import styles from "./OwnedCopies.module.css";

interface Props {
  item: ItemRead;
  actions?: (copy: OwnedCopyRead) => ReactNode;
}

export function OwnedCopies({ item, actions }: Props) {
  const copies = item.owned_copies;
  const [open, setOpen] = useState<CopyPhotoRead | null>(null);
  return <><section aria-label="Owned copies" inert={open !== null}>
    <h2>Owned copies</h2>
    <p>{copies.length
      ? `Owned through ${copies.length} recorded ${copies.length === 1 ? "copy" : "copies"}.`
      : `${item.is_owned ? "Owned" : "Not owned"}. No copies recorded.`}</p>
    {copies.map((copy) => <article key={copy.id} className={styles.copy} aria-label={`Copy #${copy.id}`}>
      <h3>Copy #{copy.id} · {copy.condition?.condition_type?.name ?? "Ungraded"}</h3>
      {copy.installed_firmware && <p><strong>Installed firmware</strong><br />{copy.installed_firmware}</p>}
      <FirmwareEvidence copy={copy} />
      {copy.completeness && <p><strong>Completeness</strong> · {describeCompleteness(copy.completeness)}</p>}
      {(copy.digital_entitlement || copy.digital_evidence) && <dl className={styles.digitalFacts}>
        <CopyDigitalFacts copy={copy} />
      </dl>}
      {copy.condition?.notes && <p><strong>Condition notes</strong><br />{copy.condition.notes}</p>}
      {copy.notes && <p><strong>Copy notes</strong><br />{copy.notes}</p>}
      <CopyInventoryList item={item} copy={copy} onOpenPhoto={setOpen} />
      <CopyServiceHistory item={item} copy={copy} />
      <CopyTestHistory item={item} copy={copy} />
      <CopyPhotoList copy={copy} onOpen={setOpen} />
      {actions?.(copy)}
    </article>)}
  </section>
    {open && <ImageViewer src={copyPhotoUrl(open.file_path)} name={open.name || `Photo #${open.id}`}
      caption={open.description} onClose={() => setOpen(null)} />}
  </>;
}

export function CopyPhotoList({ copy, onOpen }: { copy: OwnedCopyRead; onOpen: (photo: CopyPhotoRead) => void }) {
  const photos = copy.photos.filter((photo) => !photo.inventory_id);
  if (!photos.length) return null;
  return <ul className={styles.photos} aria-label={`Photos of copy #${copy.id}`}>
    {photos.map((photo) => <li key={photo.id}>
      <button type="button" onClick={() => onOpen(photo)} aria-label={`Open ${photo.name || "photo #" + photo.id}`}>
        <img src={copyPhotoUrl(photo.file_path)} alt="" width={80} height={80} loading="lazy" />
      </button>
      <span>{photo.description || photo.name || `Photo #${photo.id}`}</span>
    </li>)}
  </ul>;
}

export function InventoryPhotoList({ photos, inventoryId, onOpen }: {
  photos: CopyPhotoRead[];
  inventoryId?: string;
  onOpen: (photo: CopyPhotoRead) => void;
}) {
  if (!inventoryId) return null;
  const attached = photos.filter((photo) => photo.inventory_id === inventoryId);
  if (!attached.length) return null;
  return <ul className={styles.inventoryPhotos} aria-label="Inventory photos">
    {attached.map((photo) => {
      const name = photo.name || `Photo #${photo.id}`;
      return <li key={photo.id}>
        <button type="button" onClick={() => onOpen(photo)} aria-label={`Open ${name}`}>
          <img src={copyPhotoUrl(photo.file_path)} alt="" width={44} height={44} loading="lazy" />
        </button>
      </li>;
    })}
  </ul>;
}

export function CartridgeDetails({ line, expectedCodes = [] }: {
  line?: OwnedCopyRead["inventory"][number]; expectedCodes?: string[];
}) {
  const labelCodes = line?.label_product_codes ?? [];
  const hasDifferentLabel = expectedCodes.length > 0 && labelCodes.some((code) => !expectedCodes.includes(code));
  return <>
    {labelCodes.map((code, index) => <div key={index}>
      Label product code <span className={styles.printedCode}>{code}</span>
    </div>)}
    {labelCodes.length > 1 && <div>Multiple label product codes recorded</div>}
    {hasDifferentLabel && <div>Label differs from expected printed code{" "}
      <span className={styles.printedCode}>{expectedCodes.join(" / ")}</span>
    </div>}
    {line?.case_stamps?.map((stamp, index) => <div key={index}>Case stamp {stamp}</div>)}
    {line?.pcb_revisions?.map((revision) => <div key={revision}>PCB revision {revision}</div>)}
    {line?.panel_positions?.map((position) => <div key={position}>Panel position {position}</div>)}
    {line?.rom_markings?.map((value) => <div key={value}>ROM marking {value}</div>)}
    {line?.flash_markings?.map((value) => <div key={value}>Flash marking {value}</div>)}
    {line?.rtc_markings?.map((value) => <div key={value}>RTC marking {value}</div>)}
    {line?.battery_markings?.map((value) => <div key={value}>Battery cell marking {value}</div>)}
    {line?.save_memory_reports?.map(({ technology, source }) =>
      <div key={JSON.stringify([technology, source])}>
        Reported save memory type {technology}{source && ` · Source ${source}`}
      </div>)}
    {line?.gba_headers?.map(({ game_code, revision }) =>
      <div key={JSON.stringify([game_code, revision])}>
        GBA header{game_code != null && ` · Game code ${game_code}`}{revision != null && ` · Software revision ${revision}`}
      </div>)}
  </>;
}

export function CopyInventoryList({ item, copy, onOpenPhoto }: {
  item: ItemRead; copy: OwnedCopyRead; onOpenPhoto: (photo: CopyPhotoRead) => void;
}) {
  const rows = inventoryRows(item.components ?? [], copy.inventory ?? []);
  if (!rows.length) return null;
  return <ul aria-label={`Inventory of copy #${copy.id}`} className={styles.inventory}>
    {rows.map(({ part, line }) => <li key={part?.id ?? line?.id}>
      <strong>{part ? describePart(part) : line?.extra_label}</strong>
      {" — "}{stateLabels[line?.state ?? "unknown"]}
      {line?.quantity_seen != null && ` · seen ${line.quantity_seen}`}
      <CartridgeDetails line={line} expectedCodes={part?.printed_codes} />
      <DiscPressing disc={line?.observed_disc} />
      {line?.notes && <div>{line.notes}</div>}
      <InventoryPhotoList photos={copy.photos} inventoryId={line?.id} onOpen={onOpenPhoto} />
    </li>)}
  </ul>;
}
