"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
  Copy,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import type { PublicBusinessSettings } from "@/lib/business-hours";
import type { PublicCatalogProduct } from "@/lib/catalog/queries";
import {
  basketLineKey,
  buildWhatsAppMessage,
  formatINR,
  formatQty,
  normalizeOptionIds,
  optionLabel,
  reconcileBasket,
  stepFor,
  type BasketItem,
  type CustomerEnquiryInfo,
} from "@/lib/catalog/basket";
import { useNow } from "@/lib/use-now";

const STORAGE_KEY = "mkh_enquiry_basket";
const EMPTY_BASKET: BasketItem[] = [];
let memoryBasket: BasketItem[] | null = null;
const basketListeners = new Set<() => void>();

function readStoredBasket(): BasketItem[] {
  if (typeof window === "undefined") return EMPTY_BASKET;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_BASKET;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_BASKET;
    return parsed
      .filter(
        (item): item is BasketItem =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as BasketItem).productId === "string" &&
          typeof (item as BasketItem).variantId === "string" &&
          typeof (item as BasketItem).qty === "number" &&
          Number.isFinite((item as BasketItem).qty) &&
          (item as BasketItem).qty > 0,
      )
      .map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        qty: item.qty,
        ...(Array.isArray(item.optionIds) && item.optionIds.length > 0
          ? {
              optionIds: normalizeOptionIds(
                item.optionIds.filter((id): id is string => typeof id === "string"),
              ),
            }
          : {}),
      }));
  } catch {
    return memoryBasket ?? EMPTY_BASKET;
  }
}

function getBasketSnapshot(): BasketItem[] {
  if (memoryBasket === null) {
    memoryBasket = readStoredBasket();
  }
  return memoryBasket;
}

function getBasketServerSnapshot(): BasketItem[] {
  return EMPTY_BASKET;
}

function subscribeBasket(listener: () => void): () => void {
  basketListeners.add(listener);
  return () => basketListeners.delete(listener);
}

function updateBasketStore(
  updater: (prev: BasketItem[]) => BasketItem[],
): void {
  const prev = getBasketSnapshot();
  const next = updater(prev);
  memoryBasket = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // In-memory fallback already updated
  }
  for (const listener of basketListeners) {
    listener();
  }
}

const emptySubscribe = () => () => {};

export type EnquiryBasketContextValue = {
  acceptingEnquiries: boolean;
  itemCount: number;
  getQty: (
    productSlug: string,
    variantLabel: string,
    optionIds?: readonly string[],
  ) => number;
  addItem: (
    productSlug: string,
    variantLabel: string,
    minQty: number,
    optionIds?: readonly string[],
  ) => void;
  updateQty: (
    productSlug: string,
    variantLabel: string,
    nextQty: number,
    optionIds?: readonly string[],
  ) => void;
  removeItem: (
    productSlug: string,
    variantLabel: string,
    optionIds?: readonly string[],
  ) => void;
  clearBasket: () => void;
  openDrawer: () => void;
  setHasMobileBottomBar: (active: boolean) => void;
};

const EnquiryBasketContext = createContext<EnquiryBasketContextValue | null>(
  null,
);

export function useEnquiryBasket(): EnquiryBasketContextValue | null {
  return useContext(EnquiryBasketContext);
}

type EnquiryBasketProviderProps = {
  products: PublicCatalogProduct[];
  settings: PublicBusinessSettings;
  catalogUrl: string;
  children: ReactNode;
};

