import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { NavSection, StudioProject, TextPositionPreset, TextStylePreset } from '../types/studio';
import { FONT_OPTIONS, STUDIO_IMAGES } from '../data/studioDefaults';

interface TextStylesViewProps {
  textStyles: TextStylePreset[];
  project: StudioProject | null;
  onSaveCustomStyle: (style: TextStylePreset) => void;
  onDeleteCustomStyle: (id: string) => void;
  onApplyStyleToEditor: (style: TextStylePreset) => void;
  onNavigate: (section: NavSection) => void;
}

export const TextStylesView: React.FC<TextStylesViewProps> = ({
  textStyles,
  project,
  onSaveCustomStyle,
  onDeleteCustomStyle,
  onApplyStyleToEditor,
  onNavigate,
}) => {
  const [name, setName] = useState('');
  const [fontFamily, setFontFamily] = useState(FONT_OPTIONS[1].value);
  const [fontSize, setFontSize] = useState(44);
  const [color, setColor] = useState('#50E8F4');
  const [backgroundColor, setBackgroundColor] = useState('#0B0C0E');
  const [backgroundOpacity, setBackgroundOpacity] = useState(0.65);
  const [uppercase, setUppercase] = useState(false);
  const [position, setPosition] = useState<TextPositionPreset>('top-center');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveCustomStyle({
      id: `custom-${Date.now()}`,
      name: name.trim().toUpperCase(),
      fontFamily,
      fontSize,
      fontWeight: 600,
      color,
      backgroundColor,
      backgroundOpacity,
      letterSpacing: 1,
      uppercase,
      position,
      shadow: true,
      isCustom: true,
      description: 'Preset teks kustom tersimpan di studio PHENTIME.',
    });
    setName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Text Style Manager</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Preset tipografi siap pakai agar identitas visual video PHENTIME tetap konsisten di setiap unggahan.
          </p>
        </div>
        {project && (
          <button
            onClick={() => onNavigate('editor')}
            className="text-xs text-[#50E8F4] hover:underline cursor-pointer"
          >
            Kembali ke Editor
          </button>
        )}
      </div>

      {/* Presets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {textStyles.map((style) => (
          <div key={style.id} className="border border-white/[0.08] bg-[#121418] overflow-hidden flex flex-col justify-between">
            <div>
              <div className="relative h-32 bg-[#0B0C0E] overflow-hidden flex items-center justify-center p-4">
                <img
                  src={STUDIO_IMAGES.swWatch}
                  alt={style.name}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                  referrerPolicy="no-referrer"
                />
                <span
                  className="relative px-3 py-1.5 text-center leading-tight max-w-full truncate"
                  style={{
                    fontFamily: style.fontFamily,
                    color: style.color,
                    fontSize: Math.min(26, Math.max(15, style.fontSize * 0.52)),
                    fontWeight: style.fontWeight,
                    letterSpacing: `${style.letterSpacing}px`,
                    textTransform: style.uppercase ? 'uppercase' : 'none',
                    backgroundColor:
                      style.backgroundOpacity > 0
                        ? `rgba(${parseInt(style.backgroundColor.slice(1, 3), 16) || 11},${parseInt(style.backgroundColor.slice(3, 5), 16) || 12},${parseInt(style.backgroundColor.slice(5, 7), 16) || 14},${style.backgroundOpacity})`
                        : 'transparent',
                    textShadow: style.shadow ? '0 2px 10px rgba(0,0,0,0.85)' : 'none',
                  }}
                >
                  {style.name}
                </span>
              </div>
              <div className="p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#F4F6F8]">{style.name}</h2>
                  {style.isCustom && (
                    <button
                      onClick={() => onDeleteCustomStyle(style.id)}
                      className="text-[#667085] hover:text-red-400 cursor-pointer"
                      aria-label={`Hapus ${style.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#98A2B3]">{style.description}</p>
                <p className="font-mono-tabular text-[11px] text-[#667085] pt-1">
                  {style.fontSize}px · {style.position} · {style.color}
                </p>
              </div>
            </div>
            <div className="p-4 pt-0">
              <button
                onClick={() => onApplyStyleToEditor(style)}
                disabled={!project}
                className="w-full py-2 border border-[#50E8F4]/50 text-[#50E8F4] text-xs font-medium hover:bg-[#50E8F4] hover:text-[#0B0C0E] disabled:opacity-40 transition-colors cursor-pointer"
              >
                Terapkan ke Project Aktif
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Custom Preset */}
      <form onSubmit={handleCreate} className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#F4F6F8]">Buat Preset Teks Baru</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <label className="text-[#98A2B3]">
            Nama Preset
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: LIVE SPECIAL"
              className="mt-1.5 w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
            />
          </label>
          <label className="text-[#98A2B3]">
            Font
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-[#F4F6F8] outline-none"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value} className="bg-[#121418]">{f.label}</option>
              ))}
            </select>
          </label>
          <label className="text-[#98A2B3]">
            Posisi Default
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as TextPositionPreset)}
              className="mt-1.5 w-full px-3 py-2 bg-[#0B0C0E] border border-white/15 text-[#F4F6F8] outline-none"
            >
              <option value="top-center" className="bg-[#121418]">Atas Tengah</option>
              <option value="center" className="bg-[#121418]">Tengah</option>
              <option value="lower-third" className="bg-[#121418]">Bawah Sedang</option>
              <option value="bottom-center" className="bg-[#121418]">Bawah Tengah</option>
            </select>
          </label>
          <label className="text-[#98A2B3]">
            Ukuran ({fontSize}px)
            <input
              type="range"
              min={24}
              max={68}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="mt-3 w-full accent-[#50E8F4]"
            />
          </label>
          <label className="text-[#98A2B3]">
            Warna Teks
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="mt-1.5 w-full h-9 bg-[#0B0C0E] border border-white/15 cursor-pointer"
            />
          </label>
          <label className="text-[#98A2B3]">
            Warna Latar
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => setBackgroundColor(e.target.value)}
              className="mt-1.5 w-full h-9 bg-[#0B0C0E] border border-white/15 cursor-pointer"
            />
          </label>
          <label className="text-[#98A2B3]">
            Opasitas Latar ({Math.round(backgroundOpacity * 100)}%)
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={backgroundOpacity}
              onChange={(e) => setBackgroundOpacity(Number(e.target.value))}
              className="mt-3 w-full accent-[#50E8F4]"
            />
          </label>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 text-[#F4F6F8] cursor-pointer mb-2">
              <input
                type="checkbox"
                checked={uppercase}
                onChange={(e) => setUppercase(e.target.checked)}
                className="accent-[#50E8F4]"
              />
              Huruf Kapital Semua
            </label>
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Simpan Preset
        </button>
      </form>
    </div>
  );
};
