"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { saveBusinessSettingsAction } from "@/app/admin/settings/actions";
import { AdminPageHeader } from "@/components/AdminPageHeader";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicNoticeBanner } from "@/components/PublicNoticeBanner";
import {
  type PublicBusinessSettings,
  WEEKDAYS,
} from "@/lib/business-hours";

type BusinessSettingsFormProps = {
  initialSettings: PublicBusinessSettings;
};

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function BusinessSettingsForm({
  initialSettings,
}: BusinessSettingsFormProps) {
  const router = useRouter();
  const [form, setForm] = useState<PublicBusinessSettings>(initialSettings);
  const [startsAtInput, setStartsAtInput] = useState(
    toDatetimeLocalValue(initialSettings.announcementStartsAt),
  );
  const [endsAtInput, setEndsAtInput] = useState(
    toDatetimeLocalValue(initialSettings.announcementEndsAt),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  function updateField<K extends keyof PublicBusinessSettings>(
    key: K,
    val: PublicBusinessSettings[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: "" }));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveBusinessSettingsAction({
        ...form,
        announcementStartsAt: startsAtInput
          ? new Date(startsAtInput).toISOString()
          : null,
        announcementEndsAt: endsAtInput
          ? new Date(endsAtInput).toISOString()
          : null,
      });

      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }

      setFieldErrors({});
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Business Settings"
        description="Configure public branding, contact details, opening hours, enquiry options, notice banner, and SEO."
        primaryAction={{
          label: "Export JSON",
          icon: <Download className="h-4 w-4" />,
          href: "/admin/settings/export",
          download: true,
          variant: "secondary",
        }}
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Business */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Business
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Business Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.name}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Short Name *
              </label>
              <input
                type="text"
                maxLength={12}
                value={form.nameShort}
                onChange={(e) => updateField("nameShort", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.nameShort && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.nameShort}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-foreground">
                Tagline *
              </label>
              <input
                type="text"
                maxLength={200}
                value={form.tagline}
                onChange={(e) => updateField("tagline", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.tagline && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.tagline}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 2. Contact */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Contact &amp; Social
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Primary Phone (10-digit Indian) *
              </label>
              <input
                type="tel"
                value={form.phonePrimary}
                onChange={(e) => updateField("phonePrimary", e.target.value)}
                placeholder="9876543210"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.phonePrimary && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.phonePrimary}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Secondary Phone
              </label>
              <input
                type="tel"
                value={form.phoneSecondary ?? ""}
                onChange={(e) =>
                  updateField("phoneSecondary", e.target.value || null)
                }
                placeholder="Optional"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.phoneSecondary && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.phoneSecondary}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                WhatsApp Number (10-digit or 91...) *
              </label>
              <input
                type="tel"
                value={form.whatsappNumber}
                onChange={(e) => updateField("whatsappNumber", e.target.value)}
                placeholder="919876543210"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.whatsappNumber && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.whatsappNumber}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Email
              </label>
              <input
                type="email"
                value={form.email ?? ""}
                onChange={(e) => updateField("email", e.target.value || null)}
                placeholder="Optional"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.email}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Google Maps URL (https://)
              </label>
              <input
                type="url"
                value={form.mapsUrl ?? ""}
                onChange={(e) => updateField("mapsUrl", e.target.value || null)}
                placeholder="https://maps.google.com/..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.mapsUrl && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.mapsUrl}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Instagram URL (https://)
              </label>
              <input
                type="url"
                value={form.instagramUrl ?? ""}
                onChange={(e) =>
                  updateField("instagramUrl", e.target.value || null)
                }
                placeholder="https://instagram.com/..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.instagramUrl && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.instagramUrl}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Facebook URL (https://)
              </label>
              <input
                type="url"
                value={form.facebookUrl ?? ""}
                onChange={(e) =>
                  updateField("facebookUrl", e.target.value || null)
                }
                placeholder="https://facebook.com/..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.facebookUrl && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.facebookUrl}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Address */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Address &amp; Delivery
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Address Line 1
              </label>
              <input
                type="text"
                value={form.addressLine1}
                onChange={(e) => updateField("addressLine1", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Address Line 2
              </label>
              <input
                type="text"
                value={form.addressLine2}
                onChange={(e) => updateField("addressLine2", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Area / Locality
              </label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => updateField("area", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                City *
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                State *
              </label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => updateField("state", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Pincode
              </label>
              <input
                type="text"
                value={form.pincode}
                onChange={(e) => updateField("pincode", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-foreground">
                Delivery Areas
              </label>
              <input
                type="text"
                value={form.deliveryAreas ?? ""}
                onChange={(e) =>
                  updateField("deliveryAreas", e.target.value || null)
                }
                placeholder="e.g. Adajan, Pal, Vesu, Citylight"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
          </div>
        </section>

        {/* 4. Opening Hours */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground sm:text-lg">
              Opening Hours
            </h2>
            <span className="text-xs text-muted-foreground">
              Timezone: {form.timezone}
            </span>
          </div>
          <div className="space-y-2.5">
            {WEEKDAYS.map((day) => {
              const slot = form.openingHours[day.key];
              const dayErr = fieldErrors[`openingHours.${day.key}`];
              return (
                <div
                  key={day.key}
                  className="flex flex-col gap-2 rounded-xl border border-border/70 bg-surface-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center justify-between gap-4 sm:w-44">
                    <span className="text-sm font-medium text-foreground">
                      {day.label}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={slot.closed}
                        onChange={(e) =>
                          updateField("openingHours", {
                            ...form.openingHours,
                            [day.key]: { ...slot, closed: e.target.checked },
                          })
                        }
                        className="accent-brand-to"
                      />
                      Closed
                    </label>
                  </div>

                  {!slot.closed && (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={slot.open}
                        onChange={(e) =>
                          updateField("openingHours", {
                            ...form.openingHours,
                            [day.key]: { ...slot, open: e.target.value },
                          })
                        }
                        aria-label={`${day.label} opening time`}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-foreground"
                      />
                      <span className="text-xs text-muted-foreground">to</span>
                      <input
                        type="time"
                        value={slot.close}
                        onChange={(e) =>
                          updateField("openingHours", {
                            ...form.openingHours,
                            [day.key]: { ...slot, close: e.target.value },
                          })
                        }
                        aria-label={`${day.label} closing time`}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-foreground"
                      />
                    </div>
                  )}
                  {dayErr && (
                    <p className="text-xs font-medium text-red-600">{dayErr}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Enquiry Settings */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Enquiry Settings
          </h2>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={form.acceptingEnquiries}
              onChange={(e) =>
                updateField("acceptingEnquiries", e.target.checked)
              }
              className="h-4 w-4 accent-brand-to"
            />
            Accepting WhatsApp enquiries
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Minimum Order Amount (₹, informational)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={form.minOrderAmount ?? ""}
                onChange={(e) =>
                  updateField("minOrderAmount", e.target.value || null)
                }
                placeholder="Optional"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
              {fieldErrors.minOrderAmount && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.minOrderAmount}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                WhatsApp Greeting *
              </label>
              <input
                type="text"
                maxLength={300}
                value={form.whatsappGreeting}
                onChange={(e) =>
                  updateField("whatsappGreeting", e.target.value)
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
          </div>
        </section>

        {/* 6. Notice Banner */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Notice Banner
          </h2>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) =>
                updateField("announcementEnabled", e.target.checked)
              }
              className="h-4 w-4 accent-brand-to"
            />
            Enable notice banner on public pages
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium text-foreground">
                  Banner Text
                </label>
                <span className="text-xs text-muted-foreground">
                  {form.announcementText.length}/200
                </span>
              </div>
              <input
                type="text"
                maxLength={200}
                value={form.announcementText}
                onChange={(e) =>
                  updateField("announcementText", e.target.value)
                }
                placeholder="e.g. Diwali pre-orders open until 15th Nov!"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground">
                Tone
              </label>
              <select
                value={form.announcementTone}
                onChange={(e) =>
                  updateField(
                    "announcementTone",
                    e.target.value as "info" | "warning",
                  )
                }
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground"
              >
                <option value="info">Info (Brand)</option>
                <option value="warning">Warning (Amber)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-muted-foreground">
                  Starts At (optional)
                </label>
                <input
                  type="datetime-local"
                  value={startsAtInput}
                  onChange={(e) => setStartsAtInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs text-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground">
                  Ends At (optional)
                </label>
                <input
                  type="datetime-local"
                  value={endsAtInput}
                  onChange={(e) => setEndsAtInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-2.5 py-2 text-xs text-foreground"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 7. SEO */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            SEO
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Catalog Title *
              </label>
              <input
                type="text"
                maxLength={80}
                value={form.catalogTitle}
                onChange={(e) => updateField("catalogTitle", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Meta Description
              </label>
              <input
                type="text"
                maxLength={300}
                value={form.metaDescription}
                onChange={(e) => updateField("metaDescription", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="brand-gradient-bg cursor-pointer rounded-xl px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {isPending ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>

      {/* Live Preview */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-foreground">
          Live Public Preview (Banner &amp; Footer)
        </h2>
        <div className="overflow-hidden rounded-xl border border-border">
          <PublicNoticeBanner
            enabled={form.announcementEnabled}
            text={form.announcementText || "Notice banner preview text"}
            tone={form.announcementTone}
            startsAt={startsAtInput || null}
            endsAt={endsAtInput || null}
            forcePreview
          />
          <PublicFooter settings={form} />
        </div>
      </section>
    </div>
  );
}
