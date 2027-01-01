import { useEffect, useRef, useState } from "react";
import { Button, Fieldset, Frame, Input, TitleBar } from "@react95/core";
import { ComputerFind } from "@react95/icons";
import { Link } from "react-router-dom";
import { editionSummary } from "@components/Wanted/editionSummary";
import { SearchDetails } from "@components/Wanted/WantedDetails";
import { HelpButton } from "@components/HelpButton/HelpButton";
import { SelectField } from "@components/SelectField/SelectField";
import { itemService } from "@services/itemService";
import { ApiError } from "@services/client";
import { trackerService, isDestination, type Search, type Wanted } from "@services/trackerService";
import { openSavedSearch } from "@services/openSavedSearch";
import styles from "./Tracker.module.css";

type Draft = { itemId: number; id: string; previous?: Search; name: string; url: string };
type Failure = { message: string; retry?: () => void };

function describeError(error: unknown) {
  if (error instanceof ApiError) return error.detail;
  return "Could not reach Tracker. Check the server and try again.";
}

function CatalogPicker({ disabled, onAdd }: { disabled: boolean; onAdd: (id: number) => void }) {
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<Awaited<ReturnType<typeof itemService.list>>>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    itemService.list({ query, offset, signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setPage(result);
    }).catch(error => {
      if (!controller.signal.aborted) setError(describeError(error));
    });
    return () => controller.abort();
  }, [query, offset, attempt]);

  function loadPage(next: number) {
    setSelection("");
    setOffset(next);
    setError("");
    setPage(undefined);
    setAttempt(value => value + 1);
  }

  return <Fieldset legend="Add a catalog item" className={`${styles.group} ${styles.catalog}`} disabled={disabled}>
    <label>Find by title<Input autoFocus value={query} onChange={event => {
      setQuery(event.target.value);
      loadPage(0);
    }} /></label>
    {error ? <div role="alert">{error} <Button onClick={() => loadPage(offset)}>Retry</Button></div>
      : !page ? <span>Searching…</span>
      : !page.items.length ? <span>{query ? "No matching titles." : "Create an item in Collection Manager first."}</span>
      : <form className={styles.picker} onSubmit={event => {
        event.preventDefault();
        if (selection) onAdd(Number(selection));
      }}>
        <SelectField name="item" aria-label="Catalog item" required value={selection} onChange={event => setSelection(event.target.value)}>
          <option value="" disabled>Choose an item…</option>
          {page.items.map(item => <option key={item.id} value={item.id}>
            #{item.id} · {item.title} ({item.item_type})
          </option>)}
        </SelectField>
        <Button type="submit" disabled={!selection}>Add to wanted</Button>
        {page.total > page.limit && <div className={styles.actions}>
          <Button type="button" disabled={!offset} onClick={() => loadPage(offset - page.limit)}>Previous</Button>
          <Button type="button" disabled={offset + page.limit >= page.total}
            onClick={() => loadPage(offset + page.limit)}>Next</Button>
        </div>}
      </form>}
  </Fieldset>;
}

