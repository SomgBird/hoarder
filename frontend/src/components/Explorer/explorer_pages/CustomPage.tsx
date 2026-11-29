import { useEffect, useState } from "react";
import { customPageService, type CustomPageRead } from "@services/customPageService";
import { ApiError } from "@services/client";
import { AuthoredBlock } from "./AuthoredBlock";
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
    {page.blocks.map((block) => <AuthoredBlock key={block.id} block={block} />)}
  </article>;
}
