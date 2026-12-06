import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { Container } from "@/components/Container";
import { FooterBottomBar } from "@/components/FooterBottomBar";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
import { PwaInstallButton } from "@/components/PwaInstallPrompt";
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
    <footer className="border-t border-border bg-surface py-3 text-sm text-muted-foreground sm:py-4 print:hidden">
      <Container className="space-y-2 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:flex-nowrap sm:gap-4">
          {/* Logo + small name */}
          <Link
            href="/"
            className="order-1 inline-flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:gap-2.5"
          >
            <Image
              src="/brand/transperent_logo.png"
              alt={settings.name}
              width={32}
              height={32}
              className="h-6 w-6 shrink-0 rounded-lg object-contain sm:h-8 sm:w-8"
            />
            <span className="truncate text-sm font-semibold text-foreground sm:text-base">
              {settings.name}
            </span>
          </Link>

          {/* Contact icon-buttons */}
          <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:ml-auto sm:w-auto">
            {settings.whatsappNumber && (
              <a
                href={`https://wa.me/${settings.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                title="WhatsApp"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-xs font-medium text-foreground transition-colors after:absolute after:-inset-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-auto sm:min-h-[38px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:after:hidden"
              >
                <MessageCircle
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}

            {settings.phonePrimary && (
              <a
                href={`tel:+${settings.phonePrimary}`}
                aria-label="Call"
                title="Call"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-xs font-medium text-foreground transition-colors after:absolute after:-inset-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-auto sm:min-h-[38px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:after:hidden"
              >
                <Phone className="h-4 w-4 text-brand-to" aria-hidden="true" />
                <span className="hidden sm:inline">Call</span>
              </a>
            )}

            {settings.mapsUrl && (
              <a
                href={settings.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Find us on Google Maps"
                title="Find us"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-xs font-medium text-foreground transition-colors after:absolute after:-inset-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-auto sm:min-h-[38px] sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 sm:after:hidden"
              >
                <MapPin className="h-4 w-4 text-brand-to" aria-hidden="true" />
                <span className="hidden sm:inline">Find us</span>
              </a>
            )}

            {settings.instagramUrl && (
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                title="Instagram"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors after:absolute after:-inset-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-[38px] sm:w-[38px] sm:after:hidden"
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

            <Suspense fallback={null}>
              <PwaInstallButton />
            </Suspense>
          </div>

          {/* Compact open/closed chip */}
          <div className="order-2 shrink-0 sm:order-3">
            <OpenStatusBadge
              hours={settings.openingHours}
              timezone={settings.timezone}
              compactOnMobile
              popoverPlacement="top"
              popoverAlign="right"
            />
          </div>
        </div>

        <FooterBottomBar businessName={settings.name} />
      </Container>
    </footer>
  );
}
