"use client";

/**
 * Admin post editor form. Handles creating a new post, creating a post as an AI-translated
 * copy of a source post, and editing an existing post's content and metadata.
 */

import { uploadImageAction } from "@/actions/media";
import { createPostAction, createTranslatedPostAction, savePostAction } from "@/actions/post";
import { translatePostAction } from "@/actions/translation";
import slugify from "@/helpers/slugify";
import { useRouter } from "@/i18n/navigation";
import { Prisma } from "@/libs/generated/client";
import { Category, PostStatus } from "@/libs/generated/enums";
import { PostFormValues, postSchema, TagInput as TagInputValue } from "@/schemas/postSchema";
import { Locale } from "@/types/config";
import { zodResolver } from "@hookform/resolvers/zod";
import { JSONContent } from "@tiptap/react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import RichEditor from "./RichEditor";
import TagInput from "./TagInput";

type PostFormProps = {
  mode: "create" | "edit";
  sourceData?: { postId?: string; targetLang: Locale };
  initialData?: {
    postId: string;
    locale: Locale;
    title: string;
    slug: string;
    status: PostStatus;
    category?: Category;
    isFeatured?: boolean;
    seoTitle: string | null;
    seoDescription: string | null;
    projectData: Prisma.InputJsonValue | null;
    html: string | null;
    tags?: TagInputValue[];
    thumbnail?: string | null;
  };
};

// * Marks a field that must be filled in
const RequiredMark = () => (
  <span
    aria-hidden="true"
    className="text-red-500 ml-1">
    *
  </span>
);

// * Validation message shown under a field
const FieldError = ({ message }: { message?: string | false }) =>
  message ? (
    <p
      role="alert"
      className="text-red-500 text-[11px] mt-1">
      {message}
    </p>
  ) : null;

