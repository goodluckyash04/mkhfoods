import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

type AdminHeaderAction = {
  label: string;
  icon: ReactNode;
  href?: string;
  download?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary";
};

type AdminPageHeaderProps = {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  primaryAction?: AdminHeaderAction;
  secondaryActions?: ReactNode;
  subtitleExtra?: ReactNode;
};

/**
 * Shared header for all /admin pages.
 * Keeps title + optional subtitle on the left and collapses primaryAction to a
 * 44x44 icon button on narrow mobile viewports (< sm) so rows never cramp at 320 px.
 */
export function AdminPageHeader({
  title,
  description,
  backHref,
  backLabel = "Back",
  primaryAction,
  secondaryActions,
  subtitleExtra,
}: AdminPageHeaderProps) {
  const actionClassName =
    primaryAction?.variant === "secondary"
      ? "inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-50 sm:h-auto sm:min-h-[44px] sm:w-auto sm:px-4 sm:py-2.5"
      : "brand-gradient-bg inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50 sm:h-auto sm:min-h-[44px] sm:w-auto sm:px-4 sm:py-2.5";

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
          {backHref && (
            <Link
              href={backHref}
              aria-label={backLabel}
              title={backLabel}
              className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-10 sm:w-10"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {title}
            </h1>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                {description}
              </p>
            )}
            {subtitleExtra}
          </div>
        </div>

        {primaryAction &&
          (primaryAction.href ? (
            primaryAction.download ? (
              <a
                href={primaryAction.href}
                download
                aria-label={primaryAction.label}
                title={primaryAction.label}
                className={actionClassName}
              >
                <span aria-hidden="true" className="shrink-0">
                  {primaryAction.icon}
                </span>
                <span className="hidden sm:inline">{primaryAction.label}</span>
              </a>
            ) : (
              <Link
                href={primaryAction.href}
                aria-label={primaryAction.label}
                title={primaryAction.label}
                className={actionClassName}
              >
                <span aria-hidden="true" className="shrink-0">
                  {primaryAction.icon}
                </span>
                <span className="hidden sm:inline">{primaryAction.label}</span>
              </Link>
            )
          ) : (
            <button
              type="button"
              disabled={primaryAction.disabled}
              onClick={primaryAction.onClick}
              aria-label={primaryAction.label}
              title={primaryAction.label}
              className={actionClassName}
            >
              <span aria-hidden="true" className="shrink-0">
                {primaryAction.icon}
              </span>
              <span className="hidden sm:inline">{primaryAction.label}</span>
            </button>
          ))}
      </div>

      {secondaryActions && (
        <div className="flex flex-wrap items-center gap-2">
          {secondaryActions}
        </div>
      )}
    </div>
  );
}
