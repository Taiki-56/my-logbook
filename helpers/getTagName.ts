/**
 * Tag display name.
 */

/**
 * Returns the tag's name in the locale, falling back to Japanese and then to the slug.
 */
const getTagName = (tag: { slug: string; contents: { locale: string; name: string }[] }, locale: string) =>
  tag.contents.find((content) => content.locale === locale)?.name ??
  tag.contents.find((content) => content.locale === "ja")?.name ??
  decodeURIComponent(tag.slug);

export default getTagName;
