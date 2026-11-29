import { z } from "zod";

const emailSchema = z.string().trim().email();

/**
 * Parses a comma-separated list of admin emails into normalized,
 * deduplicated, lowercase valid email addresses.
 * An empty or invalid input returns [] (nobody allowed).
 */
export function parseAllowedEmails(
  raw: string | null | undefined,
): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(",")) {
    const parsed = emailSchema.safeParse(part);
    if (!parsed.success) continue;
    const normalized = parsed.data.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }

  return result;
}

/**
 * Checks whether a candidate email is in the pre-parsed allowed email list.
 * Empty allowed list = nobody allowed.
 */
export function isAllowed(
  email: string | null | undefined,
  allowedList: readonly string[],
): boolean {
  if (allowedList.length === 0) return false;
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return false;
  const normalized = parsed.data.toLowerCase();
  return allowedList.some((entry) => entry.trim().toLowerCase() === normalized);
}

/**
 * Reads ALLOWED_ADMIN_EMAILS (comma-separated), falling back to legacy ALLOWED_ADMIN_EMAIL,
 * and checks whether the candidate email is authorized.
 */
export function isAdminEmail(
  email: string | null | undefined,
  allowedRaw: string | null | undefined = process.env.ALLOWED_ADMIN_EMAILS ||
    process.env.ALLOWED_ADMIN_EMAIL,
): boolean {
  const allowedList = parseAllowedEmails(allowedRaw);
  return isAllowed(email, allowedList);
}
