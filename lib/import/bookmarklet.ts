export const DEFAULT_PRODUCTION_ORIGIN = "https://mindmark.yapaykit.com";

export interface BookmarkletOptions {
  apiOrigin?: string;
  importToken?: string;
}

// Helper to build bookmarklet script with optional embedded recent tweet IDs, production origin, and Bearer token
export function buildBookmarkletScript(
  initialIds: string[] = [],
  options: BookmarkletOptions = {}
): string {
  const idsJson = JSON.stringify(initialIds.slice(0, 50));
  const apiOrigin = (options.apiOrigin || DEFAULT_PRODUCTION_ORIGIN).trim().replace(/\/+$/, "");
  const importToken = (options.importToken || "").trim();

  return `(() => {
  if (window.__X_BM_LOADED) {
    alert("X Bookmark yakalayıcı zaten aktif!");
    return;
  }
  window.__X_BM_LOADED = true;

  const apiOrigin = ${JSON.stringify(apiOrigin)};
  const importToken = ${JSON.stringify(importToken)};
  const apiUrl = apiOrigin + "/api/import";
  const getAuthHeaders = (includeJson) => {
    const headers = {};
    if (includeJson) headers["Content-Type"] = "application/json";
    if (importToken) headers["Authorization"] = "Bearer " + importToken;
    return headers;
  };

  const captured = new Map();
  const fullTextCache = new Map();
  const knownIds = new Set(${idsJson});
  const isXHost = /(^|\\.)(x|twitter)\\.com$/i.test(location.hostname);
  let scrolling = false;
  let scrollInterval = null;
  let smartStopTriggered = false;

  const expandEntityUrls = (text, urls) => {
    if (!text || !Array.isArray(urls) || urls.length === 0) return text;
    let out = text;
    for (const u of urls) {
      if (u && typeof u.url === "string" && u.url && typeof u.expanded_url === "string" && u.expanded_url) {
        out = out.split(u.url).join(u.expanded_url);
      }
    }
    return out;
  };

  const extractFullTextFromTweetObj = (rawObj) => {
    const obj = (rawObj && rawObj.tweet) ? rawObj.tweet : rawObj;
    if (!obj || typeof obj !== "object") return null;

    const art = obj.article && obj.article.article_results && obj.article.article_results.result;
    if (art && typeof art === "object") {
      const parts = [];
      if (typeof art.title === "string" && art.title.trim()) parts.push(art.title.trim());
      const blocks = art.content_state && Array.isArray(art.content_state.blocks) ? art.content_state.blocks : null;
      if (blocks && blocks.length > 0) {
        for (const b of blocks) {
          if (b && typeof b.text === "string" && b.text.trim()) parts.push(b.text.trim());
        }
      } else if (typeof art.preview_text === "string" && art.preview_text.trim()) {
        parts.push(art.preview_text.trim());
      }
      const artText = parts.join("\\n\\n").trim();
      if (artText) return { text: artText, isLongForm: true };
    }

    const nt = (obj.note_tweet && obj.note_tweet.note_tweet_results && obj.note_tweet.note_tweet_results.result) || obj.note_tweet;
    if (nt && typeof nt.text === "string" && nt.text.trim()) {
      const ntUrls = nt.entity_set && nt.entity_set.urls;
      return { text: expandEntityUrls(nt.text.trim(), ntUrls), isLongForm: true };
    }

    const rawText = (obj.legacy && obj.legacy.full_text) || obj.full_text || obj.text;
    if (typeof rawText === "string" && rawText.trim()) {
      const stdUrls = (obj.legacy && obj.legacy.entities && obj.legacy.entities.urls) || (obj.entities && obj.entities.urls);
      return { text: expandEntityUrls(rawText.trim(), stdUrls), isLongForm: false };
    }

    return null;
  };

  const indexGraphqlPayload = (root) => {
    if (!root || typeof root !== "object") return;
    const stack = [root];
    const seen = new WeakSet();
    let visited = 0;
    while (stack.length > 0 && visited < 5000) {
      const node = stack.pop();
      if (!node || typeof node !== "object" || seen.has(node)) continue;
      seen.add(node);
      visited++;
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          if (node[i] && typeof node[i] === "object") stack.push(node[i]);
        }
        continue;
      }
      const rawId = node.rest_id || (node.legacy && node.legacy.id_str) || node.id_str;
      if (rawId && /^\\d+$/.test(String(rawId))) {
        const id = String(rawId);
        const extracted = extractFullTextFromTweetObj(node);
        if (extracted && extracted.text) {
          const prev = fullTextCache.get(id);
          if (!prev || extracted.text.length > prev.text.length || (extracted.isLongForm && !prev.isLongForm)) {
            fullTextCache.set(id, extracted);
          }
          if (captured.has(id)) {
            const existing = captured.get(id);
            if (extracted.text.length > (existing.text || "").length) {
              existing.text = extracted.text;
            }
          }
        }
      }
      const keys = Object.keys(node);
      for (let i = 0; i < keys.length; i++) {
        const val = node[keys[i]];
        if (val && typeof val === "object") stack.push(val);
      }
    }
  };

  const isGraphqlUrl = (url) => typeof url === "string" && (url.indexOf("/i/api/graphql/") !== -1 || url.indexOf("/graphql/") !== -1);
  const origFetch = window.fetch;
  const origXhrOpen = XMLHttpRequest.prototype.open;
  const origXhrSend = XMLHttpRequest.prototype.send;

  window.fetch = function (...args) {
    const p = origFetch.apply(this, args);
    try {
      const req = args[0];
      const url = typeof req === "string" ? req : (req && req.url ? req.url : "");
      if (isGraphqlUrl(url)) {
        p.then((res) => {
          if (res && res.ok) {
            res.clone().json().then(indexGraphqlPayload).catch(() => {});
          }
        }).catch(() => {});
      }
    } catch (e) {}
    return p;
  };

  XMLHttpRequest.prototype.open = function (method, url) {
    try { this.__x_bm_url = typeof url === "string" ? url : ""; } catch (e) {}
    return origXhrOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function () {
    try {
      if (isGraphqlUrl(this.__x_bm_url)) {
        this.addEventListener("load", function () {
          try {
            if (typeof this.responseText === "string" && this.responseText) {
              indexGraphqlPayload(JSON.parse(this.responseText));
            }
          } catch (e) {}
        });
      }
    } catch (e) {}
    return origXhrSend.apply(this, arguments);
  };

  const getFiberFromEl = (el) => {
    if (!el) return null;
    const keys = Object.keys(el);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf("__reactFiber$") === 0 || keys[i].indexOf("__reactInternalInstance$") === 0) {
        return el[keys[i]];
      }
    }
    return null;
  };

  const extractFromReactFiber = (article, targetTweetId) => {
    const textEl = article.querySelector("[data-testid='tweetText']");
    let fiber = getFiberFromEl(article) || getFiberFromEl(textEl);
    let best = null;
    let steps = 0;
    while (fiber && steps < 35) {
      steps++;
      const candidates = [fiber.memoizedProps, fiber.pendingProps];
      for (let c = 0; c < candidates.length; c++) {
        const rootProp = candidates[c];
        if (!rootProp || typeof rootProp !== "object") continue;
        const queue = [{ obj: rootProp, depth: 0 }];
        const seen = new WeakSet();
        let visited = 0;
        while (queue.length > 0 && visited < 120) {
          const cur = queue.shift();
          const obj = cur.obj;
          if (!obj || typeof obj !== "object" || seen.has(obj)) continue;
          seen.add(obj);
          visited++;
          const candidateObj = (obj.tweet_results && obj.tweet_results.result) ? obj.tweet_results.result : obj;
          const cid = candidateObj && (candidateObj.rest_id || (candidateObj.legacy && candidateObj.legacy.id_str) || candidateObj.id_str || candidateObj.id);
          if (cid && String(cid) === targetTweetId) {
            const extracted = extractFullTextFromTweetObj(candidateObj);
            if (extracted && extracted.text && (!best || extracted.text.length > best.text.length)) {
              best = extracted;
            }
          }
          if (cur.depth >= 5) continue;
          if (Array.isArray(obj)) {
            for (let i = 0; i < obj.length && i < 20; i++) {
              if (obj[i] && typeof obj[i] === "object") queue.push({ obj: obj[i], depth: cur.depth + 1 });
            }
          } else {
            const keys = Object.keys(obj);
            for (let i = 0; i < keys.length && i < 25; i++) {
              const k = keys[i];
              if (k === "children" || k === "_owner" || k === "return") continue;
              const val = obj[k];
              if (val && typeof val === "object") queue.push({ obj: val, depth: cur.depth + 1 });
            }
          }
        }
      }
      fiber = fiber.return;
    }
    return best;
  };

  const extractCleanDomText = (el) => {
    if (!el) return "";
    try {
      const walk = (node) => {
        if (!node) return "";
        if (node.nodeType === 3) return node.nodeValue || "";
        if (node.nodeType !== 1) return "";
        const tag = node.tagName ? node.tagName.toUpperCase() : "";
        if (tag === "BR") return "\\n";
        if (tag === "IMG") return node.getAttribute("alt") || "";
        if (tag === "A") return (node.textContent || "").replace(/\\r?\\n/g, "");
        let out = "";
        const children = node.childNodes;
        for (let i = 0; i < children.length; i++) {
          out += walk(children[i]);
        }
        return out;
      };
      const res = walk(el).trim();
      if (res) return res;
    } catch (e) {}
    return (el.innerText || "").trim();
  };

  // Load known IDs from localStorage cache on x.com
  try {
    const cached = localStorage.getItem("__x_bm_known_ids");
    if (cached) {
      const arr = JSON.parse(cached);
      if (Array.isArray(arr)) arr.forEach(id => knownIds.add(String(id)));
    }
  } catch (e) {}

  /* Floating UI Widget */
  const panel = document.createElement("div");
  panel.id = "__x_bm_panel";
  panel.style.position = "fixed";
  panel.style.bottom = "24px";
  panel.style.right = "24px";
  panel.style.zIndex = "2147483647";
  panel.style.backgroundColor = "#18181b";
  panel.style.color = "#f4f4f5";
  panel.style.padding = "16px";
  panel.style.borderRadius = "14px";
  panel.style.boxShadow = "0 20px 25px -5px rgba(0,0,0,0.6), 0 8px 10px -6px rgba(0,0,0,0.6)";
  panel.style.fontFamily = "system-ui, -apple-system, sans-serif";
  panel.style.fontSize = "13px";
  panel.style.border = "1px solid #3f3f46";
  panel.style.width = "320px";

  panel.innerHTML = \`
    <div style="font-weight: 700; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center;">
      <span style="display: flex; align-items: center; gap: 6px;">🔖 MindMark X</span>
      <span id="x-bm-count" style="background: #3f3f46; color: white; padding: 3px 10px; border-radius: 9999px; font-size: 12px; font-weight: 700;">0 Yeni</span>
    </div>

    <!-- Smart Incremental Stop Toggle -->
    <div style="margin-bottom: 10px; background: #27272a; padding: 8px 10px; border-radius: 8px; font-size: 11px;">
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; user-select: none;">
          <input type="checkbox" id="x-bm-smart-stop" checked style="cursor: pointer; accent-color: #3b82f6;" />
          <span style="font-weight: 600; color: #e4e4e7;">🎯 Eski tweette dur</span>
        </label>
      </div>
      <div id="x-bm-ref-info" style="color: #71717a; font-size: 10px; margin-top: 4px; margin-left: 18px;">
        \${knownIds.size > 0 ? ("Durdurma hafızası: " + knownIds.size + " eski tweet kayıtlı") : "Durdurma hafızası boş (tümü taranır)"}
      </div>
    </div>

    <div style="font-size: 11px; color: #d4d4d8; margin-bottom: 12px; line-height: 1.4; background: #202024; padding: 10px; border-radius: 8px; border: 1px solid #333;" id="x-bm-status">
      Hazır. Tweetler kontrol ediliyor...
    </div>

    <div style="display: flex; flex-direction: column; gap: 8px;">
      <button id="x-bm-scroll-btn" style="padding: 9px 12px; background: #2563eb; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px;">
        ▶ Otomatik Kaydır
      </button>
      <button id="x-bm-send-btn" style="padding: 9px 12px; background: #4f46e5; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px;">
        🚀 MindMark'a Gönder
      </button>
      <div style="display: flex; gap: 8px;">
        <button id="x-bm-dl-btn" style="flex: 1; padding: 8px 10px; background: #059669; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px;">
          📥 JSON İndir
        </button>
        <button id="x-bm-copy-btn" style="flex: 1; padding: 8px 10px; background: #3f3f46; color: #f4f4f5; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px;">
          📋 Panoya Kopyala
        </button>
      </div>
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 6px; border-top: 1px solid #27272a;">
      <button id="x-bm-clear-cache-btn" style="background: transparent; color: #71717a; border: none; cursor: pointer; font-size: 10px; text-decoration: underline;">
        Hafızayı Sıfırla
      </button>
      <button id="x-bm-close-btn" style="background: transparent; color: #71717a; border: none; cursor: pointer; font-size: 11px;">
        Kapat ✕
      </button>
    </div>
  \`;
  document.body.appendChild(panel);

  const countEl = panel.querySelector("#x-bm-count");
  const statusEl = panel.querySelector("#x-bm-status");
  const refInfo = panel.querySelector("#x-bm-ref-info");
  const smartStopCheckbox = panel.querySelector("#x-bm-smart-stop");
  const scrollBtn = panel.querySelector("#x-bm-scroll-btn");
  const sendBtn = panel.querySelector("#x-bm-send-btn");
  const dlBtn = panel.querySelector("#x-bm-dl-btn");
  const copyBtn = panel.querySelector("#x-bm-copy-btn");
  const clearCacheBtn = panel.querySelector("#x-bm-clear-cache-btn");
  const closeBtn = panel.querySelector("#x-bm-close-btn");

  const updateCountBadge = () => {
    countEl.innerText = captured.size + " Yeni";
    countEl.style.background = captured.size > 0 ? "#10b981" : "#3f3f46";
  };

  const syncCache = () => {
    const data = Array.from(captured.values());
    data.forEach(item => knownIds.add(item.tweet_id));
    try {
      localStorage.setItem("__x_bm_known_ids", JSON.stringify(Array.from(knownIds).slice(0, 1000)));
      if (refInfo) refInfo.innerText = "Durdurma hafızası: " + knownIds.size + " eski tweet kayıtlı";
    } catch (e) {}
  };

  const cleanup = () => {
    if (scrollInterval) clearInterval(scrollInterval);
    window.removeEventListener("scroll", captureVisible);
    window.fetch = origFetch;
    XMLHttpRequest.prototype.open = origXhrOpen;
    XMLHttpRequest.prototype.send = origXhrSend;
    panel.remove();
    window.__X_BM_LOADED = false;
  };
  closeBtn.onclick = cleanup;

  clearCacheBtn.onclick = () => {
    if (confirm("Durdurma hafızası temizlensin mi? (Bir sonraki taramada tüm tweetler taranır)")) {
      knownIds.clear();
      try { localStorage.removeItem("__x_bm_known_ids"); } catch (e) {}
      if (refInfo) refInfo.innerText = "Durdurma hafızası boş (tümü taranır)";
      statusEl.innerHTML = "🔄 Hafıza temizlendi. Artık tüm tweetler taranabilir.";
    }
  };

  function stopScrolling(reasonMsg) {
    if (scrolling) {
      scrolling = false;
      clearInterval(scrollInterval);
      scrollBtn.innerText = "▶ Otomatik Kaydır";
      scrollBtn.style.background = "#2563eb";
    }
    if (reasonMsg) {
      statusEl.innerHTML = reasonMsg;
    }
  }

  function captureVisible() {
    let articles = Array.from(document.querySelectorAll("article[data-testid='tweet'], article[role='article']"));
    if (articles.length === 0) {
      articles = Array.from(document.querySelectorAll("article"));
    }
    if (articles.length === 0) {
      const textEls = document.querySelectorAll("[data-testid='tweetText']");
      articles = Array.from(textEls).map(el => el.closest("article") || el.closest("[data-testid='cellInnerDiv']") || el.parentElement).filter(Boolean);
    }

    for (const article of articles) {
      try {
        let tweetUrl = "";
        let tweetId = "";

        const timeEl = article.querySelector("time");
        if (timeEl) {
          const timeLink = timeEl.closest("a");
          if (timeLink && timeLink.href) tweetUrl = timeLink.href;
        }

        if (!tweetUrl) {
          const links = article.querySelectorAll("a[href*='/status/']");
          for (const l of links) {
            const href = l.getAttribute("href") || l.href || "";
            if (/\\/status\\/\\d+/.test(href)) {
              tweetUrl = href.startsWith("http") ? href : ("https://x.com" + href);
              break;
            }
          }
        }

        if (tweetUrl) {
          const m = tweetUrl.match(/status\\/(\\d+)/);
          if (m) tweetId = m[1];
        }

        if (!tweetId) continue;

        // Smart Stop Check: If we encountered an already imported tweet!
        if (smartStopCheckbox.checked && knownIds.has(tweetId)) {
          if (!smartStopTriggered) {
            smartStopTriggered = true;
            stopScrolling();
            if (captured.size > 0) {
              statusEl.innerHTML = "<span style='color: #10b981; font-weight: 700;'>🎯 " + captured.size + " YENİ tweet yakalandı!</span><br/>Daha önce aktarılmış eski tweete ulaşıldı ve duruldu. Doğrudan gönderebilir, indirebilir veya panoya kopyalayabilirsiniz.";
            } else {
              statusEl.innerHTML = "<span style='color: #60a5fa; font-weight: 700;'>ℹ️ Yeni tweet yok.</span><br/>Görünen ilk tweet zaten daha önce aktarılmış. Tümü için 'Eski tweette dur' işaretini kaldırın.";
            }
          }
          return;
        }

        const textEl = article.querySelector("[data-testid='tweetText']") || article.querySelector("div[lang]");
        const domText = textEl ? extractCleanDomText(textEl) : "";
        const cached = fullTextCache.get(tweetId);
        const fiberRes = extractFromReactFiber(article, tweetId);
        let structured = null;
        if (cached && fiberRes) {
          structured = fiberRes.text.length >= cached.text.length ? fiberRes : cached;
        } else {
          structured = cached || fiberRes;
        }
        const hasShowMore = Boolean(article.querySelector("[data-testid='tweet-text-show-more-link']"));
        const text = (structured && structured.text && (structured.isLongForm || hasShowMore || structured.text.length > domText.length + 15 || !domText))
          ? structured.text
          : domText;

        if (captured.has(tweetId)) {
          const prevItem = captured.get(tweetId);
          if (text && text.length > (prevItem.text || "").length) {
            prevItem.text = text;
          }
          continue;
        }

        const userEl = article.querySelector("[data-testid='User-Name']");
        let authorName = "Unknown";
        let authorHandle = "@unknown";
        if (userEl) {
          const spans = userEl.querySelectorAll("span");
          for (const span of spans) {
            const txt = span.innerText?.trim();
            if (txt && !txt.startsWith("@")) {
              authorName = txt;
              break;
            }
          }
          const handleMatch = userEl.innerText.match(/@\\w+/);
          if (handleMatch) authorHandle = handleMatch[0];
        }

        const avatarImg = article.querySelector("img[src*='profile_images']");
        const authorAvatar = avatarImg ? avatarImg.src : null;

        const mediaImgs = article.querySelectorAll("img[src*='media'], img[src*='tweet_video_thumb']");
        const media = Array.from(mediaImgs).map(img => ({ type: "photo", url: img.src }));

        captured.set(tweetId, {
          tweet_id: tweetId,
          text,
          author_name: authorName,
          author_handle: authorHandle,
          author_avatar: authorAvatar,
          tweet_url: tweetUrl.split("?")[0],
          media
        });

        updateCountBadge();
        if (!smartStopTriggered && !scrolling) {
          statusEl.innerHTML = "👀 <b>" + captured.size + " yeni tweet</b> görüldü. Sayfayı kaydırın veya '▶ Otomatik Kaydır' butonuna basın.";
        }
      } catch (e) {}
    }
  }

  // Real-time listener for any user scrolling
  window.addEventListener("scroll", captureVisible, { passive: true });

  scrollBtn.onclick = () => {
    if (scrolling) {
      stopScrolling("Duraklatıldı. (" + captured.size + " yeni tweet)");
    } else {
      smartStopTriggered = false;
      scrolling = true;
      scrollBtn.innerText = "⏸ Durdur";
      scrollBtn.style.background = "#ef4444";
      statusEl.innerText = "Yeni tweetler taranıyor... (" + captured.size + " bulundu)";
      let stalls = 0;
      let lastCount = 0;

      scrollInterval = setInterval(() => {
        captureVisible();
        if (smartStopTriggered) return;

        window.scrollBy(0, 1000);
        if (document.scrollingElement) document.scrollingElement.scrollTop += 1000;

        if (captured.size === lastCount) {
          stalls++;
          if (stalls > 6) {
            window.scrollBy(0, -400);
            stalls = 0;
          }
        } else {
          stalls = 0;
          lastCount = captured.size;
          if (scrolling) {
            statusEl.innerText = "Taranıyor: " + captured.size + " yeni tweet bulundu...";
          }
        }
      }, 700);
    }
  };

  // Send to MindMark X (uses window.open + postMessage bridge on x.com to bypass CSP connect-src)
  sendBtn.onclick = async () => {
    captureVisible();
    if (captured.size === 0) {
      alert("Henüz yeni yer imi toplanmadı! Lütfen sayfayı aşağı kaydırın veya ▶ Otomatik Kaydır butonuna basın.");
      return;
    }

    const data = Array.from(captured.values());

    if (isXHost) {
      const popup = window.open(
        apiOrigin + "/import?bridge=1",
        "mindmark_import_bridge",
        "width=540,height=440"
      );
      if (!popup) {
        statusEl.innerHTML = "<span style='color: #fbbf24; font-weight: 700;'>⚠️ Açılır pencere (pop-up) engellendi.</span><br/>Tarayıcıda x.com için pop-up izni verin veya '📋 Panoya Kopyala' kullanın.";
        return;
      }

      sendBtn.disabled = true;
      sendBtn.innerText = "⏳ Aktarılıyor...";
      statusEl.innerHTML = "🔗 MindMark penceresi açıldı, bağlantı kuruluyor...";

      let sent = false;
      let finished = false;
      let closeWatcher = null;
      let timeoutId = null;

      const cleanupBridge = () => {
        window.removeEventListener("message", onBridgeMessage);
        if (closeWatcher) clearInterval(closeWatcher);
        if (timeoutId) clearTimeout(timeoutId);
        sendBtn.disabled = false;
        sendBtn.innerText = "🚀 MindMark'a Gönder";
      };

      const onBridgeMessage = (ev) => {
        if (ev.origin !== apiOrigin) return;
        const msg = ev.data || {};
        if (msg.type === "MINDMARK_BRIDGE_READY" && !sent) {
          sent = true;
          statusEl.innerHTML = "🚀 <b>" + data.length + " yer imi</b> MindMark'a aktarılıyor...";
          popup.postMessage({ type: "MINDMARK_IMPORT_DATA", tweets: data, importToken }, apiOrigin);
        } else if (msg.type === "MINDMARK_IMPORT_RESULT") {
          finished = true;
          cleanupBridge();
          if (msg.ok) {
            syncCache();
            const importedCount = typeof msg.imported === "number" ? msg.imported : data.length;
            const updatedCount = typeof msg.updated === "number" ? msg.updated : 0;
            const skippedCount = typeof msg.skipped === "number" ? msg.skipped : 0;
            const detailParts = [];
            if (updatedCount > 0) detailParts.push(updatedCount + " güncellendi");
            detailParts.push(skippedCount + " mükerrer atlandı");
            statusEl.innerHTML = "<span style='color: #10b981; font-weight: 700;'>✅ " + importedCount + " yeni yer imi aktarıldı!</span><br/>(" + detailParts.join(", ") + ") → " + apiOrigin;
          } else {
            statusEl.innerHTML = "<span style='color: #f87171; font-weight: 700;'>❌ Aktarım hatası:</span> " + (msg.error || "Bilinmeyen hata");
          }
        }
      };

      window.addEventListener("message", onBridgeMessage);
      closeWatcher = setInterval(() => {
        if (popup.closed && !finished) {
          cleanupBridge();
          statusEl.innerHTML = "ℹ️ MindMark penceresi tamamlanmadan kapatıldı. Tekrar deneyebilir veya '📋 Panoya Kopyala' kullanabilirsiniz.";
        }
      }, 500);
      timeoutId = setTimeout(() => {
        if (!finished) {
          cleanupBridge();
          statusEl.innerHTML = "⚠️ MindMark köprüsü zaman aşımına uğradı. YapayKit oturumunuzun açık olduğundan emin olup tekrar deneyin veya '📋 Panoya Kopyala' kullanın.";
        }
      }, 60000);
      return;
    }

    sendBtn.disabled = true;
    sendBtn.innerText = "⏳ Gönderiliyor...";

    try {
      const res = await fetch(apiUrl + "?autoStart=false", {
        method: "POST",
        headers: getAuthHeaders(true),
        body: JSON.stringify(data)
      });
      const resData = await res.json().catch(() => ({}));

      if (res.ok) {
        syncCache();
        const importedCount = typeof resData.imported === "number" ? resData.imported : data.length;
        const updatedCount = typeof resData.updated === "number" ? resData.updated : 0;
        const skippedCount = typeof resData.skipped === "number" ? resData.skipped : 0;
        const detailParts = [];
        if (updatedCount > 0) detailParts.push(updatedCount + " güncellendi");
        detailParts.push(skippedCount + " mükerrer atlandı");
        statusEl.innerHTML = "<span style='color: #10b981; font-weight: 700;'>✅ " + importedCount + " yeni yer imi aktarıldı!</span><br/>(" + detailParts.join(", ") + ") → " + apiOrigin;
      } else if (res.status === 401 || res.status === 403) {
        statusEl.innerHTML = "<span style='color: #f87171; font-weight: 700;'>🔒 Yetkilendirme hatası (" + res.status + ")</span><br/>MindMark /import sayfasından geçerli Bearer token ile bookmarklet'i yenileyin.";
      } else {
        const errMsg = resData && resData.error ? resData.error : ("HTTP " + res.status);
        statusEl.innerHTML = "<span style='color: #f87171; font-weight: 700;'>❌ Gönderim başarısız:</span> " + errMsg;
      }
    } catch (err) {
      statusEl.innerHTML = "<span style='color: #fbbf24; font-weight: 700;'>⚠️ Doğrudan gönderim engellendi (CSP/Ağ).</span><br/>Yedek olarak '📋 Panoya Kopyala' veya '📥 JSON İndir' kullanabilirsiniz.";
    } finally {
      sendBtn.disabled = false;
      sendBtn.innerText = "🚀 MindMark'a Gönder";
    }
  };

  // Download JSON directly to computer
  dlBtn.onclick = () => {
    captureVisible();
    if (captured.size === 0) {
      alert("Henüz yeni yer imi toplanmadı! Lütfen sayfayı aşağı kaydırın veya ▶ Otomatik Kaydır butonuna basın.");
      return;
    }

    const data = Array.from(captured.values());
    syncCache();

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "x_bookmarks_yeni_" + data.length + "adet_" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    statusEl.innerHTML = "✅ <b>" + data.length + " yeni yer imi</b> indirildi!<br/>MindMark X /import sayfasına yükleyebilirsiniz.";
  };

  // Copy JSON directly to clipboard
  copyBtn.onclick = async () => {
    captureVisible();
    if (captured.size === 0) {
      alert("Henüz yeni yer imi toplanmadı!");
      return;
    }

    const data = Array.from(captured.values());
    syncCache();

    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      statusEl.innerHTML = "📋 <b>" + data.length + " yeni yer imi</b> panoya kopyalandı!<br/>MindMark X sayfasında 'Panodan Yapıştır' butonuna basabilirsiniz.";
    } catch (err) {
      alert("Panoya kopyalanamadı, '📥 JSON İndir' butonunu kullanabilirsiniz.");
    }
  };

  // Non-blocking background sync of known IDs (skip on x.com where CSP connect-src blocks third-party fetch)
  if (!isXHost) {
    (async () => {
      try {
        const res = await fetch(apiUrl, {
          method: "GET",
          headers: getAuthHeaders(false)
        });
        if (!res.ok) return;
        const syncData = await res.json().catch(() => null);
        if (syncData && Array.isArray(syncData.recentIds)) {
          syncData.recentIds.forEach(id => knownIds.add(String(id)));
          if (refInfo && knownIds.size > 0) {
            refInfo.innerText = "Durdurma hafızası: " + knownIds.size + " eski tweet kayıtlı";
          }
        }
      } catch (e) {}
    })();
  }

  // Run initial scan on visible viewport
  captureVisible();
  if (!smartStopTriggered && captured.size === 0) {
    statusEl.innerText = "Hazır. Sayfayı kaydırın veya '▶ Otomatik Kaydır' butonuna basın.";
  }
})();`;
}

export const BOOKMARKLET_RAW_SCRIPT = buildBookmarkletScript();

// Build minified bookmarklet representation dynamically from RAW script
function minifyJs(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\/|([^:\\]|^)\/\/.*$/gm, "$1") // remove comments without breaking https:// URLs
    .replace(/\s+/g, " ") // collapse whitespace
    .replace(/\s*([=+\-*/%&|!<>?:;,{}()[\]])\s*/g, "$1") // remove spaces around operators
    .trim();
}

export const BOOKMARKLET_MINIFIED = minifyJs(BOOKMARKLET_RAW_SCRIPT);

export function getBookmarkletHref(
  initialIds: string[] = [],
  options: BookmarkletOptions = {}
): string {
  if (initialIds.length > 0 || options.apiOrigin || options.importToken) {
    return `javascript:${minifyJs(buildBookmarkletScript(initialIds, options))}`;
  }
  return `javascript:${BOOKMARKLET_MINIFIED}`;
}
