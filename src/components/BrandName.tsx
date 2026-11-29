import { BRAND_NAME } from "@/lib/brand";

type BrandNameProps = {
  as?: "span" | "h1" | "p";
  className?: string;
};

export function BrandName({ as: Tag = "span", className = "" }: BrandNameProps) {
  return (
    <Tag
      className={`brand-gradient-text font-semibold tracking-tight ${className}`.trim()}
    >
      {BRAND_NAME}
    </Tag>
  );
}
