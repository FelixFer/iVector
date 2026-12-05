import * as local from "../src/data/content.ts";
import { validateRecords } from "../src/data/records.ts";
import { hasPhotoApproval, requiredFieldErrors } from "./required-fields.ts";
import { memberRole, professorId, studentStatuses, type StudentStatus } from "../src/data/member-roles.ts";

export const kinds = ["home", "about", "researchArea", "project", "person", "publication"] as const;
export type CmsKind = (typeof kinds)[number];
export type CmsFields = {
  text?: string; introduction?: string; vision?: string; mission?: string; philosophy?: string;
  title?: string; description?: string; category?: string; subtitle?: string; year?: number;
  name?: string; alternateName?: string; role?: string; studentId?: string; email?: string; nationality?: string;
  status?: StudentStatus;
  initials?: string; interests?: string; profileUrl?: string; authors?: string[]; venue?: string;
  skills?: string[]; websiteUrl?: string;
  paperUrl?: string; codeUrl?: string; demoUrl?: string; links?: local.Resource[]; relatedIds?: string[];
  photoId?: string; photoAlt?: string; photoApprovedId?: string; photoSource?: string; photoSourceUrl?: string; photoPermission?: string;
};
export type CmsEntry = {
  id: string; kind: CmsKind; order: number; publishedOrder: number | null; revision: number;
  draft: CmsFields; published: CmsFields | null; sourceNote: string; updatedAt: string;
};
export type CmsAsset = { id: string; key: string; mime: string; width: number; height: number; size: number; sha256: string };
export type Snapshot = Pick<typeof local, "homeIntroduction" | "about" | "researchAreas" | "projects" | "people" | "publications">;
export type PublishedEntry = { id: string; kind: CmsKind; fields: CmsFields; order: number };
export function assetPublicPath(asset: CmsAsset): `/cms-assets/${string}.webp` {
  if (!/^[a-f0-9]{64}$/.test(asset.sha256)) throw new Error("Invalid image checksum.");
  return `/cms-assets/${asset.sha256}.webp`;
}

const photoFields = ["photoId", "photoAlt", "photoApprovedId", "photoSource", "photoSourceUrl", "photoPermission"];
const common = ["title", "description", "category", "relatedIds"];
const allowed: Record<CmsKind, readonly string[]> = {
  home: ["text"],
  about: ["introduction", "vision", "mission", "philosophy", ...photoFields],
  researchArea: common,
  project: [...common, "subtitle", "year", "paperUrl", "codeUrl", "demoUrl", "links"],
  person: ["name", "alternateName", "role", "status", "studentId", "email", "nationality", "initials", "interests", "skills", "websiteUrl", "profileUrl", "links", "relatedIds", ...photoFields],
  publication: ["title", "authors", "venue", "year", "paperUrl", "relatedIds"],
};

