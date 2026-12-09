"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  Info,
  KeyRound,
  Loader2,
  Terminal,
  Upload,
} from "lucide-react";
import {
  DEFAULT_PRODUCTION_ORIGIN,
  buildBookmarkletScript,
  getBookmarkletHref,
} from "@/lib/import/bookmarklet";
import Link from "next/link";
import { useDialog } from "@/components/dialog-provider";
import { Kbd, PageHeader, SectionPanel, StatusDot } from "@/components/ui/primitives";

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
  const [bridgeStatus, setBridgeStatus] = useState<
    "idle" | "waiting" | "importing" | "done" | "error"
  >("idle");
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
    } catch {
      /* ignore */
    }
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
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void fetchRecentIds();
    void fetchBookmarkletConfig();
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
        } catch {
          /* ignore */
        }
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
        void fetchRecentIds();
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
      } catch {
        /* ignore */
      }
      retryTimer = setTimeout(() => {
        if (!receivedPayload && window.opener) {
          try {
            window.opener.postMessage({ type: "MINDMARK_BRIDGE_READY" }, "*");
          } catch {
            /* ignore */
          }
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
      let data: unknown;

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
        void fetchRecentIds();
      }
    } catch (err) {
      await showAlert({
        title: "Dosya Okuma Hatası",
        message:
          "Dosya okuma veya JSON parse hatası: " +
          (err instanceof Error ? err.message : String(err)),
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
          message:
            "Panoda kopyalanmış veri bulunamadı. Lütfen X üzerinde bookmarklet panelinden 'Kopyala' butonuna basın.",
          variant: "warning",
        });
        return;
      }

      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        await showAlert({
          title: "Geçersiz Format",
          message:
            "Panodaki içerik geçerli bir tweet JSON listesi değil. Lütfen bookmarklet panelinden 'Kopyala' butonunu kullandığınızdan emin olun.",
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
        void fetchRecentIds();
      }
    } catch (err) {
      await showAlert({
        title: "Pano Hatası",
        message:
          "Panodan okuma hatası: " + (err instanceof Error ? err.message : String(err)),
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
    <div className="p-5 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
      <PageHeader
        title="İçe Aktar"
        description="X (Twitter) yer imlerinizi dosya yükleyerek, panodan yapıştırarak veya tarayıcı bookmarklet ile uygulamaya aktarın."
      />

      {/* postMessage Bridge Status Banner */}
      {bridgeStatus !== "idle" && (
        <div
          className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
            bridgeStatus === "done"
              ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-200"
              : bridgeStatus === "error"
              ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-200"
              : "bg-white dark:bg-zinc-900/70 border-slate-200/80 dark:border-zinc-800 text-slate-900 dark:text-zinc-100"
          }`}
        >
          <div className="flex items-center gap-3">
            {bridgeStatus === "done" ? (
              <CheckCircle2
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                strokeWidth={1.5}
              />
            ) : bridgeStatus === "error" ? (
              <AlertTriangle
                className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0"
                strokeWidth={1.5}
              />
            ) : (
              <Loader2
                className="h-4 w-4 text-slate-500 dark:text-zinc-400 animate-spin shrink-0"
                strokeWidth={1.5}
              />
            )}
            <div>
              <p className="text-[13px] font-medium">
                {bridgeStatus === "done"
                  ? "X.com Köprü Aktarımı Tamamlandı"
                  : bridgeStatus === "error"
                  ? "X.com Köprü Aktarım Hatası"
                  : "X.com Doğrudan Aktarım Köprüsü"}
              </p>
              <p className="text-xs opacity-80 mt-0.5">{bridgeMessage}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {bridgeStatus === "done" && (
              <Link
                href="/pipeline"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors"
              >
                <span>Şimdi Analiz Et</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            )}
            {isBridgePopup && (
              <button
                type="button"
                onClick={() => window.close()}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 text-xs font-medium transition-colors cursor-pointer"
              >
                Pencereyi Kapat
              </button>
            )}
          </div>
        </div>
      )}

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="İçe aktarma yöntemleri"
        className="inline-flex flex-wrap items-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-950 p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "bookmarklet"}
          onClick={() => setActiveTab("bookmarklet")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            activeTab === "bookmarklet"
              ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
              : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Tarayıcı Butonu (Bookmarklet)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "file"}
          onClick={() => setActiveTab("file")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            activeTab === "file"
              ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
              : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          <FileJson className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Dosya Yükleme / Pano</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "console"}
          onClick={() => setActiveTab("console")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            activeTab === "console"
              ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
              : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          <Terminal className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Konsol Betiği</span>
        </button>
      </div>

      {/* Tab 1: File Dropzone & Clipboard Paste */}
      {activeTab === "file" && (
        <div className="space-y-4">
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
              if (file) void handleFileUpload(file);
            }}
            className={`border border-dashed rounded-xl p-10 text-center transition-colors ${
              dragOver
                ? "border-slate-900 dark:border-zinc-200 bg-slate-100/80 dark:bg-zinc-900"
                : "border-slate-300 dark:border-zinc-800 hover:border-slate-400 dark:hover:border-zinc-700 bg-white dark:bg-zinc-900/50"
            }`}
          >
            <input
              type="file"
              id="file-input"
              accept=".json,.js"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />

            <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 flex items-center justify-center mx-auto mb-3 text-slate-500 dark:text-zinc-400">
              <FileJson className="h-5 w-5" strokeWidth={1.5} />
            </div>

            <h3 className="text-sm font-medium text-slate-900 dark:text-zinc-100 mb-1">
              Dosyanızı buraya sürükleyin veya panodan yapıştırın
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto mb-6 leading-relaxed">
              Bookmarklet çıktısı, Siftly{" "}
              <code className="font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                bookmarks.json
              </code>{" "}
              veya Twitter Arşiv (
              <code className="font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                bookmarks.js
              </code>{" "}
              /{" "}
              <code className="font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                like.js
              </code>
              ) formatları desteklenir.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <label
                htmlFor="file-input"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium cursor-pointer transition-colors"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{uploading ? "İçe Aktarılıyor..." : "Dosya Seç (.json, .js)"}</span>
              </label>

              <button
                type="button"
                onClick={handlePasteFromClipboard}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
              >
                <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{uploading ? "İçe Aktarılıyor..." : "Panodan Yapıştır & Aktar"}</span>
              </button>
            </div>
          </div>

          {uploadResult && (
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                  strokeWidth={1.5}
                />
                <div>
                  <h4 className="font-medium text-slate-900 dark:text-zinc-100 text-[13px]">
                    İçe Aktarma Başarılı
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-200/90 mt-0.5 tabular-nums">
                    {uploadResult.imported} yeni yer imi eklendi
                    {uploadResult.updated ? `, ${uploadResult.updated} güncellendi` : ""}. (
                    {uploadResult.skipped} mükerrer atlandı).
                  </p>
                </div>
              </div>

              <Link
                href="/pipeline"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors"
              >
                <span>Şimdi Analiz Et</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Bookmarklet */}
      {activeTab === "bookmarklet" && (
        <SectionPanel
          title="Tek Tıkla Yeni Yer İmlerini Çekin"
          subtitle="Tarayıcınızın yer imleri çubuğuna ekleyin; eski tweete gelene kadar kaydırıp otomatik durur."
          icon={
            <Bookmark className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />
          }
        >
          <div className="p-4 sm:p-5 space-y-5">
            {/* Production Origin & Bearer Token Configuration */}
            <div className="p-4 rounded-lg bg-slate-50/80 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-900 dark:text-zinc-100 inline-flex items-center gap-1.5">
                  <KeyRound
                    className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500"
                    strokeWidth={1.5}
                  />
                  <span>Prodüksiyon Origin &amp; Bearer Token</span>
                </span>
                <StatusDot
                  tone={hasServerToken ? "emerald" : "neutral"}
                  label={hasServerToken ? "Sunucudan yüklendi" : "Manuel / Opsiyonel"}
                  className="text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="bm-origin"
                      className="text-[11px] text-slate-500 dark:text-zinc-400"
                    >
                      Hedef MindMark Origin
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setApiOrigin(DEFAULT_PRODUCTION_ORIGIN)}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 transition-colors cursor-pointer"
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
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-800 transition-colors cursor-pointer"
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
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bm-token"
                    className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1"
                  >
                    Bearer Token (MINDMARK_IMPORT_TOKEN)
                  </label>
                  <div className="relative">
                    <input
                      id="bm-token"
                      type={showToken ? "text" : "password"}
                      value={importToken}
                      onChange={(e) => setImportToken(e.target.value)}
                      placeholder="MINDMARK_IMPORT_TOKEN"
                      className="w-full pl-3 pr-9 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((prev) => !prev)}
                      aria-label={showToken ? "Tokeni gizle" : "Tokeni göster"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {showToken ? (
                        <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                      ) : (
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Oluşturulan bookmarklet kişisel Bearer token&apos;ınızı içerir; başkalarıyla paylaşmayın.
              </p>
            </div>

            {/* Methods Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Method A: Drag & Drop */}
              <div className="p-4 rounded-lg bg-slate-50/70 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800 flex flex-col items-center justify-between text-center gap-3">
                <div>
                  <span className="inline-block font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300">
                    Yöntem A: Sürükle &amp; Bırak
                  </span>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2">
                    Aşağıdaki butonu tarayıcınızın{" "}
                    <strong className="text-slate-800 dark:text-zinc-200 font-medium">
                      Yer İmleri Çubuğuna
                    </strong>{" "}
                    sürükleyin:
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
                        "Bu butona doğrudan tıklamak yerine, tarayıcınızın Yer İmleri (Favoriler) çubuğuna sürükleyip bırakın veya yanındaki 'Yer İmi Kodunu Kopyala' seçeneğini kullanın.",
                      variant: "info",
                    });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium cursor-grab active:cursor-grabbing select-none transition-colors"
                >
                  <Bookmark className="h-3.5 w-3.5 pointer-events-none" strokeWidth={1.5} />
                  <span>X Bookmarks Aktar</span>
                </a>

                <p className="text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <span>Çubuk gizliyse:</span>
                  <Kbd>Ctrl + Shift + B</Kbd>
                </p>
              </div>

              {/* Method B: Copy Code */}
              <div className="p-4 rounded-lg bg-slate-50/70 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800 flex flex-col items-center justify-between text-center gap-3">
                <div>
                  <span className="inline-block font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300">
                    Yöntem B: Kodu Kopyala
                  </span>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-2">
                    Tarayıcınız sürüklemeye izin vermiyorsa kodu kopyalayıp yer imi olarak kaydedin:
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyBookmarklet}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-900 dark:text-zinc-100 text-xs font-medium transition-colors cursor-pointer"
                >
                  {bmCopied ? (
                    <Check
                      className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                      strokeWidth={1.5}
                    />
                  ) : (
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  <span>{bmCopied ? "Kod Kopyalandı" : "Yer İmi Kodunu Kopyala"}</span>
                </button>

                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Yer imleri çubuğuna sağ tıkla →{" "}
                  <strong className="text-slate-800 dark:text-zinc-200 font-medium">
                    Yer imi ekle
                  </strong>{" "}
                  → URL kısmına yapıştır.
                </p>
              </div>
            </div>

            {/* Steps */}
            <div className="p-4 rounded-lg bg-slate-50/50 dark:bg-zinc-950/40 border border-slate-200/80 dark:border-zinc-800 space-y-3">
              <div className="flex items-center gap-2">
                <StatusDot tone="blue" label="Nasıl Kullanılır?" className="text-xs font-medium" />
              </div>

              <ol className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-400 list-decimal list-inside leading-relaxed">
                <li>Yukarıdaki iki yöntemden biriyle butonu tarayıcınızın yer imleri çubuğuna ekleyin.</li>
                <li>
                  X&apos;te yer imlerinize (geçmişinize) gidin:{" "}
                  <a
                    href="https://x.com/i/history"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-900 dark:text-zinc-200 underline underline-offset-2"
                  >
                    <span>x.com/i/history</span>
                    <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                  </a>{" "}
                  <span className="text-slate-400 dark:text-zinc-500">
                    (veya eski arayüzde x.com/i/bookmarks)
                  </span>
                </li>
                <li>
                  Sayfa açıkken yer imleri çubuğundaki{" "}
                  <strong className="text-slate-800 dark:text-zinc-200 font-medium">
                    X Bookmarks Aktar
                  </strong>{" "}
                  butonuna tıklayın.
                </li>
                <li>
                  Açılan panelde{" "}
                  <strong className="text-slate-800 dark:text-zinc-200 font-medium">
                    &quot;Eski tweette dur&quot;
                  </strong>{" "}
                  seçeneği aktiftir.{" "}
                  <strong className="text-slate-800 dark:text-zinc-200 font-medium">
                    &quot;Otomatik Kaydır&quot;
                  </strong>{" "}
                  butonuna basın.
                </li>
                <li>
                  Sayfadaki yeni tweetler taranıp daha önce aktarılmış eski tweete gelindiği anda
                  tarama otomatik durdurulur.
                </li>
                <li>
                  Toplanan yeni tweetleri uygulamaya aktarmak için üç yöntemden birini seçin:
                  <ul className="list-disc list-inside ml-4 mt-1 space-y-1 text-slate-700 dark:text-zinc-300">
                    <li>
                      <strong className="font-medium">MindMark&apos;a Gönder (Tek Tık):</strong>{" "}
                      Yapılandırılan prodüksiyon origin ve Bearer token ile doğrudan{" "}
                      <code className="font-mono text-[11px]">/api/import</code> ucuna aktarır.
                    </li>
                    <li>
                      <strong className="font-medium">Panoya Kopyala:</strong> Butona basın,
                      ardından MindMark X sayfasında{" "}
                      <strong className="font-medium">&quot;Panodan Yapıştır &amp; Aktar&quot;</strong>{" "}
                      butonuna tıklayın.
                    </li>
                    <li>
                      <strong className="font-medium">JSON İndir:</strong> Tek tıkla{" "}
                      <code className="font-mono text-[11px]">.json</code> dosyasını indirip bu
                      sayfadaki sürükle-bırak alanına bırakın.
                    </li>
                  </ul>
                </li>
              </ol>

              <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 text-[11px] text-slate-600 dark:text-zinc-300 flex items-start gap-2">
                <Info
                  className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5"
                  strokeWidth={1.5}
                />
                <span>
                  <strong className="font-medium text-slate-800 dark:text-zinc-200">
                    Akıllı Artımlı Durdurma:
                  </strong>{" "}
                  Durdurma hafızasındaki sayı yeni bulunan tweetleri değil, durma referansı olarak
                  tutulan eski tweetleri ifade eder. Zaten kayıtlı bir tweete rastlandığı anda tarama
                  durur; böylece yalnızca yeni eklenenler saniyeler içinde alınır.
                </span>
              </div>
            </div>
          </div>
        </SectionPanel>
      )}

      {/* Tab 3: Console Script */}
      {activeTab === "console" && (
        <SectionPanel
          title="Geliştirici Konsolu Betiği"
          subtitle="x.com/i/history sayfasında F12 geliştirici konsoluna yapıştırarak çalıştırabilirsiniz."
          icon={
            <Terminal className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />
          }
          action={
            <button
              type="button"
              onClick={handleCopyConsole}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
            >
              {copied ? (
                <Check
                  className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400"
                  strokeWidth={1.5}
                />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>{copied ? "Kopyalandı" : "Betiği Kopyala"}</span>
            </button>
          }
        >
          <div className="p-4 sm:p-5">
            <pre className="p-4 rounded-lg bg-slate-50 dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 text-[11px] text-slate-600 dark:text-zinc-400 font-mono overflow-x-auto max-h-80 custom-scrollbar">
              {consoleScript}
            </pre>
          </div>
        </SectionPanel>
      )}
    </div>
  );
}
