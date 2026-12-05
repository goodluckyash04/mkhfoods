import { Suspense } from "react";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { productTags, tags } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { TagsManager, type TagRow } from "@/components/TagsManager";

export const metadata = {
  title: "Tags",
};

async function TagsContent() {
  await requireAdmin();

  const [allTags, tagCounts] = await Promise.all([
    db.select().from(tags).orderBy(asc(tags.sortOrder), asc(tags.name)),
    db
      .select({
        tagId: productTags.tagId,
        count: sql<number>`count(*)::int`,
      })
      .from(productTags)
      .groupBy(productTags.tagId),
  ]);

  const countMap = new Map<string, number>();
  for (const row of tagCounts) {
    countMap.set(row.tagId, row.count);
  }

  const rows: TagRow[] = allTags.map((t) => ({
    id: t.id,
    name: t.name,
    slug: t.slug,
    icon: t.icon,
    sortOrder: t.sortOrder,
    isArchived: t.isArchived,
    productCount: countMap.get(t.id) ?? 0,
  }));

  return <TagsManager tags={rows} />;
}

export default function AdminTagsPage() {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <TagsContent />
    </Suspense>
  );
}
