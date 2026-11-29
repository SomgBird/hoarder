import { useContext, type ReactNode } from "react";
import { ExplorerContext } from "./ExplorerContext";
import { collectionPath, type ExplorerLocation } from "./locations";

export function ExplorerLink({ to, children }: { to: ExplorerLocation; children: ReactNode }) {
  const explorer = useContext(ExplorerContext);
  return <a href={collectionPath(to)} onClick={(event) => {
    if (!explorer || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    explorer.navigate(to);
  }}>{children}</a>;
}
