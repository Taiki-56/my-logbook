/**
 * Post management service.
 *
 * Handles database operations for blog posts, localized contents, tags,
 * user streaks, and formatting data for display and admin interfaces.
 */

import getTagName from "@/helpers/getTagName";
import pickAvailableSlug from "@/helpers/pickAvailableSlug";
import { Prisma } from "@/libs/generated/client";
import { Category } from "@/libs/generated/enums";
import prisma from "@/libs/prisma";
import { CreateTranslatedPostInput, PostFormValues, TagInput } from "@/schemas/postSchema";
import { resolveTagIds } from "@/services/tag";
import { Locale } from "@/types/config";
import { AdminDisplayPost, DisplayPost, PopularTagView, PostWithRelations, UpdatePost } from "@/types/post";
import { getTranslations } from "next-intl/server";

// * ==========================================
// * Internal Helpers
// * ==========================================

// * Thrown when a slug already belongs to another localized content.
class SlugTakenError extends Error {
  constructor(readonly slug: string) {
    super(`The slug "${slug}" is already used by another post.`);
    this.name = "SlugTakenError";
  }
}

// * The localized content being saved, which may keep its own slug
type SlugOwner = { postId: string; locale: Locale };

// ! Call this before any write so that a rejected save leaves the post untouched
const assertSlugAvailable = async (slug: string, owner?: SlugOwner) => {
  const existing = await prisma.postContent.findUnique({ where: { slug }, select: { postId: true, locale: true } });

  if (existing && (existing.postId !== owner?.postId || existing.locale !== owner?.locale)) {
    throw new SlugTakenError(slug);
  }
};

// * Include for a language version together with its tags
const withTags = {
  tags: { include: { tag: { include: { contents: true } } } }
} satisfies Prisma.PostContentInclude;

const toTagLinks = (tagIds: string[]) => tagIds.map((tagId) => ({ tagId }));

// * Updates the author's consecutive daily activity streak.
const updateStreak = async (authorId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: authorId },
    select: { currentStreak: true, lastActivityAt: true }
  });

  if (!user) return;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const lastActive = user.lastActivityAt ? new Date(user.lastActivityAt) : null;
  const lastActiveDay = lastActive
    ? new Date(lastActive.getFullYear(), lastActive.getMonth(), lastActive.getDate())
    : null;

  if (lastActiveDay && lastActiveDay.getTime() === today.getTime()) {
    return;
  }

  let newStreak = user.currentStreak;

  if (!lastActiveDay) {
    newStreak = 1;
  } else {
    const diffTime = today.getTime() - lastActiveDay.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      newStreak += 1;
    } else if (diffDays > 1) {
      newStreak = 1;
    }
  }

  await prisma.user.update({
    where: { id: authorId },
    data: {
      currentStreak: newStreak,
      lastActivityAt: now
    }
  });
};

// * Formats raw database post relations into a clean DisplayPost object for the UI.
const formatToDisplayPost = (post: PostWithRelations, locale: Locale, untitled: string): DisplayPost => {
  const content = post.contents[0];

  return {
    id: post.id,
    category: post.category,
    date: post.createdAt.toLocaleDateString(locale, { month: "short", day: "numeric" }),
    // TODO: Placeholder until the read time is calculated from the post body
    readTime: "5",
    title: content?.title || untitled,
    description: content?.seoDescription || "",
    tags: content?.tags.map(({ tag }) => getTagName(tag, content.locale)) ?? [],
    thumbnail: post.thumbnail || "",
    slug: content?.slug || ""
  };
};

// * ==========================================
// * Create
// * ==========================================

/**
 * Creates a new blog post along with its initial localized content (Japanese by default).
 * Also handles tag resolution and updates the author's activity streak.
 */
const createPost = async (
  authorId: string,
  payload: PostFormValues & { projectData?: Prisma.InputJsonValue | null; html?: string | null }
) => {
  const { tags, thumbnail, status, title, slug, seoTitle, seoDescription, projectData, html, isFeatured, category } =
    payload;
  await assertSlugAvailable(slug);
  const tagIds = await resolveTagIds(tags ?? [], "ja");

  const post = await prisma.post.create({
    data: {
      authorId,
      category,
      thumbnail: thumbnail ? thumbnail : null,
      contents: {
        create: {
          locale: "ja",
          status,
          isFeatured,
          title,
          slug,
          seoTitle,
          seoDescription,
          projectData: projectData ?? undefined,
          html: html ?? undefined,
          tags: { create: toTagLinks(tagIds) }
        }
      }
    },
    include: {
      contents: { include: withTags }
    }
  });

  await updateStreak(authorId);

  return post;
};

