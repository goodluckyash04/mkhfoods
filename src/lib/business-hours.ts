import type { OpeningHoursMap, WeekdayKey } from "@/db/schema";
import { BRAND_NAME, BRAND_SHORT_NAME, BRAND_TAGLINE } from "@/lib/brand";

export const WEEKDAYS: Array<{ key: WeekdayKey; label: string; short: string }> = [
  { key: "mon", label: "Monday", short: "Mon" },
  { key: "tue", label: "Tuesday", short: "Tue" },
  { key: "wed", label: "Wednesday", short: "Wed" },
  { key: "thu", label: "Thursday", short: "Thu" },
  { key: "fri", label: "Friday", short: "Fri" },
  { key: "sat", label: "Saturday", short: "Sat" },
  { key: "sun", label: "Sunday", short: "Sun" },
];

export const DEFAULT_OPENING_HOURS: OpeningHoursMap = {
  mon: { closed: false, open: "09:00", close: "20:00" },
  tue: { closed: false, open: "09:00", close: "20:00" },
  wed: { closed: false, open: "09:00", close: "20:00" },
  thu: { closed: false, open: "09:00", close: "20:00" },
  fri: { closed: false, open: "09:00", close: "20:00" },
  sat: { closed: false, open: "09:00", close: "20:00" },
  sun: { closed: true, open: "09:00", close: "20:00" },
};

export type PublicBusinessSettings = {
  name: string;
  nameShort: string;
  tagline: string;
  addressLine1: string;
  addressLine2: string;
  area: string;
  city: string;
  state: string;
  pincode: string;
  phonePrimary: string;
  phoneSecondary: string | null;
  whatsappNumber: string;
  email: string | null;
  mapsUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  openingHours: OpeningHoursMap;
  timezone: string;
  deliveryAreas: string | null;
  minOrderAmount: string | null;
  acceptingEnquiries: boolean;
  whatsappGreeting: string;
  catalogTitle: string;
  metaDescription: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementTone: "info" | "warning";
  announcementStartsAt: string | null;
  announcementEndsAt: string | null;
};

export const DEFAULT_BUSINESS_SETTINGS: PublicBusinessSettings = {
  name: BRAND_NAME,
  nameShort: BRAND_SHORT_NAME,
  tagline: BRAND_TAGLINE,
  addressLine1: "",
  addressLine2: "",
  area: "Adajan",
  city: "Surat",
  state: "Gujarat",
  pincode: "",
  phonePrimary: "919876543210",
  phoneSecondary: null,
  whatsappNumber: "919876543210",
  email: null,
  mapsUrl: null,
  instagramUrl: null,
  facebookUrl: null,
  openingHours: DEFAULT_OPENING_HOURS,
  timezone: "Asia/Kolkata",
  deliveryAreas: null,
  minOrderAmount: null,
  acceptingEnquiries: true,
  whatsappGreeting: "Hello! I would like to enquire about:",
  catalogTitle: "Catalog",
  metaDescription: BRAND_TAGLINE,
  announcementEnabled: false,
  announcementText: "",
  announcementTone: "info",
  announcementStartsAt: null,
  announcementEndsAt: null,
};

/**
 * Normalizes an Indian phone number to 12 digits ("91XXXXXXXXXX").
 * Accepts 10-digit ("9876543210"), 0-prefixed ("09876543210"),
 * or +91/91-prefixed ("+91 98765 43210").
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

const SHORT_TO_KEY: Record<string, WeekdayKey> = {
  Mon: "mon",
  Tue: "tue",
  Wed: "wed",
  Thu: "thu",
  Fri: "fri",
  Sat: "sat",
  Sun: "sun",
};

const PREV_DAY: Record<WeekdayKey, WeekdayKey> = {
  mon: "sun",
  tue: "mon",
  wed: "tue",
  thu: "wed",
  fri: "thu",
  sat: "fri",
  sun: "sat",
};

const DAY_ORDER: WeekdayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

/**
 * Formats "HH:MM" (24h) into compact 12h text such as "9 AM" or "9:30 PM".
 */
