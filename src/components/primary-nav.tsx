"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { navigation } from "@/data/site";
import styles from "./site-shell.module.css";

export default function PrimaryNav() {
  const pathname = usePathname();
  const disclosure = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);

  useEffect(() => {
    const menu = disclosure.current;
    if (!menu) return;
    function dismissOutside(event: MouseEvent) {
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }
    document.addEventListener("click", dismissOutside);
    return () => document.removeEventListener("click", dismissOutside);
  }, []);

  function links(items: ReadonlyArray<(typeof navigation)[number]>, closeMenu = false) {
    return items.map(({ href, label }) => (
      <Link
        key={href}
        href={href}
        aria-current={pathname.replace(/\/$/, "") === href.replace(/\/$/, "") ? "page" : undefined}
        className={href === "/virtual-lab/" ? styles.labLink : undefined}
        onNavigate={closeMenu ? () => disclosure.current?.removeAttribute("open") : undefined}
      >
        {label}
      </Link>
    ));
  }

  return (
    <>
      <nav className={styles.desktopNav} aria-label="Primary">
        <div className={styles.navLinks}>{links(navigation.slice(0, -1))}</div>
        {links(navigation.slice(-1))}
      </nav>
      <details
        className={styles.mobileNav}
        ref={disclosure}
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && disclosure.current?.open) {
            disclosure.current.open = false;
            summary.current?.focus();
          }
        }}
      >
        <summary ref={summary}>
          Menu
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
            <path d="M1 3h2v2h2v2h2V5h2V3h2v3H9v2H7v2H5V8H3V6H1z" fill="currentColor" />
          </svg>
        </summary>
        <nav aria-label="Primary">{links(navigation, true)}</nav>
      </details>
    </>
  );
}
