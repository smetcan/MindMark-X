"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Edge,
  MiniMap,
  Node,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ChevronDown, ChevronUp, ExternalLink, Info, Sparkles, X } from "lucide-react";
import { BookmarkData } from "@/components/bookmark-card";
import { IdCopyButton, Kbd } from "@/components/ui/primitives";
import { useTheme } from "@/context/ThemeContext";
import { getThemeDefinition } from "@/lib/themes";

interface Category {
  id: string;
  name: string;
  color: string;
}

function DrawerBookmarkItem({ bm }: { bm: BookmarkData }) {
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
  }, [bm.text, expanded]);

  return (
    <div className="p-3.5 rounded-lg bg-white dark:bg-zinc-900/70 border border-slate-200/80 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 transition-colors text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-medium text-slate-900 dark:text-zinc-100 truncate">
            {bm.authorName}
          </span>
          <IdCopyButton id={bm.tweetId} title="Tweet ID kopyala" />
        </div>
        <a
          href={bm.tweetUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="X'te Aç"
          title="X'te Aç"
          className="p-1 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-100 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
        >
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
        </a>
      </div>

      <p
        ref={textRef}
        className={`text-slate-600 dark:text-zinc-300 whitespace-pre-line break-words leading-relaxed ${
          !expanded ? "line-clamp-3" : ""
        }`}
      >
        {bm.text}
      </p>

      {isTruncated && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
        >
          {expanded ? (
            <>
              <span>Daha az göster</span>
              <ChevronUp className="h-3 w-3" strokeWidth={1.5} />
            </>
          ) : (
            <>
              <span>Devamını gör</span>
              <ChevronDown className="h-3 w-3" strokeWidth={1.5} />
            </>
          )}
        </button>
      )}

      {bm.summary && (
        <div className="p-2.5 rounded-md bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800 text-[11px] text-slate-700 dark:text-zinc-300 leading-relaxed flex items-start gap-1.5">
          <Sparkles
            className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0 mt-0.5"
            strokeWidth={1.5}
          />
          <span>{bm.summary}</span>
        </div>
      )}
    </div>
  );
}

