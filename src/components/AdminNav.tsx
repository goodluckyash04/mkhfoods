"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FolderTree,
  HardDrive,
  LayoutDashboard,
  Package,
  Percent,
  QrCode,
  Settings,
  Star,
  Tag,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string | null;
  icon:
    | "dashboard"
    | "products"
    | "featured"
    | "categories"
    | "tags"
    | "discounts"
    | "storage"
    | "qr"
    | "settings";
};

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "dashboard" },
  { label: "Products", href: "/admin/products", icon: "products" },
  { label: "Featured", href: "/admin/featured", icon: "featured" },
  { label: "Categories", href: "/admin/categories", icon: "categories" },
  { label: "Tags", href: "/admin/tags", icon: "tags" },
  { label: "Discounts", href: "/admin/discounts", icon: "discounts" },
  { label: "Storage", href: "/admin/storage", icon: "storage" },
  { label: "QR Code", href: "/admin/qr", icon: "qr" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
];

function renderIcon(icon: NavItem["icon"], className: string) {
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
    case "storage":
      return <HardDrive className={className} />;
    case "qr":
      return <QrCode className={className} />;
    case "settings":
      return <Settings className={className} />;
  }
}

function isRouteActive(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminDesktopNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin navigation" className="space-y-1">
      {NAV_ITEMS.map((item) => {
        if (item.href) {
          const active = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={
                active
                  ? "brand-gradient-bg flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white shadow-sm"
                  : "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              }
            >
              {renderIcon(item.icon, "h-4 w-4 shrink-0")}
              <span>{item.label}</span>
            </Link>
          );
        }

        return (
          <div
            key={item.label}
            aria-disabled="true"
            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground/70"
          >
            <span className="flex items-center gap-3">
              {renderIcon(item.icon, "h-4 w-4 shrink-0")}
              <span>{item.label}</span>
            </span>
            <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Soon
            </span>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminMobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile admin navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-1 overflow-x-auto border-t border-border bg-surface/95 px-2 py-1.5 backdrop-blur-md md:hidden print:hidden"
    >
      {NAV_ITEMS.map((item) => {
        if (item.href) {
          const active = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={
                active
                  ? "flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold text-brand-to"
                  : "flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium text-muted-foreground"
              }
            >
              {renderIcon(item.icon, "h-4 w-4")}
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </Link>
          );
        }

        return (
          <div
            key={item.label}
            aria-disabled="true"
            className="flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium text-muted-foreground/60"
          >
            {renderIcon(item.icon, "h-4 w-4")}
            <span className="truncate max-w-full px-0.5">{item.label}</span>
          </div>
        );
      })}
    </nav>
  );
}
