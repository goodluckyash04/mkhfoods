import { describe, expect, it } from "vitest";
import { sanitizeReturnTo } from "@/lib/return-to";

describe("sanitizeReturnTo", () => {
  it("allows internal /admin paths with query strings", () => {
    expect(sanitizeReturnTo("/admin/products?status=draft&q=samosa")).toBe(
      "/admin/products?status=draft&q=samosa",
    );
    expect(sanitizeReturnTo(" /admin/products ")).toBe("/admin/products");
  });

  it("rejects external, protocol-relative, non-admin, or malformed URLs", () => {
    expect(sanitizeReturnTo("https://evil.com")).toBe("/admin/products");
    expect(sanitizeReturnTo("//evil.com/admin")).toBe("/admin/products");
    expect(sanitizeReturnTo("/admin\\@evil.com")).toBe("/admin/products");
    expect(sanitizeReturnTo("/catalog")).toBe("/admin/products");
    expect(sanitizeReturnTo("javascript:alert(1)")).toBe("/admin/products");
    expect(sanitizeReturnTo(null)).toBe("/admin/products");
    expect(sanitizeReturnTo("")).toBe("/admin/products");
  });
});