export function text(value: unknown, name: string, required = false): string | undefined {
  if (value === undefined || (typeof value === "string" && value.length <= 20_000 && !value.trim())) {
    if (required) throw new Error(`${name} is required.`);
    return undefined;
  }
  if (typeof value !== "string" || value.length > 20_000 || !value.trim()) throw new Error(`Invalid ${name}.`);
  return value.trim();
}
function url(value: unknown): local.Resource["href"] {
  const parsed = new URL(text(value, "URL", true)!);
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error("Use an HTTP or HTTPS URL without credentials.");
  return parsed.href as local.Resource["href"];
}
export function validateId(value: unknown): string {
  const id = text(value, "ID", true)!;
  if (id.length > 120 || /[\u0000-\u001f\u007f]/.test(id)) throw new Error("Invalid ID.");
  return id;
}
export function validateDraft(kind: CmsKind, input: unknown): CmsFields {
  if (!kinds.includes(kind) || !input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid content type or fields.");
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!allowed[kind].includes(key)) throw new Error(`Unsupported field: ${key}.`);
    if (value === undefined || value === "") continue;
    if (key === "status") {
      if (typeof value !== "string" || !Object.hasOwn(studentStatuses, value)) throw new Error("Choose a valid student status.");
      output[key] = value;
    } else if (key === "year") {
      if (!Number.isInteger(value) || Number(value) < 1900 || Number(value) > new Date().getFullYear() + 1) throw new Error("Invalid year.");
      output[key] = value;
    } else if (key === "relatedIds") {
      if (!Array.isArray(value) || value.length > 1000) throw new Error(`Invalid ${key}.`);
      output[key] = value.map(validateId);
      if (new Set(output[key] as string[]).size !== value.length) throw new Error("Duplicate related record.");
    } else if (key === "skills" || key === "authors") {
      if (!Array.isArray(value) || value.length > 1000) throw new Error(`Invalid ${key}.`);
      const label = key === "authors" ? "Author" : "skill";
      const lines = value.map(item => {
        if (typeof item !== "string") throw new Error(`Invalid ${label}.`);
        return text(item, label);
      }).filter((line): line is string => line !== undefined);
      if (lines.length) output[key] = key === "skills" ? [...new Set(lines)] : lines;
    } else if (key === "links") {
      if (!Array.isArray(value) || value.length > 30) throw new Error("Invalid resource links.");
      output[key] = value.map(link => ({ label: text(link?.label, "Link label", true)!, href: url(link?.href) }));
    } else {
      const result = text(value, key);
      if (result) output[key] = key.endsWith("Url") ? url(result) : result;
    }
  }
  if (output.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(output.email))) throw new Error("Invalid email.");
  if (output.studentId && !/^\d+$/.test(String(output.studentId))) throw new Error("Student ID must contain digits only.");
  const fields = output as CmsFields;
  if (fields.alternateName && !local.memberAlternateName(fields.name ?? "", fields.alternateName)) delete fields.alternateName;
  return fields;
}
export function profileDraftExamples(id: string) {
  return {
    interests: "[Draft example] Add a member-approved research interest.",
    skills: ["[Draft example] Add a member-approved skill."],
    websiteUrl: `https://portfolio.invalid/${encodeURIComponent(id)}`,
    links: [{ label: "[Draft example] Professional profile", href: `https://profile.invalid/${encodeURIComponent(id)}` as const }],
  };
}

export function cleanMemberDraft(id: string, fields: CmsFields): CmsFields {
  const examples = profileDraftExamples(id);
  const draft = { ...fields };
  if (draft.interests === examples.interests) delete draft.interests;
  if (draft.websiteUrl === examples.websiteUrl) delete draft.websiteUrl;
  if (draft.skills?.includes(examples.skills[0])) {
    draft.skills = draft.skills.filter(skill => skill !== examples.skills[0]);
    if (!draft.skills.length) delete draft.skills;
  }
  if (draft.links?.some(link => link.label === examples.links[0].label && link.href === examples.links[0].href)) {
    draft.links = draft.links.filter(link => link.label !== examples.links[0].label || link.href !== examples.links[0].href);
    if (!draft.links.length) delete draft.links;
  }
  return draft;
}

export function validateMemberRole(id: string, fields: CmsFields) {
  const role = memberRole(fields.role);
  if (fields.role && !role) throw new Error("Choose a valid member role.");
  if (id === professorId) {
    if (role !== "Professor" || fields.status) throw new Error("The professor’s role is locked.");
  } else if (role === "Professor") {
    throw new Error("Professor is reserved for the existing professor profile.");
  }
  return role;
}

class DraftExampleError extends Error {}

