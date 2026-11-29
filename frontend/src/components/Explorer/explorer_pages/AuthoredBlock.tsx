import type { CustomPageRead } from "@services/customPageService";
import { ExplorerLink } from "../ExplorerLink";
import { ArticleGallery } from "./ArticleGallery";

export function AuthoredBlock({ block }: { block: CustomPageRead["blocks"][number] }) {
  if (block.kind === "text") return <p style={{ whiteSpace: "pre-wrap" }}>{block.text}</p>;
  if (block.kind === "gallery") return <ArticleGallery entries={block.entries} />;
  if (block.target_title === null) return <p>Linked {block.target_kind} #{block.target_id} is unavailable.</p>;
  return <p><ExplorerLink to={{ page: block.target_kind, id: block.target_id }}>{block.target_title}</ExplorerLink></p>;
}
