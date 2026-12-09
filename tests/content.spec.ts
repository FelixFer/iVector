import { expect, test } from "@playwright/test";
import { loadContent } from "../src/data/load-content";
import { people } from "../src/data/content";
import { exportContent } from "./fixtures/export-content";
import { verifyAcademicPages } from "../scripts/verify-academic-pages.mjs";
import { decodePublished, seedEntries, toPublishedSnapshot, validateDraft, validatePublish, validateSnapshot, type CmsAsset, type CmsEntry } from "../cms/model";

const approved = (): CmsEntry[] => seedEntries.map(e => ({ ...e, published: e.draft, publishedOrder: e.order }));

test("member seed preserves owner-supplied identity and order", () => {
  const seededPeople = toPublishedSnapshot(approved(), []).people;
  expect(seededPeople.slice(1).map(p => [p.name, p.studentId, p.nationality, p.email])).toEqual([
    ["Felix Ferdinand", "611521418", "Indonesia", "611521418@gms.ndhu.edu.tw"],
    ["李彥龍", "611521207", "Taiwan", "611521207@gms.ndhu.edu.tw"],
    ["邱柏誠", "611521212", "Taiwan", "611521212@gms.ndhu.edu.tw"],
    ["Vo Cong Vinh", "611421316", "Vietnam", "611421316@gms.ndhu.edu.tw"],
  ]);
  expect(seededPeople.map(p => p.id)).toEqual(seedEntries.filter(entry => entry.kind === "person").map(entry => entry.id));
});

