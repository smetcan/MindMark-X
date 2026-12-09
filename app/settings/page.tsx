"use client";

import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Save, Plus, Trash2, CheckCircle2, Eye, EyeOff, Key, FolderSync } from "lucide-react";

interface Category {
  id: string;
  name: string;
  color: string;
  description: string;
}

interface ProviderDef {
  id: "google" | "openai" | "anthropic" | "deepseek" | "openrouter";
  name: string;
  badge?: string;
  description: string;
  keyField: string;
  modelField: string;
  defaultModel: string;
  placeholder: string;
  envVar: string;
}

const AI_PROVIDERS: ProviderDef[] = [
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

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({
    active_provider: "google",
    google_api_key: "",
    google_model: "gemini-2.5-flash",
    openai_api_key: "",
    openai_model: "gpt-4o-mini",
    anthropic_api_key: "",
    anthropic_model: "claude-3-5-haiku-20241022",
    deepseek_api_key: "",
    deepseek_model: "deepseek-chat",
    openrouter_api_key: "",
    openrouter_model: "deepseek/deepseek-chat",
    enable_vision: "true",
    obsidian_vault_path: "C:\\Users\\smetc\\Documents\\Obsidian Vault\\30-Kaynaklar\\X Yer İmlerim",
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [envProviders, setEnvProviders] = useState<Record<string, boolean>>({});
  const [showApiKey, setShowApiKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [syncingObsidian, setSyncingObsidian] = useState(false);
  const [obsidianResult, setObsidianResult] = useState<{
    created: number;
    skipped: number;
    total: number;
    time: string;
  } | null>(null);
  const [obsidianError, setObsidianError] = useState<string | null>(null);

  // New category form state
  const [newCat, setNewCat] = useState({ id: "", name: "", color: "#3b82f6", description: "" });

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }));
        if (data.categories) setCategories(data.categories);
        if (data.envProviders) setEnvProviders(data.envProviders);
      })
      .catch(() => {});
  }, []);

  const activeProvider =
    AI_PROVIDERS.find((p) => p.id === settings.active_provider) || AI_PROVIDERS[0];
  const configuredProviders = AI_PROVIDERS.filter(
    (p) => Boolean(settings[p.keyField]?.trim()) || Boolean(envProviders[p.id])
  );
  const activeHasDbKey = Boolean(settings[activeProvider.keyField]?.trim());
  const activeHasEnvKey = Boolean(envProviders[activeProvider.id]);

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (err) {
      alert("Ayarlar kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const handleSyncObsidian = async () => {
    setSyncingObsidian(true);
    setObsidianResult(null);
    setObsidianError(null);
    try {
      const res = await fetch("/api/export/obsidian", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vaultPath: settings.obsidian_vault_path }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Obsidian senkronizasyonu başarısız oldu.");
      }
      setObsidianResult({
        created: data.created,
        skipped: data.skipped,
        total: data.total,
        time: new Date().toLocaleTimeString("tr-TR"),
      });
    } catch (err: any) {
      setObsidianError(err.message || "Bilinmeyen bir hata oluştu.");
    } finally {
      setSyncingObsidian(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.id || !newCat.name) {
      alert("Lütfen kategori ID (slug) ve adını girin.");
      return;
    }

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", category: newCat }),
      });
      if (res.ok) {
        setCategories((prev) => [...prev, newCat]);
        setNewCat({ id: "", name: "", color: "#3b82f6", description: "" });
      }
    } catch (err) {
      alert("Kategori eklenemedi.");
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm(`"${id}" kategorisini silmek istediğinize emin misiniz?`)) return;
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", category: { id } }),
      });
      if (res.ok) {
        setCategories((prev) => prev.filter((c) => c.id !== id));
      }
    } catch (err) {
      alert("Kategori silinemedi.");
    }
  };

  return (
    <div className="p-8 max-w-4xl mx-auto w-full space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-zinc-100 flex items-center gap-2.5">
          <SettingsIcon className="text-blue-500" size={26} />
          Uygulama Ayarları
        </h1>
        <p className="text-sm text-zinc-400 mt-1">
          Yapay zeka sağlayıcılarınızı, API anahtarlarınızı ve kategori şemanızı yönetin.
        </p>
      </div>

      {/* AI Providers Section */}
      <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Key size={18} className="text-blue-400" /> Yapay Zeka Sağlayıcısı
          </h2>
          {activeProvider.badge && (
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              {activeProvider.badge}
            </span>
          )}
        </div>

        {/* Single Unified Provider Form */}
        <div className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-800/80 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="ai-provider-select"
                className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5"
              >
                Aktif Sağlayıcı
              </label>
              <select
                id="ai-provider-select"
                value={activeProvider.id}
                onChange={(e) => {
                  setSettings({ ...settings, active_provider: e.target.value });
                  setShowApiKey(false);
                }}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-medium text-zinc-100 focus:outline-none focus:border-blue-500/60"
              >
                {AI_PROVIDERS.map((p) => {
                  const isConfigured =
                    Boolean(settings[p.keyField]?.trim()) || Boolean(envProviders[p.id]);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {isConfigured ? " ✓" : ""}
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-zinc-500 mt-1.5">{activeProvider.description}</p>
            </div>

            <div>
              <label
                htmlFor="ai-provider-model"
                className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5"
              >
                Model
              </label>
              <input
                id="ai-provider-model"
                type="text"
                value={settings[activeProvider.modelField] ?? activeProvider.defaultModel}
                onChange={(e) =>
                  setSettings({ ...settings, [activeProvider.modelField]: e.target.value })
                }
                placeholder={activeProvider.defaultModel}
                className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
              />
              <p className="text-[11px] text-zinc-500 mt-1.5">
                Varsayılan: <span className="font-mono text-zinc-400">{activeProvider.defaultModel}</span>
              </p>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="ai-provider-apikey"
                className="text-xs font-semibold text-zinc-400 uppercase tracking-wider"
              >
                {activeProvider.name} API Key
              </label>
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                  activeHasDbKey
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    : activeHasEnvKey
                    ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                    : "bg-zinc-800 text-zinc-400 border-zinc-700"
                }`}
              >
                {activeHasDbKey
                  ? "SQLite'da kayıtlı"
                  : activeHasEnvKey
                  ? `.env (${activeProvider.envVar}) aktif`
                  : "Anahtar girilmedi"}
              </span>
            </div>

            <div className="relative">
              <input
                id="ai-provider-apikey"
                type={showApiKey ? "text" : "password"}
                value={settings[activeProvider.keyField] || ""}
                onChange={(e) =>
                  setSettings({ ...settings, [activeProvider.keyField]: e.target.value })
                }
                placeholder={activeProvider.placeholder}
                className="w-full pl-3.5 pr-10 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((prev) => !prev)}
                aria-label={showApiKey ? "API anahtarını gizle" : "API anahtarını göster"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
              >
                {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {configuredProviders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-zinc-500">Tanımlı sağlayıcılar:</span>
              {configuredProviders.map((p) => {
                const isSelected = p.id === activeProvider.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSettings({ ...settings, active_provider: p.id });
                      setShowApiKey(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      isSelected
                        ? "bg-blue-600/20 text-blue-300 border-blue-500/40"
                        : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:border-zinc-700"
                    }`}
                  >
                    ✓ {p.name}
                  </button>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-zinc-500 pt-1 border-t border-zinc-800/80">
            Buraya girdiğiniz API anahtarı yerel SQLite veritabanına (VPS&apos;te <code className="text-zinc-400">chmod 600</code>) kaydedilir. Boş bırakılırsa sunucudaki <code className="text-zinc-400">{activeProvider.envVar}</code> ortam değişkeni kullanılır.
          </p>
        </div>

        {/* Vision OCR Toggle */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-950/40 border border-zinc-800/80">
          <div className="flex items-center gap-3">
            <Eye size={18} className="text-blue-400" />
            <div>
              <span className="font-semibold text-sm text-zinc-200">Görsel Analizi & OCR</span>
              <p className="text-xs text-zinc-500">
                Görsel içeren tweetlerde resimdeki metinleri (OCR) okuyup yapay zeka analizine katar.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enable_vision === "true"}
            onChange={(e) =>
              setSettings({ ...settings, enable_vision: e.target.checked ? "true" : "false" })
            }
            className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
          />
        </div>

        {/* Save Button */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {saved && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium animate-in fade-in">
              <CheckCircle2 size={15} /> Ayarlar kaydedildi!
            </span>
          )}
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Save size={15} /> {saving ? "Kaydediliyor..." : "Ayarları Kaydet"}
          </button>
        </div>
      </div>

      {/* Category Management Section */}
      <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 mb-1">Kategori Yönetimi</h2>
          <p className="text-xs text-zinc-400">
            Yapay zekanın tweetleri sınıflandırırken kullanacağı kategori listesi. İstediğiniz gibi yeni kategoriler ekleyebilirsiniz.
          </p>
        </div>

        {/* Existing Categories Table */}
        <div className="space-y-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between text-xs gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="font-semibold text-zinc-200 shrink-0">{cat.name}</span>
                <span className="font-mono text-zinc-500 text-[11px] shrink-0">[{cat.id}]</span>
                <span className="text-zinc-500 truncate hidden md:inline">{cat.description}</span>
              </div>
              <button
                onClick={() => handleDeleteCategory(cat.id)}
                className="text-zinc-500 hover:text-red-400 p-1"
                title="Kategoriyi Sil"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* Add New Category Form */}
        <form onSubmit={handleAddCategory} className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-3">
          <span className="font-semibold text-xs text-zinc-300 uppercase tracking-wider">Yeni Kategori Ekle</span>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Slug (örn: mobile-dev)"
              value={newCat.id}
              onChange={(e) => setNewCat({ ...newCat, id: e.target.value })}
              className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-blue-500/60"
            />
            <input
              type="text"
              placeholder="Görünen İsim (örn: Mobil Geliştirme)"
              value={newCat.name}
              onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
              className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-blue-500/60"
            />
            <input
              type="text"
              placeholder="Açıklama (Model için kılavuz)"
              value={newCat.description}
              onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
              className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-blue-500/60"
            />
            <div className="flex gap-2">
              <input
                type="color"
                value={newCat.color}
                onChange={(e) => setNewCat({ ...newCat, color: e.target.value })}
                className="w-10 h-9 p-1 bg-zinc-900 border border-zinc-800 rounded-lg cursor-pointer shrink-0"
              />
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors"
              >
                <Plus size={14} /> Ekle
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Obsidian Vault Integration */}
      <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
              <FolderSync size={18} className="text-purple-400" /> Obsidian Vault Senkronizasyonu
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Yapay zeka ile analiz edilmiş tweetleri, Türkçe özetleri ve etiketleri yerel Obsidian kütüphanenize atomik Markdown notları olarak aktarın.
            </p>
          </div>
          <span className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20 shrink-0">
            Local-First
          </span>
        </div>

        <div className="p-4 rounded-xl bg-zinc-950/60 border border-zinc-800/80 space-y-3">
          <label className="block text-xs font-semibold text-zinc-300">
            Obsidian Vault / Hedef Klasör Yolu
          </label>
          <input
            type="text"
            value={settings.obsidian_vault_path || ""}
            onChange={(e) => setSettings({ ...settings, obsidian_vault_path: e.target.value })}
            placeholder="C:\Users\...\Obsidian Vault\30-Kaynaklar\X Yer İmlerim"
            className="w-full px-3.5 py-2.5 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-purple-500/60"
          />
          <p className="text-[11px] text-zinc-500">
            Her tweet ilgili kategorisinin alt klasörüne (örneğin <span className="text-zinc-400 font-mono">📁 Yapay Zeka & ML</span>) YAML frontmatter, Türkçe AI özeti callout'u ve çift köşeli kategori bağlantılarıyla (<span className="text-zinc-400 font-mono">[[Kategori]]</span>) kaydedilir.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-1">
          <div className="text-xs">
            {obsidianResult && (
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium animate-in fade-in">
                <CheckCircle2 size={15} />
                {obsidianResult.total} yer imi güncellendi ({obsidianResult.created} yeni, {obsidianResult.skipped} değişmemiş) — {obsidianResult.time}
              </span>
            )}
            {obsidianError && (
              <span className="text-red-400 font-medium">
                Hata: {obsidianError}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleSyncObsidian}
            disabled={syncingObsidian}
            className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-purple-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            <FolderSync size={15} className={syncingObsidian ? "animate-spin" : ""} />
            {syncingObsidian ? "Senkronize Ediliyor..." : "Obsidian'a Şimdi Senkronize Et"}
          </button>
        </div>
      </div>

      {/* Database Management & Reset */}
      <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Trash2 className="text-red-400" size={18} />
            Veritabanı Yönetimi & Sıfırlama
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            İçe aktarılan yer imlerini temizleyebilir ve arşivi sıfırdan yeniden yükleyebilirsiniz.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-red-950/20 border border-red-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-medium text-red-200">Tüm Yer İmlerini Sil</h4>
            <p className="text-xs text-red-300/70 mt-0.5">
              Kayıtlı tüm tweetler, AI özetleri ve etiketler silinir. Kategori tanımlarınız ve API anahtarlarınız korunur.
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              if (!confirm("Tüm yer imlerini silmek istediğinize emin misiniz? Kategoriler ve API anahtarlarınız korunacaktır.")) return;
              try {
                const res = await fetch("/api/bookmarks?all=true", { method: "DELETE" });
                if (res.ok) {
                  alert("Tüm yer imleri başarıyla temizlendi.");
                } else {
                  alert("Silme işlemi başarısız oldu.");
                }
              } catch (err) {
                alert("Hata oluştu.");
              }
            }}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold shrink-0 transition-colors shadow-sm"
          >
            Tüm Yer İmlerini Temizle
          </button>
        </div>
      </div>
    </div>
  );
}