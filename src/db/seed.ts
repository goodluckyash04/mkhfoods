import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { categories, tags } from "./schema";

config({ path: ".env.local" });
config({ path: ".env" });

const SEED_TAGS = [
  { name: "Ready to Cook", slug: "ready-to-cook", icon: "Flame", sortOrder: 0 },
  { name: "Ready to Eat", slug: "ready-to-eat", icon: "Utensils", sortOrder: 1 },
  { name: "Not Fried", slug: "not-fried", icon: "Sparkles", sortOrder: 2 },
] as const;

const SEED_CATEGORIES = [
  { name: "Snacks", slug: "snacks", parentId: null, sortOrder: 0 },
] as const;

export async function seedDatabase() {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DIRECT_URL or DATABASE_URL must be set to run seed.");
  }

  const sql = neon(url);
  const db = drizzle(sql);

  for (const tag of SEED_TAGS) {
    await db
      .insert(tags)
      .values({
        name: tag.name,
        slug: tag.slug,
        icon: tag.icon,
        sortOrder: tag.sortOrder,
        isArchived: false,
      })
      .onConflictDoNothing();
  }

  for (const category of SEED_CATEGORIES) {
    await db
      .insert(categories)
      .values({
        name: category.name,
        slug: category.slug,
        parentId: category.parentId,
        sortOrder: category.sortOrder,
        isArchived: false,
      })
      .onConflictDoNothing();
  }
}

seedDatabase()
  .then(() => {
    console.log("Seed completed successfully.");
  })
  .catch((err) => {
    console.error("Seed failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
