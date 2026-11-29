import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { productImages, products } from "@/db/schema";

describe("product_images orphan safety", () => {
  it("enforces cascade delete foreign key from product_images.product_id to products.id", () => {
    const config = getTableConfig(productImages);
    const fk = config.foreignKeys.find(
      (k) => k.reference().foreignTable === products,
    );
    expect(fk).toBeDefined();
    expect(fk?.onDelete).toBe("cascade");
  });
});
