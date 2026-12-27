import React, { useState } from 'react';
import { AlertCircle, ExternalLink, Globe, Search, Sparkles } from 'lucide-react';
import type { GeneratedContentPackage, NavSection, SearchSource, StudioProject } from '../types/studio';
import { CONTENT_CATEGORIES } from '../data/studioDefaults';

interface HookStrategyViewProps {
  project: StudioProject | null;
  onUpdateProject: (updated: StudioProject, logAction?: string, logDetail?: string) => void;
  onNavigate: (section: NavSection) => void;
}

const HOOK_TEMPLATES = [
  'Penasaran dengan detail jam ini?',
  'Ada yang menarik dari desain satu ini.',
  'Sebelum memilih jam tangan, perhatikan detailnya.',
  'Pilihan tampilan elegan untuk koleksi Anda.',
];

export const HookStrategyView: React.FC<HookStrategyViewProps> = ({
  project,
  onUpdateProject,
  onNavigate,
}) => {
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [researchQuery, setResearchQuery] = useState('tren format video pendek review jam tangan TikTok Indonesia 2026');
  const [researching, setResearching] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);
  const [researchResult, setResearchResult] = useState<{ answer: string; sources: SearchSource[]; searchedAt: string } | null>(null);

  const handleGenerateStrategy = async () => {
    if (!project) return;
    setGenerating(true);
    setGenError(null);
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
          selectedHook: project.content?.hook0to3s || '',
          notes: project.notes,
          model: 'gemini-helium',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Gagal menyusun strategi hook.');
      onUpdateProject(
        {
          ...project,
          content: data as GeneratedContentPackage,
          updatedAt: new Date().toISOString(),
        },
        'Strategi Hook Dibuat',
        `Hook, struktur cerita, caption, dan hashtag diperbarui untuk ${project.productName}.`
      );
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Gagal menghubungi AI.');
    } finally {
      setGenerating(false);
    }
  };

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuery.trim()) return;
    setResearching(true);
    setResearchError(null);
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: researchQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Riset Google Search gagal.');
      setResearchResult({
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
        searchedAt: data.searchedAt,
      });
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : 'Gagal menjalankan riset.');
    } finally {
      setResearching(false);
    }
  };

  const applyHookToEditor = (hook: string) => {
    if (!project) return;
    onUpdateProject(
      {
        ...project,
        editor: {
          ...project.editor,
          textOverlays: [
            {
              id: `hook-${Date.now()}`,
              text: hook,
              startSec: 0,
              endSec: 3,
              styleId: 'bold-hook',
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 44,
              color: '#0B0C0E',
              position: 'top-center',
              animation: 'scale-soft',
            },
            ...project.editor.textOverlays,
          ],
        },
        updatedAt: new Date().toISOString(),
      },
      'Hook Diterapkan',
      `Hook "${hook}" dipasang pada 0–3 detik.`
    );
    onNavigate('editor');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Hook & Strategi Konten</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Fokus mengoptimalkan kejelasan hook 0–3 detik, retensi penonton, dan relevansi audiens — tanpa menjanjikan viral atau FYP.
          </p>
        </div>
        {project && (
          <button
            onClick={() => void handleGenerateStrategy()}
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Menyusun...' : 'Susun Strategi AI'}
          </button>
        )}
      </div>

      {genError && (
        <div className="flex items-start gap-2.5 p-4 border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{genError}</span>
        </div>
      )}

      {/* Ready Hook Bank */}
      <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#F4F6F8]">Bank Hook Elegan PHENTIME (0–3 Detik)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {HOOK_TEMPLATES.map((hook) => (
            <div key={hook} className="p-4 bg-[#0B0C0E] border border-white/[0.08] flex items-center justify-between gap-3">
              <p className="text-sm text-[#F4F6F8]">{hook}</p>
              {project && (
                <button
                  onClick={() => applyHookToEditor(hook)}
                  className="text-xs text-[#50E8F4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Pakai
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Active Strategy Output */}
      {project?.content && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { label: 'Hook 0–3 Detik', text: project.content.hook0to3s },
            { label: 'Isi Video', text: project.content.bodyScript },
            { label: 'Closing', text: project.content.closing },
            { label: 'CTA', text: project.content.cta },
          ].map((block) => (
            <div key={block.label} className="border border-white/[0.08] bg-[#121418] p-5 space-y-2">
              <p className="text-xs font-medium text-[#50E8F4]">{block.label}</p>
              <p className="text-sm text-[#F4F6F8] leading-relaxed">{block.text}</p>
            </div>
          ))}
          <div className="md:col-span-2 border border-white/[0.08] bg-[#121418] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#50E8F4]">Caption TikTok & Hashtag</p>
              <span className="font-mono-tabular text-xs text-[#667085]">
                Rekomendasi durasi: {project.content.recommendedDurationSec} detik
              </span>
            </div>
            <p className="text-sm text-[#D0D5DD] leading-relaxed whitespace-pre-wrap">{project.content.caption}</p>
            <p className="text-xs text-[#50E8F4]">{project.content.hashtags.join(' ')}</p>
          </div>
        </section>
      )}

      {/* Real Google Search Grounding Panel */}
      <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#50E8F4]" />
          <h2 className="text-base font-semibold text-[#F4F6F8]">Riset Tren Terkini (Google Search)</h2>
        </div>
        <p className="text-xs text-[#98A2B3]">
          Cari referensi format konten video pendek, kebiasaan penonton, atau tren gaya jam tangan terkini langsung dengan dukungan sumber web Google Search.
        </p>

        <form onSubmit={handleResearch} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={researchQuery}
            onChange={(e) => setResearchQuery(e.target.value)}
            placeholder="Contoh: format hook edukasi jam tangan yang efektif di TikTok"
            className="flex-1 px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] placeholder-[#667085] outline-none focus:border-[#50E8F4]"
          />
          <button
            type="submit"
            disabled={researching}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            {researching ? 'Mencari...' : 'Riset Sekarang'}
          </button>
        </form>

        {researchError && (
          <div className="p-3 border border-red-500/40 bg-red-500/10 text-xs text-red-200">
            {researchError}
          </div>
        )}

        {researchResult && (
          <div className="p-4 bg-[#0B0C0E] border border-white/[0.08] space-y-4">
            <div className="text-sm text-[#D0D5DD] leading-relaxed whitespace-pre-wrap">
              {researchResult.answer}
            </div>
            {researchResult.sources.length > 0 && (
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <p className="text-xs font-medium text-[#98A2B3]">Sumber Referensi Google Search:</p>
                <div className="flex flex-col gap-1.5">
                  {researchResult.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-[#50E8F4] hover:underline break-all"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span>{src.title || src.url}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
