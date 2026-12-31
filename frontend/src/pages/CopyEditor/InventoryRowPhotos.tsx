import { useRef, useState } from "react";
import { Button } from "@react95/core";
import { ImageViewer } from "@components/ImageViewer/ImageViewer";
import { imageRequirements, imageTypes, isValidImageFile } from "@services/imageUpload";
import { PhotoPreview, type DraftPhoto } from "./CopyPhotos";
import styles from "./CopyEditor.module.css";

export function InventoryRowPhotos({ title, photos, onAdd, onRemove }: {
  title: string;
  photos: DraftPhoto[];
  onAdd: (files: File[]) => void;
  onRemove: (key: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{ src: string; name: string; caption: string } | null>(null);
  const name = `Add photos for ${title}`;
  return <div className={styles.inventoryPhotoTools}>
    <Button type="button" aria-label={name} onClick={() => picker.current?.click()}>Add photos…</Button>
    <input ref={picker} aria-label={name} hidden type="file" multiple accept={imageTypes.join(",")} onChange={(event) => {
      const files = Array.from(event.target.files ?? []);
      const valid = files.filter(isValidImageFile);
      setError(valid.length === files.length ? "" : imageRequirements);
      if (valid.length) onAdd(valid);
      event.target.value = "";
    }} />
    {photos.length > 0 && <ul aria-label={`Photos for ${title}`}>
      {photos.map((photo) => {
        const filename = photo.file?.name || photo.saved?.name || `Photo #${photo.saved?.id}`;
        return <li key={photo.key}>
          <PhotoPreview photo={photo} name={filename} size={44}
            onOpen={(src) => setPreview({ src, name: filename, caption: photo.description })} />
          <Button type="button" aria-label={`Remove ${filename} from ${title}`}
            title={`Remove ${filename}`} onClick={() => onRemove(photo.key)}>×</Button>
        </li>;
      })}
    </ul>}
    {error && <p role="alert">{error}</p>}
    {preview && <ImageViewer {...preview} onClose={() => setPreview(null)} />}
  </div>;
}
