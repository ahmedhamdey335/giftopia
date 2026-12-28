import type { MetadataRoute } from "next";
import { categories } from "@/content/home";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c) => Boolean(c.catalogSlug))
    .map((c) => ({
      url: `${SITE_URL}/studio/${c.catalogSlug}`,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/studio`, changeFrequency: "weekly", priority: 0.9 },
    ...categoryRoutes,
  ];
}
