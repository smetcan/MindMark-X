import { cleanRawOutput, parseAndResolveAnalysis } from "../lib/ai/sanitizer";
import { parseTweetData } from "../lib/import/parser";
import { buildImportCorsHeaders, isAllowedImportOrigin } from "../lib/import/cors";
import { buildBookmarkletScript, getBookmarkletHref } from "../lib/import/bookmarklet";
import {
  maskApiKey,
  parseProfilesFromConfig,
  resolveActiveAiConfig,
} from "../lib/ai/profiles";
import { db } from "../lib/db";
import { bookmarks, categories } from "../lib/db/schema";
import { eq } from "drizzle-orm";

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

async function runVerification() {
  console.log("=== 1. Testing Sanitizer & Robust Dual-Key Matching ===");

  const sampleCategories = [
    { id: "dev-tools", name: "Yazılım & Mühendislik", description: "Yazılım araçları" },
    { id: "ai-ml", name: "Yapay Zeka & ML", description: "AI modelleri" },
    { id: "general", name: "Genel", description: "Genel içerik" },
  ];

  // Test 1: DeepSeek-R1 with <think> tag + markdown codeblocks
  const r1Output = `
<think>
User is asking for categorization. Let's look at categories: [dev-tools, ai-ml].
The tweet is about React 19 and Next.js. So it must be dev-tools.
</think>
\`\`\`json
{
  "category_id": "Yazılım & Mühendislik",
  "category_name": "Yazılım & Mühendislik",
  "confidence": 0.95,
  "summary": "React 19 Server Actions kullanım rehberi.",
  "tags": ["react", "#nextjs", "frontend", "server-actions", "twitter"]
}
\`\`\`
`;

  const parsedR1 = parseAndResolveAnalysis(r1Output, sampleCategories);
  console.log("R1 Resolved Category ID:", parsedR1.categoryId); // should resolve to 'dev-tools' even though model gave name!
  console.log("R1 Resolved Tags:", parsedR1.tags); // should strip # and 'twitter'
  console.assert(parsedR1.categoryId === "dev-tools", "Category resolution failed for name -> slug!");
  console.assert(!parsedR1.tags.includes("twitter"), "Stopword 'twitter' was not filtered!");
  console.assert(parsedR1.tags.includes("nextjs"), "Hash tag '#' was not stripped!");

  console.log("\n=== 2. Testing Ingestion Parser ===");

  // Mock tweet with X new core schema (author in core.user_results.result.core)
  const mockTweets = [
    {
      id: "190000000000000001",
      full_text: "Exploring Next.js 15 and Drizzle ORM on Windows!",
      core: {
        user_results: {
          result: {
            core: {
              name: "Tech Explorer",
              screen_name: "techexplorer",
            },
            avatar: {
              image_url: "https://pbs.twimg.com/avatar.jpg",
            },
          },
        },
      },
      media: [{ type: "photo", url: "https://pbs.twimg.com/media1.jpg" }],
      created_at: "2026-09-10T12:00:00Z",
    },
    // Duplicate tweet
    {
      id_str: "190000000000000001",
      text: "Duplicate tweet",
    },
  ];

  const parsedTweets = parseTweetData(mockTweets);
  console.log("Parsed count (should deduplicate to 1):", parsedTweets.length);
  console.assert(parsedTweets.length === 1, "Deduplication failed in parser!");
  console.assert(parsedTweets[0].authorName === "Tech Explorer", "Author name extraction failed from core!");
  console.assert(parsedTweets[0].authorHandle === "@techexplorer", "Author handle extraction failed from core!");

  // Mock Note Tweet (>280 chars) & X Article
  const longFormTweets = [
    {
      rest_id: "190000000000000002",
      legacy: {
        id_str: "190000000000000002",
        full_text: "Kısa kesilmiş önizleme... https://t.co/short1",
      },
      note_tweet: {
        note_tweet_results: {
          result: {
            text: "Bu çok uzun bir Note Tweet metnidir ve tamamının eksiksiz alınması gerekir: https://t.co/short1",
            entity_set: {
              urls: [
                {
                  url: "https://t.co/short1",
                  expanded_url: "https://example.com/full-guide",
                },
              ],
            },
          },
        },
      },
    },
    {
      rest_id: "190000000000000003",
      text: "Article preview...",
      article: {
        article_results: {
          result: {
            title: "X Makale Başlığı",
            content_state: {
              blocks: [
                { text: "Birinci paragraf içeriği." },
                { text: "İkinci paragraf içeriği." },
              ],
            },
          },
        },
      },
    },
  ];
  const parsedLongForm = parseTweetData(longFormTweets);
  assert(parsedLongForm.length === 2, "Expected 2 long-form tweets parsed");
  assert(
    parsedLongForm[0].text.includes("Bu çok uzun bir Note Tweet metnidir") &&
      parsedLongForm[0].text.includes("https://example.com/full-guide") &&
      !parsedLongForm[0].text.includes("https://t.co/short1"),
    "Note tweet full text or URL expansion failed!"
  );
  assert(
    parsedLongForm[1].text.includes("X Makale Başlığı") &&
      parsedLongForm[1].text.includes("Birinci paragraf içeriği.") &&
      parsedLongForm[1].text.includes("İkinci paragraf içeriği."),
    "X Article extraction failed!"
  );

  console.log("\n=== 3. Testing Database Insert & Deduplication ===");
  // Clean up any test bookmark first
  await db.delete(bookmarks).where(eq(bookmarks.tweetId, parsedTweets[0].tweetId));

  const insertRes1 = await db.insert(bookmarks).values(parsedTweets[0]).onConflictDoNothing();
  console.log("First insert affected rows:", insertRes1.rowsAffected);
  console.assert(insertRes1.rowsAffected === 1, "Insert failed!");

  // Try duplicate insert
  const insertRes2 = await db.insert(bookmarks).values(parsedTweets[0]).onConflictDoNothing();
  console.log("Duplicate insert affected rows (should be 0):", insertRes2.rowsAffected);
  console.assert(insertRes2.rowsAffected === 0, "Duplicate was not ignored!");

  console.log("\n=== 4. Testing /api/import CORS & Bookmarklet Generator ===");
  const allowedOrigins = [
    "https://x.com",
    "https://twitter.com",
    "https://mindmark.yapaykit.com",
  ];
  for (const origin of allowedOrigins) {
    assert(isAllowedImportOrigin(origin), `Expected origin to be allowed: ${origin}`);
    const headers = buildImportCorsHeaders(origin);
    assert(headers["Access-Control-Allow-Origin"] === origin, `CORS origin mismatch for ${origin}`);
    assert(
      headers["Access-Control-Allow-Headers"]?.includes("Authorization") ?? false,
      "Authorization header missing from Access-Control-Allow-Headers"
    );
    assert(headers["Vary"] === "Origin", "Vary: Origin header missing");
  }

  for (const blockedOrigin of ["https://evil.com", null] as const) {
    assert(!isAllowedImportOrigin(blockedOrigin), `Expected origin to be rejected: ${String(blockedOrigin)}`);
    const headers = buildImportCorsHeaders(blockedOrigin);
    assert(!("Access-Control-Allow-Origin" in headers), "Disallowed origin should not get Allow-Origin");
    assert(headers["Vary"] === "Origin", "Vary: Origin missing on disallowed origin");
  }

  const rawScript = buildBookmarkletScript(["12345"], {
    apiOrigin: "https://mindmark.yapaykit.com/",
    importToken: "test-token-abc",
  });
  assert(rawScript.includes('"https://mindmark.yapaykit.com"'), "Normalized apiOrigin missing in raw script");
  assert(rawScript.includes('"Bearer " + importToken'), "Bearer token header missing in raw script");
  assert(rawScript.includes("MINDMARK_BRIDGE_READY"), "Bridge READY event missing in raw script");
  assert(rawScript.includes("MINDMARK_IMPORT_DATA"), "Bridge DATA event missing in raw script");
  assert(rawScript.includes("MINDMARK_IMPORT_RESULT"), "Bridge RESULT event missing in raw script");
  assert(rawScript.includes("/import?bridge=1"), "Bridge URL missing in raw script");
  assert(rawScript.includes("fullTextCache"), "fullTextCache missing in raw script");
  assert(rawScript.includes("extractFullTextFromTweetObj"), "extractFullTextFromTweetObj missing in raw script");
  assert(rawScript.includes("extractFromReactFiber"), "extractFromReactFiber missing in raw script");
  assert(rawScript.includes("extractCleanDomText"), "extractCleanDomText missing in raw script");

  const href = getBookmarkletHref(["12345"], {
    apiOrigin: "https://mindmark.yapaykit.com/",
    importToken: "test-token-abc",
  });
  assert(href.startsWith("javascript:"), "Bookmarklet href must start with javascript:");
  const jsBody = href.slice("javascript:".length);
  new Function(jsBody);
  assert(jsBody.includes("https://mindmark.yapaykit.com"), "Minified bookmarklet missing origin");
  assert(jsBody.includes("test-token-abc"), "Minified bookmarklet missing token");
  assert(jsBody.includes("MINDMARK_BRIDGE_READY"), "Minified bookmarklet missing bridge ready event");
  assert(jsBody.includes("MINDMARK_IMPORT_DATA"), "Minified bookmarklet missing bridge data event");
  assert(jsBody.includes("MINDMARK_IMPORT_RESULT"), "Minified bookmarklet missing bridge result event");
  assert(jsBody.includes("/import?bridge=1"), "Minified bookmarklet missing bridge URL");

  const realisticIds = Array.from({ length: 20 }, (_, i) => String(1900000000000000000 + i));
  const realisticHref = getBookmarkletHref(realisticIds, {
    apiOrigin: "https://mindmark.yapaykit.com",
    importToken: "t".repeat(64),
  });
  console.log("Realistic 20-ID bookmarklet length:", realisticHref.length);
  assert(
    realisticHref.length < 13000,
    `Bookmarklet href exceeded 13000 bytes (${realisticHref.length}); browser drag-and-drop may fail`
  );
  new Function(realisticHref.slice("javascript:".length));
  console.log("CORS allowlist & Bookmarklet syntax/token/bridge checks passed!");

  console.log("\n=== 5. Testing Multi-Profile AI Configuration ===");
  const maskedLong = maskApiKey("AIzaSyD1234567890ABCD");
  assert(maskedLong.startsWith("AIzaSy") && maskedLong.endsWith("ABCD"), "Long key mask prefix/suffix mismatch");
  assert(!maskedLong.includes("1234567890"), "Long key mask leaked middle characters");
  const maskedShort = maskApiKey("sk-12345");
  assert(maskedShort.endsWith("45") && !maskedShort.includes("123"), "Short key mask leaked characters");

  const migrated = parseProfilesFromConfig({
    active_provider: "google",
    google_api_key: "AIzaLegacyTestKey",
    google_model: "gemini-2.5-pro",
  });
  assert(migrated.profiles.length === 1, "Legacy auto-migration failed");
  assert(migrated.profiles[0].id === "legacy-google", "Legacy profile ID mismatch");
  assert(migrated.profiles[0].model === "gemini-2.5-pro", "Legacy model migration mismatch");
  assert(migrated.activeProfileId === "legacy-google", "Legacy activeProfileId mismatch");

  const multiProfiles = [
    {
      id: "prof-flash",
      provider: "google",
      model: "gemini-2.5-flash",
      apiKey: "AIzaFlashKey12345",
      createdAt: "2026-12-09T10:00:00Z",
    },
    {
      id: "prof-pro",
      provider: "google",
      model: "gemini-2.5-pro",
      apiKey: "AIzaProKey67890",
      createdAt: "2026-12-09T10:05:00Z",
    },
  ];
  const resolvedPro = resolveActiveAiConfig({
    ai_profiles: JSON.stringify(multiProfiles),
    active_profile_id: "prof-pro",
    active_provider: "google",
  });
  assert(resolvedPro.profileId === "prof-pro", "Multi-profile active ID mismatch");
  assert(resolvedPro.model === "gemini-2.5-pro", "Multi-profile model selection mismatch");
  assert(resolvedPro.apiKey === "AIzaProKey67890", "Multi-profile API key selection mismatch");
  console.log("Multi-profile AI configuration & masking checks passed!");

  console.log("\n ALL AUTOMATED VERIFICATIONS PASSED SUCCESSFULLY!");
}

runVerification().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});