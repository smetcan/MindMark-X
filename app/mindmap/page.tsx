"use client";

import { useEffect, useState } from "react";
import MindmapCanvas from "@/components/mindmap-canvas";
import { BookmarkData } from "@/components/bookmark-card";
import { PageHeader } from "@/components/ui/primitives";
import { Network, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";

export default function MindmapPage() {
  const [bookmarks, setBookmarks] = useState<BookmarkData[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string; color: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/bookmarks?limit=500").then((r) => r.json()),
      fetch("/api/settings").then((r) => r.json()),
    ])
      .then(([bmData, settsData]) => {
        if (bmData.bookmarks) setBookmarks(bmData.bookmarks);
        if (settsData.categories) setCategories(settsData.categories);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto w-full flex-1 flex flex-col space-y-5">
      <PageHeader
        title="Zihin Haritası"
        context={`${bookmarks.length} yer imi`}
        description="Kategoriler, etiketler ve yer imleri arasındaki anlamsal ilişkileri keşfedin."
      />

      {loading ? (
        <div className="flex-1 min-h-[420px] flex items-center justify-center text-slate-500 dark:text-zinc-400 text-xs gap-2">
          <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={1.5} />
          <span>Zihin haritası oluşturuluyor...</span>
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="py-16 text-center rounded-xl border border-dashed border-slate-300 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/30 p-8">
          <div className="w-10 h-10 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 flex items-center justify-center mx-auto mb-3 text-slate-400 dark:text-zinc-500">
            <Network className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <h3 className="text-sm font-medium text-slate-900 dark:text-zinc-100 mb-1">
            Görselleştirilecek Yer İmi Yok
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mx-auto mb-5">
            Zihin haritasını görebilmek için önce yer imlerinizi içeri aktarın.
          </p>
          <Link
            href="/import"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>İçe Aktar</span>
          </Link>
        </div>
      ) : (
        <MindmapCanvas bookmarks={bookmarks} categories={categories} />
      )}
    </div>
  );
}
