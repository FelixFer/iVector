import { DirectoryFilters } from "@/components/directory-filters";
import { RelatedRecords } from "@/components/related-records";
import { recordAnchor } from "@/data/records";
import { CopyEmail } from "@/components/page-accent";
import type { Metadata } from "next";
import { MemberPortrait } from "@/components/member-portrait";
import { AcademicPage, EmptyDirectory, ResourceLinks } from "@/components/academic-page";
import styles from "@/components/academic-page.module.css";
import { loadContent } from "@/data/load-content";
import { memberAlternateName, type Person } from "@/data/content";
import cards from "./people.module.css";

export const metadata: Metadata = {
  title: "People",
  description: "Members of iVector Lab.",
};

export default async function PeoplePage() {
  const content = await loadContent();
  const { people } = content;
  const groups = new Map<string, Person[]>();
  for (const person of people) {
    const group = groups.get(person.role);
    if (group) group.push(person);
    else groups.set(person.role, [person]);
  }

  return (
    <AcademicPage accent="People" title="People">
      <DirectoryFilters records={people.map(record => ({ id: record.id, role: record.role }))} facets={["role"]} memberCount>
      {people.length ? Array.from(groups, ([role, members]) => (
        <section key={role} data-record-group>
          <h2>{role}</h2>
          <ul className={cards.grid} role="list">
            {members.map(({ id, name, alternateName, interests, skills, websiteUrl, links, profile, photo, studentId, email, nationality, initials }) => {
              const alternate = memberAlternateName(name, alternateName);
              const [mailbox, domain] = email?.split("@") ?? [];
              const resources = [];
              if (websiteUrl) resources.push({ href: websiteUrl, label: "Personal website" });
              if (profile) resources.push(profile);
              resources.push(...(links ?? []));
              const visited = new Set<string>();
              const uniqueLinks = resources.filter(({ href }) => {
                const url = new URL(href).href;
                if (visited.has(url)) return false;
                visited.add(url);
                return true;
              });

              return (
                <li key={id} id={recordAnchor(id)} data-record tabIndex={-1} className={cards.card}>
                  <div className={cards.identity}>
                    <MemberPortrait photo={photo} initials={initials || Array.from(name)[0]} className={cards.portrait} />
                    <div className={cards.names}>
                      <h3 dir="auto">{name}</h3>
                      {alternate && <p dir="auto">{alternate}</p>}
                    </div>
                    {(studentId || nationality) && <dl className={cards.meta}>
                      {studentId && <div><dt>Student ID</dt><dd>{studentId}</dd></div>}
                      {nationality && <div><dt>Nationality</dt><dd>{nationality}</dd></div>}
                    </dl>}
                  </div>
                  {interests && <div className={cards.details}>
                    <h4>Research interests</h4>
                    <p>{interests}</p>
                  </div>}
                  {!!skills?.length && <div className={cards.details}>
                    <h4>Skills</h4>
                    <ul className={cards.skills} aria-label="Skills" role="list">
                      {[...new Set(skills)].map(skill => <li key={skill}>{skill}</li>)}
                    </ul>
                  </div>}
                  <RelatedRecords content={content} id={id} />
                  {(email || uniqueLinks.length > 0) && (
                    <div className={cards.contacts}>
                      {email && <div className={cards.contact}>
                        <a className={styles.email} href={`mailto:${email}`} aria-label={email}>
                          <span>{mailbox}@<wbr />{domain}</span>
                        </a>
                        <CopyEmail email={email} />
                      </div>}
                      <ResourceLinks links={uniqueLinks} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )) : <EmptyDirectory message="No member profiles listed." hasMembers={false} />}
      </DirectoryFilters>
    </AcademicPage>
  );
}
