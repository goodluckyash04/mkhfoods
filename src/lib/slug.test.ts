import { describe, expect, it } from "vitest";
import { slugify, uniqueSlug } from "@/lib/slug";

describe("slugify", () => {
  it("converts spaces and symbols into lowercase hyphenated ASCII", () => {
    expect(slugify("  Punjabi Samosa & Chutney!  ")).toBe(
      "punjabi-samosa-chutney",
    );
  });

  it("handles accented Latin characters cleanly", () => {
    expect(slugify("Café Crème")).toBe("cafe-creme");
  });

  it("falls back to a transliteration-free id suffix for Gujarati/Hindi text", () => {
    expect(slugify("સમોસા", "abc123")).toBe("item-abc123");
    expect(slugify("समोसा", "xyz789")).toBe("item-xyz789");
    expect(slugify("સમોસા")).toMatch(/^item-[a-z0-9]+$/);
  });

  it("falls back cleanly when input has only symbols", () => {
    expect(slugify("!!! --- ???", "sym1")).toBe("item-sym1");
  });
});

describe("uniqueSlug", () => {
  it("returns the base slug when not taken", () => {
    expect(uniqueSlug("methi-khakhra", ["jeera-khakhra"])).toBe(
      "methi-khakhra",
    );
  });

  it("appends -2, -3, etc. when collisions exist (case-insensitive)", () => {
    expect(
      uniqueSlug("Punjabi Samosa", [
        "punjabi-samosa",
        "PUNJABI-SAMOSA-2",
        "punjabi-samosa-3",
      ]),
    ).toBe("punjabi-samosa-4");
  });
});
