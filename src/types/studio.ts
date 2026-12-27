export type WorkflowStatus =
  | 'Baru'
  | 'Sedang dianalisis'
  | 'Editing'
  | 'Menunggu persetujuan'
  | 'Siap upload'
  | 'Sudah dipublikasikan';

export type InternalQualityTier = 'JP' | 'SW' | 'Umum';

export type VideoSourceType =
  | 'Replay TikTok LIVE'
  | 'Rekaman LIVE'
  | 'Video produk'
  | 'Video review'
  | 'Video promosi'
  | 'Video lainnya';

export type ContentCategoryId =
  | 'jp-product'
  | 'sw-product'
  | 'live-replay'
  | 'product-detail'
  | 'product-promotion'
  | 'customer-testimonial'
  | 'education'
  | 'brand-awareness';

export type AspectRatioOption = '9:16' | '1:1' | '16:9';

export type TransitionType = 'none' | 'fade' | 'slide' | 'zoom';

export type AnimationType = 'none' | 'fade-up' | 'type-reveal' | 'slide-in' | 'scale-soft';

export type TextPositionPreset =
  | 'top-center'
  | 'center'
  | 'lower-third'
  | 'bottom-center'
  | 'top-left';

export type NavSection =
  | 'dashboard'
  | 'upload'
  | 'analyzer'
  | 'templates'
  | 'hook-strategy'
  | 'editor'
  | 'text-styles'
  | 'categories'
  | 'auto-content'
  | 'export'
  | 'workflow'
  | 'storage'
  | 'settings';

export interface TextStylePreset {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  color: string;
  backgroundColor: string;
  backgroundOpacity: number;
  letterSpacing: number;
  uppercase: boolean;
  position: TextPositionPreset;
  shadow: boolean;
  isCustom?: boolean;
  description: string;
}

export interface EditingTemplate {
  id: string;
  code: string;
  name: string;
  subtitle: string;
  fontFamily: string;
  fontSize: number;
  position: TextPositionPreset;
  animationIn: AnimationType;
  animationOut: AnimationType;
  transition: TransitionType;
  subtitleStyleId: string;
  musicMood: string;
  accentColor: string;
  textColor: string;
  visualEffect: 'luxury-dark' | 'clean-contrast' | 'cool-cyan' | 'warm-editorial' | 'macro-crisp' | 'fast-punch' | 'balanced-soft';
  recommendedRatio: AspectRatioOption;
  recommendedDurationSec: number;
  targetCategories: ContentCategoryId[];
  brightness: number;
  contrast: number;
  saturation: number;
}

export interface ContentCategory {
  id: ContentCategoryId;
  name: string;
  shortLabel: string;
  description: string;
  disclaimer?: string;
  defaultTemplateId: string;
  hookExamples: string[];
  captionBlueprint: string;
  ctaSuggestions: string[];
  recommendedRatio: AspectRatioOption;
}

export interface SubtitleCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface TextOverlayItem {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
  styleId: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  position: TextPositionPreset;
  animation: AnimationType;
}

export interface VideoSegment {
  id: string;
  startSec: number;
  endSec: number;
  label: string;
}

export interface EditorState {
  aspectRatio: AspectRatioOption;
  fitMode: 'cover' | 'contain';
  segments: VideoSegment[];
  activeTemplateId: string;
  transition: TransitionType;
  volume: number;
  muted: boolean;
  playbackRate: number;
  brightness: number;
  contrast: number;
  saturation: number;
  showSubtitles: boolean;
  subtitleStyleId: string;
  textOverlays: TextOverlayItem[];
  subtitles: SubtitleCue[];
  coverTimeSec: number;
  coverHeadline: string;
  musicMood: string;
}

export interface RecommendedMoment {
  id: string;
  title: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  momentType: string;
  reason: string;
  transcriptSnippet: string;
  confidenceNote: string;
}

export interface VideoAnalysisResult {
  analyzedAt: string;
  modelUsed: string;
  frameCountAnalyzed: number;
  summary: string;
  detectedMoments: RecommendedMoment[];
  keyConversations: string[];
  productAppearances: string[];
  recommendedDurationSec: number;
  hookAlternatives: string[];
  selectionReasoning: string;
  limitationsNote: string;
}

export interface GeneratedContentPackage {
  title: string;
  hook0to3s: string;
  bodyScript: string;
  closing: string;
  cta: string;
  screenText: string[];
  caption: string;
  hashtags: string[];
  coverHeadline: string;
  fileName: string;
  recommendedCategoryId: ContentCategoryId;
  recommendedPlatforms: string[];
  recommendedDurationSec: number;
  subtitles: SubtitleCue[];
  generatedAt: string;
}

export interface EditHistoryEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
}

export interface StudioProject {
  id: string;
  productName: string;
  qualityTier: InternalQualityTier;
  videoSource: VideoSourceType;
  categoryId: ContentCategoryId;
  status: WorkflowStatus;
  scheduledDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
  publishedAt?: string;
  notes: string;
  videoMeta: {
    hasLocalVideo: boolean;
    fileName: string;
    fileSizeBytes: number;
    mimeType: string;
    durationSec: number;
    width: number;
    height: number;
    isSample?: boolean;
    previewImage?: string;
  };
  editor: EditorState;
  analysis?: VideoAnalysisResult;
  content?: GeneratedContentPackage;
  history: EditHistoryEntry[];
}

export interface StudioSettings {
  brandName: string;
  tagline: string;
  logoDataUrl: string | null;
  defaultTemplateId: string;
  defaultTextStyleId: string;
  defaultAspectRatio: AspectRatioOption;
  defaultExportFormat: 'mp4' | 'webm';
  preferredAiModel: 'gemini-helium' | 'gemini-3.5-flash-lite';
  autoSaveEnabled: boolean;
  preserveOriginalFiles: boolean;
  requireApprovalBeforeExport: boolean;
  disclaimerNote: string;
}

export interface StudioStoreData {
  projects: StudioProject[];
  customTextStyles: TextStylePreset[];
  settings: StudioSettings;
  activityLog: Array<{
    id: string;
    timestamp: string;
    projectId?: string;
    projectName?: string;
    action: string;
    detail: string;
  }>;
}

export interface SearchSource {
  title?: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
  sources?: SearchSource[];
}

export type ChatPersonaId = 'creative-director' | 'content-strategist' | 'technical-editor' | 'market-researcher';
