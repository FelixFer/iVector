import type { MetadataRoute } from "next";
import { loadContent } from "@/data/load-content";
import { isIndexablePage, publicUrl, releaseSiteUrl } from "@/data/seo";
import { navigation } from "@/data/site";

export const dynamic = "force-static";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = releaseSiteUrl();
  if (!base) return [];
  const content = await loadContent();
  return navigation.filter(({ href }) => isIndexablePage(href, content)).map(({ href }) => ({ url: publicUrl(base, href) }));
}
