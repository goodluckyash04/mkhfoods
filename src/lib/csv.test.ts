import { describe, expect, it } from "vitest";
import { buildCsvRow, sanitizeCsvCell, UTF8_BOM } from "@/lib/csv";

describe("sanitizeCsvCell", () => {
  it("prefixes cells starting with =, +, -, @, tab, or CR with an apostrophe", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+123")).toBe("'+123");
    expect(sanitizeCsvCell("-45.00")).toBe("'-45.00");
    expect(sanitizeCsvCell("@cmd")).toBe("'@cmd");
    expect(sanitizeCsvCell("\thello")).toBe("'\thello");
    expect(sanitizeCsvCell("\rworld")).toBe('"\'\rworld"');
  });

  it("quotes cells containing commas, quotes, or newlines", () => {
    expect(sanitizeCsvCell('Samosa, "Hot"')).toBe('"Samosa, ""Hot"""');
    expect(sanitizeCsvCell("Line 1\nLine 2")).toBe('"Line 1\nLine 2"');
  });

  it("handles null, undefined, booleans, and Gujarati/Hindi text cleanly", () => {
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell(undefined)).toBe("");
    expect(sanitizeCsvCell(true)).toBe("true");
    expect(sanitizeCsvCell("પંજાબી સમોસા")).toBe("પંજાબી સમોસા");
  });
});

describe("buildCsvRow", () => {
  it("builds a full CSV row with BOM support", () => {
    const row = buildCsvRow(["punjabi-samosa", "Samosa", "=1+1", "120.00"]);
    expect(`${UTF8_BOM}${row}`).toBe("\uFEFFpunjabi-samosa,Samosa,'=1+1,120.00");
  });
});
