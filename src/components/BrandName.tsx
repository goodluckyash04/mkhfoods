import { BRAND_NAME } from "@/lib/brand";

type BrandNameProps = {
  as?: "span" | "h1" | "p";
  name?: string;
  className?: string;
};

export function BrandName({
  as: Tag = "span",
  name = BRAND_NAME,
  className = "",
}: BrandNameProps) {
  return (
    <Tag
      className={`brand-gradient-text font-semibold tracking-tight ${className}`.trim()}
    >
      {name}
    </Tag>
  );
}
