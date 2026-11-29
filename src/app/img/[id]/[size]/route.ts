import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";
import { isAdminEmail } from "@/lib/auth-utils";

type RouteContext = {
  params: Promise<{ id: string; size: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { id, size } = await context.params;

  if (size !== "thumb" && size !== "full") {
    return new NextResponse(null, { status: 404 });
  }

  const [row] = await db
    .select({
      productStatus: products.status,
      contentType: productImages.contentType,
      version: productImages.version,
      bytes:
        size === "thumb" ? productImages.thumbData : productImages.fullData,
    })
    .from(productImages)
    .innerJoin(products, eq(productImages.productId, products.id))
    .where(eq(productImages.id, id))
    .limit(1);

  if (!row) {
    return new NextResponse(null, { status: 404 });
  }

  const isPublic = row.productStatus === "published";
  if (!isPublic) {
    const session = await auth();
    if (!session?.user || !isAdminEmail(session.user.email)) {
      return new NextResponse(null, { status: 404 });
    }
  }

  const etag = `"${row.version}-${size}"`;
  const ifNoneMatch = request.headers.get("if-none-match");

  const headers = new Headers({
    "Content-Type": row.contentType || "image/webp",
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
    "Cache-Control": isPublic
      ? "public, max-age=31536000, s-maxage=31536000, immutable"
      : "private, no-store",
  });

  if (
    ifNoneMatch &&
    (ifNoneMatch === etag || ifNoneMatch === `W/${etag}`)
  ) {
    return new NextResponse(null, { status: 304, headers });
  }

  const body = new Uint8Array(row.bytes);
  headers.set("Content-Length", String(body.byteLength));

  return new NextResponse(body, { status: 200, headers });
}
