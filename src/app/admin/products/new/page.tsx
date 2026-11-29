import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/AdminShell";
import { ProductForm } from "@/components/ProductForm";
import { getProductFormOptions } from "@/app/admin/products/queries";

export const metadata = {
  title: "New Product",
};

async function NewProductContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const options = await getProductFormOptions();

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <ProductForm
        key="new-product"
        categories={options.categories}
        tags={options.tags}
        existingProductNames={options.existingProductNames}
      />
    </AdminShell>
  );
}

export default function NewProductPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading product form...
        </div>
      }
    >
      <NewProductContent />
    </Suspense>
  );
}
