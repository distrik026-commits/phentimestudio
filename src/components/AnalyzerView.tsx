import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Scissors, Sparkles } from 'lucide-react';
import type { NavSection, RecommendedMoment, StudioProject, VideoAnalysisResult } from '../types/studio';
import { extractVideoFrames } from '../lib/videoEngine';
import { formatDuration } from '../data/studioDefaults';

interface AnalyzerViewProps {
  project: StudioProject | null;
  videoUrl: string | null;
  onUpdateProject: (updated: StudioProject, logAction?: string, logDetail?: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const AnalyzerView: React.FC<AnalyzerViewProps> = ({
  project,
  videoUrl,
  onUpdateProject,
  onNavigate,
}) => {
  const [transcriptHint, setTranscriptHint] = useState('');
  const [frameCount, setFrameCount] = useState(6);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [framesPreview, setFramesPreview] = useState<Array<{ timestampSec: number; dataUrl: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  if (!project) {
    return (
      <div className="border border-white/[0.08] bg-[#121418] p-10 text-center space-y-4">
        <p className="text-sm text-[#98A2B3]">Pilih atau unggah project video terlebih dahulu untuk menjalankan AI Video Analyzer.</p>
        <button
          onClick={() => onNavigate('upload')}
          className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold cursor-pointer"
        >
          Upload Video
        </button>
      </div>
    );
  }

  const handleAnalyze = async () => {
    setError(null);
    setAnalyzing(true);
    setProgress(10);
    setStatusLabel('Menyiapkan frame video...');

    try {
      let frames: Array<{ timestampSec: number; dataUrl: string }> = [];
      if (videoUrl) {
        frames = await extractVideoFrames(
          videoUrl,
          project.videoMeta.durationSec || 15,
          frameCount,
          (pct) => {
            setProgress(10 + Math.round(pct * 0.45));
            setStatusLabel(`Mengekstrak frame visual (${pct}%)...`);
          }
        );
        setFramesPreview(frames);
      }

      setProgress(65);
      setStatusLabel('Menganalisis frame dengan Gemini...');

      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: project.productName,
          qualityTier: project.qualityTier,
          videoSource: project.videoSource,
          durationSec: project.videoMeta.durationSec,
          notes: project.notes,
          transcriptHint,
          frames,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload?.error || 'Analisis AI gagal dijalankan.');
      }

      setProgress(100);
      setStatusLabel('Analisis selesai.');

      const result = payload as VideoAnalysisResult;
      onUpdateProject(
        {
          ...project,
          status: project.status === 'Baru' ? 'Editing' : project.status,
          analysis: result,
          updatedAt: new Date().toISOString(),
        },
        'Analisis AI Selesai',
        `Ditemukan ${result.detectedMoments.length} rekomendasi momen dari ${result.frameCountAnalyzed} frame.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kendala saat menganalisis video.');
    } finally {
      setAnalyzing(false);
    }
  };

  const applyMomentToEditor = (moment: RecommendedMoment) => {
    const now = new Date().toISOString();
    onUpdateProject(
      {
        ...project,
        status: 'Editing',
        updatedAt: now,
        editor: {
          ...project.editor,
          segments: [
            {
              id: `seg-${Date.now()}`,
              startSec: moment.startSec,
              endSec: moment.endSec,
              label: moment.title.slice(0, 28),
            },
          ],
          coverTimeSec: moment.startSec + Math.min(1, moment.durationSec / 2),
        },
      },
      'Momen Dipilih',
      `Potongan ${formatDuration(moment.startSec)}–${formatDuration(moment.endSec)} (${moment.title}) diterapkan ke Editor.`
    );
    onNavigate('editor');
  };

  const applyHookAsOverlay = (hookText: string) => {
    onUpdateProject(
      {
        ...project,
        updatedAt: new Date().toISOString(),
        editor: {
          ...project.editor,
          textOverlays: [
            {
              id: `hook-${Date.now()}`,
              text: hookText,
              startSec: 0,
              endSec: 3.5,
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
      },
      'Hook Diterapkan',
      `Alternatif hook ditambahkan ke layar 0–3.5 detik.`
    );
    onNavigate('editor');
  };

  const analysis = project.analysis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">AI Video Analyzer</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Project aktif: <span className="text-[#F4F6F8] font-medium">{project.productName}</span> · {project.qualityTier} · {formatDuration(project.videoMeta.durationSec)}
          </p>
        </div>
        <button
          onClick={() => void handleAnalyze()}
          disabled={analyzing}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          {analyzing ? 'Menganalisis...' : analysis ? 'Analisis Ulang Video' : 'Jalankan Analisis AI'}
        </button>
      </div>

      {!videoUrl && (
        <div className="p-4 border border-amber-400/35 bg-amber-500/10 text-sm text-amber-100">
          Project ini belum memiliki file video lokal di browser (contoh project). Anda tetap bisa menjalankan analisis berdasarkan catatan & transkrip, atau unggah video asli di menu Upload Video untuk analisis frame visual penuh.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 p-4 border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Analysis Settings */}
      <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8">
            <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
              Transkrip / Ringkasan Percakapan Saat Video (Opsional)
            </label>
            <textarea
              value={transcriptHint}
              onChange={(e) => setTranscriptHint(e.target.value)}
              rows={3}
              placeholder="Tempel catatan ucapan host atau pertanyaan penting selama LIVE agar analisis percakapan akurat. Kosongkan jika hanya ingin analisis visual frame."
              className="w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] placeholder-[#667085] outline-none focus:border-[#50E8F4] resize-none"
            />
          </div>
          <div className="lg:col-span-4 space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
                Jumlah Frame Visual yang Dianalisis: <span className="font-mono-tabular text-[#F4F6F8]">{frameCount}</span>
              </label>
              <input
                type="range"
                min={3}
                max={10}
                value={frameCount}
                onChange={(e) => setFrameCount(Number(e.target.value))}
                className="w-full accent-[#50E8F4]"
              />
              <p className="text-[11px] text-[#667085] mt-1">
                Semakin banyak frame semakin detail pembacaan momen, namun memakan waktu sedikit lebih lama.
              </p>
            </div>
          </div>
        </div>

        {analyzing && (
          <div className="space-y-1.5 pt-2">
            <div className="h-1.5 bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#50E8F4] transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-[#98A2B3]">{statusLabel}</p>
          </div>
        )}
      </section>

      {/* Extracted Frames Preview */}
      {framesPreview.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#F4F6F8]">Frame Visual yang Diekstrak</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {framesPreview.map((frame, i) => (
              <div key={i} className="border border-white/[0.08] bg-[#0B0C0E] overflow-hidden">
                <img
                  src={frame.dataUrl}
                  alt={`Frame detik ${frame.timestampSec}`}
                  className="w-full aspect-video object-cover"
                />
                <div className="px-2 py-1 font-mono-tabular text-[10px] text-[#98A2B3]">
                  {formatDuration(frame.timestampSec)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Analysis Result */}
      {analysis ? (
        <div className="space-y-6">
          <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F4F6F8]">Ringkasan Analisis</h2>
              <span className="text-xs text-[#667085] font-mono-tabular">
                {analysis.frameCountAnalyzed} frame · Rekomendasi {analysis.recommendedDurationSec} dtk
              </span>
            </div>
            <p className="text-sm text-[#D0D5DD] leading-relaxed">{analysis.summary}</p>
            <div className="pt-2 border-t border-white/[0.06] text-xs text-[#98A2B3]">
              <strong className="text-[#F4F6F8]">Alasan pemilihan momen:</strong> {analysis.selectionReasoning}
            </div>
            {analysis.limitationsNote && (
              <div className="text-xs text-amber-200/90 pt-1">
                <strong>Catatan kejujuran deteksi:</strong> {analysis.limitationsNote}
              </div>
            )}
          </section>

          {/* Detected Moments */}
          <section className="space-y-3">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Rekomendasi Potongan Video Terbaik</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analysis.detectedMoments.map((m) => (
                <div key={m.id} className="border border-white/[0.08] bg-[#121418] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-[#50E8F4] font-medium">{m.momentType}</span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs text-[#F4F6F8]">
                        <Clock className="w-3.5 h-3.5 text-[#667085]" />
                        {formatDuration(m.startSec)} – {formatDuration(m.endSec)} ({m.durationSec}d)
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#F4F6F8]">{m.title}</h3>
                    <p className="text-xs text-[#98A2B3] leading-relaxed">{m.reason}</p>
                    <p className="text-[11px] text-[#667085] pt-1">
                      Deteksi dialog: {m.transcriptSnippet} · {m.confidenceNote}
                    </p>
                  </div>
                  <button
                    onClick={() => applyMomentToEditor(m)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 border border-[#50E8F4]/60 text-[#50E8F4] text-xs font-medium hover:bg-[#50E8F4] hover:text-[#0B0C0E] transition-colors cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    Terapkan Potongan ke Editor
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 3 Hook Alternatives */}
          <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#F4F6F8]">3 Alternatif Hook Pembuka (0–3 Detik)</h2>
            <div className="divide-y divide-white/[0.06]">
              {analysis.hookAlternatives.map((hook, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#F4F6F8]">
                    <span className="font-mono-tabular text-xs text-[#50E8F4] mr-2.5">0{idx + 1}.</span>
                    {hook}
                  </p>
                  <button
                    onClick={() => applyHookAsOverlay(hook)}
                    className="text-xs text-[#50E8F4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Gunakan di Editor
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Conversations & Product Appearances */}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-white/[0.08] bg-[#121418] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#F4F6F8]">Percakapan / Konteks Penting</h3>
              <ul className="space-y-1.5 text-xs text-[#98A2B3] list-disc pl-4">
                {analysis.keyConversations.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="border border-white/[0.08] bg-[#121418] p-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#F4F6F8]">Momen Produk Terlihat</h3>
              <ul className="space-y-1.5 text-xs text-[#98A2B3] list-disc pl-4">
                {analysis.productAppearances.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => onNavigate('auto-content')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Lanjut ke Auto Content Generator
            </button>
          </div>
        </div>
      ) : (
        <div className="border border-white/[0.08] bg-[#121418] p-8 text-center">
          <p className="text-sm text-[#98A2B3]">
            Belum ada hasil analisis untuk project ini. Klik <span className="text-[#F4F6F8]">Jalankan Analisis AI</span> di atas untuk memproses video.
          </p>
        </div>
      )}
    </div>
  );
};
