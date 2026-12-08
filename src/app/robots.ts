import type { MetadataRoute } from "next";
import { publicUrl, releaseSiteUrl } from "@/data/seo";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const base = releaseSiteUrl();
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: base ? publicUrl(base, "/sitemap.xml") : undefined,
  };
}
