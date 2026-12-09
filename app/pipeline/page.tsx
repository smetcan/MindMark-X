"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FolderSync,
  Loader2,
  Play,
  RefreshCw,
  Square,
} from "lucide-react";
import Link from "next/link";
import { useDialog } from "@/components/dialog-provider";
import { PageHeader, SectionPanel, StatusDot } from "@/components/ui/primitives";

interface PipelineStatus {
  isRunning: boolean;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  currentTweet?: string;
  error?: string | null;
}

export default function PipelinePage() {
  const { showAlert } = useDialog();
  const [status, setStatus] = useState<PipelineStatus>({
    isRunning: false,
    total: 0,
    processed: 0,
    succeeded: 0,
    failed: 0,
  });
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [actionLoading, setActionLoading] = useState(false);
  const [syncingObsidian, setSyncingObsidian] = useState(false);
  const [obsidianSuccess, setObsidianSuccess] = useState<string | null>(null);

  // Poll status
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch("/api/pipeline");
        const data = await res.json();
        setStatus(data);
      } catch {
        /* ignore */
      }
    };

    void fetchStatus();
    const interval = setInterval(fetchStatus, 1500);

    return () => clearInterval(interval);
  }, []);

  // Fetch settings once
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) setSettings(data.settings);
      })
      .catch(() => {});
  }, []);

  const handleStart = async (forceAll: boolean = false) => {
    setActionLoading(true);
    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceAll }),
      });
      const data = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "Analiz Başlatılamadı",
          message: data.error || "Analiz başlatılamadı.",
          variant: "error",
        });
      }
    } catch {
      await showAlert({
        title: "Bağlantı Hatası",
        message: "Sunucuyla iletişim kurulamadı.",
        variant: "error",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStop = async () => {
    try {
      await fetch("/api/pipeline", { method: "DELETE" });
    } catch {
      /* ignore */
    }
  };

  const handleSyncObsidian = async () => {
    setSyncingObsidian(true);
    setObsidianSuccess(null);
    try {
      const res = await fetch("/api/export/obsidian", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setObsidianSuccess(
          `${data.total} yer imi Obsidian'a senkronize edildi (${data.created} yeni)`
        );
        setTimeout(() => setObsidianSuccess(null), 5000);
      } else {
        await showAlert({
          title: "Obsidian Aktarım Hatası",
          message: data.error || "Aktarım başarısız.",
          variant: "error",
        });
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Bilinmeyen hata";
      await showAlert({
        title: "Bağlantı Hatası",
        message: "Bağlantı hatası: " + message,
        variant: "error",
      });
    } finally {
      setSyncingObsidian(false);
    }
  };

  const progressPercent =
    status.total > 0 ? Math.min(100, Math.round((status.processed / status.total) * 100)) : 0;
  const activeProvider = settings.active_provider || "google";
  const activeModel =
    activeProvider === "google"
      ? settings.google_model || "gemini-2.5-flash"
      : activeProvider === "openai"
      ? settings.openai_model || "gpt-4o-mini"
      : activeProvider === "anthropic"
      ? settings.anthropic_model || "claude-3-5-haiku-20241022"
      : activeProvider === "deepseek"
      ? settings.deepseek_model || "deepseek-chat"
      : settings.openrouter_model || "deepseek/deepseek-chat";

  const providerName =
    activeProvider === "google"
      ? "Google Gemini"
      : activeProvider === "openai"
      ? "OpenAI"
      : activeProvider === "anthropic"
      ? "Anthropic Claude"
      : activeProvider === "deepseek"
      ? "DeepSeek"
      : activeProvider === "openrouter"
      ? "OpenRouter"
      : activeProvider;

  const remainingCount = Math.max(0, status.total - status.processed);

  return (
    <div className="p-5 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
      <PageHeader
        title="AI Analiz Merkezi"
        description="Yer imlerinizi yapay zeka ile özetleyin, etiketleyin ve kategorilere ayırın."
        actions={
          <>
            <button
              type="button"
              onClick={handleSyncObsidian}
              disabled={syncingObsidian}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              title="Analiz edilmiş yer imlerini Obsidian Vault'a senkronize eder"
            >
              <FolderSync
                className={`h-3.5 w-3.5 ${syncingObsidian ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              <span>{syncingObsidian ? "Aktarılıyor..." : "Obsidian'a Aktar"}</span>
            </button>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors"
            >
              <span>Modeli Değiştir</span>
            </Link>
          </>
        }
      />

      {/* Active Engine Bar */}
      <SectionPanel
        title="Aktif Yapay Zeka Motoru"
        icon={<Cpu className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />}
        badge={activeProvider}
      >
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-medium text-slate-900 dark:text-zinc-100">
              {providerName}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-600 dark:text-zinc-300">
              {activeModel}
            </span>
          </div>
          <StatusDot tone="emerald" label="Yapılandırıldı" />
        </div>
      </SectionPanel>

      {/* Main Status & Progress Panel */}
      <SectionPanel
        title="Analiz Motoru"
        subtitle="Arka plan toplu işleme durumu ve anlık sayaçlar"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            {!status.isRunning ? (
              <>
                <button
                  type="button"
                  onClick={() => handleStart(false)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Eksikleri Analiz Et</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStart(true)}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                  title="Tüm yer imlerini baştan analiz eder"
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Tümünü Yeniden Tara</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/80 dark:hover:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Analizi Durdur</span>
              </button>
            )}
          </div>
        }
      >
        <div className="p-4 sm:p-5 space-y-5">
          {/* Status & Progress Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <StatusDot
                tone={status.isRunning ? "emerald" : "neutral"}
                label={status.isRunning ? "Analiz Devam Ediyor" : "Hazır / Beklemede"}
                className="font-medium"
              />
              <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-300">
                {status.processed} / {status.total} ({progressPercent}%)
              </span>
            </div>

            <div className="w-full h-2 rounded-full overflow-hidden bg-slate-100 dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800">
              <div
                className="bg-slate-900 dark:bg-zinc-100 h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Obsidian Sync Banner */}
          {obsidianSuccess && (
            <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                strokeWidth={1.5}
              />
              <span>{obsidianSuccess}</span>
            </div>
          )}

          {/* Live Stream: Current Tweet */}
          {status.isRunning && status.currentTweet && (
            <div className="p-3 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/70 text-xs text-slate-700 dark:text-zinc-300 flex items-center gap-2">
              <Loader2
                className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400 animate-spin shrink-0"
                strokeWidth={1.5}
              />
              <span className="truncate">İşleniyor: {status.currentTweet}</span>
            </div>
          )}

          {/* 3-Column Hairline KPI Counter Strip */}
          <div className="grid grid-cols-3 bg-slate-200/80 dark:bg-zinc-800 gap-px rounded-xl overflow-hidden border border-slate-200/80 dark:border-zinc-800">
            <div className="bg-white dark:bg-zinc-900/80 p-4">
              <StatusDot tone="emerald" label="Başarılı" />
              <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                {status.succeeded}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900/80 p-4">
              <StatusDot tone="rose" label="Hatalı / Atlanan" />
              <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                {status.failed}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900/80 p-4">
              <StatusDot tone="neutral" label="Kalan" />
              <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                {remainingCount}
              </div>
            </div>
          </div>

          {/* Error Notice */}
          {status.error && (
            <div className="p-3.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
              <AlertTriangle
                className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                strokeWidth={1.5}
              />
              <div>
                <p className="font-medium">Hata Oluştu</p>
                <p className="opacity-85 mt-0.5">{status.error}</p>
              </div>
            </div>
          )}
        </div>
      </SectionPanel>
    </div>
  );
}
