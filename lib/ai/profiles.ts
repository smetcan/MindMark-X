export type AiProviderId = "google" | "openai" | "anthropic" | "deepseek" | "openrouter";

export interface AiProfile {
  id: string;
  provider: AiProviderId;
  model: string;
  apiKey: string;
  createdAt: string;
}

export interface ProviderMeta {
  id: AiProviderId;
  name: string;
  badge?: string;
  description: string;
  keyField: string;
  modelField: string;
  defaultModel: string;
  placeholder: string;
  envVar: string;
}

export const AI_PROVIDERS: ProviderMeta[] = [
  {
    id: "google",
    name: "Google Gemini",
    badge: "Önerilen",
    description: "Ücretsiz kota ve hızlı Vision OCR desteği",
    keyField: "google_api_key",
    modelField: "google_model",
    defaultModel: "gemini-2.5-flash",
    placeholder: "AIzaSy...",
    envVar: "GOOGLE_API_KEY",
  },
  {
    id: "openai",
    name: "OpenAI",
    description: "api.openai.com (GPT-4o, GPT-4o-mini)",
    keyField: "openai_api_key",
    modelField: "openai_model",
    defaultModel: "gpt-4o-mini",
    placeholder: "sk-proj-...",
    envVar: "OPENAI_API_KEY",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    description: "api.anthropic.com (Claude 3.5 Haiku/Sonnet)",
    keyField: "anthropic_api_key",
    modelField: "anthropic_model",
    defaultModel: "claude-3-5-haiku-20241022",
    placeholder: "sk-ant-...",
    envVar: "ANTHROPIC_API_KEY",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    description: "api.deepseek.com",
    keyField: "deepseek_api_key",
    modelField: "deepseek_model",
    defaultModel: "deepseek-chat",
    placeholder: "sk-...",
    envVar: "DEEPSEEK_API_KEY",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    description: "openrouter.ai (Çoklu model erişimi)",
    keyField: "openrouter_api_key",
    modelField: "openrouter_model",
    defaultModel: "deepseek/deepseek-chat",
    placeholder: "sk-or-v1-...",
    envVar: "OPENROUTER_API_KEY",
  },
];

export function isValidProviderId(val: unknown): val is AiProviderId {
  return (
    typeof val === "string" && AI_PROVIDERS.some((provider) => provider.id === val)
  );
}

export function getProviderMeta(id: string): ProviderMeta {
  return AI_PROVIDERS.find((p) => p.id === id) || AI_PROVIDERS[0];
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 10) {
    return `${"•".repeat(Math.max(4, trimmed.length - 2))}${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}

export function parseProfilesFromConfig(config: Record<string, string>): {
  profiles: AiProfile[];
  activeProfileId: string | null;
} {
  let profiles: AiProfile[] = [];

  if (typeof config.ai_profiles === "string") {
    try {
      const parsed = JSON.parse(config.ai_profiles);
      if (Array.isArray(parsed)) {
        profiles = parsed
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) && typeof item === "object"
          )
          .map((item) => {
            const provider = item.provider;
            const id = typeof item.id === "string" ? item.id.trim() : "";
            const apiKey = typeof item.apiKey === "string" ? item.apiKey.trim() : "";
            if (!isValidProviderId(provider) || !id || !apiKey) return null;
            const meta = getProviderMeta(provider);
            const model =
              typeof item.model === "string" && item.model.trim()
                ? item.model.trim()
                : meta.defaultModel;
            const createdAt =
              typeof item.createdAt === "string" ? item.createdAt : "";
            return { id, provider, model, apiKey, createdAt };
          })
          .filter((item): item is AiProfile => item !== null);
      }
    } catch {
      profiles = [];
    }
  } else {
    // Eski tekli ayar formatından otomatik göç
    for (const meta of AI_PROVIDERS) {
      const legacyKey = config[meta.keyField]?.trim();
      if (!legacyKey) continue;
      profiles.push({
        id: `legacy-${meta.id}`,
        provider: meta.id,
        model: config[meta.modelField]?.trim() || meta.defaultModel,
        apiKey: legacyKey,
        createdAt: "",
      });
    }
  }

  let activeProfileId: string | null = null;
  const savedActiveId = config.active_profile_id?.trim();
  if (savedActiveId && profiles.some((p) => p.id === savedActiveId)) {
    activeProfileId = savedActiveId;
  } else if (config.active_provider) {
    const byProvider = profiles.find((p) => p.provider === config.active_provider);
    if (byProvider) activeProfileId = byProvider.id;
  }
  if (!activeProfileId && profiles.length > 0) {
    activeProfileId = profiles[0].id;
  }

  return { profiles, activeProfileId };
}

export function resolveActiveAiConfig(
  config: Record<string, string>,
  env: Record<string, string | undefined> = {}
): {
  provider: AiProviderId;
  model: string;
  apiKey: string;
  profileId: string | null;
} {
  const { profiles, activeProfileId } = parseProfilesFromConfig(config);
  const active = profiles.find((p) => p.id === activeProfileId);

  if (active) {
    const meta = getProviderMeta(active.provider);
    return {
      provider: active.provider,
      model: active.model || meta.defaultModel,
      apiKey: active.apiKey || (env[meta.envVar]?.trim() ?? ""),
      profileId: active.id,
    };
  }

  const fallbackProvider: AiProviderId = isValidProviderId(config.active_provider)
    ? config.active_provider
    : "google";
  const meta = getProviderMeta(fallbackProvider);
  return {
    provider: fallbackProvider,
    model: config[meta.modelField]?.trim() || meta.defaultModel,
    apiKey: config[meta.keyField]?.trim() || env[meta.envVar]?.trim() || "",
    profileId: null,
  };
}
