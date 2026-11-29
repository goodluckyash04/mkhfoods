import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  getAdminSession: vi.fn().mockResolvedValue(null),
}));

import {
  createCategoryAction,
  moveCategoryAction,
  renameCategoryAction,
  setCategoryArchivedAction,
} from "@/app/admin/categories/actions";
import {
  createTagAction,
  setTagArchivedAction,
  updateTagAction,
} from "@/app/admin/tags/actions";
import {
  duplicateProductAction,
  setProductArchivedAction,
  toggleProductAvailabilityAction,
  toggleProductPublishAction,
} from "@/app/admin/products/actions";
import { saveProductAction } from "@/app/admin/products/form-actions";

describe("admin Server Actions reject unauthenticated/non-admin callers", () => {
  it("rejects category actions when signed out", async () => {
    expect(await createCategoryAction({ name: "Test" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await renameCategoryAction({ id: "1", name: "Test" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await moveCategoryAction({ id: "1", direction: "up" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await setCategoryArchivedAction({ id: "1" }, true)).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
  });

  it("rejects tag actions when signed out", async () => {
    expect(await createTagAction({ name: "Test" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await updateTagAction({ id: "1", name: "Test" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await setTagArchivedAction({ id: "1" }, true)).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
  });

  it("rejects product actions when signed out", async () => {
    expect(await toggleProductPublishAction({ id: "1" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await toggleProductAvailabilityAction({ id: "1" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await setProductArchivedAction({ id: "1" }, true)).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await duplicateProductAction({ id: "1" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await saveProductAction({
        name: "Test",
        categoryId: "1",
        variants: [
          {
            label: "Regular",
            price: "100.00",
            unit: "piece",
            isDefault: true,
            isAvailable: true,
          },
        ],
      }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
  });
});
