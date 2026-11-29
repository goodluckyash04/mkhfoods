import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isAdminEmail } from "@/lib/auth-utils";

/**
 * Verifies an active authenticated session belonging to ALLOWED_ADMIN_EMAIL.
 * Redirects to /login if unauthenticated or unauthorized.
 */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user || !isAdminEmail(session.user.email)) {
    redirect("/login");
  }
  return session;
}

/**
 * Verifies an active admin session for Server Actions.
 * Returns null if unauthenticated or unauthorized (never redirects).
 */
export async function getAdminSession() {
  const session = await auth();
  if (!session?.user || !isAdminEmail(session.user.email)) {
    return null;
  }
  return session;
}
