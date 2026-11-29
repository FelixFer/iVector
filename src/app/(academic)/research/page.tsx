import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import type { Metadata } from "next";
import { AcademicPage, EmptyDirectory } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";

export const metadata: Metadata = {
  title: "Research",
  description: "Research areas at iVector Lab.",
};

export default async function ResearchPage() {
  const content = await loadContent();
  const { researchAreas } = content;
  return (
    <AcademicPage accent="Research" title="Research">
      <DirectoryFilters records={researchAreas.map(record => ({ id: record.id, category: record.category }))} facets={["category"]}>
      {researchAreas.length ? (
        <ul className={styles.rows}>
          {researchAreas.map(({ id, title, description, category }) => (
            <li key={id} id={recordAnchor(id)} className={styles.recordRow} data-record tabIndex={-1}>
              {category && <p className={styles.meta}>{category}</p>}
              <div className={styles.recordBody}>
                <h2>{title}</h2>
                <p>{description}</p>
                <RelatedRecords content={content} id={id} />
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyDirectory message="No research areas listed." hasMembers={content.people.length > 0} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
