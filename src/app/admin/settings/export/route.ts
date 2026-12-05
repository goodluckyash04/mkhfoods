import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { isAdminEmail } from "@/lib/auth-utils";

export async function GET() {
  const session = await auth();
  if (!session?.user || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const settings = await getOrCreateAdminSettings();
  const payload = {
    exportedAt: new Date().toISOString(),
    version: 1,
    settings,
  };

  const today = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="mkh-settings-${today}.json"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
