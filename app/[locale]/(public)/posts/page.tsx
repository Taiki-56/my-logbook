/**
 * Posts listing page. Reads search/tag/page query params, filters and paginates
 * published (or featured-only) posts, and renders the header and post list.
 */

import { getPublishedPostsAction } from "@/actions/post";
import getTagName from "@/helpers/getTagName";
import DEFAULT_POST_IMAGE from "@/libs/constants";
import { getFeaturedPosts } from "@/services/post";
import { Locale } from "@/types/config";
import { DisplayPost } from "@/types/post";
import { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import PageHeader from "./parts/PageHeader";
import PostList from "./parts/PostList";

export const generateMetadata = async (props: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    title: t("postsTitle"),
    description: t("postsDescription")
  };
};

const ITEMS_PER_PAGE = 6;

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const Page = async (props: Props) => {
  const t = await getTranslations("Posts");
  const searchParams = await props.searchParams;
  const locale = (await getLocale()) as Locale;
  const searchQueryString = (searchParams.search as string) || "";
  const searchKeywords = searchQueryString.split(/[\s ]+/).filter(Boolean);

  const activeTags = searchParams.tag
    ? Array.isArray(searchParams.tag)
      ? searchParams.tag
      : [searchParams.tag as string]
    : [];

  const currentPage = parseInt((searchParams.page as string) || "1", 10);
  const isFeaturedOnly = searchParams.isFeatured === "true";

  let viewPosts: DisplayPost[] = [];
  const uniqueTagsMap = new Map<string, string>();

  if (isFeaturedOnly) {
    const featured = await getFeaturedPosts(locale);
    viewPosts = featured.map((fp) => {
      fp.tags?.forEach((tagName) => {
        if (tagName && !uniqueTagsMap.has(tagName)) uniqueTagsMap.set(tagName, tagName);
      });

      return {
        id: fp.id,
        date: fp.date,
        readTime: "5",
        title: fp.title,
        description: fp.description,
        tags: fp.tags || [],
        thumbnail: fp.thumbnail || DEFAULT_POST_IMAGE,
        slug: fp.slug,
        category: fp.category || "BLOG"
      };
    });
  } else {
    const res = await getPublishedPostsAction(locale);
    if (!res.success || !res.data) {
      // ! Never render res.error: it can expose database details to readers (the action already logs it)
      return (
        <div
          role="alert"
          className="max-w-400 w-full mx-auto px-4 lg:px-35 py-8 lg:py-16 text-[#414754]">
          {t("loadError")}
        </div>
      );
    }

    viewPosts = res.data.map((post) => {
      const content = post.contents?.find((c) => c.locale === locale) || post.contents?.[0];

      const localizedTags: string[] = [];

      content?.tags.forEach(({ tag }) => {
        const tagName = getTagName(tag, locale);
        localizedTags.push(tagName);

        if (!uniqueTagsMap.has(tag.slug)) {
          uniqueTagsMap.set(tag.slug, tagName);
        }
      });

      return {
        id: post.id,
        date: new Date(post.createdAt).toLocaleDateString("ja-JP"),
        readTime: "5",
        title: content?.title || t("noTitle"),
        description: content?.seoDescription || null,
        tags: localizedTags,
        thumbnail: post.thumbnail || DEFAULT_POST_IMAGE,
        slug: content?.slug || "",
        category: post.category || "BLOG"
      };
    });
  }

  const allAvailableTags = Array.from(uniqueTagsMap.entries()).map(([slug, name]) => ({ slug, name }));

  const filteredPosts = viewPosts.filter((post) => {
    const matchesSearch =
      searchKeywords.length > 0
        ? searchKeywords.every(
            (keyword) =>
              (post.title?.toLowerCase().includes(keyword.toLowerCase()) ?? false) ||
              (post.description?.toLowerCase().includes(keyword.toLowerCase()) ?? false)
          )
        : true;

    const matchesTag =
      activeTags.length > 0
        ? activeTags.some((activeTagSlug) => {
            const activeTagName = uniqueTagsMap.get(activeTagSlug) || decodeURIComponent(activeTagSlug);
            return post.tags.includes(activeTagName);
          })
        : true;

    return matchesSearch && matchesTag;
  });

  const totalPages = Math.ceil(filteredPosts.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedPosts = filteredPosts.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  let dynamicPageTitle = t("pageTitle");

  //* Resolves active tag slugs to their display names for the dynamic page title
  const getActiveTagNames = () => {
    return activeTags.map((slug) => uniqueTagsMap.get(slug) || decodeURIComponent(slug));
  };

  const query = searchKeywords.join(" ");
  const tagList = getActiveTagNames()
    .map((tag) => `#${tag}`)
    .join(", ");

  if (isFeaturedOnly) {
    dynamicPageTitle = t("featuredPosts");
  } else if (searchKeywords.length > 0 && activeTags.length > 0) {
    dynamicPageTitle = t("searchResultsWithTags", { query, tags: tagList });
  } else if (searchKeywords.length > 0) {
    dynamicPageTitle = t("searchResults", { query });
  } else if (activeTags.length > 0) {
    dynamicPageTitle = t("taggedPosts", { tags: tagList });
  }

  return (
    <div className="max-w-400 w-full mx-auto px-4 lg:px-35 py-8 lg:py-16">
      <div className="w-full flex flex-col">
        <PageHeader
          title={dynamicPageTitle}
          allAvailableTags={allAvailableTags}
          activeTags={activeTags}
          searchKeywords={searchKeywords}
          searchQueryString={searchQueryString}
        />

        <PostList
          posts={paginatedPosts}
          currentPage={currentPage}
          totalPages={totalPages}
        />
      </div>
    </div>
  );
};

export default Page;