/** Post editor form for the create/translate/edit flows described above. */
const PostForm = ({ mode, sourceData, initialData }: PostFormProps) => {
  const t = useTranslations("Admin.editor");
  const router = useRouter();

  const [isTranslating, setIsTranslating] = useState(false);
  const [editorAST, setEditorAST] = useState<Prisma.InputJsonValue | null>(initialData?.projectData ?? null);
  const [editorHtml, setEditorHtml] = useState<string>(initialData?.html ?? "");
  const [isUploading, setIsUploading] = useState(false);
  // * Bumped after saving an edit so the tag input reloads its suggestions
  const [saveCount, setSaveCount] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<PostFormValues>({
    resolver: zodResolver(postSchema),
    defaultValues: {
      title: initialData?.title ?? "",
      status: initialData?.status ?? "DRAFT",
      category: initialData?.category,
      isFeatured: initialData?.isFeatured ?? false,
      slug: initialData?.slug ?? "",
      seoTitle: initialData?.seoTitle ?? "",
      seoDescription: initialData?.seoDescription ?? "",
      thumbnail: initialData?.thumbnail ?? "",
      tags: initialData?.tags ?? []
    }
  });

  useEffect(() => {
    register("tags");
  }, [register]);

  const hasTranslated = useRef(false);

  useEffect(() => {
    // * Auto-translates the source post into the target language when creating a translation
    const doTranslation = async () => {
      if (hasTranslated.current) return;

      if (mode === "create" && sourceData?.postId && sourceData?.targetLang) {
        hasTranslated.current = true;
        setIsTranslating(true);
        try {
          const translated = await translatePostAction(sourceData.targetLang, sourceData.postId);

          setValue("title", translated.title, { shouldDirty: true, shouldValidate: true });
          setValue("seoTitle", translated.seoTitle ?? "", { shouldDirty: true });
          setValue("seoDescription", translated.seoDescription ?? "", { shouldDirty: true });

          // * A translation starts with the same status as its source post
          if (translated.status) {
            setValue("status", translated.status, { shouldDirty: true });
          }

          if (translated.category) {
            setValue("category", translated.category, { shouldDirty: true });
          }

          if (translated.thumbnail) {
            setValue("thumbnail", translated.thumbnail, { shouldDirty: true, shouldValidate: true });
          }

          if (translated.slug) {
            setValue("slug", slugify(translated.slug), { shouldDirty: true, shouldValidate: true });
          }

          if (translated.tags && Array.isArray(translated.tags)) {
            setValue("tags", translated.tags, { shouldDirty: true, shouldValidate: true });
          }

          setEditorHtml(translated.html);
          setEditorAST(null);
        } catch (error) {
          console.error("Translation Error:", error);
          alert("Auto-translation failed. Please enter the content manually or reload the page.");
        } finally {
          setIsTranslating(false);
        }
      }
    };

    doTranslation();
  }, [mode, sourceData, setValue]);

  // ! Disabled React Compiler warning because `watch` is safe to use here without memoization.
  // eslint-disable-next-line react-hooks/incompatible-library
  const currentThumbnail = watch("thumbnail");
  const tags = watch("tags") || [];

  // * SEO fields are required only when the post is published
  const isPublished = watch("status") === "PUBLISHED";
  // * Schema "custom" issues are the publish-only checks; any other SEO error is the length limit
  const getSeoError = (error: typeof errors.seoTitle, max: number) => {
    if (!error) return false;
    if (error.type !== "custom") return t("errors.tooLong", { max });
    return isPublished && t("errors.requiredToPublish");
  };
  const seoTitleError = getSeoError(errors.seoTitle, 60);
  const seoDescError = getSeoError(errors.seoDescription, 160);

  const seoTitleLength = watch("seoTitle")?.length || 0;
  const seoDescLength = watch("seoDescription")?.length || 0;

  /** Syncs the editor's JSON AST and rendered HTML into local state whenever content changes. */
  const handleEditorChange = useCallback((json: JSONContent, html: string) => {
    setEditorAST(json as Prisma.InputJsonValue);
    setEditorHtml(html);
  }, []);

  /** Uploads the selected thumbnail image and stores its URL in form state. */
  const handleThumbnailUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("type", "thumbnails");

    try {
      const res = await uploadImageAction(formData);
      if (res.success && res.url) {
        setValue("thumbnail", res.url, { shouldValidate: true, shouldDirty: true });
      } else {
        alert(`Upload failed: ${res.error}`);
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred during upload.");
    } finally {
      setIsUploading(false);
    }
  };

  /** Submits the post: creates, creates-as-translation, or updates depending on `mode`/`sourceData`. */
  const onSubmit = async (data: PostFormValues) => {
    if (data.status === "PUBLISHED") {
      const isEmptyEditor = !editorHtml || editorHtml === "<p></p>" || editorHtml === "";
      if (isEmptyEditor) {
        alert(t("errors.contentRequired"));
        return;
      }
    }

    const safeSlug = slugify(data.slug);

    const payload = {
      ...data,
      slug: safeSlug,
      projectData: editorAST,
      html: editorHtml || undefined
    };

    if (mode === "create") {
      if (sourceData?.postId && sourceData?.targetLang) {
        try {
          const res = await createTranslatedPostAction({
            postId: sourceData.postId,
            targetLang: sourceData.targetLang,
            translatedData: {
              title: payload.title,
              status: payload.status,
              category: payload.category,
              slug: payload.slug,
              html: payload.html ?? "",
              seoTitle: payload.seoTitle ?? "",
              seoDescription: payload.seoDescription ?? "",
              tags: payload.tags,
              thumbnail: payload.thumbnail,
              isFeatured: payload.isFeatured
            }
          });
          if (!res.success) {
            alert(`${t("errors.serverError")}\n${res.error}`);
          } else {
            alert("Translation saved successfully!");
            router.push("/admin/posts");
          }
        } catch (error) {
          console.error("Network error:", error);
        }
      } else {
        try {
          const res = await createPostAction(payload);
          if (res?.error) {
            alert(`${t("errors.serverError")}\n${res.error}`);
          } else {
            router.push("/admin/posts");
          }
        } catch (error) {
          console.error("Network error:", error);
        }
      }
    } else {
      if (!initialData?.postId || !initialData?.locale) return;
      try {
        const res = await savePostAction({
          postId: initialData.postId,
          locale: initialData.locale,
          ...payload,
          seoTitle: payload.seoTitle ?? "",
          seoDescription: payload.seoDescription ?? "",
          thumbnail: payload.thumbnail ?? ""
        });

        if (!res.success) {
          alert(`${t("errors.serverError")}\n${res.error}`);
        } else {
          // * Newly created tags now have IDs, so renaming them will not create another tag
          if (res.data) setValue("tags", res.data);
          setSaveCount((count) => count + 1);
          alert("Changes saved successfully!");
        }
      } catch (error) {
        console.error("Network error:", error);
      }
    }
  };

  return (
    <div className="h-full bg-[#fbf9f8] relative overflow-hidden flex flex-col">
      {/* Loading overlay */}
      {isTranslating && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/70 backdrop-blur-sm">
          <div className="bg-white px-6 py-4 rounded-lg shadow-lg border border-gray-200 flex flex-col items-center">
            <Loader2 className="w-8 h-8 text-[#0058c3] animate-spin mb-3" />
            <p className="text-[#1b1c1c] font-bold">AI is translating the article...</p>
            <p className="text-sm text-gray-500 mt-1">This may take a few seconds.</p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col lg:flex-row gap-6 p-4 lg:p-6 flex-1 min-h-0 items-stretch overflow-y-auto lg:overflow-hidden custom-scrollbar">
        <div className="w-full lg:flex-1 min-w-0 lg:h-full lg:overflow-y-auto flex flex-col pb-2 lg:pb-0 custom-scrollbar space-y-6">
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-6 shadow-sm">
            <div className="flex items-start">
              <input
                {...register("title")}
                type="text"
                aria-required="true"
                aria-invalid={!!errors.title}
                placeholder={t("titlePlaceholder") || "Enter post title..."}
                className="flex-1 min-w-0 text-3xl lg:text-[36px] font-bold text-[#1b1c1c] outline-none font-['Liberation_Serif:Bold'] placeholder:text-gray-300 bg-transparent"
              />
              <RequiredMark />
            </div>
            <FieldError message={errors.title && t("errors.required")} />
          </div>

          <RichEditor
            key={isTranslating ? "translating" : "ready"}
            initialContent={editorHtml || (initialData?.projectData as JSONContent | undefined)}
            onChange={handleEditorChange}
          />
        </div>
        <div className="w-full lg:w-[320px] shrink-0 space-y-6 lg:h-full lg:overflow-y-auto lg:pr-2 custom-scrollbar">
          {" "}
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-4 shadow-sm">
            <h3 className="font-['Geist:Bold'] font-bold text-[11px] text-[#414754] tracking-[0.88px] mb-4 uppercase">
              {t("publishSettings")}
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-[#414754] tracking-[0.88px] mb-2">{t("status")}</label>
                <select
                  {...register("status")}
                  className="w-full px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded bg-white">
                  <option value="DRAFT">{t("draft")}</option>
                  <option value="PUBLISHED">{t("published")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#414754] tracking-[0.88px] mb-2">
                  Category
                </label>
                <select
                  {...register("category")}
                  aria-required="true"
                  aria-invalid={!!errors.category}
                  className="w-full px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded bg-white">
                  <option
                    value=""
                    disabled>
                    Select a category
                  </option>
                  <option value="TECH">Technology</option>
                  <option value="WORK">Work & Career</option>
                  <option value="FITNESS">Fitness</option>
                  <option value="FOOD">Food</option>
                  <option value="TRAVEL">Travel</option>
                  <option value="LIFE">Life & Others</option>
                </select>
                <FieldError message={errors.category && t("errors.required")} />
              </div>

              <div className="pt-2 border-t border-[#f0f0f0]">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input
                    type="checkbox"
                    {...register("isFeatured")}
                    className="w-4 h-4 text-[#0058c3] border-[#c1c6d7] rounded focus:ring-0 cursor-pointer"
                  />
                  <span className="text-[13px] text-[#414754] group-hover:text-[#1b1c1c] transition-colors">
                    Feature on homepage
                  </span>
                </label>
              </div>
            </div>
          </div>
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-4 shadow-sm">
            <h3 className="font-['Geist:Bold'] font-bold text-[11px] text-[#414754] tracking-[0.88px] mb-4">
              Thumbnail
            </h3>
            <div className="w-full h-40 bg-gray-100 rounded border-2 border-dashed border-gray-300 flex items-center justify-center mb-3 overflow-hidden relative group">
              {isUploading ? (
                <p className="text-sm text-gray-500">Uploading...</p>
              ) : currentThumbnail ? (
                <>
                  <Image
                    src={currentThumbnail}
                    alt="Thumbnail preview"
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  <button
                    type="button"
                    onClick={() => setValue("thumbnail", "", { shouldValidate: true })}
                    className="absolute top-2 right-2 bg-white/90 p-1.5 rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 hover:text-red-500"
                    title="Remove image">
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <p className="text-sm text-gray-400">Preview</p>
              )}
            </div>
            <label className="block w-full text-center px-4 py-2 text-[13px] text-white bg-[#414754] rounded hover:bg-[#1b1c1c] transition-colors cursor-pointer">
              {currentThumbnail ? "Change Image" : "Upload Image"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleThumbnailUpload}
              />
            </label>
            <FieldError message={errors.thumbnail && t("errors.invalidUrl")} />
          </div>
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-4 shadow-sm">
            <h3 className="font-['Geist:Bold'] font-bold text-[11px] text-[#414754] tracking-[0.88px] mb-4">
              Slug
              <RequiredMark />
            </h3>
            <div>
              <input
                {...register("slug")}
                type="text"
                aria-required="true"
                aria-invalid={!!errors.slug}
                placeholder="your-url-slug"
                className="block w-full px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded"
                onBlur={(e) => {
                  register("slug").onBlur(e);
                  setValue("slug", slugify(e.target.value), { shouldValidate: true, shouldDirty: true });
                }}
              />
              <FieldError message={errors.slug && t("errors.required")} />
            </div>
          </div>
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-4 shadow-sm">
            <h3 className="font-['Geist:Bold'] font-bold text-[11px] text-[#414754] tracking-[0.88px] mb-4">Tags</h3>
            <TagInput
              key={saveCount}
              value={tags}
              locale={initialData?.locale ?? sourceData?.targetLang ?? "ja"}
              onChange={(next) => setValue("tags", next, { shouldDirty: true })}
            />
          </div>
          <div className="bg-white border border-[#c1c6d7] rounded-lg p-4 shadow-sm">
            <h3 className="font-['Geist:Bold'] font-bold text-[11px] text-[#414754] tracking-[0.88px] mb-4">
              {t("seoMetadata")}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] text-[#414754] tracking-[0.88px] mb-2">
                  {t("metaTitle")}
                  {isPublished && <RequiredMark />}
                </label>
                <input
                  {...register("seoTitle")}
                  aria-required={isPublished}
                  aria-invalid={!!seoTitleError}
                  type="text"
                  maxLength={60}
                  className="block w-full px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded"
                />
                <div className="flex items-start gap-2">
                  <FieldError message={seoTitleError} />
                  <span className="ml-auto shrink-0 text-[11px] text-[#999] mt-1">{seoTitleLength}/60</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#414754] tracking-[0.88px] mb-2">
                  {t("metaDescription")}
                  {isPublished && <RequiredMark />}
                </label>
                <textarea
                  {...register("seoDescription")}
                  aria-required={isPublished}
                  aria-invalid={!!seoDescError}
                  maxLength={160}
                  rows={3}
                  className="block w-full px-3 py-2 text-[13px] text-[#1b1c1c] border border-[#c1c6d7] rounded resize-none"
                />
                <div className="flex items-start gap-2">
                  <FieldError message={seoDescError} />
                  <span className="ml-auto shrink-0 text-[11px] text-[#999] mt-1">{seoDescLength}/160</span>
                </div>
              </div>
            </div>
          </div>
          <div className="sticky bottom-0 bg-[#fbf9f8] pt-3 pb-6 lg:pb-7 z-10 w-full mt-2">
            <button
              type="submit"
              disabled={isSubmitting || isTranslating}
              className="w-full px-4 py-3 text-[14px] font-bold text-white bg-[#0058c3] rounded-lg hover:bg-[#0046a0] transition-colors disabled:opacity-50 cursor-pointer shadow-sm">
              {isSubmitting ? "Saving..." : "Save Post"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default PostForm;
