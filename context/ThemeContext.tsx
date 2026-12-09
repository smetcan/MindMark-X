"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  THEMES,
  THEME_STORAGE_KEY,
  getThemeDefinition,
  isDarkTheme,
  normalizeThemeId,
  type ResolvedThemeId,
  type ThemeDefinition,
  type ThemeId,
} from "@/lib/themes";

interface ThemeContextValue {
  theme: ThemeId;
  resolvedTheme: ResolvedThemeId;
  isDark: boolean;
  setTheme: (next: ThemeId) => void;
  themes: ThemeDefinition[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const themeListeners = new Set<() => void>();

function emitThemeChange() {
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeThemeStore(callback: () => void) {
  themeListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === THEME_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getThemeSnapshot(): ThemeId {
  try {
    return normalizeThemeId(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "obsidian";
  }
}

function getThemeServerSnapshot(): ThemeId {
  return "obsidian";
}

function subscribeSystemColorScheme(callback: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getSystemPrefersDarkSnapshot(): boolean {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return true;
  }
}

function getSystemPrefersDarkServerSnapshot(): boolean {
  return true;
}

function applyThemeToDom(resolved: ResolvedThemeId) {
  if (typeof document === "undefined") return;
  const dark = isDarkTheme(resolved);
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";

  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = getThemeDefinition(resolved).metaColor;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeThemeStore,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const prefersDark = useSyncExternalStore(
    subscribeSystemColorScheme,
    getSystemPrefersDarkSnapshot,
    getSystemPrefersDarkServerSnapshot
  );

  const resolvedTheme: ResolvedThemeId =
    theme === "system" ? (prefersDark ? "obsidian" : "light") : theme;
  const isDark = isDarkTheme(resolvedTheme);

  useEffect(() => {
    applyThemeToDom(resolvedTheme);
  }, [resolvedTheme]);

  const setTheme = useCallback((next: ThemeId) => {
    const normalized = normalizeThemeId(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors in restricted contexts
    }
    const resolved: ResolvedThemeId =
      normalized === "system"
        ? getSystemPrefersDarkSnapshot()
          ? "obsidian"
          : "light"
        : normalized;
    applyThemeToDom(resolved);
    emitThemeChange();
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark,
        setTheme,
        themes: THEMES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
