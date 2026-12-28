import { Tooltip } from "@react95/core";
import { useEffect, useState } from "react";
import { catalogHint } from "@config/catalogHints";
import styles from "./CatalogLabel.module.css";

interface Props {
  label: string;
  hint?: string;
  required?: boolean;
  htmlFor?: string;
}

// Keep wrapped React95 tips inside the visible portion of a scrolling editor or item page.
function placeHint(element: HTMLElement) {
  const bounds = element.getBoundingClientRect();
  let left = 0;
  let right = window.innerWidth;
  let top = 0;
  let bottom = window.innerHeight;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const style = window.getComputedStyle(parent);
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    const rect = parent.getBoundingClientRect();
    left = Math.max(left, rect.left);
    right = Math.min(right, rect.right);
    top = Math.max(top, rect.top);
    bottom = Math.min(bottom, rect.bottom);
  }
  const margin = 8;
  const width = Math.min(264, right - left - 2 * margin);
  const start = Math.max(left + margin, Math.min(bounds.left, right - width - margin));
  element.style.setProperty("--hint-width", `${width}px`);
  element.style.setProperty("--hint-left", `${start - bounds.left}px`);
  // Prefer the space above the label so the field stays visible while reading.
  const spaceAbove = bounds.top - top;
  element.dataset.above = String(spaceAbove >= 100 || spaceAbove > bottom - bounds.bottom);
}

export function CatalogLabel({ label, hint = catalogHint(label), required, htmlFor }: Props) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (!hovered && !focused) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setDismissed(true);
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [hovered, focused]);

  const text = required ? `${label}\u00a0*` : label;
  const caption = htmlFor ? <label htmlFor={htmlFor}>{text}</label> : text;
  if (!hint) return caption;
  return <Tooltip text={hint} delay={400} className={styles.hint} tabIndex={0}
    aria-description={hint}
    data-dismissed={dismissed}
    onPointerEnter={(event) => {
      placeHint(event.currentTarget);
      setDismissed(false);
      setHovered(true);
    }}
    onPointerLeave={() => setHovered(false)}
    onFocus={(event) => {
      placeHint(event.currentTarget);
      setDismissed(false);
      setFocused(event.currentTarget.matches(":focus-visible"));
    }}
    onBlur={() => setFocused(false)}>
    {caption}
    {focused && !dismissed && <span className={styles.keyboardTip} role="tooltip">{hint}</span>}
  </Tooltip>;
}
