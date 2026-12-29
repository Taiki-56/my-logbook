/**
 * Translation type definitions.
 *
 * Defines the expected data structures for AI-generated translations
 * of blog posts and taxonomy tags.
 */

import { Category, PostStatus } from "@/libs/generated/enums";
import { TagInput } from "@/schemas/postSchema";
import { Locale } from "./config";

// * Represents the core structure of an AI-translated blog post
type TranslatedPost = {
  title: string;
  html: string;
  seoTitle: string | null;
  seoDescription: string | null;
  slug: string;
  tags: { name: string }[];
};

// * Represents an AI-translated taxonomy tag including its generated slug
type TranslatedTag = {
  originalName: string;
  translatedName: string;
  translatedSlug: string;
};

// * Extended translated post structure that includes an optional thumbnail URL
type TranslatedPostResponse = Omit<TranslatedPost, "tags"> & {
  thumbnail?: string | null;
  category?: Category;
  status?: PostStatus;
  tags: TagInput[];
};

// * A new tag's AI-generated name in every supported language
type NewTagNames = Record<Locale, string> & { originalName: string };

export type { NewTagNames, TranslatedPost, TranslatedPostResponse, TranslatedTag };
