import { PageAccent } from "./page-accent";
import type { Accent } from "./accent-art";
import type { ReactNode } from "react";
import type { Resource } from "@/data/content";
import Link from "next/link";
import styles from "./academic-page.module.css";

export function AcademicPage({ title, accent, children }: { title: string; accent?: Accent; children: ReactNode }) {
  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.heading} data-accent={accent}><h1>{title}</h1>{accent && <PageAccent kind={accent} />}</header>
      {children}
    </div>
  );
}

export function ResourceLinks({ links }: { links?: readonly Resource[] }) {
  if (!links?.length) return null;

  return (
    <ul className={styles.resources} aria-label="Resources">
      {links.map(({ href, label }) => (
        <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" aria-describedby="external-link-description">{label}</a></li>
      ))}
    </ul>
  );
}

export function EmptyDirectory({ message, hasMembers }: { message: string; hasMembers: boolean }) {
  return <div className={styles.empty}>
    <p>{message}</p>
    <Link className={styles.emptyLink} href={hasMembers ? "/people/" : "/"}>
      {hasMembers ? "Meet the lab" : "Back to Home"}
    </Link>
  </div>;
}
