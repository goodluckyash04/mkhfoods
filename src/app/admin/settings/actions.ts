"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { businessSettings, type OpeningHoursMap } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import {
  DEFAULT_BUSINESS_SETTINGS,
  normalizeIndianPhone,
  parseTimeToMinutes,
  type PublicBusinessSettings,
  WEEKDAYS,
} from "@/lib/business-hours";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import { normalizeDecimalString } from "@/lib/variants";

export type SettingsActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const httpsUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => !val || /^https:\/\/.+/i.test(val),
    "URL must start with https://",
  );

const dayHoursSchema = z.object({
  closed: z.boolean(),
  open: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  close: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
});

const openingHoursSchema = z.object({
  mon: dayHoursSchema,
  tue: dayHoursSchema,
  wed: dayHoursSchema,
  thu: dayHoursSchema,
  fri: dayHoursSchema,
  sat: dayHoursSchema,
  sun: dayHoursSchema,
});

const settingsSchema = z.object({
  name: z.string().trim().min(1, "Business name is required.").max(100),
  nameShort: z.string().trim().min(1, "Short name is required.").max(12),
  tagline: z.string().trim().min(1, "Tagline is required.").max(200),
  addressLine1: z.string().trim().max(150).default(""),
  addressLine2: z.string().trim().max(150).default(""),
  area: z.string().trim().max(80).default(""),
  city: z.string().trim().min(1, "City is required.").max(60),
  state: z.string().trim().min(1, "State is required.").max(60),
  pincode: z.string().trim().max(12).default(""),
  phonePrimary: z.string().trim().min(1, "Primary phone is required."),
  phoneSecondary: z.string().trim().max(25).nullable().optional(),
  whatsappNumber: z.string().trim().min(1, "WhatsApp number is required."),
  email: z
    .string()
    .trim()
    .max(120)
    .refine(
      (val) => !val || z.string().email().safeParse(val).success,
      "Invalid email address.",
    )
    .nullable()
    .optional(),
  mapsUrl: httpsUrlSchema.nullable().optional(),
  instagramUrl: httpsUrlSchema.nullable().optional(),
  facebookUrl: httpsUrlSchema.nullable().optional(),
  openingHours: openingHoursSchema,
  timezone: z.string().trim().min(1).max(60).default("Asia/Kolkata"),
  deliveryAreas: z.string().trim().max(400).nullable().optional(),
  minOrderAmount: z.string().trim().max(20).nullable().optional(),
  acceptingEnquiries: z.boolean(),
  whatsappGreeting: z
    .string()
    .trim()
    .min(1, "WhatsApp greeting is required.")
    .max(300),
  catalogTitle: z
    .string()
    .trim()
    .min(1, "Catalog title is required.")
    .max(80),
  metaDescription: z.string().trim().max(300).default(""),
  announcementEnabled: z.boolean(),
  announcementText: z
    .string()
    .trim()
    .max(200, "Announcement text must be 200 characters or fewer.")
    .default(""),
  announcementTone: z.enum(["info", "warning"]),
  announcementStartsAt: z.string().trim().nullable().optional(),
  announcementEndsAt: z.string().trim().nullable().optional(),
});

export type SaveSettingsInput = z.input<typeof settingsSchema>;

export async function getOrCreateAdminSettings(): Promise<PublicBusinessSettings> {
  const [existing] = await db
    .select()
    .from(businessSettings)
    .where(eq(businessSettings.id, "default"))
    .limit(1);

  if (!existing) {
    const d = DEFAULT_BUSINESS_SETTINGS;
    await db
      .insert(businessSettings)
      .values({
        id: "default",
        name: d.name,
        nameShort: d.nameShort,
        tagline: d.tagline,
        addressLine1: d.addressLine1,
        addressLine2: d.addressLine2,
        area: d.area,
        city: d.city,
        state: d.state,
        pincode: d.pincode,
        phonePrimary: d.phonePrimary,
        phoneSecondary: d.phoneSecondary,
        whatsappNumber: d.whatsappNumber,
        email: d.email,
        mapsUrl: d.mapsUrl,
        instagramUrl: d.instagramUrl,
        facebookUrl: d.facebookUrl,
        openingHours: d.openingHours,
        timezone: d.timezone,
        deliveryAreas: d.deliveryAreas,
        minOrderAmount: d.minOrderAmount,
        acceptingEnquiries: d.acceptingEnquiries,
        whatsappGreeting: d.whatsappGreeting,
        catalogTitle: d.catalogTitle,
        metaDescription: d.metaDescription,
        announcementEnabled: d.announcementEnabled,
        announcementText: d.announcementText,
        announcementTone: d.announcementTone,
      })
      .onConflictDoNothing();
    return d;
  }

  return {
    name: existing.name,
    nameShort: existing.nameShort,
    tagline: existing.tagline,
    addressLine1: existing.addressLine1,
    addressLine2: existing.addressLine2,
    area: existing.area,
    city: existing.city,
    state: existing.state,
    pincode: existing.pincode,
    phonePrimary: existing.phonePrimary,
    phoneSecondary: existing.phoneSecondary,
    whatsappNumber: existing.whatsappNumber,
    email: existing.email,
    mapsUrl: existing.mapsUrl,
    instagramUrl: existing.instagramUrl,
    facebookUrl: existing.facebookUrl,
    openingHours: existing.openingHours,
    timezone: existing.timezone,
    deliveryAreas: existing.deliveryAreas,
    minOrderAmount: existing.minOrderAmount,
    acceptingEnquiries: existing.acceptingEnquiries,
    whatsappGreeting: existing.whatsappGreeting,
    catalogTitle: existing.catalogTitle,
    metaDescription: existing.metaDescription,
    announcementEnabled: existing.announcementEnabled,
    announcementText: existing.announcementText,
    announcementTone: existing.announcementTone,
    announcementStartsAt: existing.announcementStartsAt
      ? existing.announcementStartsAt.toISOString()
      : null,
    announcementEndsAt: existing.announcementEndsAt
      ? existing.announcementEndsAt.toISOString()
      : null,
  };
}

