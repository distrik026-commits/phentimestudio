import type {
  AspectRatioOption,
  EditorState,
  TextPositionPreset,
  TextStylePreset,
} from '../types/studio';
import { EXPORT_DIMENSIONS } from '../data/studioDefaults';

export interface VideoMetadata {
  durationSec: number;
  width: number;
  height: number;
}

export async function extractVideoMetadata(fileUrl: string): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = fileUrl;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      cleanup();
      resolve({ durationSec, width, height });
    };

    video.onerror = () => {
      cleanup();
      reject(new Error('Format video tidak dapat dibaca oleh browser. Gunakan MP4 (H.264), WEBM, atau MOV yang didukung.'));
    };
  });
}

export interface ExtractedFrame {
  timestampSec: number;
  dataUrl: string;
}

export async function extractVideoFrames(
  videoUrl: string,
  durationSec: number,
  frameCount = 6,
  onProgress?: (pct: number) => void
): Promise<ExtractedFrame[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.preload = 'auto';
    video.src = videoUrl;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas tidak tersedia di browser ini.'));
      return;
    }

    const frames: ExtractedFrame[] = [];

    const seekTo = (time: number) =>
      new Promise<void>((res, rej) => {
        const handleSeeked = () => {
          video.removeEventListener('seeked', handleSeeked);
          video.removeEventListener('error', handleErr);
          res();
        };
        const handleErr = () => {
          video.removeEventListener('seeked', handleSeeked);
          video.removeEventListener('error', handleErr);
          rej(new Error('Gagal mengambil frame video.'));
        };
        video.addEventListener('seeked', handleSeeked);
        video.addEventListener('error', handleErr);
        video.currentTime = Math.max(0, Math.min(Math.max(0, durationSec - 0.1), time));
      });

    video.onloadeddata = async () => {
      try {
        const safeDur = durationSec > 0 ? durationSec : video.duration || 10;
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(video.videoWidth || 640, video.videoHeight || 360));
        canvas.width = Math.max(160, Math.round((video.videoWidth || 640) * scale));
        canvas.height = Math.max(160, Math.round((video.videoHeight || 360) * scale));

        const count = Math.max(2, Math.min(10, frameCount));
        for (let i = 0; i < count; i++) {
          const ts = count === 1 ? safeDur / 2 : (safeDur * (i + 0.35)) / count;
          await seekTo(ts);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          frames.push({
            timestampSec: Number(ts.toFixed(1)),
            dataUrl: canvas.toDataURL('image/jpeg', 0.72),
          });
          onProgress?.(Math.round(((i + 1) / count) * 100));
        }

        video.removeAttribute('src');
        video.load();
        resolve(frames);
      } catch (err) {
        video.removeAttribute('src');
        video.load();
        reject(err);
      }
    };

    video.onerror = () => {
      reject(new Error('Tidak dapat memuat video untuk ekstraksi frame analisis.'));
    };
  });
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function getYForPosition(pos: TextPositionPreset, height: number, totalTextHeight: number): number {
  switch (pos) {
    case 'top-center':
    case 'top-left':
      return Math.max(height * 0.11, 44);
    case 'center':
      return (height - totalTextHeight) / 2;
    case 'lower-third':
      return height * 0.68;
    case 'bottom-center':
      return height * 0.78;
    default:
      return height * 0.12;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return `rgba(11,12,14,${alpha})`;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function drawEditorFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  media: HTMLVideoElement | HTMLImageElement | null,
  currentTimeSec: number,
  editor: EditorState,
  textStyles: TextStylePreset[],
  brandName: string,
  segmentProgress?: number
) {
  ctx.save();
  // Obsidian base fill
  ctx.fillStyle = '#0B0C0E';
  ctx.fillRect(0, 0, width, height);

  // Subtle transition progress alpha / transform
  let alpha = 1;
  let extraScale = 1;
  let offsetX = 0;
  if (segmentProgress !== undefined && editor.transition !== 'none') {
    const tIn = Math.min(1, segmentProgress / 0.12);
    const tOut = Math.min(1, (1 - segmentProgress) / 0.12);
    const t = Math.min(tIn, tOut);
    if (editor.transition === 'fade') {
      alpha = 0.25 + 0.75 * t;
    } else if (editor.transition === 'zoom') {
      extraScale = 1 + (1 - t) * 0.06;
      alpha = 0.65 + 0.35 * t;
    } else if (editor.transition === 'slide') {
      offsetX = (1 - tIn) * width * 0.08;
      alpha = 0.55 + 0.45 * t;
    }
  }

  // Draw video or image media
  if (media) {
    const mW = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
    const mH = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
    if (mW > 0 && mH > 0) {
      const targetRatio = width / height;
      const sourceRatio = mW / mH;
      let drawW = width;
      let drawH = height;

      if (editor.fitMode === 'cover') {
        if (sourceRatio > targetRatio) {
          drawH = height;
          drawW = height * sourceRatio;
        } else {
          drawW = width;
          drawH = width / sourceRatio;
        }
      } else {
        if (sourceRatio > targetRatio) {
          drawW = width;
          drawH = width / sourceRatio;
        } else {
          drawH = height;
          drawW = height * sourceRatio;
        }
      }

      drawW *= extraScale;
      drawH *= extraScale;
      const dx = (width - drawW) / 2 + offsetX;
      const dy = (height - drawH) / 2;

      ctx.globalAlpha = alpha;
      ctx.filter = `brightness(${editor.brightness}) contrast(${editor.contrast}) saturate(${editor.saturation})`;
      ctx.drawImage(media, dx, dy, drawW, drawH);
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
    }
  }

  // Dark luxury edge scrim for legibility
  const gradTop = ctx.createLinearGradient(0, 0, 0, height * 0.32);
  gradTop.addColorStop(0, 'rgba(11,12,14,0.58)');
  gradTop.addColorStop(1, 'rgba(11,12,14,0)');
  ctx.fillStyle = gradTop;
  ctx.fillRect(0, 0, width, height * 0.32);

  const gradBottom = ctx.createLinearGradient(0, height * 0.68, 0, height);
  gradBottom.addColorStop(0, 'rgba(11,12,14,0)');
  gradBottom.addColorStop(1, 'rgba(11,12,14,0.72)');
  ctx.fillStyle = gradBottom;
  ctx.fillRect(0, height * 0.68, width, height * 0.32);

  // Subtle corner brand mark
  const scaleFactor = width / 540;
  ctx.save();
  ctx.font = `600 ${Math.round(11 * scaleFactor)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillStyle = 'rgba(244,246,248,0.68)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(brandName.toUpperCase(), Math.round(22 * scaleFactor), Math.round(20 * scaleFactor));
  ctx.restore();

  // Draw active text overlays
  for (const overlay of editor.textOverlays) {
    if (currentTimeSec < overlay.startSec || currentTimeSec > overlay.endSec) continue;
    const stylePreset = textStyles.find((s) => s.id === overlay.styleId);
    const fontSize = Math.round((overlay.fontSize / 2) * scaleFactor);
    const weight = stylePreset?.fontWeight ?? 600;
    const content = stylePreset?.uppercase ? overlay.text.toUpperCase() : overlay.text;
    const bgHex = stylePreset?.backgroundColor ?? '#0B0C0E';
    const bgAlpha = stylePreset?.backgroundOpacity ?? 0;

    ctx.save();
    // Entry animation
    const elapsed = currentTimeSec - overlay.startSec;
    const animDur = 0.4;
    let animAlpha = 1;
    let animYOffset = 0;
    if (overlay.animation === 'fade-up' && elapsed < animDur) {
      const p = elapsed / animDur;
      animAlpha = p;
      animYOffset = (1 - p) * 18 * scaleFactor;
    } else if (overlay.animation === 'scale-soft' && elapsed < animDur) {
      animAlpha = elapsed / animDur;
    }
    ctx.globalAlpha = animAlpha;
    ctx.font = `${weight} ${fontSize}px ${overlay.fontFamily}`;
    const maxTextWidth = width * 0.82;
    const lines = wrapTextLines(ctx, content, maxTextWidth);
    const lineHeight = fontSize * 1.24;
    const totalH = lines.length * lineHeight;
    const startY = getYForPosition(overlay.position, height, totalH) + animYOffset;
    const isLeft = overlay.position === 'top-left';
    const anchorX = isLeft ? width * 0.08 : width / 2;
    ctx.textAlign = isLeft ? 'left' : 'center';
    ctx.textBaseline = 'top';

    if (bgAlpha > 0) {
      const padX = Math.round(14 * scaleFactor);
      const padY = Math.round(8 * scaleFactor);
      let maxLineW = 0;
      for (const l of lines) maxLineW = Math.max(maxLineW, ctx.measureText(l).width);
      const boxX = isLeft ? anchorX - padX : anchorX - maxLineW / 2 - padX;
      ctx.fillStyle = hexToRgba(bgHex, bgAlpha);
      ctx.fillRect(boxX, startY - padY, maxLineW + padX * 2, totalH + padY * 2);
    }

    if (stylePreset?.shadow !== false) {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = Math.round(10 * scaleFactor);
      ctx.shadowOffsetY = Math.round(2 * scaleFactor);
    }

    ctx.fillStyle = overlay.color || '#FFFFFF';
    lines.forEach((line, idx) => {
      ctx.fillText(line, anchorX, startY + idx * lineHeight);
    });
    ctx.restore();
  }

  // Draw active subtitle cue
  if (editor.showSubtitles) {
    const activeCue = editor.subtitles.find(
      (s) => currentTimeSec >= s.startSec && currentTimeSec <= s.endSec
    );
    if (activeCue && activeCue.text.trim()) {
      const subStyle = textStyles.find((s) => s.id === editor.subtitleStyleId);
      const fontSize = Math.round(((subStyle?.fontSize ?? 30) / 2) * scaleFactor);
      ctx.save();
      ctx.font = `${subStyle?.fontWeight ?? 500} ${fontSize}px ${subStyle?.fontFamily ?? '"Plus Jakarta Sans", sans-serif'}`;
      const lines = wrapTextLines(ctx, activeCue.text, width * 0.8);
      const lineHeight = fontSize * 1.3;
      const totalH = lines.length * lineHeight;
      const startY = height * 0.8 - totalH / 2;
      let maxW = 0;
      for (const l of lines) maxW = Math.max(maxW, ctx.measureText(l).width);
      const padX = Math.round(12 * scaleFactor);
      const padY = Math.round(7 * scaleFactor);

      ctx.fillStyle = hexToRgba(subStyle?.backgroundColor ?? '#0B0C0E', Math.max(0.55, subStyle?.backgroundOpacity ?? 0.78));
      ctx.fillRect(width / 2 - maxW / 2 - padX, startY - padY, maxW + padX * 2, totalH + padY * 2);

      ctx.fillStyle = subStyle?.color ?? '#F8FAFC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => ctx.fillText(l, width / 2, startY + i * lineHeight));
      ctx.restore();
    }
  }

  ctx.restore();
}

export async function exportCoverPng(
  media: HTMLVideoElement | HTMLImageElement | null,
  editor: EditorState,
  textStyles: TextStylePreset[],
  brandName: string,
  headline: string,
  ratio: AspectRatioOption
): Promise<Blob> {
  const dim = EXPORT_DIMENSIONS[ratio];
  const canvas = document.createElement('canvas');
  canvas.width = dim.width;
  canvas.height = dim.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat canvas cover.');

  const tempEditor: EditorState = {
    ...editor,
    textOverlays: headline.trim()
      ? [
          {
            id: 'cover-headline',
            text: headline.trim(),
            startSec: 0,
            endSec: 999,
            styleId: 'phentime-title',
            fontFamily: '"Cormorant Garamond", Georgia, serif',
            fontSize: 64,
            color: '#F4F6F8',
            position: 'center',
            animation: 'none',
          },
        ]
      : editor.textOverlays,
  };

  drawEditorFrameToCanvas(ctx, dim.width, dim.height, media, editor.coverTimeSec || 0, tempEditor, textStyles, brandName);

  // Subtle accent bar at bottom edge
  ctx.fillStyle = '#50E8F4';
  ctx.fillRect(dim.width * 0.42, dim.height * 0.88, dim.width * 0.16, 4);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal menghasilkan file gambar cover.'));
      },
      'image/png',
      0.95
    );
  });
}

export function getSupportedRecorderMimeType(preferred: 'mp4' | 'webm'): { mimeType: string; ext: 'mp4' | 'webm' } {
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];

  const order = preferred === 'mp4' ? [...mp4Candidates, ...webmCandidates] : [...webmCandidates, ...mp4Candidates];
  for (const mime of order) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, ext: mime.includes('mp4') ? 'mp4' : 'webm' };
    }
  }
  return { mimeType: '', ext: 'webm' };
}

export async function renderAndExportVideo(params: {
  videoUrl: string;
  editor: EditorState;
  textStyles: TextStylePreset[];
  brandName: string;
  preferredFormat: 'mp4' | 'webm';
  onProgress: (pct: number, label: string) => void;
  signal?: AbortSignal;
}): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string }> {
  const { videoUrl, editor, textStyles, brandName, preferredFormat, onProgress, signal } = params;
  const dim = EXPORT_DIMENSIONS[editor.aspectRatio];
  const canvas = document.createElement('canvas');
  canvas.width = dim.width;
  canvas.height = dim.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung di browser ini.');

  const video = document.createElement('video');
  video.src = videoUrl;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.muted = false;
  video.volume = 1;
  video.playbackRate = editor.playbackRate || 1;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Gagal memuat sumber video untuk ekspor.'));
  });

  const segments =
    editor.segments.length > 0
      ? [...editor.segments].sort((a, b) => a.startSec - b.startSec)
      : [{ id: 'full', startSec: 0, endSec: video.duration || 10, label: 'Penuh' }];

  const totalEditedDuration = segments.reduce((sum, s) => sum + Math.max(0.5, s.endSec - s.startSec), 0);

  // Set up Web Audio mix so volume / mute control is baked into the exported video
  const canvasStream = canvas.captureStream(30);
  let audioCtx: AudioContext | null = null;
  let combinedStream: MediaStream = canvasStream;

  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
    const sourceNode = audioCtx.createMediaElementSource(video);
    const gainNode = audioCtx.createGain();
    gainNode.gain.value = editor.muted ? 0 : Math.max(0, Math.min(1.5, editor.volume));
    const dest = audioCtx.createMediaStreamDestination();
    sourceNode.connect(gainNode);
    gainNode.connect(dest);
    combinedStream = new MediaStream([...canvasStream.getVideoTracks(), ...dest.stream.getAudioTracks()]);
  } catch {
    combinedStream = canvasStream;
  }

  const chosen = getSupportedRecorderMimeType(preferredFormat);
  const recorderOptions: MediaRecorderOptions = chosen.mimeType
    ? { mimeType: chosen.mimeType, videoBitsPerSecond: 4_500_000 }
    : { videoBitsPerSecond: 4_500_000 };

  const recorder = new MediaRecorder(combinedStream, recorderOptions);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  let cancelled = false;
  const onAbort = () => {
    cancelled = true;
    video.pause();
    if (recorder.state !== 'inactive') recorder.stop();
  };
  signal?.addEventListener('abort', onAbort);

  const recordingFinished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      if (cancelled) {
        reject(new Error('Ekspor dibatalkan oleh pengguna.'));
        return;
      }
      const blob = new Blob(chunks, { type: chosen.mimeType || 'video/webm' });
      resolve(blob);
    };
    recorder.onerror = () => reject(new Error('Perekaman hasil ekspor gagal.'));
  });

  recorder.start(250);
  let elapsedEdited = 0;

  try {
    for (let i = 0; i < segments.length; i++) {
      if (cancelled) break;
      const seg = segments[i];
      const segDur = Math.max(0.5, seg.endSec - seg.startSec);
      onProgress(
        Math.round((elapsedEdited / Math.max(0.1, totalEditedDuration)) * 100),
        `Merender segmen ${i + 1} dari ${segments.length}...`
      );

      video.currentTime = seg.startSec;
      await new Promise<void>((res) => {
        const done = () => {
          video.removeEventListener('seeked', done);
          res();
        };
        video.addEventListener('seeked', done);
      });

      video.playbackRate = editor.playbackRate || 1;
      await video.play();

      await new Promise<void>((res) => {
        let rafId = 0;
        const renderLoop = () => {
          if (cancelled) {
            cancelAnimationFrame(rafId);
            res();
            return;
          }
          const t = video.currentTime;
          const segPos = Math.max(0, t - seg.startSec);
          const progressInSeg = Math.min(1, segPos / segDur);
          drawEditorFrameToCanvas(ctx, dim.width, dim.height, video, t, editor, textStyles, brandName, progressInSeg);

          const overallPct = Math.min(99, Math.round(((elapsedEdited + segPos) / Math.max(0.1, totalEditedDuration)) * 100));
          onProgress(overallPct, `Merender segmen ${i + 1}/${segments.length} (${overallPct}%)`);

          if (t >= seg.endSec - 0.05 || video.ended) {
            video.pause();
            cancelAnimationFrame(rafId);
            res();
            return;
          }
          rafId = requestAnimationFrame(renderLoop);
        };
        rafId = requestAnimationFrame(renderLoop);
      });

      elapsedEdited += segDur;
    }

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    const finalBlob = await recordingFinished;
    onProgress(100, 'Ekspor selesai.');
    return { blob: finalBlob, ext: chosen.ext, mimeType: chosen.mimeType || 'video/webm' };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    video.pause();
    video.removeAttribute('src');
    video.load();
    audioCtx?.close().catch(() => undefined);
  }
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
