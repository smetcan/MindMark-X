"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Sidebar from "@/components/sidebar";
import BottomNav from "@/components/bottom-nav";
import ThemePicker from "@/components/theme-picker";

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 h-12 px-4 flex items-center justify-between bg-white/95 dark:bg-zinc-950/95 backdrop-blur border-b border-slate-200/80 dark:border-zinc-800">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-md bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-950 font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
              X
            </span>
            <span className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 truncate">
              MindMark X
            </span>
          </Link>

          <ThemePicker compact align="down" />
        </header>

        <main className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">{children}</main>
      </div>

      <BottomNav />
    </div>
  );
}
