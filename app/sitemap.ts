/**
 * sitemap.xml: public static pages and published posts in every locale, each linked to
 * its translations through hreflang alternates.
 */

import getSiteUrl from "@/helpers/getSiteUrl";
import { getSitemapContents } from "@/services/post";
import { routingLocales } from "@/types/config";
import type { MetadataRoute } from "next";

const STATIC_PATHS = ["/home", "/posts", "/about", "/contact", "/privacy"];

// ! Without this the sitemap is generated once at build time and never lists new posts
export const dynamic = "force-dynamic";

// * One language version of a page
type PageVersion = { locale: string; path: string; lastModified?: Date };

// * Creates one entry per language version, all sharing the same list of alternates
const toEntries = (versions: PageVersion[]): MetadataRoute.Sitemap => {
  const siteUrl = getSiteUrl();
  const toUrl = ({ locale, path }: PageVersion) => `${siteUrl}/${locale}${path}`;
  const languages = Object.fromEntries(versions.map((version) => [version.locale, toUrl(version)]));

  return versions.map((version) => ({
    url: toUrl(version),
    lastModified: version.lastModified,
    alternates: { languages }
  }));
};

const sitemap = async (): Promise<MetadataRoute.Sitemap> => {
  const contents = await getSitemapContents();

  // * Slugs differ per locale, so translations are grouped by their parent post
  const posts = new Map<string, PageVersion[]>();
  contents.forEach(({ postId, locale, slug, updatedAt }) => {
    const version = { locale, path: `/posts/${encodeURIComponent(slug)}`, lastModified: updatedAt };
    posts.set(postId, [...(posts.get(postId) ?? []), version]);
  });

  return [
    ...STATIC_PATHS.flatMap((path) => toEntries(routingLocales.map((locale) => ({ locale, path })))),
    ...Array.from(posts.values()).flatMap(toEntries)
  ];
};

export default sitemap;
