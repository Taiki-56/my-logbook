/**
 * Tag display name.
 */

/**
 * Returns the tag's name in the locale, falling back to Japanese, English, any name and then the slug.
 */
const getTagName = (tag: { slug: string; contents: { locale: string; name: string }[] }, locale: string) =>
  tag.contents.find((content) => content.locale === locale)?.name ??
  tag.contents.find((content) => content.locale === "ja")?.name ??
  tag.contents.find((content) => content.locale === "en")?.name ??
  tag.contents[0]?.name ??
  decodeURIComponent(tag.slug);

export default getTagName;
