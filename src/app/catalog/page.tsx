import Link from "next/link";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata = {
  title: "Catalog",
};

export default function CatalogPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1 py-8 sm:py-12 lg:py-16">
        <Container>
          <section className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-14">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
              <UtensilsCrossed className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Catalog coming soon
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
              We are preparing our menu of homemade delicacies. Please check
              back shortly.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to home
              </Link>
            </div>
          </section>
        </Container>
      </main>
    </div>
  );
}
