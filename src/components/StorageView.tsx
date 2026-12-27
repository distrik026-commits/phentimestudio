import React, { useEffect, useState } from 'react';
import { Copy, Download, FolderOpen, HardDrive, Search, Trash2 } from 'lucide-react';
import type { NavSection, StudioProject, StudioStoreData } from '../types/studio';
import { CONTENT_CATEGORIES, formatBytes, formatDuration } from '../data/studioDefaults';
import { getVideoStorageStats } from '../lib/videoStorage';
import { triggerBlobDownload } from '../lib/videoEngine';

interface StorageViewProps {
  store: StudioStoreData;
  activeProjectId: string | null;
  onSelectProject: (id: string, navigateTo?: NavSection) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string, alsoDeleteVideo: boolean) => void;
}

export const StorageView: React.FC<StorageViewProps> = ({
  store,
  activeProjectId,
  onSelectProject,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [search, setSearch] = useState('');
  const [videoStats, setVideoStats] = useState<{ count: number; totalBytes: number }>({ count: 0, totalBytes: 0 });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    void getVideoStorageStats().then((s) => setVideoStats({ count: s.count, totalBytes: s.totalBytes }));
  }, [store.projects.length]);

  const filtered = store.projects.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.productName.toLowerCase().includes(q) ||
      p.videoSource.toLowerCase().includes(q) ||
      p.status.toLowerCase().includes(q) ||
      p.qualityTier.toLowerCase().includes(q)
    );
  });

  const activeProject = store.projects.find((p) => p.id === activeProjectId) || null;

  const handleBackupJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, `phentime_studio_backup_${new Date().toISOString().slice(0, 10)}.json`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Sistem Penyimpanan & Riwayat</h1>
          <p className="text-sm text-[#98A2B3] mt-1">
            Kelola project tersimpan, buka kembali sesi editing, dan pantau penggunaan penyimpanan video lokal. File asli tidak pernah dihapus otomatis.
          </p>
        </div>
        <button
          onClick={handleBackupJson}
          className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 text-xs font-medium text-[#F4F6F8] hover:bg-white/[0.05] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Backup Data Project (JSON)
        </button>
      </div>

      {/* Storage Usage Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-white/[0.08] bg-[#121418] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
        <div className="p-5">
          <div className="flex items-center gap-2 text-xs text-[#98A2B3] mb-1.5">
            <FolderOpen className="w-4 h-4 text-[#50E8F4]" /> Total Project
          </div>
          <p className="font-mono-tabular text-2xl font-semibold text-[#F4F6F8]">{store.projects.length}</p>
        </div>
        <div className="p-5">
          <div className="flex items-center gap-2 text-xs text-[#98A2B3] mb-1.5">
            <HardDrive className="w-4 h-4 text-[#50E8F4]" /> Video Asli di Perangkat
          </div>
          <p className="font-mono-tabular text-2xl font-semibold text-[#F4F6F8]">
            {videoStats.count} file <span className="text-xs text-[#667085] font-normal">({formatBytes(videoStats.totalBytes)})</span>
          </p>
        </div>
        <div className="p-5">
          <div className="text-xs text-[#98A2B3] mb-1.5">Perlindungan File Asli</div>
          <p className="text-sm font-medium text-emerald-300">
            {store.settings.preserveOriginalFiles ? 'Aktif — File Asli Dipertahankan' : 'Manual'}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama produk, status, sumber video, atau kategori JP/SW..."
          className="w-full pl-10 pr-4 py-2.5 bg-[#121418] border border-white/12 text-sm text-[#F4F6F8] placeholder-[#667085] outline-none focus:border-[#50E8F4]"
        />
      </div>

      {/* Project List */}
      <div className="border border-white/[0.08] bg-[#121418] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/[0.06] text-[11px] text-[#667085]">
              <th className="py-3 px-5 font-medium">Project</th>
              <th className="py-3 px-4 font-medium">File Video</th>
              <th className="py-3 px-4 font-medium">Kategori</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Diperbarui</th>
              <th className="py-3 px-5 font-medium text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05] text-sm">
            {filtered.map((p: StudioProject) => {
              const cat = CONTENT_CATEGORIES.find((c) => c.id === p.categoryId);
              return (
                <tr key={p.id} className={activeProjectId === p.id ? 'bg-[#50E8F4]/[0.04]' : 'hover:bg-white/[0.02]'}>
                  <td className="py-3.5 px-5">
                    <div className="font-medium text-[#F4F6F8]">{p.productName}</div>
                    <div className="text-xs text-[#667085]">
                      {p.qualityTier} · {p.videoSource} {p.videoMeta.isSample ? '· Contoh' : ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#98A2B3] font-mono-tabular whitespace-nowrap">
                    {formatDuration(p.videoMeta.durationSec)}
                    {p.videoMeta.fileSizeBytes > 0 ? ` · ${formatBytes(p.videoMeta.fileSizeBytes)}` : ''}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#98A2B3] whitespace-nowrap">{cat?.name || p.categoryId}</td>
                  <td className="py-3.5 px-4 text-xs text-[#50E8F4] whitespace-nowrap">{p.status}</td>
                  <td className="py-3.5 px-4 text-right text-xs text-[#667085] font-mono-tabular whitespace-nowrap">
                    {new Date(p.updatedAt).toLocaleDateString('id-ID')}
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3 text-xs">
                      <button
                        onClick={() => onSelectProject(p.id, 'editor')}
                        className="text-[#50E8F4] hover:underline cursor-pointer"
                      >
                        Buka
                      </button>
                      <button
                        onClick={() => onDuplicateProject(p.id)}
                        className="text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
                        title="Duplikat project"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === p.id ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => {
                              onDeleteProject(p.id, false);
                              setConfirmDeleteId(null);
                            }}
                            className="text-red-300 hover:underline cursor-pointer"
                          >
                            Hapus Meta
                          </button>
                          <button
                            onClick={() => {
                              onDeleteProject(p.id, true);
                              setConfirmDeleteId(null);
                            }}
                            className="text-red-400 font-semibold hover:underline cursor-pointer"
                          >
                            + File
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-[#667085] hover:text-[#F4F6F8] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="text-[#667085] hover:text-red-400 cursor-pointer"
                          title="Hapus project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit History for Active Project */}
      {activeProject && (
        <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#F4F6F8]">
            Riwayat Editing: {activeProject.productName}
          </h2>
          {activeProject.history.length === 0 ? (
            <p className="text-xs text-[#667085]">Belum ada riwayat perubahan pada project ini.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {[...activeProject.history].reverse().map((h) => (
                <div key={h.id} className="py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <div>
                    <span className="font-medium text-[#F4F6F8]">{h.action}</span>
                    <span className="text-[#667085] mx-2">·</span>
                    <span className="text-[#98A2B3]">{h.detail}</span>
                  </div>
                  <span className="font-mono-tabular text-[#667085]">
                    {new Date(h.timestamp).toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
