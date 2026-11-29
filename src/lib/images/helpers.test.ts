import { describe, expect, it } from "vitest";
import {
  canAddImage,
  checkStorageBudget,
  computeTargetSize,
  nextPrimaryAfterDelete,
  reorder,
} from "@/lib/images/helpers";

describe("computeTargetSize", () => {
  it("never upscales images smaller than maxSide", () => {
    expect(computeTargetSize(800, 600, 1200)).toEqual({
      width: 800,
      height: 600,
    });
  });

  it("scales down landscape and portrait images preserving aspect ratio", () => {
    expect(computeTargetSize(2400, 1200, 1200)).toEqual({
      width: 1200,
      height: 600,
    });
    expect(computeTargetSize(1000, 2000, 400)).toEqual({
      width: 200,
      height: 400,
    });
  });
});

describe("canAddImage", () => {
  it("enforces maximum image count", () => {
    expect(canAddImage(0, 5)).toBe(true);
    expect(canAddImage(4, 5)).toBe(true);
    expect(canAddImage(5, 5)).toBe(false);
    expect(canAddImage(-1, 5)).toBe(false);
  });
});

describe("nextPrimaryAfterDelete", () => {
  const imgs = [
    { id: "a", isPrimary: true, sortOrder: 0 },
    { id: "b", isPrimary: false, sortOrder: 1 },
    { id: "c", isPrimary: false, sortOrder: 2 },
  ];

  it("promotes the next image by sortOrder when primary is deleted", () => {
    expect(nextPrimaryAfterDelete(imgs, "a")).toBe("b");
  });

  it("returns null when deleting a non-primary image or last image", () => {
    expect(nextPrimaryAfterDelete(imgs, "b")).toBeNull();
    expect(
      nextPrimaryAfterDelete([{ id: "a", isPrimary: true, sortOrder: 0 }], "a"),
    ).toBeNull();
  });
});

describe("reorder", () => {
  it("moves an item to the target index without mutating input", () => {
    const src = ["a", "b", "c", "d"];
    expect(reorder(src, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(reorder(src, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(src).toEqual(["a", "b", "c", "d"]);
  });

  it("returns a shallow copy when indices are out of bounds or equal", () => {
    expect(reorder(["a", "b"], 0, 5)).toEqual(["a", "b"]);
    expect(reorder(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("checkStorageBudget", () => {
  const limit = 1000;
  const reserve = 200; // usable = 800

  it("allows uploads within limit minus reserve", () => {
    expect(checkStorageBudget(500, 300, limit, reserve)).toEqual({
      allowed: true,
      availableBytes: 300,
      remainingAfterBytes: 0,
    });
  });

  it("rejects uploads that exceed limit minus reserve", () => {
    expect(checkStorageBudget(500, 301, limit, reserve)).toEqual({
      allowed: false,
      availableBytes: 300,
      remainingAfterBytes: 0,
    });
  });
});
