import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import type { Metadata } from "next";
import { AcademicPage, EmptyDirectory, ResourceLinks } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";

export const metadata: Metadata = {
  title: "Projects",
  description: "Projects and related resources from iVector Lab.",
};

export default async function ProjectsPage() {
  const content = await loadContent();
  const { projects } = content;
  return (
    <AcademicPage accent="Projects" title="Projects">
      <DirectoryFilters records={projects.map(record => ({ id: record.id, category: record.category, year: record.year }))} facets={["category","year"]}>
      {projects.length ? (
        <ul className={styles.rows}>
          {projects.map(({ id, title, subtitle, description, year, category, links }) => (
            <li key={id} id={recordAnchor(id)} className={styles.recordRow} data-record tabIndex={-1}>
              {(year || category) && <div className={styles.meta}>
                {year && <time dateTime={String(year)}>{year}</time>}
                {category && <span>{category}</span>}
              </div>}
              <div className={styles.recordBody}>
                <h2>{title}</h2>
                {subtitle && <p><strong>{subtitle}</strong></p>}
                <p>{description}</p>
                <ResourceLinks links={links} />
                <RelatedRecords content={content} id={id} />
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyDirectory message="No projects listed." hasMembers={content.people.length > 0} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
