"use client";

import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IdCopyButton, StatusDot } from "@/components/ui/primitives";

interface MediaItem {
  type: string;
  url: string;
}

export interface BookmarkData {
  id: string;
  tweetId: string;
  text: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string | null;
  tweetUrl: string;
  createdAt?: string | null;
  importedAt: string;
  media?: string | null;
  summary?: string | null;
  tags?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryColor?: string | null;
  visionText?: string | null;
  aiStatus: "pending" | "processing" | "success" | "failed";
  aiError?: string | null;
}

export default function BookmarkCard({
  bookmark,
  onDelete,
  onTagClick,
  onAnalyze,
  isAnalyzing = false,
}: {
  bookmark: BookmarkData;
  onDelete: (id: string) => void;
  onTagClick?: (tag: string) => void;
  onAnalyze?: (id: string) => void;
  isAnalyzing?: boolean;
}) {
  const [analyzing, setAnalyzing] = useState(false);
  const isBusy = Boolean(isAnalyzing) || analyzing || bookmark.aiStatus === "processing";
  const [expanded, setExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const checkTruncation = () => {
      if (!expanded) {
        setIsTruncated(el.scrollHeight > el.clientHeight + 1);
      }
    };

    checkTruncation();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(checkTruncation);
    observer.observe(el);
    return () => observer.disconnect();
  }, [bookmark.text, expanded]);

  let mediaList: MediaItem[] = [];
  if (bookmark.media) {
    try {
      mediaList = JSON.parse(bookmark.media);
    } catch {
      /* ignore */
    }
  }

  let tagList: string[] = [];
  if (bookmark.tags) {
    try {
      tagList = JSON.parse(bookmark.tags);
    } catch {
      /* ignore */
    }
  }

  const handleAnalyzeClick = async () => {
    if (isBusy || !onAnalyze) return;
    setAnalyzing(true);
    try {
      await onAnalyze(bookmark.id);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <article className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 hover:border-slate-300 dark:hover:border-zinc-700 p-4 flex flex-col justify-between transition-colors group">
      <div>
        {/* Header: Author, ID & Actions */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {bookmark.authorAvatar ? (
              <img
                src={bookmark.authorAvatar}
                alt={bookmark.authorName}
                className="w-8 h-8 rounded-full border border-slate-200 dark:border-zinc-800 object-cover shrink-0"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
            ) : (
              <div className="w-8 h-8 rounded-full border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-medium text-slate-600 dark:text-zinc-300 shrink-0">
                {bookmark.authorName?.[0] || "?"}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="font-medium text-slate-900 dark:text-zinc-100 text-[13px] truncate leading-tight">
                  {bookmark.authorName}
                </h3>
                <IdCopyButton id={bookmark.tweetId} title="Tweet ID kopyala" />
              </div>
              <p className="font-mono text-[11px] text-slate-500 dark:text-zinc-500 truncate">
                {bookmark.authorHandle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <a
              href={bookmark.tweetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
              title="X'te Aç"
              aria-label="X'te Aç"
            >
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            </a>
            <button
              type="button"
              onClick={() => onDelete(bookmark.id)}
              className="p-1.5 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
              title="Sil"
              aria-label="Sil"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Tweet Text */}
        <p
          ref={textRef}
          className={`text-[13px] text-slate-700 dark:text-zinc-300 whitespace-pre-line break-words leading-relaxed ${
            !expanded ? "line-clamp-6" : ""
          } ${isTruncated ? "mb-2" : "mb-3.5"}`}
        >
          {bookmark.text}
        </p>

        {isTruncated && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="mb-3.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
          >
            {expanded ? (
              <>
                <span>Daha az göster</span>
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
              </>
            ) : (
              <>
                <span>Devamını gör</span>
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              </>
            )}
          </button>
        )}

        {/* Media Preview */}
        {mediaList.length > 0 && (
          <div className="mb-3.5 rounded-lg overflow-hidden border border-slate-200/80 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-950">
            <img
              src={mediaList[0].url}
              alt="Tweet Görseli"
              className="w-full max-h-52 object-cover"
              loading="lazy"
            />
          </div>
        )}

        {/* AI Summary */}
        {isBusy ? (
          <div className="mb-3 p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-600 dark:text-zinc-300 leading-relaxed flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400 animate-spin shrink-0" strokeWidth={1.5} />
            <span>Yapay zeka özeti hazırlanıyor...</span>
          </div>
        ) : bookmark.summary ? (
          <div className="mb-3 p-2.5 rounded-lg bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 leading-relaxed flex items-start gap-2">
            <Sparkles className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{bookmark.summary}</span>
          </div>
        ) : null}

        {/* Vision OCR snippet */}
        {bookmark.visionText && (
          <div className="mb-3 p-2 rounded-md bg-slate-50 dark:bg-zinc-950 border border-slate-200/80 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-zinc-400 font-mono line-clamp-2">
            <span className="text-slate-600 dark:text-zinc-300 font-sans font-medium mr-1.5">
              OCR:
            </span>
            {bookmark.visionText}
          </div>
        )}
      </div>

      {/* Footer: Category, Status & Tags */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-zinc-800 mt-1 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
          {bookmark.categoryName ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-xs font-medium text-slate-700 dark:text-zinc-300">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ backgroundColor: bookmark.categoryColor || "#64748b" }}
                aria-hidden="true"
              />
              <span>{bookmark.categoryName}</span>
            </span>
          ) : (
            <span className="text-slate-400 dark:text-zinc-500 text-xs">Kategorilenmedi</span>
          )}

          {isBusy ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
              <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
              <span>Analiz Ediliyor</span>
            </span>
          ) : bookmark.aiStatus === "success" ? (
            <StatusDot tone="emerald" label="Analiz Edildi" className="text-[11px] font-medium" />
          ) : bookmark.aiStatus === "pending" ? (
            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-[11px] font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
              title="Şimdi Analiz Et"
            >
              <StatusDot tone="amber" label="Analiz Et" className="text-[11px]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAnalyzeClick}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 text-[11px] font-medium text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
              title={bookmark.aiError || "Hata oluştu. Tekrar denemek için tıklayın."}
            >
              <StatusDot tone="rose" label="Tekrar Dene" className="text-[11px] text-rose-700 dark:text-rose-300" />
            </button>
          )}
        </div>

        {tagList.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tagList.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagClick?.(tag)}
                className="px-1.5 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 hover:border-slate-300 dark:hover:border-zinc-700 font-mono text-[11px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
