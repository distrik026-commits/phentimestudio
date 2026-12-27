import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Film,
  Upload,
} from 'lucide-react';
import type { NavSection, StudioProject, StudioStoreData } from '../types/studio';
import { CONTENT_CATEGORIES, STUDIO_IMAGES, WORKFLOW_STATUSES, formatDuration } from '../data/studioDefaults';

interface DashboardViewProps {
  store: StudioStoreData;
  onSelectProject: (id: string, navigateTo?: NavSection) => void;
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  store,
  onSelectProject,
  onNavigate,
}) => {
  const [calendarOffset, setCalendarOffset] = useState(0);

  const metrics = useMemo(() => {
    const projects = store.projects;
    const total = projects.length;
    const waitingEdit = projects.filter((p) =>
      p.status === 'Baru' || p.status === 'Sedang dianalisis' || p.status === 'Editing' || p.status === 'Menunggu persetujuan'
    ).length;
    const readyUpload = projects.filter((p) => p.status === 'Siap upload').length;
    const published = projects.filter((p) => p.status === 'Sudah dipublikasikan').length;
    return { total, waitingEdit, readyUpload, published };
  }, [store.projects]);

  const calendarData = useMemo(() => {
    const base = new Date();
    const viewDate = new Date(base.getFullYear(), base.getMonth() + calendarOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthLabel = viewDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const todayIso = new Date().toISOString().slice(0, 10);

    const byDate = new Map<string, StudioProject[]>();
    for (const p of store.projects) {
      if (!p.scheduledDate) continue;
      const list = byDate.get(p.scheduledDate) || [];
      list.push(p);
      byDate.set(p.scheduledDate, list);
    }

    const cells: Array<{ day: number | null; iso: string; items: StudioProject[]; isToday: boolean }> = [];
    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({ day: null, iso: `pad-${i}`, items: [], isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso, items: byDate.get(iso) || [], isToday: iso === todayIso });
    }
    return { monthLabel, cells };
  }, [calendarOffset, store.projects]);

  const recentProjects = useMemo(
    () => [...store.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    [store.projects]
  );

  const getStatusColorClass = (status: StudioProject['status']) => {
    switch (status) {
      case 'Siap upload':
        return 'text-[#50E8F4]';
      case 'Sudah dipublikasikan':
        return 'text-emerald-400';
      case 'Menunggu persetujuan':
        return 'text-amber-300';
      default:
        return 'text-[#98A2B3]';
    }
  };

  return (
    <div className="space-y-8">
      {/* Editorial Studio Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border border-white/[0.08] bg-[#121418] overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs tracking-[0.14em] uppercase text-[#50E8F4]">
              Studio Produksi Internal · Version 1.0
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#F4F6F8] leading-[1.08] text-balance">
              Create. Edit. Publish.
            </h1>
            <p className="text-sm sm:text-base text-[#98A2B3] max-w-xl leading-relaxed">
              Unggah rekaman TikTok LIVE atau video produk PHENTIME. Analisis momen penting, terapkan template dark luxury, sunting langsung di browser, dan siapkan ekspor dengan persetujuan admin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('upload')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#50E8F4] text-[#0B0C0E] text-sm font-semibold hover:bg-[#7af0f9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Video Baru
            </button>
            <button
              onClick={() => onNavigate('editor')}
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-white/15 text-[#F4F6F8] text-sm font-medium hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Buka Video Editor
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-0 bg-[#0B0C0E]">
          <img
            src={STUDIO_IMAGES.hero}
            alt="Studio produksi jam tangan PHENTIME"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#121418] via-[#121418]/25 to-transparent" />
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-white/[0.08] bg-[#121418] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        {[
          { label: 'Total Video Diproduksi', value: metrics.total, note: 'Seluruh project tersimpan' },
          { label: 'Menunggu Editing', value: metrics.waitingEdit, note: 'Baru, analisis, & review' },
          { label: 'Siap Upload', value: metrics.readyUpload, note: 'Telah disetujui admin' },
          { label: 'Sudah Dipublikasikan', value: metrics.published, note: 'Selesai diunggah manual' },
        ].map((kpi) => (
          <div key={kpi.label} className="p-5 sm:p-6">
            <p className="text-xs text-[#98A2B3] mb-2">{kpi.label}</p>
            <p className="font-mono-tabular text-3xl sm:text-4xl font-semibold text-[#F4F6F8] leading-none mb-2">
              {kpi.value}
            </p>
            <p className="text-xs text-[#667085]">{kpi.note}</p>
          </div>
        ))}
      </section>

      {/* Workflow Status Strip */}
      <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[#F4F6F8]">Ringkasan Status Konten</h2>
            <p className="text-xs text-[#98A2B3] mt-0.5">Alur produksi dari unggahan mentah hingga publikasi manual.</p>
          </div>
          <button
            onClick={() => onNavigate('workflow')}
            className="text-xs text-[#50E8F4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Alur Kerja Lengkap
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {WORKFLOW_STATUSES.map((status) => {
            const count = store.projects.filter((p) => p.status === status).length;
            return (
              <div key={status} className="border-t border-white/10 pt-3">
                <p className="font-mono-tabular text-xl font-semibold text-[#F4F6F8]">{count}</p>
                <p className="text-xs text-[#98A2B3] mt-1 leading-snug">{status}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Calendar + Recent Activity Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Content Calendar */}
        <div className="xl:col-span-7 border border-white/[0.08] bg-[#121418] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <CalendarIcon className="w-4 h-4 text-[#50E8F4]" />
              <h2 className="text-base font-semibold text-[#F4F6F8]">Kalender Konten</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCalendarOffset((c) => c - 1)}
                className="p-1.5 border border-white/10 hover:bg-white/[0.06] text-[#F4F6F8] cursor-pointer"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium text-[#F4F6F8] min-w-[120px] text-center capitalize">
                {calendarData.monthLabel}
              </span>
              <button
                onClick={() => setCalendarOffset((c) => c + 1)}
                className="p-1.5 border border-white/10 hover:bg-white/[0.06] text-[#F4F6F8] cursor-pointer"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[#667085] mb-2">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d} className="py-1 font-medium">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarData.cells.map((cell) => {
              if (cell.day === null) {
                return <div key={cell.iso} className="min-h-[68px] bg-[#0B0C0E]/30" />;
              }
              return (
                <div
                  key={cell.iso}
                  className={`min-h-[68px] p-1.5 border transition-colors ${
                    cell.isToday
                      ? 'border-[#50E8F4]/70 bg-[#50E8F4]/[0.06]'
                      : 'border-white/[0.05] bg-[#0B0C0E]/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        cell.isToday ? 'text-[#50E8F4] font-semibold' : 'text-[#98A2B3]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {cell.items.length > 0 && (
                      <span className="font-mono-tabular text-[10px] text-[#50E8F4]">
                        {cell.items.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {cell.items.slice(0, 2).map((item) => (
                      <button
                        key={item.id}
                        onClick={() => onSelectProject(item.id, 'editor')}
                        className="w-full text-left text-[10px] leading-tight text-[#F4F6F8] bg-white/[0.06] hover:bg-[#50E8F4]/20 px-1 py-0.5 truncate transition-colors cursor-pointer"
                        title={`${item.productName} · ${item.status}`}
                      >
                        {item.productName}
                      </button>
                    ))}
                    {cell.items.length > 2 && (
                      <p className="text-[9px] text-[#667085] px-0.5">+{cell.items.length - 2} lagi</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Aktivitas Terakhir */}
        <div className="xl:col-span-5 border border-white/[0.08] bg-[#121418] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h2 className="text-base font-semibold text-[#F4F6F8]">Aktivitas Terakhir</h2>
            <span className="font-mono-tabular text-xs text-[#667085]">
              {store.activityLog.length} catatan
            </span>
          </div>
          {store.activityLog.length === 0 ? (
            <p className="text-sm text-[#98A2B3] py-6">
              Belum ada aktivitas terbaru. Mulai dengan mengunggah video pertama Anda.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {store.activityLog.slice(0, 7).map((entry) => (
                <div key={entry.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-[#F4F6F8] truncate">{entry.action}</p>
                    <span className="font-mono-tabular text-[11px] text-[#667085] shrink-0">
                      {new Date(entry.timestamp).toLocaleDateString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                  </div>
                  {entry.projectName && (
                    <p className="text-xs text-[#50E8F4] mt-0.5 truncate">{entry.projectName}</p>
                  )}
                  <p className="text-xs text-[#98A2B3] mt-1 leading-relaxed">{entry.detail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Project Terbaru Table */}
      <section className="border border-white/[0.08] bg-[#121418] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <h2 className="text-base font-semibold text-[#F4F6F8]">Project Terbaru</h2>
          <button
            onClick={() => onNavigate('storage')}
            className="text-xs text-[#50E8F4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kelola Semua Project
          </button>
        </div>
        {recentProjects.length === 0 ? (
          <div className="p-8 text-center">
            <Film className="w-8 h-8 text-[#667085] mx-auto mb-2" />
            <p className="text-sm text-[#98A2B3]">Belum ada project video tersimpan.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] text-[#667085]">
                  <th className="py-3 px-5 font-medium">Produk</th>
                  <th className="py-3 px-4 font-medium">Kategori</th>
                  <th className="py-3 px-4 font-medium">Sumber</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Durasi</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {recentProjects.map((project) => {
                  const cat = CONTENT_CATEGORIES.find((c) => c.id === project.categoryId);
                  return (
                    <tr key={project.id} className="hover:bg-white/[0.025] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-medium text-[#F4F6F8] truncate max-w-[240px]">
                          {project.productName}
                        </div>
                        <div className="text-xs text-[#667085] mt-0.5">
                          {project.qualityTier} · {project.scheduledDate}
                          {project.videoMeta.isSample ? ' · Contoh' : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#98A2B3] whitespace-nowrap">
                        {cat?.name || project.categoryId}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#98A2B3] whitespace-nowrap">
                        {project.videoSource}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${getStatusColorClass(project.status)}`}>
                        {project.status}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-[#98A2B3] whitespace-nowrap">
                        {formatDuration(project.videoMeta.durationSec)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          onClick={() => onSelectProject(project.id, 'editor')}
                          className="text-xs font-medium text-[#50E8F4] hover:underline cursor-pointer"
                        >
                          Buka Editor
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
