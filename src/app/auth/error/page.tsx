import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

type ErrorPageProps = {
  searchParams: Promise<{ error?: string; email?: string }>;
};

async function ErrorCard({ searchParams }: ErrorPageProps) {
  const { error, email } = await searchParams;
  const isAccessDenied = error === "AccessDenied";
  const isUnverified = error === "UnverifiedEmail";

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-brand-to">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
        {isUnverified
          ? "Email Not Verified"
          : isAccessDenied
            ? "Access Restricted"
            : "Sign-in Unavailable"}
      </h1>

      {email && (
        <p className="mt-2 inline-block rounded-lg border border-border bg-surface-muted px-3 py-1 text-xs font-medium text-foreground">
          Signed in with: <span className="font-semibold">{email}</span>
        </p>
      )}

      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        {isUnverified
          ? "Google has not verified this email address. Please verify your email in Google Account settings or sign in with an authorized, verified admin account."
          : isAccessDenied
            ? "This Google account is not on the authorized admin list. To switch accounts, click Try Another Account below and choose your authorized Gmail in Google's account picker (or use an Incognito window if Chrome keeps selecting the wrong account)."
            : "We could not complete your Google sign-in request. Please try again."}
      </p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/login"
          className="brand-gradient-bg inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-opacity hover:opacity-95"
        >
          Try Another Account
        </Link>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}

export default function AuthErrorPage(props: ErrorPageProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader showPublicControls={false} />
      <main className="flex flex-1 items-center py-10 sm:py-16">
        <Container>
          <Suspense
            fallback={
              <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
                Loading...
              </div>
            }
          >
            <ErrorCard searchParams={props.searchParams} />
          </Suspense>
        </Container>
      </main>
    </div>
  );
}
