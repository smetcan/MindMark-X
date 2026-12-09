"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export const UI_SCALE_STORAGE_KEY = "mindmark-ui-scale-index";
const DEFAULT_SCALE_INDEX = 2;

export interface UiScaleOption {
  index: number;
  label: string;
  name: string;
  percent: string;
}

export const UI_SCALES: UiScaleOption[] = [
  { index: 0, label: "85%", name: "Kompakt", percent: "85%" },
  { index: 1, label: "92%", name: "Küçük", percent: "92%" },
  { index: 2, label: "100%", name: "Normal", percent: "100%" },
  { index: 3, label: "110%", name: "Büyük", percent: "110%" },
  { index: 4, label: "120%", name: "Çok Büyük", percent: "120%" },
];

interface FontSizeContextValue {
  scaleIndex: number;
  currentScale: UiScaleOption;
  scales: UiScaleOption[];
  setScaleIndex: (index: number) => void;
}

const FontSizeContext = createContext<FontSizeContextValue | null>(null);

const scaleListeners = new Set<() => void>();

function emitScaleChange() {
  for (const listener of scaleListeners) {
    listener();
  }
}

function clampScaleIndex(raw: number): number {
  if (Number.isNaN(raw) || raw < 0 || raw >= UI_SCALES.length) {
    return DEFAULT_SCALE_INDEX;
  }
  return raw;
}

function subscribeScaleStore(callback: () => void) {
  scaleListeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === UI_SCALE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    scaleListeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getScaleSnapshot(): number {
  try {
    const raw = window.localStorage.getItem(UI_SCALE_STORAGE_KEY);
    if (raw === null) return DEFAULT_SCALE_INDEX;
    return clampScaleIndex(parseInt(raw, 10));
  } catch {
    return DEFAULT_SCALE_INDEX;
  }
}

function getScaleServerSnapshot(): number {
  return DEFAULT_SCALE_INDEX;
}

function applyScaleToDom(index: number) {
  if (typeof document === "undefined") return;
  const option = UI_SCALES[clampScaleIndex(index)];
  document.documentElement.style.setProperty("--ui-scale-percent", option.percent);
}

export function FontSizeProvider({ children }: { children: ReactNode }) {
  const scaleIndex = useSyncExternalStore(
    subscribeScaleStore,
    getScaleSnapshot,
    getScaleServerSnapshot
  );

  const currentScale = UI_SCALES[clampScaleIndex(scaleIndex)];

  useEffect(() => {
    applyScaleToDom(scaleIndex);
  }, [scaleIndex]);

  const setScaleIndex = useCallback((index: number) => {
    const clamped = clampScaleIndex(index);
    try {
      window.localStorage.setItem(UI_SCALE_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage write errors
    }
    applyScaleToDom(clamped);
    emitScaleChange();
  }, []);

  return (
    <FontSizeContext.Provider
      value={{
        scaleIndex,
        currentScale,
        scales: UI_SCALES,
        setScaleIndex,
      }}
    >
      {children}
    </FontSizeContext.Provider>
  );
}

export function useFontSize(): FontSizeContextValue {
  const ctx = useContext(FontSizeContext);
  if (!ctx) {
    throw new Error("useFontSize must be used inside FontSizeProvider");
  }
  return ctx;
}
