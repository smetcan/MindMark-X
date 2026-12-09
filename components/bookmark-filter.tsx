"use client";

import type { RefObject } from "react";
import { LayoutGrid, RefreshCw, Search, Table2, X } from "lucide-react";
import { Kbd } from "@/components/ui/primitives";

interface Category {
  id: string;
  name: string;
  color: string;
}

export default function BookmarkFilter({
  search,
  onSearchChange,
  categories,
  selectedCategory,
  onSelectCategory,
  selectedStatus,
  onSelectStatus,
  selectedTag,
  onClearTag,
  viewMode,
  onViewModeChange,
  onRefresh,
  loading = false,
  searchInputRef,
}: {
  search: string;
  onSearchChange: (s: string) => void;
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  selectedStatus: string;
  onSelectStatus: (status: string) => void;
  selectedTag: string;
  onClearTag: () => void;
  viewMode: "cards" | "table";
  onViewModeChange: (mode: "cards" | "table") => void;
  onRefresh: () => void;
  loading?: boolean;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="space-y-3">
      {/* Top Search, Status & View Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-zinc-500 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tweetlerde, yazarlarda, özetlerde veya etiketlerde ara..."
            className="w-full h-9 pl-9 pr-9 rounded-lg bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600 transition-colors"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          ) : (
            <span className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              <Kbd>/</Kbd>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          {/* Status Dropdown */}
          <select
            value={selectedStatus}
            onChange={(e) => onSelectStatus(e.target.value)}
            aria-label="Duruma göre filtrele"
            className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600 transition-colors cursor-pointer"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="success">Analiz Edilenler</option>
            <option value="pending">Bekleyenler</option>
            <option value="failed">Hata Alanlar</option>
          </select>

          {/* Segmented View Switcher: Kartlar / Tablo */}
          <div
            role="group"
            aria-label="Görünüm seçimi"
            className="inline-flex items-center h-9 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-950 p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "cards"}
              onClick={() => onViewModeChange("cards")}
              className={`h-full inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "cards"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Kartlar</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "table"}
              onClick={() => onViewModeChange("table")}
              className={`h-full inline-flex items-center gap-1.5 px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                viewMode === "table"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-2xs"
                  : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Tablo</span>
            </button>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            title="Listeyi yenile"
            aria-label="Listeyi yenile"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
          </button>
        </div>
      </div>

      {/* Active Tag Filter Indicator */}
      {selectedTag && (
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-zinc-400">Seçili Etiket:</span>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 font-mono text-[11px] text-slate-800 dark:text-zinc-200">
            #{selectedTag}
            <button
              type="button"
              onClick={onClearTag}
              aria-label="Etiket filtresini kaldır"
              className="text-slate-400 hover:text-slate-900 dark:hover:text-zinc-100 cursor-pointer"
            >
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </span>
        </div>
      )}

      {/* Category Pills Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => onSelectCategory("all")}
          className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
            selectedCategory === "all"
              ? "bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100"
              : "bg-white dark:bg-zinc-900/70 text-slate-600 dark:text-zinc-400 border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 hover:text-slate-900 dark:hover:text-zinc-200"
          }`}
        >
          Tüm Kategoriler
        </button>

        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-950 dark:border-zinc-100"
                  : "bg-white dark:bg-zinc-900/70 text-slate-600 dark:text-zinc-400 border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: cat.color }}
                aria-hidden="true"
              />
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