export async function saveBusinessSettingsAction(
  input: SaveSettingsInput,
): Promise<SettingsActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check the settings.",
      fieldErrors,
    };
  }

  const data = parsed.data;
  const fieldErrors: Record<string, string> = {};

  const primaryPhone = normalizeIndianPhone(data.phonePrimary);
  if (!primaryPhone) {
    fieldErrors.phonePrimary = "Enter a valid 10-digit Indian mobile number.";
  }

  let secondaryPhone: string | null = null;
  if (data.phoneSecondary && data.phoneSecondary.trim()) {
    secondaryPhone = normalizeIndianPhone(data.phoneSecondary);
    if (!secondaryPhone) {
      fieldErrors.phoneSecondary =
        "Enter a valid 10-digit Indian mobile number.";
    }
  }

  const whatsapp = normalizeIndianPhone(data.whatsappNumber);
  if (!whatsapp) {
    fieldErrors.whatsappNumber =
      "Enter a valid 10-digit Indian WhatsApp number.";
  }

  for (const day of WEEKDAYS) {
    const slot = data.openingHours[day.key];
    if (!slot.closed) {
      const o = parseTimeToMinutes(slot.open);
      const c = parseTimeToMinutes(slot.close);
      if (o === null || c === null || c <= o) {
        fieldErrors[`openingHours.${day.key}`] =
          `${day.label}: closing time must be after opening time.`;
      }
    }
  }

  let minOrder: string | null = null;
  if (data.minOrderAmount && data.minOrderAmount.trim()) {
    const normalized = normalizeDecimalString(data.minOrderAmount);
    if (!normalized) {
      fieldErrors.minOrderAmount = "Enter a valid amount (e.g. 200.00).";
    } else {
      minOrder = normalized;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: Object.values(fieldErrors)[0],
      fieldErrors,
    };
  }

  const startsAt =
    data.announcementStartsAt && data.announcementStartsAt.trim()
      ? new Date(data.announcementStartsAt)
      : null;
  const endsAt =
    data.announcementEndsAt && data.announcementEndsAt.trim()
      ? new Date(data.announcementEndsAt)
      : null;

  await db
    .insert(businessSettings)
    .values({
      id: "default",
      name: data.name,
      nameShort: data.nameShort,
      tagline: data.tagline,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      area: data.area,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      phonePrimary: primaryPhone!,
      phoneSecondary: secondaryPhone,
      whatsappNumber: whatsapp!,
      email: data.email || null,
      mapsUrl: data.mapsUrl || null,
      instagramUrl: data.instagramUrl || null,
      facebookUrl: data.facebookUrl || null,
      openingHours: data.openingHours as OpeningHoursMap,
      timezone: data.timezone,
      deliveryAreas: data.deliveryAreas || null,
      minOrderAmount: minOrder,
      acceptingEnquiries: data.acceptingEnquiries,
      whatsappGreeting: data.whatsappGreeting,
      catalogTitle: data.catalogTitle,
      metaDescription: data.metaDescription,
      announcementEnabled: data.announcementEnabled,
      announcementText: data.announcementText,
      announcementTone: data.announcementTone,
      announcementStartsAt: startsAt,
      announcementEndsAt: endsAt,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: businessSettings.id,
      set: {
        name: data.name,
        nameShort: data.nameShort,
        tagline: data.tagline,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2,
        area: data.area,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        phonePrimary: primaryPhone!,
        phoneSecondary: secondaryPhone,
        whatsappNumber: whatsapp!,
        email: data.email || null,
        mapsUrl: data.mapsUrl || null,
        instagramUrl: data.instagramUrl || null,
        facebookUrl: data.facebookUrl || null,
        openingHours: data.openingHours as OpeningHoursMap,
        timezone: data.timezone,
        deliveryAreas: data.deliveryAreas || null,
        minOrderAmount: minOrder,
        acceptingEnquiries: data.acceptingEnquiries,
        whatsappGreeting: data.whatsappGreeting,
        catalogTitle: data.catalogTitle,
        metaDescription: data.metaDescription,
        announcementEnabled: data.announcementEnabled,
        announcementText: data.announcementText,
        announcementTone: data.announcementTone,
        announcementStartsAt: startsAt,
        announcementEndsAt: endsAt,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/admin/settings");
  revalidateCatalog();

  return { ok: true, message: "Business settings saved." };
}
