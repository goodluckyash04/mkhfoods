"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PwaInstallButton } from "@/components/PwaInstallPrompt";
import {
  ExternalLink,
  FolderTree,
  HardDrive,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Package,
  Percent,
  QrCode,
  Settings,
  Star,
  Store,
  Tag,
  X,
} from "lucide-react";

type NavIconKey =
  | "dashboard"
  | "products"
  | "featured"
  | "categories"
  | "tags"
  | "discounts"
  | "prices"
  | "storage"
  | "qr"
  | "settings"
  | "catalog";

type NavItem = {
  label: string;
  href: string;
  icon: NavIconKey;
  external?: boolean;
};

const DESKTOP_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "dashboard" },
  { label: "Products", href: "/admin/products", icon: "products" },
  { label: "Featured", href: "/admin/featured", icon: "featured" },
  { label: "Categories", href: "/admin/categories", icon: "categories" },
  { label: "Tags", href: "/admin/tags", icon: "tags" },
  { label: "Discounts", href: "/admin/discounts", icon: "discounts" },
  { label: "Prices", href: "/admin/products/prices", icon: "prices" },
  { label: "QR Code", href: "/admin/qr", icon: "qr" },
  { label: "Storage", href: "/admin/storage", icon: "storage" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
];

const MOBILE_PRIMARY_TABS: NavItem[] = [
  { label: "QR", href: "/admin/qr", icon: "qr" },
  { label: "Products", href: "/admin/products", icon: "products" },
  { label: "Dashboard", href: "/admin", icon: "dashboard" },
  { label: "Catalog", href: "/catalog", icon: "catalog" },
];

const MOBILE_MORE_ITEMS: NavItem[] = [
  { label: "Discounts", href: "/admin/discounts", icon: "discounts" },
  { label: "Categories", href: "/admin/categories", icon: "categories" },
  { label: "Tags", href: "/admin/tags", icon: "tags" },
  { label: "Featured", href: "/admin/featured", icon: "featured" },
  { label: "Prices", href: "/admin/products/prices", icon: "prices" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
  { label: "Storage", href: "/admin/storage", icon: "storage" },
];

function renderIcon(icon: NavIconKey, className: string) {
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className={className} />;
    case "products":
      return <Package className={className} />;
    case "featured":
      return <Star className={className} />;
    case "categories":
      return <FolderTree className={className} />;
    case "tags":
      return <Tag className={className} />;
    case "discounts":
      return <Percent className={className} />;
    case "prices":
      return <IndianRupee className={className} />;
    case "storage":
      return <HardDrive className={className} />;
    case "qr":
      return <QrCode className={className} />;
    case "settings":
      return <Settings className={className} />;
    case "catalog":
      return <Store className={className} />;
  }
}

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  if (href === "/admin/products") {
    return (
      pathname === "/admin/products" ||
      (pathname.startsWith("/admin/products/") &&
        !pathname.startsWith("/admin/products/prices"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminDesktopNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin navigation" className="space-y-1">
      {DESKTOP_NAV_ITEMS.map((item) => {
        const active = isRouteActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "brand-gradient-bg flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white shadow-sm"
                : "flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            }
          >
            {renderIcon(item.icon, "h-4 w-4 shrink-0")}
            <span>{item.label}</span>
          </Link>
        );
      })}

      <div className="mt-3 space-y-1 border-t border-border/70 pt-3">
        <Link
          href="/catalog"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[40px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>View catalog</span>
        </Link>
        <Suspense fallback={null}>
          <PwaInstallButton
            allowOnAdmin
            variant="menu-item"
            label="Install Admin App"
          />
        </Suspense>
      </div>
    </nav>
  );
}

type AdminMobileNavProps = {
  signOutAction: () => Promise<void>;
};

export function AdminMobileNav({ signOutAction }: AdminMobileNavProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const isMoreRouteActive = MOBILE_MORE_ITEMS.some(
    (item) => !item.external && isRouteActive(pathname, item.href),
  );

  // Close sheet when route changes & manage focus/Escape while open
  useEffect(() => {
    if (!moreOpen) return;

    const sheetEl = sheetRef.current;
    const focusables = sheetEl
      ? Array.from(
          sheetEl.querySelectorAll<HTMLElement>(
            'a, button, [tabindex]:not([tabindex="-1"])',
          ),
        )
      : [];
    focusables[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  return (
    <>
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-1.5 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] backdrop-blur-md md:hidden print:hidden"
      >
        <div className="grid grid-cols-5 items-stretch gap-0.5">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            const isCenterDashboard = item.href === "/admin";
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                  isCenterDashboard
                    ? active
                      ? "brand-gradient-bg font-semibold text-white shadow-xs"
                      : "bg-surface-muted/70 font-semibold text-foreground hover:bg-surface-muted"
                    : active
                      ? "bg-surface-muted font-semibold text-brand-to"
                      : "font-medium text-muted-foreground hover:text-foreground"
                }`}
              >
                {renderIcon(item.icon, "h-4 w-4 shrink-0")}
                <span className="max-w-full truncate leading-tight">
                  {item.label}
                </span>
              </Link>
            );
          })}

          <button
            ref={moreButtonRef}
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
              moreOpen || isMoreRouteActive
                ? "bg-surface-muted font-semibold text-brand-to"
                : "font-medium text-muted-foreground hover:text-foreground"
            }`}
          >
            <MoreHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="max-w-full truncate leading-tight">More</span>
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-foreground/45 backdrop-blur-xs md:hidden print:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => {
              setMoreOpen(false);
              moreButtonRef.current?.focus();
            }}
            className="absolute inset-0 cursor-default"
          />

          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="More admin sections"
            className="relative z-10 max-h-[82dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-surface px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                More Sections
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  moreButtonRef.current?.focus();
                }}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MOBILE_MORE_ITEMS.map((item, idx) => {
                const active =
                  !item.external && isRouteActive(pathname, item.href);
                const spanLastOdd =
                  MOBILE_MORE_ITEMS.length % 2 === 1 &&
                  idx === MOBILE_MORE_ITEMS.length - 1
                    ? "col-span-2"
                    : "";
                if (item.external) {
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setMoreOpen(false)}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted ${spanLastOdd}`.trim()}
                    >
                      {renderIcon(
                        item.icon,
                        "h-4 w-4 shrink-0 text-brand-to",
                      )}
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`${
                      active
                        ? "brand-gradient-bg flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-white shadow-xs"
                        : "flex min-h-[44px] items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
                    } ${spanLastOdd}`.trim()}
                  >
                    {renderIcon(
                      item.icon,
                      `h-4 w-4 shrink-0 ${active ? "text-white" : "text-brand-to"}`,
                    )}
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              <Suspense fallback={null}>
                <PwaInstallButton
                  allowOnAdmin
                  variant="sheet-item"
                  label="Install Admin App"
                  onTriggered={() => setMoreOpen(false)}
                />
              </Suspense>

              <form action={signOutAction} className="col-span-2 mt-1">
                <button
                  type="submit"
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700 transition-colors hover:bg-red-100"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
