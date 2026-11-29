/**
 * Converts a name into a URL-safe lowercase ASCII slug.
 * When input contains only non-ASCII scripts (e.g. Gujarati/Hindi) or symbols,
 * falls back to a transliteration-free id suffix.
 */
export function slugify(input: string, fallbackId?: string): string {
  const ascii = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (ascii.length > 0) {
    return ascii;
  }

  const rawSuffix = fallbackId
    ? fallbackId.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12)
    : crypto.randomUUID().replace(/-/g, "").slice(0, 8);

  return `item-${rawSuffix || "1"}`;
}

/**
 * Returns a unique slug given a base slug and a collection of existing slugs.
 */
export function uniqueSlug(base: string, existing: Iterable<string>): string {
  const normalizedBase = slugify(base);
  const used = new Set<string>();
  for (const item of existing) {
    used.add(item.trim().toLowerCase());
  }

  if (!used.has(normalizedBase)) {
    return normalizedBase;
  }

  let counter = 2;
  while (used.has(`${normalizedBase}-${counter}`)) {
    counter += 1;
  }

  return `${normalizedBase}-${counter}`;
}
