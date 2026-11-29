import { updateTag } from "next/cache";

export const CATALOG_CACHE_TAG = "catalog";

/**
 * Purges the cached public catalog immediately after an admin mutation.
 */
export function revalidateCatalog(): void {
  updateTag(CATALOG_CACHE_TAG);
}
