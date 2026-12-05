"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { CatalogProductCard } from "@/components/CatalogProductCard";
import {
  type CatalogFilters,
  type CatalogSort,
  DEFAULT_CATALOG_FILTERS,
  filterProducts,
  parseCatalogSearchParams,
  serializeCatalogSearchParams,
  sortProducts,
} from "@/lib/catalog/filters";
import type { PublicCatalogData } from "@/lib/catalog/queries";
import { getTagIcon } from "@/lib/tag-icons";
import { useNow } from "@/lib/use-now";

type CatalogClientProps = {
  catalog: PublicCatalogData;
};

export function CatalogClient({ catalog }: CatalogClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => parseCatalogSearchParams(searchParams),
    [searchParams],
  );

  const [searchInput, setSearchInput] = useState(filters.q);
  const [prevUrlQ, setPrevUrlQ] = useState(filters.q);
  if (filters.q !== prevUrlQ) {
    setPrevUrlQ(filters.q);
    if (searchInput.trim() !== filters.q.trim()) {
      setSearchInput(filters.q);
    }
  }
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>(
    catalog.categories[0]?.slug ?? "",
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  function commitFilters(next: CatalogFilters) {
    const qs = serializeCatalogSearchParams(next);
    router.replace(qs ? `/catalog?${qs}` : "/catalog", { scroll: false });
  }

  // Debounced search (150ms)
  useEffect(() => {
    if (searchInput.trim() === filters.q.trim()) return;
    const timer = setTimeout(() => {
      commitFilters({ ...filters, q: searchInput.trim() });
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // Scroll-spy for category sections
  useEffect(() => {
    if (catalog.categories.length === 0 || filters.sort !== "recommended") {
      return;
    }

    const elements = catalog.categories
      .map((c) => document.getElementById(`cat-${c.slug}`))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) {
          setActiveCategorySlug(visible[0].target.id.replace(/^cat-/, ""));
        }
      },
      { rootMargin: "-140px 0px -60% 0px", threshold: 0.05 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [catalog.categories, filters.sort]);

  // Focus trap & Escape handler for mobile filter bottom sheet
  useEffect(() => {
    if (!mobileSheetOpen) return;

    const sheetEl = sheetRef.current;
    const focusableSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusables = sheetEl
      ? Array.from(sheetEl.querySelectorAll<HTMLElement>(focusableSelector))
      : [];
    focusables[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSheetOpen(false);
        filterButtonRef.current?.focus();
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
  }, [mobileSheetOpen]);

  const variantLabels = useMemo(() => {
    const set = new Set<string>();
    for (const p of catalog.products) {
      for (const v of p.variants) {
        set.add(v.label);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [catalog.products]);

  const now = useNow();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem("mkh_catalog_view");
        if (saved === "grid" || saved === "list") {
          setViewMode(saved);
        }
      } catch {
        // Ignore storage restrictions
      }
    });
    const onScroll = () => {
      setIsScrolled(window.scrollY > 120);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const toggleViewMode = (mode: "grid" | "list") => {
    setViewMode(mode);
    try {
      window.localStorage.setItem("mkh_catalog_view", mode);
    } catch {
      // Ignore storage restrictions
    }
  };

  const filteredProducts = useMemo(
    () =>
      sortProducts(
        filterProducts(catalog.products, filters, now ?? new Date(0)),
        filters.sort,
        filters.variantLabel,
        now ?? new Date(0),
      ),
    [catalog.products, filters, now],
  );

  const activeFilterCount =
    filters.tags.length +
    (filters.variantLabel ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0) +
    (filters.hideSoldOut ? 1 : 0) +
    (filters.onOffer ? 1 : 0) +
    (filters.sort !== "recommended" ? 1 : 0);

  const currentQueryString = serializeCatalogSearchParams(filters);

  function clearAllFilters() {
    setSearchInput("");
    commitFilters(DEFAULT_CATALOG_FILTERS);
  }

  function scrollToCategory(slug: string) {
    setActiveCategorySlug(slug);
    const el = document.getElementById(`cat-${slug}`);
    if (!el) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }

  function toggleTag(slug: string) {
    const nextTags = filters.tags.includes(slug)
      ? filters.tags.filter((t) => t !== slug)
      : [...filters.tags, slug];
    commitFilters({ ...filters, tags: nextTags });
  }

  if (catalog.products.length === 0) {
    return (
      <section className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-14">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
          <UtensilsCrossed className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-foreground">
          Catalog coming soon
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
          We are preparing our menu of homemade delicacies. Please check back
          shortly.
        </p>
      </section>
    );
  }

  function renderFilterControls() {
    return (
      <div className="space-y-5">
        {/* Sort */}
        <div>
          <label
            htmlFor="catalog-sort"
            className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Sort by
          </label>
          <select
            id="catalog-sort"
            value={filters.sort}
            onChange={(e) =>
              commitFilters({
                ...filters,
                sort: e.target.value as CatalogSort,
              })
            }
            className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          >
            <option value="recommended">Recommended</option>
            <option value="discount">Biggest discount</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </div>

        {/* Tags */}
        {catalog.tags.length > 0 && (
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Tags
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {catalog.tags.map((tag) => {
                const selected = filters.tags.includes(tag.slug);
                const Icon = getTagIcon(tag.icon);
                return (
                  <button
                    key={tag.slug}
                    type="button"
                    onClick={() => toggleTag(tag.slug)}
                    aria-pressed={selected}
                    className={
                      selected
                        ? "brand-gradient-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                        : "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    }
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {tag.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Variant Label */}
        {variantLabels.length > 0 && (
          <div>
            <label
              htmlFor="catalog-variant-filter"
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Variant / Style
            </label>
            <select
              id="catalog-variant-filter"
              value={filters.variantLabel}
              onChange={(e) =>
                commitFilters({ ...filters, variantLabel: e.target.value })
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            >
              <option value="">All variants</option>
              {variantLabels.map((lbl) => (
                <option key={lbl} value={lbl}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Price Range */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Price range (₹)
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={filters.minPrice}
              onChange={(e) =>
                commitFilters({ ...filters, minPrice: e.target.value })
              }
              placeholder="Min"
              aria-label="Minimum price"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            />
            <input
              type="text"
              inputMode="decimal"
              value={filters.maxPrice}
              onChange={(e) =>
                commitFilters({ ...filters, maxPrice: e.target.value })
              }
              placeholder="Max"
              aria-label="Maximum price"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            />
          </div>
        </div>

        {/* Hide Sold Out */}
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={filters.hideSoldOut}
            onChange={(e) =>
              commitFilters({ ...filters, hideSoldOut: e.target.checked })
            }
            className="h-4 w-4 accent-brand-to"
          />
          Hide sold out items
        </label>

        {/* On Offer Only */}
        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={Boolean(filters.onOffer)}
            onChange={(e) =>
              commitFilters({ ...filters, onOffer: e.target.checked })
            }
            className="h-4 w-4 accent-brand-to"
          />
          On offer only
        </label>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="w-full cursor-pointer rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted"
          >
            Clear all filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sticky Search & Category Chips Bar */}
      <div
        className={`sticky top-16 z-20 -mx-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md transition-shadow sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 2xl:-mx-12 2xl:px-12 ${
          isScrolled ? "shadow-md" : ""
        }`}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search dishes, Gujarati/Hindi names, tags..."
                aria-label="Search catalog"
                className="w-full rounded-xl border border-border bg-surface py-2.5 pr-9 pl-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div
                role="group"
                aria-label="Catalog layout"
                className="inline-flex rounded-xl border border-border bg-surface p-0.5"
              >
                <button
                  type="button"
                  onClick={() => toggleViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                    viewMode === "grid"
                      ? "brand-gradient-bg text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleViewMode("list")}
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                  className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                    viewMode === "list"
                      ? "brand-gradient-bg text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                ref={filterButtonRef}
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                aria-label="Open filters"
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground hover:bg-surface-muted lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="brand-gradient-bg rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing{" "}
              <strong className="text-foreground">
                {filteredProducts.length}
              </strong>{" "}
              of {catalog.products.length} items
            </span>
          </div>

          {/* Horizontal Category Chips */}
          {catalog.categories.length > 0 && filters.sort === "recommended" && (
            <nav
              aria-label="Categories"
              className="flex gap-2 overflow-x-auto pb-0.5"
            >
              {catalog.categories.map((cat) => {
                const count = filteredProducts.filter(
                  (p) => p.categorySlug === cat.slug,
                ).length;
                if (count === 0) return null;
                const active = activeCategorySlug === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => scrollToCategory(cat.slug)}
                    className={
                      active
                        ? "brand-gradient-bg min-h-[36px] shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                        : "min-h-[36px] shrink-0 cursor-pointer rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    }
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      {/* Active Filter Chips */}
      {(activeFilterCount > 0 || filters.q) && (
        <div className="flex flex-wrap items-center gap-2">
          {filters.q && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                commitFilters({ ...filters, q: "" });
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
            >
              Search: &ldquo;{filters.q}&rdquo;
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {filters.tags.map((slug) => (
            <button
              key={slug}
              type="button"
              onClick={() => toggleTag(slug)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
            >
              Tag: {catalog.tags.find((t) => t.slug === slug)?.name ?? slug}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ))}
          {filters.variantLabel && (
            <button
              type="button"
              onClick={() => commitFilters({ ...filters, variantLabel: "" })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
            >
              Variant: {filters.variantLabel}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {(filters.minPrice || filters.maxPrice) && (
            <button
              type="button"
              onClick={() =>
                commitFilters({ ...filters, minPrice: "", maxPrice: "" })
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
            >
              Price: {filters.minPrice || "0"} – {filters.maxPrice || "∞"}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {filters.hideSoldOut && (
            <button
              type="button"
              onClick={() => commitFilters({ ...filters, hideSoldOut: false })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-foreground"
            >
              In stock only
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          {filters.onOffer && (
            <button
              type="button"
              onClick={() => commitFilters({ ...filters, onOffer: false })}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              On offer
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={clearAllFilters}
            className="cursor-pointer text-xs font-semibold text-brand-to hover:underline"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Main Content + Desktop Side Filters */}
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <aside
          aria-label="Catalog filters"
          className="hidden w-64 shrink-0 rounded-2xl border border-border bg-surface p-5 shadow-xs lg:sticky lg:top-44 lg:block"
        >
          {renderFilterControls()}
        </aside>

        <div className="min-w-0 flex-1">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12">
              <h2 className="text-lg font-semibold text-foreground">
                No products match
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Try clearing some filters or searching with different keywords.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="brand-gradient-bg mt-4 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm"
              >
                Clear filters
              </button>
            </div>
          ) : filters.sort !== "recommended" ? (
            <div
              className={
                viewMode === "list"
                  ? "grid grid-cols-1 gap-3"
                  : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
              }
            >
              {filteredProducts.map((product, idx) => (
                <CatalogProductCard
                  key={product.slug}
                  product={product}
                  priority={idx < 3}
                  preferredVariantLabel={filters.variantLabel}
                  backQueryString={currentQueryString}
                  viewMode={viewMode}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-10">
              {catalog.categories.map((cat, catIdx) => {
                const catProducts = filteredProducts.filter(
                  (p) => p.categorySlug === cat.slug,
                );
                if (catProducts.length === 0) return null;

                const directProducts = catProducts.filter(
                  (p) => p.groupSlug === null,
                );

                return (
                  <section
                    key={cat.slug}
                    id={`cat-${cat.slug}`}
                    className="scroll-mt-44 space-y-6"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                      <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                        {cat.name}
                      </h2>
                      <span className="text-xs font-medium text-muted-foreground">
                        {catProducts.length}{" "}
                        {catProducts.length === 1 ? "item" : "items"}
                      </span>
                    </div>

                    {directProducts.length > 0 && (
                      <div
                        className={
                          viewMode === "list"
                            ? "grid grid-cols-1 gap-3"
                            : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                        }
                      >
                        {directProducts.map((product, idx) => (
                          <CatalogProductCard
                            key={product.slug}
                            product={product}
                            priority={catIdx === 0 && idx < 3}
                            preferredVariantLabel={filters.variantLabel}
                            backQueryString={currentQueryString}
                            viewMode={viewMode}
                          />
                        ))}
                      </div>
                    )}

                    {cat.groups.map((grp) => {
                      const groupProducts = catProducts.filter(
                        (p) => p.groupSlug === grp.slug,
                      );
                      if (groupProducts.length === 0) return null;

                      return (
                        <div key={grp.slug} className="space-y-3">
                          <h3 className="text-base font-semibold text-foreground sm:text-lg">
                            {grp.name}{" "}
                            <span className="text-xs font-normal text-muted-foreground">
                              ({groupProducts.length})
                            </span>
                          </h3>
                          <div
                            className={
                              viewMode === "list"
                                ? "grid grid-cols-1 gap-3"
                                : "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                            }
                          >
                            {groupProducts.map((product, idx) => (
                              <CatalogProductCard
                                key={product.slug}
                                product={product}
                                priority={
                                  catIdx === 0 &&
                                  directProducts.length === 0 &&
                                  idx < 3
                                }
                                preferredVariantLabel={filters.variantLabel}
                                backQueryString={currentQueryString}
                                viewMode={viewMode}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Sheet Filters */}
      {mobileSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-foreground/45 backdrop-blur-xs lg:hidden">
          <button
            type="button"
            aria-label="Close filters overlay"
            onClick={() => {
              setMobileSheetOpen(false);
              filterButtonRef.current?.focus();
            }}
            className="absolute inset-0 cursor-default"
          />
          <div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Filter catalog"
            className="relative z-10 max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-surface p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">
                Filters &amp; Sort
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMobileSheetOpen(false);
                  filterButtonRef.current?.focus();
                }}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderFilterControls()}
          </div>
        </div>
      )}
    </div>
  );
}
