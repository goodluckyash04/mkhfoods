import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
} from "lucide-react";
import { signOut } from "@/auth";
import { BrandName } from "@/components/BrandName";

type AdminShellProps = {
  userName: string;
  userImage?: string | null;
  children: ReactNode;
};

const NAV_ITEMS = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, active: true },
  { label: "Products", href: null, icon: Package, active: false },
  { label: "Categories", href: null, icon: FolderTree, active: false },
  { label: "Settings", href: null, icon: Settings, active: false },
] as const;

function UserSignOutRow({
  userName,
  userImage,
  signOutAction,
}: {
  userName: string;
  userImage?: string | null;
  signOutAction: () => Promise<void>;
}) {
  const initial = userName.trim().charAt(0).toUpperCase() || "A";

  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/60 px-2.5 py-2">
      <div className="flex min-w-0 items-center gap-2">
        {userImage ? (
          <Image
            src={userImage}
            alt={userName}
            width={28}
            height={28}
            className="h-7 w-7 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="brand-gradient-bg flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white">
            {initial}
          </span>
        )}
        <span className="truncate text-xs font-medium text-foreground sm:text-sm">
          {userName}
        </span>
      </div>

      <form action={signOutAction} className="shrink-0">
        <button
          type="submit"
          title="Sign out"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </form>
    </div>
  );
}

export function AdminShell({ userName, userImage, children }: AdminShellProps) {
  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-surface p-4 md:flex">
        <div className="space-y-6">
          <Link href="/" className="block px-2 py-1">
            <BrandName className="text-lg" />
          </Link>

          <nav aria-label="Admin navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              if (item.href) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="brand-gradient-bg flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white shadow-sm"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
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
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Soon
                  </span>
                </div>
              );
            })}
          </nav>
        </div>

        <UserSignOutRow
          userName={userName}
          userImage={userImage}
          signOutAction={handleSignOut}
        />
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 py-2.5 backdrop-blur-md md:hidden">
        <Link href="/" className="min-w-0 shrink">
          <BrandName className="truncate text-sm sm:text-base" />
        </Link>
        <div className="max-w-[58%] shrink-0">
          <UserSignOutRow
            userName={userName}
            userImage={userImage}
            signOutAction={handleSignOut}
          />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 md:pb-8">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-surface/95 px-1 py-1.5 backdrop-blur-md md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          if (item.href) {
            return (
              <Link
                key={item.label}
                href={item.href}
                className="flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-semibold text-brand-to"
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          }
          return (
            <div
              key={item.label}
              aria-disabled="true"
              className="flex flex-col items-center justify-center gap-1 rounded-lg py-1 text-[11px] font-medium text-muted-foreground/65"
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
