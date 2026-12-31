import { Controls3000, FileText, Wangimg130 } from "@react95/icons";
import { FirmwareEvidence } from "@components/OwnedCopies/FirmwareEvidence";
import { CopyDigitalFacts } from "@components/OwnedCopies/CopyDigitalFacts";
import { DiscPressing } from "@components/OwnedCopies/DiscPressing";
import { CopyPhotoList, CartridgeDetails, InventoryPhotoList } from "@components/OwnedCopies/OwnedCopies";
import { describeCompleteness } from "@components/OwnedCopies/completeness";
import { inventoryRows, stateLabels } from "@components/OwnedCopies/inventory";
import type { CopyPhotoRead, ItemRead, OwnedCopyRead } from "@types";
import { CopyHistoryLog } from "./CopyHistoryLog";
import styles from "./CopyEditor.module.css";

interface Props {
  item: ItemRead;
  copy: OwnedCopyRead;
  onOpenPhoto: (photo: CopyPhotoRead) => void;
}

export function CopyDetails({ item, copy, onOpenPhoto }: Props) {
  const rows = inventoryRows(item.components ?? [], copy.inventory ?? []);
  const hasHistory = !!copy.service_events?.length || !!copy.test_events?.length;
  const title = `Copy #${copy.id} details`;
  const generalPhotoCount = copy.photos.filter((photo) => !photo.inventory_id).length;

  return <section className={styles.details} aria-label={title} tabIndex={0}>
    <h2 className={styles.sectionTitle}><FileText variant="16x16_4" aria-hidden="true" />{title}</h2>
    <div className={styles.detailBody}>
      <dl className={styles.facts}>
        <div><dt>Condition</dt><dd>{copy.condition?.condition_type?.name ?? "Ungraded"}</dd></div>
        <div><dt>Completeness</dt><dd>{describeCompleteness(copy.completeness)}</dd></div>
        {copy.installed_firmware && <div><dt>Installed firmware</dt><dd>{copy.installed_firmware}</dd></div>}
        <CopyDigitalFacts copy={copy} />
        {copy.condition?.notes && <div><dt>Condition notes</dt><dd>{copy.condition.notes}</dd></div>}
        {copy.notes && <div><dt>Copy notes</dt><dd>{copy.notes}</dd></div>}
      </dl>
      <FirmwareEvidence copy={copy} />
      {!!rows.length && <section>
        <h3><Controls3000 variant="16x16_4" aria-hidden="true" />Inventory</h3>
        <ul className={styles.parts} aria-label={`Inventory of copy #${copy.id}`}>
          {rows.map(({ part, line }) => <li key={part?.id ?? line?.id}>
            <span>{part?.label ?? line?.extra_label}{part?.optional && " · optional"}</span>
            <strong>{stateLabels[line?.state ?? "unknown"]}</strong>
            <span>{line?.quantity_seen ?? "—"}{part?.quantity != null && ` of ${part.quantity}`}</span>
            <CartridgeDetails line={line} expectedCodes={part?.printed_codes} />
            <DiscPressing disc={line?.observed_disc} />
            {line?.notes && <div>{line.notes}</div>}
            <InventoryPhotoList photos={copy.photos} inventoryId={line?.id} onOpen={onOpenPhoto} />
          </li>)}
        </ul>
      </section>}
      {generalPhotoCount > 0 && <section>
        <h3><Wangimg130 variant="16x16_4" aria-hidden="true" />Photos ({generalPhotoCount})</h3>
        <CopyPhotoList copy={copy} onOpen={onOpenPhoto} />
      </section>}
      {hasHistory && <CopyHistoryLog item={item} copy={copy} />}
    </div>
  </section>;
}
