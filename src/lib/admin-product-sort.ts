export type SortColumn =
  | "name"
  | "category"
  | "price"
  | "status"
  | "availability"
  | "updated";

export type ProductSortKey =
  | "order"
  | "name_asc"
  | "name_desc"
  | "category_asc"
  | "category_desc"
  | "price_asc"
  | "price_desc"
  | "status_asc"
  | "status_desc"
  | "availability_asc"
  | "availability_desc"
  | "updated_asc"
  | "updated_desc";

export const DEFAULT_PRODUCT_SORT: ProductSortKey = "order";

const VALID_SORTS = new Set<ProductSortKey>([
  "order",
  "name_asc",
  "name_desc",
  "category_asc",
  "category_desc",
  "price_asc",
  "price_desc",
  "status_asc",
  "status_desc",
  "availability_asc",
  "availability_desc",
  "updated_asc",
  "updated_desc",
]);

/**
 * Parses URL sort query parameter into a normalized ProductSortKey.
 * Defaults to "order" (manual drag order). Maps legacy values cleanly.
 */
export function parseProductSort(val?: string | null): ProductSortKey {
  if (!val) return DEFAULT_PRODUCT_SORT;
  if (val === "newest") return "updated_desc";
  if (val === "name") return "name_asc";
  if (VALID_SORTS.has(val as ProductSortKey)) {
    return val as ProductSortKey;
  }
  return DEFAULT_PRODUCT_SORT;
}

/**
 * Cycles column header sort: none -> asc -> desc -> manual order (default).
 */
export function nextColumnSort(
  current: ProductSortKey,
  column: SortColumn,
): ProductSortKey {
  const ascKey = `${column}_asc` as ProductSortKey;
  const descKey = `${column}_desc` as ProductSortKey;

  if (current === ascKey) return descKey;
  if (current === descKey) return DEFAULT_PRODUCT_SORT;
  return ascKey;
}

/**
 * Returns the ARIA aria-sort value for a sortable table column header.
 */
export function getColumnAriaSort(
  current: ProductSortKey,
  column: SortColumn,
): "ascending" | "descending" | "none" {
  if (current === `${column}_asc`) return "ascending";
  if (current === `${column}_desc`) return "descending";
  return "none";
}

export const SORT_DROPDOWN_OPTIONS: Array<{
  value: ProductSortKey;
  label: string;
}> = [
  { value: "order", label: "Manual order (default)" },
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "category_asc", label: "Category (A–Z)" },
  { value: "category_desc", label: "Category (Z–A)" },
  { value: "price_asc", label: "Price (Low to High)" },
  { value: "price_desc", label: "Price (High to Low)" },
  { value: "status_asc", label: "Status (A–Z)" },
  { value: "status_desc", label: "Status (Z–A)" },
  { value: "availability_asc", label: "Availability (A–Z)" },
  { value: "availability_desc", label: "Availability (Z–A)" },
  { value: "updated_desc", label: "Updated (Newest first)" },
  { value: "updated_asc", label: "Updated (Oldest first)" },
];
