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
          aria-label="Sign out"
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
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-surface p-4 md:flex print:hidden">
        <div className="space-y-6">
          <Link href="/" className="block px-2 py-1">
            <BrandName className="text-lg" />
          </Link>

          <AdminDesktopNav />
        </div>

        <UserSignOutRow
          userName={userName}
          userImage={userImage}
          signOutAction={handleSignOut}
        />
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 py-2.5 backdrop-blur-md md:hidden print:hidden">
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
      <main className="flex-1 pb-20 md:pb-8 print:pb-0">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 print:max-w-none print:p-0">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <AdminMobileNav />
    </div>
  );
}
