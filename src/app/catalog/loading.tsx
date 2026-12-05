import { CatalogSkeleton } from "@/components/CatalogSkeleton";
import { Container } from "@/components/Container";
import { SiteHeader } from "@/components/SiteHeader";

export default function CatalogLoading() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader isCatalogPage />
      <main className="flex-1 pb-8 md:py-5 md:pb-10">
        <Container>
          <CatalogSkeleton />
        </Container>
      </main>
    </div>
  );
}
