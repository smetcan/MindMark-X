"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Monitor, Palette } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { useFontSize } from "@/context/FontSizeContext";
import { getThemeDefinition } from "@/lib/themes";

interface ThemePickerProps {
  compact?: boolean;
  align?: "up" | "down";
}

export default function ThemePicker({ compact = false, align = "up" }: ThemePickerProps) {
  const { theme, resolvedTheme, setTheme, themes } = useTheme();
  const { scaleIndex, scales, setScaleIndex } = useFontSize();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeDef = getThemeDefinition(resolvedTheme);
  const lightThemes = themes.filter((t) => t.group === "light");
  const darkThemes = themes.filter((t) => t.group === "dark");

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={`Tema: ${theme === "system" ? `Sistem (${activeDef.name})` : activeDef.name}`}
        className={`flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900/70 hover:bg-slate-100 dark:hover:bg-zinc-800/80 text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer ${
          compact ? "h-8 w-8 justify-center p-0" : "w-full px-2.5 py-1.5 text-xs"
        }`}
      >
        {compact ? (
          <span
            className="h-3.5 w-3.5 rounded-full border border-slate-300 dark:border-zinc-600 shrink-0"
            style={{ backgroundColor: activeDef.preview.accent }}
          />
        ) : (
          <>
            <span className="flex items-center gap-2 min-w-0">
              <Palette className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 shrink-0" strokeWidth={1.5} />
              <span className="truncate font-medium">
                {theme === "system" ? "Sistem" : activeDef.name}
              </span>
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              <span className="flex items-center -space-x-1">
                <span
                  className="h-2.5 w-2.5 rounded-full border border-slate-300 dark:border-zinc-700"
                  style={{ backgroundColor: activeDef.preview.bg }}
                />
                <span
                  className="h-2.5 w-2.5 rounded-full border border-slate-300 dark:border-zinc-700"
                  style={{ backgroundColor: activeDef.preview.accent }}
                />
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 dark:text-zinc-500 transition-transform ${
                  open ? "rotate-180" : ""
                }`}
                strokeWidth={1.5}
              />
            </span>
          </>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tema ve arayüz ölçeği"
          className={`absolute z-50 w-64 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg p-3 space-y-3 ${
            align === "up" ? "bottom-full left-0 mb-2" : "top-full right-0 mt-2"
          }`}
        >
          {/* Theme Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Tema
              </span>
              <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                {activeDef.name}
              </span>
            </div>

            <div className="space-y-1">
              <div className="px-1 text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                Aydınlık
              </div>
              {lightThemes.map((t) => {
                const isSelected = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 font-medium"
                        : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center gap-0.5 shrink-0">
                        <span
                          className="h-3 w-3 rounded-sm border"
                          style={{
                            backgroundColor: t.preview.bg,
                            borderColor: t.preview.border,
                          }}
                        />
                        <span
                          className="h-3 w-1.5 rounded-sm"
                          style={{ backgroundColor: t.preview.accent }}
                        />
                      </span>
                      <span className="truncate">{t.name}</span>
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 text-slate-900 dark:text-zinc-100 shrink-0"
                        strokeWidth={1.5}
                      />
                    )}
                  </button>
                );
              })}

              <div className="px-1 pt-1 text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                Koyu
              </div>
              {darkThemes.map((t) => {
                const isSelected = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 font-medium"
                        : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="flex items-center gap-0.5 shrink-0">
                        <span
                          className="h-3 w-3 rounded-sm border"
                          style={{
                            backgroundColor: t.preview.bg,
                            borderColor: t.preview.border,
                          }}
                        />
                        <span
                          className="h-3 w-1.5 rounded-sm"
                          style={{ backgroundColor: t.preview.accent }}
                        />
                      </span>
                      <span className="truncate">{t.name}</span>
                    </span>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 text-slate-900 dark:text-zinc-100 shrink-0"
                        strokeWidth={1.5}
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setTheme("system")}
                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  theme === "system"
                    ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 font-medium"
                    : "text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Monitor className="h-3.5 w-3.5 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />
                  <span>Sistem</span>
                </span>
                {theme === "system" && (
                  <Check
                    className="h-3.5 w-3.5 text-slate-900 dark:text-zinc-100 shrink-0"
                    strokeWidth={1.5}
                  />
                )}
              </button>
            </div>
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-slate-200/80 dark:border-zinc-800" />

          {/* UI Scale Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Arayüz Ölçeği
              </span>
              <span className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-zinc-400">
                {scales[scaleIndex]?.name}
              </span>
            </div>

            <div className="grid grid-cols-5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-100/80 dark:bg-zinc-950 p-0.5">
              {scales.map((scale) => {
                const isActive = scale.index === scaleIndex;
                return (
                  <button
                    key={scale.index}
                    type="button"
                    onClick={() => setScaleIndex(scale.index)}
                    title={`${scale.name} (${scale.label})`}
                    className={`py-1 rounded-md font-mono text-[10px] tabular-nums transition-colors cursor-pointer ${
                      isActive
                        ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 font-medium shadow-2xs"
                        : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    {scale.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
