import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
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
    isFeatured: boolean("is_featured").notNull().default(false),
    featuredOrder: integer("featured_order"),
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
    index("products_availability_idx").on(table.availability),
    index("products_updated_at_idx").on(table.updatedAt),
    index("products_name_lower_idx").on(sql`lower(${table.name})`),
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

export const priceChangeBatches = pgTable("price_change_batches", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  description: text("description").notNull(),
  scopeSummary: text("scope_summary").notNull(),
  undoneAt: timestamp("undone_at", { withTimezone: true }),
});

export const priceHistory = pgTable(
  "price_history",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    variantId: text("variant_id")
      .notNull()
      .references(() => productVariants.id, { onDelete: "cascade" }),
    batchId: text("batch_id").references(() => priceChangeBatches.id, {
      onDelete: "set null",
    }),
    oldPrice: numeric("old_price", { precision: 10, scale: 2 }).notNull(),
    newPrice: numeric("new_price", { precision: 10, scale: 2 }).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("price_history_variant_idx").on(table.variantId),
    index("price_history_batch_idx").on(table.batchId),
  ],
);

const bytea = customType<{ data: Buffer; driverData: Buffer | string }>({
  dataType() {
    return "bytea";
  },
  toDriver(value: Buffer) {
    return value;
  },
  fromDriver(value: Buffer | string): Buffer {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    if (typeof value === "string") {
      if (value.startsWith("\\x") || value.startsWith("\\X")) {
        return Buffer.from(value.slice(2), "hex");
      }
      return Buffer.from(value, "base64");
    }
    return Buffer.from(value);
  },
});

export const productImages = pgTable(
  "product_images",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: boolean("is_primary").notNull().default(false),
    altText: text("alt_text"),
    fullData: bytea("full_data").notNull(),
    thumbData: bytea("thumb_data").notNull(),
    contentType: text("content_type").notNull().default("image/webp"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    fullBytes: integer("full_bytes").notNull(),
    thumbBytes: integer("thumb_bytes").notNull(),
    blurDataUrl: text("blur_data_url").notNull(),
    version: text("version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("product_images_product_idx").on(table.productId),
    uniqueIndex("product_images_one_primary_unique")
      .on(table.productId)
      .where(sql`${table.isPrimary} = true`),
  ],
);

export type DayHours = {
  closed: boolean;
  open: string;
  close: string;
};

export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type OpeningHoursMap = Record<WeekdayKey, DayHours>;

export const businessSettings = pgTable("business_settings", {
  id: text("id").primaryKey().default("default"),
  name: text("name").notNull(),
  nameShort: text("name_short").notNull(),
  tagline: text("tagline").notNull(),
  addressLine1: text("address_line_1").notNull().default(""),
  addressLine2: text("address_line_2").notNull().default(""),
  area: text("area").notNull().default(""),
  city: text("city").notNull().default("Surat"),
  state: text("state").notNull().default("Gujarat"),
  pincode: text("pincode").notNull().default(""),
  phonePrimary: text("phone_primary").notNull(),
  phoneSecondary: text("phone_secondary"),
  whatsappNumber: text("whatsapp_number").notNull(),
  email: text("email"),
  mapsUrl: text("maps_url"),
  instagramUrl: text("instagram_url"),
  facebookUrl: text("facebook_url"),
  openingHours: jsonb("opening_hours").$type<OpeningHoursMap>().notNull(),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  deliveryAreas: text("delivery_areas"),
  minOrderAmount: numeric("min_order_amount", { precision: 10, scale: 2 }),
  acceptingEnquiries: boolean("accepting_enquiries").notNull().default(true),
  whatsappGreeting: text("whatsapp_greeting")
    .notNull()
    .default("Hello! I would like to enquire about:"),
  catalogTitle: text("catalog_title").notNull().default("Catalog"),
  metaDescription: text("meta_description").notNull().default(""),
  announcementEnabled: boolean("announcement_enabled")
    .notNull()
    .default(false),
  announcementText: text("announcement_text").notNull().default(""),
  announcementTone: text("announcement_tone")
    .$type<"info" | "warning">()
    .notNull()
    .default("info"),
  announcementStartsAt: timestamp("announcement_starts_at", {
    withTimezone: true,
  }),
  announcementEndsAt: timestamp("announcement_ends_at", {
    withTimezone: true,
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const optionPricingModeEnum = pgEnum("option_pricing_mode", [
  "per_unit",
  "flat",
]);

export const productOptions = pgTable(
  "product_options",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    extraPrice: numeric("extra_price", { precision: 10, scale: 2 })
      .notNull()
      .default("0"),
    pricingMode: optionPricingModeEnum("pricing_mode")
      .notNull()
      .default("per_unit"),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("product_options_product_idx").on(table.productId),
    uniqueIndex("product_options_product_label_unique").on(
      table.productId,
      sql`lower(${table.label})`,
    ),
    check(
      "product_options_extra_price_check",
      sql`${table.extraPrice} >= 0 AND ${table.extraPrice} <= 99999.99`,
    ),
  ],
);

export const discountTypeEnum = pgEnum("discount_type", ["percent", "flat"]);

export const discountScopeTypeEnum = pgEnum("discount_scope_type", [
  "products",
  "category",
  "all",
]);

export const discountVariantScopeEnum = pgEnum("discount_variant_scope", [
  "all",
  "default",
  "label",
]);

export const discounts = pgTable(
  "discounts",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    name: text("name").notNull(),
    type: discountTypeEnum("type").notNull(),
    value: numeric("value", { precision: 10, scale: 2 }).notNull(),
    scopeType: discountScopeTypeEnum("scope_type").notNull(),
    categoryId: text("category_id").references(() => categories.id, {
      onDelete: "cascade",
    }),
    variantScope: discountVariantScopeEnum("variant_scope")
      .notNull()
      .default("all"),
    variantLabel: text("variant_label"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    isEnabled: boolean("is_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("discounts_enabled_window_idx").on(
      table.isEnabled,
      table.startsAt,
      table.endsAt,
    ),
    check("discounts_value_check", sql`${table.value} > 0`),
  ],
);

export const discountProducts = pgTable(
  "discount_products",
  {
    discountId: text("discount_id")
      .notNull()
      .references(() => discounts.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.discountId, table.productId] }),
    index("discount_products_product_idx").on(table.productId),
  ],
);
