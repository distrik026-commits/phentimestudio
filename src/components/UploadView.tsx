import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Film, Upload } from 'lucide-react';
import type {
  ContentCategoryId,
  InternalQualityTier,
  NavSection,
  StudioProject,
  StudioSettings,
  VideoSourceType,
} from '../types/studio';
import {
  CONTENT_CATEGORIES,
  EDITING_TEMPLATES,
  VIDEO_SOURCES,
  formatBytes,
  formatDuration,
} from '../data/studioDefaults';
import { extractVideoMetadata } from '../lib/videoEngine';
import { saveOriginalVideo } from '../lib/videoStorage';

interface UploadViewProps {
  settings: StudioSettings;
  onCreateProject: (project: StudioProject, navigateTo?: NavSection) => void;
}

const ACCEPTED_EXT = ['mp4', 'mov', 'webm'];

export const UploadView: React.FC<UploadViewProps> = ({ settings, onCreateProject }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ durationSec: number; width: number; height: number } | null>(null);
  const [productName, setProductName] = useState('');
  const [qualityTier, setQualityTier] = useState<InternalQualityTier>('SW');
  const [videoSource, setVideoSource] = useState<VideoSourceType>('Replay TikTok LIVE');
  const [categoryId, setCategoryId] = useState<ContentCategoryId>('live-replay');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFilePicked = async (file: File) => {
    setError(null);
    setSuccessMsg(null);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ACCEPTED_EXT.includes(ext) && !file.type.startsWith('video/')) {
      setError('Format file belum didukung. Gunakan video MP4, MOV, atau WEBM.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    if (!productName.trim()) {
      setProductName(file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }

    try {
      const extracted = await extractVideoMetadata(url);
      setMeta(extracted);
    } catch (err) {
      setMeta({ durationSec: 0, width: 0, height: 0 });
      setError(err instanceof Error ? err.message : 'Gagal membaca metadata video.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFilePicked(file);
  };

  const handleSaveProject = async (nextPage: NavSection) => {
    if (!selectedFile) {
      setError('Pilih atau tarik file video terlebih dahulu.');
      return;
    }
    if (!productName.trim()) {
      setError('Masukkan nama produk untuk project ini.');
      return;
    }

    setSaving(true);
    setError(null);
    setProgress(25);

    try {
      const projectId = `proj-${Date.now()}`;
      await saveOriginalVideo(projectId, selectedFile, selectedFile.name);
      setProgress(75);

      const defaultTpl =
        EDITING_TEMPLATES.find((t) => t.id === settings.defaultTemplateId) || EDITING_TEMPLATES[0];
      const dur = meta?.durationSec || 15;
      const now = new Date().toISOString();

      const project: StudioProject = {
        id: projectId,
        productName: productName.trim(),
        qualityTier,
        videoSource,
        categoryId,
        status: 'Baru',
        scheduledDate,
        createdAt: now,
        updatedAt: now,
        notes: notes.trim(),
        videoMeta: {
          hasLocalVideo: true,
          fileName: selectedFile.name,
          fileSizeBytes: selectedFile.size,
          mimeType: selectedFile.type || 'video/mp4',
          durationSec: Number(dur.toFixed(1)),
          width: meta?.width || 1080,
          height: meta?.height || 1920,
          isSample: false,
        },
        editor: {
          aspectRatio: settings.defaultAspectRatio || defaultTpl.recommendedRatio,
          fitMode: 'cover',
          segments: [
            {
              id: `seg-${Date.now()}`,
              startSec: 0,
              endSec: Number(Math.max(1, dur).toFixed(1)),
              label: 'Klip Asli',
            },
          ],
          activeTemplateId: defaultTpl.id,
          transition: defaultTpl.transition,
          volume: 1,
          muted: false,
          playbackRate: 1,
          brightness: defaultTpl.brightness,
          contrast: defaultTpl.contrast,
          saturation: defaultTpl.saturation,
          showSubtitles: true,
          subtitleStyleId: defaultTpl.subtitleStyleId,
          textOverlays: [],
          subtitles: [],
          coverTimeSec: Math.min(2, Math.max(0, dur / 4)),
          coverHeadline: productName.trim().slice(0, 32),
          musicMood: defaultTpl.musicMood,
        },
        history: [
          {
            id: `hist-${Date.now()}`,
            timestamp: now,
            action: 'Video Diunggah',
            detail: `File asli "${selectedFile.name}" (${formatBytes(selectedFile.size)}) disimpan aman di perangkat.`,
          },
        ],
      };

      setProgress(100);
      setSuccessMsg('Project tersimpan. File asli tetap utuh dan tidak dihapus.');
      onCreateProject(project, nextPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan video ke penyimpanan studio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Upload Video</h1>
        <p className="text-sm text-[#98A2B3] mt-1">
          Unggah replay TikTok LIVE, rekaman kamera HP, atau video produk (MP4, MOV, WEBM). File asli disimpan lokal di perangkat tanpa diunggah ke publik.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-4 border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 p-4 border border-emerald-500/40 bg-emerald-500/10 text-sm text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Dropzone & Preview */}
        <div className="lg:col-span-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
            className={`border border-dashed p-8 text-center transition-colors cursor-pointer ${
              dragActive
                ? 'border-[#50E8F4] bg-[#50E8F4]/[0.06]'
                : 'border-white/20 bg-[#121418] hover:border-[#50E8F4]/60'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFilePicked(file);
              }}
            />
            <Upload className="w-8 h-8 text-[#50E8F4] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#F4F6F8]">
              {selectedFile ? selectedFile.name : 'Tarik & lepas video ke sini, atau klik untuk memilih'}
            </p>
            <p className="text-xs text-[#667085] mt-1.5">
              Format yang didukung: MP4 · MOV · WEBM (Komputer atau HP)
            </p>
          </div>

          {previewUrl ? (
            <div className="border border-white/[0.08] bg-[#121418] overflow-hidden">
              <video
                src={previewUrl}
                controls
                playsInline
                className="w-full max-h-[380px] bg-black object-contain"
              />
              <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-t border-white/[0.08] text-xs">
                <div className="p-3">
                  <span className="text-[#667085] block">Durasi</span>
                  <span className="font-mono-tabular text-[#F4F6F8] font-medium">
                    {meta ? formatDuration(meta.durationSec) : 'Membaca...'}
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-[#667085] block">Ukuran File</span>
                  <span className="font-mono-tabular text-[#F4F6F8] font-medium">
                    {selectedFile ? formatBytes(selectedFile.size) : '-'}
                  </span>
                </div>
                <div className="p-3">
                  <span className="text-[#667085] block">Resolusi</span>
                  <span className="font-mono-tabular text-[#F4F6F8] font-medium">
                    {meta && meta.width > 0 ? `${meta.width}×${meta.height}` : 'Standar'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-white/[0.08] bg-[#121418] p-8 flex flex-col items-center justify-center text-center min-h-[200px]">
              <Film className="w-7 h-7 text-[#667085] mb-2" />
              <p className="text-xs text-[#98A2B3]">
                Preview video, durasi, ukuran, dan resolusi akan muncul otomatis setelah file dipilih.
              </p>
            </div>
          )}
        </div>

        {/* Metadata Form */}
        <div className="lg:col-span-6 border border-white/[0.08] bg-[#121418] p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">Nama Produk</label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="Contoh: Kronograf Hitam Seri Obsidian"
              className="w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] placeholder-[#667085] focus:border-[#50E8F4] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
                Kategori Internal (JP / SW)
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B0C0E] border border-white/10">
                {(['JP', 'SW', 'Umum'] as InternalQualityTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setQualityTier(tier)}
                    className={`py-2 text-xs font-medium transition-colors cursor-pointer ${
                      qualityTier === tier
                        ? 'bg-[#50E8F4] text-[#0B0C0E]'
                        : 'text-[#98A2B3] hover:text-[#F4F6F8]'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#667085] mt-1.5 leading-snug">
                JP & SW adalah kategori internal kualitas PHENTIME, bukan bukti negara asal atau sertifikasi produk.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">Jadwal Konten</label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] font-mono-tabular outline-none focus:border-[#50E8F4]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">Kategori Konten</label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value as ContentCategoryId)}
              className="w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
            >
              {CONTENT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#121418]">
                  {c.name} — {c.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#98A2B3] mb-2">Sumber Video</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {VIDEO_SOURCES.map((src) => (
                <button
                  key={src.code}
                  type="button"
                  onClick={() => setVideoSource(src.label)}
                  className={`text-left px-3 py-2.5 border transition-colors cursor-pointer ${
                    videoSource === src.label
                      ? 'border-[#50E8F4] bg-[#50E8F4]/[0.08] text-[#F4F6F8]'
                      : 'border-white/[0.08] bg-[#0B0C0E]/60 text-[#98A2B3] hover:border-white/20'
                  }`}
                >
                  <div className="text-xs font-medium">
                    {src.code}. {src.label}
                  </div>
                  <div className="text-[11px] text-[#667085] mt-0.5">{src.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
              Catatan Fakta Produk (Opsional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="Tuliskan hanya informasi terverifikasi yang ingin digunakan AI (misalnya warna dial, jadwal LIVE, atau pertanyaan penonton saat sesi LIVE)."
              className="w-full px-3.5 py-2.5 bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F6F8] placeholder-[#667085] outline-none focus:border-[#50E8F4] resize-none"
            />
          </div>

          {saving && (
            <div className="space-y-1.5">
              <div className="h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#50E8F4] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-[#98A2B3]">Menyimpan file asli ke perangkat ({progress}%)...</p>
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={saving || !selectedFile}
              onClick={() => void handleSaveProject('analyzer')}
              className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Simpan & Analisis AI
            </button>
            <button
              type="button"
              disabled={saving || !selectedFile}
              onClick={() => void handleSaveProject('editor')}
              className="px-5 py-2.5 border border-white/15 text-[#F4F6F8] text-sm font-medium hover:bg-white/[0.05] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Simpan & Langsung Edit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
