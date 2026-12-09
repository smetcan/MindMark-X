import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bookmarks } from "@/lib/db/schema";
import { parseTweetData } from "@/lib/import/parser";
import { startPipeline } from "@/lib/ai/pipeline";

import { desc } from "drizzle-orm";
import { buildImportCorsHeaders, isAllowedImportOrigin } from "@/lib/import/cors";

export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && !isAllowedImportOrigin(origin)) {
    return new NextResponse(null, {
      status: 403,
      headers: { Vary: "Origin" },
    });
  }

  return new NextResponse(null, {
    status: 204,
    headers: buildImportCorsHeaders(origin),
  });
}

export async function GET(req: NextRequest) {
  const corsHeaders = buildImportCorsHeaders(req.headers.get("origin"));
  try {
    const recent = await db
      .select({ tweetId: bookmarks.tweetId })
      .from(bookmarks)
      .orderBy(desc(bookmarks.createdAt), desc(bookmarks.importedAt))
      .limit(1000);

    const ids = recent.map((r) => r.tweetId);
    return NextResponse.json(
      {
        count: ids.length,
        latestTweetId: ids[0] || null,
        recentIds: ids,
      },
      { headers: corsHeaders }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to fetch sync state" },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function POST(req: NextRequest) {
  const corsHeaders = buildImportCorsHeaders(req.headers.get("origin"));
  try {
    const body = await req.json();
    const parsed = parseTweetData(body);

    if (parsed.length === 0) {
      return NextResponse.json(
        { error: "No valid tweets found in payload" },
        { status: 400, headers: corsHeaders }
      );
    }

    let imported = 0;
    let skipped = 0;

    // Batch insert with onConflictDoNothing
    const BATCH = 50;
    for (let i = 0; i < parsed.length; i += BATCH) {
      const chunk = parsed.slice(i, i + BATCH);
      const res = await db.insert(bookmarks).values(chunk).onConflictDoNothing({ target: bookmarks.tweetId });
      const insertedCount = res.rowsAffected || 0;
      imported += insertedCount;
      skipped += chunk.length - insertedCount;
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get("autoStart") === "true") {
      void startPipeline().catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        imported,
        skipped,
        total: parsed.length,
      },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error("[api/import] POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import bookmarks" },
      { status: 500, headers: corsHeaders }
    );
  }
}