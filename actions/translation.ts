"use server";

/**
 * Server actions for AI-assisted translation of posts and tags.
 */

import getTagName from "@/helpers/getTagName";
import removeLatinAccents from "@/helpers/removeLatinAccents";
import slugify from "@/helpers/slugify";
import { TagInput } from "@/schemas/postSchema";
import { findAvailableSlug, getSourcePost } from "@/services/post";
import { translatePost, translateTags } from "@/services/translation";
import { Locale } from "@/types/config";
import { TranslatedPost, TranslatedPostResponse } from "@/types/translation";

/**
 * Translates a source post (and any of its untranslated tags) into the target locale for review before saving.
 * @param targetLang - The locale to translate the post into.
 * @param postId - The ID of the post to translate.
 * @returns The translated post fields, thumbnail, and tag names, ready to populate the post form.
 */
const translatePostAction = async (targetLang: Locale, postId: string): Promise<TranslatedPostResponse> => {
  try {
    const sourceLang = "ja";
    const sourcePost = await getSourcePost(postId, sourceLang);

    if (!sourcePost) {
      throw new Error("The source post could not be found");
    }

    const existingTags = sourcePost.tags.map(({ tag }) => tag);

    // * Keep each tag's ID so saving links the same tag instead of creating a look-alike
    const translatedTags: TagInput[] = [];
    const missing: { id: string; name: string }[] = [];

    // * 1. Reuse the target locale's name if it exists, otherwise queue the tag for translation
    for (const tag of existingTags) {
      const targetContent = tag.contents.find((c) => c.locale === targetLang);
      if (targetContent) {
        translatedTags.push({ id: tag.id, name: targetContent.name });
      } else {
        missing.push({ id: tag.id, name: getTagName(tag, sourceLang) });
      }
    }

    // * 2. Batch-translate the queued tags with AI
    if (missing.length > 0) {
      const translatedTagsData = await translateTags(
        targetLang,
        missing.map((tag) => tag.name)
      );

      // * Not persisted here; only added for the form to display
      for (const tag of missing) {
        const translated = translatedTagsData.find((item) => item.originalName === tag.name);
        translatedTags.push(
          translated
            ? { id: tag.id, name: translated.translatedName }
            : { id: tag.id, name: tag.name, isFallback: true }
        );
      }
    }

    // * 3. Prepare and translate the post body data
    const sourceData: TranslatedPost = {
      title: sourcePost.title,
      html: sourcePost.html || "",
      seoTitle: sourcePost.seoTitle,
      seoDescription: sourcePost.seoDescription,
      slug: sourcePost.slug,
      tags: []
    };

    const translatedData = await translatePost(targetLang, sourceData);

    const unescapedHtml = translatedData.html
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");

    const thumbnail = sourcePost.post?.thumbnail;

    // * Slugs are unique across locales, so suggest a free one before the admin reviews the form
    const slug = await findAvailableSlug(slugify(removeLatinAccents(translatedData.slug)), { postId, locale: targetLang });

    // * 4. Merge the translated post data with the organized tag list and return it
    return {
      ...translatedData,
      slug,
      html: unescapedHtml,
      thumbnail,
      category: sourcePost.post.category,
      status: sourcePost.status,
      tags: translatedTags
    };
  } catch (error) {
    console.error("Action Error:", error);
    throw new Error("An error occurred during the translation process.");
  }
};

export { translatePostAction };
