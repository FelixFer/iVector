import { expect, test } from "@playwright/test";
import { facetOptions, matchesFilters } from "../src/components/directory-filtering";
import { recordAnchor } from "../src/data/records";
import { memberRole, roleHeadings } from "../src/data/member-roles";
import { exportContent } from "./fixtures/export-content";

test("facets use supplied values and combine category, year and role", () => {
  const records = [
    { id: "fixture-a", category: "Fixture A", year: 2025, role: "Fixture role" },
    { id: "fixture-b", category: "Fixture B", year: 2026 },
    { id: "fixture-c", category: "Fixture A", year: 2026 },
    { id: "fixture-d" },
  ];
  expect(facetOptions([], "year")).toEqual([]);
  expect(facetOptions(records, "year")).toEqual(["2026", "2025"]);
  expect(facetOptions(records, "category")).toEqual(["Fixture A", "Fixture B"]);
  expect(facetOptions(records, "role")).toEqual(["Fixture role"]);
  expect(records.filter(record => matchesFilters(record, { category: "Fixture A", year: "2026" })).map(record => record.id)).toEqual(["fixture-c"]);
  expect(records.filter(record => matchesFilters(record, { category: "Fixture B", year: "2025" }))).toEqual([]);
  expect(records.filter(record => matchesFilters(record, {}))).toHaveLength(4);
  expect(matchesFilters(records[3], { role: "Fixture role" })).toBe(false);
});

const { researchAreas, projects, publications } = exportContent;
const people = exportContent.people.map(person => ({ ...person, role: memberRole(person.role)! }));
const roles = facetOptions(people, "role");

test("People role filtering hides empty groups, resets and keeps control focus", async ({ page }) => {
  test.skip(roles.length < 2, "This export has fewer than two roles. The fixture export exercises filtering.");
  await page.goto("/people/");
  const filter = page.getByRole("combobox", { name: "Role", exact: true });
  const status = page.getByRole("group", { name: "Directory filters" }).getByRole("status");
  await expect(status).toHaveText(people.length + " members");
  await filter.focus();
  await filter.selectOption(roles[0]);
  await expect(filter).toBeFocused();
  await expect(page.getByRole("heading", { name: roleHeadings[memberRole(roles[1])!], exact: true })).toBeHidden();
  const count = people.filter(person => person.role === roles[0]).length;
  await expect(page.locator("[data-record]:visible")).toHaveCount(count);
  await expect(status).toHaveText(count + " of " + people.length + " members");
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  await expect(page.locator("[data-record]:visible")).toHaveCount(people.length);
  await expect(filter).toBeFocused();
});

test("record anchors preserve filters unless they hide the target", async ({ page }) => {
  test.skip(roles.length < 2, "The fixture export has two roles to test both outcomes.");
  const visible = people.find(person => person.role === roles[0])!;
  const hidden = people.find(person => person.role === roles[1])!;
  const anchor = (id: string) => page.locator('[id="' + recordAnchor(id) + '"]');
  await page.goto("/people/#" + encodeURIComponent(recordAnchor(visible.id)));
  await expect(anchor(visible.id)).toBeFocused();
  const filter = page.getByRole("combobox", { name: "Role", exact: true });
  await filter.selectOption(roles[0]);
  await page.evaluate(() => {
    const link = document.createElement("a");
    link.href = location.hash;
    link.textContent = "Revisit member";
    document.body.append(link);
  });
  const revisit = page.getByRole("link", { name: "Revisit member", exact: true });
  await revisit.click();
  await expect(anchor(visible.id)).toBeFocused();
  await expect(filter).toHaveValue(roles[0]);

  await page.evaluate(hash => { location.hash = hash; }, encodeURIComponent(recordAnchor(hidden.id)));
  await expect(anchor(hidden.id)).toBeFocused();
  await expect(filter).toHaveValue("");
  await filter.selectOption(roles[0]);
  await revisit.evaluate((link, hash) => link.setAttribute("href", hash), "#" + encodeURIComponent(recordAnchor(hidden.id)));
  await revisit.click();
  await expect(anchor(hidden.id)).toBeFocused();
  await expect(filter).toHaveValue("");
});

test("academic directories reflect the exported records and available facets", async ({ page }) => {
  for (const { route, records, fields } of [
    { route: "research", records: researchAreas, fields: ["category"] },
    { route: "projects", records: projects, fields: ["category", "year"] },
    { route: "publications", records: publications, fields: ["year"] },
  ] as const) {
    await page.goto("/" + route + "/");
    await expect(page.locator("[data-record]")).toHaveCount(records.length);
    const filters = page.getByRole("group", { name: "Directory filters" });
    const options = fields.filter(field => facetOptions(records, field).length >= 2);
    await expect(filters.getByRole("combobox")).toHaveCount(options.length);
    if (!records.length) {
      await expect(page.getByText(/^No .+ listed\.$/)).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: people.length ? "Meet the lab" : "Back to Home", exact: true }))
        .toHaveAttribute("href", people.length ? "/people/" : "/");
    }
  }
});

test("without JavaScript People retains every record and working anchors", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    const member = people.find(person => person.email) ?? people[0];
    await page.goto("/people/" + (member ? "#" + encodeURIComponent(recordAnchor(member.id)) : ""));
    await expect(page.locator("[data-record]:visible")).toHaveCount(people.length);
    await expect(page.getByRole("group", { name: "Directory filters" })).toHaveCount(0);
    if (member?.email) await expect(page.getByRole("link", { name: member.email, exact: true })).toHaveAttribute("href", "mailto:" + member.email);
  } finally { await context.close(); }
});
