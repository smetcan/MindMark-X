import { NewBookmark } from "../db/schema";
import crypto from "crypto";

function expandEntityUrls(text: string, urls: unknown): string {
  if (!text || !Array.isArray(urls) || urls.length === 0) return text;
  let out = text;
  for (const u of urls) {
    if (
      u &&
      typeof u === "object" &&
      typeof (u as Record<string, unknown>).url === "string" &&
      (u as Record<string, string>).url &&
      typeof (u as Record<string, unknown>).expanded_url === "string" &&
      (u as Record<string, string>).expanded_url
    ) {
      const rec = u as Record<string, string>;
      out = out.split(rec.url).join(rec.expanded_url);
    }
  }
  return out;
}

function extractFullTweetText(t: Record<string, any>): string {
  // 1. X Article
  const article = t.article?.article_results?.result;
  if (article && typeof article === "object") {
    const parts: string[] = [];
    if (typeof article.title === "string" && article.title.trim()) {
      parts.push(article.title.trim());
    }
    const blocks = Array.isArray(article.content_state?.blocks)
      ? article.content_state.blocks
      : null;
    if (blocks && blocks.length > 0) {
      for (const b of blocks) {
        if (b && typeof b.text === "string" && b.text.trim()) {
          parts.push(b.text.trim());
        }
      }
    } else if (typeof article.preview_text === "string" && article.preview_text.trim()) {
      parts.push(article.preview_text.trim());
    }
    const articleText = parts.join("\n\n").trim();
    if (articleText) return articleText;
  }

  // 2. Note Tweet (>280 chars long-form)
  const noteTweet = t.note_tweet?.note_tweet_results?.result || t.note_tweet;
  if (noteTweet && typeof noteTweet.text === "string" && noteTweet.text.trim()) {
    return expandEntityUrls(noteTweet.text.trim(), noteTweet.entity_set?.urls);
  }

  // 3. Standard Tweet
  const rawText = t.full_text || t.text || t.legacy?.full_text || t.legacy?.text;
  if (typeof rawText === "string" && rawText.trim()) {
    const stdUrls = t.legacy?.entities?.urls || t.entities?.urls;
    return expandEntityUrls(rawText.trim(), stdUrls);
  }

  return "";
}

export function parseTweetData(rawInput: unknown): NewBookmark[] {
  let items: unknown[] = [];

  if (Array.isArray(rawInput)) {
    items = rawInput;
  } else if (typeof rawInput === "object" && rawInput !== null) {
    const obj = rawInput as Record<string, unknown>;
    // Check for common wrappers like { bookmarks: [...] } or { data: [...] }
    if (Array.isArray(obj.bookmarks)) {
      items = obj.bookmarks;
    } else if (Array.isArray(obj.data)) {
      items = obj.data;
    } else if (Array.isArray(obj.tweets)) {
      items = obj.tweets;
    } else {
      items = [obj];
    }
  }

  const normalized: NewBookmark[] = [];
  const seenIds = new Set<string>();

  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, any>;

    // Handle Twitter Archive wrapper: { tweet: { ... } }
    const t = raw.tweet || raw;

    // 1. Tweet ID
    const tweetId = String(
      t.id_str || t.id || t.tweet_id || t.tweetId || t.rest_id || ""
    ).trim();

    if (!tweetId || seenIds.has(tweetId)) continue;
    seenIds.add(tweetId);

    // 2. Tweet Text
    const text = extractFullTweetText(t);

    // 3. Author info (Resolving both legacy and new X core schema)
    let authorName = "Unknown";
    let authorHandle = "@unknown";
    let authorAvatar: string | undefined;

    // Check direct fields
    if (t.author_name || t.authorName) {
      authorName = String(t.author_name || t.authorName);
    }
    if (t.author_handle || t.authorHandle) {
      authorHandle = String(t.author_handle || t.authorHandle);
    }
    if (t.author_avatar || t.authorAvatar) {
      authorAvatar = String(t.author_avatar || t.authorAvatar);
    }

    // Check user object or core.user_results
    const userRes = t.core?.user_results?.result || t.user_results?.result || t.user;
    if (userRes) {
      const uLegacy = userRes.legacy || {};
      const uCore = userRes.core || {};

      authorName = String(uCore.name || uLegacy.name || userRes.name || authorName);
      const screenName = String(
        uCore.screen_name || uLegacy.screen_name || userRes.screen_name || ""
      );
      if (screenName) {
        authorHandle = screenName.startsWith("@") ? screenName : `@${screenName}`;
      }

      authorAvatar =
        userRes.avatar?.image_url ||
        uLegacy.profile_image_url_https ||
        userRes.profile_image_url_https ||
        authorAvatar;
    }

    // 4. Tweet URL
    const cleanHandle = authorHandle.replace(/^@/, "");
    const tweetUrl = String(
      t.url ||
      t.tweet_url ||
      t.tweetUrl ||
      (cleanHandle && tweetId ? `https://x.com/${cleanHandle}/status/${tweetId}` : `https://x.com/i/status/${tweetId}`)
    );

    // 5. Media extraction
    const mediaList: { type: string; url: string }[] = [];

    // Check direct media array
    if (Array.isArray(t.media)) {
      for (const m of t.media) {
        if (typeof m === "string") {
          mediaList.push({ type: "photo", url: m });
        } else if (m && typeof m === "object") {
          mediaList.push({
            type: m.type || "photo",
            url: m.url || m.media_url_https || "",
          });
        }
      }
    } else {
      // Check legacy entities.media or extended_entities.media
      const entitiesMedia = t.extended_entities?.media || t.legacy?.extended_entities?.media || t.entities?.media || [];
      if (Array.isArray(entitiesMedia)) {
        for (const m of entitiesMedia) {
          mediaList.push({
            type: m.type || "photo",
            url: m.media_url_https || m.url || "",
          });
        }
      }
    }

    // 6. Created date
    let createdAt: Date | undefined;
    const dateRaw = t.created_at || t.createdAt || t.legacy?.created_at;
    if (dateRaw) {
      const d = new Date(dateRaw);
      if (!isNaN(d.getTime())) createdAt = d;
    }

    normalized.push({
      id: crypto.randomUUID(),
      tweetId,
      text: text || "Media / Link Bookmark",
      authorName,
      authorHandle,
      authorAvatar: authorAvatar || null,
      tweetUrl,
      createdAt: createdAt || new Date(),
      importedAt: new Date(),
      media: mediaList.length > 0 ? JSON.stringify(mediaList) : null,
      summary: null,
      tags: null,
      categoryId: null,
      visionText: null,
      aiStatus: "pending",
      aiError: null,
    });
  }

  return normalized;
}