import type { MetadataRoute } from "next";
import { getPublicCatalog } from "@/lib/catalog/queries";
import { getSiteUrl } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const catalog = await getPublicCatalog();

  const productEntries: MetadataRoute.Sitemap = catalog.products.map((p) => ({
    url: `${siteUrl}/catalog/${p.slug}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    {
      url: `${siteUrl}/`,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${siteUrl}/catalog`,
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...productEntries,
  ];
}
