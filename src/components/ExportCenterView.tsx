import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Play,
  Save,
  ShieldCheck,
} from 'lucide-react';
import type { NavSection, StudioProject, StudioSettings, TextStylePreset } from '../types/studio';
import { EXPORT_DIMENSIONS } from '../data/studioDefaults';
import {
  drawEditorFrameToCanvas,
  exportCoverPng,
  getSupportedRecorderMimeType,
  renderAndExportVideo,
  triggerBlobDownload,
} from '../lib/videoEngine';

interface ExportCenterViewProps {
  project: StudioProject | null;
  videoUrl: string | null;
  textStyles: TextStylePreset[];
  settings: StudioSettings;
  onSaveAll: () => Promise<void>;
  onUpdateProject: (updated: StudioProject, logAction?: string, logDetail?: string) => void;
  onNavigate: (section: NavSection) => void;
}

export const ExportCenterView: React.FC<ExportCenterViewProps> = ({
  project,
  videoUrl,
  textStyles,
  settings,
  onSaveAll,
  onUpdateProject,
  onNavigate,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFinalPreview, setShowFinalPreview] = useState(false);

  const dim = project ? EXPORT_DIMENSIONS[project.editor.aspectRatio] : EXPORT_DIMENSIONS['9:16'];
  const recorderSupport = getSupportedRecorderMimeType(settings.defaultExportFormat);

  useEffect(() => {
    if (!showFinalPreview || !project || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetW = project.editor.aspectRatio === '9:16' ? 320 : project.editor.aspectRatio === '1:1' ? 380 : 480;
    const targetH = project.editor.aspectRatio === '9:16' ? 568 : project.editor.aspectRatio === '1:1' ? 380 : 270;
    canvas.width = targetW;
    canvas.height = targetH;

    if (videoUrl) {
      const v = document.createElement('video');
      v.src = videoUrl;
      v.muted = true;
      v.playsInline = true;
      v.onloadeddata = () => {
        v.currentTime = project.editor.coverTimeSec || 0;
      };
      v.onseeked = () => {
        drawEditorFrameToCanvas(ctx, targetW, targetH, v, v.currentTime, project.editor, textStyles, settings.brandName);
      };
    } else if (project.videoMeta.previewImage) {
      const img = new Image();
      img.onload = () => {
        drawEditorFrameToCanvas(ctx, targetW, targetH, img, 0, project.editor, textStyles, settings.brandName);
      };
      img.src = project.videoMeta.previewImage;
    }
  }, [showFinalPreview, project, videoUrl, textStyles, settings.brandName]);

  if (!project) {
    return (
      <div className="border border-white/[0.08] bg-[#121418] p-10 text-center space-y-4">
        <p className="text-sm text-[#98A2B3]">Pilih project terlebih dahulu untuk masuk ke Export & Upload Center.</p>
        <button
          onClick={() => onNavigate('upload')}
          className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold cursor-pointer"
        >
          Upload Video
        </button>
      </div>
    );
  }

  const baseFileName = project.content?.fileName || project.productName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const needsApproval =
    settings.requireApprovalBeforeExport &&
    project.status !== 'Siap upload' &&
    project.status !== 'Sudah dipublikasikan';

  const handleSave = async () => {
    setError(null);
    await onSaveAll();
    setNotice('Project berhasil disimpan ke penyimpanan studio.');
    setTimeout(() => setNotice(null), 3000);
  };

  const handleExportVideo = async () => {
    setError(null);
    setNotice(null);
    if (!videoUrl) {
      setError('Project contoh tidak memiliki file video asli. Unggah video Anda melalui menu Upload Video untuk mengekspor video hasil editing.');
      return;
    }
    if (needsApproval) {
      setError('Setujui konten terlebih dahulu di menu Alur Kerja & Approval (atau klik tombol Setujui Sekarang di bawah).');
      return;
    }

    setExporting(true);
    setExportProgress(2);
    setExportStatus('Memulai proses render video...');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await renderAndExportVideo({
        videoUrl,
        editor: project.editor,
        textStyles,
        brandName: settings.brandName,
        preferredFormat: settings.defaultExportFormat,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setExportProgress(pct);
          setExportStatus(label);
        },
      });
      const outName = `${baseFileName}.${result.ext}`;
      triggerBlobDownload(result.blob, outName);
      onUpdateProject(
        { ...project, updatedAt: new Date().toISOString() },
        'Video Diekspor',
        `File ${outName} (${dim.width}×${dim.height}) berhasil dibuat langsung di browser.`
      );
      setNotice(`Ekspor selesai: ${outName} siap diunggah manual.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ekspor video gagal.');
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleExportCover = async () => {
    setError(null);
    try {
      let media: HTMLVideoElement | HTMLImageElement | null = null;
      if (videoUrl) {
        media = await new Promise<HTMLVideoElement>((resolve, reject) => {
          const v = document.createElement('video');
          v.src = videoUrl;
          v.muted = true;
          v.playsInline = true;
          v.onloadeddata = () => {
            v.currentTime = Math.max(0, project.editor.coverTimeSec || 0);
          };
          v.onseeked = () => resolve(v);
          v.onerror = () => reject(new Error('Gagal membaca frame video untuk cover.'));
        });
      } else if (project.videoMeta.previewImage) {
        media = await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Gagal memuat gambar preview.'));
          img.src = project.videoMeta.previewImage || '';
        });
      }

      const blob = await exportCoverPng(
        media,
        project.editor,
        textStyles,
        settings.brandName,
        project.content?.coverHeadline || project.editor.coverHeadline || project.productName,
        project.editor.aspectRatio
      );
      const outName = `${baseFileName}_cover.png`;
      triggerBlobDownload(blob, outName);
      onUpdateProject(
        { ...project, updatedAt: new Date().toISOString() },
        'Cover Diekspor',
        `File ${outName} (${dim.width}×${dim.height}) diunduh.`
      );
      setNotice(`Cover berhasil diunduh: ${outName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor cover.');
    }
  };

  const handleCopy = async (key: string, text: string) => {
    if (!text.trim()) {
      setError('Belum ada teks untuk disalin. Buat dulu di Auto Content Generator.');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setError('Izin clipboard ditolak browser.');
    }
  };

  const handleApproveNow = () => {
    const now = new Date().toISOString();
    onUpdateProject(
      { ...project, status: 'Siap upload', approvedAt: now, updatedAt: now },
      'Konten Disetujui',
      `${project.productName} disetujui dan siap diekspor.`
    );
    setError(null);
    setNotice('Konten disetujui. Sekarang Anda dapat mengekspor video dan cover.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Export & Upload Center</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Project: <span className="text-[#F4F6F8] font-medium">{project.productName}</span> · {dim.width}×{dim.height} ({dim.platform}) · Status:{' '}
            <span className="text-[#50E8F4]">{project.status}</span>
          </p>
        </div>
        <button
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 text-xs font-medium text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> SAVE PROJECT
        </button>
      </div>

      {needsApproval && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border border-amber-400/40 bg-amber-500/10 text-sm text-amber-100">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
            <span>Persetujuan admin diaktifkan sebelum ekspor video. Status saat ini: <strong>{project.status}</strong>.</span>
          </div>
          <button
            onClick={handleApproveNow}
            className="px-4 py-1.5 bg-amber-300 text-[#0B0C0E] text-xs font-semibold hover:bg-amber-200 cursor-pointer whitespace-nowrap"
          >
            Setujui Sekarang
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 p-4 border border-red-500/40 bg-red-500/10 text-sm text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 p-4 border border-emerald-500/40 bg-emerald-500/10 text-sm text-emerald-200">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Render & Export Panel */}
        <div className="lg:col-span-7 border border-white/[0.08] bg-[#121418] p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#F4F6F8]">Format Ekspor Aktif</h2>
            <p className="text-xs text-[#98A2B3] mt-1">
              Target resolusi: <span className="font-mono-tabular text-[#F4F6F8]">{dim.width} × {dim.height}</span> ({dim.label}).
              Browser Anda mendukung rekaman langsung ke format{' '}
              <span className="font-mono-tabular text-[#50E8F4]">.{recorderSupport.ext.toUpperCase()}</span>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-[#0B0C0E] border border-white/[0.06]">
              <span className="text-[#667085] block">TikTok / Reels</span>
              <span className="font-mono-tabular text-[#F4F6F8]">1080 × 1920</span>
            </div>
            <div className="p-3 bg-[#0B0C0E] border border-white/[0.06]">
              <span className="text-[#667085] block">Feed Instagram / FB</span>
              <span className="font-mono-tabular text-[#F4F6F8]">1080 × 1080</span>
            </div>
            <div className="p-3 bg-[#0B0C0E] border border-white/[0.06]">
              <span className="text-[#667085] block">Landscape</span>
              <span className="font-mono-tabular text-[#F4F6F8]">1920 × 1080</span>
            </div>
            <div className="p-3 bg-[#0B0C0E] border border-white/[0.06]">
              <span className="text-[#667085] block">Nama File Output</span>
              <span className="font-mono-tabular text-[#F4F6F8] truncate block">{baseFileName}.{recorderSupport.ext}</span>
            </div>
          </div>

          {exporting && (
            <div className="space-y-2 p-4 bg-[#0B0C0E] border border-[#50E8F4]/30">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#F4F6F8]">{exportStatus}</span>
                <span className="font-mono-tabular text-[#50E8F4]">{exportProgress}%</span>
              </div>
              <div className="h-1.5 bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#50E8F4] transition-all duration-150"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
              <button
                onClick={() => abortRef.current?.abort()}
                className="text-xs text-red-300 hover:underline cursor-pointer"
              >
                Batalkan Ekspor
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowFinalPreview((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/15 text-xs font-semibold text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> PREVIEW FINAL
            </button>
            <button
              onClick={() => void handleExportVideo()}
              disabled={exporting}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold hover:bg-[#7af0f9] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> EXPORT {recorderSupport.ext === 'mp4' ? 'MP4' : 'MP4 / WEBM'}
            </button>
            <button
              onClick={() => void handleExportCover()}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#50E8F4]/60 text-[#50E8F4] text-xs font-semibold hover:bg-[#50E8F4]/10 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" /> EXPORT COVER
            </button>
          </div>

          {showFinalPreview && (
            <div className="pt-4 border-t border-white/[0.08] flex flex-col items-center gap-2">
              <p className="text-xs text-[#667085]">Pratinjau Frame Final ({dim.width}×{dim.height})</p>
              <canvas ref={previewCanvasRef} className="max-h-[400px] w-auto border border-white/10" />
            </div>
          )}
        </div>

        {/* Copy & Manual Upload Links */}
        <div className="lg:col-span-5 space-y-5">
          <div className="border border-white/[0.08] bg-[#121418] p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Caption & Hashtag</h2>
            <div className="space-y-2">
              <p className="text-xs text-[#98A2B3] line-clamp-4 whitespace-pre-wrap">
                {project.content?.caption || 'Belum ada caption. Buat di Auto Content Generator.'}
              </p>
              <button
                onClick={() => void handleCopy('caption', project.content?.caption || '')}
                className="w-full inline-flex items-center justify-center gap-2 py-2 border border-white/15 text-xs font-medium text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer"
              >
                {copiedField === 'caption' ? <Check className="w-3.5 h-3.5 text-[#50E8F4]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === 'caption' ? 'CAPTION DISALIN' : 'COPY CAPTION'}
              </button>
            </div>
            <div className="space-y-2 pt-3 border-t border-white/[0.06]">
              <p className="text-xs text-[#50E8F4] break-words">
                {project.content?.hashtags?.join(' ') || 'Belum ada hashtag.'}
              </p>
              <button
                onClick={() => void handleCopy('hashtag', (project.content?.hashtags || []).join(' '))}
                className="w-full inline-flex items-center justify-center gap-2 py-2 border border-white/15 text-xs font-medium text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer"
              >
                {copiedField === 'hashtag' ? <Check className="w-3.5 h-3.5 text-[#50E8F4]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === 'hashtag' ? 'HASHTAG DISALIN' : 'COPY HASHTAG'}
              </button>
            </div>
          </div>

          <div className="border border-white/[0.08] bg-[#121418] p-5 space-y-3">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Upload Manual ke Platform</h2>
            <p className="text-xs text-[#98A2B3] leading-relaxed">
              Publikasi otomatis dinonaktifkan sampai integrasi API resmi dan otorisasi akun dikonfigurasi. Gunakan tombol berikut untuk membuka platform dan mengunggah file hasil ekspor secara manual.
            </p>
            <div className="grid grid-cols-1 gap-2">
              <a
                href="https://www.tiktok.com/tiktokstudio/upload"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-4 py-2.5 bg-[#0B0C0E] border border-white/15 text-xs font-semibold text-[#F4F6F8] hover:border-[#50E8F4] transition-colors"
              >
                OPEN TIKTOK <ExternalLink className="w-3.5 h-3.5 text-[#50E8F4]" />
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-4 py-2.5 bg-[#0B0C0E] border border-white/15 text-xs font-semibold text-[#F4F6F8] hover:border-[#50E8F4] transition-colors"
              >
                OPEN INSTAGRAM <ExternalLink className="w-3.5 h-3.5 text-[#50E8F4]" />
              </a>
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-between px-4 py-2.5 bg-[#0B0C0E] border border-white/15 text-xs font-semibold text-[#F4F6F8] hover:border-[#50E8F4] transition-colors"
              >
                OPEN FACEBOOK <ExternalLink className="w-3.5 h-3.5 text-[#50E8F4]" />
              </a>
            </div>
            <button
              onClick={() => {
                const now = new Date().toISOString();
                onUpdateProject(
                  { ...project, status: 'Sudah dipublikasikan', publishedAt: now, updatedAt: now },
                  'Sudah Dipublikasikan',
                  `Project "${project.productName}" ditandai selesai diunggah secara manual.`
                );
              }}
              className="w-full py-2 mt-1 text-xs text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/10 cursor-pointer"
            >
              Tandai Sudah Dipublikasikan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
