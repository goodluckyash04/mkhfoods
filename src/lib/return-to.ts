/**
 * Validates a `returnTo` URL so it can only point to a safe internal `/admin` path.
 * Rejects external URLs, protocol-relative URLs (`//evil.com`), backslashes, and control chars.
 */
export function sanitizeReturnTo(
  raw: string | null | undefined,
  fallback = "/admin/products",
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/admin")) return fallback;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;
  if (/[\r\n\t]/.test(trimmed)) return fallback;
  return trimmed;
}
