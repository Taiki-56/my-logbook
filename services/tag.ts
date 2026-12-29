/**
 * Tag service.
 *
 * Tags are shared by the whole blog and hold one name per locale. Each language version of a post
 * chooses its own tags, so this service only finds or creates tags and never touches those links.
 */

import normalizeTagName from "@/helpers/normalizeTagName";
import slugify from "@/helpers/slugify";
import prisma from "@/libs/prisma";
import { TagInput } from "@/schemas/postSchema";
import { translateNewTags } from "@/services/translation";
import { Locale, routingLocales } from "@/types/config";
import { NewTagNames } from "@/types/translation";
import { TagOption } from "@/types/tag";

type Names = TagOption["names"];

const toTagOption = (tag: { id: string; contents: { locale: string; name: string }[] }): TagOption => ({
  id: tag.id,
  names: Object.fromEntries(tag.contents.map((content) => [content.locale, content.name]))
});

// * Lists every tag for the editor's suggestions.
const getTagOptions = async (): Promise<TagOption[]> => {
  const tags = await prisma.tag.findMany({ include: { contents: true }, orderBy: { createdAt: "asc" } });
  return tags.map(toTagOption);
};

// ! Compares names of the same language only: one spelling can mean different words across languages
const findByName = (tags: TagOption[], names: Names) =>
  tags.find((tag) =>
    routingLocales.some((locale) => {
      const existing = tag.names[locale];
      const candidate = names[locale];
      return !!existing && !!candidate && normalizeTagName(existing) === normalizeTagName(candidate);
    })
  );

const saveName = async (tag: TagOption, locale: Locale, name: string) => {
  if (tag.names[locale] === name) return;

  await prisma.tagContent.upsert({
    where: { tagId_locale: { tagId: tag.id, locale } },
    update: { name },
    create: { tagId: tag.id, locale, name }
  });
  tag.names[locale] = name;
};

const createTag = async (names: Names, fallbackName: string): Promise<TagOption> => {
  let slug = slugify(names.en ?? fallbackName) || "tag";

  if (slug === "tag" || (await prisma.tag.findUnique({ where: { slug } }))) {
    slug = `${slug}-${Math.random().toString(36).substring(2, 6)}`;
  }

  const tag = await prisma.tag.create({
    data: {
      slug,
      contents: { create: Object.entries(names).map(([locale, name]) => ({ locale, name })) }
    },
    include: { contents: true }
  });

  return toTagOption(tag);
};

// * Names new tags with AI. A failure must not block saving the post.
const nameInAllLocales = async (locale: Locale, names: string[]): Promise<NewTagNames[]> => {
  if (names.length === 0) return [];

  try {
    return await translateNewTags(locale, names);
  } catch (error) {
    console.warn("Tag name translation failed. Saving the typed names only:", error);
    return [];
  }
};

/**
 * Turns the editor's selected tags into tag IDs, saving renamed or missing names for the locale
 * and creating tags that do not exist yet.
 */
const resolveTagIds = async (inputs: TagInput[], locale: Locale) => {
  const tags = await getTagOptions();
  const ids: string[] = [];
  const unknownNames: string[] = [];

  for (const input of inputs) {
    const selected = tags.find((tag) => tag.id === input.id);

    if (selected) {
      if (!input.isFallback) await saveName(selected, locale, input.name);
      ids.push(selected.id);
      continue;
    }

    const sameName = findByName(tags, { [locale]: input.name });
    if (sameName) {
      ids.push(sameName.id);
    } else {
      unknownNames.push(input.name);
    }
  }

  const translations = await nameInAllLocales(locale, unknownNames);

  for (const name of unknownNames) {
    const translated = translations.find((item) => item.originalName === name);
    const names: Names = { [locale]: name };

    for (const other of routingLocales) {
      const value = translated?.[other]?.trim();
      if (other !== locale && value) names[other] = value;
    }

    let tag = findByName(tags, names);

    if (tag) {
      for (const other of routingLocales) {
        const value = names[other];
        if (value && !tag.names[other]) await saveName(tag, other, value);
      }
    } else {
      tag = await createTag(names, name);
      tags.push(tag);
    }

    ids.push(tag.id);
  }

  return [...new Set(ids)];
};

export { getTagOptions, resolveTagIds };
