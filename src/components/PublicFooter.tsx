import Image from "next/image";
import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { Container } from "@/components/Container";
import { FooterBottomBar } from "@/components/FooterBottomBar";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
import type { PublicBusinessSettings } from "@/lib/business-hours";

type PublicFooterProps = {
  settings: PublicBusinessSettings;
};

/**
 * Minimal premium footer: logo/name, contact icon-buttons,
 * compact open/closed chip (with weekly-hours popover), and copyright.
 */
export function PublicFooter({ settings }: PublicFooterProps) {
  return (
    <footer className="border-t border-border bg-surface pt-5 pb-16 text-sm text-muted-foreground md:py-5 print:hidden">
      <Container className="space-y-4">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          {/* Logo + small name */}
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          >
            <Image
              src="/brand/transperent_logo.png"
              alt={settings.name}
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span className="text-sm font-semibold text-foreground sm:text-base">
              {settings.name}
            </span>
          </Link>

          {/* Contact icon-buttons + compact open/closed chip */}
          <div className="flex flex-wrap items-center gap-2">
            {settings.whatsappNumber && (
              <a
                href={`https://wa.me/${settings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                title="WhatsApp"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <MessageCircle
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
                <span>WhatsApp</span>
              </a>
            )}

            {settings.phonePrimary && (
              <a
                href={`tel:+${settings.phonePrimary}`}
                aria-label="Call"
                title="Call"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <Phone className="h-4 w-4 text-brand-to" aria-hidden="true" />
                <span>Call</span>
              </a>
            )}

            {settings.mapsUrl && (
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Find us on Google Maps"
                title="Find us"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <MapPin className="h-4 w-4 text-brand-to" aria-hidden="true" />
                <span>Find us</span>
              </a>
            )}

            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                title="Instagram"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <svg
                  className="h-4 w-4 text-brand-to"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
            )}

            <OpenStatusBadge
              hours={settings.openingHours}
              timezone={settings.timezone}
              popoverPlacement="top"
              popoverAlign="responsive"
            />
          </div>
        </div>

        <FooterBottomBar businessName={settings.name} />
      </Container>
    </footer>
  );
}
