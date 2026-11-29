import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { AdminShell } from "@/components/AdminShell";
import {
  FeaturedAdminClient,
  type FeaturedAdminItem,
} from "@/components/FeaturedAdminClient";
import { db } from "@/db";
import { getPrimaryImagesMetaForProducts } from "@/db/images";
import { categories, products } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Featured Products",
};

async function FeaturedContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

  const [rows, allCategories] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        categoryId: products.categoryId,
        badge: products.badge,
      })
      .from(products)
      .where(
        and(eq(products.isFeatured, true), eq(products.status, "published")),
      )
      .orderBy(asc(products.featuredOrder), asc(products.name)),
    db.select({ id: categories.id, name: categories.name }).from(categories),
  ]);

  const catMap = new Map(allCategories.map((c) => [c.id, c.name]));
  const imageMap = await getPrimaryImagesMetaForProducts(
    rows.map((r) => r.id),
  );

  const items: FeaturedAdminItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    categoryName: catMap.get(r.categoryId) ?? "Uncategorized",
    badge: r.badge,
    primaryImage: imageMap.get(r.id) ?? null,
  }));

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <FeaturedAdminClient initialItems={items} />
    </AdminShell>
  );
}

export default function AdminFeaturedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading featured products...
        </div>
      }
    >
      <FeaturedContent />
    </Suspense>
  );
}
