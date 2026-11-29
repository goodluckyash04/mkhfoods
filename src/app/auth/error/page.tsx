import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

type ErrorPageProps = {
  searchParams: Promise<{ error?: string }>;
};

async function ErrorCard({ searchParams }: ErrorPageProps) {
  const { error } = await searchParams;
  const isAccessDenied = error === "AccessDenied";

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-muted text-brand-to">
        <ShieldAlert className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
        {isAccessDenied ? "Access Restricted" : "Sign-in Unavailable"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
        {isAccessDenied
          ? "This admin portal is restricted to the authorized kitchen administrator account. If you meant to browse our menu, head back to the public catalog."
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
      <SiteHeader />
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
