import type { Metadata } from "next";
import { loadContent } from "./load-content";
import { navigation, site } from "./site";

type PublicPath = typeof navigation[number]["href"];

const descriptions: Record<PublicPath, string> = {
  "/": `Explore the people, research, projects, and publications of ${site.name} at ${site.university} in ${site.location}.`,
  "/about/": `Learn about ${site.name}, its affiliation with ${site.university}, and how to contact the lab.`,
  "/research/": `Browse the ${site.name} research directory at ${site.university}.`,
  "/projects/": `Browse ${site.name} projects and their related academic resources.`,
  "/people/": `Meet the faculty and students of ${site.name} at ${site.university}.`,
  "/publications/": `Browse the ${site.name} publication archive and find links to research papers.`,
  "/virtual-lab/": `Explore ${site.name} through a playable pixel-art map with room guides and two minigames.`,
};

const directories: Partial<Record<PublicPath, "researchAreas" | "projects" | "people" | "publications">> = {
  "/research/": "researchAreas",
  "/projects/": "projects",
  "/people/": "people",
  "/publications/": "publications",
};

export const privateRobots = { index: false, follow: false };

export function releaseSiteUrl() {
  if (process.env.SITE_INDEXABLE !== "1") return undefined;
  const raw = process.env.SITE_URL ?? "";
  const url = URL.parse(raw);
  if (!url || !raw.startsWith("https://") || url.username || url.password || /[?#\\\s]/.test(raw)) {
    throw new Error("SITE_INDEXABLE=1 requires SITE_URL to be an HTTPS URL with no credentials, query, or fragment.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "") + "/";
  return url;
}

export function publicUrl(base: URL, path: string) {
  return new URL(path.replace(/^\//, ""), base).href;
}

export function isIndexablePage(path: PublicPath, content: Awaited<ReturnType<typeof loadContent>>) {
  const key = directories[path];
  return !key || content[key].length > 0;
}

export async function publicMetadata(path: PublicPath): Promise<Metadata> {
  const page = navigation.find(entry => entry.href === path)!;
  const title = path === "/" ? `${site.name} · ${site.university}` : `${page.label} · ${site.name}`;
  const description = descriptions[path];
  const base = releaseSiteUrl();
  const url = base && publicUrl(base, path);
  const image = base && publicUrl(base, "/art/social-preview.png");
  const alt = "Pixel-art workspace at iVector Lab";
  return {
    title: { absolute: title },
    description,
    robots: base ? { index: isIndexablePage(path, await loadContent()), follow: true } : privateRobots,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      type: "website", siteName: site.name, title, description, url,
      images: image ? [{ url: image, width: 1200, height: 630, alt }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [{ url: image, alt }] : undefined },
  };
}

export function organizationJson() {
  const base = releaseSiteUrl();
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.name,
    url: base?.href,
    email: site.email,
    address: { "@type": "PostalAddress", addressLocality: "Hualien", addressCountry: "TW" },
    parentOrganization: { "@type": "CollegeOrUniversity", name: site.university },
  }).replace(/</g, "\\u003c");
}
