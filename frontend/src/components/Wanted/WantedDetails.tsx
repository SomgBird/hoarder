import type { Search } from "@services/trackerService";
import styles from "./WantedDetails.module.css";

export function SearchDetails({ search }: { search: Search }) {
  return <div className={styles.details}>
    <strong>{search.name}</strong>
    <div className={styles.metadata}>
      <details>
        <summary title={search.url}>{new URL(search.url).host}</summary>
        <div className={styles.address}>{search.url}</div>
      </details>
      <span>{search.last_checked_at
        ? `Last checked · ${new Date(search.last_checked_at).toLocaleString()}` : "Never checked"}</span>
    </div>
  </div>;
}
