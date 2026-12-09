import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import { publicMetadata } from "@/data/seo";
import { AcademicPage, EmptyDirectory } from "@/components/academic-page";
import styles from "@/components/academic-catalog.module.css";
import { loadContent } from "@/data/load-content";

export function generateMetadata() { return publicMetadata("/research/"); }

export default async function ResearchPage() {
  const content = await loadContent();
  const { researchAreas } = content;
  return (
    <AcademicPage accent="Research" title="Research">
      <DirectoryFilters records={researchAreas.map(record => ({ id: record.id, category: record.category }))} facets={["category"]}>
      {researchAreas.length ? (
        <ul className={`${styles.catalog} ${styles.research}`} role="list">
          {researchAreas.map(({ id, title, description, category }) => (
            <li key={id} id={recordAnchor(id)} className={styles.entry} data-record tabIndex={-1}>
              <h2>{title}</h2>
              <p className={styles.description} data-record-description>{description}</p>
              {category && <p className={styles.meta} data-record-category>{category}</p>}
              <RelatedRecords content={content} id={id} />
            </li>
          ))}
        </ul>
      ) : <EmptyDirectory message="No research areas listed." hasMembers={content.people.length > 0} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
