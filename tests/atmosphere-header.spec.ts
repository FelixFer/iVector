import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { navigation } from "../src/data/site";

test("every route has one header switch with keyboard activation", async ({ page }, testInfo) => {
  for (const { href } of [...navigation, { href: "/dashboard/" }, { href: "/missing-page/" }]) {
    await page.goto(href);
    await expect(page.getByRole("switch", { name: "Dark mode" })).toHaveCount(1);
    await expect(page.getByRole("banner").getByRole("switch")).toBeVisible();
    await expect(page.getByRole("button", { name: "Choose atmosphere" })).toHaveCount(0);
  }
  await page.goto("/");
  const toggle = page.getByRole("switch", { name: "Dark mode" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toBeFocused();
  for (const width of [320, 767, 768, 896, 1152, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const box = (await toggle.boundingBox())!;
    expect(box.width).toBe(72);
    expect(box.height).toBe(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    if (width === 320 || width === 1280) {
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`header-${width}-light.png`), fullPage: true });
    }
  }
});

test("touch and reduced motion keep the switch usable", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 900 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/virtual-lab/");
  const toggle = page.getByRole("switch", { name: "Dark mode" });
  await toggle.tap();
  await expect(toggle).toBeChecked();
  await expect(toggle.locator("span").first()).toHaveCSS("transition-duration", "0s");
  await toggle.tap();
  await expect(toggle).not.toBeChecked();
  await context.close();
});
