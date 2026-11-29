import { describe, expect, it } from "vitest";
import { isAdminEmail } from "@/lib/auth-utils";

describe("isAdminEmail", () => {
  const admin = "admin@matangikitchen.in";

  it("returns true for an exact match", () => {
    expect(isAdminEmail("admin@matangikitchen.in", admin)).toBe(true);
  });

  it("returns true for case-insensitive and trimmed matches", () => {
    expect(isAdminEmail("  ADMIN@MatangiKitchen.IN ", ` ${admin} `)).toBe(true);
  });

  it("returns false for a different email", () => {
    expect(isAdminEmail("customer@example.com", admin)).toBe(false);
  });

  it("returns false when candidate email is null, undefined, or empty", () => {
    expect(isAdminEmail(null, admin)).toBe(false);
    expect(isAdminEmail(undefined, admin)).toBe(false);
    expect(isAdminEmail("", admin)).toBe(false);
    expect(isAdminEmail("   ", admin)).toBe(false);
  });

  it("returns false when allowedEmail is missing, empty, or invalid", () => {
    expect(isAdminEmail(admin, undefined)).toBe(false);
    expect(isAdminEmail(admin, null)).toBe(false);
    expect(isAdminEmail(admin, "")).toBe(false);
    expect(isAdminEmail(admin, "not-an-email")).toBe(false);
  });

  it("returns false when candidate email is malformed", () => {
    expect(isAdminEmail("not-an-email", admin)).toBe(false);
  });
});