/**
 * Creates or updates a translated version of an existing post.
 * Resolves translated tags and ensures the parent post thumbnail is updated if provided.
 */
const createTranslatedPost = async (
  postId: string,
  targetLang: Locale,
  translatedData: CreateTranslatedPostInput["translatedData"]
) => {
  const { title, status, category, slug, html, seoTitle, seoDescription, tags, thumbnail, isFeatured } =
    translatedData;

  await assertSlugAvailable(slug, { postId, locale: targetLang });

  const tagIds = await resolveTagIds(tags ?? [], targetLang);

  // * Category and thumbnail belong to the post and are shared by every language.
  // ! One transaction, so a failed translation save leaves the post unchanged
  const [, updated] = await prisma.$transaction([
    prisma.post.update({
      where: { id: postId },
      data: { category, ...(thumbnail !== undefined && { thumbnail: thumbnail === "" ? null : thumbnail }) }
    }),
    prisma.postContent.upsert({
      where: { postId_locale: { postId, locale: targetLang } },
      update: {
        title,
        status,
        slug,
        html,
        seoTitle,
        seoDescription,
        isFeatured,
        tags: { deleteMany: {}, create: toTagLinks(tagIds) }
      },
      create: {
        postId,
        locale: targetLang,
        title,
        slug,
        html,
        seoTitle,
        seoDescription,
        status,
        isFeatured: isFeatured ?? false,
        tags: { create: toTagLinks(tagIds) }
      }
    })
  ]);

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { authorId: true } });
  if (post?.authorId) {
    await updateStreak(post.authorId);
  }

  return updated;
};

// * ==========================================
// * Read
// * ==========================================

/**
 * Retrieves a specific localized post content by its slug.
 * Includes related post and tag data.
 */
const getPostContentBySlug = async (slug: string) => {
  return await prisma.postContent.findUnique({
    where: { slug },
    include: { ...withTags, post: true }
  });
};

/**
 * Retrieves the parent post of a published content slug, including only its published localizations.
 * Used by public pages: drafts must never be reachable or used as a locale fallback.
 */
const getPublishedPostBySlug = async (slug: string) => {
  return await prisma.post.findFirst({
    where: { contents: { some: { slug, status: "PUBLISHED" } } },
    include: {
      contents: { where: { status: "PUBLISHED" }, include: withTags }
    }
  });
};

/**
 * Retrieves all published posts for a specific locale.
 * Results are ordered by the most recently updated.
 */
const getPublishedPosts = async (locale: Locale) => {
  return await prisma.post.findMany({
    where: {
      contents: {
        some: {
          locale: locale,
          status: "PUBLISHED"
        }
      }
    },
    include: {
      contents: {
        where: {
          locale: locale
        },
        include: withTags
      }
    },
    orderBy: { updatedAt: "desc" }
  });
};

/**
 * Retrieves featured published posts for a specific locale, optionally limited by a count.
 * Formats the response to DisplayPost objects for UI rendering.
 */
const getFeaturedPosts = async (locale: Locale, limit?: number): Promise<DisplayPost[]> => {
  const rawPosts = await prisma.post.findMany({
    where: {
      contents: { some: { locale, status: "PUBLISHED", isFeatured: true } }
    },
    orderBy: { createdAt: "desc" },
    ...(limit ? { take: limit } : {}),
    include: {
      contents: { where: { locale }, include: withTags }
    }
  });
  const t = await getTranslations({ locale, namespace: "Posts" });
  return rawPosts.map((post) => formatToDisplayPost(post, locale, t("noTitle")));
};

/**
 * Retrieves the most recently published posts for a specific locale (limited to 3).
 * Formats the response to DisplayPost objects for UI rendering.
 */
const getLatestPosts = async (locale: Locale): Promise<DisplayPost[]> => {
  const rawPosts = await prisma.post.findMany({
    where: {
      contents: { some: { locale, status: "PUBLISHED" } }
    },
    orderBy: { createdAt: "desc" },
    take: 3,
    include: {
      contents: { where: { locale }, include: withTags }
    }
  });
  const t = await getTranslations({ locale, namespace: "Posts" });
  return rawPosts.map((post) => formatToDisplayPost(post, locale, t("noTitle")));
};

