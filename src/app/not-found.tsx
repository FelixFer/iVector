import Link from "next/link";
import { AcademicPage } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import type { Metadata } from "next";
import { privateRobots } from "@/data/seo";

export const metadata: Metadata = { title: "Page not found", robots: privateRobots };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1}>
        <AcademicPage accent="Not found" title="Page not found">
          <p>Check the address or return to the iVector Lab homepage.</p>
          <div className={styles.actions}><Link className="button" href="/">Back to home</Link></div>
        </AcademicPage>
      </main>
      <SiteFooter />
    </>
  );
}
