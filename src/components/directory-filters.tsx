"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { recordAnchor } from "@/data/records";
import { facetOptions, matchesFilters, type Facet, type FilterRecord, type Selection } from "./directory-filtering";
import styles from "./directory-filters.module.css";

const labels: Record<Facet, string> = { category: "Category", year: "Year", role: "Role" };

export function DirectoryFilters({ records, facets, children, memberCount = false }: { records: readonly FilterRecord[]; facets: readonly Facet[]; children: ReactNode; memberCount?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const lastSelect = useRef<HTMLSelectElement>(null);
  const hiddenAnchor = useRef<HTMLElement>(null);
  const id = useId();
  const [ready, setReady] = useState(false);
  const [selection, setSelection] = useState<Selection>({});
  const options = facets.map(facet => ({ facet, values: facetOptions(records, facet) })).filter(({ values }) => values.length >= 2);
  const count = records.filter(record => matchesFilters(record, selection)).length;
  const filtered = Object.values(selection).some(Boolean);
  const total = records.length;
  const countLabel = memberCount
    ? `${filtered ? `${count} of ` : ""}${total} ${total === 1 ? "member" : "members"}`
    : `${count} of ${total} records`;

  useEffect(() => { const frame = requestAnimationFrame(() => setReady(true)); return () => cancelAnimationFrame(frame); }, []);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    for (const record of records) {
      const row = document.getElementById(recordAnchor(record.id));
      if (row && container.contains(row)) row.hidden = !matchesFilters(record, selection);
    }
    container.querySelectorAll<HTMLElement>("[data-record-group]").forEach(group => {
      group.hidden = !group.querySelector("[data-record]:not([hidden])");
    });
    const target = hiddenAnchor.current;
    if (target && !target.hidden) {
      hiddenAnchor.current = null;
      target.scrollIntoView();
      target.focus({ preventScroll: true });
    }
  }, [records, selection]);

  useEffect(() => {
    let frame = 0;
    function reveal(fragment: string) {
      let anchor: string;
      try { anchor = decodeURIComponent(fragment.slice(1)); } catch { return; }
      const target = document.getElementById(anchor);
      if (!target?.hasAttribute("data-record") || !root.current?.contains(target)) return;
      cancelAnimationFrame(frame);
      if (target.hidden) {
        hiddenAnchor.current = target;
        setSelection({});
        return;
      }
      hiddenAnchor.current = null;
      frame = requestAnimationFrame(() => { target.scrollIntoView(); target.focus({ preventScroll: true }); });
    }
    const onHashChange = () => reveal(location.hash);
    function onLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search && url.hash) reveal(url.hash);
    }
    onHashChange(); window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onLink);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("hashchange", onHashChange); document.removeEventListener("click", onLink); };
  }, []);

  return <div ref={root} className={styles.directory}>
    {ready && options.length > 0 && <div className={styles.filters} data-members={memberCount || undefined} role="group" aria-label="Directory filters">
      {options.map(({ facet, values }) => <label key={facet} htmlFor={`${id}-${facet}`}>
        {labels[facet]}
        <select id={`${id}-${facet}`} value={selection[facet] || ""} onChange={event => {
          const { value } = event.currentTarget;
          lastSelect.current = event.currentTarget;
          setSelection(previous => ({ ...previous, [facet]: value }));
        }}>
          <option value="">All {facet === "category" ? "categories" : `${facet}s`}</option>
          {values.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>)}
      <p role="status">{countLabel}</p>
      {filtered && <button type="button" className="button button-secondary" onClick={() => {
        setSelection({});
        lastSelect.current?.focus();
      }}>Reset filters</button>}
    </div>}
    {ready && options.length > 0 && count === 0 && <p className={styles.empty}>No matching records.</p>}
    {children}
  </div>;
}
