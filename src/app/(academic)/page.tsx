import { recordAnchor, recordHref } from "@/data/records";
import { PixelArrow } from "@/components/pixel-link";
import pixel from "@/components/pixel-link.module.css";
import { SupportingEntrance } from "@/components/supporting-entrance";
import { WorkspaceAmbience } from "@/components/motion";
import { AccentArt } from "@/components/accent-art";
import Link from "next/link";
import { loadContent } from "@/data/load-content";
import { navigation, site } from "@/data/site";
import styles from "./home.module.css";

function Previews({ kind, records }: {
  kind: "research" | "projects";
  records: readonly { id: string; title: string; description: string }[];
}) {
  return (
    <ul className={styles.previews} role="list">
      {records.slice(0, 3).map(({ id, title, description }) => {
        const titleId = `preview-${recordAnchor(id)}`;
        return (
          <li key={id}>
            <Link className={pixel.preview} href={recordHref(kind, id)} aria-labelledby={titleId}>
              <div><h3 id={titleId}>{title}</h3><p>{description}</p></div>
              <PixelArrow />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function HomePage() {
  const { homeIntroduction, projects, researchAreas, people } = await loadContent();
  return (
    <>
      <section className={`container ${styles.hero}`} aria-labelledby="welcome">
        <div className={styles.heroCopy}>
          <h1 id="welcome">{site.name}</h1>
          <p className={styles.intro}>
            {homeIntroduction.text ?? `${site.department}, ${site.university}.`}
          </p>
          <p className={styles.location}>{site.location}</p>
          <div className={styles.actions}>
            <Link className={`button ${styles.enterLab}`} href="/virtual-lab/">
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
                <path fill="currentColor" d="M2 1h2v2h2v2h2v2H6v2H4v2H2z" />
              </svg>
              Enter Virtual Lab
            </Link>
            {researchAreas.length > 0 ? (
              <Link className="button button-secondary" href="/research/">Explore Research</Link>
            ) : people.length > 0 && (
              <Link className="button button-secondary" href="/people/">Meet the lab</Link>
            )}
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
                <Link href={href} className={styles.destination}>
                  <span className={styles.indexArt} data-illustration={label}><AccentArt kind={label} /></span>
                  {label}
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
