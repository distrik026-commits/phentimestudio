import React from 'react';
import { Check, Layers } from 'lucide-react';
import type { EditingTemplate, NavSection, StudioProject } from '../types/studio';
import { EDITING_TEMPLATES, STUDIO_IMAGES } from '../data/studioDefaults';

interface TemplatesViewProps {
  project: StudioProject | null;
  onApplyTemplate: (template: EditingTemplate) => void;
  onNavigate: (section: NavSection) => void;
}

const PREVIEW_BACKDROPS = [
  STUDIO_IMAGES.hero,
  STUDIO_IMAGES.jpWatch,
  STUDIO_IMAGES.liveStudio,
  STUDIO_IMAGES.swWatch,
  STUDIO_IMAGES.swWatch,
  STUDIO_IMAGES.hero,
  STUDIO_IMAGES.jpWatch,
  STUDIO_IMAGES.liveStudio,
];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  project,
  onApplyTemplate,
  onNavigate,
}) => {
  const activeId = project?.editor.activeTemplateId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Template Editing Otomatis</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Delapan template terkurasi khusus konten jam tangan PHENTIME. Pilih template untuk langsung mengatur font, warna, animasi, transisi, dan subtitle pada Video Editor.
          </p>
        </div>
        {project && (
          <button
            onClick={() => onNavigate('editor')}
            className="text-xs text-[#50E8F4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kembali ke Editor ({project.productName})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {EDITING_TEMPLATES.map((tpl, idx) => {
          const isActive = activeId === tpl.id;
          return (
            <article
              key={tpl.id}
              className={`border flex flex-col justify-between bg-[#121418] overflow-hidden transition-colors ${
                isActive ? 'border-[#50E8F4]' : 'border-white/[0.08] hover:border-white/20'
              }`}
            >
              <div>
                {/* Visual Template Preview */}
                <div className="relative aspect-[4/3] overflow-hidden bg-[#0B0C0E]">
                  <img
                    src={PREVIEW_BACKDROPS[idx % PREVIEW_BACKDROPS.length]}
                    alt={`Preview template ${tpl.name}`}
                    className="w-full h-full object-cover"
                    style={{
                      filter: `brightness(${tpl.brightness}) contrast(${tpl.contrast}) saturate(${tpl.saturation})`,
                    }}
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25 flex flex-col items-center justify-center p-4 text-center">
                    <span
                      className="leading-tight"
                      style={{
                        fontFamily: tpl.fontFamily,
                        color: tpl.textColor,
                        fontSize: Math.min(20, Math.max(14, tpl.fontSize * 0.42)),
                        fontWeight: 600,
                      }}
                    >
                      PHENTIME
                    </span>
                    <span className="mt-1.5 text-[10px] tracking-[0.14em] uppercase" style={{ color: tpl.accentColor }}>
                      {tpl.code}. {tpl.name}
                    </span>
                  </div>
                </div>

                {/* Specs */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-semibold text-[#F4F6F8]">
                      {tpl.code}. {tpl.name}
                    </h2>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#50E8F4] shrink-0">
                        <Check className="w-3.5 h-3.5" /> Aktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#98A2B3] leading-relaxed">{tpl.subtitle}</p>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 border-t border-white/[0.06] text-[11px]">
                    <div>
                      <dt className="text-[#667085]">Rasio / Durasi</dt>
                      <dd className="font-mono-tabular text-[#F4F6F8]">
                        {tpl.recommendedRatio} · {tpl.recommendedDurationSec}d
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#667085]">Transisi</dt>
                      <dd className="text-[#F4F6F8] capitalize">{tpl.transition}</dd>
                    </div>
                    <div>
                      <dt className="text-[#667085]">Animasi</dt>
                      <dd className="text-[#F4F6F8]">{tpl.animationIn}</dd>
                    </div>
                    <div>
                      <dt className="text-[#667085]">Musik Opsional</dt>
                      <dd className="text-[#F4F6F8] truncate" title={tpl.musicMood}>{tpl.musicMood}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="p-4 pt-0">
                <button
                  onClick={() => onApplyTemplate(tpl)}
                  disabled={!project}
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
                    isActive
                      ? 'bg-[#50E8F4]/15 text-[#50E8F4] border border-[#50E8F4]/50'
                      : 'bg-[#50E8F4] text-[#0B0C0E] hover:bg-[#7af0f9]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {isActive ? 'APPLY ULANG TEMPLATE' : 'APPLY TEMPLATE'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
