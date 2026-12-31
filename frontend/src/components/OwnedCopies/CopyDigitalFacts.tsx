import { CatalogLabel } from "@components/CatalogLabel/CatalogLabel";
import type { OwnedCopyRead } from "@types";
import { digitalCopyLabels, redemptionLabels } from "./digitalCopyLabels";
import styles from "./OwnedCopies.module.css";

export function CopyDigitalFacts({ copy }: { copy: OwnedCopyRead }) {
  const access = copy.digital_entitlement;
  const evidence = copy.digital_evidence;
  const facts = [
    { label: digitalCopyLabels.license, value: access?.license, private: true },
    { label: digitalCopyLabels.redemption, value: access?.redemption && redemptionLabels[access.redemption], private: true },
    { label: digitalCopyLabels.access_start, value: access?.access_start, date: true, private: true },
    { label: digitalCopyLabels.expiry, value: access?.expiry, date: true, private: true },
    { label: digitalCopyLabels.obtained, value: evidence?.acquisition?.date, date: true, private: true },
    { label: digitalCopyLabels.installed_version, value: evidence?.game_build?.installed_version },
    { label: digitalCopyLabels.update_version, value: evidence?.game_build?.update_version },
    { label: digitalCopyLabels.checks, value: evidence?.file_report?.checks, private: true },
    { label: digitalCopyLabels.digest_scheme, value: evidence?.file_report?.digest_scheme, private: true },
    { label: digitalCopyLabels.digest, value: evidence?.file_report?.digest, private: true },
  ];
  return facts.map(({ label, value, date, private: isPrivate }) => value && <div key={label}
    className={isPrivate ? styles.privateFact : undefined}>
    <dt><CatalogLabel label={label} /></dt>
    <dd>{date ? <time dateTime={value}>{value}</time> : value}</dd>
  </div>);
}
