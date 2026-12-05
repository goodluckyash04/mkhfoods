import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/auth";
import { AdminDesktopNav, AdminMobileNav } from "@/components/AdminNav";
import { BrandName } from "@/components/BrandName";

type AdminShellProps = {
  userName: string;
  userImage?: string | null;
  children: ReactNode;
};

function UserAvatar({
  userName,
  userImage,
}: {
  userName: string;
  userImage?: string | null;
}) {
  const initial = userName.trim().charAt(0).toUpperCase() || "A";

  if (userImage) {
    return (
      <Image
        src={userImage}
        alt={userName}
        width={28}
        height={28}
        className="h-7 w-7 shrink-0 rounded-full object-cover"
      />
    );
  }

  return (
    <span className="brand-gradient-bg flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white">
      {initial}
    </span>
  );
}

function DesktopSidebarUserRow({
  userName,
  userImage,
  signOutAction,
}: {
  userName: string;
  userImage?: string | null;
  signOutAction: () => Promise<void>;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/60 px-2.5 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <UserAvatar userName={userName} userImage={userImage} />
        <span className="truncate text-xs font-medium text-foreground">
          {userName}
        </span>
      </div>

      <form action={signOutAction} className="shrink-0">
        <button
          type="submit"
          title="Sign out"
          aria-label="Sign out"
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Sign out</span>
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
      {/* Desktop Sidebar — sticky full-viewport height with pinned footer */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface md:sticky md:top-0 md:flex md:h-dvh print:hidden">
        <div className="shrink-0 border-b border-border/60 px-4 py-4">
          <Link href="/" className="inline-block rounded-lg px-1 py-0.5">
            <BrandName className="text-lg" />
          </Link>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <AdminDesktopNav />
        </div>

        <div className="shrink-0 border-t border-border/60 p-3">
          <DesktopSidebarUserRow
            userName={userName}
            userImage={userImage}
            signOutAction={handleSignOut}
          />
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 py-2.5 backdrop-blur-md md:hidden print:hidden">
        <Link href="/" className="min-w-0 shrink">
          <BrandName className="truncate text-sm sm:text-base" />
        </Link>
        <div className="flex max-w-[48%] shrink-0 items-center gap-2 rounded-full border border-border bg-surface-muted/60 py-1 pr-2.5 pl-1">
          <UserAvatar userName={userName} userImage={userImage} />
          <span className="truncate text-xs font-medium text-foreground">
            {userName}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8 print:pb-0">
        <div className="mx-auto w-full max-w-[1400px] px-3 py-5 sm:px-6 sm:py-6 lg:px-10 print:max-w-none print:p-0">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation (max 5 items + More sheet) */}
      <AdminMobileNav signOutAction={handleSignOut} />
    </div>
  );
}
