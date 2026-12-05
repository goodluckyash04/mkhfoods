import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";
import { isAdminEmail } from "@/lib/auth-utils";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Admin Sign In",
};

async function LoginContent() {
  const session = await auth();
  if (session?.user && isAdminEmail(session.user.email)) {
    redirect("/admin");
  }

  async function handleGoogleSignIn() {
    "use server";
    await signIn("google", { redirectTo: "/admin" });
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
      <h1 className="text-2xl font-bold tracking-tight">
        <BrandName as="span" />
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sign in with your authorized Google account to manage the kitchen
        catalog.
      </p>

      <form action={handleGoogleSignIn} className="mt-6">
        <button
          type="submit"
          className="brand-gradient-bg inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2"
        >
          <svg
            aria-hidden="true"
            className="h-5 w-5 rounded-full bg-white p-0.5"
            viewBox="0 0 24 24"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          Continue with Google
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader showPublicControls={false} />
      <main className="flex flex-1 items-center py-10 sm:py-16">
        <Container>
          <Suspense
            fallback={
              <div className="mx-auto max-w-md rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
                Checking session...
              </div>
            }
          >
            <LoginContent />
          </Suspense>
        </Container>
      </main>
    </div>
  );
}
