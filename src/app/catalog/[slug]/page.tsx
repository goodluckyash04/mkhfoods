import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/Container";
import { ProductDetailClient } from "@/components/ProductDetailClient";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicNoticeBanner } from "@/components/PublicNoticeBanner";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getProductBySlug,
  getPublicBusinessSettings,
  getPublicCatalog,
} from "@/lib/catalog/queries";
import { activeDiscountFor, effectivePrice } from "@/lib/pricing";
import { getSiteUrl } from "@/lib/site-url";

export async function generateStaticParams() {
  const catalog = await getPublicCatalog();
  return catalog.products.map((p) => ({ slug: p.slug }));
}

type DetailPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
};

export async function generateMetadata({
  params,
}: DetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    getProductBySlug(slug),
    getPublicBusinessSettings(),
  ]);

  if (!product) {
    return { title: "Product Not Found" };
  }

  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/catalog/${product.slug}`;
  const description =
    product.description || settings.metaDescription || settings.tagline;
  const primaryImage =
    product.images.find((i) => i.isPrimary) ?? product.images[0];
  const imageUrl = primaryImage
    ? `${siteUrl}/img/${primaryImage.id}/full?v=${encodeURIComponent(primaryImage.version)}`
    : undefined;

  return {
    title: product.name,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${product.name} | ${settings.name}`,
      description,
      url: canonical,
      type: "website",
      images: imageUrl
        ? [
            {
              url: imageUrl,
              width: primaryImage!.width,
              height: primaryImage!.height,
              alt: primaryImage!.altText || product.name,
            },
          ]
        : undefined,
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title: `${product.name} | ${settings.name}`,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}

async function ProductDetailContent({ params, searchParams }: DetailPageProps) {
  const { slug } = await params;
  const { from } = await searchParams;
  const [product, settings] = await Promise.all([
    getProductBySlug(slug),
    getPublicBusinessSettings(),
  ]);

  if (!product) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = `${siteUrl}/catalog/${product.slug}`;
  const backHref = from ? `/catalog?${from}` : "/catalog";

  const defaultVariant =
    product.variants.find((v) => v.isDefault) ?? product.variants[0];
  const activeDiscount = defaultVariant
    ? activeDiscountFor(defaultVariant, product, product.discounts, new Date())
    : null;
  const offerEff =
    defaultVariant && activeDiscount
      ? effectivePrice(defaultVariant, activeDiscount)
      : null;
  const imageUrls = product.images.map(
    (img) =>
      `${siteUrl}/img/${img.id}/full?v=${encodeURIComponent(img.version)}`,
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description:
      product.description || settings.metaDescription || settings.tagline,
    image: imageUrls.length > 0 ? imageUrls : undefined,
    url: canonicalUrl,
    offers: defaultVariant
      ? {
          "@type": "Offer",
          priceCurrency: "INR",
          price: offerEff ? offerEff.final : defaultVariant.price,
          ...(offerEff?.endsAt ? { priceValidUntil: offerEff.endsAt } : {}),
          availability:
            product.availability === "sold_out"
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          url: canonicalUrl,
        }
      : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductDetailClient
        product={product}
        canonicalUrl={canonicalUrl}
        backHref={backHref}
      />
    </>
  );
}

export default async function ProductDetailPage(props: DetailPageProps) {
  const settings = await getPublicBusinessSettings();

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicNoticeBanner
        enabled={settings.announcementEnabled}
        text={settings.announcementText}
        tone={settings.announcementTone}
        startsAt={settings.announcementStartsAt}
        endsAt={settings.announcementEndsAt}
      />
      <SiteHeader settings={settings} />
      <main className="flex-1 py-6 pb-24 sm:py-10 md:pb-12">
        <Container>
          <Suspense
            fallback={
              <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface" />
            }
          >
            <ProductDetailContent
              params={props.params}
              searchParams={props.searchParams}
            />
          </Suspense>
        </Container>
      </main>
      <PublicFooter settings={settings} />
    </div>
  );
}
