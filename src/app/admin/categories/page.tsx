import { Suspense } from "react";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/AdminShell";
import {
  CategoriesManager,
  type CategoryNode,
} from "@/components/CategoriesManager";

export const metadata = {
  title: "Categories",
};

async function CategoriesContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

  const [allCategories, productCounts] = await Promise.all([
    db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.createdAt)),
    db
      .select({
        categoryId: products.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(products)
      .groupBy(products.categoryId),
  ]);

  const countMap = new Map<string, number>();
  for (const row of productCounts) {
    countMap.set(row.categoryId, row.count);
  }

  const childrenMap = new Map<string, CategoryNode[]>();
  const topLevel: CategoryNode[] = [];

  for (const cat of allCategories) {
    const node: CategoryNode = {
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      parentId: cat.parentId,
      sortOrder: cat.sortOrder,
      isArchived: cat.isArchived,
      productCount: countMap.get(cat.id) ?? 0,
      children: [],
    };
    if (cat.parentId) {
      const list = childrenMap.get(cat.parentId) ?? [];
      list.push(node);
      childrenMap.set(cat.parentId, list);
    } else {
      topLevel.push(node);
    }
  }

  for (const cat of topLevel) {
    cat.children = childrenMap.get(cat.id) ?? [];
  }

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <CategoriesManager categories={topLevel} />
    </AdminShell>
  );
}

export default function AdminCategoriesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading categories...
        </div>
      }
    >
      <CategoriesContent />
    </Suspense>
  );
}
