"use client";

import { Fragment, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { BookmarkData } from "@/components/bookmark-card";
import { IdCopyButton, StatusDot } from "@/components/ui/primitives";

interface MediaItem {
  type: string;
  url: string;
}

function formatShortDate(raw?: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
}

function parseJsonArray<T>(raw?: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BookmarkTable({
  bookmarks,
  onDelete,
  onTagClick,
  onAnalyze,
  analyzingIds,
}: {
  bookmarks: BookmarkData[];
  onDelete: (id: string) => void;
  onTagClick?: (tag: string) => void;
  onAnalyze?: (id: string) => void;
  analyzingIds: Set<string>;
}) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 overflow-hidden">
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-500">
              <th className="py-2.5 px-4 w-[190px]">Yazar / ID</th>
              <th className="py-2.5 px-4">İçerik &amp; Özet</th>
              <th className="py-2.5 px-4 w-[200px]">Kategori &amp; Etiket</th>
              <th className="py-2.5 px-4 w-[128px]">Durum</th>
              <th className="py-2.5 px-4 w-[96px]">Tarih</th>
              <th className="py-2.5 px-4 w-[96px] text-right">İşlem</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200/80 dark:divide-zinc-800 text-xs">
            {bookmarks.map((bm) => {
              const isBusy = analyzingIds.has(bm.id) || bm.aiStatus === "processing";
              const isExpanded = expandedIds.has(bm.id);
              const tagList = parseJsonArray<string>(bm.tags);
              const mediaList = parseJsonArray<MediaItem>(bm.media);
              const visibleTags = tagList.slice(0, 2);
              const remainingTagsCount = Math.max(0, tagList.length - visibleTags.length);

              return (
                <Fragment key={bm.id}>
                  <tr className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/40 transition-colors align-top">
                    {/* Author & ID */}
                    <td className="py-3 px-4">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {bm.authorAvatar ? (
                          <img
                            src={bm.authorAvatar}
                            alt={bm.authorName}
                            className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-800 object-cover shrink-0 mt-0.5"
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[11px] font-medium text-slate-600 dark:text-zinc-300 shrink-0 mt-0.5">
                            {bm.authorName?.[0] || "?"}
                          </div>
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-medium text-slate-900 dark:text-zinc-100 truncate">
                            {bm.authorName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-500 truncate">
                            {bm.authorHandle}
                          </div>
                          <IdCopyButton id={bm.tweetId} title="Tweet ID kopyala" />
                        </div>
                      </div>
                    </td>

                    {/* Content & Summary */}
                    <td className="py-3 px-4 max-w-[380px]">
                      <div className="space-y-1">
                        {bm.summary && (
                          <p className="text-slate-900 dark:text-zinc-100 font-medium line-clamp-1">
                            {bm.summary}
                          </p>
                        )}
                        <p className="text-slate-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                          {bm.text}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleExpand(bm.id)}
                          aria-expanded={isExpanded}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer pt-0.5"
                        >
                          {isExpanded ? (
                            <>
                              <span>Detayı gizle</span>
                              <ChevronUp className="h-3 w-3" strokeWidth={1.5} />
                            </>
                          ) : (
                            <>
                              <span>Detayı gör</span>
                              <ChevronDown className="h-3 w-3" strokeWidth={1.5} />
                            </>
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Category & Tags */}
                    <td className="py-3 px-4">
                      <div className="space-y-1.5">
                        {bm.categoryName ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-[11px] font-medium text-slate-700 dark:text-zinc-300">
                            <span
                              className="h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: bm.categoryColor || "#64748b" }}
                              aria-hidden="true"
                            />
                            <span className="truncate max-w-[130px]">{bm.categoryName}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                            Kategorilenmedi
                          </span>
                        )}

                        {visibleTags.length > 0 && (
                          <div className="flex items-center flex-wrap gap-1">
                            {visibleTags.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => onTagClick?.(tag)}
                                className="px-1.5 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 hover:border-slate-300 dark:hover:border-zinc-700 font-mono text-[10px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                              >
                                #{tag}
                              </button>
                            ))}
                            {remainingTagsCount > 0 && (
                              <span className="font-mono text-[10px] tabular-nums text-slate-400 dark:text-zinc-500 px-1">
                                +{remainingTagsCount}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      {isBusy ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-zinc-300">
                          <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.5} />
                          <span>İşleniyor</span>
                        </span>
                      ) : bm.aiStatus === "success" ? (
                        <StatusDot
                          tone="emerald"
                          label="Analiz Edildi"
                          className="text-[11px] font-medium"
                        />
                      ) : bm.aiStatus === "pending" ? (
                        <button
                          type="button"
                          onClick={() => onAnalyze?.(bm.id)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-[11px] font-medium text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                          title="Şimdi Analiz Et"
                        >
                          <StatusDot tone="amber" label="Analiz Et" className="text-[11px]" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAnalyze?.(bm.id)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 text-[11px] font-medium text-rose-700 dark:text-rose-300 transition-colors cursor-pointer"
                          title={bm.aiError || "Hata oluştu. Tekrar denemek için tıklayın."}
                        >
                          <StatusDot
                            tone="rose"
                            label="Tekrar Dene"
                            className="text-[11px] text-rose-700 dark:text-rose-300"
                          />
                        </button>
                      )}
                    </td>

                    {/* Date */}
                    <td className="py-3 px-4 font-mono text-[11px] tabular-nums text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatShortDate(bm.createdAt || bm.importedAt)}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <a
                          href={bm.tweetUrl}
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
                          onClick={() => onDelete(bm.id)}
                          className="p-1.5 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer"
                          title="Sil"
                          aria-label="Sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Expanded Inline Detail Row */}
                  {isExpanded && (
                    <tr>
                      <td
                        colSpan={6}
                        className="bg-slate-50/60 dark:bg-zinc-950/50 px-5 py-4 border-t border-slate-200/80 dark:border-zinc-800"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                          <div className="lg:col-span-8 space-y-3">
                            <p className="text-[13px] text-slate-700 dark:text-zinc-300 whitespace-pre-line break-words leading-relaxed">
                              {bm.text}
                            </p>

                            {bm.summary && (
                              <div className="p-3 rounded-lg bg-white dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 text-xs text-slate-700 dark:text-zinc-300 leading-relaxed flex items-start gap-2">
                                <Sparkles
                                  className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5"
                                  strokeWidth={1.5}
                                />
                                <span>{bm.summary}</span>
                              </div>
                            )}

                            {bm.visionText && (
                              <div className="p-2.5 rounded-md bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 font-mono text-[11px] text-slate-500 dark:text-zinc-400 whitespace-pre-line">
                                <span className="font-sans font-medium text-slate-600 dark:text-zinc-300 mr-1.5">
                                  OCR:
                                </span>
                                {bm.visionText}
                              </div>
                            )}

                            {tagList.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {tagList.map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => onTagClick?.(tag)}
                                    className="px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-slate-300 dark:hover:border-zinc-700 font-mono text-[11px] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                                  >
                                    #{tag}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {mediaList.length > 0 && (
                            <div className="lg:col-span-4">
                              <img
                                src={mediaList[0].url}
                                alt="Tweet Görseli"
                                className="w-full max-h-48 object-cover rounded-lg border border-slate-200/80 dark:border-zinc-800"
                                loading="lazy"
                              />
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
