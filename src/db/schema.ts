import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

export const users = pgTable("user", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => [
    primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  ],
);

export const productBadgeEnum = pgEnum("product_badge", [
  "none",
  "bestseller",
  "must_try",
  "new",
]);

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "published",
  "archived",
]);

export const productAvailabilityEnum = pgEnum("product_availability", [
  "available",
  "sold_out",
  "seasonal",
]);

export const variantUnitEnum = pgEnum("variant_unit", [
  "kg",
  "g",
  "l",
  "ml",
  "piece",
  "dozen",
  "packet",
  "box",
  "bundle",
]);

export const categories = pgTable(
  "categories",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    parentId: text("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "restrict",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("categories_parent_idx").on(table.parentId),
    index("categories_sort_order_idx").on(table.sortOrder),
    uniqueIndex("categories_top_name_lower_unique")
      .on(sql`lower(${table.name})`)
      .where(sql`${table.parentId} IS NULL`),
    uniqueIndex("categories_child_name_lower_unique")
      .on(table.parentId, sql`lower(${table.name})`)
      .where(sql`${table.parentId} IS NOT NULL`),
    check(
      "categories_no_self_parent",
      sql`${table.parentId} IS NULL OR ${table.parentId} <> ${table.id}`,
    ),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    icon: text("icon"),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: boolean("is_archived").notNull().default(false),
  },
  (table) => [
    uniqueIndex("tags_name_lower_unique").on(sql`lower(${table.name})`),
    index("tags_sort_order_idx").on(table.sortOrder),
  ],
);

export const products = pgTable(
  "products",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description").notNull().default(""),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    badge: productBadgeEnum("badge").notNull().default("none"),
    status: productStatusEnum("status").notNull().default("draft"),
    availability: productAvailabilityEnum("availability")
      .notNull()
      .default("available"),
    ingredients: text("ingredients").notNull().default(""),
    allergens: text("allergens"),
    nutritionalInfo: text("nutritional_info"),
    isPerishable: boolean("is_perishable").notNull().default(false),
    shelfLifeDays: integer("shelf_life_days"),
    nameGu: text("name_gu"),
    nameHi: text("name_hi"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("products_status_idx").on(table.status),
    index("products_category_idx").on(table.categoryId),
    index("products_sort_order_idx").on(table.sortOrder),
    check(
      "products_perishable_shelf_life_check",
      sql`NOT ${table.isPerishable} OR (${table.shelfLifeDays} IS NOT NULL AND ${table.shelfLifeDays} > 0)`,
    ),
  ],
);

export const productTags = pgTable(
  "product_tags",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.tagId] }),
    index("product_tags_tag_idx").on(table.tagId),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    unit: variantUnitEnum("unit").notNull().default("piece"),
    packSize: numeric("pack_size", { precision: 10, scale: 2 }),
    minOrderQty: numeric("min_order_qty", { precision: 10, scale: 2 })
      .notNull()
      .default("1"),
    isDefault: boolean("is_default").notNull().default(false),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("product_variants_product_idx").on(table.productId),
    uniqueIndex("product_variants_product_label_unique").on(
      table.productId,
      sql`lower(${table.label})`,
    ),
    uniqueIndex("product_variants_one_default_unique")
      .on(table.productId)
      .where(sql`${table.isDefault} = true`),
    check(
      "product_variants_price_check",
      sql`${table.price} > 0 AND ${table.price} <= 99999.99`,
    ),
    check("product_variants_min_order_check", sql`${table.minOrderQty} > 0`),
  ],
);

export const priceHistory = pgTable(
  "price_history",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    oldPrice: numeric("old_price", { precision: 10, scale: 2 }).notNull(),
    newPrice: numeric("new_price", { precision: 10, scale: 2 }).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("price_history_variant_idx").on(table.variantId)],
);
