import { trackerService, type Search } from "./trackerService";

export async function openSavedSearch({ itemId, search, signal }: {
  itemId: number;
  search: Search;
  signal?: AbortSignal;
}): Promise<"opened" | "blocked"> {
  // Reserve the tab during the click. Wait for verification before sending it to another site.
  const tab = window.open("about:blank", "_blank");
  try {
    if (tab) tab.opener = null;
    await trackerService.verify(itemId, search, signal);
    signal?.throwIfAborted();
    if (!tab || tab.closed) return "blocked";
    const link = tab.document.createElement("a");
    link.href = search.url;
    link.rel = "noreferrer";
    link.click();
    return "opened";
  } catch (error) {
    tab?.close();
    throw error;
  }
}
