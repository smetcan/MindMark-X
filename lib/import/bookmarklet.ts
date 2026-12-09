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
  const idsJson = JSON.stringify(initialIds.slice(0, 20));
  const apiOrigin = (options.apiOrigin || DEFAULT_PRODUCTION_ORIGIN).trim().replace(/\/+$/, "");
  const importToken = (options.importToken || "").trim();

  return `(() => {
  const W = window;
  const D = document;
  if (W.__X_BM_LOADED) { alert("Zaten aktif!"); return; }
  W.__X_BM_LOADED = true;

  const apiOrigin = ${JSON.stringify(apiOrigin)};
  const importToken = ${JSON.stringify(importToken)};
  const apiUrl = apiOrigin + "/api/import";
  const hdr = (j) => {
    const h = {};
    if (j) h["Content-Type"] = "application/json";
    if (importToken) h["Authorization"] = "Bearer " + importToken;
    return h;
  };

  const cap = new Map();
  const fullTextCache = new Map();
  const kn = new Set(${idsJson});
  const isX = /(^|\\.)(x|twitter)\\.com$/i.test(location.hostname);
  let sc = false;
  let iv = null;
  let sp = false;

  const isO = (x) => x && typeof x === "object";
  const str = (x) => typeof x === "string" ? x.trim() : "";
  const J = JSON;
  const nx = () => {};
  const exp = (t, u) => {
    if (!t || !Array.isArray(u) || !u.length) return t;
    let o = t;
    for (const x of u) if (str(x?.url) && str(x?.expanded_url)) o = o.split(x.url).join(x.expanded_url);
    return o;
  };

  const extractFullTextFromTweetObj = (r) => {
    const o = r?.tweet || r;
    if (!isO(o)) return null;
    const a = o.article?.article_results?.result;
    if (isO(a)) {
      const p = [];
      if (str(a.title)) p.push(str(a.title));
      const bl = a.content_state?.blocks;
      if (Array.isArray(bl) && bl.length) for (const b of bl) { if (str(b?.text)) p.push(str(b.text)); }
      else if (str(a.preview_text)) p.push(str(a.preview_text));
      const s = p.join("\\n\\n").trim();
      if (s) return { text: s, isLongForm: true };
    }
    const n = o.note_tweet?.note_tweet_results?.result || o.note_tweet;
    if (str(n?.text)) return { text: exp(str(n.text), n.entity_set?.urls), isLongForm: true };
    const raw = str(o.legacy?.full_text || o.full_text || o.text);
    return raw ? { text: exp(raw, o.legacy?.entities?.urls || o.entities?.urls), isLongForm: false } : null;
  };

  const walk = (root, maxV, maxD, fn) => {
    if (!isO(root)) return;
    const q = [[root, 0]];
    const sn = new WeakSet();
    for (let v = 0; q.length && v < maxV; ) {
      const [o, d] = q.shift();
      if (!isO(o) || sn.has(o)) continue;
      sn.add(o);
      v++;
      fn(o);
      if (d >= maxD) continue;
      if (Array.isArray(o)) {
        for (let i = 0; i < o.length && (maxD > 9 || i < 20); i++) if (isO(o[i])) q.push([o[i], d + 1]);
      } else {
        let c = 0;
        for (const k of Object.keys(o)) {
          if (maxD < 9 && (c++ >= 25 || k === "children" || k === "_owner" || k === "return")) continue;
          if (isO(o[k])) q.push([o[k], d + 1]);
        }
      }
    }
  };

  const idxGql = (r) => walk(r, 5000, 99, (n) => {
    const rid = n.rest_id || n.legacy?.id_str || n.id_str;
    if (rid && /^\\d+$/.test(rid + "")) {
      const id = rid + "";
      const ex = extractFullTextFromTweetObj(n);
      if (ex?.text) {
        const pv = fullTextCache.get(id);
        if (!pv || ex.text.length > pv.text.length || (ex.isLongForm && !pv.isLongForm)) fullTextCache.set(id, ex);
        const c = cap.get(id);
        if (c && ex.text.length > (c.text || "").length) c.text = ex.text;
      }
    }
  });

  const isGql = (u) => typeof u === "string" && (u.indexOf("/i/api/graphql/") !== -1 || u.indexOf("/graphql/") !== -1);
  const oF = W.fetch;
  const XP = XMLHttpRequest.prototype;
  const oXO = XP.open;
  const oXS = XP.send;

  W.fetch = function (...a) {
    const p = oF.apply(this, a);
    try {
      const u = typeof a[0] === "string" ? a[0] : a[0]?.url || "";
      if (isGql(u)) p.then((r) => r?.ok && r.clone().json().then(idxGql).catch(nx)).catch(nx);
    } catch (e) {}
    return p;
  };
  XP.open = function (m, u) {
    try { this.__xu = typeof u === "string" ? u : ""; } catch (e) {}
    return oXO.apply(this, arguments);
  };
  XP.send = function () {
    try {
      if (isGql(this.__xu)) {
        this.addEventListener("load", function () {
          try { if (this.responseText) idxGql(J.parse(this.responseText)); } catch (e) {}
        });
      }
    } catch (e) {}
    return oXS.apply(this, arguments);
  };

  const extractFromReactFiber = (art, tid) => {
    const gf = (el) => {
      if (!el) return null;
      const k = Object.keys(el).find((x) => !x.indexOf("__reactFiber$") || !x.indexOf("__reactInternalInstance$"));
      return k ? el[k] : null;
    };
    let f = gf(art) || gf(art.querySelector("[data-testid='tweetText']"));
    let best = null;
    for (let s = 0; f && s < 35; s++, f = f.return) {
      for (const rp of [f.memoizedProps, f.pendingProps]) {
        walk(rp, 120, 5, (o) => {
          const co = o.tweet_results?.result || o;
          const cid = co?.rest_id || co?.legacy?.id_str || co?.id_str || co?.id;
          if (cid && cid + "" === tid) {
            const ex = extractFullTextFromTweetObj(co);
            if (ex?.text && (!best || ex.text.length > best.text.length)) best = ex;
          }
        });
      }
    }
    return best;
  };

  const extractCleanDomText = (el) => {
    if (!el) return "";
    try {
      const w = (n) => {
        if (!n) return "";
        if (n.nodeType === 3) return n.nodeValue || "";
        if (n.nodeType !== 1) return "";
        const t = n.tagName?.toUpperCase() || "";
        return t === "BR" ? "\\n" : t === "IMG" ? n.getAttribute("alt") || "" : t === "A" ? (n.textContent || "").replace(/\\r?\\n/g, "") : Array.from(n.childNodes, w).join("");
      };
      const r = w(el).trim();
      if (r) return r;
    } catch (e) {}
    return (el.innerText || "").trim();
  };

  const lS = localStorage;
  try {
    const arr = J.parse(lS.getItem("__x_bm_known_ids") || "[]");
    if (Array.isArray(arr)) arr.forEach((id) => kn.add(id + ""));
  } catch (e) {}

  const P = D.createElement("div");
  P.id = "xb";
  P.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:2147483647;background:#18181b;color:#f4f4f5;padding:14px;border-radius:14px;box-shadow:0 12px 24px #000;font:12px system-ui;border:1px solid #3f3f46;width:300px";
  P.innerHTML = \`<style>#xb button{border:0;cursor:pointer;font:inherit;font-weight:600;border-radius:8px;color:#fff}#xb .b{padding:9px;width:100%}#xb .s{padding:8px;flex:1}#xb .l{background:none;color:#71717a;font-size:10px}#xb .r{display:flex;gap:8px;align-items:center}#xb .x{background:#27272a;padding:8px;border-radius:8px;margin-bottom:8px;font-size:11px}</style>
<div class="r" style="font-weight:700;margin-bottom:8px;justify-content:space-between;font-size:13px"><span>🔖 MindMark X</span><span id="xc" style="background:#3f3f46;padding:2px 9px;border-radius:99px">0 Yeni</span></div>
<div class="x"><label class="r" style="gap:6px;cursor:pointer"><input type="checkbox" id="xs" checked/><b>🎯 Eski tweette dur</b></label><div id="xr" style="color:#71717a;font-size:10px;margin:4px 0 0 18px">\${kn.size ? "Hafıza: " + kn.size : "Hafıza boş"}</div></div>
<div id="xt" class="x" style="background:#202024;color:#d4d4d8;border:1px solid #333;line-height:1.4">Hazır...</div>
<div class="r" style="flex-direction:column;align-items:stretch"><button id="x1" class="b" style="background:#2563eb">▶ Otomatik Kaydır</button><button id="x2" class="b" style="background:#4f46e5">🚀 MindMark'a Gönder</button><div class="r"><button id="x3" class="b s" style="background:#059669">📥 İndir</button><button id="x4" class="b s" style="background:#3f3f46">📋 Kopyala</button></div></div>
<div class="r" style="justify-content:space-between;margin-top:8px;padding-top:6px;border-top:1px solid #27272a"><button id="xcc" class="l">Sıfırla</button><button id="xcl" class="l">Kapat ✕</button></div>\`;
  D.body.appendChild(P);

  const arr = (x) => Array.from(x);
  const q = (e, s) => e.querySelector(s);
  const qp = (s) => q(P, s);
  const qa = (e, s) => arr(e.querySelectorAll(s));
  const cnt = qp("#xc");
  const st = qp("#xt");
  const ref = qp("#xr");
  const chk = qp("#xs");
  const scB = qp("#x1");
  const snB = qp("#x2");
  const stH = (h) => { st.innerHTML = h; };
  const nm = (v, f) => typeof v === "number" ? v : f;

  const upd = () => {
    cnt.innerText = cap.size + " Yeni";
    cnt.style.background = cap.size ? "#10b981" : "#3f3f46";
  };
  const sync = () => {
    cap.forEach((v) => kn.add(v.tweet_id));
    try {
      lS.setItem("__x_bm_known_ids", J.stringify(arr(kn).slice(0, 1000)));
      if (ref) ref.innerText = "Hafıza: " + kn.size;
    } catch (e) {}
  };
  const fmt = (imp, updC, skip) => "<b style='color:#10b981'>✅ " + imp + " aktarıldı!</b><br/>(" + (updC ? updC + " güncellendi, " : "") + skip + " atlandı)";
  const gd = () => {
    scan();
    if (cap.size) return arr(cap.values());
    alert("Henüz yeni tweet toplanmadı!");
    return null;
  };
  const stop = (msg) => {
    if (sc) { sc = false; clearInterval(iv); scB.innerText = "▶ Otomatik Kaydır"; scB.style.background = "#2563eb"; }
    if (msg) stH(msg);
  };
  const busy = (b, t) => { snB.disabled = b; snB.innerText = t || "🚀 MindMark'a Gönder"; };

  function scan() {
    let arts = qa(D, "article[data-testid='tweet']");
    if (!arts.length) arts = qa(D, "article");
    if (!arts.length) arts = qa(D, "[data-testid='tweetText']").map((e) => e.closest("article,[data-testid='cellInnerDiv']") || e.parentElement).filter(Boolean);

    for (const art of arts) {
      try {
        let u = q(art, "time")?.closest("a")?.href || "";
        if (!u) {
          for (const l of qa(art, "a[href*='/status/']")) {
            const h = l.getAttribute("href") || l.href || "";
            if (/\\/status\\/\\d+/.test(h)) { u = h.startsWith("http") ? h : "https://x.com" + h; break; }
          }
        }
        const tid = u.match(/status\\/(\\d+)/)?.[1] || "";
        if (!tid) continue;

        if (chk.checked && kn.has(tid)) {
          if (!sp) {
            sp = true;
            stop(cap.size ? "<b style='color:#10b981'>🎯 " + cap.size + " YENİ!</b><br/>Eski tweette duruldu." : "<b style='color:#60a5fa'>ℹ️ Yeni tweet yok.</b>");
          }
          return;
        }

        const te = q(art, "[data-testid='tweetText']") || q(art, "div[lang]");
        const dt = te ? extractCleanDomText(te) : "";
        const cr = fullTextCache.get(tid);
        const fr = extractFromReactFiber(art, tid);
        const so = cr && fr ? (fr.text.length >= cr.text.length ? fr : cr) : (cr || fr);
        const sm = q(art, "[data-testid='tweet-text-show-more-link']");
        const text = so?.text && (so.isLongForm || sm || so.text.length > dt.length + 15 || !dt) ? so.text : dt;

        if (cap.has(tid)) {
          const pv = cap.get(tid);
          if (text && text.length > (pv.text || "").length) pv.text = text;
          continue;
        }

        const ue = q(art, "[data-testid='User-Name']");
        let an = "Unknown";
        let ah = "@unknown";
        if (ue) {
          for (const s of qa(ue, "span")) {
            const tx = s.innerText?.trim();
            if (tx && !tx.startsWith("@")) { an = tx; break; }
          }
          ah = ue.innerText.match(/@\\w+/)?.[0] || ah;
        }
        const av = q(art, "img[src*='profile_images']");
        const md = qa(art, "img[src*='media'],img[src*='tweet_video_thumb']").map((i) => ({ type: "photo", url: i.src }));

        cap.set(tid, {
          tweet_id: tid,
          text,
          author_name: an,
          author_handle: ah,
          author_avatar: av ? av.src : null,
          tweet_url: u.split("?")[0],
          media: md
        });
        upd();
        if (!sp && !sc) stH("👀 <b>" + cap.size + " yeni</b> görüldü.");
      } catch (e) {}
    }
  }

  W.addEventListener("scroll", scan, { passive: true });
  qp("#xcl").onclick = () => {
    if (iv) clearInterval(iv);
    W.removeEventListener("scroll", scan);
    W.fetch = oF;
    XP.open = oXO;
    XP.send = oXS;
    P.remove();
    W.__X_BM_LOADED = false;
  };
  qp("#xcc").onclick = () => {
    if (confirm("Hafıza temizlensin mi?")) {
      kn.clear();
      try { lS.removeItem("__x_bm_known_ids"); } catch (e) {}
      if (ref) ref.innerText = "Hafıza boş";
      stH("🔄 Temizlendi.");
    }
  };

  scB.onclick = () => {
    if (sc) { stop("Duraklatıldı (" + cap.size + ")"); return; }
    sp = false; sc = true;
    scB.innerText = "⏸ Durdur"; scB.style.background = "#ef4444";
    st.innerText = "Taranıyor... (" + cap.size + ")";
    let stl = 0; let lst = 0;
    iv = setInterval(() => {
      scan();
      if (sp) return;
      W.scrollBy(0, 1000);
      if (D.scrollingElement) D.scrollingElement.scrollTop += 1000;
      if (cap.size === lst) { if (++stl > 6) { W.scrollBy(0, -400); stl = 0; } }
      else { stl = 0; lst = cap.size; if (sc) st.innerText = "Taranıyor: " + lst; }
    }, 700);
  };

  snB.onclick = async () => {
    const data = gd();
    if (!data) return;
    if (isX) {
      const pop = W.open(apiOrigin + "/import?bridge=1", "mindmark_import_bridge", "width=540,height=440");
      if (!pop) { stH("<b style='color:#fbbf24'>⚠️ Pop-up engellendi.</b>"); return; }
      busy(true, "⏳ Aktarılıyor...");
      stH("🔗 Köprü açıldı...");
      let sent = false; let done = false; let cw = null; let to = null;
      const clr = () => { W.removeEventListener("message", onM); if (cw) clearInterval(cw); if (to) clearTimeout(to); busy(false); };
      const onM = (ev) => {
        if (ev.origin !== apiOrigin) return;
        const m = ev.data || {};
        if (m.type === "MINDMARK_BRIDGE_READY" && !sent) {
          sent = true;
          stH("🚀 <b>" + data.length + "</b> aktarılıyor...");
          pop.postMessage({ type: "MINDMARK_IMPORT_DATA", tweets: data, importToken }, apiOrigin);
        } else if (m.type === "MINDMARK_IMPORT_RESULT") {
          done = true; clr();
          if (m.ok) { sync(); stH(fmt(nm(m.imported, data.length), m.updated || 0, m.skipped || 0)); }
          else stH("<b style='color:#f87171'>❌ Hata:</b> " + (m.error || "Bilinmeyen"));
        }
      };
      W.addEventListener("message", onM);
      cw = setInterval(() => { if (pop.closed && !done) { clr(); stH("ℹ️ Kapatıldı."); } }, 500);
      to = setTimeout(() => { if (!done) { clr(); stH("⚠️ Zaman aşımı."); } }, 60000);
      return;
    }

    busy(true, "⏳ Gönderiliyor...");
    try {
      const res = await fetch(apiUrl + "?autoStart=false", { method: "POST", headers: hdr(true), body: J.stringify(data) });
      const rd = await res.json().catch(() => ({}));
      if (res.ok) { sync(); stH(fmt(nm(rd.imported, data.length), rd.updated || 0, rd.skipped || 0)); }
      else stH("<b style='color:#f87171'>❌ Hata (" + res.status + ")</b>");
    } catch (e) {
      stH("<b style='color:#fbbf24'>⚠️ Gönderim engellendi.</b>");
    } finally {
      busy(false);
    }
  };

  qp("#x3").onclick = () => {
    const data = gd();
    if (!data) return;
    sync();
    const u = URL.createObjectURL(new Blob([J.stringify(data)], { type: "application/json" }));
    const a = D.createElement("a");
    a.href = u;
    a.download = "x_bookmarks_" + data.length + "_" + new Date().toISOString().slice(0, 10) + ".json";
    D.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
    stH("✅ <b>" + data.length + "</b> indirildi!");
  };

  qp("#x4").onclick = () => {
    const data = gd();
    if (!data) return;
    sync();
    navigator.clipboard.writeText(J.stringify(data)).then(
      () => stH("📋 <b>" + data.length + "</b> kopyalandı!"),
      () => alert("Kopyalanamadı, İndir kullanın.")
    );
  };

  if (!isX) fetch(apiUrl, { headers: hdr(false) }).then((r) => r.ok && r.json()).then((sd) => {
    if (Array.isArray(sd?.recentIds)) {
      sd.recentIds.forEach((id) => kn.add(id + ""));
      if (ref && kn.size) ref.innerText = "Hafıza: " + kn.size;
    }
  }).catch(nx);

  scan();
  if (!sp && !cap.size) st.innerText = "Hazır. Kaydırın veya Otomatik Kaydır'a basın.";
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
