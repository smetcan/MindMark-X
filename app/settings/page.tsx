"use client";

import { useState, useEffect } from "react";
import { Settings as SettingsIcon, Plus, Trash2, CheckCircle2, Eye, EyeOff, Key, FolderSync } from "lucide-react";
import {
  AI_PROVIDERS,
  getProviderMeta,
  maskApiKey,
  type AiProfile,
  type AiProviderId,
} from "@/lib/ai/profiles";
import { useDialog } from "@/components/dialog-provider";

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
    obsidian_vault_path: "C:\\Users\\smetc\\Documents\\Obsidian Vault\\30-Kaynaklar\\X Yer İmlerim",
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
      await showAlert({ title: "Eksik Bilgi", message: "Lütfen bir API Key girin.", variant: "warning" });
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
        await showAlert({ title: "Hata", message: data.error || "Profil eklenemedi.", variant: "error" });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      setNewProfile((prev) => ({ ...prev, apiKey: "" }));
      setShowNewKey(false);
      flashProfileFeedback("Profil eklendi!");
    } catch {
      await showAlert({ title: "Hata", message: "Profil eklenirken hata oluştu.", variant: "error" });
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
        await showAlert({ title: "Hata", message: data.error || "Aktif profil değiştirilemedi.", variant: "error" });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      flashProfileFeedback("Aktif sağlayıcı güncellendi!");
    } catch {
      await showAlert({ title: "Hata", message: "Aktif profil güncellenemedi.", variant: "error" });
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
        await showAlert({ title: "Hata", message: data.error || "Profil silinemedi.", variant: "error" });
        return;
      }
      setProfiles(data.profiles || []);
      setActiveProfileId(data.activeProfileId ?? null);
      flashProfileFeedback("Profil silindi.");
    } catch {
      await showAlert({ title: "Hata", message: "Profil silinirken hata oluştu.", variant: "error" });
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
        flashProfileFeedback("Görsel analizi ayarı kaydedildi.");
      } else {
        await showAlert({ title: "Hata", message: "Görsel analizi ayarı kaydedilemedi.", variant: "error" });
      }
    } catch {
      await showAlert({ title: "Hata", message: "Görsel analizi ayarı kaydedilemedi.", variant: "error" });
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
    } catch (err: any) {
      setObsidianError(err.message || "Bilinmeyen bir hata oluştu.");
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
          <div>
            <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
              <Key size={18} className="text-blue-400" /> Yapay Zeka Sağlayıcıları &amp; API Anahtarları
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Birden fazla sağlayıcı, model ve API anahtarı ekleyip tek tıkla aktif olanı seçebilirsiniz.
            </p>
          </div>
          {profileFeedback && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium animate-in fade-in">
              <CheckCircle2 size={15} /> {profileFeedback}
            </span>
          )}
        </div>

        {/* Saved Profiles List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Kayıtlı Sağlayıcılar ({profiles.length})
            </span>
            {activeEnvList.length > 0 && (
              <span className="text-[11px] text-blue-400">
                .env fallback aktif: {activeEnvList.map((p) => p.name).join(", ")}
              </span>
            )}
          </div>

          {profiles.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 text-xs text-zinc-400 text-center">
              Henüz kayıtlı API anahtarı yok. Aşağıdaki formdan sağlayıcı, model ve anahtar ekleyebilirsiniz.
            </div>
          ) : (
            <div className="space-y-2">
              {profiles.map((profile) => {
                const meta = getProviderMeta(profile.provider);
                const isActive = profile.id === activeProfileId;
                const isRevealed = Boolean(revealedIds[profile.id]);

                return (
                  <div
                    key={profile.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isActive
                        ? "bg-blue-950/20 border-blue-500/40"
                        : "bg-zinc-950/60 border-zinc-800/80"
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-100">{meta.name}</span>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                          {profile.model}
                        </span>
                        {isActive && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            ✓ Aktif
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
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
                          className="text-zinc-500 hover:text-zinc-200 shrink-0"
                        >
                          {isRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          disabled={profileBusy}
                          onClick={() => handleActivateProfile(profile.id)}
                          className="px-3 py-1.5 bg-zinc-800 hover:bg-blue-600 text-zinc-200 hover:text-white border border-zinc-700 hover:border-blue-500 rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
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
                        className="p-1.5 text-zinc-500 hover:text-red-400 transition-colors disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add New Provider / API Key Form */}
        <form
          onSubmit={handleAddProfile}
          className="p-4 rounded-xl bg-zinc-950 border border-zinc-800/80 space-y-3"
        >
          <span className="block font-semibold text-xs text-zinc-300 uppercase tracking-wider">
            Yeni Sağlayıcı / Anahtar Ekle
          </span>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label htmlFor="new-ai-provider" className="block text-[11px] text-zinc-400 mb-1">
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
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-blue-500/60"
              >
                {AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="new-ai-model" className="block text-[11px] text-zinc-400 mb-1">
                Model
              </label>
              <input
                id="new-ai-model"
                type="text"
                value={newProfile.model}
                onChange={(e) => setNewProfile({ ...newProfile, model: e.target.value })}
                placeholder={selectedMeta.defaultModel}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
              />
            </div>

            <div className="md:col-span-4">
              <label htmlFor="new-ai-apikey" className="block text-[11px] text-zinc-400 mb-1">
                API Key
              </label>
              <div className="relative">
                <input
                  id="new-ai-apikey"
                  type={showNewKey ? "text" : "password"}
                  value={newProfile.apiKey}
                  onChange={(e) => setNewProfile({ ...newProfile, apiKey: e.target.value })}
                  placeholder={selectedMeta.placeholder}
                  className="w-full pl-3 pr-9 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-xs font-mono text-zinc-200 focus:outline-none focus:border-blue-500/60"
                />
                <button
                  type="button"
                  onClick={() => setShowNewKey((prev) => !prev)}
                  aria-label={showNewKey ? "Anahtarı gizle" : "Anahtarı göster"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                >
                  {showNewKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={profileBusy}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Plus size={14} /> Ekle
              </button>
            </div>
          </div>

          <p className="text-[11px] text-zinc-500">
            Eklenen anahtarlar yerel SQLite veritabanında (VPS&apos;te <code className="text-zinc-400">chmod 600</code>) saklanır; aktif profil yoksa <code className="text-zinc-400">.env</code> değişkenleri fallback olarak kullanılır.
          </p>
        </form>

        {/* Vision OCR Toggle */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-950/40 border border-zinc-800/80">
          <div className="flex items-center gap-3">
            <Eye size={18} className="text-blue-400" />
            <div>
              <span className="font-semibold text-sm text-zinc-200">Görsel Analizi &amp; OCR</span>
              <p className="text-xs text-zinc-500">
                Görsel içeren tweetlerde resimdeki metinleri (OCR) okuyup yapay zeka analizine katar.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.enable_vision === "true"}
            onChange={(e) => handleToggleVision(e.target.checked)}
            className="w-5 h-5 accent-blue-600 rounded cursor-pointer"
          />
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
              const confirmed = await showConfirm({
                title: "Tüm Yer İmlerini Sil",
                message: "Tüm yer imlerini silmek istediğinize emin misiniz? Kategoriler ve API anahtarlarınız korunacaktır.",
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
                  await showAlert({ title: "Hata", message: "Silme işlemi başarısız oldu.", variant: "error" });
                }
              } catch {
                await showAlert({ title: "Hata", message: "Hata oluştu.", variant: "error" });
              }
            }}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-semibold shrink-0 transition-colors shadow-sm cursor-pointer"
          >
            Tüm Yer İmlerini Temizle
          </button>
        </div>
      </div>
    </div>
  );
}