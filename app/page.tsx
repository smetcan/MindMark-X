"use client";

import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import BookmarkCard, { BookmarkData } from "@/components/bookmark-card";
import BookmarkFilter from "@/components/bookmark-filter";
import BookmarkTable from "@/components/bookmark-table";
import { PageHeader, StatusDot } from "@/components/ui/primitives";
import { RefreshCw, Sparkles, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useDialog } from "@/components/dialog-provider";

const VIEW_MODE_STORAGE_KEY = "mindmark-home-view-mode";

type ViewMode = "cards" | "table";

const viewModeListeners = new Set<() => void>();

function subscribeViewMode(callback: () => void) {
  viewModeListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === VIEW_MODE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    viewModeListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getViewModeSnapshot(): ViewMode {
  try {
    return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === "table" ? "table" : "cards";
  } catch {
    return "cards";
  }
}

function getViewModeServerSnapshot(): ViewMode {
  return "cards";
}

interface BookmarkStats {
  total: number;
  success: number;
  failed: number;
  pending: number;
}

export default function Home() {
  const { showAlert, showConfirm } = useDialog();
  const [bookmarks, setBookmarks] = useState<BookmarkData[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; color: string }[]>([]);
  const [stats, setStats] = useState<BookmarkStats | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedTag, setSelectedTag] = useState("");
  const [analyzingIds, setAnalyzingIds] = useState<Set<string>>(() => new Set());
  const pollTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const searchInputRef = useRef<HTMLInputElement>(null);

  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot
  );

  const setViewMode = useCallback((next: ViewMode) => {
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
    for (const listener of viewModeListeners) {
      listener();
    }
  }, []);

  useEffect(() => {
    const timers = pollTimersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const stopAnalyzing = useCallback((id: string) => {
    const timer = pollTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      pollTimersRef.current.delete(id);
    }
    setAnalyzingIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const loadSettingsAndStats = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.categories) setCategories(data.categories);
      if (data.stats) setStats(data.stats);
    } catch {
      // Ignore background stats refresh errors
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (selectedCategory && selectedCategory !== "all") params.set("categoryId", selectedCategory);
      if (selectedStatus && selectedStatus !== "all") params.set("status", selectedStatus);
      if (selectedTag) params.set("tag", selectedTag);
      params.set("limit", "100");

      const res = await fetch(`/api/bookmarks?${params.toString()}`);
      const data = await res.json();
      if (data.bookmarks) {
        setBookmarks(data.bookmarks);
        setTotal(data.total);
      }
    } catch (err) {
      console.error("Failed to load bookmarks:", err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, selectedStatus, selectedTag]);

  // Load categories & stats once on mount
  useEffect(() => {
    void loadSettingsAndStats();
  }, [loadSettingsAndStats]);

  // Reload bookmarks when filters change
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBookmarks();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadBookmarks]);

  const handleDelete = async (id: string) => {
    const confirmed = await showConfirm({
      title: "Yer İmini Sil",
      message: "Bu yer imini silmek istediğinize emin misiniz?",
      variant: "danger",
      confirmText: "Sil",
    });
    if (!confirmed) return;
    try {
      const res = await fetch(`/api/bookmarks?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setBookmarks((prev) => prev.filter((b) => b.id !== id));
        setTotal((prev) => Math.max(0, prev - 1));
        void loadSettingsAndStats();
      } else {
        await showAlert({ title: "Hata", message: "Silme işlemi başarısız oldu.", variant: "error" });
      }
    } catch {
      await showAlert({ title: "Hata", message: "Silme işlemi başarısız oldu.", variant: "error" });
    }
  };

  const handleClearAll = async () => {
    const confirmed = await showConfirm({
      title: "Tüm Yer İmlerini Sil",
      message: "Tüm yer imlerini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.",
      variant: "danger",
      confirmText: "Tümünü Sil",
    });
    if (!confirmed) return;
    try {
      const res = await fetch("/api/bookmarks?all=true", { method: "DELETE" });
      if (res.ok) {
        setBookmarks([]);
        setTotal(0);
        void loadSettingsAndStats();
        await showAlert({
          title: "Temizlendi",
          message: "Tüm yer imleri başarıyla temizlendi.",
          variant: "success",
        });
      } else {
        await showAlert({ title: "Hata", message: "Silme işlemi başarısız oldu.", variant: "error" });
      }
    } catch {
      await showAlert({ title: "Hata", message: "Silme işlemi başarısız oldu.", variant: "error" });
    }
  };

  const handleSingleAnalyze = async (id: string) => {
    if (analyzingIds.has(id)) return;
    setAnalyzingIds((prev) => new Set(prev).add(id));

    try {
      const res = await fetch("/api/pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmarkIds: [id] }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data.started === false) {
        stopAnalyzing(id);
        const msg =
          data.message === "Pipeline is already running."
            ? "Başka bir analiz işlemi devam ediyor, lütfen tamamlanmasını bekleyin."
            : data.error || data.message || "Analiz başlatılamadı.";
        await showAlert({
          title: data.message === "Pipeline is already running." ? "Analiz Devam Ediyor" : "Hata",
          message: msg,
          variant: data.message === "Pipeline is already running." ? "warning" : "error",
        });
        return;
      }

      const pollBookmark = async (attempt: number) => {
        try {
          const pollRes = await fetch(`/api/bookmarks?id=${encodeURIComponent(id)}&limit=1`);
          const pollData = await pollRes.json().catch(() => ({}));
          const row: BookmarkData | undefined = pollData.bookmarks?.[0];

          if (row && (row.aiStatus === "success" || row.aiStatus === "failed")) {
            setBookmarks((prev) => prev.map((b) => (b.id === id ? row : b)));
            stopAnalyzing(id);
            void loadSettingsAndStats();
            return;
          }

          if (attempt >= 75) {
            stopAnalyzing(id);
            void loadBookmarks();
            void loadSettingsAndStats();
            return;
          }

          if (attempt >= 3 && row?.aiStatus === "pending") {
            const statusRes = await fetch("/api/pipeline").catch(() => null);
            const statusData = statusRes ? await statusRes.json().catch(() => null) : null;
            if (statusData && statusData.isRunning === false) {
              setBookmarks((prev) => prev.map((b) => (b.id === id ? row : b)));
              stopAnalyzing(id);
              void loadSettingsAndStats();
              return;
            }
          }
        } catch {
          // Retry on transient poll failure until max attempts
        }

        const nextTimer = setTimeout(() => {
          void pollBookmark(attempt + 1);
        }, 1200);
        pollTimersRef.current.set(id, nextTimer);
      };

      const initialTimer = setTimeout(() => {
        void pollBookmark(1);
      }, 1200);
      pollTimersRef.current.set(id, initialTimer);
    } catch {
      stopAnalyzing(id);
      await showAlert({ title: "Hata", message: "Analiz başlatılamadı.", variant: "error" });
    }
  };

  const successRate =
    stats && stats.total > 0 ? Math.round((stats.success / stats.total) * 100) : 0;

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto w-full space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Yer İmleri"
        context={`${total} kayıt`}
        description="Yapay zeka ile organize edilen ve kategorilere ayrılan Twitter/X arşiviniz."
        actions={
          <>
            {(stats?.total ?? total) > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 hover:bg-rose-100/80 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
                title="Tüm yer imlerini veritabanından sil"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Tümünü Temizle</span>
              </button>
            )}
            <Link
              href="/import"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>İçe Aktar</span>
            </Link>
            <Link
              href="/pipeline"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>AI Analiz Başlat</span>
            </Link>
          </>
        }
      />

      {/* 4-Column Hairline KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-slate-200/80 dark:bg-zinc-800 gap-px rounded-xl overflow-hidden border border-slate-200/80 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setSelectedStatus("all")}
          className={`p-3.5 text-left transition-colors cursor-pointer ${
            selectedStatus === "all"
              ? "bg-slate-50 dark:bg-zinc-900"
              : "bg-white dark:bg-zinc-900/70 hover:bg-slate-50/70 dark:hover:bg-zinc-900"
          }`}
        >
          <StatusDot tone="neutral" label="Toplam Yer İmi" />
          <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
            {stats ? stats.total : total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus("success")}
          className={`p-3.5 text-left transition-colors cursor-pointer ${
            selectedStatus === "success"
              ? "bg-slate-50 dark:bg-zinc-900"
              : "bg-white dark:bg-zinc-900/70 hover:bg-slate-50/70 dark:hover:bg-zinc-900"
          }`}
        >
          <StatusDot tone="emerald" label="Analiz Edilen" />
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
              {stats ? stats.success : 0}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-zinc-500">
              %{successRate}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus("pending")}
          className={`p-3.5 text-left transition-colors cursor-pointer ${
            selectedStatus === "pending"
              ? "bg-slate-50 dark:bg-zinc-900"
              : "bg-white dark:bg-zinc-900/70 hover:bg-slate-50/70 dark:hover:bg-zinc-900"
          }`}
        >
          <StatusDot tone="amber" label="Bekleyen" />
          <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
            {stats ? stats.pending : 0}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedStatus("failed")}
          className={`p-3.5 text-left transition-colors cursor-pointer ${
            selectedStatus === "failed"
              ? "bg-slate-50 dark:bg-zinc-900"
              : "bg-white dark:bg-zinc-900/70 hover:bg-slate-50/70 dark:hover:bg-zinc-900"
          }`}
        >
          <StatusDot tone="rose" label="Hatalı" />
          <div className="mt-1.5 font-mono text-xl font-medium tabular-nums text-slate-900 dark:text-zinc-100">
            {stats ? stats.failed : 0}
          </div>
        </button>
      </div>

      {/* Filter Bar */}
      <BookmarkFilter
        search={search}
        onSearchChange={setSearch}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        selectedStatus={selectedStatus}
        onSelectStatus={setSelectedStatus}
        selectedTag={selectedTag}
        onClearTag={() => setSelectedTag("")}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onRefresh={() => {
          void loadBookmarks();
          void loadSettingsAndStats();
        }}
        loading={loading}
        searchInputRef={searchInputRef}
      />

      {/* Results Metadata Bar */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 px-0.5">
        <span className="tabular-nums">
          Gösterilen{" "}
          <span className="font-mono font-medium text-slate-800 dark:text-zinc-200">
            {bookmarks.length}
          </span>{" "}
          /{" "}
          <span className="font-mono font-medium text-slate-800 dark:text-zinc-200">
            {total}
          </span>{" "}
          kayıt
        </span>
        <span className="font-mono text-[11px] text-slate-400 dark:text-zinc-500">
          {viewMode === "table" ? "İsviçre Tablo Görünümü" : "Kart Izgarası"}
        </span>
      </div>

      {/* Content Area */}
      {loading && bookmarks.length === 0 ? (
        <div className="py-20 text-center text-slate-500 dark:text-zinc-400 text-xs">
          <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2.5" strokeWidth={1.5} />
          <span>Yer imleri yükleniyor...</span>
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="py-16 text-center rounded-xl border border-dashed border-slate-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/30 p-8">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center justify-center mx-auto mb-3 text-slate-400 dark:text-zinc-500">
            <Upload className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-zinc-100 mb-1">
            Henüz yer imi bulunamadı
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mb-5">
            {search || selectedCategory !== "all" || selectedStatus !== "all" || selectedTag
              ? "Arama veya filtre kriterlerinize uyan bir yer imi bulunamadı."
              : "X arşivinizi veya yer imleri JSON dosyanızı yükleyerek başlayın."}
          </p>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Hemen İçe Aktar</span>
          </Link>
        </div>
      ) : viewMode === "table" ? (
        <BookmarkTable
          bookmarks={bookmarks}
          onDelete={handleDelete}
          onTagClick={(tag) => setSelectedTag(tag)}
          onAnalyze={handleSingleAnalyze}
          analyzingIds={analyzingIds}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {bookmarks.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              onDelete={handleDelete}
              onTagClick={(tag) => setSelectedTag(tag)}
              onAnalyze={handleSingleAnalyze}
              isAnalyzing={analyzingIds.has(bm.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
