import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_TAGLINE } from "@/lib/brand";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />

      <main className="flex-1 py-8 sm:py-12 lg:py-16">
        <Container>
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-10 lg:p-14">
            <div className="max-w-3xl space-y-5">
              <p className="inline-flex items-center rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-brand-to sm:text-sm">
                Surat, Gujarat
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                <BrandName as="span" />
              </h1>
              <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
                {BRAND_TAGLINE}
              </p>
              <div className="pt-2">
                <Link
                  href="/catalog"
                  className="brand-gradient-bg inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 sm:text-base"
                >
                  View catalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        </Container>
      </main>
    </div>
  );
}
