import { approved } from "./approved-content.ts";
import type { StudentStatus } from "./member-roles.ts";

export type Resource = {
  label: string;
  href: `https://${string}` | `http://${string}`;
};

export type Photo = {
  src: `/${string}` | `https://${string}` | `http://${string}`;
  alt: string;
  width: number;
  height: number;
};

export type ResearchArea = {
  relatedIds?: readonly string[];
  id: string;
  title: string;
  description: string;
  category?: string;
};

export type Project = {
  relatedIds?: readonly string[];
  id: string;
  title: string;
  description: string;
  subtitle?: string;
  year?: number;
  category?: string;
  links?: readonly Resource[];
};

export type Person = {
  relatedIds?: readonly string[];
  id: string;
  name: string;
  alternateName?: string;
  role: string;
  status?: StudentStatus;
  studentId?: string;
  email?: string;
  nationality?: string;
  initials?: string;
  interests?: string;
  skills?: readonly string[];
  websiteUrl?: Resource["href"];
  links?: readonly Resource[];
  profile?: Resource;
  photo?: Photo;
};

export function memberAlternateName(name: string, alternateName?: string) {
  const alternate = alternateName?.trim();
  const comparable = (value: string) => value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
  return alternate && comparable(alternate) !== comparable(name) ? alternate : undefined;
}

export function memberResources({ websiteUrl, profile, links }: Person): Resource[] {
  const resources: Resource[] = [];
  if (websiteUrl) resources.push({ href: websiteUrl, label: "Personal website" });
  if (profile) resources.push(profile);
  resources.push(...(links ?? []));
  const seen = new Set<string>();
  return resources.filter(({ href }) => {
    const url = new URL(href).href;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

export type Publication = {
  relatedIds?: readonly string[];
  id: string;
  title: string;
  authors: readonly string[];
  venue: string;
  year: number;
  paper?: Resource;
};

type About = {
  introduction?: string;
  vision?: string;
  mission?: string;
  philosophy?: string;
  environmentPhoto?: Photo;
};

export const homeIntroduction: { text?: string } = approved.homeIntroduction;
export const about: About = approved.about;
export const researchAreas: readonly ResearchArea[] = approved.researchAreas;
export const projects: readonly Project[] = approved.projects;
export const people: readonly Person[] = approved.people;
export const publications: readonly Publication[] = approved.publications;
