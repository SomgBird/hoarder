import { Button, Input } from "@react95/core";
import { useEffect, useState } from "react";
import { articleService } from "@services/articleService";
import { referenceService } from "@services/referenceService";
import type { PageLink } from "@services/customPageService";
import { ArticleItemPicker } from "./ArticleItemPicker";
import fields from "./PageEditorWorkspace/PageEditorWorkspace.module.css";

export type PageTarget = { kind: PageLink["target_kind"]; id: number; title: string | null };

export function PageLinkPicker({ onChoose, onCancel }: {
  onChoose: (target: PageTarget) => void; onCancel: () => void;
}) {
  const [kind, setKind] = useState<PageTarget["kind"]>("item");
  return <div>
    <label htmlFor="page-link-kind">Link to</label>
    <select id="page-link-kind" value={kind} onChange={(event) => setKind(event.target.value as PageTarget["kind"])}>
      <option value="item">Catalog item</option><option value="article">Article</option><option value="franchise">Franchise page</option>
    </select>
    {kind === "item" ? <ArticleItemPicker onChoose={(target) => onChoose({ ...target, kind })} onCancel={onCancel} />
      : <PageTitlePicker key={kind} kind={kind} onChoose={onChoose} onCancel={onCancel} />}
  </div>;
}

function PageTitlePicker({ kind, onChoose, onCancel }: {
  kind: "article" | "franchise"; onChoose: (target: PageTarget) => void; onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ pages?: { id: number; title: string }[]; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const load = kind === "article" ? articleService.list(controller.signal)
      : referenceService.list("franchises", undefined, controller.signal).then((rows) => rows.map(({ id, name }) => ({ id, title: name })));
    load.then((pages) => {
      if (!controller.signal.aborted) setResult({ pages });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : "Could not load pages." });
    });
    return () => controller.abort();
  }, [kind, attempt]);
  const matches = result?.pages?.filter(({ title }) => title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <div>
    <label htmlFor="page-link-search">Search {kind === "article" ? "articles" : "franchises"}</label>
    <Input id="page-link-search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)} />
    {!result && <p role="status">Loading pages…</p>}
    {result?.error && <p role="alert">{result.error} <Button type="button" onClick={() => {
      setResult(undefined); setAttempt((value) => value + 1);
    }}>Retry</Button></p>}
    {matches && (matches.length ? <ul className={fields.credit_results} aria-label="Matching pages">
      {matches.map(({ id, title }) => <li key={id}><button type="button" onClick={() => onChoose({ kind, id, title })}>
        {title} (#{id})
      </button></li>)}
    </ul> : <p role="status">No matching pages.</p>)}
    <Button type="button" onClick={onCancel}>Cancel selection</Button>
  </div>;
}