export default function Tracker() {
  const [entries, setEntries] = useState<Wanted[]>();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const list = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<Draft>();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    trackerService.list(controller.signal).then(result => {
      if (!controller.signal.aborted) setEntries(result);
    }).catch(error => {
      if (!controller.signal.aborted) setFailure({ message: describeError(error) });
    });
    return () => controller.abort();
  }, []);

  async function refresh() {
    setBusy(true);
    setFailure(undefined);
    try {
      setEntries(await trackerService.list());
    } catch (error) {
      setFailure({ message: describeError(error), retry: refresh });
    } finally {
      setBusy(false);
    }
  }

  async function change(action: () => Promise<void>, message: string) {
    setBusy(true);
    setFailure(undefined);
    setNotice("");
    try {
      await action();
      setAdding(false);
      setDraft(undefined);
      setNotice(message);
      await refresh();
    } catch (error) {
      setFailure({ message: describeError(error), retry: () => change(action, message) });
      setBusy(false);
    }
  }

  async function openSearch(itemId: number, search: Search) {
    setFailure(undefined);
    try {
      if (await openSavedSearch({ itemId, search }) === "blocked") {
        setFailure({ message: "Allow popups for Hoarder or expand the site name and copy the address into a new tab." });
      }
    } catch (error) {
      setFailure({ message: error instanceof Error ? error.message : describeError(error) });
    }
  }

  function edit(current: Draft) {
    setFailure(undefined);
    setNotice("");
    setDraft(current);
  }

  function save(current: Draft) {
    const { itemId, id, previous } = current;
    const url = current.url.trim();
    const name = current.name.trim();
    if (!name || !isDestination(url)) {
      setFailure({ message: "Enter a name and a full HTTP or HTTPS address without login details." });
      return;
    }
    if (previous && previous.url !== url && !window.confirm("Changing the destination clears Last checked. Save it?")) return;
    void change(() => trackerService.save({ itemId, id, draft: { name, url, previous } }), "Search saved.");
  }

  function filterItems(value: string) {
    setFilter(value);
    if (list.current) list.current.scrollTop = 0;
  }

  function toggleSearches(itemIds: number[], shouldCollapse: boolean) {
    setCollapsed(previous => {
      const next = new Set(previous);
      for (const id of itemIds) {
        if (shouldCollapse) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  const locked = busy || !!draft;
  const query = filter.trim().toLowerCase();
  const visible = entries?.filter(({ item, searches }) =>
    !query || item.title.toLowerCase().includes(query) || `#${item.id}`.includes(query)
    || item.item_type?.toLowerCase().includes(query) || editionSummary(item).toLowerCase().includes(query)
    || searches.some(search => search.name.toLowerCase().includes(query))) ?? [];
  const withSearches = visible.filter(entry => entry.searches.length).map(entry => entry.item.id);
  const allCollapsed = withSearches.length > 0 && withSearches.every(id => collapsed.has(id));
  return <Frame className={styles.window} bgColor="$material" boxShadow="$out" padding="$3">
    <TitleBar title="Tracker" icon={<ComputerFind variant="16x16_4" />}>
      <TitleBar.OptionsBox><HelpButton topic="tracker" /></TitleBar.OptionsBox>
    </TitleBar>
    <div className={styles.body} aria-busy={busy}>
      <div className={styles.actions}>
        <strong>Wanted {entries && (query ? `(${visible.length} of ${entries.length})` : `(${entries.length})`)}</strong>
        <Input className={styles.filter} aria-label="Filter wanted items" placeholder="Filter wanted items…"
          disabled={locked} value={filter} onChange={event => filterItems(event.target.value)} />
        <Button disabled={locked || !filter} onClick={() => filterItems("")}>Clear</Button>
        <Button aria-expanded={adding} disabled={locked || !entries} onClick={() => setAdding(!adding)}>
          {adding ? "Close picker" : "Add wanted item…"}
        </Button>
      </div>
      {adding && <CatalogPicker disabled={locked} onAdd={id =>
        change(() => trackerService.add(id), `Item #${id} is on your wanted list.`)} />}
      <div className={styles.actions}>
        <Button disabled={locked || !withSearches.length} onClick={() => toggleSearches(withSearches, !allCollapsed)}>
          {allCollapsed ? "Expand all" : "Collapse all"}
        </Button>
        <Button disabled={locked} onClick={refresh}>Refresh</Button>
        <Link className={styles.shopping} to="/shopping-list">Shopping List</Link>
      </div>
      <span role="status">{busy ? "Working…" : notice}</span>
      {failure && <div role="alert">{failure.message}{" "}
        {(failure.retry || !entries) && <Button disabled={busy} onClick={failure.retry ?? refresh}>Retry</Button>}
      </div>}
      <div className={styles.list} ref={list} role="region" aria-label="Wanted items" tabIndex={0}>
        {entries?.length === 0 && <p>Your wanted list is empty. Add an item above to start tracking searches.</p>}
        {!!entries?.length && !visible.length && <p>No matching wanted items.</p>}
        {visible.map(({ item, searches }) => <section key={item.id} className={styles.item}>
          <div className={styles.actions}>
            <Link to={`/collection-view?itemId=${item.id}`}>#{item.id} · {item.title}</Link>
            <span>{editionSummary(item)} · {item.is_owned ? "Owned" : "No ownership recorded"}</span>
          </div>
          <div className={styles.actions}>
            <Button disabled={!searches.length} aria-expanded={!collapsed.has(item.id) && !!searches.length}
              aria-controls={`searches-${item.id}`} onClick={() => toggleSearches([item.id], !collapsed.has(item.id))}>
              {collapsed.has(item.id) || !searches.length ? "+" : "−"} Searches ({searches.length})
            </Button>
            <Button disabled={locked} onClick={() => {
              toggleSearches([item.id], false);
              edit({ itemId: item.id, id: crypto.randomUUID(), name: "", url: "" });
            }}>Add search</Button>
            <details className={styles.options}>
              <summary>Item options</summary>
              <Button disabled={locked} onClick={() => {
                const count = searches.length;
                const effect = count ? ` This also deletes ${count} saved ${count === 1 ? "search" : "searches"}.` : "";
                if (window.confirm(`Remove ${item.title} from wanted?${effect} The item and copies will stay.`))
                  void change(() => trackerService.remove(item.id), "Removed from wanted.");
              }}>Remove from wanted</Button>
            </details>
          </div>
          {draft?.itemId === item.id && <form className={styles.group} onSubmit={event => {
            event.preventDefault();
            save(draft);
          }}>
            <label>Search name<Input autoFocus required disabled={busy} value={draft.name}
              onChange={event => { edit({ ...draft, name: event.target.value }); }} /></label>
            <label>Search URL<Input required disabled={busy} value={draft.url} placeholder="https://"
              onChange={event => { edit({ ...draft, url: event.target.value }); }} /></label>
            <div className={styles.actions}>
              <Button type="submit" disabled={busy}>Save search</Button>
              <Button type="button" disabled={busy} onClick={() => { setDraft(undefined); setFailure(undefined); }}>Cancel</Button>
            </div>
          </form>}
          <div id={`searches-${item.id}`} hidden={collapsed.has(item.id) || !searches.length}>
            {searches.map(search => <Frame key={search.id} className={styles.search} bgColor="$inputBackground" boxShadow="$in">
              <SearchDetails search={search} />
              <div className={styles.actions}>
                <Button disabled={locked} onClick={() => openSearch(item.id, search)}>Open search</Button>
                <Button disabled={locked} onClick={() => {
                  const check = { url: search.url, checked_at: new Date().toISOString() };
                  void change(() => trackerService.check({ itemId: item.id, id: search.id, check }), "Check recorded.");
                }}>Mark checked</Button>
                <details className={styles.options}>
                  <summary>More</summary>
                  <Button disabled={locked} onClick={() => edit({
                    ...search, itemId: item.id, previous: search,
                  })}>Edit</Button>
                  <Button disabled={locked} onClick={() => {
                    if (window.confirm(`Delete the saved search “${search.name}”?`))
                      void change(() => trackerService.deleteSearch(item.id, search.id), "Search deleted.");
                  }}>Delete</Button>
                </details>
              </div>
            </Frame>)}
          </div>
        </section>)}
      </div>
    </div>
  </Frame>;
}
