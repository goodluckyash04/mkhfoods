import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRODUCT_SORT,
  getColumnAriaSort,
  nextColumnSort,
  parseProductSort,
} from "./admin-product-sort";

describe("parseProductSort", () => {
  it("defaults to manual order for empty or unknown values", () => {
    expect(parseProductSort(undefined)).toBe("order");
    expect(parseProductSort(null)).toBe("order");
    expect(parseProductSort("")).toBe("order");
    expect(parseProductSort("unknown_col")).toBe("order");
    expect(DEFAULT_PRODUCT_SORT).toBe("order");
  });

  it("maps legacy sort keys and accepts valid keys", () => {
    expect(parseProductSort("newest")).toBe("updated_desc");
    expect(parseProductSort("name")).toBe("name_asc");
    expect(parseProductSort("price_desc")).toBe("price_desc");
    expect(parseProductSort("category_asc")).toBe("category_asc");
    expect(parseProductSort("availability_desc")).toBe("availability_desc");
    expect(parseProductSort("status_asc")).toBe("status_asc");
  });
});

describe("nextColumnSort & getColumnAriaSort", () => {
  it("cycles none -> ascending -> descending -> default manual order", () => {
    const first = nextColumnSort("order", "name");
    expect(first).toBe("name_asc");
    expect(getColumnAriaSort(first, "name")).toBe("ascending");
    expect(getColumnAriaSort(first, "price")).toBe("none");

    const second = nextColumnSort(first, "name");
    expect(second).toBe("name_desc");
    expect(getColumnAriaSort(second, "name")).toBe("descending");

    const third = nextColumnSort(second, "name");
    expect(third).toBe("order");
    expect(getColumnAriaSort(third, "name")).toBe("none");
  });

  it("switches cleanly when clicking a different column", () => {
    const switched = nextColumnSort("name_desc", "updated");
    expect(switched).toBe("updated_asc");
    expect(getColumnAriaSort(switched, "updated")).toBe("ascending");
    expect(getColumnAriaSort(switched, "name")).toBe("none");
  });
});
