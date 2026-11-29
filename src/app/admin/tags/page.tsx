import { Suspense } from "react";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { productTags, tags } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/AdminShell";
import { TagsManager, type TagRow } from "@/components/TagsManager";

export const metadata = {
  title: "Tags",
};

async function TagsContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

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

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <TagsManager tags={rows} />
    </AdminShell>
  );
}

export default function AdminTagsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading tags...
        </div>
      }
    >
      <TagsContent />
    </Suspense>
  );
}
