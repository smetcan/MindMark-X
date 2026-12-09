export type ResolvedThemeId =
  | "light"
  | "warm-paper"
  | "slate-night"
  | "nordic-blue"
  | "deep-emerald"
  | "obsidian";

export type ThemeId = ResolvedThemeId | "system";

export interface ThemeDefinition {
  id: ResolvedThemeId;
  name: string;
  description: string;
  group: "light" | "dark";
  isDark: boolean;
  metaColor: string;
  preview: {
    bg: string;
    surface: string;
    border: string;
    accent: string;
  };
}

export const THEME_STORAGE_KEY = "mindmark-theme";

export const THEMES: ThemeDefinition[] = [
  {
    id: "light",
    name: "Aydınlık",
    description: "Klasik ferah beyaz",
    group: "light",
    isDark: false,
    metaColor: "#f8fafc",
    preview: {
      bg: "#f8fafc",
      surface: "#ffffff",
      border: "#cbd5e1",
      accent: "#0d9488",
    },
  },
  {
    id: "warm-paper",
    name: "Sıcak Kağıt",
    description: "Göz yormayan krem",
    group: "light",
    isDark: false,
    metaColor: "#f2ede4",
    preview: {
      bg: "#ede6d8",
      surface: "#faf7f0",
      border: "#d8cfc0",
      accent: "#0a7856",
    },
  },
  {
    id: "slate-night",
    name: "Gece Grisi",
    description: "Yumuşak kömür grisi",
    group: "dark",
    isDark: true,
    metaColor: "#14181e",
    preview: {
      bg: "#14181e",
      surface: "#1e242c",
      border: "#323a46",
      accent: "#10b981",
    },
  },
  {
    id: "nordic-blue",
    name: "Kuzey Mavisi",
    description: "Serin lacivert-gri ton",
    group: "dark",
    isDark: true,
    metaColor: "#0f1724",
    preview: {
      bg: "#0f1724",
      surface: "#182438",
      border: "#293b57",
      accent: "#06b6d4",
    },
  },
  {
    id: "deep-emerald",
    name: "Derin Zümrüt",
    description: "Koyu zümrüt yeşili",
    group: "dark",
    isDark: true,
    metaColor: "#081612",
    preview: {
      bg: "#081612",
      surface: "#0f241e",
      border: "#1d3e34",
      accent: "#10b981",
    },
  },
  {
    id: "obsidian",
    name: "Gece Siyahı",
    description: "Klasik tam karanlık",
    group: "dark",
    isDark: true,
    metaColor: "#09090b",
    preview: {
      bg: "#09090b",
      surface: "#18181b",
      border: "#2c2c31",
      accent: "#3b82f6",
    },
  },
];

const VALID_THEME_IDS = new Set<ThemeId>([
  "light",
  "warm-paper",
  "slate-night",
  "nordic-blue",
  "deep-emerald",
  "obsidian",
  "system",
]);

export function normalizeThemeId(raw: string | null | undefined): ThemeId {
  if (!raw) return "obsidian";
  if (raw === "dark") return "obsidian";
  if (VALID_THEME_IDS.has(raw as ThemeId)) {
    return raw as ThemeId;
  }
  return "obsidian";
}

export function isDarkTheme(id: ResolvedThemeId): boolean {
  const found = THEMES.find((t) => t.id === id);
  return found ? found.isDark : true;
}

export function getThemeDefinition(id: ResolvedThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) || THEMES[THEMES.length - 1];
}
