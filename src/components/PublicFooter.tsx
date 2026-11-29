import Link from "next/link";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Truck,
} from "lucide-react";
import { Container } from "@/components/Container";
import { FooterBottomBar } from "@/components/FooterBottomBar";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
import {
  type PublicBusinessSettings,
  WEEKDAYS,
} from "@/lib/business-hours";
import type { PublicCategorySection } from "@/lib/catalog/queries";

type PublicFooterProps = {
  settings: PublicBusinessSettings;
  categories?: PublicCategorySection[];
};

export function PublicFooter({
  settings,
  categories = [],
}: PublicFooterProps) {
  const addressParts = [
    settings.addressLine1,
    settings.addressLine2,
    settings.area,
    settings.city,
    settings.state,
    settings.pincode,
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <footer className="border-t border-border bg-surface py-10 text-sm text-muted-foreground print:hidden">
      <Container className="space-y-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Brand & Tagline */}
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/transperent_logo.png"
                alt={settings.name}
                className="h-9 w-9 rounded-lg object-contain"
              />
              <span className="text-base font-bold text-foreground">
                {settings.name}
              </span>
            </Link>
            {settings.tagline && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                {settings.tagline}
              </p>
            )}
          </div>

          {/* 2. Quick Links */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
              Quick Links
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <Link
                  href="/"
                  className="inline-block py-0.5 text-muted-foreground transition-colors hover:text-brand-to"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog"
                  className="inline-block py-0.5 text-muted-foreground transition-colors hover:text-brand-to"
                >
                  Catalog
                </Link>
              </li>
              <li>
                <Link
                  href="/catalog/price-list"
                  className="inline-block py-0.5 text-muted-foreground transition-colors hover:text-brand-to"
                >
                  Printable Price List
                </Link>
              </li>
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.slug}>
                  <Link
                    href={`/catalog#cat-${cat.slug}`}
                    className="inline-block py-0.5 text-muted-foreground transition-colors hover:text-brand-to"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Contact, Address & Delivery */}
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Contact
              </h3>
              <div className="flex flex-wrap gap-2">
                {settings.whatsappNumber && (
                  <a
                    href={`https://wa.me/${settings.whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <MessageCircle
                      className="h-3.5 w-3.5 text-emerald-600"
                      aria-hidden="true"
                    />
                    WhatsApp
                  </a>
                )}
                {settings.phonePrimary && (
                  <a
                    href={`tel:+${settings.phonePrimary}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <Phone
                      className="h-3.5 w-3.5 text-brand-to"
                      aria-hidden="true"
                    />
                    Call
                  </a>
                )}
                {settings.email && (
                  <a
                    href={`mailto:${settings.email}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <Mail
                      className="h-3.5 w-3.5 text-brand-to"
                      aria-hidden="true"
                    />
                    Email
                  </a>
                )}
                {settings.mapsUrl && (
                  <a
                    href={settings.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <MapPin
                      className="h-3.5 w-3.5 text-brand-to"
                      aria-hidden="true"
                    />
                    Maps
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <ExternalLink
                      className="h-3.5 w-3.5 text-brand-to"
                      aria-hidden="true"
                    />
                    Instagram
                  </a>
                )}
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <ExternalLink
                      className="h-3.5 w-3.5 text-brand-to"
                      aria-hidden="true"
                    />
                    Facebook
                  </a>
                )}
              </div>
            </div>

            {addressParts.length > 0 && (
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground">
                  <MapPin
                    className="h-3.5 w-3.5 text-brand-to"
                    aria-hidden="true"
                  />
                  Address
                </h4>
                <p className="mt-1 text-xs leading-relaxed">
                  {addressParts.join(", ")}
                </p>
              </div>
            )}

            {settings.deliveryAreas && (
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground">
                  <Truck
                    className="h-3.5 w-3.5 text-brand-to"
                    aria-hidden="true"
                  />
                  Delivery Areas
                </h4>
                <p className="mt-1 text-xs leading-relaxed">
                  {settings.deliveryAreas}
                </p>
              </div>
            )}
          </div>

          {/* 4. Opening Hours */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground">
                <Clock
                  className="h-3.5 w-3.5 text-brand-to"
                  aria-hidden="true"
                />
                Opening Hours
              </h3>
              <OpenStatusBadge
                hours={settings.openingHours}
                timezone={settings.timezone}
              />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-1">
              {WEEKDAYS.map((day) => {
                const slot = settings.openingHours[day.key];
                return (
                  <div
                    key={day.key}
                    className="flex items-center justify-between gap-2"
                  >
                    <dt className="font-medium text-foreground">{day.short}</dt>
                    <dd className="text-muted-foreground">
                      {slot?.closed ? "Closed" : `${slot.open}–${slot.close}`}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>

        <FooterBottomBar businessName={settings.name} />
      </Container>
    </footer>
  );
}
