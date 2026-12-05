import { describe, expect, it } from "vitest";
import {
  DEFAULT_OPENING_HOURS,
  formatShortTime,
  getOpenStatusSummary,
  isAnnouncementActive,
  isOpenNow,
  normalizeIndianPhone,
} from "@/lib/business-hours";

describe("normalizeIndianPhone", () => {
  it("normalizes 10-digit, 0-prefixed, and +91 Indian numbers", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("919876543210");
    expect(normalizeIndianPhone("098765 43210")).toBe("919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("919876543210");
  });

  it("rejects invalid numbers", () => {
    expect(normalizeIndianPhone("1234567890")).toBeNull();
    expect(normalizeIndianPhone("98765")).toBeNull();
    expect(normalizeIndianPhone("abc")).toBeNull();
  });
});

describe("isOpenNow", () => {
  it("checks open and closed hours in Asia/Kolkata", () => {
    // 2026-11-30 is Monday. 10:30 IST = 05:00 UTC
    const monMorning = new Date("2026-11-30T05:00:00Z");
    expect(isOpenNow(DEFAULT_OPENING_HOURS, monMorning, "Asia/Kolkata")).toBe(
      true,
    );

    // 21:00 IST = 15:30 UTC (after 20:00 close)
    const monNight = new Date("2026-11-30T15:30:00Z");
    expect(isOpenNow(DEFAULT_OPENING_HOURS, monNight, "Asia/Kolkata")).toBe(
      false,
    );
  });

  it("returns false on closed days (Sunday)", () => {
    // 2026-11-29 is Sunday. 12:00 IST = 06:30 UTC
    const sunNoon = new Date("2026-11-29T06:30:00Z");
    expect(isOpenNow(DEFAULT_OPENING_HOURS, sunNoon, "Asia/Kolkata")).toBe(
      false,
    );
  });

  it("handles overnight schedules across midnight", () => {
    const overnightHours = {
      ...DEFAULT_OPENING_HOURS,
      sat: { closed: false, open: "18:00", close: "02:00" },
      sun: { closed: true, open: "09:00", close: "20:00" },
    };

    // Sunday 01:00 IST = Saturday 19:30 UTC (still open from Saturday 18:00-02:00)
    const sun1amIst = new Date("2026-11-28T19:30:00Z");
    expect(isOpenNow(overnightHours, sun1amIst, "Asia/Kolkata")).toBe(true);

    // Sunday 02:30 IST = Saturday 21:00 UTC (closed)
    const sun230amIst = new Date("2026-11-28T21:00:00Z");
    expect(isOpenNow(overnightHours, sun230amIst, "Asia/Kolkata")).toBe(false);
  });
});

describe("formatShortTime & getOpenStatusSummary", () => {
  it("formats 24h times concisely", () => {
    expect(formatShortTime("09:00")).toBe("9 AM");
    expect(formatShortTime("21:00")).toBe("9 PM");
    expect(formatShortTime("13:30")).toBe("1:30 PM");
    expect(formatShortTime("00:00")).toBe("12 AM");
  });

  it("describes open until close, opens later today, opens tomorrow, and opens next open weekday", () => {
    // Mon 10:30 IST
    const monMorning = new Date("2026-11-30T05:00:00Z");
    expect(getOpenStatusSummary(DEFAULT_OPENING_HOURS, monMorning, "Asia/Kolkata")).toEqual({
      isOpen: true,
      label: "Open · until 8 PM",
      shortLabel: "Open",
    });

    // Mon 07:00 IST = 01:30 UTC
    const monEarly = new Date("2026-11-30T01:30:00Z");
    expect(getOpenStatusSummary(DEFAULT_OPENING_HOURS, monEarly, "Asia/Kolkata").label).toBe(
      "Closed · opens 9 AM",
    );

    // Mon 21:00 IST (Tue is open at 09:00)
    const monNight = new Date("2026-11-30T15:30:00Z");
    expect(getOpenStatusSummary(DEFAULT_OPENING_HOURS, monNight, "Asia/Kolkata").label).toBe(
      "Closed · opens 9 AM tomorrow",
    );

    // Sat 21:00 IST = 15:30 UTC (Sun is closed, Mon opens 09:00)
    const satNight = new Date("2026-11-28T15:30:00Z");
    expect(getOpenStatusSummary(DEFAULT_OPENING_HOURS, satNight, "Asia/Kolkata").label).toBe(
      "Closed · opens 9 AM Mon",
    );
  });
});

describe("isAnnouncementActive", () => {
  const base = {
    announcementEnabled: true,
    announcementText: "Festive orders open!",
    announcementStartsAt: null,
    announcementEndsAt: null,
  };

  it("checks enabled flag, text, and start/end window", () => {
    const now = new Date("2026-11-29T10:00:00Z");
    expect(isAnnouncementActive(base, now)).toBe(true);
    expect(
      isAnnouncementActive({ ...base, announcementEnabled: false }, now),
    ).toBe(false);
    expect(isAnnouncementActive({ ...base, announcementText: "  " }, now)).toBe(
      false,
    );
    expect(
      isAnnouncementActive(
        {
          ...base,
          announcementStartsAt: "2026-11-30T00:00:00Z",
        },
        now,
      ),
    ).toBe(false);
    expect(
      isAnnouncementActive(
        {
          ...base,
          announcementEndsAt: "2026-11-29T09:00:00Z",
        },
        now,
      ),
    ).toBe(false);
  });
});
