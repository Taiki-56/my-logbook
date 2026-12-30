/**
 * Accent removal for URL slugs.
 */

/**
 * Turns accented Latin letters into plain ones (é -> e). Japanese voiced marks are left as they are.
 */
const removeLatinAccents = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");

export default removeLatinAccents;
