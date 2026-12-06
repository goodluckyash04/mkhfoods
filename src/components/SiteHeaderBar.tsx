"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, ShoppingBag, X } from "lucide-react";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { useEnquiryBasket } from "@/components/EnquiryBasketContext";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
import type { OpeningHoursMap } from "@/db/schema";

type SiteHeaderBarProps = {
  logoSrc: string | null;
  displayName: string;
  displayShort: string;
  openingHours: OpeningHoursMap;
  timezone: string;
  showPublicControls?: boolean;
  isCatalogPage?: boolean;
};

/**
 * Slim sticky header bar:
 * - On phones (< 768 px): 48 px bar with logo mark only (no business name text),
 *   expandable search icon button, compact status badge, and basket button.
 *   (On /catalog mobile, CatalogClient renders the unified auto-hiding top bar + category chips.)
 * - On tablet/desktop (>= 768 px): 56 px sticky bar aligned with the shared page container.
 */
export function SiteHeaderBar({
  logoSrc,
  displayName,
  displayShort,
  openingHours,
  timezone,
  showPublicControls = true,
  isCatalogPage = false,
}: SiteHeaderBarProps) {
  const router = useRouter();
  const basket = useEnquiryBasket();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchTriggerRef = useRef<HTMLButtonElement | null>(null);

  const isCatalogRoute = isCatalogPage;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        searchTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : "/catalog");
    setSearchOpen(false);
  }

  return (
    <header
      className={`sticky top-0 z-30 border-b transition-all duration-200 motion-reduce:transition-none [@media(max-height:480px)]:static ${
        isCatalogRoute ? "hidden md:block" : ""
      } ${
        scrolled
          ? "border-border/90 bg-surface/85 shadow-xs backdrop-blur-md"
          : "border-border/60 bg-surface/95 backdrop-blur-xs"
      }`}
    >
      <Container className="flex h-12 items-center justify-between gap-2 md:h-14 md:gap-3">
        {/* Brand link — hides on mobile when inline search is expanded */}
        <Link
          href="/"
          aria-label={displayName}
          className={`flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from md:gap-2.5 ${
            searchOpen ? "hidden md:flex" : "flex"
          }`}
        >
          {logoSrc ? (
            <Image
              src={logoSrc}
              alt={displayName}
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg object-contain"
              priority
            />
          ) : (
            <span
              aria-hidden="true"
              className="brand-gradient-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold tracking-wider text-white shadow-xs"
            >
              {displayShort}
            </span>
          )}
          <BrandName
            name={displayName}
            className="min-w-0 truncate text-[13px] font-semibold sm:text-sm md:text-base"
          />
        </Link>

        {/* Right public controls */}
        {showPublicControls && (
          <div
            className={`flex items-center gap-1.5 md:gap-2 ${
              searchOpen ? "w-full md:w-auto" : "shrink-0"
            }`}
          >
            {searchOpen ? (
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="flex flex-1 items-center gap-1.5 md:w-64 md:flex-none"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    searchTriggerRef.current?.focus();
                  }}
                  aria-label="Close search"
                  className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-[''] md:after:hidden"
                >
                  <ArrowLeft className="h-4 w-4 md:hidden" aria-hidden="true" />
                  <X className="hidden h-4 w-4 md:block" aria-hidden="true" />
                </button>
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search dishes..."
                    aria-label="Search catalog"
                    className="h-9 w-full rounded-xl border border-border bg-background py-1.5 pr-8 pl-8 text-sm text-foreground outline-none focus:border-brand-to"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </form>
            ) : (
              !isCatalogRoute && (
                <button
                  ref={searchTriggerRef}
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search catalog"
                  className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-[''] md:after:hidden"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            )}

            {!searchOpen && (
              <OpenStatusBadge
                hours={openingHours}
                timezone={timezone}
                compactOnMobile
                popoverPlacement="bottom"
                popoverAlign="right"
              />
            )}

            {basket?.acceptingEnquiries && !searchOpen && (
              <button
                type="button"
                onClick={basket.openDrawer}
                aria-label={`Open enquiry basket (${basket.itemCount} ${
                  basket.itemCount === 1 ? "item" : "items"
                })`}
                className="relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-[''] md:after:hidden"
              >
                <ShoppingBag
                  className="h-4 w-4 text-brand-to"
                  aria-hidden="true"
                />
                <span className="hidden md:inline">Basket</span>
                {basket.itemCount > 0 && (
                  <span className="brand-gradient-bg inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white">
                    {basket.itemCount}
                  </span>
                )}
              </button>
            )}
          </div>
        )}
      </Container>
    </header>
  );
}
