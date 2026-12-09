"use client";

import React, { useState } from "react";
import { Check } from "lucide-react";

interface PageHeaderProps {
  title: string;
  description?: string;
  context?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, context, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-zinc-800">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-medium tracking-[-0.02em] text-slate-900 dark:text-zinc-100">
            {title}
          </h1>
          {context && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-slate-200/80 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-900 font-mono text-xs tabular-nums font-medium text-slate-600 dark:text-zinc-300">
              {context}
            </span>
          )}
        </div>
        {description && (
          <p className="text-[13px] text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {actions && <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>}
    </header>
  );
}

interface SectionPanelProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  badge?: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionPanel({
  title,
  subtitle,
  icon,
  badge,
  count,
  action,
  children,
  className = "",
}: SectionPanelProps) {
  return (
    <section
      className={`rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 overflow-hidden ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 border-b border-slate-200/80 dark:border-zinc-800 ${
          subtitle ? "py-3" : "h-11"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-[13px] font-medium text-slate-900 dark:text-zinc-100 truncate">
                {title}
              </h2>
              {typeof count === "number" && (
                <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-zinc-500">
                  {count}
                </span>
              )}
              {badge && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 font-mono text-[10px] text-slate-500 dark:text-zinc-400 shrink-0">
                  {badge}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}

export type StatusDotTone = "emerald" | "amber" | "rose" | "blue" | "indigo" | "neutral";

const TONE_DOT_CLASSES: Record<StatusDotTone, string> = {
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  blue: "bg-blue-500",
  indigo: "bg-indigo-500",
  neutral: "bg-slate-400 dark:bg-zinc-500",
};

interface StatusDotProps {
  tone: StatusDotTone;
  label?: string;
  className?: string;
}

export function StatusDot({ tone, label, className = "" }: StatusDotProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full shrink-0 ${TONE_DOT_CLASSES[tone]}`}
        aria-hidden="true"
      />
      {label && <span className="truncate">{label}</span>}
    </span>
  );
}

interface KbdProps {
  children: React.ReactNode;
  className?: string;
}

export function Kbd({ children, className = "" }: KbdProps) {
  return (
    <kbd
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] border border-slate-200 dark:border-zinc-700/80 bg-slate-100/80 dark:bg-zinc-800/90 font-mono text-[10px] font-normal text-slate-500 dark:text-zinc-400 leading-none ${className}`}
    >
      {children}
    </kbd>
  );
}

interface IdCopyButtonProps {
  id?: string;
  title?: string;
  className?: string;
}

export function IdCopyButton({
  id,
  title = "Kayıt ID kopyala",
  className = "",
}: IdCopyButtonProps) {
  const [copied, setCopied] = useState(false);

  if (!id) return null;

  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={title}
      className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 transition-colors duration-150 cursor-pointer shrink-0 ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-teal-600 dark:text-emerald-400" strokeWidth={1.75} />
          <span className="text-teal-700 dark:text-emerald-400">Kopyalandı</span>
        </>
      ) : (
        <span>#{id.substring(0, 7)}</span>
      )}
    </button>
  );
}
