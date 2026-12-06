"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  LayoutGrid,
  List,
  Search,
  SearchX,
  ShoppingBag,
  SlidersHorizontal,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { BrandName } from "@/components/BrandName";
import { CatalogProductCard } from "@/components/CatalogProductCard";
import { useEnquiryBasket } from "@/components/EnquiryBasketContext";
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

type CatalogBrand = {
  name: string;
  shortName: string;
  logoSrc: string | null;
};

type CatalogClientProps = {
  catalog: PublicCatalogData;
  brand?: CatalogBrand;
};

function CatalogUrlSync({
  onQueryStringChange,
}: {
  onQueryStringChange: (qs: string) => void;
}) {
  const searchParams = useSearchParams();
  const qs = searchParams.toString();

  useEffect(() => {
    onQueryStringChange(qs);
  }, [qs, onQueryStringChange]);

  return null;
}

export function CatalogClient({ catalog, brand }: CatalogClientProps) {
  const router = useRouter();
  const basket = useEnquiryBasket();
  const [urlQueryString, setUrlQueryString] = useState("");
  const filters = useMemo(
    () => parseCatalogSearchParams(new URLSearchParams(urlQueryString)),
    [urlQueryString],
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
  const [desktopPopoverOpen, setDesktopPopoverOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileChromeHidden, setMobileChromeHidden] = useState(false);
  const [desktopScrolled, setDesktopScrolled] = useState(false);

  const [mobileChipFade, setMobileChipFade] = useState({
    left: false,
    right: false,
  });
  const [desktopChipFade, setDesktopChipFade] = useState({
    left: false,
    right: false,
  });

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const mobileFilterButtonRef = useRef<HTMLButtonElement | null>(null);
  const desktopPopoverRef = useRef<HTMLDivElement | null>(null);
  const desktopFilterButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileSearchTriggerRef = useRef<HTMLButtonElement | null>(null);
  const mobileCategoryNavRef = useRef<HTMLElement | null>(null);
  const desktopCategoryNavRef = useRef<HTMLElement | null>(null);
  const lastScrollYRef = useRef(0);

  const updateFadeFor = useCallback(
    (
      el: HTMLElement | null,
      setter: React.Dispatch<
        React.SetStateAction<{ left: boolean; right: boolean }>
      >,
    ) => {
      if (!el) return;
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setter((prev) =>
        prev.left === left && prev.right === right ? prev : { left, right },
      );
    },
    [],
  );

  const handleMobileChipScroll = useCallback(
    (e: React.UIEvent<HTMLElement>) =>
      updateFadeFor(e.currentTarget, setMobileChipFade),
    [updateFadeFor],
  );

  const handleDesktopChipScroll = useCallback(
    (e: React.UIEvent<HTMLElement>) =>
      updateFadeFor(e.currentTarget, setDesktopChipFade),
    [updateFadeFor],
  );

  function commitFilters(next: CatalogFilters) {
    const qs = serializeCatalogSearchParams(next);
    setUrlQueryString(qs);
    router.replace(qs ? `/catalog?${qs}` : "/catalog", { scroll: false });
  }

  // Debounced live search synced to URL
  useEffect(() => {
    if (searchInput.trim() === filters.q.trim()) return;
    const timer = setTimeout(() => {
      commitFilters({ ...filters, q: searchInput.trim() });
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // Mobile search focus & Escape handling
  useEffect(() => {
    if (!mobileSearchOpen) return;
    const raf = requestAnimationFrame(() => {
      mobileSearchInputRef.current?.focus();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSearchOpen(false);
        mobileSearchTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileSearchOpen]);

  // Auto-hide mobile category chips on downward scroll (transform-only, zero layout shift)
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setDesktopScrolled(y > 60);

      if (mobileSearchOpen || y < 48) {
        setMobileChromeHidden(false);
        lastScrollYRef.current = y;
        return;
      }

      const delta = y - lastScrollYRef.current;
      if (delta > 16 && y > 80) {
        setMobileChromeHidden(true);
        lastScrollYRef.current = y;
      } else if (delta < -12) {
        setMobileChromeHidden(false);
        lastScrollYRef.current = y;
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileSearchOpen]);

  // Desktop Filters Popover outside click + Escape
  useEffect(() => {
    if (!desktopPopoverOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        desktopPopoverRef.current &&
        target &&
        !desktopPopoverRef.current.contains(target)
      ) {
        setDesktopPopoverOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDesktopPopoverOpen(false);
        desktopFilterButtonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [desktopPopoverOpen]);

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
      { rootMargin: "-120px 0px -65% 0px", threshold: 0.05 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [catalog.categories, filters.sort]);

  // Focus trap, scroll lock & Escape handler for mobile filter bottom sheet
  useEffect(() => {
    if (!mobileSheetOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const sheetEl = sheetRef.current;
    const focusableSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusables = sheetEl
      ? Array.from(sheetEl.querySelectorAll<HTMLElement>(focusableSelector))
      : [];
    const raf = requestAnimationFrame(() => {
      focusables[0]?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSheetOpen(false);
        mobileFilterButtonRef.current?.focus();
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
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileSheetOpen]);

  const updateAllChipFades = useCallback(() => {
    updateFadeFor(mobileCategoryNavRef.current, setMobileChipFade);
    updateFadeFor(desktopCategoryNavRef.current, setDesktopChipFade);
  }, [updateFadeFor]);

  useEffect(() => {
    const raf = requestAnimationFrame(updateAllChipFades);
    window.addEventListener("resize", updateAllChipFades);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateAllChipFades);
    };
  }, [updateAllChipFades, catalog.categories.length, filters]);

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
    return () => cancelAnimationFrame(raf);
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

  const popoverFilterCount =
    filters.tags.length +
    (filters.variantLabel ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0) +
    (filters.hideSoldOut ? 1 : 0) +
    (filters.onOffer ? 1 : 0);

  const mobileFilterCount =
    popoverFilterCount + (filters.sort !== "recommended" ? 1 : 0);

  const hasAnyActiveFilter =
    popoverFilterCount > 0 ||
    filters.sort !== "recommended" ||
    Boolean(filters.q.trim());

  const currentQueryString = serializeCatalogSearchParams(filters);

  function clearAllFilters() {
    setSearchInput("");
    commitFilters(DEFAULT_CATALOG_FILTERS);
  }

  function clearPopoverFilters() {
    commitFilters({
      ...filters,
      tags: [],
      variantLabel: "",
      minPrice: "",
      maxPrice: "",
      hideSoldOut: false,
      onOffer: false,
    });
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
      <section className="mt-6 rounded-2xl border border-border bg-surface p-8 text-center shadow-xs sm:p-14">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
          <UtensilsCrossed className="h-7 w-7" />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground">
          Catalog coming soon
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          We are preparing our menu of homemade delicacies. Please check back
          shortly.
        </p>
      </section>
    );
  }

  function renderFilterFields(includeSortAndView: boolean) {
    const sortId = includeSortAndView
      ? "catalog-sort-sheet"
      : "catalog-sort-popover";
    const variantId = includeSortAndView
      ? "catalog-variant-sheet"
      : "catalog-variant-popover";

    return (
      <div className="space-y-4">
        {includeSortAndView && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={sortId}
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Sort by
              </label>
              <select
                id={sortId}
                value={filters.sort}
                onChange={(e) =>
                  commitFilters({
                    ...filters,
                    sort: e.target.value as CatalogSort,
                  })
                }
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <option value="recommended">Recommended</option>
                <option value="discount">Biggest discount</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Layout
              </span>
              <div
                role="group"
                aria-label="Catalog layout"
                className="mt-1.5 grid min-h-[44px] grid-cols-2 rounded-xl border border-border bg-surface p-0.5"
              >
                <button
                  type="button"
                  onClick={() => toggleViewMode("grid")}
                  aria-pressed={viewMode === "grid"}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    viewMode === "grid"
                      ? "brand-gradient-bg text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  Grid
                </button>
                <button
                  type="button"
                  onClick={() => toggleViewMode("list")}
                  aria-pressed={viewMode === "list"}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    viewMode === "list"
                      ? "brand-gradient-bg text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                  List
                </button>
              </div>
            </div>
          </div>
        )}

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
                        ? "brand-gradient-bg inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                        : "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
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
              htmlFor={variantId}
              className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Variant / Style
            </label>
            <select
              id={variantId}
              value={filters.variantLabel}
              onChange={(e) =>
                commitFilters({ ...filters, variantLabel: e.target.value })
              }
              className="mt-1.5 min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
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
              className="min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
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
              className="min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 py-1.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            />
          </div>
        </div>

        {/* Checkboxes */}
        <div className="space-y-1">
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl px-1 text-sm font-medium text-foreground hover:bg-surface-muted/60">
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

          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl px-1 text-sm font-medium text-foreground hover:bg-surface-muted/60">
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
        </div>
      </div>
    );
  }

  function renderCategoryChipsNav(
    navRef: React.RefObject<HTMLElement | null>,
    fadeState: { left: boolean; right: boolean },
    onScrollUpdate: (e: React.UIEvent<HTMLElement>) => void,
    compactMobile: boolean,
  ) {
    if (catalog.categories.length === 0 || filters.sort !== "recommended") {
      return null;
    }

    const visibleCategories = catalog.categories.filter((cat) =>
      filteredProducts.some((p) => p.categorySlug === cat.slug),
    );
    if (visibleCategories.length === 0) return null;

    return (
      <div className="relative">
        {fadeState.left && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-surface/95 to-transparent md:from-background/95"
          />
        )}
        <nav
          ref={navRef}
          aria-label="Categories"
          onScroll={onScrollUpdate}
          className={`flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            compactMobile
              ? "h-10 [@media(max-height:480px)]:h-9"
              : "py-0.5"
          }`}
        >
          {visibleCategories.map((cat) => {
            const count = filteredProducts.filter(
              (p) => p.categorySlug === cat.slug,
            ).length;
            const active = activeCategorySlug === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => scrollToCategory(cat.slug)}
                aria-current={active ? "true" : undefined}
                className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                  compactMobile
                    ? "h-8 after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']"
                    : "h-9 px-3.5"
                } ${
                  active
                    ? "brand-gradient-bg font-semibold text-white shadow-2xs"
                    : "border border-border bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                <span>{cat.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
        {fadeState.right && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-surface/95 to-transparent md:from-background/95"
          />
        )}
      </div>
    );
  }

  function renderActiveChips(mobileLine: boolean) {
    if (!hasAnyActiveFilter) return null;

    const sortLabel =
      filters.sort === "discount"
        ? "Biggest discount"
        : filters.sort === "price_asc"
          ? "Price: Low–High"
          : filters.sort === "price_desc"
            ? "Price: High–Low"
            : filters.sort === "name"
              ? "Name (A–Z)"
              : "";

    return (
      <div
        className={
          mobileLine
            ? "flex items-center gap-1.5 overflow-x-auto pb-1 whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
            : "hidden flex-wrap items-center gap-2 md:flex"
        }
      >
        {mobileLine && (
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Active:
          </span>
        )}
        {filters.q && (
          <button
            type="button"
            onClick={() => {
              setSearchInput("");
              commitFilters({ ...filters, q: "" });
            }}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            &ldquo;{filters.q}&rdquo;
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {sortLabel && (
          <button
            type="button"
            onClick={() => commitFilters({ ...filters, sort: "recommended" })}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            Sort: {sortLabel}
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {filters.tags.map((slug) => (
          <button
            key={slug}
            type="button"
            onClick={() => toggleTag(slug)}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            {catalog.tags.find((t) => t.slug === slug)?.name ?? slug}
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        ))}
        {filters.variantLabel && (
          <button
            type="button"
            onClick={() => commitFilters({ ...filters, variantLabel: "" })}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            {filters.variantLabel}
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {(filters.minPrice || filters.maxPrice) && (
          <button
            type="button"
            onClick={() =>
              commitFilters({ ...filters, minPrice: "", maxPrice: "" })
            }
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            ₹{filters.minPrice || "0"}–{filters.maxPrice || "∞"}
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {filters.hideSoldOut && (
          <button
            type="button"
            onClick={() => commitFilters({ ...filters, hideSoldOut: false })}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-surface-muted px-2.5 text-xs font-medium text-foreground hover:bg-border/60"
          >
            In stock
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        {filters.onOffer && (
          <button
            type="button"
            onClick={() => commitFilters({ ...filters, onOffer: false })}
            className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            On offer
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={clearAllFilters}
          className="shrink-0 cursor-pointer px-1 text-xs font-semibold text-brand-to hover:underline"
        >
          Clear all
        </button>
      </div>
    );
  }

  const brandName = brand?.name ?? "Catalog";
  const brandShort = brand?.shortName ?? "MKH";
  const brandLogo = brand?.logoSrc ?? null;

  return (
    <div>
      <Suspense fallback={null}>
        <CatalogUrlSync onQueryStringChange={setUrlQueryString} />
      </Suspense>
      {/* MOBILE (< 768px): Sticky 48px bar (Search & Filters always accessible) */}
      <div className="sticky top-0 z-30 -mx-4 border-b border-border/80 bg-surface/95 px-4 backdrop-blur-md md:hidden [@media(max-height:480px)]:static">
        {/* Top bar (48 px max) */}
        <div className="flex h-12 items-center justify-between gap-2 [@media(max-height:480px)]:h-11">
          {mobileSearchOpen ? (
            <div className="flex w-full items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  mobileSearchTriggerRef.current?.focus();
                }}
                aria-label="Back to catalog header"
                className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-['']"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  ref={mobileSearchInputRef}
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search dishes, Gujarati/Hindi names..."
                  aria-label="Search catalog"
                  className="h-9 w-full rounded-xl border border-border bg-background py-1.5 pr-9 pl-9 text-sm text-foreground outline-none focus:border-brand-to"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      mobileSearchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-1 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <Link
                href="/"
                aria-label={brandName}
                className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                {brandLogo ? (
                  <Image
                    src={brandLogo}
                    alt={brandName}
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
                    {brandShort}
                  </span>
                )}
                <BrandName
                  name={brandName}
                  className="min-w-0 truncate text-[13px] font-semibold sm:text-sm"
                />
              </Link>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  ref={mobileSearchTriggerRef}
                  type="button"
                  onClick={() => setMobileSearchOpen(true)}
                  aria-label="Search catalog"
                  className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-['']"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  {filters.q.trim() && (
                    <span
                      aria-hidden="true"
                      className="brand-gradient-bg absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
                    />
                  )}
                </button>

                <button
                  ref={mobileFilterButtonRef}
                  type="button"
                  onClick={() => setMobileSheetOpen(true)}
                  aria-label={
                    mobileFilterCount > 0
                      ? `Open filters (${mobileFilterCount} active)`
                      : "Open filters"
                  }
                  aria-expanded={mobileSheetOpen}
                  className="relative inline-flex h-9 min-w-[36px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl border border-border bg-surface px-2 text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-['']"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  {mobileFilterCount > 0 && (
                    <span className="brand-gradient-bg inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white">
                      {mobileFilterCount}
                    </span>
                  )}
                </button>

                {basket?.acceptingEnquiries && (
                  <button
                    type="button"
                    onClick={basket.openDrawer}
                    aria-label={`Open enquiry basket (${basket.itemCount} ${
                      basket.itemCount === 1 ? "item" : "items"
                    })`}
                    className="relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-surface px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1 after:content-['']"
                  >
                    <ShoppingBag
                      className="h-4 w-4 text-brand-to"
                      aria-hidden="true"
                    />
                    {basket.itemCount > 0 && (
                      <span className="brand-gradient-bg inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white">
                        {basket.itemCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* MOBILE Category chips row (40 px) — transform-only auto-hide behind top bar (zero layout shift) */}
      {catalog.categories.length > 0 && filters.sort === "recommended" && (
        <div
          className={`sticky top-12 z-20 -mx-4 border-b border-border/70 bg-surface/95 px-4 backdrop-blur-md transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none md:hidden [@media(max-height:480px)]:static [@media(max-height:480px)]:top-11 ${
            mobileChromeHidden && !mobileSearchOpen
              ? "pointer-events-none -translate-y-full opacity-0"
              : "translate-y-0 opacity-100"
          }`}
        >
          {renderCategoryChipsNav(
            mobileCategoryNavRef,
            mobileChipFade,
            handleMobileChipScroll,
            true,
          )}
        </div>
      )}

      {/* DESKTOP & TABLET (>= 768px): Sticky Toolbar Row + Category Chips (Search & Filters accessible anywhere) */}
      <div
        className={`hidden space-y-2.5 border-b border-border/70 bg-background/95 py-2.5 backdrop-blur-md transition-shadow motion-reduce:transition-none md:sticky md:top-14 md:z-20 md:-mx-4 md:block md:px-4 lg:-mx-6 lg:px-6 [@media(max-height:480px)]:static ${
          desktopScrolled ? "shadow-xs" : ""
        }`}
      >
        <div className="flex items-center gap-2.5">
          {/* Flexible Search */}
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search dishes, Gujarati/Hindi names, tags..."
              aria-label="Search catalog"
              className="h-10 w-full rounded-xl border border-border bg-surface py-2 pr-9 pl-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Sort Dropdown */}
          <select
            id="catalog-sort-desktop"
            aria-label="Sort products"
            value={filters.sort}
            onChange={(e) =>
              commitFilters({
                ...filters,
                sort: e.target.value as CatalogSort,
              })
            }
            className="h-10 shrink-0 cursor-pointer rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="discount">Sort: Biggest discount</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name">Name (A–Z)</option>
          </select>

          {/* Desktop Filters Button + Popover */}
          <div ref={desktopPopoverRef} className="relative shrink-0">
            <button
              ref={desktopFilterButtonRef}
              type="button"
              onClick={() => setDesktopPopoverOpen((prev) => !prev)}
              aria-expanded={desktopPopoverOpen}
              aria-haspopup="dialog"
              className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                desktopPopoverOpen || popoverFilterCount > 0
                  ? "border-brand-to/40 bg-brand-from/10 text-brand-to"
                  : "border-border bg-surface text-foreground hover:bg-surface-muted"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Filters</span>
              {popoverFilterCount > 0 && (
                <span className="brand-gradient-bg rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                  {popoverFilterCount}
                </span>
              )}
            </button>

            {desktopPopoverOpen && (
              <div
                role="dialog"
                aria-label="Filter catalog"
                className="absolute top-full right-0 z-40 mt-2 w-80 rounded-2xl border border-border bg-surface p-4 shadow-xl"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border/70 pb-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    Filters
                  </h2>
                  <div className="flex items-center gap-2">
                    {popoverFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={clearPopoverFilters}
                        className="cursor-pointer text-xs font-semibold text-brand-to hover:underline"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDesktopPopoverOpen(false)}
                      aria-label="Close filters"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {renderFilterFields(false)}
              </div>
            )}
          </div>

          {/* Grid / List View Toggle */}
          <div
            role="group"
            aria-label="Catalog layout"
            className="inline-flex h-10 shrink-0 items-center rounded-xl border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              onClick={() => toggleViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                viewMode === "grid"
                  ? "brand-gradient-bg text-white shadow-2xs"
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
              className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                viewMode === "list"
                  ? "brand-gradient-bg text-white shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Category chips inside sticky desktop header */}
        {catalog.categories.length > 0 && filters.sort === "recommended" && (
          <div className="pt-0.5">
            {renderCategoryChipsNav(
              desktopCategoryNavRef,
              desktopChipFade,
              handleDesktopChipScroll,
              false,
            )}
          </div>
        )}
      </div>

      <div className="mt-3 space-y-3 md:mt-4 md:space-y-4">
        {/* Removable active filter chips (desktop) */}
        {renderActiveChips(false)}

        {/* MOBILE Scroll-Away Active Chips Row */}
        {renderActiveChips(true)}

        {/* Catalog Sections / Results (full width, no permanent sidebar) */}
        <div className="min-w-0">
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center shadow-xs sm:p-14">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
              <SearchX className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
              No matching items found
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
              {filters.q
                ? `No dishes matched "${filters.q}". Try another spelling or clear filters.`
                : "No items match the selected filters. Adjust or reset filters to see the full menu."}
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="brand-gradient-bg mt-5 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2"
            >
              Reset filters
            </button>
          </div>
        ) : filters.sort !== "recommended" ? (
          <div
            className={
              viewMode === "list"
                ? "grid grid-cols-1 gap-2.5"
                : "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]"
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
          <div className="space-y-8">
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
                  className="scroll-mt-24 space-y-4 md:scroll-mt-44"
                >
                  <div className="flex items-baseline gap-2 border-b border-border/60 pb-1.5">
                    <h2 className="text-[18px] font-semibold tracking-tight text-foreground">
                      {cat.name}
                    </h2>
                    <span className="text-xs font-medium text-muted-foreground">
                      {catProducts.length}
                    </span>
                  </div>

                  {directProducts.length > 0 && (
                    <div
                      className={
                        viewMode === "list"
                          ? "grid grid-cols-1 gap-2.5"
                          : "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]"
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
                      <div
                        key={grp.slug}
                        id={`grp-${grp.slug}`}
                        className="scroll-mt-28 space-y-3"
                      >
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-sm font-semibold text-foreground sm:text-base">
                            {grp.name}
                          </h3>
                          <span className="text-xs font-medium text-muted-foreground">
                            {groupProducts.length}
                          </span>
                        </div>
                        <div
                          className={
                            viewMode === "list"
                              ? "grid grid-cols-1 gap-2.5"
                              : "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]"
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

      {/* Smooth Mobile Bottom Sheet Filters & Sort */}
      <div
        aria-hidden={!mobileSheetOpen}
        className={`fixed inset-0 z-50 flex items-end transition-[opacity,visibility] duration-200 ease-out motion-reduce:transition-none md:hidden ${
          mobileSheetOpen
            ? "visible opacity-100"
            : "pointer-events-none invisible opacity-0"
        }`}
      >
        <button
          type="button"
          tabIndex={mobileSheetOpen ? 0 : -1}
          aria-label="Close filters overlay"
          onClick={() => {
            setMobileSheetOpen(false);
            mobileFilterButtonRef.current?.focus();
          }}
          className="absolute inset-0 cursor-default bg-foreground/45 backdrop-blur-xs"
        />
        <div
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label="Filter and sort catalog"
          className={`relative z-10 flex max-h-[85dvh] w-full flex-col rounded-t-3xl border-t border-border bg-surface shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none ${
            mobileSheetOpen ? "translate-y-0" : "translate-y-full"
          }`}
        >
          <div className="flex flex-col items-center border-b border-border/70 px-5 pt-2.5 pb-3">
            <span
              aria-hidden="true"
              className="mb-2.5 h-1 w-10 rounded-full bg-border"
            />
            <div className="flex w-full items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">
                Filters &amp; Sort
              </h2>
              <button
                type="button"
                tabIndex={mobileSheetOpen ? 0 : -1}
                onClick={() => {
                  setMobileSheetOpen(false);
                  mobileFilterButtonRef.current?.focus();
                }}
                aria-label="Close filters"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {renderFilterFields(true)}
          </div>

          <div className="flex items-center gap-2 border-t border-border bg-surface px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {hasAnyActiveFilter && (
              <button
                type="button"
                tabIndex={mobileSheetOpen ? 0 : -1}
                onClick={clearAllFilters}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 text-xs font-semibold text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              tabIndex={mobileSheetOpen ? 0 : -1}
              onClick={() => {
                setMobileSheetOpen(false);
                mobileFilterButtonRef.current?.focus();
              }}
              className="brand-gradient-bg inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl px-4 text-sm font-semibold text-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2"
            >
              Show {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "item" : "items"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