export function formatShortTime(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function getLocalDayAndMinutes(
  now: Date,
  tz: string,
): { todayKey: WeekdayKey; curMin: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayPart = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number.parseInt(
    parts.find((p) => p.type === "hour")?.value ?? "0",
    10,
  );
  const minuteRaw = Number.parseInt(
    parts.find((p) => p.type === "minute")?.value ?? "0",
    10,
  );

  return {
    todayKey: SHORT_TO_KEY[weekdayPart] ?? "mon",
    curMin: (hourRaw === 24 ? 0 : hourRaw) * 60 + minuteRaw,
  };
}

export type OpenStatusSummary = {
  isOpen: boolean;
  label: string;
  shortLabel: string;
};

/**
 * Returns compact open/closed status text for headers & footers:
 * e.g. "Open · until 9 PM" or "Closed · opens 9 AM tomorrow".
 */
export function getOpenStatusSummary(
  hours: OpeningHoursMap,
  now: Date = new Date(),
  tz: string = "Asia/Kolkata",
): OpenStatusSummary {
  const { todayKey, curMin } = getLocalDayAndMinutes(now, tz);

  const today = hours[todayKey];
  if (today && !today.closed) {
    const openMin = parseTimeToMinutes(today.open);
    const closeMin = parseTimeToMinutes(today.close);
    if (openMin !== null && closeMin !== null) {
      if (
        (closeMin > openMin && curMin >= openMin && curMin < closeMin) ||
        (closeMin < openMin && curMin >= openMin)
      ) {
        return {
          isOpen: true,
          label: `Open · until ${formatShortTime(today.close)}`,
          shortLabel: "Open",
        };
      }
    }
  }

  // Overnight spill-over from yesterday
  const yesterday = hours[PREV_DAY[todayKey]];
  if (yesterday && !yesterday.closed) {
    const yOpen = parseTimeToMinutes(yesterday.open);
    const yClose = parseTimeToMinutes(yesterday.close);
    if (yOpen !== null && yClose !== null && yClose < yOpen && curMin < yClose) {
      return {
        isOpen: true,
        label: `Open · until ${formatShortTime(yesterday.close)}`,
        shortLabel: "Open",
      };
    }
  }

  // Closed right now: check if opening later today
  if (today && !today.closed) {
    const openMin = parseTimeToMinutes(today.open);
    if (openMin !== null && curMin < openMin) {
      return {
        isOpen: false,
        label: `Closed · opens ${formatShortTime(today.open)}`,
        shortLabel: "Closed",
      };
    }
  }

  // Look ahead up to 7 days for next opening
  const todayIdx = DAY_ORDER.indexOf(todayKey);
  for (let offset = 1; offset <= 7; offset++) {
    const nextKey = DAY_ORDER[(todayIdx + offset) % 7];
    const slot = hours[nextKey];
    if (slot && !slot.closed && parseTimeToMinutes(slot.open) !== null) {
      const timeStr = formatShortTime(slot.open);
      const dayLabel =
        offset === 1
          ? "tomorrow"
          : (WEEKDAYS.find((w) => w.key === nextKey)?.short ?? nextKey);
      return {
        isOpen: false,
        label: `Closed · opens ${timeStr} ${dayLabel}`,
        shortLabel: "Closed",
      };
    }
  }

  return {
    isOpen: false,
    label: "Closed",
    shortLabel: "Closed",
  };
}

export function isOpenNow(
  hours: OpeningHoursMap,
  now: Date = new Date(),
  tz: string = "Asia/Kolkata",
): boolean {
  return getOpenStatusSummary(hours, now, tz).isOpen;
}

export function isAnnouncementActive(
  settings: {
    announcementEnabled: boolean;
    announcementText: string;
    announcementStartsAt: Date | string | null;
    announcementEndsAt: Date | string | null;
  },
  now: Date = new Date(),
): boolean {
  if (!settings.announcementEnabled || !settings.announcementText.trim()) {
    return false;
  }

  if (settings.announcementStartsAt) {
    const start = new Date(settings.announcementStartsAt);
    if (!Number.isNaN(start.getTime()) && now < start) {
      return false;
    }
  }

  if (settings.announcementEndsAt) {
    const end = new Date(settings.announcementEndsAt);
    if (!Number.isNaN(end.getTime()) && now > end) {
      return false;
    }
  }

  return true;
}
