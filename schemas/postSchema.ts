/**
 * Post and content validation schemas.
 *
 * Defines Zod schemas used in the admin panel for validating post creation
 * and content updates. Enforces required fields, SEO constraints based on
 * publication status, and specific formatting rules.
 */

import { Prisma } from "@/libs/generated/client";
import { routingLocales } from "@/types/config";
import * as z from "zod";

const CATEGORY_VALUES = ["DEVLOG", "WORK", "FITNESS", "FOOD", "TRAVEL", "LIFE"] as const;
const STATUS_VALUES = ["DRAFT", "PUBLISHED"] as const;

// * A selected tag. Without an id it is matched or created by name when saved.
const tagInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(50),
  // * True when the name is borrowed from another language and must not be saved as this one's
  isFallback: z.boolean().optional()
});

//* ==========================================
//* Schema for creating a new post
//* ==========================================
const postSchema = z
  .object({
    title: z.string().min(1, "Title is required"),
    status: z.enum(STATUS_VALUES),
    category: z.enum(CATEGORY_VALUES, {
      message: "Category is required"
    }),
    isFeatured: z.boolean(),
    slug: z.string().min(1, "Slug is required"),
    seoTitle: z.string().max(60, "SEO Title must be 60 characters or less").optional(),
    seoDescription: z.string().max(160, "SEO Description must be 160 characters or less").optional(),
    tags: z.array(tagInputSchema).optional(),
    thumbnail: z
      .union([z.string().url("Thumbnail must be a valid URL"), z.literal("")])
      .optional()
      .nullable()
  })
  .superRefine((data, ctx) => {
    if (data.status === "PUBLISHED") {
      if (!data.seoTitle || data.seoTitle.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["seoTitle"],
          message: "Seo title required when published"
        });
      }
      if (!data.seoDescription || data.seoDescription.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["seoDescription"],
          message: "Seo description required when published"
        });
      }
    }
  });

type PostFormValues = z.infer<typeof postSchema>;

//* ==========================================
//* Schema for updating and saving content
//* ==========================================
const saveContentSchema = z
  .object({
    postId: z.string().uuid(),
    locale: z.enum(routingLocales),
    title: z.string().min(1),
    slug: z.string().min(1),
    status: z.enum(STATUS_VALUES),
    category: z.enum(CATEGORY_VALUES, {
      message: "Category is required"
    }),
    isFeatured: z.boolean(),
    seoTitle: z.string().max(60).optional(),
    seoDescription: z.string().max(160).optional(),
    thumbnail: z
      .union([z.string().url(), z.literal("")])
      .optional()
      .nullable(),
    tags: z.array(tagInputSchema).optional(),

    projectData: z.unknown().optional() as z.ZodType<Prisma.InputJsonValue | null | undefined>,
    html: z.string().nullable().optional()
  })
  .superRefine((data, ctx) => {
    if (data.status === "PUBLISHED") {
      if (!data.seoTitle || data.seoTitle.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["seoTitle"],
          message: "Seo title required when published"
        });
      }
      if (!data.seoDescription || data.seoDescription.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["seoDescription"],
          message: "Seo description required when published"
        });
      }
    }
  });

//* ==========================================
//* Schema for saving an AI-translated post
//* ==========================================
const translatedPostSchema = z.object({
  postId: z.string().uuid(),
  targetLang: z.enum(routingLocales),
  translatedData: z
    .object({
      title: z.string().min(1),
      status: z.enum(STATUS_VALUES),
      category: z.enum(CATEGORY_VALUES),
      slug: z.string().min(1),
      html: z.string(),
      seoTitle: z.string().max(60),
      seoDescription: z.string().max(160),
      tags: z.array(tagInputSchema).optional(),
      thumbnail: z
        .union([z.string().url(), z.literal("")])
        .optional()
        .nullable(),
      isFeatured: z.boolean().optional()
    })
    .superRefine((data, ctx) => {
      if (data.status === "PUBLISHED") {
        if (data.seoTitle.trim() === "") {
          ctx.addIssue({ code: "custom", path: ["seoTitle"], message: "Seo title required when published" });
        }
        if (data.seoDescription.trim() === "") {
          ctx.addIssue({ code: "custom", path: ["seoDescription"], message: "Seo description required when published" });
        }
      }
    })
});

type SaveContentInput = z.infer<typeof saveContentSchema>;
type CreateTranslatedPostInput = z.infer<typeof translatedPostSchema>;
type TagInput = z.infer<typeof tagInputSchema>;

export {
  postSchema,
  saveContentSchema,
  translatedPostSchema,
  type CreateTranslatedPostInput,
  type PostFormValues,
  type SaveContentInput,
  type TagInput
};
