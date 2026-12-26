"use server";

import { redirect } from "@/i18n/navigation";
import { auth } from "@/libs/auth";
import { Prisma } from "@/libs/generated/client";
import {
  PostFormValues,
  SaveContentInput,
  postSchema,
  saveContentSchema,
  translatedPostSchema
} from "@/schemas/postSchema";
import { getDashboardStats } from "@/services/dashboard";
import {
  createPost,
  createTranslatedPost,
  getPublishedPostBySlug,
  getPublishedPosts,
  SlugTakenError,
  updatePost
} from "@/services/post";
import { Locale } from "@/types/config";
import { PostAction, PostWithRelations } from "@/types/post";
import { getLocale, getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import z from "zod";

// * Error messages are shown in the admin's UI language
const getErrorTranslations = () => getTranslations("Admin.editor.errors");

//* Create the post with the initial language
const createPostAction = async (
  formData: PostFormValues & { projectData?: Prisma.InputJsonValue | null; html?: string | null; tags?: string[] }
) => {
  const t = await getErrorTranslations();

  //* Server-side validation
  const validFormData = postSchema.safeParse(formData);
  if (!validFormData.success) {
    return { error: t("invalidInput") };
  }

  const locale = await getLocale();
  const session = await auth();
  const authorId = session?.user?.id;

  if (!authorId) {
    return { error: t("unauthorized") };
  }

  let newPost;
  try {
    //* Deep copy to remove any undefined values before passing to Prisma
    const pureFormData = JSON.parse(JSON.stringify(formData));
    newPost = await createPost(authorId, pureFormData);
  } catch (error) {
    if (error instanceof SlugTakenError) {
      return { error: t("slugTaken", { slug: error.slug }) };
    }
    console.error("Database error while creating post: ", error);
    return { error: t("saveFailed") };
  }

  const savedSlug = newPost.contents[0].slug;
  redirect({ href: `/admin/posts/edit/${savedSlug}`, locale: locale });
};

//* Payload definition for the translation action
type CreateTranslatedPostInput = {
  postId: string;
  targetLang: Locale;
  translatedData: {
    title: string;
    status: PostFormValues["status"];
    slug: string;
    html: string;
    seoTitle: string;
    seoDescription: string;
    tags?: string[];
    thumbnail?: string | null;
    isFeatured?: boolean;
  };
};

/**
 * Persists a translated version of an existing post and revalidates its cached pages.
 * @param input - The source post ID, target locale, and translated field values.
 * @returns `{ success: true }` on success, or `{ success: false, error }` if auth/validation/database steps fail.
 */
const createTranslatedPostAction = async (input: CreateTranslatedPostInput): Promise<PostAction> => {
  const t = await getErrorTranslations();

  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: t("unauthorized") };
  }

  const validated = translatedPostSchema.safeParse(input);
  if (!validated.success) {
    console.error("Invalid translation payload:", validated.error.issues);
    return { success: false, error: t("invalidInput") };
  }

  const { postId, targetLang, translatedData } = validated.data;

  try {
    await createTranslatedPost(postId, targetLang, translatedData);
  } catch (error) {
    if (error instanceof SlugTakenError) {
      return { success: false, error: t("slugTaken", { slug: error.slug }) };
    }
    console.error("Failed to save translated post:", error);
    return { success: false, error: t("saveFailed") };
  }

  try {
    revalidatePath(`/${targetLang}/admin/posts/edit/${translatedData.slug}`);
    revalidatePath(`/${targetLang}/posts/${translatedData.slug}`);
  } catch (error) {
    console.warn("Revalidation failed after saving translation:", error);
    //* DB update is already successful; treat this as non-fatal.
  }

  return { success: true };
};

/**
 * Validates and persists edits to an existing post on the `/edit/[slug]` page.
 * @param input - The post content, metadata, and locale to save.
 * @returns `{ success: true }` on success, or `{ success: false, error }` if auth/validation/database steps fail.
 */
const savePostAction = async (input: SaveContentInput): Promise<PostAction> => {
  const t = await getErrorTranslations();

  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: t("unauthorized") };
  }

  const normalizedInput = JSON.parse(JSON.stringify(input)) as SaveContentInput;

  const validated = saveContentSchema.safeParse(normalizedInput);
  if (!validated.success) {
    const flattened = z.treeifyError(validated.error);
    console.error("Invalid content payload details:", {
      formErrors: flattened.errors,
      fieldErrors: flattened.properties,
      issues: validated.error.issues
    });
    return { success: false, error: t("invalidInput") };
  }

  const safeData = JSON.parse(JSON.stringify(validated.data)) as SaveContentInput;

  try {
    await updatePost({
      ...safeData,
      seoTitle: safeData.seoTitle ?? "",
      seoDescription: safeData.seoDescription ?? "",
      thumbnail: safeData.thumbnail ?? "",
      tags: safeData.tags
    });
  } catch (error) {
    if (error instanceof SlugTakenError) {
      return { success: false, error: t("slugTaken", { slug: error.slug }) };
    }
    console.error("Failed to update post content:", error);
    return { success: false, error: t("saveFailed") };
  }

  try {
    revalidatePath(`/${safeData.locale}/admin/posts/edit/${safeData.slug}`);
    revalidatePath(`/${safeData.locale}/posts/${safeData.slug}`);
  } catch (error) {
    console.warn("Revalidation failed after content update:", error);
  }

  return { success: true };
};

/**
 * Fetches all published posts for the given locale.
 * @param locale - The locale to fetch published posts for.
 * @returns `{ success: true, data }` with the posts, or `{ success: false, error }` on failure.
 */
const getPublishedPostsAction = async (locale: Locale): Promise<PostAction<PostWithRelations[]>> => {
  try {
    const posts = await getPublishedPosts(locale);
    return { success: true, data: posts };
  } catch (error) {
    console.error("Failed to get posts: ", error);
    return { success: false, error: `Failed to get posts: ${error}` };
  }
};

/**
 * Fetches a single published post by its slug (drafts are treated as not found).
 * @param slug - The slug of the post to fetch.
 * @returns `{ success: true, data }` with the post, or `{ success: false, error }` if not found or on failure.
 */
const getPostBySlugAction = async (slug: string): Promise<PostAction<PostWithRelations | null>> => {
  try {
    const post = await getPublishedPostBySlug(slug);
    if (!post) {
      return { success: false, error: "Couldn't find a post" };
    }
    return { success: true, data: post as PostWithRelations };
  } catch (error) {
    console.error(`Failed to fetch a post by slug: ${error}`);
    return { success: false, error: "Failed to fetch a post" };
  }
};

/**
 * Fetches dashboard statistics for the currently authenticated user.
 * @returns `{ success: true, data }` with the stats, or `{ success: false, error }` if unauthorized or on failure.
 */
const getDashboardStatsAction = async () => {
  const session = await auth();
  if (!session?.user?.id) {
    return { success: false, error: "Unauthorized" };
  }

  try {
    const statsData = await getDashboardStats(session.user.id);
    return { success: true, data: statsData };
  } catch (error) {
    console.error("Failed to fetch dashboard stats:", error);
    return { success: false, error: "Failed to fetch dashboard stats" };
  }
};

export {
  createPostAction,
  createTranslatedPostAction,
  getDashboardStatsAction,
  getPostBySlugAction,
  getPublishedPostsAction,
  savePostAction
};
