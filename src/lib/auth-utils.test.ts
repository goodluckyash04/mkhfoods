import { describe, expect, it } from "vitest";
import {
  isAdminEmail,
  isAllowed,
  parseAllowedEmails,
} from "@/lib/auth-utils";

describe("parseAllowedEmails", () => {
  it("parses comma-separated emails, trims spaces, lowercases, and deduplicates", () => {
    expect(
      parseAllowedEmails(
        "  ADMIN@MatangiKitchen.in , chef@example.com, , admin@matangikitchen.in , invalid-email ",
      ),
    ).toEqual(["admin@matangikitchen.in", "chef@example.com"]);
  });

  it("returns an empty list for null, undefined, or empty strings", () => {
    expect(parseAllowedEmails(null)).toEqual([]);
    expect(parseAllowedEmails(undefined)).toEqual([]);
    expect(parseAllowedEmails("")).toEqual([]);
    expect(parseAllowedEmails(" , , ")).toEqual([]);
  });
});

describe("isAllowed", () => {
  const allowed = ["admin@matangikitchen.in", "owner@matangikitchen.in"];

  it("matches case-insensitively and trims whitespace", () => {
    expect(isAllowed("  OWNER@MatangiKitchen.IN ", allowed)).toBe(true);
    expect(isAllowed("customer@example.com", allowed)).toBe(false);
  });

  it("denies everyone when the allowed list is empty", () => {
    expect(isAllowed("admin@matangikitchen.in", [])).toBe(false);
  });

  it("rejects null, undefined, or malformed candidate emails", () => {
    expect(isAllowed(null, allowed)).toBe(false);
    expect(isAllowed(undefined, allowed)).toBe(false);
    expect(isAllowed("not-an-email", allowed)).toBe(false);
  });
});

describe("isAdminEmail", () => {
  const adminList = "admin@matangikitchen.in, second@matangikitchen.in";

  it("returns true for any matching email in a comma-separated list", () => {
    expect(isAdminEmail("admin@matangikitchen.in", adminList)).toBe(true);
    expect(isAdminEmail(" SECOND@MatangiKitchen.IN ", adminList)).toBe(true);
  });

  it("returns false for unauthorized or invalid inputs", () => {
    expect(isAdminEmail("customer@example.com", adminList)).toBe(false);
    expect(isAdminEmail("admin@matangikitchen.in", "")).toBe(false);
    expect(isAdminEmail("admin@matangikitchen.in", null)).toBe(false);
  });
});
