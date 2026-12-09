"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Cpu,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Upload,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSidebar } from "@/context/SidebarContext";
import ThemePicker from "@/components/theme-picker";
import { Kbd, StatusDot } from "@/components/ui/primitives";

const NAV_ITEMS = [
  { href: "/", label: "Yer İmleri", icon: Bookmark },
  { href: "/mindmap", label: "Zihin Haritası", icon: Network },
  { href: "/pipeline", label: "AI Analiz Merkezi", icon: Cpu },
  { href: "/import", label: "İçe Aktar", icon: Upload },
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

function subscribeEmpty() {
  return () => {};
}

function getEnvLabelSnapshot(): string {
  try {
    return window.location.hostname.endsWith("yapaykit.com")
      ? "YapayKit Toolbox"
      : "Localhost";
  } catch {
    return "Localhost";
  }
}

function getEnvLabelServerSnapshot(): string {
  return "MindMark X";
}

export default function Sidebar() {
  const pathname = usePathname();
  const { collapsed, toggle } = useSidebar();
  const [stats, setStats] = useState<{ total: number; success: number } | null>(null);
  const envLabel = useSyncExternalStore(
    subscribeEmpty,
    getEnvLabelSnapshot,
    getEnvLabelServerSnapshot
  );

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (active && data.stats) setStats(data.stats);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const progressPercent =
    stats && stats.total > 0 ? Math.min(100, Math.round((stats.success / stats.total) * 100)) : 0;

  return (
    <aside className="hidden md:flex flex-col h-screen sticky top-0 shrink-0 w-[var(--sidebar-width)] transition-[width] duration-200 ease-[var(--ease-ui)] bg-white dark:bg-zinc-950 border-r border-slate-200/80 dark:border-zinc-800 select-none">
      {/* Top Utility Strip */}
      <div
        className={`h-10 px-3 border-b border-slate-200/80 dark:border-zinc-800 flex items-center ${
          collapsed ? "justify-center" : "justify-between"
        }`}
      >
        {!collapsed && (
          <a
            href="https://www.yapaykit.com"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors truncate"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>YapayKit</span>
          </a>
        )}
        <button
          type="button"
          onClick={toggle}
          title={collapsed ? "Kenar çubuğunu aç (Ctrl+B)" : "Kenar çubuğunu daralt (Ctrl+B)"}
          aria-label={collapsed ? "Kenar çubuğunu aç" : "Kenar çubuğunu daralt"}
          className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer shrink-0"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {/* Brand */}
      <div
        className={`px-3.5 py-4 border-b border-slate-200/80 dark:border-zinc-800 flex items-center ${
          collapsed ? "justify-center" : "gap-2.5"
        }`}
      >
        <div className="w-7 h-7 rounded-md bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-mono text-xs font-semibold flex items-center justify-center shrink-0">
          X
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-900 dark:text-zinc-100 text-[13px] tracking-[-0.01em] truncate">
                MindMark X
              </span>
              <span className="font-mono text-[10px] px-1 py-0.5 rounded border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 leading-none">
                AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
              X Knowledge
            </p>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto custom-scrollbar">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={`h-[34px] flex items-center rounded-md text-[13px] font-medium transition-colors ${
                collapsed ? "justify-center px-0" : "gap-2.5 px-2.5"
              } ${
                isActive
                  ? "bg-slate-100 dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900/50"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive
                    ? "text-slate-900 dark:text-zinc-100"
                    : "text-slate-400 dark:text-zinc-500"
                }`}
                strokeWidth={1.5}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Mini Stats Card */}
      {!collapsed && stats && (
        <div className="mx-3 mb-3 p-3 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 space-y-2 text-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span>Toplam</span>
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-zinc-100">
              {stats.total}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-zinc-400">
            <span>Analiz</span>
            <span className="font-mono tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
              {stats.success}
            </span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-zinc-800 h-1 rounded-full overflow-hidden">
            <div
              className="bg-slate-900 dark:bg-zinc-200 h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer: Theme Picker & Environment */}
      <div
        className={`p-3 border-t border-slate-200/80 dark:border-zinc-800 space-y-2.5 ${
          collapsed ? "flex flex-col items-center" : ""
        }`}
      >
        <ThemePicker compact={collapsed} align="up" />

        {!collapsed && (
          <div className="flex items-center justify-between px-0.5 text-[11px] text-slate-400 dark:text-zinc-500">
            <StatusDot tone="emerald" label={envLabel} className="text-[11px]" />
            <Kbd>Ctrl+B</Kbd>
          </div>
        )}
      </div>
    </aside>
  );
}
