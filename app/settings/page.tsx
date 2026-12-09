"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  FolderSync,
  Key,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import {
  AI_PROVIDERS,
  getProviderMeta,
  maskApiKey,
  type AiProfile,
  type AiProviderId,
} from "@/lib/ai/profiles";
import { useDialog } from "@/components/dialog-provider";
import { PageHeader, SectionPanel, StatusDot } from "@/components/ui/primitives";

interface Category {
  id: string;
  name: string;
  color: string;
  description: string;
}

export default function SettingsPage() {
  const { showAlert, showConfirm } = useDialog();
  const [settings, setSettings] = useState<Record<string, string>>({
    active_provider: "google",
    enable_vision: "true",
    obsidian_vault_path:
      "C:\\Users\\smetc\\Documents\\Obsidian Vault\\30-Kaynaklar\\X Yer İmlerim",
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [envProviders, setEnvProviders] = useState<Record<string, boolean>>({});
  const [profiles, setProfiles] = useState<AiProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [newProfile, setNewProfile] = useState<{
    provider: AiProviderId;
    model: string;
    apiKey: string;
  }>({
    provider: "google",
    model: "gemini-2.5-flash",
    apiKey: "",
  });
  const [showNewKey, setShowNewKey] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);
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
        if (Array.isArray(data.profiles)) setProfiles(data.profiles);
        if (data.activeProfileId !== undefined) setActiveProfileId(data.activeProfileId);
      })
      .catch(() => {});
  }, []);

  const flashProfileFeedback = (msg: string) => {
    setProfileFeedback(msg);
    setTimeout(() => setProfileFeedback(null), 3000);
  };

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfile.apiKey.trim()) {
      await showAlert({
        title: "Eksik Bilgi",
        message: "Lütfen bir API Key girin.",
        variant: "warning",
      });
      return;
    }

    setProfileBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          provider: newProfile.provider,
          model: newProfile.model,
          apiKey: newProfile.apiKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "Hata",
          message: data.error || "Profil eklenemedi.",
          variant: "error",
        });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      setNewProfile((prev) => ({ ...prev, apiKey: "" }));
      setShowNewKey(false);
      flashProfileFeedback("Profil eklendi");
    } catch {
      await showAlert({
        title: "Hata",
        message: "Profil eklenirken hata oluştu.",
        variant: "error",
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleActivateProfile = async (id: string) => {
    setProfileBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", id }),
      });
      const data = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "Hata",
          message: data.error || "Aktif profil değiştirilemedi.",
          variant: "error",
        });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      flashProfileFeedback("Aktif sağlayıcı güncellendi");
    } catch {
      await showAlert({
        title: "Hata",
        message: "Aktif profil güncellenemedi.",
        variant: "error",
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleDeleteProfile = async (profile: AiProfile) => {
    const meta = getProviderMeta(profile.provider);
    const confirmed = await showConfirm({
      title: "Profili Sil",
      message: `${meta.name} (${profile.model}) profilini silmek istediğinize emin misiniz?`,
      variant: "danger",
      confirmText: "Sil",
    });
    if (!confirmed) {
      return;
    }
    setProfileBusy(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: profile.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        await showAlert({
          title: "Hata",
          message: data.error || "Profil silinemedi.",
          variant: "error",
        });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      flashProfileFeedback("Profil silindi");
    } catch {
      await showAlert({
        title: "Hata",
        message: "Profil silinirken hata oluştu.",
        variant: "error",
      });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleToggleVision = async (checked: boolean) => {
    const nextValue = checked ? "true" : "false";
    setSettings((prev) => ({ ...prev, enable_vision: nextValue }));
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enable_vision: nextValue }),
      });
      if (res.ok) {
        flashProfileFeedback("Görsel analizi ayarı kaydedildi");
      } else {
        await showAlert({
          title: "Hata",
          message: "Görsel analizi ayarı kaydedilemedi.",
          variant: "error",
        });
      }
    } catch {
      await showAlert({
        title: "Hata",
        message: "Görsel analizi ayarı kaydedilemedi.",
        variant: "error",
      });
    }
  };

  const selectedMeta = getProviderMeta(newProfile.provider);
  const activeEnvList = AI_PROVIDERS.filter((p) => Boolean(envProviders[p.id]));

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
    } catch (err: unknown) {
      setObsidianError(err instanceof Error ? err.message : "Bilinmeyen bir hata oluştu.");
    } finally {
      setSyncingObsidian(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.id || !newCat.name) {
      await showAlert({
        title: "Eksik Bilgi",
        message: "Lütfen kategori ID (slug) ve adını girin.",
        variant: "warning",
      });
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
      } else {
        await showAlert({ title: "Hata", message: "Kategori eklenemedi.", variant: "error" });
      }
    } catch {
      await showAlert({ title: "Hata", message: "Kategori eklenemedi.", variant: "error" });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const confirmed = await showConfirm({
      title: "Kategoriyi Sil",
      message: `"${id}" kategorisini silmek istediğinize emin misiniz?`,
      variant: "danger",
      confirmText: "Sil",
    });
    if (!confirmed) return;
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", category: { id } }),
      });
      if (res.ok) {
        setCategories((prev) => prev.filter((c) => c.id !== id));
      } else {
        await showAlert({ title: "Hata", message: "Kategori silinemedi.", variant: "error" });
      }
    } catch {
      await showAlert({ title: "Hata", message: "Kategori silinemedi.", variant: "error" });
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-5xl mx-auto w-full space-y-6">
      <PageHeader
        title="Ayarlar"
        description="Yapay zeka sağlayıcılarınızı, API anahtarlarınızı, kategori şemanızı ve yerel entegrasyonlarınızı yönetin."
      />

      {/* Section 1: AI Providers & API Keys */}
      <SectionPanel
        title="Yapay Zeka Sağlayıcıları & API Anahtarları"
        subtitle="Birden fazla sağlayıcı, model ve API anahtarı ekleyip tek tıkla aktif olanı seçebilirsiniz."
        icon={<Key className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />}
        count={profiles.length}
        action={
          profileFeedback ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{profileFeedback}</span>
            </span>
          ) : activeEnvList.length > 0 ? (
            <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              .env fallback: {activeEnvList.map((p) => p.name).join(", ")}
            </span>
          ) : undefined
        }
      >
        {/* Saved Profiles List */}
        {profiles.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 dark:text-zinc-400 text-center">
            Henüz kayıtlı API anahtarı yok. Aşağıdaki formdan sağlayıcı, model ve anahtar
            ekleyebilirsiniz.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-zinc-800">
            {profiles.map((profile) => {
              const meta = getProviderMeta(profile.provider);
              const isActive = profile.id === activeProfileId;
              const isRevealed = Boolean(revealedIds[profile.id]);

              return (
                <div
                  key={profile.id}
                  className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isActive
                      ? "bg-slate-50/80 dark:bg-zinc-900"
                      : "hover:bg-slate-50/50 dark:hover:bg-zinc-900/40"
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium text-slate-900 dark:text-zinc-100">
                        {meta.name}
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-300">
                        {profile.model}
                      </span>
                      {isActive && (
                        <StatusDot
                          tone="emerald"
                          label="Aktif"
                          className="text-[11px] font-medium"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-zinc-400">
                      <span className="truncate">
                        {isRevealed ? profile.apiKey : maskApiKey(profile.apiKey)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({
                            ...prev,
                            [profile.id]: !prev[profile.id],
                          }))
                        }
                        aria-label={isRevealed ? "Anahtarı gizle" : "Anahtarı göster"}
                        className="text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 shrink-0 cursor-pointer"
                      >
                        {isRevealed ? (
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        disabled={profileBusy}
                        onClick={() => handleActivateProfile(profile.id)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Aktif Yap
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={profileBusy}
                      onClick={() => handleDeleteProfile(profile)}
                      title="Profili Sil"
                      aria-label="Profili Sil"
                      className="p-1.5 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add New Provider Form */}
        <form
          onSubmit={handleAddProfile}
          className="p-4 border-t border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 space-y-3"
        >
          <span className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
            Yeni Sağlayıcı / Anahtar Ekle
          </span>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-3">
              <label
                htmlFor="new-ai-provider"
                className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1"
              >
                Sağlayıcı
              </label>
              <select
                id="new-ai-provider"
                value={newProfile.provider}
                onChange={(e) => {
                  const nextProvider = e.target.value as AiProviderId;
                  const meta = getProviderMeta(nextProvider);
                  setNewProfile({
                    ...newProfile,
                    provider: nextProvider,
                    model: meta.defaultModel,
                  });
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
              >
                {AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="new-ai-model"
                className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1"
              >
                Model
              </label>
              <input
                id="new-ai-model"
                type="text"
                value={newProfile.model}
                onChange={(e) => setNewProfile({ ...newProfile, model: e.target.value })}
                placeholder={selectedMeta.defaultModel}
                className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="new-ai-apikey"
                className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1"
              >
                API Key
              </label>
              <div className="relative">
                <input
                  id="new-ai-apikey"
                  type={showNewKey ? "text" : "password"}
                  value={newProfile.apiKey}
                  onChange={(e) => setNewProfile({ ...newProfile, apiKey: e.target.value })}
                  placeholder={selectedMeta.placeholder}
                  className="w-full h-9 pl-2.5 pr-8 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
                />
                <button
                  type="button"
                  onClick={() => setShowNewKey((prev) => !prev)}
                  aria-label={showNewKey ? "Anahtarı gizle" : "Anahtarı göster"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200 cursor-pointer"
                >
                  {showNewKey ? (
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={profileBusy}
                className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Ekle</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            Eklenen anahtarlar yerel SQLite veritabanında (VPS&apos;te{" "}
            <code className="font-mono text-slate-700 dark:text-zinc-300">chmod 600</code>) saklanır;
            aktif profil yoksa{" "}
            <code className="font-mono text-slate-700 dark:text-zinc-300">.env</code> değişkenleri
            fallback olarak kullanılır.
          </p>
        </form>

        {/* Vision OCR Toggle */}
        <div className="px-4 py-3.5 border-t border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Eye
              className="h-4 w-4 text-slate-400 dark:text-zinc-500 shrink-0"
              strokeWidth={1.5}
            />
            <div className="min-w-0">
              <span className="font-medium text-[13px] text-slate-900 dark:text-zinc-100">
                Görsel Analizi &amp; OCR
              </span>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Görsel içeren tweetlerde resimdeki metinleri (OCR) okuyup yapay zeka analizine
                katar.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Görsel Analizi ve OCR"
            checked={settings.enable_vision === "true"}
            onChange={(e) => handleToggleVision(e.target.checked)}
            className="w-4 h-4 accent-slate-900 dark:accent-zinc-100 rounded cursor-pointer shrink-0"
          />
        </div>
      </SectionPanel>

      {/* Section 2: Category Management */}
      <SectionPanel
        title="Kategori Yönetimi"
        subtitle="Yapay zekanın tweetleri sınıflandırırken kullanacağı kategori listesi."
        icon={<Tag className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />}
        count={categories.length}
      >
        <div className="divide-y divide-slate-200/80 dark:divide-zinc-800">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="px-4 py-2.5 flex items-center justify-between text-xs gap-3 hover:bg-slate-50/60 dark:hover:bg-zinc-900/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span className="font-medium text-slate-900 dark:text-zinc-100 shrink-0">
                  {cat.name}
                </span>
                <span className="font-mono text-slate-400 dark:text-zinc-500 text-[11px] shrink-0">
                  [{cat.id}]
                </span>
                <span className="text-slate-500 dark:text-zinc-400 truncate hidden md:inline">
                  {cat.description}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteCategory(cat.id)}
                className="p-1.5 text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors cursor-pointer shrink-0"
                title="Kategoriyi Sil"
                aria-label={`${cat.name} kategorisini sil`}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddCategory}
          className="p-4 border-t border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 space-y-3"
        >
          <span className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
            Yeni Kategori Ekle
          </span>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
            <input
              type="text"
              placeholder="Slug (örn: mobile-dev)"
              value={newCat.id}
              onChange={(e) => setNewCat({ ...newCat, id: e.target.value })}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
            />
            <input
              type="text"
              placeholder="Görünen İsim (örn: Mobil Geliştirme)"
              value={newCat.name}
              onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
            />
            <input
              type="text"
              placeholder="Açıklama (Model için kılavuz)"
              value={newCat.description}
              onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
              className="h-9 px-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
            />
            <div className="flex gap-2">
              <input
                type="color"
                aria-label="Kategori rengi"
                value={newCat.color}
                onChange={(e) => setNewCat({ ...newCat, color: e.target.value })}
                className="w-9 h-9 p-1 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-lg cursor-pointer shrink-0"
              />
              <button
                type="submit"
                className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Ekle</span>
              </button>
            </div>
          </div>
        </form>
      </SectionPanel>

      {/* Section 3: Obsidian Vault Integration */}
      <SectionPanel
        title="Obsidian Vault Senkronizasyonu"
        subtitle="Analiz edilmiş tweetleri, Türkçe özetleri ve etiketleri yerel Obsidian kütüphanenize atomik Markdown notları olarak aktarın."
        icon={
          <FolderSync className="h-4 w-4 text-slate-400 dark:text-zinc-500" strokeWidth={1.5} />
        }
        badge="Local-First"
      >
        <div className="p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="obsidian-vault-path"
              className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
            >
              Obsidian Vault / Hedef Klasör Yolu
            </label>
            <input
              id="obsidian-vault-path"
              type="text"
              value={settings.obsidian_vault_path || ""}
              onChange={(e) =>
                setSettings({ ...settings, obsidian_vault_path: e.target.value })
              }
              placeholder="C:\Users\...\Obsidian Vault\30-Kaynaklar\X Yer İmlerim"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-slate-400 dark:focus:border-zinc-600"
            />
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
              Her tweet ilgili kategorisinin alt klasörüne (örneğin{" "}
              <span className="text-slate-700 dark:text-zinc-300 font-mono">
                Yapay Zeka &amp; ML
              </span>
              ) YAML frontmatter, Türkçe AI özeti callout&apos;u ve çift köşeli kategori
              bağlantılarıyla (
              <span className="text-slate-700 dark:text-zinc-300 font-mono">[[Kategori]]</span>)
              kaydedilir.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs min-h-[20px]">
              {obsidianResult && (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium tabular-nums">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>
                    {obsidianResult.total} yer imi güncellendi ({obsidianResult.created} yeni,{" "}
                    {obsidianResult.skipped} değişmemiş) — {obsidianResult.time}
                  </span>
                </span>
              )}
              {obsidianError && (
                <span className="text-rose-600 dark:text-rose-400 font-medium">
                  Hata: {obsidianError}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSyncObsidian}
              disabled={syncingObsidian}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              <FolderSync
                className={`h-3.5 w-3.5 ${syncingObsidian ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              <span>
                {syncingObsidian ? "Senkronize Ediliyor..." : "Obsidian'a Şimdi Senkronize Et"}
              </span>
            </button>
          </div>
        </div>
      </SectionPanel>

      {/* Section 4: Database Management & Reset */}
      <SectionPanel
        title="Veritabanı Yönetimi & Sıfırlama"
        subtitle="İçe aktarılan yer imlerini temizleyebilir ve arşivi sıfırdan yeniden yükleyebilirsiniz."
        icon={<Trash2 className="h-4 w-4 text-rose-500" strokeWidth={1.5} />}
      >
        <div className="p-4 sm:p-5">
          <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-[13px] font-medium text-rose-900 dark:text-rose-200">
                Tüm Yer İmlerini Sil
              </h4>
              <p className="text-xs text-rose-700/90 dark:text-rose-300/75 mt-0.5">
                Kayıtlı tüm tweetler, AI özetleri ve etiketler silinir. Kategori tanımlarınız ve
                API anahtarlarınız korunur.
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                const confirmed = await showConfirm({
                  title: "Tüm Yer İmlerini Sil",
                  message:
                    "Tüm yer imlerini silmek istediğinize emin misiniz? Kategoriler ve API anahtarlarınız korunacaktır.",
                  variant: "danger",
                  confirmText: "Tümünü Sil",
                });
                if (!confirmed) return;
                try {
                  const res = await fetch("/api/bookmarks?all=true", { method: "DELETE" });
                  if (res.ok) {
                    await showAlert({
                      title: "Temizlendi",
                      message: "Tüm yer imleri başarıyla temizlendi.",
                      variant: "success",
                    });
                  } else {
                    await showAlert({
                      title: "Hata",
                      message: "Silme işlemi başarısız oldu.",
                      variant: "error",
                    });
                  }
                } catch {
                  await showAlert({
                    title: "Hata",
                    message: "Hata oluştu.",
                    variant: "error",
                  });
                }
              }}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium shrink-0 transition-colors cursor-pointer"
            >
              Tüm Yer İmlerini Temizle
            </button>
          </div>
        </div>
      </SectionPanel>
    </div>
  );
}
