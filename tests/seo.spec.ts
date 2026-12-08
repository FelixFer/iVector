import { expect, test } from "@playwright/test";
import { navigation } from "../src/data/site";
import { exportContent } from "./fixtures/export-content";

const release = process.env.SITE_INDEXABLE === "1" ? new URL(process.env.SITE_URL!) : undefined;
if (release) release.pathname = release.pathname.replace(/\/+$/, "") + "/";
const email = "ivectorjack@gmail.com";
const empty = new Set([
  ["/research/", exportContent.researchAreas.length],
  ["/projects/", exportContent.projects.length],
  ["/people/", exportContent.people.length],
  ["/publications/", exportContent.publications.length],
].filter(([, count]) => count === 0).map(([path]) => path));

test("the public export has page-specific SEO and a visible lab email without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    const page = await context.newPage();
    const descriptions = new Set<string>();
    for (const { href, label } of navigation) {
      const title = label === "Home" ? "iVector Lab · National Dong Hwa University" : `${label} · iVector Lab`;
      const canonical = release && new URL(href.slice(1), release).href;
      await page.goto(href);
      await expect(page).toHaveTitle(title);
      const description = await page.locator('meta[name="description"]').getAttribute("content");
      expect(description).toBeTruthy();
      descriptions.add(description!);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", title);
      await expect(page.locator('meta[name="twitter:description"]')).toHaveAttribute("content", description!);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", release ? (empty.has(href) ? "noindex, follow" : "index, follow") : "noindex, nofollow");
      const canonicalTag = page.locator('link[rel="canonical"]');
      if (canonical && release) {
        await expect(canonicalTag).toHaveAttribute("href", canonical);
        await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", new URL("art/social-preview.png", release).href);
        await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
      } else {
        await expect(canonicalTag).toHaveCount(0);
      }
      const contact = page.getByRole("link", { name: /Lab email ivectorjack@gmail\.com/ });
      await expect(contact).toHaveCount(href === "/about/" ? 2 : 1);
      for (const link of await contact.all()) {
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", `mailto:${email}`);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const schema = page.locator('script[type="application/ld+json"]');
      if (href === "/") {
        const organization = JSON.parse((await schema.textContent())!);
        expect(organization).toMatchObject({ "@type": "Organization", name: "iVector Lab", email, parentOrganization: { name: "National Dong Hwa University" } });
        expect(organization.url).toBe(canonical);
        await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /\/icon\.svg/);
      } else {
        await expect(schema).toHaveCount(0);
      }
    }
    expect(descriptions.size).toBe(navigation.length);

    for (const path of ["/dashboard/", "/missing-seo-test/"]) {
      await page.goto(path);
      const directives = await page.locator('meta[name="robots"]').evaluateAll(tags => tags.map(tag => tag.getAttribute("content")));
      expect(directives.some(value => value?.includes("noindex"))).toBe(true);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    }

    await page.goto("/art/social-preview.png");
    expect(await page.locator("img").evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([1200, 630]);
  } finally {
    await context.close();
  }
});

test("the sitemap and robots text advertise only the release URLs that can be indexed", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const paths = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  expect(paths).toEqual(release ? navigation.filter(({ href }) => !empty.has(href)).map(({ href }) => new URL(href.slice(1), release).href) : []);
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Allow: /");
  if (release) expect(robotsText).toContain(`Sitemap: ${new URL("sitemap.xml", release).href}`);
  else expect(robotsText).not.toContain("Sitemap:");
});
