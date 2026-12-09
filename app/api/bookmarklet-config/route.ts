import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const isProd = process.env.NODE_ENV === "production";
  const ssoAuth = req.headers.get("x-yapaykit-auth");
  const configuredOrigin = (
    process.env.MINDMARK_PUBLIC_ORIGIN || "https://mindmark.yapaykit.com"
  )
    .trim()
    .replace(/\/+$/, "");

  // Prodüksiyonda token yalnızca Caddy + SSO Gate tarafından doğrulanmış isteklerde döner (fail-closed).
  const canExposeToken = !isProd || ssoAuth === "verified";
  const rawToken = (process.env.MINDMARK_IMPORT_TOKEN || "").trim();

  return NextResponse.json(
    {
      defaultOrigin: configuredOrigin,
      importToken: canExposeToken ? rawToken : "",
      hasServerToken: Boolean(canExposeToken && rawToken),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
