import { useState } from "react";
import { ImageViewer } from "@components/ImageViewer/ImageViewer";
import { coverUrl } from "@services";
import type { ArticleRead } from "@services/articleService";
import styles from "./ExplorerMessage.module.css";

type Gallery = Extract<ArticleRead["blocks"][number], { kind: "gallery" }>;

export function ArticleGallery({ entries }: { entries: Gallery["entries"] }) {
  const [open, setOpen] = useState<number | null>(null);
  const entry = open === null ? null : entries[open];
  return <>
    <div className={styles.gallery} aria-label="Article gallery">
      {entries.map((image, index) => <figure key={index}>
        <button type="button" aria-label={`Open gallery image ${index + 1}${image.caption ? `: ${image.caption}` : ""}`}
          onClick={() => setOpen(index)} aria-haspopup="dialog">
          <img src={coverUrl(image.file_path) ?? undefined} alt={image.caption || `Gallery image ${index + 1}`} loading="lazy" />
        </button>
        {image.caption && <figcaption>{image.caption}</figcaption>}
      </figure>)}
    </div>
    {entry && <ImageViewer src={coverUrl(entry.file_path)!} name={`Gallery image ${open! + 1}`}
      caption={entry.caption} onClose={() => setOpen(null)} />}
  </>;
}
