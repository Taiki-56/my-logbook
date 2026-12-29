/**
 * Maps a language version's tags to the values of the editor's tag input.
 */

import getTagName from "@/helpers/getTagName";
import { TagInput } from "@/schemas/postSchema";

type LinkedTag = { tag: { id: string; slug: string; contents: { locale: string; name: string }[] } };

/**
 * Returns each tag's ID and name, marking names borrowed from another language.
 */
const toTagInputs = (links: LinkedTag[], locale: string): TagInput[] =>
  links.map(({ tag }) => ({
    id: tag.id,
    name: getTagName(tag, locale),
    isFallback: !tag.contents.some((content) => content.locale === locale)
  }));

export default toTagInputs;
