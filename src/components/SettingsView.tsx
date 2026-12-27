import React, { useEffect, useState } from 'react';
import { Check, Upload } from 'lucide-react';
import type { AspectRatioOption, StudioSettings, TextStylePreset } from '../types/studio';
import { EDITING_TEMPLATES } from '../data/studioDefaults';

interface SettingsViewProps {
  settings: StudioSettings;
  textStyles: TextStylePreset[];
  onSaveSettings: (next: StudioSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  textStyles,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<StudioSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [serverStatus, setServerStatus] = useState<{
    geminiConfigured: boolean;
    searchGroundingEnabled: boolean;
    directPublishEnabled: boolean;
  } | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((data) =>
        setServerStatus({
          geminiConfigured: Boolean(data.geminiConfigured),
          searchGroundingEnabled: Boolean(data.searchGroundingEnabled),
          directPublishEnabled: Boolean(data.directPublishEnabled),
        })
      )
      .catch(() => setServerStatus(null));
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Pengaturan Studio</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Atur identitas PHENTIME, logo, default template, format ekspor, dan preferensi layanan AI server.
          </p>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] cursor-pointer"
        >
          {savedNotice && <Check className="w-4 h-4" />}
          {savedNotice ? 'Tersimpan' : 'Simpan Pengaturan'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Identity */}
          <section className="border border-white/[0.08] bg-[#121418] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Identitas & Logo PHENTIME</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="text-[#98A2B3]">
                Nama Brand
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                  className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
                />
              </label>
              <label className="text-[#98A2B3]">
                Tagline
                <input
                  type="text"
                  value={draft.tagline}
                  onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                  className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {draft.logoDataUrl && (
                <img
                  src={draft.logoDataUrl}
                  alt="Logo kustom"
                  className="w-12 h-12 object-contain border border-white/15 bg-[#0B0C0E] p-1"
                />
              )}
              <label className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 text-xs text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Logo Kustom
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {draft.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, logoDataUrl: null })}
                  className="text-xs text-[#98A2B3] hover:text-red-300 cursor-pointer"
                >
                  Kembali ke Logo Default
                </button>
              )}
            </div>
          </section>

          {/* Defaults */}
          <section className="border border-white/[0.08] bg-[#121418] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Default Template, Font & Format Video</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="text-[#98A2B3]">
                Template Default
                <select
                  value={draft.defaultTemplateId}
                  onChange={(e) => setDraft({ ...draft, defaultTemplateId: e.target.value })}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none"
                >
                  {EDITING_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id} className="bg-[#121418]">{t.code}. {t.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-[#98A2B3]">
                Preset Teks Default
                <select
                  value={draft.defaultTextStyleId}
                  onChange={(e) => setDraft({ ...draft, defaultTextStyleId: e.target.value })}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none"
                >
                  {textStyles.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#121418]">{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-[#98A2B3]">
                Rasio Video Default
                <select
                  value={draft.defaultAspectRatio}
                  onChange={(e) => setDraft({ ...draft, defaultAspectRatio: e.target.value as AspectRatioOption })}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none"
                >
                  <option value="9:16" className="bg-[#121418]">9:16 (1080 × 1920 — TikTok / Reels)</option>
                  <option value="1:1" className="bg-[#121418]">1:1 (1080 × 1080 — Feed)</option>
                  <option value="16:9" className="bg-[#121418]">16:9 (1920 × 1080 — Landscape)</option>
                </select>
              </label>
              <label className="text-[#98A2B3]">
                Preferensi Format Ekspor
                <select
                  value={draft.defaultExportFormat}
                  onChange={(e) => setDraft({ ...draft, defaultExportFormat: e.target.value as 'mp4' | 'webm' })}
                  className="mt-1.5 w-full px-3 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none"
                >
                  <option value="mp4" className="bg-[#121418]">MP4 (jika didukung browser, fallback WebM)</option>
                  <option value="webm" className="bg-[#121418]">WebM (VP9 / Opus)</option>
                </select>
              </label>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-white/[0.06] text-xs">
              <label className="flex items-center gap-2.5 text-[#F4F6F8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.preserveOriginalFiles}
                  onChange={(e) => setDraft({ ...draft, preserveOriginalFiles: e.target.checked })}
                  className="accent-[#50E8F4]"
                />
                Selalu pertahankan file video asli di penyimpanan lokal perangkat
              </label>
              <label className="flex items-center gap-2.5 text-[#F4F6F8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.requireApprovalBeforeExport}
                  onChange={(e) => setDraft({ ...draft, requireApprovalBeforeExport: e.target.checked })}
                  className="accent-[#50E8F4]"
                />
                Wajibkan persetujuan admin sebelum mengekspor video final
              </label>
            </div>
          </section>
        </div>

        {/* AI & Platform Integration Status */}
        <div className="lg:col-span-5 space-y-6">
          <section className="border border-white/[0.08] bg-[#121418] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Pengaturan Layanan AI (Server)</h2>
            <p className="text-xs text-[#98A2B3] leading-relaxed">
              Seluruh permintaan Gemini dan Google Search dijalankan aman melalui server aplikasi. Kredensial dikelola otomatis oleh lingkungan server dan tidak pernah disimpan di browser.
            </p>
            <dl className="space-y-2.5 text-xs pt-2 border-t border-white/[0.06]">
              <div className="flex items-center justify-between">
                <dt className="text-[#98A2B3]">Koneksi Gemini Server</dt>
                <dd className={serverStatus?.geminiConfigured ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
                  {serverStatus ? (serverStatus.geminiConfigured ? 'Siap Digunakan' : 'Belum Terhubung') : 'Memeriksa...'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#98A2B3]">Google Search Grounding</dt>
                <dd className={serverStatus?.searchGroundingEnabled ? 'text-emerald-300 font-medium' : 'text-[#667085]'}>
                  {serverStatus?.searchGroundingEnabled ? 'Aktif' : 'Nonaktif'}
                </dd>
              </div>
              <div className="pt-2">
                <label className="block text-[#98A2B3] mb-1.5">Model Default Asisten</label>
                <select
                  value={draft.preferredAiModel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      preferredAiModel: e.target.value as 'gemini-helium' | 'gemini-3.5-flash-lite',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-xs text-[#F4F6F8] outline-none"
                >
                  <option value="gemini-helium" className="bg-[#121418]">Gemini Helium (Analisis & Riset Umum)</option>
                  <option value="gemini-3.5-flash-lite" className="bg-[#121418]">Gemini Flash Lite (Respon Cepat)</option>
                </select>
              </div>
            </dl>
          </section>

          <section className="border border-white/[0.08] bg-[#121418] p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Integrasi Platform Publikasi</h2>
            <p className="text-xs text-[#98A2B3] leading-relaxed">
              Belum ada layanan berbayar atau publikasi otomatis yang diaktifkan. Saat ini seluruh platform berjalan dalam mode ekspor & unggah manual.
            </p>
            <div className="divide-y divide-white/[0.06] text-xs pt-1">
              {[
                { name: 'TikTok Studio', mode: 'Upload Manual' },
                { name: 'Instagram Reels & Feed', mode: 'Upload Manual' },
                { name: 'Facebook Video', mode: 'Upload Manual' },
              ].map((plat) => (
                <div key={plat.name} className="py-2.5 flex items-center justify-between">
                  <span className="text-[#F4F6F8]">{plat.name}</span>
                  <span className="text-[#667085]">{plat.mode}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </form>
  );
};
