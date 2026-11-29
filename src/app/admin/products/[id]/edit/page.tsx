import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { sanitizeReturnTo } from "@/lib/return-to";
import { AdminShell } from "@/components/AdminShell";
import {
  ProductForm,
  type ProductFormInitialData,
} from "@/components/ProductForm";
import { getProductAffectingDiscounts } from "@/app/admin/discounts/queries";
import {
  getProductForEdit,
  getProductFormOptions,
} from "@/app/admin/products/queries";
import { getProductImagesMeta } from "@/db/images";

export const metadata = {
  title: "Edit Product",
};

type EditPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ failedPhotos?: string; returnTo?: string }>;
};

async function EditProductContent({ params, searchParams }: EditPageProps) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const { id } = await params;
  const { failedPhotos, returnTo } = await searchParams;
  const safeReturnTo = sanitizeReturnTo(returnTo);

  const [data, options, initialImages, affectingDiscounts] = await Promise.all([
    getProductForEdit(id),
    getProductFormOptions(),
    getProductImagesMeta(id),
    getProductAffectingDiscounts(id),
  ]);

  if (!data) {
    notFound();
  }

  const initialData: ProductFormInitialData = {
    id: data.product.id,
    name: data.product.name,
    slug: data.product.slug,
    description: data.product.description,
    categoryId: data.product.categoryId,
    badge: data.product.badge,
    status: data.product.status,
    availability: data.product.availability,
    ingredients: data.product.ingredients,
    allergens: data.product.allergens ?? "",
    nutritionalInfo: data.product.nutritionalInfo ?? "",
    isPerishable: data.product.isPerishable,
    shelfLifeDays:
      data.product.shelfLifeDays !== null
        ? String(data.product.shelfLifeDays)
        : "",
    nameGu: data.product.nameGu ?? "",
    nameHi: data.product.nameHi ?? "",
    isFeatured: data.product.isFeatured,
    tagIds: data.tagIds,
    variants:
      data.variants.length > 0
        ? data.variants.map((v) => ({
            id: v.id,
            label: v.label,
            price: v.price,
            unit: v.unit,
            packSize: v.packSize ?? "",
            minOrderQty: v.minOrderQty,
            isDefault: v.isDefault,
            isAvailable: v.isAvailable,
            priceHistory: v.priceHistory,
          }))
        : [
            {
              label: "Regular",
              price: "",
              unit: "kg",
              packSize: "",
              minOrderQty: "1",
              isDefault: true,
              isAvailable: true,
            },
          ],
    options: data.options.map((o) => ({
      id: o.id,
      label: o.label,
      extraPrice: o.extraPrice,
      pricingMode: o.pricingMode,
      isAvailable: o.isAvailable,
    })),
  };

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <ProductForm
        initialData={initialData}
        initialImages={initialImages}
        failedPhotoNames={failedPhotos ?? null}
        categories={options.categories}
        tags={options.tags}
        existingProductNames={options.existingProductNames}
        returnTo={safeReturnTo}
        affectingDiscounts={affectingDiscounts}
      />
    </AdminShell>
  );
}

export default function EditProductPage(props: EditPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading product...
        </div>
      }
    >
      <EditProductContent
        params={props.params}
        searchParams={props.searchParams}
      />
    </Suspense>
  );
}