function checkDraftExamples(kind: CmsKind, fields: CmsFields): void {
  for (const [key, value] of Object.entries(fields)) {
    const values = key === "links" ? fields.links!.flatMap(link => [link.label, link.href]) : [value].flat();
    if (values.some(item => typeof item === "string" && (
      item.toLowerCase().includes("[draft example]") ||
      (/^https?:\/\//i.test(item) && /(?:^|\.)invalid\.?$/i.test(URL.parse(item)?.hostname ?? ""))
    ))) {
      const labels: Record<string, string> = { interests: "Research interests", skills: "Skills", websiteUrl: "Personal website URL", links: kind === "person" ? "Professional links" : "Other resources", paperUrl: "Paper URL", codeUrl: "Code URL", demoUrl: "Demo URL" };
      throw new DraftExampleError(`Replace or clear the draft example in ${labels[key] ?? key} before publishing.`);
    }
  }
}

export function validatePublish(entry: Pick<CmsEntry, "kind" | "draft"> & { id?: string; sourceNote?: string }): void {
  const f = validateDraft(entry.kind, entry.draft);
  const [error] = Object.values(requiredFieldErrors(entry.kind, f));
  if (error) throw new Error(error);
  checkDraftExamples(entry.kind, f);
  if (entry.kind === "person" && entry.id !== undefined) validateMemberRole(entry.id, f);
}

// Fail closed on cold start if a template value ever passes the live publication validator.
export function verifyProfileDraftPolicy(): void {
  for (const [field, value] of Object.entries(profileDraftExamples("policy-check"))) {
    try {
      validatePublish({ kind: "person", sourceNote: "Policy check", draft: { name: "Test", role: "Test", [field]: value } });
    } catch (error) {
      if (error instanceof DraftExampleError) continue;
      throw error;
    }
    throw new Error(`Member draft publication guard is missing for ${field}.`);
  }
}

export function decodePublished(entries: PublishedEntry[], assets: CmsAsset[]): Snapshot {
  const seen = new Set<string>();
  const sorted = [...entries].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const assetMap = new Map(assets.map(asset => [asset.id, asset]));
  if (assetMap.size !== assets.length) throw new Error("Duplicate image ID.");
  const photo = (f: CmsFields): local.Photo | undefined => {
    if (!f.photoId) return undefined;
    const asset = assetMap.get(f.photoId);
    if (!asset || asset.mime !== "image/webp" || !/^[a-f0-9]{64}$/.test(asset.sha256) || !Number.isInteger(asset.width) || !Number.isInteger(asset.height) || asset.width <= 0 || asset.height <= 0 || asset.width > 4096 || asset.height > 4096) throw new Error("Missing or invalid published image.");
    if (!hasPhotoApproval(f)) throw new Error("Confirm permission to publish this image.");
    return { src: assetPublicPath(asset), alt: text(f.photoAlt, "Image alt text", true)!, width: asset.width, height: asset.height };
  };
  let homeIntroduction: Snapshot["homeIntroduction"] | undefined;
  let about: Snapshot["about"] | undefined;
  const researchAreas: local.ResearchArea[] = [], projects: local.Project[] = [], people: local.Person[] = [], publications: local.Publication[] = [];
  for (const entry of sorted) {
    validateId(entry.id);
    if (seen.has(entry.id) || !Number.isInteger(entry.order)) throw new Error("Duplicate record or invalid order.");
    seen.add(entry.id);
    const f = validateDraft(entry.kind, entry.fields);
    checkDraftExamples(entry.kind, f);
    const required = (key: keyof CmsFields) => text(f[key], key, true)!;
    if (entry.kind === "home") {
      if (entry.id !== "home" || homeIntroduction) throw new Error("Invalid Home singleton.");
      homeIntroduction = { text: required("text") };
    } else if (entry.kind === "about") {
      if (entry.id !== "about" || about) throw new Error("Invalid About singleton.");
      about = { introduction: required("introduction"), vision: f.vision, mission: f.mission, philosophy: f.philosophy, environmentPhoto: photo(f) };
    } else if (entry.kind === "person") {
      required("role");
      people.push({
        id: entry.id, relatedIds: f.relatedIds, name: required("name"), role: validateMemberRole(entry.id, f)!,
        status: f.status,
        alternateName: f.alternateName, studentId: f.studentId, email: f.email, nationality: f.nationality, initials: f.initials,
        interests: f.interests, skills: f.skills, websiteUrl: f.websiteUrl ? url(f.websiteUrl) : undefined, links: f.links,
        profile: f.profileUrl ? { label: "Official profile", href: url(f.profileUrl) } : undefined,
        photo: photo(f),
      });
    } else if (entry.kind === "publication") {
      if (!f.year || !f.authors?.length) throw new Error("Publication year and authors are required.");
      publications.push({ id: entry.id, relatedIds: f.relatedIds, title: required("title"), authors: f.authors, venue: required("venue"), year: f.year, paper: f.paperUrl ? { label: "Paper", href: url(f.paperUrl) } : undefined });
    } else {
      const base = { id: entry.id, relatedIds: f.relatedIds, title: required("title"), description: required("description"), category: f.category };
      if (entry.kind === "researchArea") researchAreas.push(base);
      else {
        const links = [...(f.links ?? [])];
        for (const [key, label] of [["paperUrl", "Paper"], ["codeUrl", "Code"], ["demoUrl", "Demo"]] as const) if (f[key]) links.push({ label, href: url(f[key]) });
        projects.push({ ...base, subtitle: f.subtitle, year: f.year, links });
      }
    }
  }
  if (!homeIntroduction || !about) throw new Error("Published Home and About are required.");
  const snapshot = { homeIntroduction, about, researchAreas, projects, people, publications };
  validateRecords(snapshot);
  return snapshot;
}
export function toPublishedSnapshot(entries: CmsEntry[], assets: CmsAsset[]): Snapshot {
  return decodePublished(entries.filter(e => e.published !== null).map(e => ({ id: e.id, kind: e.kind, order: e.publishedOrder ?? e.order, fields: e.published! })), assets);
}

export function validateSnapshot(input: unknown): Snapshot {
  const object = (value: unknown): Record<string, unknown> => {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid content snapshot.");
    return value as Record<string, unknown>;
  };
  const raw = object(input), home = object(raw.homeIntroduction), about = object(raw.about);
  const entries: PublishedEntry[] = [
    { id: "home", kind: "home", order: 0, fields: validateDraft("home", { text: home.text }) },
    { id: "about", kind: "about", order: 0, fields: validateDraft("about", { introduction: about.introduction, vision: about.vision, mission: about.mission, philosophy: about.philosophy }) },
  ];
  const photos = new Map<string, local.Photo>();
  const readPhoto = (value: unknown): local.Photo | undefined => {
    if (value === undefined) return undefined;
    const p = object(value);
    if (typeof p.src !== "string" || !/^\/cms-assets\/[a-f0-9]{64}\.webp$/.test(p.src) || !Number.isInteger(p.width) || !Number.isInteger(p.height) || Number(p.width) <= 0 || Number(p.height) <= 0 || Number(p.width) > 4096 || Number(p.height) > 4096) throw new Error("Invalid bundled image.");
    const alt = text(p.alt, "Image alt text", true)!;
    checkDraftExamples("about", { photoAlt: alt });
    return { src: p.src as local.Photo["src"], alt, width: Number(p.width), height: Number(p.height) };
  };
  for (const [key, kind] of [["researchAreas", "researchArea"], ["projects", "project"], ["people", "person"], ["publications", "publication"]] as const) {
    if (!Array.isArray(raw[key])) throw new Error(`Missing directory: ${key}.`);
    (raw[key] as unknown[]).forEach((value, order) => {
      const record = object(value), id = validateId(record.id);
      const fields = { ...record };
      delete fields.id; delete fields.photo; delete fields.profile; delete fields.paper;
      if (record.profile !== undefined) fields.profileUrl = object(record.profile).href;
      if (record.paper !== undefined) fields.paperUrl = object(record.paper).href;
      entries.push({ id, kind, order, fields: validateDraft(kind, fields) });
      const image = readPhoto(record.photo);
      if (image) photos.set(id, image);
    });
  }
  const snapshot = decodePublished(entries, []);
  return { ...snapshot, about: { ...snapshot.about, environmentPhoto: readPhoto(about.environmentPhoto) }, people: snapshot.people.map(person => ({ ...person, photo: photos.get(person.id) })) };
}

export { seedEntries } from "./initial-entries.ts";
