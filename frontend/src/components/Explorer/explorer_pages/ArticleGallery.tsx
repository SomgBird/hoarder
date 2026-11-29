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
        <a href={coverUrl(image.path) ?? undefined} target="_blank" rel="noreferrer"
          aria-label={`Open gallery image ${index + 1}${image.caption ? `: ${image.caption}` : ""}`}
          onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            setOpen(index);
          }} aria-haspopup="dialog">
          <img src={coverUrl(image.path) ?? undefined} alt={image.caption || `Gallery image ${index + 1}`} loading="lazy" />
        </a>
        {image.caption && <figcaption>{image.caption}</figcaption>}
      </figure>)}
    </div>
    {entry && <ImageViewer src={coverUrl(entry.path)!} name={`Gallery image ${open! + 1}`}
      caption={entry.caption} onClose={() => setOpen(null)} />}
  </>;
}
