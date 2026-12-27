import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import type { ContentCategoryId, GeneratedContentPackage, NavSection, StudioProject } from '../types/studio';
import { CONTENT_CATEGORIES } from '../data/studioDefaults';

interface AutoContentViewProps {
  project: StudioProject | null;
  onUpdateProject: (updated: StudioProject, logAction?: string, logDetail?: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const AutoContentView: React.FC<AutoContentViewProps> = ({
  project,
  onUpdateProject,
  onNavigate,
}) => {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [draft, setDraft] = useState<GeneratedContentPackage | null>(project?.content || null);
  const [screenTextRaw, setScreenTextRaw] = useState((project?.content?.screenText || []).join('\n'));
  const [hashtagsRaw, setHashtagsRaw] = useState((project?.content?.hashtags || []).join(' '));
  const [platformsRaw, setPlatformsRaw] = useState((project?.content?.recommendedPlatforms || ['TikTok', 'Instagram Reels']).join(', '));

  useEffect(() => {
    setDraft(project?.content || null);
    setScreenTextRaw((project?.content?.screenText || []).join('\n'));
    setHashtagsRaw((project?.content?.hashtags || []).join(' '));
    setPlatformsRaw((project?.content?.recommendedPlatforms || ['TikTok', 'Instagram Reels']).join(', '));
    setSavedNotice(null);
    setError(null);
  }, [project?.id, project?.content?.generatedAt]);

  if (!project) {
    return (
      <div className="border border-white/[0.08] bg-[#121418] p-10 text-center space-y-4">
        <p className="text-sm text-[#98A2B3]">Pilih project terlebih dahulu untuk menjalankan Auto Content Generator.</p>
        <button
          onClick={() => onNavigate('upload')}
          className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold cursor-pointer"
        >
          Upload Video
        </button>
      </div>
    );
  }

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setSavedNotice(null);
    try {
      const cat = CONTENT_CATEGORIES.find((c) => c.id === project.categoryId);
      const res = await fetch('/api/ai/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: project.productName,
          qualityTier: project.qualityTier,
          categoryName: cat?.name || project.categoryId,
          videoSource: project.videoSource,
          durationSec: project.videoMeta.durationSec || 20,
          analysisSummary: project.analysis?.summary || '',
          selectedHook: project.analysis?.hookAlternatives?.[0] || '',
          notes: project.notes,
          model: 'gemini-helium',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal membuat paket konten otomatis.');
      const pkg = data as GeneratedContentPackage;
      setDraft(pkg);
      setScreenTextRaw(pkg.screenText.join('\n'));
      setHashtagsRaw(pkg.hashtags.join(' '));
      setPlatformsRaw(pkg.recommendedPlatforms.join(', '));
      onUpdateProject(
        {
          ...project,
          content: pkg,
          editor: {
            ...project.editor,
            coverHeadline: pkg.coverHeadline || project.editor.coverHeadline,
            subtitles: pkg.subtitles.length > 0 ? pkg.subtitles : project.editor.subtitles,
          },
          updatedAt: new Date().toISOString(),
        },
        'Auto Content Dibuat',
        `Paket konten lengkap (${pkg.title}) dihasilkan oleh Gemini.`
      );
      setSavedNotice('Konten otomatis selesai dibuat dan tersimpan. Semua kolom bisa diedit manual.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memanggil AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveManual = (applyToEditor = false) => {
    if (!draft) return;
    const finalized: GeneratedContentPackage = {
      ...draft,
      screenText: screenTextRaw.split('\n').map((s) => s.trim()).filter(Boolean),
      hashtags: hashtagsRaw.split(/[\s,]+/).map((h) => h.trim()).filter(Boolean).map((h) => (h.startsWith('#') ? h : `#${h}`)),
      recommendedPlatforms: platformsRaw.split(',').map((p) => p.trim()).filter(Boolean),
    };

    const nextEditor = applyToEditor
      ? {
          ...project.editor,
          coverHeadline: finalized.coverHeadline,
          subtitles: finalized.subtitles.length > 0 ? finalized.subtitles : project.editor.subtitles,
          textOverlays: [
            {
              id: `auto-hook-${Date.now()}`,
              text: finalized.hook0to3s,
              startSec: 0,
              endSec: 3.5,
              styleId: 'phentime-title',
              fontFamily: '"Cormorant Garamond", Georgia, serif',
              fontSize: 48,
              color: '#F4F6F8',
              position: 'top-center' as const,
              animation: 'fade-up' as const,
            },
            ...finalized.screenText.slice(0, 2).map((line, i) => ({
              id: `auto-txt-${Date.now()}-${i}`,
              text: line,
              startSec: 4 + i * 4,
              endSec: Math.min(project.videoMeta.durationSec || 20, 7.5 + i * 4),
              styleId: 'minimalist',
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 34,
              color: '#FFFFFF',
              position: 'lower-third' as const,
              animation: 'slide-in' as const,
            })),
          ],
        }
      : project.editor;

    onUpdateProject(
      {
        ...project,
        categoryId: finalized.recommendedCategoryId || project.categoryId,
        content: finalized,
        editor: nextEditor,
        updatedAt: new Date().toISOString(),
      },
      applyToEditor ? 'Konten Dikirim ke Editor' : 'Konten Diperbarui',
      finalized.title
    );

    setSavedNotice(
      applyToEditor
        ? 'Hook, teks layar, subtitle, dan headline cover telah diterapkan ke Video Editor.'
        : 'Perubahan manual berhasil disimpan.'
    );
    if (applyToEditor) onNavigate('editor');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Auto Content Generator</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Siapkan judul, hook, subtitle, teks layar, caption, hashtag, CTA, cover, nama file, dan rekomendasi platform — semuanya dapat diedit manual.
          </p>
        </div>
        <button
          onClick={() => void handleGenerate()}
          disabled={generating}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4" />
          {generating ? 'Menyusun Paket Konten...' : draft ? 'Generate Ulang' : 'Generate Paket Konten'}
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {savedNotice && (
        <div className="flex items-start gap-2.5 p-4 border border-emerald-500/40 bg-emerald-500/10 text-sm text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{savedNotice}</span>
        </div>
      )}

      {draft ? (
        <div className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="text-[#98A2B3]">
              Judul Video
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              Cover Video (Headline)
              <input
                type="text"
                value={draft.coverHeadline}
                onChange={(e) => setDraft({ ...draft, coverHeadline: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              Hook (0–3 Detik)
              <input
                type="text"
                value={draft.hook0to3s}
                onChange={(e) => setDraft({ ...draft, hook0to3s: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              Nama File Ekspor
              <input
                type="text"
                value={draft.fileName}
                onChange={(e) => setDraft({ ...draft, fileName: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] font-mono-tabular outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              Kategori
              <select
                value={draft.recommendedCategoryId || project.categoryId}
                onChange={(e) => setDraft({ ...draft, recommendedCategoryId: e.target.value as ContentCategoryId })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none"
              >
                {CONTENT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#121418]">{c.name}</option>
                ))}
              </select>
            </label>
            <label className="text-[#98A2B3]">
              Rekomendasi Platform
              <input
                type="text"
                value={platformsRaw}
                onChange={(e) => setPlatformsRaw(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3] md:col-span-2">
              Isi Video / Alur Narasi
              <textarea
                rows={2}
                value={draft.bodyScript}
                onChange={(e) => setDraft({ ...draft, bodyScript: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4] resize-none"
              />
            </label>
            <label className="text-[#98A2B3]">
              Closing
              <input
                type="text"
                value={draft.closing}
                onChange={(e) => setDraft({ ...draft, closing: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              CTA
              <input
                type="text"
                value={draft.cta}
                onChange={(e) => setDraft({ ...draft, cta: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
              />
            </label>
            <label className="text-[#98A2B3]">
              Teks Layar (satu baris per poin)
              <textarea
                rows={4}
                value={screenTextRaw}
                onChange={(e) => setScreenTextRaw(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4] resize-none"
              />
            </label>
            <label className="text-[#98A2B3]">
              Caption
              <textarea
                rows={4}
                value={draft.caption}
                onChange={(e) => setDraft({ ...draft, caption: e.target.value })}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4] resize-none"
              />
            </label>
            <label className="text-[#98A2B3] md:col-span-2">
              Hashtag (pisahkan dengan spasi)
              <input
                type="text"
                value={hashtagsRaw}
                onChange={(e) => setHashtagsRaw(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#50E8F4] outline-none focus:border-[#50E8F4]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/[0.08]">
            <button
              onClick={() => handleSaveManual(false)}
              className="px-5 py-2.5 border border-white/15 text-[#F4F6F8] text-sm font-medium hover:bg-white/[0.05] cursor-pointer"
            >
              Simpan Perubahan
            </button>
            <button
              onClick={() => handleSaveManual(true)}
              className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] cursor-pointer"
            >
              Terapkan ke Video Editor
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-white/[0.08] bg-[#121418] p-10 text-center space-y-3">
          <p className="text-sm text-[#98A2B3]">
            Belum ada paket konten otomatis untuk <span className="text-[#F4F6F8]">{project.productName}</span>.
          </p>
          <p className="text-xs text-[#667085]">
            Klik tombol Generate Paket Konten di atas untuk menyusun judul, hook, caption, hashtag, subtitle, dan teks layar.
          </p>
        </div>
      )}
    </div>
  );
};