export default function MindmapCanvas({
  bookmarks,
  categories,
}: {
  bookmarks: BookmarkData[];
  categories: Category[];
}) {
  const { resolvedTheme, isDark } = useTheme();
  const themeDef = getThemeDefinition(resolvedTheme);

  const [selectedDrawerTitle, setSelectedDrawerTitle] = useState<string | null>(null);
  const [drawerBookmarks, setDrawerBookmarks] = useState<BookmarkData[]>([]);

  useEffect(() => {
    if (!selectedDrawerTitle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedDrawerTitle(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDrawerTitle]);

  // Build graph nodes & edges derived from active theme
  const { initialNodes, initialEdges } = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];

    const catMap = new Map<string, BookmarkData[]>();
    for (const b of bookmarks) {
      const catId = b.categoryId || "general";
      if (!catMap.has(catId)) catMap.set(catId, []);
      catMap.get(catId)!.push(b);
    }

    const activeCategories = categories.filter((c) => (catMap.get(c.id)?.length || 0) > 0);
    const catRadius = 380;
    const catAngleStep = activeCategories.length > 0 ? (2 * Math.PI) / activeCategories.length : 0;

    // Center root hub
    nodes.push({
      id: "root-hub",
      type: "default",
      position: { x: 0, y: 0 },
      data: { label: `X Bookmarks (${bookmarks.length})` },
      style: {
        background: isDark ? "#f4f4f5" : "#0f172a",
        color: isDark ? "#09090b" : "#ffffff",
        border: `1px solid ${themeDef.preview.border}`,
        borderRadius: "10px",
        padding: "12px 20px",
        fontWeight: 500,
        fontSize: "13px",
      },
    });

    activeCategories.forEach((cat, idx) => {
      const angle = idx * catAngleStep;
      const catX = Math.cos(angle) * catRadius;
      const catY = Math.sin(angle) * catRadius;

      const catBookmarks = catMap.get(cat.id) || [];

      nodes.push({
        id: `cat-${cat.id}`,
        type: "default",
        position: { x: catX, y: catY },
        data: {
          label: `${cat.name} (${catBookmarks.length})`,
          catId: cat.id,
          catName: cat.name,
        },
        style: {
          background: themeDef.preview.surface,
          color: isDark ? "#f4f4f5" : "#0f172a",
          border: `1.5px solid ${cat.color}`,
          borderRadius: "10px",
          padding: "10px 16px",
          fontWeight: 500,
          fontSize: "12px",
          cursor: "pointer",
        },
      });

      edges.push({
        id: `e-root-cat-${cat.id}`,
        source: "root-hub",
        target: `cat-${cat.id}`,
        style: { stroke: cat.color, strokeWidth: 1.5, opacity: isDark ? 0.65 : 0.75 },
        animated: false,
      });

      const tagFreq = new Map<string, BookmarkData[]>();
      for (const b of catBookmarks) {
        if (b.tags) {
          try {
            const tags: string[] = JSON.parse(b.tags);
            for (const t of tags) {
              if (!tagFreq.has(t)) tagFreq.set(t, []);
              tagFreq.get(t)!.push(b);
            }
          } catch {
            /* ignore */
          }
        }
      }

      const topTags = Array.from(tagFreq.entries())
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, 4);

      const tagRadius = 190;
      const tagAngleSpread = 0.8;
      const tagAngleStart = angle - tagAngleSpread / 2;
      const tagAngleStep = topTags.length > 1 ? tagAngleSpread / (topTags.length - 1) : 0;

      topTags.forEach(([tag, tagBms], tIdx) => {
        const tAngle = topTags.length === 1 ? angle : tagAngleStart + tIdx * tagAngleStep;
        const tagX = catX + Math.cos(tAngle) * tagRadius;
        const tagY = catY + Math.sin(tAngle) * tagRadius;

        const tagNodeId = `tag-${cat.id}-${tag}`;

        nodes.push({
          id: tagNodeId,
          type: "default",
          position: { x: tagX, y: tagY },
          data: {
            label: `#${tag} (${tagBms.length})`,
            tagName: tag,
          },
          style: {
            background: themeDef.preview.bg,
            color: isDark ? "#d4d4d8" : "#334155",
            border: `1px solid ${themeDef.preview.border}`,
            borderRadius: "6px",
            padding: "5px 10px",
            fontSize: "11px",
            fontFamily: "var(--font-mono)",
            cursor: "pointer",
          },
        });

        edges.push({
          id: `e-cat-${cat.id}-${tag}`,
          source: `cat-${cat.id}`,
          target: tagNodeId,
          style: {
            stroke: themeDef.preview.border,
            strokeWidth: 1.2,
            strokeDasharray: "4 4",
            opacity: 0.85,
          },
        });
      });
    });

    return { initialNodes: nodes, initialEdges: edges };
  }, [bookmarks, categories, isDark, themeDef]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.id === "root-hub") {
        setSelectedDrawerTitle(`Tüm Yer İmleri (${bookmarks.length})`);
        setDrawerBookmarks(bookmarks);
      } else if (node.id.startsWith("cat-")) {
        const catId = node.data?.catId as string;
        const catName = node.data?.catName as string;
        const filtered = bookmarks.filter((b) => (b.categoryId || "general") === catId);
        setSelectedDrawerTitle(`${catName} (${filtered.length})`);
        setDrawerBookmarks(filtered);
      } else if (node.id.startsWith("tag-")) {
        const tagName = node.data?.tagName as string;
        const filtered = bookmarks.filter((b) => {
          if (!b.tags) return false;
          try {
            return (JSON.parse(b.tags) as string[]).includes(tagName);
          } catch {
            return false;
          }
        });
        setSelectedDrawerTitle(`#${tagName} (${filtered.length})`);
        setDrawerBookmarks(filtered);
      }
    },
    [bookmarks]
  );

  return (
    <div className="relative w-full h-[calc(100vh-220px)] min-h-[480px] rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950 overflow-hidden">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        colorMode={isDark ? "dark" : "light"}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={1.5}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color={themeDef.preview.border} />
        <Controls className="!bg-white dark:!bg-zinc-900 !border !border-slate-200 dark:!border-zinc-800 !rounded-lg !shadow-none" />
        <MiniMap
          nodeStrokeWidth={2}
          zoomable
          pannable
          className="!bg-white/95 dark:!bg-zinc-900/95 !border !border-slate-200 dark:!border-zinc-800 !rounded-lg"
          maskColor={isDark ? "rgba(9, 9, 11, 0.7)" : "rgba(248, 250, 252, 0.7)"}
          nodeColor={(n) =>
            n.id === "root-hub" ? (isDark ? "#e4e4e7" : "#0f172a") : themeDef.preview.accent
          }
        />
      </ReactFlow>

      {/* Floating Instruction Badge */}
      <div className="absolute top-3.5 left-3.5 bg-white/95 dark:bg-zinc-900/95 backdrop-blur border border-slate-200/80 dark:border-zinc-800 px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-zinc-300 pointer-events-none flex items-center gap-2">
        <Info className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0" strokeWidth={1.5} />
        <span>Kategori veya etiket düğümüne tıklayarak ilgili yer imlerini açabilirsiniz.</span>
      </div>

      {/* Side Drawer */}
      {selectedDrawerTitle && (
        <aside
          aria-label="Seçili düğüm yer imleri"
          className="absolute top-0 right-0 w-96 max-w-full h-full bg-white/95 dark:bg-zinc-950/95 backdrop-blur border-l border-slate-200/80 dark:border-zinc-800 flex flex-col z-50"
        >
          <div className="h-12 px-4 border-b border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
            <h3 className="font-medium text-slate-900 dark:text-zinc-100 text-[13px] truncate">
              {selectedDrawerTitle}
            </h3>
            <div className="flex items-center gap-2 shrink-0">
              <Kbd>ESC</Kbd>
              <button
                type="button"
                onClick={() => setSelectedDrawerTitle(null)}
                aria-label="Paneli kapat"
                className="p-1 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-100 rounded-md hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-2.5">
            {drawerBookmarks.map((bm) => (
              <DrawerBookmarkItem key={bm.id} bm={bm} />
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
