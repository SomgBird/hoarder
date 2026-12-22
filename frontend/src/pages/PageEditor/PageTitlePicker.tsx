import { Button, Input } from "@react95/core";
import { useEffect, useState } from "react";
import fields from "./PageEditorWorkspace/PageEditorWorkspace.module.css";

type PageSummary = { id: number; title: string };

export function PageTitlePicker({ label, loadPages, onChoose, onCancel }: {
  label: string;
  loadPages: (signal: AbortSignal) => Promise<PageSummary[]>;
  onChoose: (target: PageSummary) => void;
  onCancel?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ pages?: PageSummary[]; error?: string }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    loadPages(controller.signal).then((pages) => {
      if (!controller.signal.aborted) setResult({ pages });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setResult({ error: cause instanceof Error ? cause.message : "Could not load pages." });
    });
    return () => controller.abort();
  }, [loadPages, attempt]);
  const search = query.trim().toLocaleLowerCase();
  const matches = result?.pages?.filter(({ title }) => title.toLocaleLowerCase().includes(search));
  return <div>
    <label htmlFor="page-link-search">{label}</label>
    <Input id="page-link-search" autoFocus={!!onCancel} value={query} onChange={(event) => setQuery(event.target.value)} />
    {!result && <p role="status">Loading pages…</p>}
    {result?.error && <p role="alert">{result.error} <Button type="button" onClick={() => {
      setResult(undefined); setAttempt((value) => value + 1);
    }}>Retry</Button></p>}
    {matches && (matches.length ? <ul className={fields.credit_results} aria-label="Matching pages">
      {matches.map(({ id, title }) => <li key={id}><button type="button" onClick={() => onChoose({ id, title })}>
        {title} (#{id})
      </button></li>)}
    </ul> : <p role="status">{search ? "No matching pages." : "No pages of this type yet."}</p>)}
    {onCancel && <Button type="button" onClick={onCancel}>Cancel selection</Button>}
  </div>;
}
