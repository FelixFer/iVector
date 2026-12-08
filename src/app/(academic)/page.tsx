import { recordHref } from "@/data/records";
import { PixelArrow } from "@/components/pixel-link";
import pixel from "@/components/pixel-link.module.css";
import { SupportingEntrance } from "@/components/supporting-entrance";
import { WorkspaceAmbience } from "@/components/motion";
import { AccentArt, AccentIcon } from "@/components/accent-art";
import Link from "next/link";
import { loadContent } from "@/data/load-content";
import { navigation, site } from "@/data/site";
import { organizationJson, publicMetadata } from "@/data/seo";
import styles from "./home.module.css";

export function generateMetadata() { return publicMetadata("/"); }

function Previews({ kind, records }: {
  kind: "research" | "projects";
  records: readonly { id: string; title: string; description: string }[];
}) {
  return (
    <ul className={styles.previews} role="list">
      {records.slice(0, 3).map(({ id, title, description }) => {
        return (
          <li key={id}>
            <Link className={pixel.preview} href={recordHref(kind, id)} data-record-preview>
              <div><h3>{title}</h3><p>{description}</p></div>
              <PixelArrow />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function HomePage() {
  const { homeIntroduction, projects, researchAreas, people, publications } = await loadContent();
  const academicAction = researchAreas.length
    ? { href: "/research/", label: "Explore Research" }
    : people.length ? { href: "/people/", label: "Meet the lab" } : null;
  const counts: Record<string, string> = {};
  if (researchAreas.length) counts.Research = `${researchAreas.length} research ${researchAreas.length === 1 ? "area" : "areas"}`;
  if (projects.length) counts.Projects = `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;
  if (people.length) counts.People = `${people.length} ${people.length === 1 ? "member" : "members"}`;
  if (publications.length) counts.Publications = `${publications.length} ${publications.length === 1 ? "publication" : "publications"}`;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: organizationJson() }} />
      <section className={`container ${styles.hero}`} aria-labelledby="welcome">
        <div className={styles.heroCopy}>
          <h1 id="welcome">{site.name}</h1>
          <p className={styles.intro}>
            {homeIntroduction.text ?? `${site.department}, ${site.university}.`}
          </p>
          <p className={styles.location}>{site.location}</p>
          <div className={styles.actions}>
            {academicAction && <Link className="button" href={academicAction.href}>{academicAction.label}</Link>}
            <Link className={`button ${academicAction ? "button-secondary" : ""} ${styles.enterLab}`} href="/virtual-lab/">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
                <path fill="currentColor" d="M2 1h2v2h2v2h2v2H6v2H4v2H2z" />
              </svg>
              Enter Virtual Lab
            </Link>
          </div>
        </div>
        <figure className={styles.illustration}>
          <WorkspaceAmbience />
        </figure>
      </section>

      <SupportingEntrance>
        <section id="about-the-lab" className={`container ${styles.explore}`}>
          <h2>Explore iVector Lab</h2>
          <ul className={styles.directory} role="list">
            {navigation.filter(item => item.label !== "Home").map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={styles.destination} data-destination={label}
                  data-featured={href === (academicAction?.href ?? "/about/") || undefined}>
                  <span className={styles.indexIcon}><AccentIcon kind={label} /></span>
                  <span className={styles.indexArt} data-illustration={label}><AccentArt kind={label} /></span>
                  <span className={styles.destinationLabel}>{label}{counts[label] && <small>{counts[label]}</small>}</span>
                  <PixelArrow />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </SupportingEntrance>

      {researchAreas.length > 0 && (
        <section className={`container ${styles.section}`}>
          <h2>Research areas</h2>
          <Previews kind="research" records={researchAreas} />
          <Link href="/research/">All research areas</Link>
        </section>
      )}
      {projects.length > 0 && (
        <section className={`container ${styles.section}`}>
          <h2>Selected projects</h2>
          <Previews kind="projects" records={projects} />
          <Link href="/projects/">All projects</Link>
        </section>
      )}
    </>
  );
}
