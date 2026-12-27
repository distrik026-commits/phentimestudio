import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AnimationType,
  AspectRatioOption,
  EditorState,
  NavSection,
  StudioProject,
  TextOverlayItem,
  TextPositionPreset,
  TextStylePreset,
  TransitionType,
} from '../types/studio';
import {
  EDITING_TEMPLATES,
  EXPORT_DIMENSIONS,
  FONT_OPTIONS,
  formatDuration,
} from '../data/studioDefaults';
import { drawEditorFrameToCanvas } from '../lib/videoEngine';

interface VideoEditorViewProps {
  project: StudioProject | null;
  videoUrl: string | null;
  textStyles: TextStylePreset[];
  brandName: string;
  onUpdateProject: (updated: StudioProject, logAction?: string, logDetail?: string) => void;
  onNavigate: (section: NavSection) => void;
}

type InspectorTab = 'clip' | 'text' | 'subtitle' | 'color';

export const VideoEditorView: React.FC<VideoEditorViewProps> = ({
  project,
  videoUrl,
  textStyles,
  brandName,
  onUpdateProject,
  onNavigate,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sampleImgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('clip');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<EditorState[]>([]);
  const [redoStack, setRedoStack] = useState<EditorState[]>([]);

  const duration = Math.max(1, project?.videoMeta.durationSec || 20);
  const editor = project?.editor;

  // Reset undo/redo when switching projects
  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setCurrentTime(0);
    setIsPlaying(false);
    setSelectedOverlayId(project?.editor.textOverlays[0]?.id || null);
  }, [project?.id]);

  // Load sample image for projects without local video blob
  useEffect(() => {
    if (!videoUrl && project?.videoMeta.previewImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sampleImgRef.current = img;
        drawOnce(currentTime);
      };
      img.src = project.videoMeta.previewImage;
    } else {
      sampleImgRef.current = null;
    }
  }, [videoUrl, project?.videoMeta.previewImage]);

  const previewDims = useMemo(() => {
    const ratio = editor?.aspectRatio || '9:16';
    if (ratio === '9:16') return { w: 360, h: 640 };
    if (ratio === '1:1') return { w: 480, h: 480 };
    return { w: 640, h: 360 };
  }, [editor?.aspectRatio]);

  const drawOnce = (t: number) => {
    if (!canvasRef.current || !editor) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const media = videoUrl ? videoRef.current : sampleImgRef.current;

    const seg = editor.segments.find((s) => t >= s.startSec && t <= s.endSec);
    const segProg = seg ? (t - seg.startSec) / Math.max(0.1, seg.endSec - seg.startSec) : undefined;

    drawEditorFrameToCanvas(
      ctx,
      previewDims.w,
      previewDims.h,
      media,
      t,
      editor,
      textStyles,
      brandName,
      segProg
    );
  };

  useEffect(() => {
    drawOnce(currentTime);
  }, [currentTime, editor, textStyles, previewDims, videoUrl]);

  // Sync video volume & playbackRate
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !editor) return;
    vid.volume = Math.max(0, Math.min(1, editor.volume));
    vid.muted = editor.muted;
    vid.playbackRate = editor.playbackRate || 1;
  }, [editor?.volume, editor?.muted, editor?.playbackRate]);

  // Real playback loop (handles real video or simulated timeline clock for sample preview)
  useEffect(() => {
    if (!isPlaying || !editor) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    let lastFrame = performance.now();
    const tick = (now: number) => {
      const dt = ((now - lastFrame) / 1000) * (editor.playbackRate || 1);
      lastFrame = now;

      if (videoUrl && videoRef.current) {
        const vid = videoRef.current;
        const t = vid.currentTime;
        const sortedSegs = [...editor.segments].sort((a, b) => a.startSec - b.startSec);
        const lastSeg = sortedSegs[sortedSegs.length - 1];
        if (lastSeg && t >= lastSeg.endSec) {
          vid.pause();
          setIsPlaying(false);
          setCurrentTime(lastSeg.endSec);
          return;
        }
        // Jump over cut gaps
        const inSeg = sortedSegs.some((s) => t >= s.startSec - 0.04 && t <= s.endSec + 0.04);
        if (!inSeg && sortedSegs.length > 0) {
          const nextSeg = sortedSegs.find((s) => s.startSec > t);
          if (nextSeg) {
            vid.currentTime = nextSeg.startSec;
          } else {
            vid.pause();
            setIsPlaying(false);
            return;
          }
        }
        setCurrentTime(t);
        drawOnce(t);
      } else {
        setCurrentTime((prev) => {
          const next = prev + dt;
          if (next >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, editor, videoUrl, duration]);

  if (!project || !editor) {
    return (
      <div className="border border-white/[0.08] bg-[#121418] p-10 text-center space-y-4">
        <p className="text-sm text-[#98A2B3]">Pilih project terlebih dahulu untuk membuka Video Editor.</p>
        <button
          onClick={() => onNavigate('upload')}
          className="px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold cursor-pointer"
        >
          Upload Video
        </button>
      </div>
    );
  }

  const commitEditor = (nextEditor: EditorState, logAction?: string, logDetail?: string) => {
    setUndoStack((prev) => [...prev.slice(-19), editor]);
    setRedoStack([]);
    onUpdateProject(
      {
        ...project,
        status: project.status === 'Baru' ? 'Editing' : project.status,
        editor: nextEditor,
        updatedAt: new Date().toISOString(),
      },
      logAction,
      logDetail
    );
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, editor]);
    onUpdateProject({ ...project, editor: prev, updatedAt: new Date().toISOString() });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, editor]);
    onUpdateProject({ ...project, editor: next, updatedAt: new Date().toISOString() });
  };

  const togglePlay = () => {
    if (videoUrl && videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        const sorted = [...editor.segments].sort((a, b) => a.startSec - b.startSec);
        if (sorted.length > 0 && (currentTime < sorted[0].startSec || currentTime >= sorted[sorted.length - 1].endSec)) {
          videoRef.current.currentTime = sorted[0].startSec;
          setCurrentTime(sorted[0].startSec);
        }
        void videoRef.current.play();
        setIsPlaying(true);
      }
    } else {
      setIsPlaying((p) => !p);
    }
  };

  const handleSeek = (t: number) => {
    const clamped = Math.max(0, Math.min(duration, t));
    setCurrentTime(clamped);
    if (videoUrl && videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleSplitAtPlayhead = () => {
    const targetIdx = editor.segments.findIndex(
      (s) => currentTime > s.startSec + 0.4 && currentTime < s.endSec - 0.4
    );
    if (targetIdx === -1) return;
    const seg = editor.segments[targetIdx];
    const cut = Number(currentTime.toFixed(1));
    const nextSegs = [...editor.segments];
    nextSegs.splice(
      targetIdx,
      1,
      { id: `${seg.id}-a-${Date.now()}`, startSec: seg.startSec, endSec: cut, label: `${seg.label} 1` },
      { id: `${seg.id}-b-${Date.now()}`, startSec: cut, endSec: seg.endSec, label: `${seg.label} 2` }
    );
    commitEditor({ ...editor, segments: nextSegs }, 'Split Klip', `Klip dipotong pada detik ${formatDuration(cut)}.`);
  };

  const handleAddOverlay = () => {
    const defaultPreset = textStyles[0];
    const item: TextOverlayItem = {
      id: `txt-${Date.now()}`,
      text: 'Teks Baru PHENTIME',
      startSec: Number(currentTime.toFixed(1)),
      endSec: Number(Math.min(duration, currentTime + 4).toFixed(1)),
      styleId: defaultPreset?.id || 'phentime-title',
      fontFamily: defaultPreset?.fontFamily || '"Cormorant Garamond", Georgia, serif',
      fontSize: defaultPreset?.fontSize || 44,
      color: defaultPreset?.color || '#F4F6F8',
      position: defaultPreset?.position || 'top-center',
      animation: 'fade-up',
    };
    setSelectedOverlayId(item.id);
    setInspectorTab('text');
    commitEditor({ ...editor, textOverlays: [...editor.textOverlays, item] }, 'Overlay Teks Ditambahkan', item.text);
  };

  const handleAddSubtitle = () => {
    const start = Number(currentTime.toFixed(1));
    const end = Number(Math.min(duration, start + 4).toFixed(1));
    commitEditor({
      ...editor,
      showSubtitles: true,
      subtitles: [
        ...editor.subtitles,
        { id: `sub-${Date.now()}`, startSec: start, endSec: end, text: 'Ketik subtitle di sini...' },
      ],
    });
  };

  const selectedOverlay = editor.textOverlays.find((o) => o.id === selectedOverlayId) || null;
  const activeTemplate = EDITING_TEMPLATES.find((t) => t.id === editor.activeTemplateId);

  return (
    <div className="space-y-5">
      {/* Hidden source video element used for canvas compositing */}
      {videoUrl && (
        <video
          ref={videoRef}
          src={videoUrl}
          playsInline
          preload="auto"
          className="hidden"
          onLoadedMetadata={() => drawOnce(currentTime)}
          onSeeked={() => drawOnce(videoRef.current?.currentTime || currentTime)}
        />
      )}

      {/* Editor Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F4F6F8] truncate">
            Video Editor
          </h1>
          <p className="text-xs text-[#98A2B3] mt-0.5 truncate">
            {project.productName} · Template: {activeTemplate?.name || 'Custom'} ·{' '}
            {EXPORT_DIMENSIONS[editor.aspectRatio].width}×{EXPORT_DIMENSIONS[editor.aspectRatio].height}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/12 text-xs text-[#F4F6F8] hover:bg-white/[0.05] disabled:opacity-35 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/12 text-xs text-[#F4F6F8] hover:bg-white/[0.05] disabled:opacity-35 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" /> Redo
          </button>
          <button
            onClick={() => onNavigate('export')}
            className="px-4 py-2 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold hover:bg-[#7af0f9] cursor-pointer whitespace-nowrap"
          >
            Lanjut Export
          </button>
        </div>
      </div>

      {/* Main Preview + Inspector Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Live Canvas Preview */}
        <div className="xl:col-span-7 border border-white/[0.08] bg-[#0B0C0E] p-4 flex flex-col items-center gap-4">
          <div className="w-full flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1 p-0.5 bg-[#121418] border border-white/10">
              {(['9:16', '1:1', '16:9'] as AspectRatioOption[]).map((r) => (
                <button
                  key={r}
                  onClick={() => commitEditor({ ...editor, aspectRatio: r })}
                  className={`px-2.5 py-1 font-mono-tabular text-[11px] cursor-pointer ${
                    editor.aspectRatio === r
                      ? 'bg-[#50E8F4] text-[#0B0C0E] font-semibold'
                      : 'text-[#98A2B3] hover:text-[#F4F6F8]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-[#121418] border border-white/10">
              {(['cover', 'contain'] as const).map((fit) => (
                <button
                  key={fit}
                  onClick={() => commitEditor({ ...editor, fitMode: fit })}
                  className={`px-2.5 py-1 text-[11px] capitalize cursor-pointer ${
                    editor.fitMode === fit
                      ? 'bg-white/15 text-[#F4F6F8]'
                      : 'text-[#98A2B3] hover:text-[#F4F6F8]'
                  }`}
                >
                  {fit === 'cover' ? 'Crop Fill' : 'Fit Utuh'}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex items-center justify-center w-full min-h-[340px] max-h-[480px] bg-black/70 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={previewDims.w}
              height={previewDims.h}
              className="max-h-[460px] max-w-full w-auto h-auto block border border-white/[0.06]"
            />
          </div>

          {/* Transport Controls */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                onClick={togglePlay}
                className="inline-flex items-center justify-center w-9 h-9 bg-[#50E8F4] text-[#0B0C0E] hover:bg-[#7af0f9] cursor-pointer"
                aria-label={isPlaying ? 'Jeda' : 'Putar'}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                onClick={() => handleSeek(0)}
                className="p-2 border border-white/10 text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
                aria-label="Kembali ke awal"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="font-mono-tabular text-xs text-[#F4F6F8] ml-1">
                {formatDuration(currentTime)} <span className="text-[#667085]">/ {formatDuration(duration)}</span>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => commitEditor({ ...editor, muted: !editor.muted })}
                className="text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
                aria-label={editor.muted ? 'Bunyikan' : 'Bisukan'}
              >
                {editor.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={editor.muted ? 0 : editor.volume}
                onChange={(e) => commitEditor({ ...editor, volume: Number(e.target.value), muted: false })}
                className="w-20 accent-[#50E8F4]"
                aria-label="Volume"
              />
              <select
                value={editor.playbackRate}
                onChange={(e) => commitEditor({ ...editor, playbackRate: Number(e.target.value) })}
                className="px-2 py-1 bg-[#121418] border border-white/12 font-mono-tabular text-xs text-[#F4F6F8] outline-none"
                aria-label="Kecepatan video"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                  <option key={r} value={r} className="bg-[#121418]">{r}x</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Right Inspector */}
        <div className="xl:col-span-5 border border-white/[0.08] bg-[#121418] flex flex-col">
          <div className="grid grid-cols-4 border-b border-white/[0.08] text-xs">
            {(
              [
                ['clip', 'Klip'],
                ['text', 'Teks'],
                ['subtitle', 'Subtitle'],
                ['color', 'Warna'],
              ] as Array<[InspectorTab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setInspectorTab(id)}
                className={`py-3 font-medium transition-colors cursor-pointer ${
                  inspectorTab === id
                    ? 'text-[#50E8F4] border-b-2 border-[#50E8F4] bg-[#50E8F4]/[0.04]'
                    : 'text-[#98A2B3] hover:text-[#F4F6F8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5 max-h-[500px] overflow-y-auto">
            {inspectorTab === 'clip' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#98A2B3]">Segmen Video (Trim & Split)</span>
                  <button
                    onClick={handleSplitAtPlayhead}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#50E8F4]/50 text-[#50E8F4] text-xs hover:bg-[#50E8F4]/10 cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    Split di {formatDuration(currentTime)}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {editor.segments.map((seg, idx) => (
                    <div key={seg.id} className="p-3 bg-[#0B0C0E] border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={seg.label}
                          onChange={(e) => {
                            const next = [...editor.segments];
                            next[idx] = { ...seg, label: e.target.value };
                            commitEditor({ ...editor, segments: next });
                          }}
                          className="bg-transparent text-xs font-medium text-[#F4F6F8] outline-none border-b border-transparent focus:border-[#50E8F4]"
                        />
                        {editor.segments.length > 1 && (
                          <button
                            onClick={() =>
                              commitEditor({
                                ...editor,
                                segments: editor.segments.filter((s) => s.id !== seg.id),
                              })
                            }
                            className="text-[#667085] hover:text-red-400 cursor-pointer"
                            aria-label="Hapus segmen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-[11px]">
                        <label className="text-[#667085]">
                          Mulai (dtk)
                          <input
                            type="number"
                            step={0.5}
                            min={0}
                            max={Math.max(0, seg.endSec - 0.5)}
                            value={seg.startSec}
                            onChange={(e) => {
                              const next = [...editor.segments];
                              next[idx] = { ...seg, startSec: Math.max(0, Math.min(seg.endSec - 0.5, Number(e.target.value))) };
                              commitEditor({ ...editor, segments: next });
                            }}
                            className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] font-mono-tabular outline-none"
                          />
                        </label>
                        <label className="text-[#667085]">
                          Akhir (dtk)
                          <input
                            type="number"
                            step={0.5}
                            min={seg.startSec + 0.5}
                            max={duration}
                            value={seg.endSec}
                            onChange={(e) => {
                              const next = [...editor.segments];
                              next[idx] = { ...seg, endSec: Math.min(duration, Math.max(seg.startSec + 0.5, Number(e.target.value))) };
                              commitEditor({ ...editor, segments: next });
                            }}
                            className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] font-mono-tabular outline-none"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">Transisi Antar Segmen</label>
                  <select
                    value={editor.transition}
                    onChange={(e) => commitEditor({ ...editor, transition: e.target.value as TransitionType })}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-xs text-[#F4F6F8] outline-none"
                  >
                    <option value="none" className="bg-[#121418]">Tanpa Transisi</option>
                    <option value="fade" className="bg-[#121418]">Fade Luxury</option>
                    <option value="slide" className="bg-[#121418]">Slide Halus</option>
                    <option value="zoom" className="bg-[#121418]">Zoom Dinamis</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#98A2B3] mb-1.5">
                    Detik Frame Cover: <span className="font-mono-tabular text-[#F4F6F8]">{formatDuration(editor.coverTimeSec)}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={0.1}
                    value={editor.coverTimeSec}
                    onChange={(e) => commitEditor({ ...editor, coverTimeSec: Number(e.target.value) })}
                    className="w-full accent-[#50E8F4]"
                  />
                </div>
              </div>
            )}

            {inspectorTab === 'text' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#98A2B3]">Overlay Teks ({editor.textOverlays.length})</span>
                  <button
                    onClick={handleAddOverlay}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Teks
                  </button>
                </div>

                <div className="space-y-1.5">
                  {editor.textOverlays.map((ov) => (
                    <div
                      key={ov.id}
                      onClick={() => setSelectedOverlayId(ov.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && setSelectedOverlayId(ov.id)}
                      className={`px-3 py-2 border flex items-center justify-between gap-2 cursor-pointer ${
                        selectedOverlayId === ov.id
                          ? 'border-[#50E8F4] bg-[#50E8F4]/[0.06]'
                          : 'border-white/[0.08] bg-[#0B0C0E]'
                      }`}
                    >
                      <span className="text-xs text-[#F4F6F8] truncate">{ov.text}</span>
                      <span className="font-mono-tabular text-[10px] text-[#667085] shrink-0">
                        {formatDuration(ov.startSec)}–{formatDuration(ov.endSec)}
                      </span>
                    </div>
                  ))}
                </div>

                {selectedOverlay && (
                  <div className="p-4 bg-[#0B0C0E] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#50E8F4] inline-flex items-center gap-1">
                        <Type className="w-3.5 h-3.5" /> Edit Teks Terpilih
                      </span>
                      <button
                        onClick={() => {
                          commitEditor({
                            ...editor,
                            textOverlays: editor.textOverlays.filter((o) => o.id !== selectedOverlay.id),
                          });
                          setSelectedOverlayId(null);
                        }}
                        className="text-xs text-red-400 hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={selectedOverlay.text}
                      onChange={(e) =>
                        commitEditor({
                          ...editor,
                          textOverlays: editor.textOverlays.map((o) =>
                            o.id === selectedOverlay.id ? { ...o, text: e.target.value } : o
                          ),
                        })
                      }
                      className="w-full px-3 py-2 bg-[#121418] border border-white/15 text-xs text-[#F4F6F8] outline-none resize-none"
                    />
                    <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                      <label className="text-[#667085]">
                        Preset Gaya
                        <select
                          value={selectedOverlay.styleId}
                          onChange={(e) => {
                            const preset = textStyles.find((s) => s.id === e.target.value);
                            if (!preset) return;
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id
                                  ? {
                                      ...o,
                                      styleId: preset.id,
                                      fontFamily: preset.fontFamily,
                                      fontSize: preset.fontSize,
                                      color: preset.color,
                                      position: preset.position,
                                    }
                                  : o
                              ),
                            });
                          }}
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] outline-none"
                        >
                          {textStyles.map((s) => (
                            <option key={s.id} value={s.id} className="bg-[#121418]">{s.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[#667085]">
                        Font
                        <select
                          value={selectedOverlay.fontFamily}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id ? { ...o, fontFamily: e.target.value } : o
                              ),
                            })
                          }
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] outline-none"
                        >
                          {FONT_OPTIONS.map((f) => (
                            <option key={f.value} value={f.value} className="bg-[#121418]">{f.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[#667085]">
                        Posisi
                        <select
                          value={selectedOverlay.position}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id
                                  ? { ...o, position: e.target.value as TextPositionPreset }
                                  : o
                              ),
                            })
                          }
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] outline-none"
                        >
                          <option value="top-center" className="bg-[#121418]">Atas Tengah</option>
                          <option value="top-left" className="bg-[#121418]">Atas Kiri</option>
                          <option value="center" className="bg-[#121418]">Tengah</option>
                          <option value="lower-third" className="bg-[#121418]">Bawah Sedang</option>
                          <option value="bottom-center" className="bg-[#121418]">Bawah Tengah</option>
                        </select>
                      </label>
                      <label className="text-[#667085]">
                        Animasi
                        <select
                          value={selectedOverlay.animation}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id
                                  ? { ...o, animation: e.target.value as AnimationType }
                                  : o
                              ),
                            })
                          }
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] outline-none"
                        >
                          <option value="none" className="bg-[#121418]">Tanpa Animasi</option>
                          <option value="fade-up" className="bg-[#121418]">Fade Up</option>
                          <option value="slide-in" className="bg-[#121418]">Slide In</option>
                          <option value="scale-soft" className="bg-[#121418]">Scale Soft</option>
                        </select>
                      </label>
                      <label className="text-[#667085]">
                        Ukuran ({selectedOverlay.fontSize}px)
                        <input
                          type="range"
                          min={24}
                          max={72}
                          value={selectedOverlay.fontSize}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id ? { ...o, fontSize: Number(e.target.value) } : o
                              ),
                            })
                          }
                          className="mt-2 w-full accent-[#50E8F4]"
                        />
                      </label>
                      <label className="text-[#667085]">
                        Warna Teks
                        <input
                          type="color"
                          value={selectedOverlay.color}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id ? { ...o, color: e.target.value } : o
                              ),
                            })
                          }
                          className="mt-1 w-full h-8 bg-[#121418] border border-white/10 cursor-pointer"
                        />
                      </label>
                      <label className="text-[#667085]">
                        Mulai (dtk)
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={duration}
                          value={selectedOverlay.startSec}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id ? { ...o, startSec: Number(e.target.value) } : o
                              ),
                            })
                          }
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] font-mono-tabular"
                        />
                      </label>
                      <label className="text-[#667085]">
                        Akhir (dtk)
                        <input
                          type="number"
                          step={0.5}
                          min={0.5}
                          max={duration}
                          value={selectedOverlay.endSec}
                          onChange={(e) =>
                            commitEditor({
                              ...editor,
                              textOverlays: editor.textOverlays.map((o) =>
                                o.id === selectedOverlay.id ? { ...o, endSec: Number(e.target.value) } : o
                              ),
                            })
                          }
                          className="mt-1 w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[#F4F6F8] font-mono-tabular"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {inspectorTab === 'subtitle' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-2 text-xs text-[#F4F6F8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editor.showSubtitles}
                      onChange={(e) => commitEditor({ ...editor, showSubtitles: e.target.checked })}
                      className="accent-[#50E8F4]"
                    />
                    Tampilkan Subtitle di Video
                  </label>
                  <button
                    onClick={handleAddSubtitle}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Baris
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] text-[#667085] mb-1">Gaya Subtitle</label>
                  <select
                    value={editor.subtitleStyleId}
                    onChange={(e) => commitEditor({ ...editor, subtitleStyleId: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-xs text-[#F4F6F8] outline-none"
                  >
                    {textStyles.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#121418]">{s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2.5">
                  {editor.subtitles.map((cue, idx) => (
                    <div key={cue.id} className="p-3 bg-[#0B0C0E] border border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step={0.5}
                            min={0}
                            max={duration}
                            value={cue.startSec}
                            onChange={(e) => {
                              const next = [...editor.subtitles];
                              next[idx] = { ...cue, startSec: Number(e.target.value) };
                              commitEditor({ ...editor, subtitles: next });
                            }}
                            className="w-16 px-1.5 py-1 bg-[#121418] border border-white/10 text-[#F4F6F8]"
                          />
                          <span className="text-[#667085]">–</span>
                          <input
                            type="number"
                            step={0.5}
                            min={0.5}
                            max={duration}
                            value={cue.endSec}
                            onChange={(e) => {
                              const next = [...editor.subtitles];
                              next[idx] = { ...cue, endSec: Number(e.target.value) };
                              commitEditor({ ...editor, subtitles: next });
                            }}
                            className="w-16 px-1.5 py-1 bg-[#121418] border border-white/10 text-[#F4F6F8]"
                          />
                        </div>
                        <button
                          onClick={() =>
                            commitEditor({
                              ...editor,
                              subtitles: editor.subtitles.filter((s) => s.id !== cue.id),
                            })
                          }
                          className="text-[#667085] hover:text-red-400 cursor-pointer"
                          aria-label="Hapus subtitle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={cue.text}
                        onChange={(e) => {
                          const next = [...editor.subtitles];
                          next[idx] = { ...cue, text: e.target.value };
                          commitEditor({ ...editor, subtitles: next });
                        }}
                        className="w-full px-2.5 py-1.5 bg-[#121418] border border-white/10 text-xs text-[#F4F6F8] outline-none resize-none"
                      />
                    </div>
                  ))}
                  {editor.subtitles.length === 0 && (
                    <p className="text-xs text-[#667085] py-4 text-center">
                      Belum ada subtitle. Tambahkan manual atau buat otomatis di menu Auto Content Generator.
                    </p>
                  )}
                </div>
              </div>
            )}

            {inspectorTab === 'color' && (
              <div className="space-y-4">
                {[
                  { key: 'brightness' as const, label: 'Kecerahan (Brightness)', min: 0.6, max: 1.4, step: 0.02 },
                  { key: 'contrast' as const, label: 'Kontras (Contrast)', min: 0.7, max: 1.5, step: 0.02 },
                  { key: 'saturation' as const, label: 'Saturasi (Saturation)', min: 0, max: 1.6, step: 0.02 },
                ].map((ctrl) => (
                  <div key={ctrl.key}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#98A2B3]">{ctrl.label}</span>
                      <span className="font-mono-tabular text-[#F4F6F8]">
                        {Math.round(editor[ctrl.key] * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={editor[ctrl.key]}
                      onChange={(e) => commitEditor({ ...editor, [ctrl.key]: Number(e.target.value) })}
                      className="w-full accent-[#50E8F4]"
                    />
                  </div>
                ))}
                <button
                  onClick={() => commitEditor({ ...editor, brightness: 1, contrast: 1, saturation: 1 })}
                  className="w-full py-2 border border-white/12 text-xs text-[#98A2B3] hover:text-[#F4F6F8] hover:bg-white/[0.04] cursor-pointer"
                >
                  Reset Warna Netral
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Multi-Track Interactive Timeline */}
      <section className="border border-white/[0.08] bg-[#121418] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#F4F6F8]">Timeline Multitrack</span>
          <span className="font-mono-tabular text-[#667085]">
            Total durasi sumber: {formatDuration(duration)} · {editor.segments.length} segmen aktif
          </span>
        </div>

        {/* Scrub bar */}
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={currentTime}
          onChange={(e) => handleSeek(Number(e.target.value))}
          className="w-full accent-[#50E8F4] cursor-pointer"
          aria-label="Playhead timeline"
        />

        <div className="space-y-2 text-[10px]">
          {/* Video Track */}
          <div className="flex items-center gap-3">
            <span className="w-16 text-[#667085] shrink-0">Video</span>
            <div className="flex-1 h-8 bg-[#0B0C0E] relative border border-white/[0.06] overflow-hidden">
              {editor.segments.map((seg) => {
                const left = (seg.startSec / duration) * 100;
                const width = Math.max(2, ((seg.endSec - seg.startSec) / duration) * 100);
                return (
                  <div
                    key={seg.id}
                    className="absolute top-1 bottom-1 bg-[#50E8F4]/25 border border-[#50E8F4]/70 px-1.5 flex items-center text-[#F4F6F8] truncate"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {seg.label}
                  </div>
                );
              })}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#50E8F4] pointer-events-none"
                style={{ left: `${(currentTime / duration) * 100}%` }}
              />
            </div>
          </div>

          {/* Text Track */}
          <div className="flex items-center gap-3">
            <span className="w-16 text-[#667085] shrink-0">Teks</span>
            <div className="flex-1 h-6 bg-[#0B0C0E] relative border border-white/[0.06] overflow-hidden">
              {editor.textOverlays.map((ov) => {
                const left = (ov.startSec / duration) * 100;
                const width = Math.max(2, ((ov.endSec - ov.startSec) / duration) * 100);
                return (
                  <button
                    key={ov.id}
                    onClick={() => {
                      setSelectedOverlayId(ov.id);
                      setInspectorTab('text');
                    }}
                    className={`absolute top-1 bottom-1 px-1.5 flex items-center truncate cursor-pointer ${
                      selectedOverlayId === ov.id
                        ? 'bg-amber-300/35 border border-amber-300 text-amber-100'
                        : 'bg-white/12 border border-white/25 text-[#F4F6F8]'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {ov.text}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtitle Track */}
          <div className="flex items-center gap-3">
            <span className="w-16 text-[#667085] shrink-0">Subtitle</span>
            <div className="flex-1 h-6 bg-[#0B0C0E] relative border border-white/[0.06] overflow-hidden">
              {editor.subtitles.map((cue) => {
                const left = (cue.startSec / duration) * 100;
                const width = Math.max(2, ((cue.endSec - cue.startSec) / duration) * 100);
                return (
                  <div
                    key={cue.id}
                    className="absolute top-1 bottom-1 bg-slate-500/30 border border-slate-400/50 px-1.5 flex items-center text-[#E2E8F0] truncate"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {cue.text}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
