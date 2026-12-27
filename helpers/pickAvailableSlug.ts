/**
 * Picks a free post slug. Slugs are unique across all locales, so a translation whose slug
 * matches the source post needs a suffix.
 */

/**
 * Returns the base slug if it is free, otherwise adds the locale and then a number.
 */
const pickAvailableSlug = (base: string, locale: string, taken: Set<string>) => {
  if (!taken.has(base)) return base;

  const localized = `${base}-${locale}`;
  let candidate = localized;

  for (let suffix = 2; taken.has(candidate); suffix++) {
    candidate = `${localized}-${suffix}`;
  }

  return candidate;
};

export default pickAvailableSlug;
