import { useEffect, useState } from "react";
import { customPageService, type CustomPageRead } from "@services/customPageService";
import { ApiError } from "@services/client";
import { ExplorerLink } from "../ExplorerLink";
import { ArticleGallery } from "./ArticleGallery";
import { ErrorPage } from "./ErrorPage";
import styles from "./ExplorerMessage.module.css";

export function CustomPage({ id }: { id: number }) {
  const [page, setPage] = useState<CustomPageRead | null>(null);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    customPageService.get(id, controller.signal).then((saved) => {
      if (!controller.signal.aborted) setPage(saved);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause : new Error("Request failed."));
    });
    return () => controller.abort();
  }, [id]);
  if (error instanceof ApiError && error.status === 404) return <ErrorPage heading="Custom page not found"
    message={`There is no custom page with id ${id} in the collection.`} hint="Check the page number in the address." />;
  if (error) return <ErrorPage heading="Could not load custom page" message={error.message} hint="Choose Refresh to try again." />;
  if (!page) return <p role="status">Loading custom page…</p>;
  return <article className={styles.article}>
    <h1>{page.title}</h1>
    {page.blocks.map((block) => {
      if (block.kind === "text") return <p key={block.id}>{block.text}</p>;
      if (block.kind === "gallery") return <ArticleGallery key={block.id} entries={block.entries} />;
      if (block.target_title === null) return <p key={block.id}>Linked {block.target_kind} #{block.target_id} is unavailable.</p>;
      return <p key={block.id}><ExplorerLink to={{ page: block.target_kind, id: block.target_id }}>{block.target_title}</ExplorerLink></p>;
    })}
  </article>;
}
