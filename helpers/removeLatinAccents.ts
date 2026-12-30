/**
 * Accent removal for URL slugs.
 */

/**
 * Turns accented Latin letters into plain ones (é -> e). Japanese voiced marks are left as they are.
 */
const removeLatinAccents = (text: string) =>
  text
    // * NFD splits an accented letter into the letter and its mark (é -> e + ´)
    .normalize("NFD")
    // * U+0300-U+036F is the block of combining accent marks (´ ` ^ ~ ¨ ...); "g" removes all of them
    .replace(/[\u0300-\u036f]/g, "")
    // * NFD also splits Japanese "が" into "か" + a voiced mark, which is outside the range above.
    // * NFC puts them back together.
    .normalize("NFC")
    // * "œ" and "æ" are single letters, not a letter plus a mark, so NFD does not split them
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");

export default removeLatinAccents;
