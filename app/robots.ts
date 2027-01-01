/**
 * robots.txt: allows the public pages, blocks the admin screens and points to the sitemap.
 */

import getSiteUrl from "@/helpers/getSiteUrl";
import { routingLocales } from "@/types/config";
import type { MetadataRoute } from "next";

const robots = (): MetadataRoute.Robots => ({
  rules: {
    userAgent: "*",
    allow: "/",
    // * Listed per locale: a "/*/admin" wildcard would also match post slugs starting with "admin"
    disallow: ["/admin", ...routingLocales.map((locale) => `/${locale}/admin`)]
  },
  sitemap: `${getSiteUrl()}/sitemap.xml`
});

export default robots;
