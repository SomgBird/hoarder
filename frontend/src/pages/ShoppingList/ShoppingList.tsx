import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Frame, TitleBar } from "@react95/core";
import { Notepad2 } from "@react95/icons";
import { Link } from "react-router-dom";
import { editionSummary } from "@components/Wanted/editionSummary";
import { SearchDetails } from "@components/Wanted/WantedDetails";
import { HelpButton } from "@components/HelpButton/HelpButton";
import { ApiError } from "@services/client";
import { openSavedSearch } from "@services/openSavedSearch";
import { trackerService, type Search, type Wanted } from "@services/trackerService";
import styles from "./ShoppingList.module.css";

type OpenResult = { search: Search; outcome: "opened" | "blocked" | "failed" };
type Failure = { message: string; retry: () => void };

function describeOpenResults(results: OpenResult[]) {
  const opened = results.filter(({ outcome }) => outcome === "opened").length;
  const blocked = results.filter(({ outcome }) => outcome === "blocked").length;
  const failed = results.length - opened - blocked;
  return [
    opened > 0 && `Opened ${opened} of ${results.length} searches.`,
    blocked > 0 && "Use the individual links below for tabs that did not open.",
    failed > 0 && "Some searches could not be verified. Refresh and review their destinations.",
  ].filter(Boolean).join(" ");
}

export default function ShoppingList() {
  const [uncheckedOnly, setUncheckedOnly] = useState(false);
  const filter = useRef<HTMLButtonElement>(null);
  const [entries, setEntries] = useState<Wanted[]>();
  const [failure, setFailure] = useState<Failure>();
  const [status, setStatus] = useState("Loading shopping list…");
  const [busy, setBusy] = useState(true);
  const [openResults, setOpenResults] = useState<Record<string, OpenResult>>({});
  const lifetime = useRef<AbortController>(null);

  const loadShoppingList = useCallback(async function load(signal: AbortSignal, successMessage = "") {
    setBusy(true);
    setFailure(undefined);
    setStatus("Loading shopping list…");
    try {
      const savedEntries = await trackerService.list(signal);
      signal.throwIfAborted();
      setEntries(savedEntries);
      setStatus(successMessage);
    } catch {
      if (signal.aborted) return;
      setStatus("");
      setFailure({
        message: "Could not load saved searches. Check the server and try again.",
        retry: () => load(signal, successMessage),
      });
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    loadShoppingList(controller.signal);
    return () => controller.abort();
  }, [loadShoppingList]);

  function refresh() {
    setOpenResults({});
    const signal = lifetime.current?.signal;
    if (signal) void loadShoppingList(signal);
  }

  async function openSearches(entry: Wanted, searches: Search[]) {
    const signal = lifetime.current?.signal;
    if (!signal) return;
    setBusy(true);
    setStatus("Verifying saved searches…");
    const results = await Promise.all(searches.map(async (search): Promise<OpenResult> => {
      try {
        const outcome = await openSavedSearch({ itemId: entry.item.id, search, signal });
        return { search, outcome };
      } catch {
        return { search, outcome: "failed" };
      }
    }));
    if (signal.aborted) return;
    setOpenResults(previous => ({
      ...previous,
      ...Object.fromEntries(results.map(result => [result.search.id, result])),
    }));
    setStatus(describeOpenResults(results));
    setBusy(false);
  }

  async function markChecked({ itemId, search, checkedAt }: { itemId: number; search: Search; checkedAt: string }) {
    const signal = lifetime.current?.signal;
    if (!signal) return;
    setBusy(true);
    setFailure(undefined);
    setStatus("Recording check…");
    try {
      await trackerService.check({ itemId, id: search.id, check: { url: search.url, checked_at: checkedAt }, signal });
      signal.throwIfAborted();
    } catch (error) {
      if (signal.aborted) return;
      setStatus("");
      setFailure({
        message: error instanceof ApiError ? error.detail : "Could not record the check. Try again.",
        retry: () => markChecked({ itemId, search, checkedAt }),
      });
      setBusy(false);
      return;
    }
    await loadShoppingList(signal, "Check recorded.");
    if (uncheckedOnly && !signal.aborted) filter.current?.focus();
  }

  const all = entries ?? [];
  const unchecked = all.map(entry => ({
    ...entry, searches: entry.searches.filter(search => !search.last_checked_at),
  })).filter(entry => entry.searches.length);
  const visible = uncheckedOnly ? unchecked : all;
  const count = (items: Wanted[]) => items.reduce((total, entry) => total + entry.searches.length, 0);

  return <Frame className={styles.window} bgColor="$material" boxShadow="$out" padding="$3">
    <TitleBar title="Shopping List" icon={<Notepad2 variant="16x16_4" />}>
      <TitleBar.OptionsBox><HelpButton topic="shopping" /></TitleBar.OptionsBox>
    </TitleBar>
    <div className={styles.body}>
      <div className={styles.actions}>
        <Button aria-pressed={!uncheckedOnly} disabled={busy} onClick={() => setUncheckedOnly(false)}>
          All searches ({count(all)})
        </Button>
        <Button ref={filter} aria-pressed={uncheckedOnly} disabled={busy && !uncheckedOnly} onClick={() => setUncheckedOnly(true)}>
          Unchecked ({count(unchecked)})
        </Button>
        <Button disabled={busy} onClick={refresh}>Refresh</Button>
        <Link className={styles.manage} to="/tracker">Manage in Tracker</Link>
      </div>
      <div role="status">{status}</div>
      {failure && <div role="alert" className={styles.actions}>
        {failure.message} <Button disabled={busy} onClick={failure.retry}>Retry</Button>
      </div>}
      {entries?.length === 0 && <p>Your wanted list is empty. Add a wanted item in Tracker to get started.</p>}
      {uncheckedOnly && !!all.length && !unchecked.length && <p>No unchecked searches. Choose All searches to review earlier checks.</p>}
      <div className={styles.list} aria-busy={busy}>
        {visible.map(entry => <section key={entry.item.id} className={styles.item}>
          <div className={styles.actions}>
            <h2><Link to={`/collection-view?itemId=${entry.item.id}`}>#{entry.item.id} · {entry.item.title}</Link></h2>
            <span>{editionSummary(entry.item)}</span>
            {entry.searches.length > 1 && <Button disabled={busy} onClick={() => openSearches(entry, entry.searches)}>
              {uncheckedOnly ? "Open unchecked searches" : "Open all searches"} ({entry.searches.length})
            </Button>}
          </div>
          {!entry.searches.length && <p>No saved searches. Add a search for this item in Tracker.</p>}
          {entry.searches.map(search => {
            const result = openResults[search.id];
            const outcome = result?.search.url === search.url ? result.outcome : undefined;
            return <Frame key={search.id} bgColor="$inputBackground" boxShadow="$in" className={styles.search}>
              <SearchDetails search={search} />
              <div className={styles.actions}>
                {outcome === "blocked"
                  ? <a href={search.url} target="_blank" rel="noopener noreferrer"
                    aria-label={`Open ${search.name} in a new tab`}>Open in new tab</a>
                  : <Button disabled={busy || outcome === "failed"} onClick={() => openSearches(entry, [search])}>
                    Open search
                  </Button>}
                <Button disabled={busy} onClick={() =>
                  markChecked({ itemId: entry.item.id, search, checkedAt: new Date().toISOString() })}>
                  Mark checked
                </Button>
                {outcome === "failed" && <span>Refresh to review this link.</span>}
              </div>
            </Frame>;
          })}
        </section>)}
      </div>
    </div>
  </Frame>;
}