export function EnquiryBasketProvider({
  products,
  settings,
  catalogUrl,
  children,
}: EnquiryBasketProviderProps) {
  const basket = useSyncExternalStore(
    subscribeBasket,
    getBasketSnapshot,
    getBasketServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [hasMobileBottomBar, setHasMobileBottomBar] = useState(false);
  const [reconcileNotices, setReconcileNotices] = useState<string[]>([]);
  const [customer, setCustomer] = useState<CustomerEnquiryInfo>({
    name: "",
    deliveryDate: "",
    notes: "",
  });
  const [copied, setCopied] = useState(false);
  const now = useNow();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const getQty = useCallback(
    (
      productSlug: string,
      variantLabel: string,
      optionIds?: readonly string[],
    ) => {
      const targetKey = basketLineKey(productSlug, variantLabel, optionIds);
      const found = basket.find(
        (b) => basketLineKey(b.productId, b.variantId, b.optionIds) === targetKey,
      );
      return found ? found.qty : 0;
    },
    [basket],
  );

  const addItem = useCallback(
    (
      productSlug: string,
      variantLabel: string,
      minQty: number,
      optionIds?: readonly string[],
    ) => {
      if (!settings.acceptingEnquiries) return;
      const startQty = minQty > 0 && Number.isFinite(minQty) ? minQty : 1;
      const normOptions = normalizeOptionIds(optionIds);
      const targetKey = basketLineKey(productSlug, variantLabel, normOptions);
      updateBasketStore((prev) => {
        const idx = prev.findIndex(
          (b) =>
            basketLineKey(b.productId, b.variantId, b.optionIds) === targetKey,
        );
        if (idx >= 0) {
          return prev;
        }
        return [
          ...prev,
          {
            productId: productSlug,
            variantId: variantLabel,
            qty: startQty,
            ...(normOptions.length > 0 ? { optionIds: normOptions } : {}),
          },
        ];
      });
    },
    [settings.acceptingEnquiries],
  );

  const updateQty = useCallback(
    (
      productSlug: string,
      variantLabel: string,
      nextQty: number,
      optionIds?: readonly string[],
    ) => {
      const rounded = Math.round(nextQty * 100) / 100;
      const targetKey = basketLineKey(productSlug, variantLabel, optionIds);
      updateBasketStore((prev) => {
        if (!Number.isFinite(rounded) || rounded <= 0) {
          return prev.filter(
            (b) =>
              basketLineKey(b.productId, b.variantId, b.optionIds) !==
              targetKey,
          );
        }
        return prev.map((b) =>
          basketLineKey(b.productId, b.variantId, b.optionIds) === targetKey
            ? { ...b, qty: rounded }
            : b,
        );
      });
    },
    [],
  );

  const removeItem = useCallback(
    (
      productSlug: string,
      variantLabel: string,
      optionIds?: readonly string[],
    ) => {
      const targetKey = basketLineKey(productSlug, variantLabel, optionIds);
      updateBasketStore((prev) =>
        prev.filter(
          (b) =>
            basketLineKey(b.productId, b.variantId, b.optionIds) !== targetKey,
        ),
      );
    },
    [],
  );

  const clearBasket = useCallback(() => {
    updateBasketStore(() => EMPTY_BASKET);
    setReconcileNotices([]);
  }, []);

  const openDrawer = useCallback(() => {
    const current = getBasketSnapshot();
    const evalNow = now ?? new Date();
    const result = reconcileBasket(current, products, evalNow);
    setReconcileNotices(result.changes);
    if (JSON.stringify(result.validBasketItems) !== JSON.stringify(current)) {
      updateBasketStore(() => result.validBasketItems);
    }
    setIsOpen(true);
  }, [products, now]);

  const reconciled = useMemo(
    () => reconcileBasket(basket, products, now ?? new Date(0)),
    [basket, products, now],
  );

  const activeLines = reconciled.activeLines;

  const whatsappMessage = useMemo(
    () =>
      buildWhatsAppMessage(
        {
          whatsappGreeting: settings.whatsappGreeting,
          whatsappNumber: settings.whatsappNumber,
        },
        reconciled.activeLines,
        customer,
        catalogUrl,
      ),
    [
      settings.whatsappGreeting,
      settings.whatsappNumber,
      reconciled.activeLines,
      customer,
      catalogUrl,
    ],
  );

  const handleCopyMessage = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage.text);
      setCopied(true);
      toast.success("Enquiry message copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy message");
    }
  }, [whatsappMessage.text]);

  const itemCount = basket.length;

  const contextValue = useMemo<EnquiryBasketContextValue>(
    () => ({
      acceptingEnquiries: settings.acceptingEnquiries,
      itemCount,
      getQty,
      addItem,
      updateQty,
      removeItem,
      clearBasket,
      openDrawer,
      setHasMobileBottomBar,
    }),
    [
      settings.acceptingEnquiries,
      itemCount,
      getQty,
      addItem,
      updateQty,
      removeItem,
      clearBasket,
      openDrawer,
    ],
  );

  const phoneHref = `tel:+${settings.phonePrimary.replace(/[^\d]/g, "")}`;
  const whatsappDirectHref = `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, "")}`;

  return (
    <EnquiryBasketContext.Provider value={contextValue}>
      {!settings.acceptingEnquiries && (
        <div
          role="status"
          className="border-b border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950 sm:text-sm print:hidden"
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <p className="font-medium">
              We are not taking enquiries right now. You can still browse our
              catalog or reach out directly:
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {settings.phonePrimary && (
                <a
                  href={phoneHref}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  Call us
                </a>
              )}
              {settings.whatsappNumber && (
                <a
                  href={whatsappDirectHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {children}

      {settings.acceptingEnquiries && hydrated && (
        <>
          <button
            type="button"
            onClick={openDrawer}
            aria-label={
              itemCount > 0
                ? `Open enquiry basket (${itemCount} ${itemCount === 1 ? "item" : "items"}, approximate total ${reconciled.totalFormatted})`
                : "Open enquiry basket"
            }
            className={`brand-gradient-bg fixed right-4 z-40 inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none sm:right-6 print:hidden ${
              hasMobileBottomBar
                ? "bottom-[max(5.25rem,calc(4.5rem+env(safe-area-inset-bottom)))] md:bottom-6"
                : "bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-6"
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            {itemCount > 0 ? (
              <span className="flex items-center gap-1.5">
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-xs font-bold text-brand-to">
                  {itemCount}
                </span>
                <span>
                  {itemCount === 1 ? "item" : "items"} · ~
                  {reconciled.totalFormatted}
                </span>
              </span>
            ) : (
              <span>Enquiry</span>
            )}
          </button>

          {isOpen && (
            <div className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch">
              <div
                className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
                onClick={() => setIsOpen(false)}
                aria-hidden="true"
              />

              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="enquiry-basket-title"
                className="relative z-10 flex max-h-[90vh] w-full flex-col rounded-t-2xl border-t border-border bg-background shadow-2xl sm:max-h-full sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l"
              >
                <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
                  <div>
                    <h2
                      id="enquiry-basket-title"
                      className="text-base font-bold text-foreground"
                    >
                      Enquiry Basket
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Saved on this device only
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {reconciled.lines.length > 0 && (
                      <button
                        type="button"
                        onClick={clearBasket}
                        className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
                      >
                        Clear all
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      aria-label="Close enquiry basket"
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                  {reconcileNotices.length > 0 && (
                    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                      <p className="font-semibold">Updated from catalog:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {reconcileNotices.map((notice, i) => (
                          <li key={i}>{notice}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reconciled.lines.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-surface p-6 text-center">
                      <ShoppingBag
                        className="mx-auto h-8 w-8 text-muted-foreground/60"
                        aria-hidden="true"
                      />
                      <p className="mt-2 text-sm font-medium text-foreground">
                        Your enquiry basket is empty
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Add items from the catalog to build a quick WhatsApp
                        enquiry.
                      </p>
                    </div>
                  ) : (
                    <>
                      <ul className="space-y-2.5">
                        {reconciled.lines.map((line) => {
                          const { min, step } = stepFor(
                            line.minOrderQty,
                            line.unit,
                          );
                          return (
                            <li
                              key={basketLineKey(
                                line.productId,
                                line.variantId,
                                line.optionIds,
                              )}
                              className={`rounded-xl border p-3 ${
                                line.unavailable
                                  ? "border-amber-300 bg-amber-50/50"
                                  : "border-border bg-surface"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-foreground">
                                    {line.productName}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {line.variantLabel} ·{" "}
                                    {formatINR(line.unitPaise)} / {line.unit}
                                  </p>
                                  {line.options.length > 0 && (
                                    <p className="mt-0.5 text-[11px] font-medium text-brand-to">
                                      +{" "}
                                      {line.options
                                        .map((o) => optionLabel(o, line.unit))
                                        .join(", ")}
                                    </p>
                                  )}
                                  {line.unavailable && (
                                    <p className="mt-1 inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                                      {line.unavailableReason ||
                                        "Sold out / unavailable"}{" "}
                                      — excluded from enquiry
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeItem(
                                      line.productId,
                                      line.variantId,
                                      line.optionIds,
                                    )
                                  }
                                  aria-label={`Remove ${line.productName} (${line.variantLabel})`}
                                  className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-muted hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <div className="inline-flex items-center rounded-lg border border-border bg-background">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = line.qty - step;
                                      if (next < min) {
                                        removeItem(
                                          line.productId,
                                          line.variantId,
                                          line.optionIds,
                                        );
                                      } else {
                                        updateQty(
                                          line.productId,
                                          line.variantId,
                                          next,
                                          line.optionIds,
                                        );
                                      }
                                    }}
                                    aria-label={`Decrease ${line.productName} quantity`}
                                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-foreground transition-colors hover:bg-surface-muted"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="min-w-[3.5rem] px-2 text-center text-xs font-semibold text-foreground">
                                    {formatQty(line.qty)} {line.unit}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={line.unavailable}
                                    onClick={() =>
                                      updateQty(
                                        line.productId,
                                        line.variantId,
                                        line.qty + step,
                                        line.optionIds,
                                      )
                                    }
                                    aria-label={`Increase ${line.productName} quantity`}
                                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center text-foreground transition-colors hover:bg-surface-muted disabled:opacity-40"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>

                                <div className="text-right">
                                  {line.discountLabel &&
                                    line.savedLinePaise > 0 &&
                                    !line.unavailable && (
                                      <span className="mr-1.5 text-xs text-muted-foreground line-through">
                                        {line.originalLineFormatted}
                                      </span>
                                    )}
                                  <span
                                    className={`text-sm font-bold ${
                                      line.unavailable
                                        ? "text-muted-foreground line-through"
                                        : "text-foreground"
                                    }`}
                                  >
                                    {line.lineFormatted}
                                  </span>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="rounded-xl border border-border bg-surface-muted/70 p-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            Estimated Total
                          </span>
                          <span className="text-base font-bold text-foreground">
                            {reconciled.totalFormatted}
                          </span>
                        </div>
                        {reconciled.totalSavedPaise > 0 && (
                          <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                            You save {reconciled.totalSavedFormatted} with
                            active offers!
                          </p>
                        )}
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Approximate, final price confirmed on WhatsApp.
                        </p>
                      </div>

                      <div className="space-y-3 rounded-xl border border-border bg-surface p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Optional details
                        </p>
                        <div>
                          <label
                            htmlFor="enquiry-name"
                            className="mb-1 block text-xs font-medium text-foreground"
                          >
                            Your name
                          </label>
                          <input
                            id="enquiry-name"
                            type="text"
                            maxLength={80}
                            value={customer.name ?? ""}
                            onChange={(e) =>
                              setCustomer((prev) => ({
                                ...prev,
                                name: e.target.value,
                              }))
                            }
                            placeholder="e.g. Priya Patel"
                            className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-brand-to focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="enquiry-date"
                            className="mb-1 block text-xs font-medium text-foreground"
                          >
                            Preferred delivery date
                          </label>
                          <input
                            id="enquiry-date"
                            type="date"
                            value={customer.deliveryDate ?? ""}
                            onChange={(e) =>
                              setCustomer((prev) => ({
                                ...prev,
                                deliveryDate: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-brand-to focus:outline-none"
                          />
                        </div>
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label
                              htmlFor="enquiry-notes"
                              className="block text-xs font-medium text-foreground"
                            >
                              Notes
                            </label>
                            <span className="text-[11px] text-muted-foreground">
                              {(customer.notes ?? "").length}/300
                            </span>
                          </div>
                          <textarea
                            id="enquiry-notes"
                            rows={2}
                            maxLength={300}
                            value={customer.notes ?? ""}
                            onChange={(e) =>
                              setCustomer((prev) => ({
                                ...prev,
                                notes: e.target.value.slice(0, 300),
                              }))
                            }
                            placeholder="Packing preferences, spice level, etc."
                            className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-brand-to focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="rounded-xl border border-border bg-surface-muted/50 p-3">
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Message preview
                        </p>
                        <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap break-words font-sans text-xs text-foreground">
                          {whatsappMessage.text}
                        </pre>
                      </div>

                      {whatsappMessage.tooLong && (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                            aria-hidden="true"
                          />
                          <p>
                            This enquiry is too long to open directly in a
                            WhatsApp link. Please use{" "}
                            <strong>Copy message</strong> below and paste it
                            into WhatsApp.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {reconciled.lines.length > 0 && (
                  <div className="space-y-2 border-t border-border bg-background px-4 py-3">
                    {activeLines.length > 0 && !whatsappMessage.tooLong ? (
                      <a
                        href={whatsappMessage.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                      >
                        <MessageCircle
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                        Send on WhatsApp
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-surface-muted px-4 py-2.5 text-sm font-semibold text-muted-foreground"
                      >
                        <MessageCircle
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                        Send on WhatsApp
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleCopyMessage}
                        disabled={activeLines.length === 0}
                        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50"
                      >
                        {copied ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {copied ? "Copied" : "Copy message"}
                      </button>

                      {settings.phonePrimary ? (
                        <a
                          href={phoneHref}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                        >
                          <Phone className="h-3.5 w-3.5 text-brand-to" aria-hidden="true" />
                          Call us
                        </a>
                      ) : (
                        <span />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </EnquiryBasketContext.Provider>
  );
}
