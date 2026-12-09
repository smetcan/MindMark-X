"use client";

import { useState, useRef, useEffect } from "react";
import { Upload, FileJson, CheckCircle2, Bookmark, Copy, Check, ArrowRight, ExternalLink, ClipboardPaste, Eye, EyeOff, KeyRound, AlertTriangle, Loader2 } from "lucide-react";
import { buildBookmarkletScript, getBookmarkletHref, DEFAULT_PRODUCTION_ORIGIN } from "@/lib/import/bookmarklet";
import Link from "next/link";
import { useDialog } from "@/components/dialog-provider";

export default function ImportPage() {
  const { showAlert } = useDialog();
  const [activeTab, setActiveTab] = useState<"file" | "bookmarklet" | "console">("bookmarklet");
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{
    imported: number;
    updated?: number;
    skipped: number;
    total: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [bmCopied, setBmCopied] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [apiOrigin, setApiOrigin] = useState<string>(DEFAULT_PRODUCTION_ORIGIN);
  const [importToken, setImportToken] = useState<string>("");
  const [hasServerToken, setHasServerToken] = useState<boolean>(false);
  const [showToken, setShowToken] = useState<boolean>(false);
  const [bridgeStatus, setBridgeStatus] = useState<"idle" | "waiting" | "importing" | "done" | "error">("idle");
  const [bridgeMessage, setBridgeMessage] = useState<string>("");
  const [isBridgePopup, setIsBridgePopup] = useState<boolean>(false);

  const bookmarkletRef = useRef<HTMLAnchorElement>(null);

  const fetchRecentIds = async () => {
    try {
      const res = await fetch("/api/import");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.recentIds)) {
          setRecentIds(data.recentIds);
        }
      }
    } catch {}
  };

  const fetchBookmarkletConfig = async () => {
    try {
      const res = await fetch("/api/bookmarklet-config");
      if (res.ok) {
        const data = await res.json();
        if (data.defaultOrigin) {
          setApiOrigin(data.defaultOrigin);
        } else if (typeof window !== "undefined" && window.location.protocol === "https:") {
          setApiOrigin(window.location.origin);
        }
        if (typeof data.importToken === "string" && data.importToken) {
          setImportToken(data.importToken);
        }
        setHasServerToken(Boolean(data.hasServerToken));
      }
    } catch {}
  };

  useEffect(() => {
    fetchRecentIds();
    fetchBookmarkletConfig();
  }, []);

  useEffect(() => {
    const ALLOWED_BRIDGE_ORIGINS = new Set(["https://x.com", "https://twitter.com"]);
    const isBridge = new URLSearchParams(window.location.search).get("bridge") === "1";
    setIsBridgePopup(isBridge);

    let receivedPayload = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;

    const handleBridgeMessage = async (event: MessageEvent) => {
      if (!ALLOWED_BRIDGE_ORIGINS.has(event.origin)) return;
      const payload = event.data;
      if (!payload || payload.type !== "MINDMARK_IMPORT_DATA" || !Array.isArray(payload.tweets)) {
        return;
      }
      if (receivedPayload) return;
      receivedPayload = true;

      setBridgeStatus("importing");
      setBridgeMessage(`${payload.tweets.length} yer imi sunucuya kaydediliyor...`);

      const replyToOpener = (result: Record<string, unknown>) => {
        try {
          const targetWindow = event.source as Window | null;
          targetWindow?.postMessage(result, event.origin);
        } catch {}
      };

      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (typeof payload.importToken === "string" && payload.importToken.trim()) {
          headers["Authorization"] = `Bearer ${payload.importToken.trim()}`;
        }

        const res = await fetch("/api/import?autoStart=false", {
          method: "POST",
          headers,
          body: JSON.stringify(payload.tweets),
        });
        const resJson = await res.json().catch(() => ({}));

        if (!res.ok) {
          const errMsg = resJson?.error || `HTTP ${res.status}`;
          setBridgeStatus("error");
          setBridgeMessage(errMsg);
          replyToOpener({ type: "MINDMARK_IMPORT_RESULT", ok: false, error: errMsg });
          return;
        }

        setUploadResult(resJson);
        fetchRecentIds();
        setBridgeStatus("done");
        const updatedPart = resJson.updated ? `, ${resJson.updated} güncellendi` : "";
        setBridgeMessage(
          `${resJson.imported} yeni yer imi aktarıldı (${resJson.skipped} mükerrer atlandı${updatedPart}).`
        );
        replyToOpener({
          type: "MINDMARK_IMPORT_RESULT",
          ok: true,
          imported: resJson.imported,
          updated: resJson.updated,
          skipped: resJson.skipped,
          total: resJson.total,
        });

        if (isBridge) {
          closeTimer = setTimeout(() => {
            window.close();
          }, 2000);
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Aktarım başarısız oldu.";
        setBridgeStatus("error");
        setBridgeMessage(errMsg);
        replyToOpener({ type: "MINDMARK_IMPORT_RESULT", ok: false, error: errMsg });
      }
    };

    window.addEventListener("message", handleBridgeMessage);

    if (isBridge && window.opener) {
      setBridgeStatus("waiting");
      setBridgeMessage("X.com bookmarklet bağlantısı bekleniyor...");
      try {
        window.opener.postMessage({ type: "MINDMARK_BRIDGE_READY" }, "*");
      } catch {}
      retryTimer = setTimeout(() => {
        if (!receivedPayload && window.opener) {
          try {
            window.opener.postMessage({ type: "MINDMARK_BRIDGE_READY" }, "*");
          } catch {}
        }
      }, 400);
    }

    return () => {
      window.removeEventListener("message", handleBridgeMessage);
      if (retryTimer) clearTimeout(retryTimer);
      if (closeTimer) clearTimeout(closeTimer);
    };
  }, []);

  const bookmarkletHref = getBookmarkletHref(recentIds, { apiOrigin, importToken });
  const consoleScript = buildBookmarkletScript(recentIds, { apiOrigin, importToken }).trim();

  useEffect(() => {
    if (bookmarkletRef.current) {
      bookmarkletRef.current.setAttribute("href", bookmarkletHref);
    }
  }, [bookmarkletHref, activeTab]);

  const handleCopyBookmarklet = () => {
    navigator.clipboard.writeText(bookmarkletHref);
    setBmCopied(true);
    setTimeout(() => setBmCopied(false), 2000);
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setUploadResult(null);

    try {
      const text = await file.text();
      let data: any;

      // Handle Twitter archive format which starts with window.YTD.like.part0 = [ ... ]
      if (text.includes("window.YTD")) {
        const jsonStart = text.indexOf("[");
        if (jsonStart !== -1) {
          data = JSON.parse(text.slice(jsonStart));
        } else {
          throw new Error("Twitter arşiv dosyası formatı anlaşılamadı.");
        }
      } else {
        data = JSON.parse(text);
      }

      const res = await fetch("/api/import?autoStart=false", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const resJson = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "İçe Aktarma Hatası",
          message: resJson.error || "İçe aktarma başarısız oldu.",
          variant: "error",
        });
      } else {
        setUploadResult(resJson);
        fetchRecentIds();
      }
    } catch (err) {
      await showAlert({
        title: "Dosya Okuma Hatası",
        message: "Dosya okuma veya JSON parse hatası: " + (err instanceof Error ? err.message : String(err)),
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handlePasteFromClipboard = async () => {
    setUploading(true);
    setUploadResult(null);

    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        await showAlert({
          title: "Pano Boş",
          message: "Panoda kopyalanmış veri bulunamadı! Lütfen X üzerinde bookmarklet'ten '📋 Kopyala' butonuna basın.",
          variant: "warning",
        });
        return;
      }

      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        await showAlert({
          title: "Geçersiz Format",
          message: "Panodaki içerik geçerli bir tweet JSON listesi değil. Lütfen bookmarklet'ten '📋 Kopyala' butonunu kullandığınızdan emin olun.",
          variant: "warning",
        });
        return;
      }

      const res = await fetch("/api/import?autoStart=false", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const resJson = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "İçe Aktarma Hatası",
          message: resJson.error || "İçe aktarma başarısız oldu.",
          variant: "error",
        });
      } else {
        setUploadResult(resJson);
        fetchRecentIds();
      }
    } catch (err) {
      await showAlert({
        title: "Pano Hatası",
        message: "Panodan okuma hatası: " + (err instanceof Error ? err.message : String(err)),
        variant: "error",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCopyConsole = () => {
    navigator.clipboard.writeText(consoleScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto w-full">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-100 flex items-center gap-2.5">
          <Upload className="text-blue-500" size={26} />
          Yer İmlerini İçe Aktar
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          X (Twitter) yer imlerinizi dosya yükleyerek, panodan yapıştırarak veya tarayıcı bookmarklet ile uygulamaya aktarın.
        </p>
      </div>

      {/* postMessage Bridge Status Banner */}
      {bridgeStatus !== "idle" && (
        <div
          className={`mb-6 p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            bridgeStatus === "done"
              ? "bg-emerald-950/30 border-emerald-800/60 text-emerald-200"
              : bridgeStatus === "error"
              ? "bg-red-950/30 border-red-800/60 text-red-200"
              : "bg-indigo-950/30 border-indigo-800/60 text-indigo-200"
          }`}
        >
          <div className="flex items-center gap-3">
            {bridgeStatus === "done" ? (
              <CheckCircle2 size={20} className="text-emerald-400 shrink-0" />
            ) : bridgeStatus === "error" ? (
              <AlertTriangle size={20} className="text-red-400 shrink-0" />
            ) : (
              <Loader2 size={20} className="text-indigo-400 animate-spin shrink-0" />
            )}
            <div>
              <p className="text-sm font-semibold">
                {bridgeStatus === "done"
                  ? "X.com Köprü Aktarımı Tamamlandı"
                  : bridgeStatus === "error"
                  ? "X.com Köprü Aktarım Hatası"
                  : "X.com Doğrudan Aktarım Köprüsü"}
              </p>
              <p className="text-xs opacity-85 mt-0.5">{bridgeMessage}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {bridgeStatus === "done" && (
              <Link
                href="/pipeline"
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium transition-colors"
              >
                Şimdi Analiz Et <ArrowRight size={13} />
              </Link>
            )}
            {isBridgePopup && (
              <button
                type="button"
                onClick={() => window.close()}
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-medium transition-colors"
              >
                Pencereyi Kapat
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-zinc-800 gap-6 mb-8">
        <button
          onClick={() => setActiveTab("file")}
          className={`pb-3 text-sm font-medium transition-all relative ${
            activeTab === "file" ? "text-blue-400" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          📁 Dosya Yükleme / Pano
          {activeTab === "file" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("bookmarklet")}
          className={`pb-3 text-sm font-medium transition-all relative ${
            activeTab === "bookmarklet" ? "text-blue-400" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          🔖 Tarayıcı Butonu (Bookmarklet)
          {activeTab === "bookmarklet" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("console")}
          className={`pb-3 text-sm font-medium transition-all relative ${
            activeTab === "console" ? "text-blue-400" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          💻 Konsol Betiği
          {activeTab === "console" && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
          )}
        </button>
      </div>

      {/* Tab 1: File Dropzone & Clipboard Paste */}
      {activeTab === "file" && (
        <div className="space-y-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files[0];
              if (file) handleFileUpload(file);
            }}
            className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all ${
              dragOver
                ? "border-blue-500 bg-blue-500/10"
                : "border-zinc-800 hover:border-zinc-700 bg-zinc-900/40"
            }`}
          >
            <input
              type="file"
              id="file-input"
              accept=".json,.js"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />

            <div className="w-14 h-14 rounded-2xl bg-zinc-800 flex items-center justify-center mx-auto mb-4 text-zinc-300 shadow-inner">
              <FileJson size={28} />
            </div>

            <h3 className="text-base font-semibold text-zinc-200 mb-1">
              Dosyanızı buraya sürükleyin veya panodan yapıştırın
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto mb-6">
              Bookmarklet çıktısı, Siftly <code>bookmarks.json</code> veya Twitter Arşiv (<code>bookmarks.js</code> / <code>like.js</code>) formatları desteklenir.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <label
                htmlFor="file-input"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-xl text-xs font-medium cursor-pointer transition-colors shadow"
              >
                {uploading ? "İçe Aktarılıyor..." : "Dosya Seç (.json, .js)"}
              </label>

              <button
                type="button"
                onClick={handlePasteFromClipboard}
                disabled={uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-medium cursor-pointer transition-colors shadow"
              >
                <ClipboardPaste size={14} />
                {uploading ? "İçe Aktarılıyor..." : "📋 Panodan Yapıştır & Aktar"}
              </button>
            </div>
          </div>

          {/* Success card */}
          {uploadResult && (
            <div className="p-5 rounded-2xl bg-emerald-950/20 border border-emerald-900/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 size={24} className="text-emerald-400 shrink-0" />
                <div>
                  <h4 className="font-semibold text-zinc-100 text-sm">İçe Aktarma Başarılı!</h4>
                  <p className="text-xs text-emerald-300/80 mt-0.5">
                    {uploadResult.imported} yeni yer imi eklendi
                    {uploadResult.updated ? `, ${uploadResult.updated} güncellendi` : ""}. ({uploadResult.skipped} mükerrer atlandı).
                  </p>
                </div>
              </div>

              <Link
                href="/pipeline"
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-medium transition-colors"
              >
                Şimdi Analiz Et <ArrowRight size={14} />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Bookmarklet */}
      {activeTab === "bookmarklet" && (
        <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
          <div>
            <h3 className="text-base font-semibold text-zinc-100 mb-1">Tek Tıkla Yeni Yer İmlerini Çekin</h3>
            <p className="text-xs text-zinc-400">
              Bu mini aracı tarayıcınızın yer imleri çubuğuna ekleyin. X yer imleri sayfasında çalıştırdığınızda eski tweete gelene kadar kaydırıp otomatik durur.
            </p>
          </div>

          {/* Production Origin & Bearer Token Configuration */}
          <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                <KeyRound size={14} className="text-indigo-400" />
                Prodüksiyon Origin & Bearer Token
              </span>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  hasServerToken
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    : "bg-zinc-800 text-zinc-400 border-zinc-700"
                }`}
              >
                {hasServerToken ? "Sunucudan yüklendi" : "Manuel / Opsiyonel"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="bm-origin" className="text-[11px] text-zinc-400">
                    Hedef MindMark Origin
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setApiOrigin(DEFAULT_PRODUCTION_ORIGIN)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-colors"
                    >
                      Prod
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== "undefined") {
                          setApiOrigin(window.location.origin);
                        }
                      }}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-colors"
                    >
                      Mevcut Origin
                    </button>
                  </div>
                </div>
                <input
                  id="bm-origin"
                  type="url"
                  value={apiOrigin}
                  onChange={(e) => setApiOrigin(e.target.value)}
                  placeholder="https://mindmark.yapaykit.com"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
                />
              </div>

              <div>
                <label htmlFor="bm-token" className="block text-[11px] text-zinc-400 mb-1">
                  Bearer Token (MINDMARK_IMPORT_TOKEN)
                </label>
                <div className="relative">
                  <input
                    id="bm-token"
                    type={showToken ? "text" : "password"}
                    value={importToken}
                    onChange={(e) => setImportToken(e.target.value)}
                    placeholder="MINDMARK_IMPORT_TOKEN"
                    className="w-full pl-3 pr-9 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? "Tokeni gizle" : "Tokeni göster"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-zinc-500">
              Oluşturulan bookmarklet kişisel Bearer token&apos;ınızı içerir; başkalarıyla paylaşmayın.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Method A: Drag & Drop */}
            <div className="p-5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col items-center justify-between text-center gap-3">
              <div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  Yöntem A: Sürükle & Bırak
                </span>
                <p className="text-xs text-zinc-400 mt-2">
                  Aşağıdaki butonu tarayıcınızın <strong>Yer İmleri Çubuğuna</strong> sürükleyin:
                </p>
              </div>

              <a
                ref={(el) => {
                  bookmarkletRef.current = el;
                  if (el) el.setAttribute("href", bookmarkletHref);
                }}
                draggable={true}
                onClick={(e) => {
                  e.preventDefault();
                  void showAlert({
                    title: "Yer İmleri Çubuğuna Sürükleyin",
                    message:
                      "Bu butona doğrudan tıklamak yerine, tarayıcınızın Yer İmleri (Favoriler) çubuğuna sürükleyip bırakın veya yanındaki 'Yer İmi Kodunu Kopyala' seçeneğini kullanın!",
                    variant: "info",
                  });
                }}
                className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-blue-500/20 cursor-grab active:cursor-grabbing select-none transition-colors"
              >
                <Bookmark size={16} className="pointer-events-none" /> 🔖 X Bookmarks Aktar
              </a>

              <p className="text-[11px] text-zinc-500">
                Yer İmleri Çubuğu görünmüyorsa: <kbd className="px-1.5 py-0.5 bg-zinc-800 border border-zinc-700 rounded text-zinc-300">Ctrl + Shift + B</kbd>
              </p>
            </div>

            {/* Method B: Manual Bookmark (Most reliable) */}
            <div className="p-5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 flex flex-col items-center justify-between text-center gap-3">
              <div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Yöntem B: Kodu Kopyala (En Güvenilir)
                </span>
                <p className="text-xs text-zinc-400 mt-2">
                  Tarayıcınız sürüklemeye izin vermiyorsa kodu kopyalayıp yer imi olarak kaydedin:
                </p>
              </div>

              <button
                type="button"
                onClick={handleCopyBookmarklet}
                className="inline-flex items-center gap-2 px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 rounded-xl text-sm font-semibold shadow transition-colors"
              >
                {bmCopied ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                {bmCopied ? "Kod Kopyalandı!" : "Yer İmi Kodunu Kopyala"}
              </button>

              <p className="text-[11px] text-zinc-500 text-left w-full pl-2">
                Yer imleri çubuğuna sağ tıkla → <strong>Yer imi ekle</strong> → URL kısmına yapıştır.
              </p>
            </div>
          </div>

          {/* Steps */}
          <div className="p-5 rounded-xl bg-zinc-950/40 border border-zinc-800/60 space-y-3">
            <h4 className="font-semibold text-xs text-zinc-300 uppercase tracking-wider flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Nasıl Kullanılır?
            </h4>
            <ol className="space-y-2 text-xs text-zinc-400 list-decimal list-inside leading-relaxed">
              <li>Yukarıdaki iki yöntemden biriyle butonu tarayıcınızın yer imleri çubuğuna ekleyin.</li>
              <li>
                X'te yer imlerinize (geçmişinize) gidin:{" "}
                <a
                  href="https://x.com/i/history"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 underline font-medium"
                >
                  x.com/i/history <ExternalLink size={12} />
                </a>{" "}
                <span className="text-zinc-500">(veya eski arayüzde x.com/i/bookmarks)</span>
              </li>
              <li>Sayfa açıkken yer imleri çubuğundaki <strong>🔖 X Bookmarks Aktar</strong> butonuna tıklayın.</li>
              <li>Açılan panelde <strong>"🎯 Eski tweette dur"</strong> seçeneği aktiftir. <strong>"▶ Otomatik Kaydır"</strong> butonuna basın.</li>
              <li>Sayfadaki yeni tweetler taranıp daha önce aktarılmış eski tweete gelindiği anda tarama otomatik durdurulur.</li>
              <li>Toplanan yeni tweetleri uygulamaya aktarmak için üç yöntemden birini seçin:
                <ul className="list-disc list-inside ml-4 mt-1 space-y-1 text-zinc-300">
                  <li><strong>🚀 MindMark&apos;a Gönder (Tek Tık):</strong> Yapılandırılan prodüksiyon origin ve Bearer token ile doğrudan <code>/api/import</code> ucuna aktarır.</li>
                  <li><strong>📋 Panoya Kopyala:</strong> Butona basın, ardından MindMark X sayfasında <strong>&quot;📋 Panodan Yapıştır &amp; Aktar&quot;</strong> butonuna tıklayın.</li>
                  <li><strong>📥 JSON İndir:</strong> Tek tıkla <code>.json</code> dosyasını indirip bu sayfadaki sürükle-bırak alanına bırakın.</li>
                </ul>
              </li>
            </ol>
            <div className="pt-2 text-[11px] text-blue-400/90 bg-blue-500/10 border border-blue-500/20 p-2.5 rounded-lg flex items-center gap-2">
              <span>🎯</span> <span><strong>Akıllı Artımlı Durdurma:</strong> Durdurma hafızasındaki sayı, yeni bulunan tweetleri değil; durma referansı olarak tutulan eski tweetleri ifade eder. Zaten kayıtlı bir tweete rastlandığı anda tarama durur; böylece tüm geçmişi taramak yerine sadece yeni eklenenler saniyeler içinde alınır.</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Console Script */}
      {activeTab === "console" && (
        <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-zinc-100 mb-1">Geliştirici Konsolu Betiği</h3>
              <p className="text-xs text-zinc-400">
                x.com/i/history sayfasında F12 geliştirici konsoluna yapıştırarak aynı işlemi çalıştırabilirsiniz.
              </p>
            </div>
            <button
              onClick={handleCopyConsole}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg text-xs font-medium transition-colors"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              {copied ? "Kopyalandı!" : "Betiği Kopyala"}
            </button>
          </div>

          <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400 font-mono overflow-x-auto max-h-80">
            {consoleScript}
          </pre>
        </div>
      )}
    </div>
  );
}