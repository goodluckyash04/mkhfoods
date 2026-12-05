import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { ProductForm } from "@/components/ProductForm";
import { getProductFormOptions } from "@/app/admin/products/queries";

export const metadata = {
  title: "New Product",
};

async function NewProductContent() {
  await requireAdmin();
  const options = await getProductFormOptions();

  return (
    <ProductForm
      key="new-product"
      categories={options.categories}
      tags={options.tags}
      existingProductNames={options.existingProductNames}
    />
  );
}

export default function NewProductPage() {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <NewProductContent />
    </Suspense>
  );
}
