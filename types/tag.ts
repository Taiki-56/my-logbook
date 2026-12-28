/**
 * Tag type definitions.
 */

import { Locale } from "./config";

// * An existing tag with its names, used for suggestions in the editor
type TagOption = {
  id: string;
  names: Partial<Record<Locale, string>>;
};

export type { TagOption };
