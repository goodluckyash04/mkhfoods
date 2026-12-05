export type ProductImageSource = {
  id: string;
  version: string;
  width: number;
  height: number;
  blurDataUrl: string;
  altText?: string | null;
};

type ProductImageProps = {
  image?: ProductImageSource | null;
  productName: string;
  size?: "thumb" | "full";
  priority?: boolean;
  width?: number;
  height?: number;
  className?: string;
};

export function ProductImage({
  image,
  productName,
  size = "thumb",
  priority = false,
  width,
  height,
  className = "",
}: ProductImageProps) {
  if (!image) {
    const initial = productName.trim().charAt(0).toUpperCase() || "P";
    return (
      <div
        role="img"
        aria-label={productName}
        className={`brand-gradient-bg flex shrink-0 items-center justify-center font-semibold text-white select-none ${className}`.trim()}
      >
        {initial}
      </div>
    );
  }

  const src = `/img/${image.id}/${size}?v=${encodeURIComponent(image.version)}`;
  const alt = image.altText?.trim() || productName;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width ?? image.width}
      height={height ?? image.height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      style={{
        backgroundImage: `url("${image.blurDataUrl}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
      className={className}
    />
  );
}
