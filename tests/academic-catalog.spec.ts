import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { exportContent, mockedServices } from "./fixtures/export-content";

for (const theme of ["Day", "Night"]) {
  test(`Research and Projects have distinct layouts in ${theme}`, async ({ page }, testInfo) => {
    await page.goto("/research/");
    if (theme === "Night") await page.getByRole("switch", { name: "Dark mode" }).click();

    for (const [route, count, emptyMessage] of [
      ["research", exportContent.researchAreas.length, "No research areas listed."],
      ["projects", exportContent.projects.length, "No projects listed."],
    ] as const) {
      await page.goto(`/${route}/`);
      const entries = page.locator("[data-record]");
      for (const width of [320, 768, 896, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect(entries).toHaveCount(count);
        if (!count) await expect(page.getByText(emptyMessage, { exact: true })).toBeVisible();
        else {
          const first = entries.first();
          const row = (await first.boundingBox())!;
          const grid = (await first.locator("..").boundingBox())!;
          const twoColumns = route === "projects" && width >= 896 && count >= 2;
          if (twoColumns) {
            const second = (await entries.nth(1).boundingBox())!;
            expect(second.y).toBe(row.y);
            expect(second.x).toBeGreaterThan(row.x + row.width);
          } else expect(row.width).toBe(grid.width);
          const description = first.locator("[data-record-description]");
          const title = first.getByRole("heading", { level: 2 });
          expect((await title.boundingBox())!.y).toBeLessThan((await description.boundingBox())!.y);
          for (const meta of await first.locator("[data-record-category], time").all()) {
            expect((await meta.boundingBox())!.y).toBeGreaterThan((await description.boundingBox())!.y);
          }
        }
        if (width === 320 || width === 1280) {
          const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
          expect(results.violations).toEqual([]);
          await page.screenshot({ path: testInfo.outputPath(`${route}-${width}-${theme}.png`), fullPage: true });
        }
      }
    }
  });
}

test("project filtering, anchored focus and hover keep resource links usable", async ({ page }) => {
  test.skip(!mockedServices || exportContent.projects.length < 2, "Requires the populated catalog fixture.");
  await page.setViewportSize({ width: 896, height: 900 });
  await page.goto("/projects/");
  const first = page.locator("#record-fixture-project");
  const second = page.locator("#record-fixture-project-second");
  const filter = page.getByRole("combobox", { name: "Category" });
  const demo = first.getByRole("link", { name: "Demo" });
  const gridWidth = (await first.locator("..").boundingBox())!.width;
  expect((await first.boundingBox())!.width).toBeLessThan(gridWidth);
  await expect(second.getByRole("list", { name: "Resources" })).toHaveCount(0);
  await expect(second.locator("[data-related-records]")).toHaveCount(0);
  await expect(demo).toHaveAttribute("href", "https://work.example.test/");
  await expect(demo).toHaveAttribute("target", "_blank");

  await filter.selectOption("Systems");
  await expect(first).toBeHidden();
  await expect.poll(async () => (await second.boundingBox())!.width).toBe(gridWidth);
  await page.evaluate(() => { location.hash = "record-fixture-project"; });
  await expect(first).toBeFocused();
  await expect(filter).toHaveValue("");
  await filter.focus();
  const resting = await first.evaluate(node => getComputedStyle(node).backgroundColor);
  const passive = await second.evaluate(node => getComputedStyle(node).backgroundColor);
  await second.hover();
  await expect(second).toHaveCSS("background-color", passive);
  await demo.scrollIntoViewIfNeeded();
  const target = await demo.boundingBox();
  await first.hover();
  await expect(first).not.toHaveCSS("background-color", resting);
  expect(await demo.boundingBox()).toEqual(target);

  await page.mouse.move(0, 0);
  await first.focus();
  await page.keyboard.press("Tab");
  await expect(demo).toBeFocused();
  await expect(demo).toHaveCSS("outline-style", "solid");
  await expect(first).not.toHaveCSS("background-color", resting);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(first).toHaveCSS("transition-duration", "0s, 0s");
});

test("Research related links open anchored Projects on the first tap without JavaScript", async ({ browser, baseURL }) => {
  test.skip(!mockedServices || !exportContent.researchAreas.length, "Requires the populated catalog fixture.");
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, hasTouch: true, viewport: { width: 320, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto("/research/#record-fixture-area");
    const project = page.locator("#record-fixture-area").getByRole("link", { name: "Fixture project", exact: true });
    expect((await project.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await project.tap();
    await expect(page).toHaveURL(/\/projects\/#record-fixture-project$/);
    await expect(page.locator("[data-record]:visible")).toHaveCount(exportContent.projects.length);
  } finally {
    await context.close();
  }
});
