import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckSquare,
  Download,
  Film,
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  Layers,
  Lightbulb,
  Menu,
  MessageSquare,
  Settings,
  Sparkles,
  Tag,
  Type,
  Upload,
  X,
} from 'lucide-react';
import type {
  ContentCategoryId,
  EditingTemplate,
  NavSection,
  StudioProject,
  StudioSettings,
  StudioStoreData,
  TextStylePreset,
  WorkflowStatus,
} from './types/studio';
import {
  CONTENT_CATEGORIES,
  DEFAULT_TEXT_STYLES,
  EDITING_TEMPLATES,
  createInitialStoreData,
} from './data/studioDefaults';
import { deleteOriginalVideo, loadOriginalVideo } from './lib/videoStorage';
import { BrandMark } from './components/BrandMark';
import { DashboardView } from './components/DashboardView';
import { UploadView } from './components/UploadView';
import { AnalyzerView } from './components/AnalyzerView';
import { TemplatesView } from './components/TemplatesView';
import { HookStrategyView } from './components/HookStrategyView';
import { VideoEditorView } from './components/VideoEditorView';
import { TextStylesView } from './components/TextStylesView';
import { CategoriesView } from './components/CategoriesView';
import { AutoContentView } from './components/AutoContentView';
import { ExportCenterView } from './components/ExportCenterView';
import { WorkflowView } from './components/WorkflowView';
import { StorageView } from './components/StorageView';
import { SettingsView } from './components/SettingsView';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';

const LOCAL_CACHE_KEY = 'phentime_studio_store_cache_v1';

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    title: 'Utama',
    items: [
      { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
      { id: 'upload', label: 'Upload Video', icon: Upload },
      { id: 'analyzer', label: 'AI Video Analyzer', icon: Sparkles },
    ],
  },
  {
    title: 'Produksi',
    items: [
      { id: 'templates', label: 'Template Otomatis', icon: Layers },
      { id: 'hook-strategy', label: 'Hook & Strategi', icon: Lightbulb },
      { id: 'editor', label: 'Video Editor', icon: Film },
      { id: 'text-styles', label: 'Text Style Manager', icon: Type },
      { id: 'categories', label: 'Kategori Konten', icon: Tag },
      { id: 'auto-content', label: 'Auto Content', icon: FolderKanban },
    ],
  },
  {
    title: 'Finalisasi',
    items: [
      { id: 'workflow', label: 'Alur Kerja & Approval', icon: CheckSquare },
      { id: 'export', label: 'Export & Upload', icon: Download },
      { id: 'storage', label: 'Penyimpanan', icon: HardDrive },
      { id: 'settings', label: 'Pengaturan', icon: Settings },
    ],
  },
];

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Beranda',
  upload: 'Upload Video',
  analyzer: 'AI Video Analyzer',
  templates: 'Template Otomatis',
  'hook-strategy': 'Hook & Strategi',
  editor: 'Video Editor',
  'text-styles': 'Text Style Manager',
  categories: 'Kategori Konten',
  'auto-content': 'Auto Content Generator',
  export: 'Export & Upload Center',
  workflow: 'Alur Kerja & Approval',
  storage: 'Penyimpanan & Riwayat',
  settings: 'Pengaturan',
};

