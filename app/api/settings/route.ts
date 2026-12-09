import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { settings, categories, bookmarks } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  getProviderMeta,
  isValidProviderId,
  parseProfilesFromConfig,
  type AiProfile,
} from "@/lib/ai/profiles";

export const dynamic = "force-dynamic";

async function upsertSetting(key: string, value: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value },
    });
}

async function persistProfiles(
  profiles: AiProfile[],
  activeProfileId: string | null
): Promise<void> {
  await upsertSetting("ai_profiles", JSON.stringify(profiles));
  await upsertSetting("active_profile_id", activeProfileId || "");

  const active = profiles.find((p) => p.id === activeProfileId);
  if (active) {
    const meta = getProviderMeta(active.provider);
    await upsertSetting("active_provider", active.provider);
    await upsertSetting(meta.keyField, active.apiKey);
    await upsertSetting(meta.modelField, active.model);
  }
}

export async function GET() {
  try {
    const settingsRows = await db.select().from(settings);
    const config = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
    const { profiles, activeProfileId } = parseProfilesFromConfig(config);

    const allCategories = await db.select().from(categories);

    // Calculate bookmark stats
    const totalCount = await db.select({ count: sql<number>`count(*)` }).from(bookmarks);
    const successCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookmarks)
      .where(eq(bookmarks.aiStatus, "success"));
    const failedCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookmarks)
      .where(eq(bookmarks.aiStatus, "failed"));
    const pendingCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookmarks)
      .where(eq(bookmarks.aiStatus, "pending"));

    return NextResponse.json({
      settings: config,
      profiles,
      activeProfileId,
      categories: allCategories,
      envProviders: {
        google: Boolean(process.env.GOOGLE_API_KEY?.trim()),
        openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
        anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
        deepseek: Boolean(process.env.DEEPSEEK_API_KEY?.trim()),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      },
      stats: {
        total: totalCount[0]?.count || 0,
        success: successCount[0]?.count || 0,
        failed: failedCount[0]?.count || 0,
        pending: pendingCount[0]?.count || 0,
      },
    });
  } catch (err) {
    console.error("[api/settings] GET error:", err);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    for (const [key, value] of Object.entries(body)) {
      if (typeof value === "string") {
        await db
          .insert(settings)
          .values({ key, value })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value },
          });
      }
    }

    return NextResponse.json({ success: true, message: "Settings updated" });
  } catch (err) {
    console.error("[api/settings] POST error:", err);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, category } = body;

    if (action === "create") {
      await db.insert(categories).values({
        id: category.id.toLowerCase().trim().replace(/\s+/g, "-"),
        name: category.name.trim(),
        color: category.color || "#6366f1",
        description: category.description || "",
      });
      return NextResponse.json({ success: true, message: "Category created" });
    }

    if (action === "update") {
      await db
        .update(categories)
        .set({
          name: category.name,
          color: category.color,
          description: category.description,
        })
        .where(eq(categories.id, category.id));
      return NextResponse.json({ success: true, message: "Category updated" });
    }

    if (action === "delete") {
      await db.delete(categories).where(eq(categories.id, category.id));
      return NextResponse.json({ success: true, message: "Category deleted" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("[api/settings] PUT error:", err);
    return NextResponse.json({ error: "Failed to modify category" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    const settingsRows = await db.select().from(settings);
    const config = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
    const { profiles, activeProfileId } = parseProfilesFromConfig(config);

    if (action === "add") {
      const provider = body.provider;
      const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
      if (!isValidProviderId(provider)) {
        return NextResponse.json({ error: "Geçersiz AI sağlayıcısı" }, { status: 400 });
      }
      if (!apiKey) {
        return NextResponse.json({ error: "API Key boş bırakılamaz" }, { status: 400 });
      }

      const meta = getProviderMeta(provider);
      const rawModel = typeof body.model === "string" ? body.model.trim() : "";
      const newProfile: AiProfile = {
        id: crypto.randomUUID(),
        provider,
        model: rawModel || meta.defaultModel,
        apiKey,
        createdAt: new Date().toISOString(),
      };

      const updatedProfiles = [...profiles, newProfile];
      const nextActiveId = activeProfileId || newProfile.id;
      await persistProfiles(updatedProfiles, nextActiveId);

      return NextResponse.json({
        success: true,
        profiles: updatedProfiles,
        activeProfileId: nextActiveId,
      });
    }

    if (action === "activate") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const exists = profiles.some((p) => p.id === id);
      if (!exists) {
        return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
      }

      await persistProfiles(profiles, id);
      return NextResponse.json({
        success: true,
        profiles,
        activeProfileId: id,
      });
    }

    if (action === "delete") {
      const id = typeof body.id === "string" ? body.id.trim() : "";
      const updatedProfiles = profiles.filter((p) => p.id !== id);
      const nextActiveId =
        activeProfileId === id ? (updatedProfiles[0]?.id ?? null) : activeProfileId;

      await persistProfiles(updatedProfiles, nextActiveId);
      return NextResponse.json({
        success: true,
        profiles: updatedProfiles,
        activeProfileId: nextActiveId,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("[api/settings] PATCH error:", err);
    return NextResponse.json({ error: "Failed to update AI profiles" }, { status: 500 });
  }
}