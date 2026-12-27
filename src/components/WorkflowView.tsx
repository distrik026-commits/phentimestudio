import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { NavSection, StudioProject, WorkflowStatus } from '../types/studio';
import { WORKFLOW_STATUSES } from '../data/studioDefaults';

interface WorkflowViewProps {
  project: StudioProject | null;
  projects: StudioProject[];
  onSelectProject: (id: string) => void;
  onChangeStatus: (projectId: string, status: WorkflowStatus) => void;
  onNavigate: (section: NavSection) => void;
}

const PIPELINE_STEPS: Array<{ step: string; title: string; target: NavSection; doneWhen: (p: StudioProject) => boolean }> = [
  { step: '01', title: 'Upload Video', target: 'upload', doneWhen: (p) => p.videoMeta.hasLocalVideo || Boolean(p.videoMeta.isSample) },
  { step: '02', title: 'AI Analyze', target: 'analyzer', doneWhen: (p) => Boolean(p.analysis) },
  { step: '03', title: 'Select Best Moment', target: 'analyzer', doneWhen: (p) => p.editor.segments.length > 0 },
  { step: '04', title: 'Select Category', target: 'categories', doneWhen: (p) => Boolean(p.categoryId) },
  { step: '05', title: 'Apply Template', target: 'templates', doneWhen: (p) => Boolean(p.editor.activeTemplateId) },
  { step: '06', title: 'Generate Hook & Text', target: 'auto-content', doneWhen: (p) => Boolean(p.content) },
  { step: '07', title: 'Edit Video', target: 'editor', doneWhen: (p) => p.status !== 'Baru' },
  { step: '08', title: 'Preview Final', target: 'export', doneWhen: (p) => p.status === 'Menunggu persetujuan' || p.status === 'Siap upload' || p.status === 'Sudah dipublikasikan' },
  { step: '09', title: 'Approval Admin', target: 'workflow', doneWhen: (p) => p.status === 'Siap upload' || p.status === 'Sudah dipublikasikan' },
  { step: '10', title: 'Export / Upload Manual', target: 'export', doneWhen: (p) => p.status === 'Sudah dipublikasikan' },
];

export const WorkflowView: React.FC<WorkflowViewProps> = ({
  project,
  projects,
  onSelectProject,
  onChangeStatus,
  onNavigate,
}) => {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="font-display text-3xl font-semibold text-[#F4F6F8]">Content Workflow & Approval</h1>
        <p className="text-sm text-[#98A2B3] mt-1">
          Pastikan setiap video melalui pemeriksaan dan persetujuan admin sebelum diekspor atau diunggah ke publik.
        </p>
      </div>

      {/* 10-step Visual Pipeline */}
      {project && (
        <section className="border border-white/[0.08] bg-[#121418] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F4F6F8]">Alur Produksi: {project.productName}</h2>
              <p className="text-xs text-[#98A2B3] mt-0.5">Status saat ini: <span className="text-[#50E8F4] font-medium">{project.status}</span></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {project.status !== 'Siap upload' && project.status !== 'Sudah dipublikasikan' && (
                <button
                  onClick={() => onChangeStatus(project.id, 'Siap upload')}
                  className="px-4 py-2 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold hover:bg-[#7af0f9] cursor-pointer"
                >
                  Setujui & Tandai Siap Upload
                </button>
              )}
              {project.status === 'Siap upload' && (
                <button
                  onClick={() => onNavigate('export')}
                  className="px-4 py-2 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold hover:bg-[#7af0f9] cursor-pointer"
                >
                  Lanjut Export
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {PIPELINE_STEPS.map((item) => {
              const done = item.doneWhen(project);
              return (
                <button
                  key={item.step}
                  onClick={() => onNavigate(item.target)}
                  className={`text-left p-3.5 border transition-colors cursor-pointer ${
                    done
                      ? 'border-[#50E8F4]/50 bg-[#50E8F4]/[0.06]'
                      : 'border-white/[0.08] bg-[#0B0C0E] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tabular text-[11px] text-[#667085]">{item.step}</span>
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#50E8F4]" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5 text-[#667085]" />
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#F4F6F8] leading-snug">{item.title}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Kanban / Status Board */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {WORKFLOW_STATUSES.map((status) => {
          const list = projects.filter((p) => p.status === status);
          return (
            <div key={status} className="border border-white/[0.08] bg-[#121418] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                <h3 className="text-xs font-semibold text-[#F4F6F8]">{status}</h3>
                <span className="font-mono-tabular text-xs text-[#667085]">{list.length}</span>
              </div>
              {list.length === 0 ? (
                <p className="text-xs text-[#667085] py-3">Tidak ada project.</p>
              ) : (
                <div className="space-y-2.5">
                  {list.map((p) => (
                    <div
                      key={p.id}
                      className={`p-3 bg-[#0B0C0E] border space-y-2 ${
                        project?.id === p.id ? 'border-[#50E8F4]/70' : 'border-white/[0.06]'
                      }`}
                    >
                      <button
                        onClick={() => onSelectProject(p.id)}
                        className="text-left w-full text-xs font-medium text-[#F4F6F8] hover:text-[#50E8F4] cursor-pointer"
                      >
                        {p.productName}
                      </button>
                      <p className="text-[11px] text-[#667085]">
                        {p.qualityTier} · {p.videoSource} · {p.scheduledDate}
                      </p>
                      <select
                        value={p.status}
                        onChange={(e) => onChangeStatus(p.id, e.target.value as WorkflowStatus)}
                        className="w-full px-2 py-1.5 bg-[#121418] border border-white/10 text-[11px] text-[#F4F6F8] outline-none"
                      >
                        {WORKFLOW_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-[#121418]">{s}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
};