export default function App() {
  const [store, setStore] = useState<StudioStoreData>(() => createInitialStoreData());
  const [loaded, setLoaded] = useState(false);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const activeVideoUrlRef = useRef<string | null>(null);

  // Load persisted store from server on mount
  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      try {
        const res = await fetch('/api/store');
        if (res.ok) {
          const json = await res.json();
          if (mounted && json?.data && Array.isArray(json.data.projects) && json.data.projects.length > 0) {
            setStore(json.data as StudioStoreData);
            setActiveProjectId((json.data.projects[0] as StudioProject)?.id || null);
            setLoaded(true);
            return;
          }
        }
      } catch {
        // fallback to local cache if server store unavailable
      }

      try {
        const cached = localStorage.getItem(LOCAL_CACHE_KEY);
        if (cached && mounted) {
          const parsed = JSON.parse(cached) as StudioStoreData;
          if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
            setStore(parsed);
            setActiveProjectId(parsed.projects[0].id);
            setLoaded(true);
            return;
          }
        }
      } catch {
        // ignore invalid cache
      }

      if (mounted) {
        const initial = createInitialStoreData();
        setStore(initial);
        setActiveProjectId(initial.projects[0]?.id || null);
        setLoaded(true);
      }
    };
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  const persistStoreNow = useCallback(async (data: StudioStoreData) => {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota
    }
    try {
      await fetch('/api/store', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch {
      // offline cache remains available
    }
  }, []);

  // Debounced auto-save when store mutates
  useEffect(() => {
    if (!loaded) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void persistStoreNow(store);
    }, 600);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [store, loaded, persistStoreNow]);

  const activeProject = useMemo(
    () => store.projects.find((p) => p.id === activeProjectId) || store.projects[0] || null,
    [store.projects, activeProjectId]
  );

  // Load original video blob URL from IndexedDB for active project
  useEffect(() => {
    let cancelled = false;
    const loadBlob = async () => {
      if (activeVideoUrlRef.current) {
        URL.revokeObjectURL(activeVideoUrlRef.current);
        activeVideoUrlRef.current = null;
      }
      if (!activeProject || !activeProject.videoMeta.hasLocalVideo) {
        if (!cancelled) setActiveVideoUrl(null);
        return;
      }
      try {
        const rec = await loadOriginalVideo(activeProject.id);
        if (!cancelled && rec?.blob) {
          const url = URL.createObjectURL(rec.blob);
          activeVideoUrlRef.current = url;
          setActiveVideoUrl(url);
        } else if (!cancelled) {
          setActiveVideoUrl(null);
        }
      } catch {
        if (!cancelled) setActiveVideoUrl(null);
      }
    };
    void loadBlob();
    return () => {
      cancelled = true;
    };
  }, [activeProject?.id, activeProject?.videoMeta.hasLocalVideo]);

  useEffect(() => {
    return () => {
      if (activeVideoUrlRef.current) URL.revokeObjectURL(activeVideoUrlRef.current);
    };
  }, []);

  const allTextStyles = useMemo(
    () => [...DEFAULT_TEXT_STYLES, ...store.customTextStyles],
    [store.customTextStyles]
  );

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 2600);
  };

  const navigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleSelectProject = (id: string, navigateTo?: NavSection) => {
    setActiveProjectId(id);
    if (navigateTo) navigate(navigateTo);
  };

  const handleCreateProject = (project: StudioProject, navigateTo?: NavSection) => {
    setStore((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      activityLog: [
        {
          id: `act-${Date.now()}`,
          timestamp: new Date().toISOString(),
          projectId: project.id,
          projectName: project.productName,
          action: 'Video Diunggah',
          detail: `Project baru (${project.qualityTier} · ${project.videoSource}) siap diproses.`,
        },
        ...prev.activityLog,
      ].slice(0, 40),
    }));
    setActiveProjectId(project.id);
    showToast('Project baru disimpan.');
    if (navigateTo) navigate(navigateTo);
  };

  const handleUpdateProject = (updated: StudioProject, logAction?: string, logDetail?: string) => {
    const now = new Date().toISOString();
    const nextProject: StudioProject = logAction
      ? {
          ...updated,
          history: [
            ...updated.history.slice(-29),
            { id: `h-${Date.now()}`, timestamp: now, action: logAction, detail: logDetail || '' },
          ],
        }
      : updated;

    setStore((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === nextProject.id ? nextProject : p)),
      activityLog: logAction
        ? [
            {
              id: `act-${Date.now()}`,
              timestamp: now,
              projectId: nextProject.id,
              projectName: nextProject.productName,
              action: logAction,
              detail: logDetail || '',
            },
            ...prev.activityLog,
          ].slice(0, 40)
        : prev.activityLog,
    }));
  };

  const handleApplyTemplate = (tpl: EditingTemplate) => {
    if (!activeProject) return;
    handleUpdateProject(
      {
        ...activeProject,
        status: activeProject.status === 'Baru' ? 'Editing' : activeProject.status,
        updatedAt: new Date().toISOString(),
        editor: {
          ...activeProject.editor,
          activeTemplateId: tpl.id,
          aspectRatio: tpl.recommendedRatio,
          transition: tpl.transition,
          subtitleStyleId: tpl.subtitleStyleId,
          musicMood: tpl.musicMood,
          brightness: tpl.brightness,
          contrast: tpl.contrast,
          saturation: tpl.saturation,
          textOverlays:
            activeProject.editor.textOverlays.length > 0
              ? activeProject.editor.textOverlays.map((ov, i) =>
                  i === 0
                    ? {
                        ...ov,
                        fontFamily: tpl.fontFamily,
                        fontSize: tpl.fontSize,
                        color: tpl.textColor,
                        position: tpl.position,
                        animation: tpl.animationIn,
                      }
                    : ov
                )
              : [
                  {
                    id: `tpl-ov-${Date.now()}`,
                    text: activeProject.content?.hook0to3s || activeProject.productName,
                    startSec: 0,
                    endSec: Math.min(activeProject.videoMeta.durationSec || 10, 4),
                    styleId: tpl.subtitleStyleId,
                    fontFamily: tpl.fontFamily,
                    fontSize: tpl.fontSize,
                    color: tpl.textColor,
                    position: tpl.position,
                    animation: tpl.animationIn,
                  },
                ],
        },
      },
      'Template Diterapkan',
      `Template ${tpl.name} diterapkan ke ${activeProject.productName}.`
    );
    showToast(`Template "${tpl.name}" diterapkan.`);
    navigate('editor');
  };

  const handleApplyTextStyle = (style: TextStylePreset) => {
    if (!activeProject) return;
    handleUpdateProject(
      {
        ...activeProject,
        updatedAt: new Date().toISOString(),
        editor: {
          ...activeProject.editor,
          textOverlays: [
            {
              id: `ov-${Date.now()}`,
              text: activeProject.content?.hook0to3s || 'Judul PHENTIME',
              startSec: 0,
              endSec: Math.min(activeProject.videoMeta.durationSec || 10, 4),
              styleId: style.id,
              fontFamily: style.fontFamily,
              fontSize: style.fontSize,
              color: style.color,
              position: style.position,
              animation: 'fade-up',
            },
            ...activeProject.editor.textOverlays,
          ],
        },
      },
      'Preset Teks Diterapkan',
      `Gaya ${style.name} ditambahkan ke Video Editor.`
    );
    showToast(`Preset "${style.name}" ditambahkan ke Editor.`);
    navigate('editor');
  };

  const handleAssignCategory = (categoryId: ContentCategoryId) => {
    if (!activeProject) return;
    const cat = CONTENT_CATEGORIES.find((c) => c.id === categoryId);
    const tpl = EDITING_TEMPLATES.find((t) => t.id === cat?.defaultTemplateId);
    handleUpdateProject(
      {
        ...activeProject,
        categoryId,
        updatedAt: new Date().toISOString(),
        editor: tpl
          ? {
              ...activeProject.editor,
              activeTemplateId: tpl.id,
              transition: tpl.transition,
              brightness: tpl.brightness,
              contrast: tpl.contrast,
              saturation: tpl.saturation,
            }
          : activeProject.editor,
      },
      'Kategori Diubah',
      `Kategori ${cat?.name || categoryId} dipilih.`
    );
    showToast(`Kategori diubah ke ${cat?.name || categoryId}.`);
  };

  const handleChangeStatus = (projectId: string, status: WorkflowStatus) => {
    const target = store.projects.find((p) => p.id === projectId);
    if (!target) return;
    const now = new Date().toISOString();
    handleUpdateProject(
      {
        ...target,
        status,
        updatedAt: now,
        approvedAt: status === 'Siap upload' ? now : target.approvedAt,
        publishedAt: status === 'Sudah dipublikasikan' ? now : target.publishedAt,
      },
      'Status Diperbarui',
      `Berubah menjadi "${status}".`
    );
    showToast(`Status: ${status}`);
  };

  const handleDuplicateProject = (id: string) => {
    const orig = store.projects.find((p) => p.id === id);
    if (!orig) return;
    const now = new Date().toISOString();
    const copy: StudioProject = {
      ...orig,
      id: `proj-copy-${Date.now()}`,
      productName: `${orig.productName} (Salinan)`,
      status: 'Editing',
      createdAt: now,
      updatedAt: now,
      videoMeta: { ...orig.videoMeta, hasLocalVideo: false },
      history: [{ id: `h-${Date.now()}`, timestamp: now, action: 'Duplikat', detail: `Disalin dari ${orig.productName}.` }],
    };
    setStore((prev) => ({ ...prev, projects: [copy, ...prev.projects] }));
    showToast('Project berhasil diduplikat.');
  };

  const handleDeleteProject = (id: string, alsoDeleteVideo: boolean) => {
    setStore((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        setActiveProjectId(remaining[0]?.id || null);
      }
      return { ...prev, projects: remaining };
    });
    if (alsoDeleteVideo) {
      void deleteOriginalVideo(id);
      showToast('Project dan file video lokal dihapus.');
    } else {
      showToast('Metadata project dihapus. File asli tetap aman.');
    }
  };

  const handleSaveCustomStyle = (style: TextStylePreset) => {
    setStore((prev) => ({
      ...prev,
      customTextStyles: [...prev.customTextStyles, style],
    }));
    showToast(`Preset "${style.name}" disimpan.`);
  };

  const handleDeleteCustomStyle = (id: string) => {
    setStore((prev) => ({
      ...prev,
      customTextStyles: prev.customTextStyles.filter((s) => s.id !== id),
    }));
  };

  const handleSaveSettings = (next: StudioSettings) => {
    setStore((prev) => ({ ...prev, settings: next }));
    showToast('Pengaturan studio disimpan.');
  };

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F4F6F8] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[248px] shrink-0 border-r border-white/[0.08] bg-[#0E1014] sticky top-0 h-screen overflow-y-auto">
        <div className="px-5 py-5 border-b border-white/[0.08]">
          <button onClick={() => navigate('dashboard')} className="cursor-pointer">
            <BrandMark brandName={store.settings.brandName} logoDataUrl={store.settings.logoDataUrl} />
          </button>
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#667085] mt-2">
            AI Content Studio · v1.0
          </p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 text-[10px] font-medium tracking-[0.1em] uppercase text-[#667085] mb-1.5">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#50E8F4]/12 text-[#50E8F4]'
                          : 'text-[#98A2B3] hover:text-[#F4F6F8] hover:bg-white/[0.04]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/[0.08] text-[10px] text-[#667085] leading-relaxed">
          {store.settings.tagline}
          <br />
          Mode Upload: Manual Terkendali
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] bg-[#0E1014] border-r border-white/10 h-full overflow-y-auto flex flex-col">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <BrandMark brandName={store.settings.brandName} logoDataUrl={store.settings.logoDataUrl} compact />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="px-2.5 text-[10px] font-medium tracking-[0.1em] uppercase text-[#667085] mb-1.5">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeNav === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => navigate(item.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 text-sm font-medium cursor-pointer ${
                            active
                              ? 'bg-[#50E8F4]/12 text-[#50E8F4]'
                              : 'text-[#98A2B3] hover:text-[#F4F6F8]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-white/[0.08] bg-[#0B0C0E]/92 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#98A2B3] hover:text-[#F4F6F8] cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline text-[#667085] whitespace-nowrap">{store.settings.brandName}</span>
              <span className="hidden sm:inline text-[#667085]">/</span>
              <span className="font-medium text-[#F4F6F8] truncate whitespace-nowrap">
                {SECTION_LABELS[activeNav]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {store.projects.length > 0 && (
              <select
                value={activeProject?.id || ''}
                onChange={(e) => setActiveProjectId(e.target.value)}
                className="hidden sm:block max-w-[210px] truncate px-2.5 py-1.5 bg-[#121418] border border-white/12 text-xs text-[#F4F6F8] outline-none focus:border-[#50E8F4]"
                aria-label="Project aktif"
              >
                {store.projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#121418]">
                    {p.productName}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#50E8F4] text-[#0B0C0E] text-xs font-semibold hover:bg-[#7af0f9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Asisten AI
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeNav === 'dashboard' && (
            <DashboardView
              store={store}
              onSelectProject={handleSelectProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'upload' && (
            <UploadView
              settings={store.settings}
              onCreateProject={handleCreateProject}
            />
          )}
          {activeNav === 'analyzer' && (
            <AnalyzerView
              project={activeProject}
              videoUrl={activeVideoUrl}
              onUpdateProject={handleUpdateProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'templates' && (
            <TemplatesView
              project={activeProject}
              onApplyTemplate={handleApplyTemplate}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'hook-strategy' && (
            <HookStrategyView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'editor' && (
            <VideoEditorView
              project={activeProject}
              videoUrl={activeVideoUrl}
              textStyles={allTextStyles}
              brandName={store.settings.brandName}
              onUpdateProject={handleUpdateProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'text-styles' && (
            <TextStylesView
              textStyles={allTextStyles}
              project={activeProject}
              onSaveCustomStyle={handleSaveCustomStyle}
              onDeleteCustomStyle={handleDeleteCustomStyle}
              onApplyStyleToEditor={handleApplyTextStyle}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'categories' && (
            <CategoriesView
              project={activeProject}
              onAssignCategory={handleAssignCategory}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'auto-content' && (
            <AutoContentView
              project={activeProject}
              onUpdateProject={handleUpdateProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'export' && (
            <ExportCenterView
              project={activeProject}
              videoUrl={activeVideoUrl}
              textStyles={allTextStyles}
              settings={store.settings}
              onSaveAll={() => persistStoreNow(store)}
              onUpdateProject={handleUpdateProject}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'workflow' && (
            <WorkflowView
              project={activeProject}
              projects={store.projects}
              onSelectProject={(id) => setActiveProjectId(id)}
              onChangeStatus={handleChangeStatus}
              onNavigate={navigate}
            />
          )}
          {activeNav === 'storage' && (
            <StorageView
              store={store}
              activeProjectId={activeProject?.id || null}
              onSelectProject={handleSelectProject}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
            />
          )}
          {activeNav === 'settings' && (
            <SettingsView
              settings={store.settings}
              textStyles={allTextStyles}
              onSaveSettings={handleSaveSettings}
            />
          )}
        </main>
      </div>

      {/* Multi-turn Gemini AI Studio Assistant Drawer */}
      <AiAssistantDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        activeProject={activeProject}
        defaultModel={store.settings.preferredAiModel}
      />

      {/* Quiet feedback toast */}
      {saveToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#181B21] border border-[#50E8F4]/60 text-xs font-medium text-[#F4F6F8] shadow-lg">
          {saveToast}
        </div>
      )}
    </div>
  );
}