/**
 * Retrieves the slug and last update of every published language version, for the sitemap.
 */
const getSitemapContents = async () => {
  return await prisma.postContent.findMany({
    where: { status: "PUBLISHED" },
    select: { postId: true, locale: true, slug: true, updatedAt: true },
    orderBy: { createdAt: "desc" }
  });
};

/**
 * Retrieves all posts with their localization statuses for the admin dashboard.
 * Maps the data to an aggregated view showing status across all supported languages.
 */
const getAdminPosts = async (): Promise<AdminDisplayPost[]> => {
  const rawPosts = await prisma.post.findMany({
    include: { contents: true },
    orderBy: { updatedAt: "desc" }
  });

  return rawPosts.map((post) => {
    const ja = post.contents.find((c) => c.locale === "ja");
    const en = post.contents.find((c) => c.locale === "en");
    const fr = post.contents.find((c) => c.locale === "fr");
    const es = post.contents.find((c) => c.locale === "es");

    return {
      id: post.id,
      title: ja?.title || en?.title || fr?.title || es?.title || "No Title",
      updatedAt: new Date(post.updatedAt).toLocaleString("ja-JP", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit"
      }),
      statuses: {
        ja: ja ? { status: ja.status, slug: ja.slug } : null,
        en: en ? { status: en.status, slug: en.slug } : null,
        fr: fr ? { status: fr.status, slug: fr.slug } : null,
        es: es ? { status: es.status, slug: es.slug } : null
      }
    };
  });
};

/**
 * Retrieves the source content of a specific post for translation purposes.
 */
const getSourcePost = async (postId: string, sourceLang: Locale) => {
  return prisma.postContent.findUnique({
    where: { postId_locale: { postId, locale: sourceLang } },
    include: { ...withTags, post: true }
  });
};

// * Suggests a slug for a localized content that does not collide with any other one.
const findAvailableSlug = async (slug: string, owner: SlugOwner) => {
  if (!slug) return slug;

  const others = await prisma.postContent.findMany({
    where: { slug: { startsWith: slug }, NOT: { postId: owner.postId, locale: owner.locale } },
    select: { slug: true }
  });

  return pickAvailableSlug(slug, owner.locale, new Set(others.map((content) => content.slug)));
};

/**
 * Retrieves the most popular tags based on usage count for a specific locale.
 */
const getPopularTags = async (locale: Locale, limit: number): Promise<PopularTagView[]> => {
  const published = { postContent: { locale, status: "PUBLISHED" } } satisfies Prisma.PostContentTagWhereInput;

  const tagsData = await prisma.tag.findMany({
    where: { postContentTags: { some: published } },
    include: {
      contents: true,
      _count: { select: { postContentTags: { where: published } } }
    }
  });

  return tagsData
    .map((tag) => ({
      name: getTagName(tag, locale),
      slug: tag.slug,
      count: tag._count.postContentTags
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
};

// * ==========================================
// * Update
// * ==========================================

/**
 * Updates an existing post and its localized content.
 * Handles tag replacement and updates parent post properties (like category and thumbnail).
 */
const updatePost = async (payload: UpdatePost & { tags?: TagInput[]; category: Category; isFeatured?: boolean }) => {
  const {
    postId,
    locale,
    title,
    slug,
    status,
    seoTitle,
    seoDescription,
    thumbnail,
    projectData,
    html,
    tags,
    category,
    isFeatured
  } = payload;

  await assertSlugAvailable(slug, { postId, locale });

  const tagIds = tags && (await resolveTagIds(tags, locale));

  return await prisma.postContent.update({
    where: { postId_locale: { postId, locale } },
    data: {
      title,
      slug,
      status,
      seoTitle,
      seoDescription,
      isFeatured,
      projectData: projectData ?? undefined,
      html: html ?? undefined,
      ...(tagIds && { tags: { deleteMany: {}, create: toTagLinks(tagIds) } }),
      post: {
        update: {
          category,
          thumbnail: thumbnail === "" ? null : thumbnail
        }
      }
    },
    include: withTags
  });
};

export {
  createPost,
  createTranslatedPost,
  findAvailableSlug,
  getAdminPosts,
  getFeaturedPosts,
  getLatestPosts,
  getPopularTags,
  getPublishedPostBySlug,
  getPostContentBySlug,
  getPublishedPosts,
  getSitemapContents,
  getSourcePost,
  SlugTakenError,
  updatePost
};
