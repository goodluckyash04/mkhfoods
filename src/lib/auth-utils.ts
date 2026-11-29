import { z } from "zod";

const emailSchema = z.string().trim().email();

/**
 * Pure helper that checks whether a candidate email matches the configured
 * single allowed admin email (case-insensitive, trimmed).
 */
export function isAdminEmail(
  email: string | null | undefined,
  allowedEmail: string | null | undefined = process.env.ALLOWED_ADMIN_EMAIL,
): boolean {
  const parsedCandidate = emailSchema.safeParse(email);
  const parsedAllowed = emailSchema.safeParse(allowedEmail);

  if (!parsedCandidate.success || !parsedAllowed.success) {
    return false;
  }

  return (
    parsedCandidate.data.toLowerCase() === parsedAllowed.data.toLowerCase()
  );
}
