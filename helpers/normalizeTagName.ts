/**
 * Tag name comparison. Ignores differences that should not create a second tag.
 */

/**
 * Ignores case, full/half width, spaces, dots and hyphens, so "Next.js" equals "nextjs".
 * Symbols such as "#" and "+" are kept, so "C", "C#" and "C++" stay distinct.
 */
const normalizeTagName = (name: string) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.\-]/g, "");

export default normalizeTagName;