test("draft edits and ordering never change published content", () => {
  const entries = approved();
  entries[2] = { ...entries[2], draft: { name: "Unsaved fixture" }, order: 999 };
  const snapshot = toPublishedSnapshot(entries, []);
  expect(snapshot.people[0].name).toBe("Yu-Chieh Ho");
  expect(JSON.stringify(snapshot)).not.toMatch(/Unsaved fixture|sourceNote|source_note|revision|photoPermission/);
  expect(() => toPublishedSnapshot(entries.filter(e => e.kind !== "home"), [])).toThrow("Home and About");
  expect(validateSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
});

test("CMS validates fields at trust boundaries and requires verified publication", () => {
  expect(() => validateDraft("person", { name: "Fixture", role: "Fixture", email: "invalid" })).toThrow("email");
  expect(() => validateDraft("person", { studentId: "abc" })).toThrow("Student ID");
  expect(() => validateDraft("project", { codeUrl: "javascript:alert(1)" })).toThrow("HTTP");
  expect(() => validateDraft("project", { codeUrl: "https://user:password@example.test" })).toThrow("credentials");
  expect(() => validateDraft("home", { unknown: "private" })).toThrow("Unsupported field");
  expect(() => validateDraft("publication", { year: 1.5 })).toThrow("year");
  expect(() => validatePublish({ ...approved()[0], sourceNote: "" })).not.toThrow();
  expect(() => validatePublish({ ...approved()[0], draft: {} })).toThrow("Introduction is required");
  const records = approved().map(e => ({ id: e.id, kind: e.kind, fields: e.published!, order: e.order }));
  expect(() => decodePublished([...records, records[0]], [])).toThrow("Duplicate");
});

test("staff can clear optional text and paste an author list with blank lines", () => {
  expect(validateDraft("person", { interests: " \n ", websiteUrl: "   ", email: " " })).toEqual({});
  expect(validateDraft("publication", { authors: [" Li ", "", " Wu", "Li", "  "] }).authors).toEqual(["Li", "Wu", "Li"]);
  expect(() => validatePublish({ ...approved()[0], kind: "publication", draft: { title: "Test", venue: "Test", year: 2025, authors: ["  "] } })).toThrow("Enter at least one author");
  expect(() => validateDraft("publication", { authors: [null] })).toThrow("Author");
});

test("example fields are editable in drafts and rejected individually at publication and export", () => {
  const member = approved()[2];
  for (const [field, message] of [
    [{ interests: "[Draft example] Add an interest" }, "Research interests"],
    [{ skills: ["[Draft example] Add a skill"] }, "Skills"],
    [{ websiteUrl: "https://portfolio.invalid./member" }, "Personal website"],
    [{ links: [{ label: "[Draft example] Link", href: "https://profile.example.test" }] }, "Professional links"],
    [{ links: [{ label: "Profile", href: "https://profile.invalid/member" }] }, "Professional links"],
  ] as const) {
    const draft = validateDraft("person", { ...member.draft, ...field });
    expect(() => validatePublish({ ...member, draft })).toThrow(message);
    expect(() => toPublishedSnapshot([...approved().slice(0, 2), { ...member, published: draft }], [])).toThrow(message);
    expect(() => validatePublish({ ...member, draft: member.draft })).not.toThrow();
  }
});

test("published images accept owner provenance and become portable assets", () => {
  const entries = approved();
  const asset: CmsAsset = { id: "portrait", key: "private/portrait.webp", mime: "image/webp", width: 200, height: 200, size: 50, sha256: "a".repeat(64) };
  const fields = { ...entries[2].draft, photoId: asset.id, photoAlt: "Test portrait", photoSource: "Owner supplied photograph", photoPermission: "Owner permission" };
  entries[2] = { ...entries[2], draft: fields, published: fields };
  expect(() => toPublishedSnapshot(entries, [])).toThrow("image");
  const snapshot = toPublishedSnapshot(entries, [asset]);
  expect(snapshot.people[0].photo?.src).toBe(`/cms-assets/${asset.sha256}.webp`);
  expect(JSON.stringify(snapshot)).not.toContain("Owner permission");
  expect(validateSnapshot(JSON.parse(JSON.stringify(snapshot))).people[0].photo).toEqual(snapshot.people[0].photo);
  entries[2].published = { ...fields, photoPermission: "" };
  expect(() => toPublishedSnapshot(entries, [asset])).toThrow("permission");
  entries[2].published = { ...fields, photoSource: undefined, photoPermission: undefined, photoApprovedId: asset.id };
  const withApproval = toPublishedSnapshot(entries, [asset]);
  expect(withApproval.people[0].photo).toEqual(snapshot.people[0].photo);
  expect(JSON.stringify(withApproval)).not.toContain("photoApprovedId");
  entries[2].published.photoApprovedId = "previous-image-id";
  expect(() => toPublishedSnapshot(entries, [asset])).toThrow("permission");
});

test("explicit placeholders are blocked in every academic content type", () => {
  const entries = approved();
  const candidates = [
    { ...entries[0], draft: { text: "[Draft example] Home" } },
    { ...entries[1], draft: { introduction: "About", philosophy: "[Draft example] About" } },
    { id: "fixture-research", kind: "researchArea", draft: { title: "Research", description: "[Draft example] Research" } },
    { id: "fixture-project", kind: "project", draft: { title: "Project", description: "Fixture", codeUrl: "https://code.invalid/" } },
    { ...entries[2], draft: { ...entries[2].draft, interests: "[Draft example] Interest" } },
    { id: "fixture-publication", kind: "publication", draft: { title: "Paper", authors: ["Author"], venue: "Venue", year: 2026, paperUrl: "https://paper.invalid/" } },
  ] as const;
  for (const candidate of candidates) {
    const draft = validateDraft(candidate.kind, candidate.draft);
    expect(() => validatePublish({ ...candidate, draft, sourceNote: "Fixture approval" })).toThrow("draft example");
    const published = { ...entries[0], ...candidate, draft, published: draft };
    expect(() => toPublishedSnapshot([...entries.filter(entry => entry.id !== candidate.id), published], [])).toThrow("draft example");
  }
});

test("academic export verification detects stale CMS content with an unchanged roster", async ({ request }) => {
  const routes = ["/", "/about/", "/research/", "/projects/", "/people/", "/publications/"];
  const pages = new Map(await Promise.all(routes.map(async route => [route, await (await request.get(route)).text()] as const)));
  verifyAcademicPages(pages, exportContent);
  for (const [path, change] of [
    ["/", { homeIntroduction: { text: "Revised fixture introduction" } }],
    ["/about/", { about: { ...exportContent.about, introduction: "Revised fixture About" } }],
    ["/publications/", { publications: [...exportContent.publications, { id: "new-test-paper", title: "New paper", venue: "Fixture", authors: ["Author"], year: 2026 }] }],
  ] as const) {
    expect(() => verifyAcademicPages(pages, { ...exportContent, ...change })).toThrow(path);
  }
  for (const route of ["/research/", "/projects/"]) {
    const stale = new Map(pages);
    stale.set(route, '<main><p>Stale directory</p></main>');
    expect(() => verifyAcademicPages(stale, exportContent)).toThrow(route);
    const html = pages.get(route)!;
    const modified = html.replace(/(data-record-description[^>]*>)[^<]+/, "$1Stale description");
    if (html !== modified) {
      stale.set(route, modified);
      expect(() => verifyAcademicPages(stale, exportContent)).toThrow(new RegExp(`${route} .* description`));
    }
  }

  const aboutHtml = pages.get("/about/")!;
  const withoutIntro = new Map(pages).set("/about/", aboutHtml.replace(/<p data-about-introduction[^>]*>[\s\S]*?<\/p>/, ""));
  verifyAcademicPages(withoutIntro, { ...exportContent, about: { ...exportContent.about, introduction: undefined } });

  if (exportContent.researchAreas.length || exportContent.people.length) {
    const wrongAction = aboutHtml.replace(/(data-about-actions[^>]*>[\s\S]*?<a\b[^>]*\bhref=")[^"]+/, "$1/incorrect-action/");
    const stale = new Map(pages).set("/about/", wrongAction);
    expect(() => verifyAcademicPages(stale, exportContent)).toThrow("/about/ actions");
  }
});

test("optional profile details survive publication and can be cleared", () => {
  const entries = approved();
  const member = entries[2];
  const draft = validateDraft("person", {
    ...member.draft, alternateName: "  測試姓名  ", skills: [" TypeScript ", "", "  ", "React", "React"],
    websiteUrl: "https://member.example.test",
    links: [{ label: " GitHub ", href: "https://code.example.test/member" }],
  });
  entries[2] = { ...member, draft };
  expect(toPublishedSnapshot(entries, []).people[0].alternateName).toBeUndefined();
  expect(toPublishedSnapshot(entries, []).people[0].skills).toBeUndefined();
  entries[2] = { ...entries[2], published: draft };
  const snapshot = toPublishedSnapshot(entries, []);
  expect(validateSnapshot(JSON.parse(JSON.stringify(snapshot))).people[0]).toMatchObject({
    alternateName: "測試姓名",
    skills: ["TypeScript", "React"],
    websiteUrl: "https://member.example.test/",
    links: [{ label: "GitHub", href: "https://code.example.test/member" }],
    profile: member.draft.profileUrl ? { href: member.draft.profileUrl } : undefined,
  });
  expect(validateDraft("person", { skills: ["", " "] })).toEqual({});
  for (const alternateName of ["", "   ", "  ÁLEX   LI "]) {
    expect(validateDraft("person", { alternateName, name: "Álex Li" })).toEqual({ name: "Álex Li" });
  }
  expect(() => validateDraft("person", { alternateName: 42 })).toThrow("Invalid alternateName");
  expect(() => validateDraft("person", { skills: [null] })).toThrow("Invalid skill");
  expect(() => validateDraft("person", { websiteUrl: "javascript:alert(1)" })).toThrow("HTTP");
  expect(() => validateDraft("person", { links: [{ label: "", href: "https://example.test" }] })).toThrow("Link label");
});

test("normal builds ignore remote credentials and explicit invalid sources fail", async () => {
  const previous = process.env.CMS_CONTENT_SOURCE;
  try {
    process.env.CMS_CONTENT_SOURCE = "local";
    expect((await loadContent()).people).toEqual(people);
    process.env.CMS_CONTENT_SOURCE = "invalid";
    await expect(loadContent()).rejects.toThrow("local or neon");
  } finally {
    if (previous === undefined) delete process.env.CMS_CONTENT_SOURCE;
    else process.env.CMS_CONTENT_SOURCE = previous;
  }
});

test("People portraits and member emails are accessible on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 }); await page.goto("/people/");
  for (const person of exportContent.people) {
    await expect(page.getByRole("heading", { name: person.name, exact: true })).toBeVisible();
    if (person.email) await expect(page.getByRole("link", { name: person.email, exact: true })).toHaveAttribute("href", `mailto:${person.email}`);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
