import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  getAdminSession: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/auth", () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

import {
  createCategoryAction,
  moveCategoryAction,
  renameCategoryAction,
  reorderCategoriesAction,
  setCategoryArchivedAction,
} from "@/app/admin/categories/actions";
import {
  createTagAction,
  setTagArchivedAction,
  updateTagAction,
} from "@/app/admin/tags/actions";
import {
  duplicateProductAction,
  reorderProductsInCategoryAction,
  setProductArchivedAction,
  toggleProductAvailabilityAction,
  toggleProductPublishAction,
} from "@/app/admin/products/actions";
import { bulkProductAction } from "@/app/admin/products/bulk-actions";
import { GET as exportProductsGet } from "@/app/admin/products/export/route";
import { saveProductAction } from "@/app/admin/products/form-actions";
import {
  deleteProductImageAction,
  reorderProductImagesAction,
  setPrimaryProductImageAction,
  updateProductImageAltTextAction,
  uploadProductImage,
} from "@/app/admin/products/image-actions";
import {
  applyBulkPriceUpdateAction,
  previewBulkPriceUpdateAction,
  undoPriceBatchAction,
} from "@/app/admin/products/price-actions";
import { saveBusinessSettingsAction } from "@/app/admin/settings/actions";
import { GET as exportSettingsGet } from "@/app/admin/settings/export/route";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/business-hours";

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

  it("rejects product image actions when signed out", async () => {
    expect(await uploadProductImage("1", new FormData())).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await setPrimaryProductImageAction({ productId: "1", imageId: "2" }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await reorderProductImagesAction({ productId: "1", orderedIds: ["2"] }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await updateProductImageAltTextAction({
        productId: "1",
        imageId: "2",
        altText: "Alt",
      }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await deleteProductImageAction({ productId: "1", imageId: "2" }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
  });

  it("rejects Phase 4 bulk, price, reorder actions and CSV export when signed out", async () => {
    expect(
      await bulkProductAction({ type: "publish", ids: ["1"] }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });

    const priceInput = {
      scope: "all_published" as const,
      productIds: [],
      variantScope: "all" as const,
      mode: "percent" as const,
      value: "10",
      rounding: "none" as const,
    };
    expect(await previewBulkPriceUpdateAction(priceInput)).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await applyBulkPriceUpdateAction(priceInput)).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(await undoPriceBatchAction({ batchId: "b1" })).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });

    expect(
      await reorderCategoriesAction({ parentId: null, orderedIds: ["1"] }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
    expect(
      await reorderProductsInCategoryAction({
        categoryId: "1",
        orderedIds: ["1"],
      }),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });

    const exportRes = await exportProductsGet(
      new Request("http://localhost:3000/admin/products/export"),
    );
    expect(exportRes.status).toBe(401);

    const settingsExportRes = await exportSettingsGet();
    expect(settingsExportRes.status).toBe(401);

    expect(
      await saveBusinessSettingsAction(DEFAULT_BUSINESS_SETTINGS),
    ).toEqual({
      ok: false,
      error: "Unauthorized. Please sign in as admin.",
    });
  });
});
