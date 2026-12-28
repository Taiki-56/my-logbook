"use server";

/**
 * Server actions for tags.
 */

import { auth } from "@/libs/auth";
import { getTagOptions } from "@/services/tag";

/**
 * Returns every tag with its names for the editor's suggestions. Returns nothing when signed out.
 */
const getTagOptionsAction = async () => {
  const session = await auth();
  if (!session?.user?.id) return [];

  return getTagOptions();
};

export { getTagOptionsAction };
