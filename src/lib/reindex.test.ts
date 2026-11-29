import { describe, expect, it } from "vitest";
import { moveItemById, reindexOrder } from "@/lib/reindex";

describe("reindexOrder", () => {
  const canonical = [{ id: "a" }, { id: "b" }, { id: "c" }];

  it("assigns sequential sortOrder matching orderedIds", () => {
    expect(reindexOrder(canonical, ["c", "a", "b"])).toEqual([
      { id: "c", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
      { id: "b", sortOrder: 2 },
    ]);
  });

  it("appends concurrently added items and ignores stale/duplicate IDs", () => {
    const withConcurrent = [...canonical, { id: "d" }];
    expect(reindexOrder(withConcurrent, ["b", "stale", "b", "a"])).toEqual([
      { id: "b", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
      { id: "c", sortOrder: 2 },
      { id: "d", sortOrder: 3 },
    ]);
  });
});

describe("moveItemById", () => {
  it("reorders items by ID without mutating input", () => {
    const src = [{ id: "1" }, { id: "2" }, { id: "3" }];
    expect(moveItemById(src, "1", "3")).toEqual([
      { id: "2" },
      { id: "3" },
      { id: "1" },
    ]);
    expect(src.map((i) => i.id)).toEqual(["1", "2", "3"]);
  });
});
