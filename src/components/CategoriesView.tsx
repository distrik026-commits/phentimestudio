import React from 'react';
import { ArrowRight, Info } from 'lucide-react';
import type { ContentCategoryId, NavSection, StudioProject } from '../types/studio';
import { CONTENT_CATEGORIES, EDITING_TEMPLATES } from '../data/studioDefaults';

interface CategoriesViewProps {
  project: StudioProject | null;
  onAssignCategory: (categoryId: ContentCategoryId) => void;
  onNavigate: (section: NavSection) => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  project,
  onAssignCategory,
  onNavigate,
}) => {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Kategori Konten</h1>
        <p className="text-sm text-[#98A2B3] mt-1">
          Setiap kategori memiliki template bawaan, contoh hook, struktur caption, dan CTA khusus sesuai standar komunikasi PHENTIME.
        </p>
      </div>

      {/* Mandatory JP/SW Disclaimer */}
      <div className="flex items-start gap-3 p-4 border border-[#50E8F4]/35 bg-[#50E8F4]/[0.05] text-sm text-[#D0D5DD]">
        <Info className="w-4 h-4 text-[#50E8F4] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#F4F6F8]">Catatan Internal:</strong> JP dan SW merupakan kategori internal kualitas produk PHENTIME, bukan bukti negara asal atau sertifikasi produk. Hindari klaim teknis yang tidak mempunyai bukti pendukung.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {CONTENT_CATEGORIES.map((cat) => {
          const tpl = EDITING_TEMPLATES.find((t) => t.id === cat.defaultTemplateId);
          const isCurrent = project?.categoryId === cat.id;
          return (
            <article
              key={cat.id}
              className={`border bg-[#121418] p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                isCurrent ? 'border-[#50E8F4]' : 'border-white/[0.08]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-base font-semibold text-[#F4F6F8]">{cat.name}</h2>
                  <span className="font-mono-tabular text-xs text-[#667085]">
                    {cat.recommendedRatio} {isCurrent ? '· Aktif' : ''}
                  </span>
                </div>
                <p className="text-xs text-[#98A2B3] leading-relaxed">{cat.description}</p>
                {cat.disclaimer && (
                  <p className="text-[11px] text-amber-200/90 leading-snug border-t border-white/[0.06] pt-2">
                    {cat.disclaimer}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-white/[0.06] text-xs">
                  <div>
                    <span className="text-[#667085] block">Template Default</span>
                    <span className="text-[#50E8F4] font-medium">{tpl?.name || '-'}</span>
                  </div>
                  <div>
                    <span className="text-[#667085] block mb-1">Contoh Hook</span>
                    <ul className="space-y-1 text-[#D0D5DD] list-disc pl-4">
                      {cat.hookExamples.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="text-[#667085] block">Arah Caption</span>
                    <span className="text-[#98A2B3]">{cat.captionBlueprint}</span>
                  </div>
                  <div>
                    <span className="text-[#667085] block">Contoh CTA</span>
                    <span className="text-[#D0D5DD]">{cat.ctaSuggestions[0]}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                <button
                  onClick={() => onAssignCategory(cat.id)}
                  disabled={!project}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#50E8F4] hover:underline disabled:opacity-40 cursor-pointer"
                >
                  {isCurrent ? 'Terapkan Ulang Template Kategori' : 'Pilih untuk Project Aktif'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onNavigate('auto-content')}
                  className="text-xs text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
                >
                  Buat Konten
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
