import { expect, test } from "@playwright/test";
import { exportContent, mockedServices } from "./fixtures/export-content";

test("accent finishes once and stays still after system preference changes", async ({ page }, testInfo) => {
  await page.goto("/research/");
  const accent = page.locator("[data-kind]");
  await expect(accent).toHaveAttribute("data-play", "true");
  await expect(accent).toHaveAttribute("data-play", "false");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveAttribute("data-motion-paused", "true");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(accent).toHaveAttribute("data-play", "false");
  await page.screenshot({ path: testInfo.outputPath("research-desktop.png"), fullPage: true });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/people/");
  await expect(page.locator("[data-kind]")).toHaveAttribute("data-play", "false");
  await page.screenshot({ path: testInfo.outputPath("people-mobile.png"), fullPage: true });
});

test("academic accents stay decorative and still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of ["about", "research", "projects", "people", "publications"]) {
    await page.goto(`/${route}/`);
    const accent = page.locator("[data-kind]");
    await expect(accent).toHaveAttribute("aria-hidden", "true");
    await expect(accent).toHaveAttribute("data-play", "false");
    expect(await accent.evaluate(node => getComputedStyle(node).pointerEvents)).toBe("none");
  }
});

test("People cards keep email links without a copy control", async ({ page }) => {
  const email = exportContent.people.find(member => member.email)?.email;
  test.skip(!email, "The fixture export supplies a member email.");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/people/");
    await expect(page.getByRole("link", { name: email, exact: true })).toHaveAttribute("href", "mailto:" + email);
    await expect(page.getByRole("button", { name: /Copy email/ })).toHaveCount(0);
  }
});

test("student statuses appear on cards and related names stay plain text", async ({ page }) => {
  test.skip(!mockedServices, "The fixture export supplies both student statuses and a related member.");
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/people/");
    await expect(page.locator("[data-record-group] h2")).toHaveText(["Professor", "PhD Students", "Master’s Students", "Undergraduate Students"]);
    await expect(page.locator("#record-fixture-member")).toContainText("Active student");
    await expect(page.locator("#record-fixture-graduate")).toContainText("Graduated");
    await page.goto("/projects/");
    await expect(page.getByText("Fixture member", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Fixture member", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Fixture research", exact: true })).toHaveAttribute("href", "/research/#record-fixture-area");
  }
});

test("external resources open a new tab and academic links stay in the current tab", async ({ page, context }) => {
  test.skip(!mockedServices, "The fixture export supplies external resources.");
  await context.route("https://work.example.test/", route => route.fulfill({ body: "Fixture demo" }));
  await page.goto("/projects/");
  const external = page.getByRole("link", { name: "Demo", exact: true });
  await expect(external).toHaveAccessibleDescription("Opens in a new tab");
  await expect(external).toHaveAttribute("rel", "noopener noreferrer");
  await external.focus();
  const [popup] = await Promise.all([context.waitForEvent("page"), page.keyboard.press("Enter")]);
  await expect(popup).toHaveURL("https://work.example.test/");
  expect(await popup.evaluate(() => window.opener)).toBeNull();
  await popup.close();
  await expect(page).toHaveURL(/\/projects\/$/);
  await page.getByRole("link", { name: "Fixture research", exact: true }).click();
  await expect(page).toHaveURL(/\/research\/#record-fixture-area$/);
});
