import { db } from "../db";
import { bookmarks, categories, settings, type Bookmark } from "../db/schema";
import { eq, or, inArray, and } from "drizzle-orm";
import { analyzeWithGemini, extractOcrWithGemini } from "./gemini";
import { analyzeWithAnthropic, extractOcrWithAnthropic } from "./anthropic";
import { analyzeWithOpenAICompat, extractOcrWithOpenAI, extractOcrWithOpenRouter } from "./openai-compat";
import { getProviderMeta, resolveActiveAiConfig } from "./profiles";
import { BookmarkAnalysisInput, CategoryInfo } from "./types";

interface PipelineState {
  isRunning: boolean;
  shouldStop: boolean;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  currentTweet?: string;
  error?: string | null;
}

const state: PipelineState = {
  isRunning: false,
  shouldStop: false,
  total: 0,
  processed: 0,
  succeeded: 0,
  failed: 0,
};

export function getPipelineStatus(): PipelineState {
  return { ...state };
}

export function stopPipeline(): void {
  if (state.isRunning) {
    state.shouldStop = true;
  }
}

export async function startPipeline(options: {
  forceAll?: boolean;
  bookmarkIds?: string[];
} = {}): Promise<{ started: boolean; message: string }> {
  if (state.isRunning) {
    return { started: false, message: "Pipeline is already running." };
  }

  // Load all settings
  const settingsRows = await db.select().from(settings);
  const configObj = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

  const activeAi = resolveActiveAiConfig(configObj, process.env);
  const provider = activeAi.provider;
  const activeKey = activeAi.apiKey;
  const activeModel = activeAi.model;
  const enableVision = configObj.enable_vision === "true";

  // Validate API key for active provider
  if (!activeKey) {
    throw new Error(
      `${getProviderMeta(provider).name} API Key is missing. Please add/activate a profile in Settings.`
    );
  }

  // Fetch categories
  const catRows = await db.select().from(categories);
  const catList: CategoryInfo[] = catRows.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
  }));

  // Query bookmarks to process
  let targetBookmarks: Bookmark[] = [];
  if (options.bookmarkIds && options.bookmarkIds.length > 0) {
    targetBookmarks = await db
      .select()
      .from(bookmarks)
      .where(inArray(bookmarks.id, options.bookmarkIds));
  } else if (options.forceAll) {
    targetBookmarks = await db.select().from(bookmarks);
  } else {
    targetBookmarks = await db
      .select()
      .from(bookmarks)
      .where(or(eq(bookmarks.aiStatus, "pending"), eq(bookmarks.aiStatus, "failed")));
  }

  if (targetBookmarks.length === 0) {
    return { started: false, message: "No bookmarks to analyze." };
  }

  // Initialize state
  state.isRunning = true;
  state.shouldStop = false;
  state.total = targetBookmarks.length;
  state.processed = 0;
  state.succeeded = 0;
  state.failed = 0;
  state.error = null;

  // Run in background asynchronously
  (async () => {
    const CONCURRENCY = 3;
    let index = 0;

    async function processNext(): Promise<void> {
      while (index < targetBookmarks.length) {
        if (state.shouldStop) break;

        const bm = targetBookmarks[index++];
        if (!bm) break;

        state.currentTweet = `${bm.authorName}: ${bm.text.slice(0, 80)}...`;

        try {
          await db
            .update(bookmarks)
            .set({ aiStatus: "processing", aiError: null })
            .where(eq(bookmarks.id, bm.id));

          // Parse media
          let mediaItems: { type: string; url: string }[] = [];
          if (bm.media) {
            try {
              mediaItems = JSON.parse(bm.media);
            } catch { /* ignore */ }
          }

          // Step 1: Optional Vision OCR
          let visionText = bm.visionText;
          if (enableVision && !visionText && mediaItems.length > 0) {
            const photo = mediaItems.find((m) => m.type === "photo" && m.url);
            if (photo) {
              if (provider === "google") {
                visionText = await extractOcrWithGemini(photo.url, activeKey, activeModel);
              } else if (provider === "openai") {
                visionText = await extractOcrWithOpenAI(photo.url, activeKey, activeModel);
              } else if (provider === "anthropic") {
                visionText = await extractOcrWithAnthropic(photo.url, activeKey, activeModel);
              } else if (provider === "openrouter") {
                visionText = await extractOcrWithOpenRouter(photo.url, activeKey, activeModel);
              }
            }
          }

          // Step 2: Categorization & Tagging
          const input: BookmarkAnalysisInput = {
            tweetId: bm.tweetId,
            text: bm.text,
            authorName: bm.authorName,
            authorHandle: bm.authorHandle,
            tweetUrl: bm.tweetUrl,
            media: mediaItems,
            visionText,
            categories: catList,
          };

          let result;
          if (provider === "google") {
            result = await analyzeWithGemini(input, activeKey, activeModel);
          } else if (provider === "openai") {
            result = await analyzeWithOpenAICompat(
              input,
              activeKey,
              "https://api.openai.com/v1",
              activeModel
            );
          } else if (provider === "anthropic") {
            result = await analyzeWithAnthropic(input, activeKey, activeModel);
          } else if (provider === "deepseek") {
            result = await analyzeWithOpenAICompat(
              input,
              activeKey,
              "https://api.deepseek.com",
              activeModel
            );
          } else {
            result = await analyzeWithOpenAICompat(
              input,
              activeKey,
              "https://openrouter.ai/api/v1",
              activeModel
            );
          }

          // Step 3: Write success to DB
          await db
            .update(bookmarks)
            .set({
              categoryId: result.categoryId,
              summary: result.summary,
              tags: JSON.stringify(result.tags),
              visionText: visionText || null,
              aiStatus: "success",
              aiError: null,
            })
            .where(eq(bookmarks.id, bm.id));

          state.succeeded++;
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : String(err);
          console.error(`[pipeline] Error analyzing bookmark ${bm.tweetId}:`, errMsg);

          await db
            .update(bookmarks)
            .set({
              aiStatus: "failed",
              aiError: errMsg,
            })
            .where(eq(bookmarks.id, bm.id));

          state.failed++;
        } finally {
          state.processed++;
        }
      }
    }

    const workers = Array.from({ length: CONCURRENCY }, () => processNext());
    await Promise.all(workers);

    state.isRunning = false;
    state.shouldStop = false;
    state.currentTweet = undefined;
  })().catch((err) => {
    console.error("[pipeline] Critical pipeline error:", err);
    state.isRunning = false;
    state.error = err instanceof Error ? err.message : String(err);
  });

  return { started: true, message: `Pipeline started for ${targetBookmarks.length} bookmarks.` };
}