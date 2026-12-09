import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import { publicMetadata } from "@/data/seo";
import { AcademicPage, EmptyDirectory, ResourceLinks } from "@/components/academic-page";
import styles from "@/components/academic-catalog.module.css";
import { loadContent } from "@/data/load-content";

export function generateMetadata() { return publicMetadata("/projects/"); }

export default async function ProjectsPage() {
  const content = await loadContent();
  const { projects } = content;
  return (
    <AcademicPage accent="Projects" title="Projects">
      <DirectoryFilters records={projects.map(record => ({ id: record.id, category: record.category, year: record.year }))} facets={["category","year"]}>
      {projects.length ? (
        <ul className={`${styles.catalog} ${styles.projects}`} role="list">
          {projects.map(({ id, title, subtitle, description, year, category, links }) => (
            <li key={id} id={recordAnchor(id)} className={styles.entry} data-record tabIndex={-1}>
              <h2>{title}</h2>
              {subtitle && <p className={styles.subtitle} data-record-subtitle>{subtitle}</p>}
              <p className={styles.description} data-record-description>{description}</p>
              {(year || category) && <div className={styles.meta}>
                {year && <time dateTime={String(year)}>{year}</time>}
                {category && <span data-record-category>{category}</span>}
              </div>}
              {!!links?.length && <div className={styles.resources}><ResourceLinks links={links} /></div>}
              <RelatedRecords content={content} id={id} />
            </li>
          ))}
        </ul>
      ) : <EmptyDirectory message="No projects listed." hasMembers={content.people.length > 0} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
