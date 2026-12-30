import { type ChangeEvent, type FormEvent, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  Film,
  Flag,
  Folder,
  FolderPlus,
  Layers,
  LayoutGrid,
  Link2,
  ListVideo,
  LogOut,
  MailCheck,
  Mic,
  Moon,
  Paperclip,
  PenTool,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Share2,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  SquareFunction,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type { WatchableProject } from './components/AnimatedVideoPlayerModal.tsx';
import { ModernComposer } from './components/ModernComposer.tsx';
import { OwnNarrationPanel } from './components/OwnNarrationPanel.tsx';
import { ShowcaseGallerySection } from './components/ShowcaseGallerySection.tsx';
import type { StoryboardSavePayload } from './components/StoryboardModal.tsx';

const AnimatedVideoPlayerModal = lazy(() =>
  import('./components/AnimatedVideoPlayerModal.tsx').then((m) => ({
    default: m.AnimatedVideoPlayerModal,
  })),
);
const ApiSnippetModal = lazy(() =>
  import('./components/ApiSnippetModal.tsx').then((m) => ({ default: m.ApiSnippetModal })),
);
const BrandKitModal = lazy(() =>
  import('./components/BrandKitModal.tsx').then((m) => ({ default: m.BrandKitModal })),
);
const CourseSeriesView = lazy(() =>
  import('./components/CourseSeriesView.tsx').then((m) => ({ default: m.CourseSeriesView })),
);
const MediaPreviewModal = lazy(() =>
  import('./components/MediaPreviewModal.tsx').then((m) => ({ default: m.MediaPreviewModal })),
);
const NarratorVoicePopover = lazy(() =>
  import('./components/NarratorVoicePopover.tsx').then((m) => ({
    default: m.NarratorVoicePopover,
  })),
);
const StoryboardModal = lazy(() =>
  import('./components/StoryboardModal.tsx').then((m) => ({ default: m.StoryboardModal })),
);
const StyleGalleryModal = lazy(() =>
  import('./components/StyleGalleryModal.tsx').then((m) => ({ default: m.StyleGalleryModal })),
);
import { StylePreviewCard } from './components/StylePreviewCard.tsx';
import type {
  ShowcaseSampleVideo,
  StarterTemplate,
  WorkspaceTemplateRecord,
} from './lib/templates.ts';
import {
  auth,
  authFetch,
  logOut,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from './lib/firebase.ts';
import {
  ASPECT_RATIOS,
  type AspectRatioCode,
  type AudienceLevelCode,
  BACKGROUND_MUSIC_TRACKS,
  type BackgroundMusicCode,
  BUILT_IN_AVATARS,
  type CanvasVariantCode,
  CLASSIC_STYLE_PRESETS,
  type ColorModeCode,
  CORE_ENGINE_MODES,
  type CoreEngineMode,
  DEFAULT_BRAND_KIT,
  DURATION_PRESETS,
  type EffortCode,
  type ParsedCurriculumEpisode,
  pickShortScenes,
  type SubjectTrackCode,
  ENGINE_SUB_STYLES,
  getNarratorVoiceLabel,
  getVisualStylePreset,
  getVoiceLanguageLabel,
  isSafeReferenceUrl,
  MAX_PROMPT_LENGTH,
  type MediaDisplayModeCode,
  NARRATOR_TONES,
  type NarratorToneCode,
  NARRATOR_VOICES,
  type OwnNarrationModeCode,
  type PacingCode,
  type PresenterModeCode,
  type ProjectSpec,
  type ResolutionCode,
  type SceneBoundaryModeCode,
  SCRIPT_MODE_TEMPLATES,
  type ScriptModeCode,
  STYLE_CATEGORIES,
  type StudioSubModeCode,
  type TargetDurationSeconds,
  VISUAL_STYLES,
  type VisualStyleCategory,
  VOICE_GENDERS,
  type VoiceGenderCode,
  VOICE_LANGUAGES,
  type VoiceLanguageCode,
  type WebcamLayoutCode,
  type WorkspaceBrandKit,
} from './lib/visual-styles.ts';

type VideoEngine = 'topic' | 'whiteboard' | 'manim' | 'trim';
type WorkspaceRole = 'owner' | 'editor' | 'viewer';

interface Workspace {
  id: string;
  name: string;
  slug: string;
  planTier: string;
  monthlyRenderSecondsQuota: number;
  monthlyAiUsdCap: number;
  role: WorkspaceRole;
  createdAt: string;
}

interface Project {
  id: string;
  workspaceId: string;
  title: string;
  engineType: VideoEngine;
  specJson?: Partial<ProjectSpec>;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface AssetRecord {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: string;
  createdAt: string;
}

interface WorkspaceMember {
  userId: string;
  email: string;
  displayName: string | null;
  emailVerified: boolean;
  role: WorkspaceRole;
  joinedAt: string;
}

interface WorkspaceInvite {
  id: string;
  email: string;
  role: 'editor' | 'viewer';
  status: string;
  expiresAt: string;
  createdAt: string;
}

interface RenderJobRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  engineType: VideoEngine;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  durationSeconds: number;
  outputAssetId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

interface RenderQuotaSummary {
  monthlyRenderSecondsQuota: number;
  usedRenderSeconds: number;
  activeJobs: number;
  maxActivePerUser: number;
  maxActivePerWorkspace: number;
}

type AbuseCategory = 'harassment' | 'copyright' | 'deepfake' | 'spam' | 'malware' | 'other';

interface SafetyState {
  globalKillSwitch: boolean;
  workspaceKillSwitch: boolean;
  monthlyAiUsdCap: number;
  usedAiMicrousd: number;
}

interface VoiceConsentRecord {
  id: string;
  subjectName: string;
  consentAudioAssetId: string | null;
  consentTextVersion: string;
  recordedAt: string;
  revokedAt: string | null;
}

interface AbuseReportRecord {
  id: string;
  targetRef: string;
  category: AbuseCategory;
  details: string;
  status: string;
  createdAt: string;
}

const ENGINES: Array<{
  id: VideoEngine;
  label: string;
  summary: string;
  icon: typeof Sparkles;
}> = [
  {
    id: 'topic',
    label: 'Topic to Video',
    summary: 'Script, voiceover, subtitles, stock scenes, and background music.',
    icon: Sparkles,
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard Draw-On',
    summary: 'Animated hand-drawn reveal sequences from ready illustrations.',
    icon: PenTool,
  },
  {
    id: 'manim',
    label: 'Math & Code Animation',
    summary: 'Programmatic visual explainers rendered with Manim scenes.',
    icon: SquareFunction,
  },
  {
    id: 'trim',
    label: 'Lossless Cut & Trim',
    summary: 'Fast stream-copy trimming without re-encoding or quality loss.',
    icon: Scissors,
  },
];

const EXTENSION_MIME_FALLBACK: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  md: 'text/plain',
  srt: 'text/plain',
  pdf: 'application/pdf',
};

function inferMimeType(file: File): string {
  if (file.type === 'text/markdown' || file.type === 'application/x-subrip') {
    return 'text/plain';
  }
  if (file.type && file.type.trim().length > 0) {
    return file.type;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_MIME_FALLBACK[ext] ?? 'application/octet-stream';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [currentDbUserId, setCurrentDbUserId] = useState<string>('');
  const [authReady, setAuthReady] = useState(false);

  const [authMode, setAuthMode] = useState<'google' | 'signin' | 'signup' | 'reset'>('google');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [renderJobs, setRenderJobs] = useState<RenderJobRecord[]>([]);
  const [renderQuota, setRenderQuota] = useState<RenderQuotaSummary | null>(null);
  const [safetyState, setSafetyState] = useState<SafetyState | null>(null);
  const [voiceConsents, setVoiceConsents] = useState<VoiceConsentRecord[]>([]);
  const [abuseReports, setAbuseReports] = useState<AbuseReportRecord[]>([]);
  const [storageConfigured, setStorageConfigured] = useState<boolean>(true);

  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [showWorkspaceForm, setShowWorkspaceForm] = useState(false);
  const [projectTitle, setProjectTitle] = useState('');
  const [projectEngine, setProjectEngine] = useState<VideoEngine>('whiteboard');
  const [projectPrompt, setProjectPrompt] = useState('');
  const [styleCategory, setStyleCategory] = useState<'All' | VisualStyleCategory>('All');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('sketch-whiteboard');
  const [selectedSubStyleId, setSelectedSubStyleId] = useState<string>('ink-on-cream');
  const [showAllStyles, setShowAllStyles] = useState<boolean>(false);
  const [coreEngineMode, setCoreEngineMode] = useState<CoreEngineMode>('canvas');
  const [canvasVariant, setCanvasVariant] = useState<CanvasVariantCode>('compact');
  const [studioSubMode, setStudioSubMode] = useState<StudioSubModeCode>('2d');
  const [classicStylePreset, setClassicStylePreset] = useState<string>('classic_words');
  const [customStyleName, setCustomStyleName] = useState<string>('');
  const [colorMode, setColorMode] = useState<ColorModeCode>('color');
  const [resolution, setResolution] = useState<ResolutionCode>('1080p');
  const [effort, setEffort] = useState<EffortCode>('medium');
  const [pacing, setPacing] = useState<PacingCode>('normal');
  const [editScriptFirst, setEditScriptFirst] = useState<boolean>(false);
  const [sceneBoundaryMode, setSceneBoundaryMode] = useState<SceneBoundaryModeCode>('auto');
  const [scriptOnlyOnScreenText, setScriptOnlyOnScreenText] = useState<boolean>(false);
  const [ownNarrationMode, setOwnNarrationMode] = useState<OwnNarrationModeCode>('none');
  const [webcamLayout, setWebcamLayout] = useState<WebcamLayoutCode>('pip_circle');
  const [presenterMode, setPresenterMode] = useState<PresenterModeCode>('none');
  const [avatarId, setAvatarId] = useState<string>('mentor_neutral');
  const [avatarAssetId, setAvatarAssetId] = useState<string>('');
  const [logoAssetId, setLogoAssetId] = useState<string>('');
  const [characterDescription, setCharacterDescription] = useState<string>('');
  const [characterRefAssetId, setCharacterRefAssetId] = useState<string>('');
  const [backgroundMusic, setBackgroundMusic] = useState<BackgroundMusicCode>('none');
  const [multiLanguages, setMultiLanguages] = useState<VoiceLanguageCode[]>(['en']);
  const [showMultiLangBatch, setShowMultiLangBatch] = useState<boolean>(false);
  const [mediaDisplayModes, setMediaDisplayModes] = useState<Record<string, MediaDisplayModeCode>>({});
  const [voiceLanguage, setVoiceLanguage] = useState<VoiceLanguageCode>('en');
  const [narratorTone, setNarratorTone] = useState<NarratorToneCode>('conversational');
  const [voiceGender, setVoiceGender] = useState<VoiceGenderCode>('female');
  const [voiceId, setVoiceId] = useState<string>('female_1');
  const [dualVoiceConversational, setDualVoiceConversational] = useState<boolean>(false);
  const [studioViewMode, setStudioViewMode] = useState<'modern' | 'classic'>('modern');
  const [activeNavTab, setActiveNavTab] = useState<'create' | 'library' | 'courses'>('create');
  const [showVoicePopover, setShowVoicePopover] = useState<boolean>(false);
  const [showAccountMenu, setShowAccountMenu] = useState<boolean>(false);
  const [scriptMode, setScriptMode] = useState<ScriptModeCode>('ai_prompt');
  const [penInHand, setPenInHand] = useState<boolean>(true);
  const [audioOnly, setAudioOnly] = useState<boolean>(false);
  const [voiceInstructions, setVoiceInstructions] = useState<string>('');
  const [videoInstructions, setVideoInstructions] = useState<string>('');
  const [referenceUrl, setReferenceUrl] = useState<string>('');
  const [customAudioAssetId, setCustomAudioAssetId] = useState<string>('');
  const [attachedAssetIds, setAttachedAssetIds] = useState<string[]>([]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioCode>('16:9');
  const [targetDuration, setTargetDuration] = useState<TargetDurationSeconds>(60);
  const [audienceLevel, setAudienceLevel] = useState<AudienceLevelCode>('pro');
  const [subjectTrack, setSubjectTrack] = useState<SubjectTrackCode>('skills');
  const [brandOverlay, setBrandOverlay] = useState<boolean>(false);
  const [outroHandle, setOutroHandle] = useState<string>('');
  const [sourceAssetId, setSourceAssetId] = useState<string>('');
  const [trimStartSec, setTrimStartSec] = useState<number>(0);
  const [trimEndSec, setTrimEndSec] = useState<number>(30);

  const [showStyleGallery, setShowStyleGallery] = useState<boolean>(false);
  const [showApiModal, setShowApiModal] = useState<boolean>(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('all');
  const [playlistFilter, setPlaylistFilter] = useState<string>('all');
  const [assigningPlaylistProjectId, setAssigningPlaylistProjectId] = useState<string | null>(null);
  const [playlistInput, setPlaylistInput] = useState<string>('');
  const [mediaTypeFilter, setMediaTypeFilter] = useState<'all' | 'video' | 'audio' | 'image' | 'doc'>('all');
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [watchingProject, setWatchingProject] = useState<WatchableProject | null>(null);
  const [watchingIsSample, setWatchingIsSample] = useState<boolean>(false);
  const [watchingIsPublic, setWatchingIsPublic] = useState<boolean>(false);
  const [workspaceTemplates, setWorkspaceTemplates] = useState<WorkspaceTemplateRecord[]>([]);
  const [brandKit, setBrandKit] = useState<WorkspaceBrandKit>(DEFAULT_BRAND_KIT);
  const [showBrandKitModal, setShowBrandKitModal] = useState<boolean>(false);
  const [previewAssetState, setPreviewAssetState] = useState<{
    asset: AssetRecord;
    signedUrl: string;
  } | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return window.localStorage.getItem('bp_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [retentionDays, setRetentionDays] = useState<number>(90);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState<boolean>(false);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState<string>('');
  const sharedLinkHandledRef = useRef<boolean>(false);
  const publicWatchHandledRef = useRef<boolean>(false);
  const isPoppingHistoryRef = useRef<boolean>(false);
  const historyReadyRef = useRef<boolean>(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [consentSubjectName, setConsentSubjectName] = useState('');
  const [consentAudioAssetId, setConsentAudioAssetId] = useState('');
  const [abuseCategory, setAbuseCategory] = useState<AbuseCategory>('deepfake');
  const [abuseTargetRef, setAbuseTargetRef] = useState('');
  const [abuseDetails, setAbuseDetails] = useState('');

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const activeWorkspace = workspaces.find((ws) => ws.id === activeWorkspaceId) ?? null;
  const activeRole: WorkspaceRole = activeWorkspace?.role ?? 'viewer';
  const canEdit = activeRole === 'owner' || activeRole === 'editor';
  const isOwner = activeRole === 'owner';
  const selectedStylePreset = getVisualStylePreset(selectedStyleId);
  const engineSubStyles = ENGINE_SUB_STYLES[projectEngine];
  const filteredStyles =
    styleCategory === 'All'
      ? VISUAL_STYLES
      : VISUAL_STYLES.filter((style) => style.category === styleCategory);
  const monthlyQuotaSeconds =
    renderQuota?.monthlyRenderSecondsQuota ?? activeWorkspace?.monthlyRenderSecondsQuota ?? 1800;
  const usedQuotaSeconds = renderQuota?.usedRenderSeconds ?? 0;
  const quotaAfterDraft = Math.max(0, monthlyQuotaSeconds - usedQuotaSeconds - targetDuration);

  const availablePlaylists = Array.from(
    new Set(
      projects
        .map((p) => p.specJson?.playlistName?.trim() || '')
        .filter((name): name is string => Boolean(name)),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      !projectSearch.trim() ||
      p.title.toLowerCase().includes(projectSearch.trim().toLowerCase()) ||
      p.engineType.toLowerCase().includes(projectSearch.trim().toLowerCase()) ||
      (p.specJson?.playlistName ?? '').toLowerCase().includes(projectSearch.trim().toLowerCase());
    const matchesStatus = projectStatusFilter === 'all' || p.status === projectStatusFilter;
    const projectPlaylist = p.specJson?.playlistName?.trim() || '';
    const matchesPlaylist =
      playlistFilter === 'all' ||
      (playlistFilter === '__none__' ? !projectPlaylist : projectPlaylist === playlistFilter);
    return matchesSearch && matchesStatus && matchesPlaylist;
  });

  const filteredAssets = assets.filter((a) => {
    if (mediaTypeFilter === 'video') return a.mimeType.startsWith('video/');
    if (mediaTypeFilter === 'audio') return a.mimeType.startsWith('audio/');
    if (mediaTypeFilter === 'image') return a.mimeType.startsWith('image/');
    if (mediaTypeFilter === 'doc')
      return a.mimeType === 'application/pdf' || a.mimeType === 'text/plain';
    return true;
  });

  const establishServerSession = useCallback(async (firebaseUser: User) => {
    try {
      const token = await firebaseUser.getIdToken();
      await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
      });
    } catch {
      // Bearer token auth remains active even if browser blocks third-party cookies.
    }
  }, []);

  const loadWorkspaces = useCallback(async () => {
    try {
      setErrorMsg(null);
      const res = await authFetch('/api/workspaces');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load workspaces.');
      }
      if (data.user?.id) {
        setCurrentDbUserId(data.user.id as string);
      }
      const list = (data.workspaces ?? []) as Workspace[];
      setWorkspaces(list);
      setActiveWorkspaceId((prev) =>
        prev && list.some((ws) => ws.id === prev) ? prev : list[0]?.id ?? '',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load workspaces.');
    }
  }, []);

  const loadWorkspaceContents = useCallback(async (workspaceId: string) => {
    if (!workspaceId) return;
    try {
      setErrorMsg(null);
      const [projRes, assetRes, membersRes, rendersRes, safetyRes, retentionRes, tplRes, brandRes] =
        await Promise.all([
          authFetch(`/api/workspaces/${workspaceId}/projects`),
          authFetch(`/api/workspaces/${workspaceId}/assets`),
          authFetch(`/api/workspaces/${workspaceId}/members`),
          authFetch(`/api/workspaces/${workspaceId}/renders`),
          authFetch(`/api/workspaces/${workspaceId}/safety`),
          authFetch(`/api/workspaces/${workspaceId}/retention`),
          authFetch(`/api/workspaces/${workspaceId}/templates`),
          authFetch(`/api/workspaces/${workspaceId}/brand-kit`),
        ]);
      const projData = await projRes.json();
      const assetData = await assetRes.json();
      const memberData = await membersRes.json();
      const renderData = await rendersRes.json();
      const safetyData = await safetyRes.json();
      const retentionData = retentionRes.ok ? await retentionRes.json() : null;
      const tplData = tplRes.ok ? await tplRes.json() : null;
      const brandData = brandRes.ok ? await brandRes.json() : null;

      if (!projRes.ok) throw new Error(projData.error || 'Could not load projects.');
      if (!assetRes.ok) throw new Error(assetData.error || 'Could not load media library.');
      if (!membersRes.ok) throw new Error(memberData.error || 'Could not load workspace team.');
      if (!rendersRes.ok) throw new Error(renderData.error || 'Could not load render queue.');
      if (!safetyRes.ok) throw new Error(safetyData.error || 'Could not load safety settings.');

      setProjects((projData.projects ?? []) as Project[]);
      setAssets((assetData.assets ?? []) as AssetRecord[]);
      setStorageConfigured(Boolean(assetData.storageConfigured));
      setMembers((memberData.members ?? []) as WorkspaceMember[]);
      setInvites((memberData.invites ?? []) as WorkspaceInvite[]);
      setRenderJobs((renderData.jobs ?? []) as RenderJobRecord[]);
      setRenderQuota((renderData.quota ?? null) as RenderQuotaSummary | null);
      setSafetyState((safetyData.safety ?? null) as SafetyState | null);
      setVoiceConsents((safetyData.voiceConsents ?? []) as VoiceConsentRecord[]);
      setAbuseReports((safetyData.abuseReports ?? []) as AbuseReportRecord[]);
      if (typeof retentionData?.retentionDays === 'number') {
        setRetentionDays(retentionData.retentionDays);
      }
      if (Array.isArray(tplData?.templates)) {
        setWorkspaceTemplates(tplData.templates as WorkspaceTemplateRecord[]);
      }
      if (brandData?.brandKit) {
        setBrandKit({ ...DEFAULT_BRAND_KIT, ...(brandData.brandKit as Partial<WorkspaceBrandKit>) });
      } else {
        setBrandKit(DEFAULT_BRAND_KIT);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load workspace data.');
    }
  }, []);

  const refreshProjects = useCallback(async (workspaceId: string) => {
    if (!workspaceId) return;
    try {
      const res = await authFetch(`/api/workspaces/${workspaceId}/projects`);
      if (!res.ok) return;
      const data = await res.json();
      setProjects((data.projects ?? []) as Project[]);
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  const refreshRenders = useCallback(async (workspaceId: string) => {
    if (!workspaceId) return;
    try {
      const res = await authFetch(`/api/workspaces/${workspaceId}/renders`);
      if (!res.ok) return;
      const data = await res.json();
      setRenderJobs((data.jobs ?? []) as RenderJobRecord[]);
      if (data.quota) {
        setRenderQuota(data.quota as RenderQuotaSummary);
      }
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  const refreshAssets = useCallback(async (workspaceId: string) => {
    if (!workspaceId) return;
    try {
      const res = await authFetch(`/api/workspaces/${workspaceId}/assets`);
      if (!res.ok) return;
      const data = await res.json();
      setAssets((data.assets ?? []) as AssetRecord[]);
      setStorageConfigured(Boolean(data.storageConfigured));
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  const refreshSafety = useCallback(async (workspaceId: string) => {
    if (!workspaceId) return;
    try {
      const res = await authFetch(`/api/workspaces/${workspaceId}/safety`);
      if (!res.ok) return;
      const data = await res.json();
      setSafetyState((data.safety ?? null) as SafetyState | null);
      setVoiceConsents((data.voiceConsents ?? []) as VoiceConsentRecord[]);
      setAbuseReports((data.abuseReports ?? []) as AbuseReportRecord[]);
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void establishServerSession(nextUser);
      } else {
        setCurrentDbUserId('');
        setWorkspaces([]);
        setActiveWorkspaceId('');
        setProjects([]);
        setAssets([]);
        setMembers([]);
        setInvites([]);
        setRenderJobs([]);
        setRenderQuota(null);
        setSafetyState(null);
        setVoiceConsents([]);
        setAbuseReports([]);
        setBrandKit(DEFAULT_BRAND_KIT);
        setEditingProject(null);
        setWatchingProject(null);
        setWatchingIsSample(false);
        setWatchingIsPublic(false);
        setShowBrandKitModal(false);
        setShowStyleGallery(false);
        setShowVoicePopover(false);
        setShowApiModal(false);
        setShowDeleteAccountModal(false);
        setPreviewAssetState(null);
        setDeleteConfirmEmail('');
        setErrorMsg(null);
        setNoticeMsg(null);
        setActiveNavTab('create');
      }
    });
  }, [establishServerSession]);

  useEffect(() => {
    if (!showDeleteAccountModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowDeleteAccountModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDeleteAccountModal]);

  useEffect(() => {
    if (user) {
      void loadWorkspaces();
    }
  }, [user, loadWorkspaces]);

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', theme === 'light');
    try {
      window.localStorage.setItem('bp_theme', theme);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [theme]);

  useEffect(() => {
    if (user && activeWorkspaceId) {
      void loadWorkspaceContents(activeWorkspaceId);
    }
  }, [user, activeWorkspaceId, loadWorkspaceContents]);

  // Keep browser Back/Forward aligned with open modals and top-level navigation tabs
  useEffect(() => {
    const onPopState = (ev: PopStateEvent) => {
      isPoppingHistoryRef.current = true;
      const st = ev.state as { bpTab?: 'create' | 'library' | 'courses'; bpModal?: string | null } | null;
      setEditingProject(null);
      setWatchingProject(null);
      setShowBrandKitModal(false);
      setShowStyleGallery(false);
      setShowApiModal(false);
      setShowDeleteAccountModal(false);
      setPreviewAssetState(null);
      if (st?.bpTab === 'create' || st?.bpTab === 'library' || st?.bpTab === 'courses') {
        setActiveNavTab(st.bpTab);
      } else {
        setActiveNavTab('create');
      }
      window.setTimeout(() => {
        isPoppingHistoryRef.current = false;
      }, 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const currentModalKey = editingProject
    ? 'storyboard'
    : watchingProject
      ? 'player'
      : showBrandKitModal
        ? 'brand_kit'
        : showStyleGallery
          ? 'gallery'
          : showApiModal
            ? 'api'
            : showDeleteAccountModal
              ? 'delete_account'
              : previewAssetState
                ? 'preview'
                : null;

  useEffect(() => {
    if (!historyReadyRef.current) {
      historyReadyRef.current = true;
      try {
        window.history.replaceState({ bpTab: activeNavTab, bpModal: currentModalKey }, '');
      } catch {
        // Ignore restricted history contexts
      }
      return;
    }
    if (isPoppingHistoryRef.current) return;
    try {
      const prev = window.history.state as { bpTab?: string; bpModal?: string | null } | null;
      if (prev?.bpTab === activeNavTab && (prev?.bpModal ?? null) === currentModalKey) return;
      window.history.pushState({ bpTab: activeNavTab, bpModal: currentModalKey }, '');
    } catch {
      // Ignore restricted history contexts
    }
  }, [activeNavTab, currentModalKey]);

  const hasActiveRenderJobs = renderJobs.some(
    (job) => job.status === 'queued' || job.status === 'running',
  );

  useEffect(() => {
    if (!user || !activeWorkspaceId || !hasActiveRenderJobs) return;
    let cancelled = false;
    const pollId = window.setInterval(() => {
      void (async () => {
        try {
          const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/renders`);
          if (!res.ok || cancelled) return;
          const data = await res.json();
          const nextJobs = (data.jobs ?? []) as RenderJobRecord[];
          setRenderJobs(nextJobs);
          if (data.quota) {
            setRenderQuota(data.quota as RenderQuotaSummary);
          }
          const stillActive = nextJobs.some(
            (job) => job.status === 'queued' || job.status === 'running',
          );
          if (!stillActive && !cancelled) {
            await Promise.all([refreshRenders(activeWorkspaceId), refreshAssets(activeWorkspaceId)]);
          }
        } catch {
          // Ignore transient polling failures
        }
      })();
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(pollId);
    };
  }, [user, activeWorkspaceId, hasActiveRenderJobs, refreshRenders, refreshAssets]);

  // Open public unlisted ?watch=<token> share links without requiring login
  useEffect(() => {
    if (publicWatchHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const watchToken = params.get('watch')?.trim();
    if (!watchToken) return;
    publicWatchHandledRef.current = true;
    void (async () => {
      try {
        const res = await fetch(`/api/public/watch/${encodeURIComponent(watchToken)}`);
        const data = await res.json();
        if (!res.ok || !data.project) {
          setErrorMsg(data.error || 'This shared video link is invalid or has been revoked.');
          return;
        }
        setWatchingIsSample(false);
        setWatchingIsPublic(true);
        setWatchingProject(data.project as WatchableProject);
      } catch {
        setErrorMsg('Could not open the shared video link.');
      }
    })();
  }, []);

  // Open ?project=<id> share links automatically once authenticated (strictly member-gated by server)
  useEffect(() => {
    if (!user || sharedLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const sharedProjectId = params.get('project')?.trim();
    if (!sharedProjectId) return;
    sharedLinkHandledRef.current = true;
    void (async () => {
      try {
        const res = await authFetch(`/api/projects/${encodeURIComponent(sharedProjectId)}`);
        const data = await res.json();
        if (!res.ok || !data.project) {
          setErrorMsg(data.error || 'Shared video link is unavailable or requires workspace access.');
          return;
        }
        const sharedProj = data.project as Project;
        if (sharedProj.workspaceId) {
          setActiveWorkspaceId(sharedProj.workspaceId);
        }
        setWatchingIsSample(false);
        setWatchingIsPublic(false);
        setWatchingProject(sharedProj);
      } catch {
        setErrorMsg('Could not open the shared video link.');
      }
    })();
  }, [user]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      if (authMode === 'signin') {
        await signInWithEmail(authEmail.trim(), authPassword);
      } else if (authMode === 'signup') {
        await signUpWithEmail(authEmail.trim(), authPassword);
        setNoticeMsg('Account created. Check your inbox to verify your email address.');
      } else if (authMode === 'reset') {
        await requestPasswordReset(authEmail.trim());
        setNoticeMsg('Password reset link sent if an account exists for that email.');
      }
      setAuthPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'include',
      });
    } catch {
      // Proceed with client sign-out regardless.
    }
    await logOut();
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await resendVerificationEmail(user);
      setNoticeMsg('Verification email sent. Check your inbox and spam folder.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await user.reload();
      await user.getIdToken(true);
      setUser(auth.currentUser);
      await loadWorkspaces();
      if (auth.currentUser?.emailVerified) {
        setNoticeMsg('Email verified.');
      }
    } catch {
      setErrorMsg('Could not refresh account status.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWorkspace = async (e: FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) {
      setErrorMsg('Please enter a workspace name (not just spaces).');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch('/api/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name: newWorkspaceName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create workspace.');
      const created = data.workspace as Workspace;
      setWorkspaces((prev) => [created, ...prev]);
      setActiveWorkspaceId(created.id);
      setNewWorkspaceName('');
      setShowWorkspaceForm(false);
      setNoticeMsg(`Workspace "${created.name}" created.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create workspace.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    if (!projectTitle.trim()) {
      setErrorMsg('Please enter a project title (at least 2 non-space characters).');
      return;
    }
    if (projectTitle.trim().length < 2) {
      setErrorMsg('Project title must be at least 2 characters.');
      return;
    }
    if (referenceUrl.trim() && !isSafeReferenceUrl(referenceUrl)) {
      setErrorMsg('Reference video URL must be a valid public https:// or http:// link.');
      return;
    }
    const isOwnNarration = scriptMode === 'own_narration';
    const isAudioMode = coreEngineMode === 'audio_only' || audioOnly;
    const effectiveEngine: VideoEngine =
      projectEngine === 'manim' || projectEngine === 'trim'
        ? projectEngine
        : (CORE_ENGINE_MODES.find((m) => m.code === coreEngineMode)?.dbEngine ?? 'whiteboard');
    const batchLanguages: VoiceLanguageCode[] =
      !isOwnNarration && multiLanguages.length > 1
        ? multiLanguages.slice(0, 10)
        : [voiceLanguage];

    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const createdProjects: Project[] = [];
      let lastModerationNotice: string | null = null;
      const filteredModes: Record<string, MediaDisplayModeCode> = {};
      for (const assetId of attachedAssetIds) {
        filteredModes[assetId] = mediaDisplayModes[assetId] ?? 'still';
      }

      for (const lang of batchLanguages) {
        const titleForLang =
          batchLanguages.length > 1
            ? `${projectTitle.trim()} (${getVoiceLanguageLabel(lang)})`.slice(0, 120)
            : projectTitle.trim();
        const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/projects`, {
          method: 'POST',
          body: JSON.stringify({
            title: titleForLang,
            engineType: effectiveEngine,
            prompt: projectPrompt.trim() || undefined,
            visualStyle: selectedStylePreset.id,
            subStyle: selectedSubStyleId,
            coreEngineMode,
            canvasVariant,
            studioSubMode,
            classicStylePreset: classicStylePreset || undefined,
            customStyleName: customStyleName.trim() || undefined,
            colorMode,
            resolution,
            effort,
            pacing,
            editScriptFirst,
            sceneBoundaryMode,
            scriptOnlyOnScreenText:
              coreEngineMode === 'canvas' || coreEngineMode === 'sketch'
                ? scriptOnlyOnScreenText
                : false,
            ownNarrationMode: isOwnNarration ? ownNarrationMode : 'none',
            webcamLayout:
              presenterMode === 'webcam' || (isOwnNarration && ownNarrationMode === 'record_webcam')
                ? webcamLayout
                : 'pip_circle',
            presenterMode,
            avatarId: presenterMode === 'avatar' ? avatarId : undefined,
            avatarAssetId: presenterMode === 'avatar' && avatarAssetId ? avatarAssetId : null,
            logoAssetId: logoAssetId || null,
            characterDescription: characterDescription.trim() || undefined,
            characterRefAssetId: characterRefAssetId || null,
            backgroundMusic,
            voiceLanguage: lang,
            multiLanguages: batchLanguages,
            narratorTone,
            voiceGender,
            voiceId,
            dualVoiceConversational,
            penInHand: coreEngineMode === 'canvas' ? penInHand : false,
            audioOnly: isAudioMode,
            scriptMode,
            voiceInstructions: voiceInstructions.trim() || undefined,
            videoInstructions: videoInstructions.trim() || undefined,
            referenceUrl: referenceUrl.trim() || null,
            customAudioAssetId: customAudioAssetId || null,
            attachedAssetIds,
            mediaDisplayModes: filteredModes,
            aspectRatio,
            targetDurationSeconds: targetDuration,
            audienceLevel,
            subjectTrack,
            brandOverlay,
            outroHandle: brandOverlay ? outroHandle.trim() || undefined : undefined,
            keywordHeaders: selectedStylePreset.keywordHeaders,
            sourceAssetId: effectiveEngine === 'trim' && sourceAssetId ? sourceAssetId : null,
            trimStartSeconds:
              effectiveEngine === 'trim' && sourceAssetId ? trimStartSec : undefined,
            trimEndSeconds:
              effectiveEngine === 'trim' && sourceAssetId ? trimEndSec : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create project.');
        createdProjects.push(data.project as Project);
        if (typeof data.moderationNotice === 'string' && data.moderationNotice) {
          lastModerationNotice = data.moderationNotice;
        }
      }

      setProjects((prev) => [...createdProjects.slice().reverse(), ...prev]);
      setProjectTitle('');
      setProjectPrompt('');
      setCustomStyleName('');
      setVoiceInstructions('');
      setVideoInstructions('');
      setReferenceUrl('');
      setCustomAudioAssetId('');
      setAttachedAssetIds([]);
      setMediaDisplayModes({});

      if (editScriptFirst && createdProjects.length === 1 && createdProjects[0]) {
        setEditingProject(createdProjects[0]);
      } else if (createdProjects.length > 0 && createdProjects[0]) {
        const firstProject = createdProjects[0];
        setWatchingIsSample(false);
        setWatchingIsPublic(false);
        setWatchingProject(firstProject);

        let autoRenderQueued = false;
        let autoRenderNote: string | null = null;
        try {
          const durationSeconds = Math.min(
            1800,
            Math.max(5, Number(firstProject.specJson?.targetDurationSeconds) || 30),
          );
          const timeoutSeconds = Math.min(1200, Math.max(120, Math.round(durationSeconds * 0.65)));
          const renderRes = await authFetch(`/api/workspaces/${activeWorkspaceId}/renders`, {
            method: 'POST',
            body: JSON.stringify({
              projectId: firstProject.id,
              idempotencyKey: `auto-${firstProject.id}-${Date.now()}`,
              durationSeconds,
              timeoutSeconds,
            }),
          });
          if (renderRes.ok) {
            autoRenderQueued = true;
            await refreshRenders(activeWorkspaceId);
          } else {
            const renderData = await renderRes.json().catch(() => ({}));
            if (typeof renderData?.error === 'string' && renderData.error) {
              autoRenderNote = renderData.error;
            }
          }
        } catch {
          // Instant animated preview still plays even if background MP4 queue fails
        }

        setNoticeMsg(
          createdProjects.length > 1
            ? `Created ${createdProjects.length} multi-language projects. Preview is playing now${autoRenderQueued ? ' and MP4 rendering started.' : '.'}`
            : lastModerationNotice
              ? `Playing your video now. Note: ${lastModerationNotice}`
              : autoRenderQueued
                ? `Playing "${firstProject.title}" now — your styled MP4 is rendering in the background.`
                : autoRenderNote
                  ? `Playing "${firstProject.title}" now. Background MP4 queue note: ${autoRenderNote}`
                  : `Playing "${firstProject.title}" now.`,
        );
        return;
      }

      setNoticeMsg(
        createdProjects.length > 1
          ? `Created ${createdProjects.length} multi-language draft projects.`
          : lastModerationNotice
            ? `Draft saved. Note: ${lastModerationNotice}`
            : editScriptFirst
              ? 'Draft saved. Review or edit your script below before rendering.'
              : 'Draft project saved to your workspace.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateProject = async (project: Project) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/projects/${project.id}/duplicate`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not duplicate project.');
      setProjects((prev) => [data.project as Project, ...prev]);
      setNoticeMsg(`Duplicated "${project.title}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not duplicate project.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStoryboard = async (
    payload: StoryboardSavePayload,
  ): Promise<Project | null> => {
    if (!activeWorkspaceId) return null;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/projects/${payload.projectId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            title: payload.title,
            scenes: payload.scenes,
            components: payload.components,
            versions: payload.versions,
            targetDurationSeconds: payload.targetDurationSeconds,
            voiceLanguage: payload.voiceLanguage,
            voiceGender: payload.voiceGender,
            narratorTone: payload.narratorTone,
            pacing: payload.pacing,
            backgroundMusic: payload.backgroundMusic,
            voiceInstructions: payload.voiceInstructions,
            customAudioAssetId: payload.customAudioAssetId,
            audienceLevel: payload.audienceLevel,
            subjectTrack: payload.subjectTrack,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save storyboard.');
      const updated = data.project as Project;
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditingProject(null);
      setNoticeMsg(`Saved storyboard for "${updated.title}".`);
      return updated;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save storyboard.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadProjectSrt = async (projectId: string, title: string) => {
    if (!activeWorkspaceId) return;
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/projects/${projectId}/srt`,
      );
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error || 'Could not export captions.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'captions'}.srt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not download SRT.');
    }
  };

  const handlePreviewAsset = async (asset: AssetRecord) => {
    if (!activeWorkspaceId) return;
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/${asset.id}/signed-url`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load preview.');
      const rawUrl = data.downloadUrl as string;
      const inlineUrl =
        asset.mimeType.startsWith('video/') || asset.mimeType.startsWith('audio/')
          ? `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}inline=1`
          : rawUrl;
      setPreviewAssetState({ asset, signedUrl: inlineUrl });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load preview.');
    }
  };

  const handleResendInvite = async (invite: WorkspaceInvite) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/invites/${invite.id}/resend`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not resend invite.');
      setInvites((prev) =>
        prev.map((i) => (i.id === invite.id ? (data.invite as WorkspaceInvite) : i)),
      );
      setNoticeMsg(`Refreshed invitation for ${invite.email}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not resend invite.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProject = async (project: Project) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/projects/${project.id}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete project.');
      setProjects((prev) => prev.filter((item) => item.id !== project.id));
      setNoticeMsg(`Removed "${project.title}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete project.');
    } finally {
      setBusy(false);
    }
  };

  const uploadFileToWorkspace = async (file: File): Promise<AssetRecord | null> => {
    if (!activeWorkspaceId) return null;
    const mimeType = inferMimeType(file);
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const presignRes = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/presign-upload`,
        {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            mimeType,
            sizeBytes: file.size,
          }),
        },
      );
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || 'Upload could not be prepared.');
      }

      const uploadRes = await fetch(presignData.uploadUrl as string, {
        method: 'PUT',
        headers: presignData.requiredHeaders as Record<string, string>,
        body: file,
      });
      if (!uploadRes.ok) {
        const uploadErr = await uploadRes.json().catch(() => null);
        await authFetch(
          `/api/workspaces/${activeWorkspaceId}/assets/${(presignData.asset as AssetRecord).id}`,
          { method: 'DELETE' },
        ).catch(() => {});
        throw new Error(
          uploadErr && typeof uploadErr.error === 'string'
            ? uploadErr.error
            : 'Uploading file to storage failed.',
        );
      }

      const confirmRes = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/${(presignData.asset as AssetRecord).id}/confirm-upload`,
        { method: 'POST' },
      );
      const confirmData = await confirmRes.json();
      const savedAsset = (confirmRes.ok ? confirmData.asset : presignData.asset) as AssetRecord;

      setAssets((prev) => [savedAsset, ...prev]);
      setNoticeMsg(`Uploaded "${file.name}" securely.`);
      return savedAsset;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'File upload failed.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleExtractDocumentAsset = async (assetId: string) => {
    if (!activeWorkspaceId) return null;
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/${assetId}/extract`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not extract text from document.');
        return null;
      }
      return data as {
        text: string;
        scenes: Array<{
          id: string;
          header: string;
          narration: string;
          visualPrompt: string;
          durationSeconds: number;
          chapter?: string;
        }>;
        pageCount: number;
        truncated?: boolean;
        detected?: { audienceLevel?: AudienceLevelCode; subjectTrack?: SubjectTrackCode };
      };
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract text from document.');
      return null;
    }
  };

  const handleUploadSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await uploadFileToWorkspace(file);
  };

  const handleDownloadAsset = async (asset: AssetRecord) => {
    if (!activeWorkspaceId) return;
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/${asset.id}/signed-url`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not prepare download link.');
      const link = document.createElement('a');
      link.href = data.downloadUrl as string;
      link.download = asset.originalFilename;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleDeleteAsset = async (asset: AssetRecord) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/assets/${asset.id}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete file.');
      setAssets((prev) => prev.filter((item) => item.id !== asset.id));
      setNoticeMsg(`Deleted "${asset.originalFilename}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete file.');
    } finally {
      setBusy(false);
    }
  };

  const handleInviteMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !inviteEmail.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/invites`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not invite member.');
      setInvites((prev) => [data.invite as WorkspaceInvite, ...prev]);
      setInviteEmail('');
      setNoticeMsg(`Invitation created for ${(data.invite as WorkspaceInvite).email}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not invite member.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeMemberRole = async (member: WorkspaceMember, nextRole: WorkspaceRole) => {
    if (!activeWorkspaceId || member.role === nextRole) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/members/${member.userId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role: nextRole }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update role.');
      setMembers((prev) =>
        prev.map((m) => (m.userId === member.userId ? { ...m, role: nextRole } : m)),
      );
      setNoticeMsg(`Updated ${member.email} to ${nextRole}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update role.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (member: WorkspaceMember) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/members/${member.userId}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove member.');
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
      setNoticeMsg(`Removed ${member.email} from workspace.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove member.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeInvite = async (invite: WorkspaceInvite) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/invites/${invite.id}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not revoke invite.');
      setInvites((prev) => prev.filter((i) => i.id !== invite.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not revoke invite.');
    } finally {
      setBusy(false);
    }
  };

  const handleQueueRender = async (project: Project) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const idempotencyKey = `ui-${project.id}-${Date.now()}`;
      const durationSeconds = Math.min(
        1800,
        Math.max(5, Number(project.specJson?.targetDurationSeconds) || 60),
      );
      const timeoutSeconds = Math.min(1200, Math.max(120, Math.round(durationSeconds * 0.65)));
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/renders`, {
        method: 'POST',
        body: JSON.stringify({
          projectId: project.id,
          idempotencyKey,
          durationSeconds,
          timeoutSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not queue render.');
      setNoticeMsg(`Queued ${durationSeconds}s render for "${project.title}".`);
      await refreshRenders(activeWorkspaceId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not queue render.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRender = async (job: RenderJobRecord) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/renders/${job.id}/cancel`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel render.');
      await refreshRenders(activeWorkspaceId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not cancel render.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryRender = async (job: RenderJobRecord) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/renders/${job.id}/retry`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not retry render.');
      await refreshRenders(activeWorkspaceId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not retry render.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleKillSwitch = async () => {
    if (!activeWorkspaceId || !safetyState) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const nextEnabled = !safetyState.workspaceKillSwitch;
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/safety/kill-switch`, {
        method: 'POST',
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update safety pause setting.');
      setSafetyState((prev) =>
        prev ? { ...prev, workspaceKillSwitch: Boolean(data.workspaceKillSwitch) } : prev,
      );
      setNoticeMsg(
        nextEnabled
          ? 'Rendering and AI actions paused for this workspace.'
          : 'Rendering and AI actions resumed for this workspace.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update safety setting.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordVoiceConsent = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !consentSubjectName.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/voice-consents`, {
        method: 'POST',
        body: JSON.stringify({
          subjectName: consentSubjectName.trim(),
          consentAudioAssetId: consentAudioAssetId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not record speaker consent.');
      setVoiceConsents((prev) => [data.consent as VoiceConsentRecord, ...prev]);
      setConsentSubjectName('');
      setConsentAudioAssetId('');
      setNoticeMsg('Speaker voice consent recorded.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not record speaker consent.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeVoiceConsent = async (consent: VoiceConsentRecord) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/voice-consents/${consent.id}`,
        { method: 'DELETE' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not revoke voice consent.');
      setVoiceConsents((prev) =>
        prev.map((item) =>
          item.id === consent.id ? { ...item, revokedAt: String(data.revokedAt) } : item,
        ),
      );
      setNoticeMsg(`Revoked voice consent for ${consent.subjectName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not revoke voice consent.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAbuseReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!abuseTargetRef.trim() || !abuseDetails.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const res = await authFetch('/api/abuse-reports', {
        method: 'POST',
        body: JSON.stringify({
          workspaceId: activeWorkspaceId || null,
          category: abuseCategory,
          targetRef: abuseTargetRef.trim(),
          details: abuseDetails.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit report.');
      if (isOwner) {
        await refreshSafety(activeWorkspaceId);
      }
      setAbuseTargetRef('');
      setAbuseDetails('');
      setNoticeMsg('Safety report submitted for review.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyShareLink = (project: { id: string; title: string }) => {
    const url = `${window.location.origin}/?project=${encodeURIComponent(project.id)}`;
    void navigator.clipboard?.writeText(url);
    setNoticeMsg(
      `Copied share link for "${project.title}". Workspace members can open it directly.`,
    );
  };

  const handleAssignPlaylist = async (project: Project, nextPlaylistName: string) => {
    if (!activeWorkspaceId || !canEdit) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const cleaned = nextPlaylistName.trim().slice(0, 60);
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/projects/${project.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playlistName: cleaned }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update playlist.');
      await refreshProjects(activeWorkspaceId);
      setAssigningPlaylistProjectId(null);
      setPlaylistInput('');
      setNoticeMsg(
        cleaned
          ? `Added "${project.title}" to playlist "${cleaned}".`
          : `Removed "${project.title}" from its playlist.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update playlist.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportWorkspaceJson = async () => {
    if (!activeWorkspaceId || !isOwner) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/export`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || 'Export failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `brilliant-p-export-${activeWorkspace?.slug || 'workspace'}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNoticeMsg('Workspace data exported as JSON.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not export workspace data.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateRetention = async (nextDays: number) => {
    if (!activeWorkspaceId || !isOwner) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/retention`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retentionDays: nextDays }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update retention policy.');
      setRetentionDays(data.retentionDays as number);
      setNoticeMsg(
        nextDays === 0
          ? 'Uploaded files are set to stay until deleted.'
          : `Uploaded-file retention period set to ${nextDays} days.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update retention policy.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusy(true);
    try {
      const res = await authFetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmEmail: deleteConfirmEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete account.');
      setShowDeleteAccountModal(false);
      setDeleteConfirmEmail('');
      await logOut();
      setNoticeMsg('Your account and solo workspaces have been deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setBusy(false);
    }
  };

  const resolveWorkspaceAssetUrl = useCallback(
    async (assetId: string): Promise<string | null> => {
      if (!activeWorkspaceId) return null;
      try {
        const res = await authFetch(
          `/api/workspaces/${activeWorkspaceId}/assets/${assetId}/signed-url`,
        );
        if (!res.ok) return null;
        const data = await res.json();
        return typeof data.downloadUrl === 'string' ? data.downloadUrl : null;
      } catch {
        return null;
      }
    },
    [activeWorkspaceId],
  );

  const handlePlaySampleVideo = (sample: ShowcaseSampleVideo) => {
    setWatchingIsSample(true);
    setWatchingIsPublic(false);
    setWatchingProject({
      id: sample.id,
      title: sample.title,
      engineType: sample.engineType,
      specJson: {
        coreEngineMode: sample.coreEngineMode,
        visualStyle: sample.visualStyle,
        aspectRatio: sample.aspectRatio,
        targetDurationSeconds: sample.durationSeconds,
        voiceLanguage: sample.voiceLanguage,
        backgroundMusic: sample.backgroundMusic,
        narratorTone: sample.narratorTone,
        penInHand: true,
        scenes: sample.scenes,
      },
    });
  };

  const handleLoadSampleOrTemplate = (input: {
    title: string;
    prompt: string;
    engineType: VideoEngine;
    coreEngineMode?: CoreEngineMode;
    visualStyle?: string;
    aspectRatio?: AspectRatioCode;
    targetDurationSeconds?: number;
    voiceLanguage?: VoiceLanguageCode;
    backgroundMusic?: BackgroundMusicCode;
    narratorTone?: NarratorToneCode;
    penInHand?: boolean;
  }) => {
    setProjectTitle(input.title.slice(0, 120));
    setProjectPrompt(input.prompt);
    setProjectEngine(input.engineType);
    if (input.coreEngineMode) setCoreEngineMode(input.coreEngineMode);
    if (input.visualStyle) {
      setSelectedStyleId(input.visualStyle);
      setSelectedSubStyleId(input.visualStyle);
    }
    if (input.aspectRatio) setAspectRatio(input.aspectRatio);
    if (
      input.targetDurationSeconds === 30 ||
      input.targetDurationSeconds === 60 ||
      input.targetDurationSeconds === 120 ||
      input.targetDurationSeconds === 300 ||
      input.targetDurationSeconds === 600
    ) {
      setTargetDuration(input.targetDurationSeconds);
    }
    if (input.voiceLanguage) setVoiceLanguage(input.voiceLanguage);
    if (input.backgroundMusic) setBackgroundMusic(input.backgroundMusic);
    if (input.narratorTone) setNarratorTone(input.narratorTone);
    if (typeof input.penInHand === 'boolean') setPenInHand(input.penInHand);
    setActiveNavTab('create');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setNoticeMsg(`Loaded "${input.title}" into the composer.`);
  };

  const handleApplyStarterTemplate = (tpl: StarterTemplate) => {
    handleLoadSampleOrTemplate({
      title: tpl.titleTemplate,
      prompt: tpl.promptTemplate,
      engineType: tpl.engineType,
      coreEngineMode: tpl.coreEngineMode,
      visualStyle: tpl.visualStyle,
      aspectRatio: tpl.aspectRatio,
      targetDurationSeconds: tpl.durationSeconds,
      voiceLanguage: tpl.voiceLanguage,
      backgroundMusic: tpl.backgroundMusic,
      narratorTone: tpl.narratorTone,
    });
  };

  const handleSaveCurrentAsTemplate = async (name: string) => {
    if (!activeWorkspaceId || !canEdit) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          engineType: projectEngine,
          specJson: {
            coreEngineMode,
            visualStyle: selectedStyleId,
            subStyle: selectedSubStyleId,
            aspectRatio,
            targetDurationSeconds: targetDuration,
            voiceLanguage,
            voiceGender,
            voiceId,
            narratorTone,
            backgroundMusic,
            penInHand,
            colorMode,
            brandOverlay,
            outroHandle,
            prompt: projectPrompt,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save template.');
      setWorkspaceTemplates((prev) => [data.template as WorkspaceTemplateRecord, ...prev]);
      setNoticeMsg(`Saved reusable template "${name}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteWorkspaceTemplate = async (templateId: string) => {
    if (!activeWorkspaceId || !canEdit) return;
    setBusy(true);
    try {
      const res = await authFetch(
        `/api/workspaces/${activeWorkspaceId}/templates/${templateId}`,
        { method: 'DELETE' },
      );
      if (res.ok) {
        setWorkspaceTemplates((prev) => prev.filter((t) => t.id !== templateId));
        setNoticeMsg('Removed workspace template.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBrandKit = async (nextKit: WorkspaceBrandKit): Promise<boolean> => {
    if (!activeWorkspaceId || !canEdit) return false;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/brand-kit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextKit),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save Brand Kit.');
      setBrandKit({ ...DEFAULT_BRAND_KIT, ...(data.brandKit as Partial<WorkspaceBrandKit>) });
      setNoticeMsg('Workspace Brand Kit saved.');
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save Brand Kit.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShortFromProject = async (
    source: {
      title: string;
      engineType: VideoEngine;
      specJson?: Partial<ProjectSpec>;
    },
    scenesOverride?: ProjectSpec['scenes'],
    titleOverride?: string,
  ) => {
    if (!activeWorkspaceId || !canEdit) return;
    const rawScenes = Array.isArray(scenesOverride)
      ? scenesOverride
      : Array.isArray(source.specJson?.scenes)
        ? source.specJson!.scenes!
        : [];
    const baseTitle = (titleOverride ?? source.title).trim() || source.title;
    const shortScenes = pickShortScenes(rawScenes, 60);
    if (shortScenes.length === 0) {
      setErrorMsg('This project has no scenes to clip into a Short yet.');
      return;
    }
    const shortDur = Math.max(
      10,
      Math.min(60, shortScenes.reduce((s, sc) => s + Math.max(2, Math.round(sc.durationSeconds || 6)), 0)),
    );
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${baseTitle.slice(0, 108)} (Short)`.slice(0, 120),
          engineType: source.engineType,
          visualStyle: source.specJson?.visualStyle ?? 'kinetic-typography',
          coreEngineMode: source.specJson?.coreEngineMode ?? 'canvas',
          aspectRatio: '9:16',
          targetDurationSeconds: shortDur,
          voiceLanguage: source.specJson?.voiceLanguage ?? 'en',
          backgroundMusic: source.specJson?.backgroundMusic ?? 'none',
          audienceLevel: source.specJson?.audienceLevel,
          subjectTrack: source.specJson?.subjectTrack,
          playlistName: source.specJson?.playlistName,
          logoAssetId: source.specJson?.logoAssetId ?? brandKit.logoAssetId ?? null,
          outroHandle: source.specJson?.outroHandle ?? (brandKit.outroHandle || undefined),
          scenes: shortScenes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create 60s Short.');
      const created = data.project as Project;
      setProjects((prev) => [created, ...prev]);
      setWatchingProject(null);
      setEditingProject(created);
      setNoticeMsg(`Created 9:16 Short "${created.title}" (${shortScenes.length} scenes · ${shortDur}s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create 60s Short.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsvEpisodes = async (episodes: ParsedCurriculumEpisode[]): Promise<boolean> => {
    if (!activeWorkspaceId || !canEdit || episodes.length === 0) return false;
    setErrorMsg(null);
    setBusy(true);
    const created: Project[] = [];
    try {
      for (const ep of episodes) {
        const dur = Math.max(
          5,
          Math.min(3600, ep.scenes.reduce((s, sc) => s + Math.max(2, Math.round(sc.durationSeconds || 8)), 0)),
        );
        const res = await authFetch(`/api/workspaces/${activeWorkspaceId}/projects`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: ep.episodeTitle.slice(0, 120),
            engineType: 'whiteboard',
            coreEngineMode: 'canvas',
            visualStyle: selectedStyleId || 'sketch-whiteboard',
            aspectRatio: '16:9',
            targetDurationSeconds: dur,
            playlistName: ep.courseName.slice(0, 60),
            audienceLevel: ep.audienceLevel,
            subjectTrack: ep.subjectTrack,
            logoAssetId: brandKit.logoAssetId ?? null,
            outroHandle: brandKit.outroHandle || undefined,
            scenes: ep.scenes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Failed creating "${ep.episodeTitle}".`);
        created.push(data.project as Project);
      }
      setProjects((prev) => [...created, ...prev]);
      setNoticeMsg(`Imported ${created.length} course episode${created.length === 1 ? '' : 's'} from CSV.`);
      return true;
    } catch (err) {
      if (created.length > 0) {
        setProjects((prev) => [...created, ...prev]);
      }
      setErrorMsg(
        `${err instanceof Error ? err.message : 'CSV course import failed.'}${
          created.length > 0 ? ` (${created.length} earlier episode${created.length === 1 ? '' : 's'} were saved.)` : ''
        }`,
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!authReady) {
    return (
      <main className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-400">
        Loading studio…
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <header className="border-b border-stone-800 bg-stone-950 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400 shrink-0">
              <Film className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-semibold tracking-tight leading-tight text-stone-100">
                Brilliant P
              </p>
              <p className="text-[11px] sm:text-xs text-stone-400 leading-tight hidden sm:block">AI Video Studio</p>
            </div>
          </div>

          {user ? (
            <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-3 min-w-0 max-w-full">
              {workspaces.length > 0 && (
                <label className="sr-only" htmlFor="workspace-select">
                  Active workspace
                </label>
              )}
              {workspaces.length > 0 && (
                <select
                  id="workspace-select"
                  value={activeWorkspaceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setActiveWorkspaceId(nextId);
                    setEditingProject(null);
                    setWatchingProject(null);
                    setShowBrandKitModal(false);
                    setPreviewAssetState(null);
                    setAssigningPlaylistProjectId(null);
                    setShowAccountMenu(false);
                    setErrorMsg(null);
                    setNoticeMsg(null);
                  }}
                  className="bg-stone-900 border border-stone-700 rounded-md px-2 sm:px-3 py-1.5 text-xs sm:text-sm text-stone-100 max-w-[132px] sm:max-w-[220px] truncate focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  {workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name} ({ws.role})
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                className="inline-flex items-center justify-center p-1.5 rounded-md border border-stone-800 bg-stone-900 hover:border-stone-600 text-stone-300 hover:text-stone-100 transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={studioViewMode === 'classic'}
                aria-label="Toggle Classic View"
                onClick={() =>
                  setStudioViewMode((v) => (v === 'modern' ? 'classic' : 'modern'))
                }
                className={`hidden sm:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  studioViewMode === 'classic'
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-600'
                }`}
              >
                <span
                  className={`w-7 h-4 rounded-full relative transition-colors ${
                    studioViewMode === 'classic' ? 'bg-amber-400' : 'bg-stone-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-stone-950 transition-transform ${
                      studioViewMode === 'classic' ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                Classic View
              </button>
              <button
                type="button"
                onClick={() => setShowStyleGallery(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-stone-800 hover:border-stone-600 text-sm text-stone-300 hover:text-stone-100 transition-colors"
              >
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden md:inline">Gallery</span>
              </button>
              <button
                type="button"
                onClick={() => setShowApiModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-stone-800 hover:border-stone-600 text-sm text-stone-300 hover:text-stone-100 transition-colors"
              >
                <Code2 className="w-4 h-4" />
                <span className="hidden lg:inline">API</span>
              </button>
              <button
                type="button"
                onClick={() => setShowWorkspaceForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-sm text-stone-200 transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                <span className="hidden lg:inline">Workspace</span>
              </button>
              <div className="relative">
                <button
                  type="button"
                  aria-label="Open account menu"
                  aria-expanded={showAccountMenu}
                  onClick={() => setShowAccountMenu((v) => !v)}
                  className="w-9 h-9 rounded-full bg-purple-600 hover:bg-purple-500 text-white text-sm font-semibold flex items-center justify-center transition-colors"
                >
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </button>
                {showAccountMenu && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-stone-700 bg-stone-950 shadow-2xl overflow-hidden z-40">
                    <div className="p-4 bg-gradient-to-br from-purple-700 to-purple-900 text-white">
                      <p className="text-sm font-semibold truncate">
                        {user.displayName || 'Creator'}
                      </p>
                      <p className="text-xs text-purple-100/80 truncate">{user.email}</p>
                      <p className="text-[11px] text-purple-200 mt-1.5">
                        Free Plan · {Math.max(0, monthlyQuotaSeconds - usedQuotaSeconds)}s left
                      </p>
                    </div>
                    <div className="p-2 space-y-0.5 text-sm">
                      <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        Create &amp; Manage
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setActiveNavTab('library');
                          setTimeout(() => {
                            document
                              .getElementById('voice-consent-section')
                              ?.scrollIntoView({ behavior: 'smooth' });
                          }, 80);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-stone-200 hover:bg-stone-900 text-left text-xs"
                      >
                        <Mic className="w-4 h-4 text-purple-300" />
                        Voice Clone Consent
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          if (projects[0]) {
                            setEditingProject(projects[0]);
                          } else {
                            setActiveNavTab('library');
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-stone-200 hover:bg-stone-900 text-left text-xs"
                      >
                        <Edit3 className="w-4 h-4 text-stone-400" />
                        Edit Video
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setActiveNavTab('library');
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-stone-200 hover:bg-stone-900 text-left text-xs"
                      >
                        <ListVideo className="w-4 h-4 text-stone-400" />
                        My Library / Playlists
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setActiveNavTab('library');
                          setTimeout(() => {
                            document
                              .getElementById('privacy-data-section')
                              ?.scrollIntoView({ behavior: 'smooth' });
                          }, 80);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-stone-200 hover:bg-stone-900 text-left text-xs"
                      >
                        <ShieldCheck className="w-4 h-4 text-stone-400" />
                        Privacy &amp; Data
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          void handleSignOut();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-red-300 hover:bg-red-950/50 text-left text-xs mt-1"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={busy}
              className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-medium text-sm transition-colors disabled:opacity-60"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-24 md:pb-10">
        {errorMsg && (
          <div
            role="alert"
            className="mb-6 rounded-md border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200"
          >
            {errorMsg}
          </div>
        )}
        {noticeMsg && (
          <div
            role="status"
            className="mb-6 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200"
          >
            {noticeMsg}
          </div>
        )}

        {user && !user.emailVerified && (
          <div className="mb-6 rounded-md border border-amber-500/40 bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-200">
            <div className="flex items-center gap-2">
              <MailCheck className="w-4 h-4 shrink-0" />
              <span>Verify your email address to invite teammates and unlock full access.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleResendVerification()}
                className="px-3 py-1 rounded border border-amber-400/50 hover:bg-amber-500/20 text-xs font-medium"
              >
                Resend link
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRefreshVerification()}
                className="px-3 py-1 rounded bg-amber-500 text-stone-950 text-xs font-semibold hover:bg-amber-400"
              >
                I verified
              </button>
            </div>
          </div>
        )}

        {!user ? (
          <section className="py-10 grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs uppercase tracking-[0.2em] text-amber-400 font-medium">
                Production Video Workspace
              </p>
              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-stone-100">
                Create explainer, whiteboard, and math videos from one workspace.
              </h1>
              <p className="text-lg text-stone-400 max-w-xl leading-relaxed">
                Organize projects across shared team workspaces, upload source media securely, and
                prepare videos for topic-to-video, draw-on animation, Manim code scenes, and lossless
                cuts.
              </p>

              <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-5 max-w-md space-y-4">
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={busy}
                  className="w-full px-5 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  Continue with Google
                </button>

                <div className="flex items-center gap-3 text-xs text-stone-500">
                  <span className="h-px flex-1 bg-stone-800" />
                  <span>or email</span>
                  <span className="h-px flex-1 bg-stone-800" />
                </div>

                {authMode === 'google' ? (
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <button
                      type="button"
                      onClick={() => setAuthMode('signin')}
                      className="hover:text-amber-300 underline-offset-2 hover:underline"
                    >
                      Sign in with email
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('signup')}
                      className="hover:text-amber-300 underline-offset-2 hover:underline"
                    >
                      Create account
                    </button>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleEmailAuthSubmit(e)} className="space-y-3">
                    <div>
                      <label htmlFor="auth-email" className="block text-xs text-stone-400 mb-1">
                        Email
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                    {authMode !== 'reset' && (
                      <div>
                        <label
                          htmlFor="auth-password"
                          className="block text-xs text-stone-400 mb-1"
                        >
                          Password
                        </label>
                        <input
                          id="auth-password"
                          type="password"
                          required
                          minLength={6}
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full px-4 py-2 rounded-md border border-stone-700 hover:border-amber-400 text-sm font-medium text-stone-100 transition-colors disabled:opacity-60"
                    >
                      {authMode === 'signin'
                        ? 'Sign in'
                        : authMode === 'signup'
                          ? 'Create account & verify email'
                          : 'Send password reset link'}
                    </button>
                    <div className="flex items-center justify-between text-xs text-stone-400">
                      <button
                        type="button"
                        onClick={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
                        className="hover:text-amber-300"
                      >
                        {authMode === 'signin' ? 'Need an account?' : 'Have an account?'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthMode('reset')}
                        className="hover:text-amber-300"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 grid gap-4 pt-2">
              {ENGINES.map((engine) => {
                const Icon = engine.icon;
                return (
                  <div
                    key={engine.id}
                    className="rounded-lg border border-stone-800 bg-stone-900/50 p-4 flex items-start gap-4"
                  >
                    <div className="w-9 h-9 rounded-md bg-stone-800 flex items-center justify-center text-amber-400 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-stone-100">{engine.label}</h2>
                      <p className="text-sm text-stone-400 mt-1">{engine.summary}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {showWorkspaceForm && (
              <form
                onSubmit={(e) => void handleCreateWorkspace(e)}
                className="rounded-lg border border-stone-800 bg-stone-900/60 p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
              >
                <div className="flex-1">
                  <label
                    htmlFor="new-ws-name"
                    className="block text-xs uppercase tracking-wider text-stone-400 mb-1.5"
                  >
                    New workspace name
                  </label>
                  <input
                    id="new-ws-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={newWorkspaceName}
                    onChange={(e) => setNewWorkspaceName(e.target.value)}
                    placeholder="e.g. Science Explainers Team"
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-medium transition-colors disabled:opacity-60"
                >
                  Create workspace
                </button>
              </form>
            )}

            {studioViewMode === 'modern' && (
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-stone-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveNavTab('create')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      activeNavTab === 'create'
                        ? 'bg-purple-600/20 text-purple-100 border border-purple-400/40'
                        : 'text-stone-400 hover:text-stone-100 border border-transparent'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNavTab('library')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      activeNavTab === 'library'
                        ? 'bg-purple-600/20 text-purple-100 border border-purple-400/40'
                        : 'text-stone-400 hover:text-stone-100 border border-transparent'
                    }`}
                  >
                    <Folder className="w-4 h-4" />
                    My library ({projects.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNavTab('courses')}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                      activeNavTab === 'courses'
                        ? 'bg-amber-500/20 text-amber-100 border border-amber-400/40'
                        : 'text-stone-400 hover:text-stone-100 border border-transparent'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    Courses
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBrandKitModal(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-amber-200 hover:bg-amber-500/15 border border-stone-800 hover:border-amber-400/40 transition-colors"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/40"
                      style={{ backgroundColor: brandKit.primaryColor }}
                    />
                    Brand Kit
                  </button>
                </div>
                <span className="text-xs text-stone-400">
                  {Math.max(0, monthlyQuotaSeconds - usedQuotaSeconds)}s left this month
                </span>
              </div>
            )}

            {studioViewMode === 'modern' && activeNavTab === 'create' && (
              <ModernComposer
                workspaceName={activeWorkspace?.name ?? null}
                canEdit={canEdit}
                busy={busy}
                monthlyQuotaSeconds={monthlyQuotaSeconds}
                usedQuotaSeconds={usedQuotaSeconds}
                assets={assets}
                projectTitle={projectTitle}
                setProjectTitle={setProjectTitle}
                projectPrompt={projectPrompt}
                setProjectPrompt={setProjectPrompt}
                projectEngine={projectEngine}
                setProjectEngine={setProjectEngine}
                coreEngineMode={coreEngineMode}
                setCoreEngineMode={setCoreEngineMode}
                canvasVariant={canvasVariant}
                setCanvasVariant={setCanvasVariant}
                studioSubMode={studioSubMode}
                setStudioSubMode={setStudioSubMode}
                scriptMode={scriptMode}
                setScriptMode={setScriptMode}
                selectedStylePreset={selectedStylePreset}
                setSelectedStyleId={setSelectedStyleId}
                classicStylePreset={classicStylePreset}
                setClassicStylePreset={setClassicStylePreset}
                customStyleName={customStyleName}
                setCustomStyleName={setCustomStyleName}
                aspectRatio={aspectRatio}
                setAspectRatio={setAspectRatio}
                targetDuration={targetDuration}
                setTargetDuration={setTargetDuration}
                voiceLanguage={voiceLanguage}
                setVoiceLanguage={setVoiceLanguage}
                multiLanguages={multiLanguages}
                setMultiLanguages={setMultiLanguages}
                voiceGender={voiceGender}
                voiceId={voiceId}
                dualVoiceConversational={dualVoiceConversational}
                narratorTone={narratorTone}
                setNarratorTone={setNarratorTone}
                penInHand={penInHand}
                setPenInHand={setPenInHand}
                audioOnly={audioOnly}
                setAudioOnly={setAudioOnly}
                colorMode={colorMode}
                setColorMode={setColorMode}
                resolution={resolution}
                setResolution={setResolution}
                effort={effort}
                setEffort={setEffort}
                pacing={pacing}
                setPacing={setPacing}
                editScriptFirst={editScriptFirst}
                setEditScriptFirst={setEditScriptFirst}
                sceneBoundaryMode={sceneBoundaryMode}
                setSceneBoundaryMode={setSceneBoundaryMode}
                scriptOnlyOnScreenText={scriptOnlyOnScreenText}
                setScriptOnlyOnScreenText={setScriptOnlyOnScreenText}
                ownNarrationMode={ownNarrationMode}
                setOwnNarrationMode={setOwnNarrationMode}
                webcamLayout={webcamLayout}
                setWebcamLayout={setWebcamLayout}
                presenterMode={presenterMode}
                setPresenterMode={setPresenterMode}
                avatarId={avatarId}
                setAvatarId={setAvatarId}
                avatarAssetId={avatarAssetId}
                setAvatarAssetId={setAvatarAssetId}
                logoAssetId={logoAssetId}
                setLogoAssetId={setLogoAssetId}
                characterDescription={characterDescription}
                setCharacterDescription={setCharacterDescription}
                characterRefAssetId={characterRefAssetId}
                setCharacterRefAssetId={setCharacterRefAssetId}
                backgroundMusic={backgroundMusic}
                setBackgroundMusic={setBackgroundMusic}
                brandOverlay={brandOverlay}
                setBrandOverlay={setBrandOverlay}
                outroHandle={outroHandle}
                setOutroHandle={setOutroHandle}
                referenceUrl={referenceUrl}
                setReferenceUrl={setReferenceUrl}
                voiceInstructions={voiceInstructions}
                setVoiceInstructions={setVoiceInstructions}
                videoInstructions={videoInstructions}
                setVideoInstructions={setVideoInstructions}
                customAudioAssetId={customAudioAssetId}
                setCustomAudioAssetId={setCustomAudioAssetId}
                attachedAssetIds={attachedAssetIds}
                setAttachedAssetIds={setAttachedAssetIds}
                mediaDisplayModes={mediaDisplayModes}
                setMediaDisplayModes={setMediaDisplayModes}
                audienceLevel={audienceLevel}
                setAudienceLevel={setAudienceLevel}
                subjectTrack={subjectTrack}
                setSubjectTrack={setSubjectTrack}
                onSubmit={(e) => void handleCreateProject(e)}
                onUploadFile={uploadFileToWorkspace}
                onExtractDocumentAsset={handleExtractDocumentAsset}
                onOpenStyleGallery={() => setShowStyleGallery(true)}
                onOpenVoicePicker={() => setShowVoicePopover(true)}
              />
            )}

            {studioViewMode === 'modern' && activeNavTab === 'create' && (
              <ShowcaseGallerySection
                workspaceTemplates={workspaceTemplates}
                canEdit={canEdit}
                busy={busy}
                onPlaySample={handlePlaySampleVideo}
                onUseSampleAsDraft={(sample) =>
                  handleLoadSampleOrTemplate({
                    title: sample.title,
                    prompt: sample.scenes.map((s) => `${s.header}: ${s.narration}`).join('\n\n'),
                    engineType: sample.engineType,
                    coreEngineMode: sample.coreEngineMode,
                    visualStyle: sample.visualStyle,
                    aspectRatio: sample.aspectRatio,
                    targetDurationSeconds: sample.durationSeconds,
                    voiceLanguage: sample.voiceLanguage,
                    backgroundMusic: sample.backgroundMusic,
                    narratorTone: sample.narratorTone,
                  })
                }
                onApplyStarterTemplate={handleApplyStarterTemplate}
                onApplyWorkspaceTemplate={(tpl) =>
                  handleLoadSampleOrTemplate({
                    title: tpl.name,
                    prompt: tpl.specJson.prompt ?? '',
                    engineType: tpl.engineType,
                    coreEngineMode: tpl.specJson.coreEngineMode,
                    visualStyle: tpl.specJson.visualStyle,
                    aspectRatio: tpl.specJson.aspectRatio,
                    targetDurationSeconds: tpl.specJson.targetDurationSeconds,
                    voiceLanguage: tpl.specJson.voiceLanguage,
                    backgroundMusic: tpl.specJson.backgroundMusic,
                    narratorTone: tpl.specJson.narratorTone,
                    penInHand: tpl.specJson.penInHand,
                  })
                }
                onSaveCurrentAsTemplate={handleSaveCurrentAsTemplate}
                onDeleteWorkspaceTemplate={handleDeleteWorkspaceTemplate}
              />
            )}

            {studioViewMode === 'modern' && activeNavTab === 'courses' && (
              <Suspense
                fallback={
                  <div className="rounded-xl border border-stone-800 bg-stone-900/40 p-8 text-center text-sm text-stone-400">
                    Loading Course Series…
                  </div>
                }
              >
                <CourseSeriesView
                  projects={projects}
                  canEdit={canEdit}
                  brandKit={brandKit}
                  onOpenBrandKit={() => setShowBrandKitModal(true)}
                  onCreateShort={handleCreateShortFromProject}
                  onImportCsvEpisodes={handleImportCsvEpisodes}
                  onPlayProject={(project) => {
                    const full = projects.find((p) => p.id === project.id);
                    if (full) {
                      setWatchingIsSample(false);
                      setWatchingIsPublic(false);
                      setWatchingProject(full);
                    }
                  }}
                  onEditProject={(project) => {
                    const full = projects.find((p) => p.id === project.id);
                    if (full) setEditingProject(full);
                  }}
                  onAssignPlaylist={(project) => {
                    setActiveNavTab('library');
                    setAssigningPlaylistProjectId(project.id);
                    setPlaylistInput(project.specJson?.playlistName ?? '');
                  }}
                  onCreateNew={() => setActiveNavTab('create')}
                />
              </Suspense>
            )}

            <div
              className={
                studioViewMode === 'modern' && (activeNavTab === 'create' || activeNavTab === 'courses')
                  ? 'hidden'
                  : studioViewMode === 'modern'
                    ? 'space-y-6'
                    : 'grid lg:grid-cols-12 gap-8 items-start'
              }
            >
              <section
                className={
                  studioViewMode === 'modern'
                    ? 'hidden'
                    : 'lg:col-span-5 rounded-lg border border-stone-800 bg-stone-900/40 p-6'
                }
              >
                <h1 className="text-xl font-semibold text-stone-100">New video project</h1>
                <p className="text-sm text-stone-400 mt-1">
                  {activeWorkspace
                    ? canEdit
                      ? `Saving to ${activeWorkspace.name}`
                      : `View-only access in ${activeWorkspace.name}`
                    : 'Choose or create a workspace to start.'}
                </p>

                <form onSubmit={(e) => void handleCreateProject(e)} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="project-title" className="block text-sm text-stone-300 mb-1">
                      Project title
                    </label>
                    <input
                      id="project-title"
                      type="text"
                      required
                      disabled={!canEdit}
                      minLength={2}
                      maxLength={120}
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      placeholder="How neural networks learn"
                      className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                    />
                  </div>

                  <fieldset className="space-y-2.5" disabled={!canEdit}>
                    <div className="flex items-center justify-between gap-2">
                      <legend className="text-sm text-stone-300">Core creation engine</legend>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        {ENGINES.filter((eng) => eng.id === 'manim' || eng.id === 'trim').map((eng) => (
                          <button
                            key={eng.id}
                            type="button"
                            onClick={() => {
                              setProjectEngine(eng.id);
                              const firstSub = ENGINE_SUB_STYLES[eng.id][0];
                              if (firstSub) {
                                setSelectedSubStyleId(firstSub.id);
                                setSelectedStyleId(firstSub.stylePresetId);
                              }
                            }}
                            className={`px-2 py-0.5 rounded border transition-colors ${
                              projectEngine === eng.id
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {eng.id === 'manim' ? 'Math/Code' : 'Lossless Trim'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {CORE_ENGINE_MODES.map((mode) => {
                        const isSelected =
                          coreEngineMode === mode.code &&
                          projectEngine !== 'manim' &&
                          projectEngine !== 'trim';
                        return (
                          <button
                            key={mode.code}
                            type="button"
                            onClick={() => {
                              setCoreEngineMode(mode.code);
                              setProjectEngine(mode.dbEngine);
                              setAudioOnly(mode.code === 'audio_only');
                              if (mode.code === 'canvas') {
                                setPenInHand(true);
                              } else if (mode.code === 'sketch') {
                                setPenInHand(false);
                              }
                              const firstSub = ENGINE_SUB_STYLES[mode.dbEngine][0];
                              if (firstSub) {
                                setSelectedSubStyleId(firstSub.id);
                                setSelectedStyleId(firstSub.stylePresetId);
                              }
                            }}
                            className={`text-left rounded-md border px-2.5 py-2 transition-colors disabled:opacity-50 ${
                              isSelected
                                ? 'border-amber-400 bg-amber-500/10 text-amber-100'
                                : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                            }`}
                          >
                            <p className="text-xs font-semibold">{mode.label}</p>
                            <p className="text-[10px] text-stone-400 truncate mt-0.5">
                              {mode.tagline}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {coreEngineMode === 'canvas' && projectEngine === 'whiteboard' && (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 text-xs">
                        <span className="text-stone-400">Canvas layout</span>
                        <div className="flex gap-1">
                          {(['compact', 'expanded'] as const).map((variant) => (
                            <button
                              key={variant}
                              type="button"
                              onClick={() => setCanvasVariant(variant)}
                              className={`px-2 py-0.5 rounded capitalize border text-[11px] ${
                                canvasVariant === variant
                                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                  : 'border-stone-800 text-stone-400 hover:text-stone-200'
                              }`}
                            >
                              {variant}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {coreEngineMode === 'sketch' && projectEngine === 'whiteboard' && (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 text-[11px]">
                        <span className="text-stone-300">
                          Sketch exclusive: frame-level Reference Image upload enabled in Storyboard Editor.
                        </span>
                      </div>
                    )}

                    {coreEngineMode === 'studio' && projectEngine === 'topic' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-800 bg-stone-950/60 p-2">
                        <div className="flex flex-wrap gap-1">
                          {(
                            [
                              { code: '2d', label: '2D Animation' },
                              { code: '3d', label: '3D Animation' },
                              { code: 'enhanced_whiteboard', label: 'Enhanced Whiteboard' },
                            ] as const
                          ).map((sub) => (
                            <button
                              key={sub.code}
                              type="button"
                              onClick={() => setStudioSubMode(sub.code)}
                              className={`px-2 py-1 rounded border text-[11px] ${
                                studioSubMode === sub.code
                                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                  : 'border-stone-800 text-stone-400 hover:text-stone-200'
                              }`}
                            >
                              {sub.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowStyleGallery(true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-purple-600/20 border border-purple-400/40 text-purple-200 hover:bg-purple-600/30 text-[11px]"
                        >
                          <Eye className="w-3 h-3" />
                          Preview
                        </button>
                      </div>
                    )}
                  </fieldset>

                  <div className="space-y-1.5">
                    <span className="block text-xs uppercase tracking-wider text-stone-400">
                      Input pipeline
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SCRIPT_MODE_TEMPLATES.map((tpl) => {
                        const active = scriptMode === tpl.code;
                        return (
                          <button
                            key={tpl.code}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => setScriptMode(tpl.code)}
                            className={`text-left rounded-md border px-2.5 py-2 transition-colors disabled:opacity-50 ${
                              active
                                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                            }`}
                          >
                            <p className="text-xs font-medium">{tpl.label}</p>
                            <p className="text-[10px] text-stone-400 truncate mt-0.5">
                              {tpl.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {scriptMode === 'own_narration' && (
                    <OwnNarrationPanel
                      mode={ownNarrationMode}
                      webcamLayout={webcamLayout}
                      canEdit={canEdit}
                      onModeChange={setOwnNarrationMode}
                      onWebcamLayoutChange={setWebcamLayout}
                      onUploadRecordedFile={async (file) => {
                        const uploaded = await uploadFileToWorkspace(file);
                        if (uploaded) {
                          setCustomAudioAssetId(uploaded.id);
                          setAttachedAssetIds((prev) =>
                            prev.includes(uploaded.id) ? prev : [uploaded.id, ...prev].slice(0, 10),
                          );
                        }
                      }}
                    />
                  )}

                  {coreEngineMode !== 'audio_only' && !audioOnly && (
                    <fieldset className="space-y-2.5" disabled={!canEdit}>
                      <div className="flex items-center justify-between gap-2">
                        <legend className="text-sm text-stone-300">Visual style</legend>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setShowStyleGallery(true)}
                            className="text-[11px] text-stone-300 hover:text-amber-200 underline-offset-2 hover:underline"
                          >
                            Explore gallery
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAllStyles((v) => !v)}
                            className="text-[11px] text-amber-300 hover:underline"
                          >
                            {showAllStyles ? 'Engine presets' : `All ${VISUAL_STYLES.length}`}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="classic-style-preset" className="block text-[11px] text-stone-400 mb-1">
                            Classic style preset
                          </label>
                          <select
                            id="classic-style-preset"
                            value={classicStylePreset}
                            onChange={(e) => {
                              const id = e.target.value;
                              setClassicStylePreset(id);
                              const preset = CLASSIC_STYLE_PRESETS.find((p) => p.id === id);
                              if (preset) {
                                setSelectedStyleId(preset.mapsToStyleId);
                                if (id === 'pen_in_hand') setPenInHand(true);
                                if (id === 'chalkboard_bow') setColorMode('bw');
                              }
                            }}
                            className="w-full bg-stone-950 border border-stone-700 rounded-md px-2 py-1.5 text-xs text-stone-100"
                          >
                            {CLASSIC_STYLE_PRESETS.map((preset) => (
                              <option key={preset.id} value={preset.id}>
                                {preset.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="custom-style-name" className="block text-[11px] text-stone-400 mb-1">
                            Custom style label
                          </label>
                          <input
                            id="custom-style-name"
                            type="text"
                            maxLength={80}
                            value={customStyleName}
                            onChange={(e) => setCustomStyleName(e.target.value)}
                            placeholder="e.g. Brand Notebook"
                            className="w-full bg-stone-950 border border-stone-700 rounded-md px-2.5 py-1.5 text-xs text-stone-100"
                          />
                        </div>
                      </div>

                      {!showAllStyles ? (
                        <div className="flex flex-wrap gap-1.5">
                          {engineSubStyles.map((sub) => {
                            const active = selectedSubStyleId === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  setSelectedSubStyleId(sub.id);
                                  setSelectedStyleId(sub.stylePresetId);
                                }}
                                className={`px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                                  active
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                    : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                {sub.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {STYLE_CATEGORIES.map((category) => (
                              <button
                                key={category}
                                type="button"
                                onClick={() => setStyleCategory(category)}
                                className={`px-2 py-1 rounded text-[11px] border transition-colors ${
                                  styleCategory === category
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                    : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                                }`}
                              >
                                {category}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
                            {filteredStyles.map((style) => {
                              const isSelected = style.id === selectedStylePreset.id;
                              return (
                                <button
                                  key={style.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedStyleId(style.id);
                                    setSelectedSubStyleId(style.id);
                                    setProjectEngine(style.recommendedEngine);
                                    setAspectRatio(style.defaultAspectRatio);
                                  }}
                                  className={`text-left rounded-md border px-2.5 py-2 transition-colors disabled:opacity-50 ${
                                    isSelected
                                      ? 'border-amber-400 bg-amber-500/10 text-amber-100'
                                      : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                                  }`}
                                >
                                  <p className="text-xs font-medium truncate">{style.shortLabel}</p>
                                  <p className="text-[10px] text-stone-400 truncate mt-0.5">
                                    {style.accentTag}
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      )}

                      <StylePreviewCard
                        stylePreset={selectedStylePreset}
                        voiceLanguage={voiceLanguage}
                        aspectRatio={aspectRatio}
                        onApplySample={() => {
                          setProjectTitle(selectedStylePreset.sampleTitle);
                          setProjectPrompt(selectedStylePreset.samplePrompt);
                          setProjectEngine(selectedStylePreset.recommendedEngine);
                          setAspectRatio(selectedStylePreset.defaultAspectRatio);
                        }}
                      />
                    </fieldset>
                  )}

                  {scriptMode !== 'own_narration' ? (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="voice-language" className="block text-sm text-stone-300 mb-1">
                            Language ({VOICE_LANGUAGES.length})
                          </label>
                          <select
                            id="voice-language"
                            disabled={!canEdit}
                            value={voiceLanguage}
                            onChange={(e) => {
                              const next = e.target.value as VoiceLanguageCode;
                              setVoiceLanguage(next);
                              setMultiLanguages((prev) =>
                                prev.length <= 1 ? [next] : prev.includes(next) ? prev : [...prev.slice(0, 9), next],
                              );
                            }}
                            className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                          >
                            {VOICE_LANGUAGES.map((lang) => (
                              <option key={lang.code} value={lang.code}>
                                {lang.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <span className="block text-sm text-stone-300 mb-1">Narrator tone</span>
                          <div className="grid grid-cols-3 gap-1">
                            {NARRATOR_TONES.map((tone) => (
                              <button
                                key={tone.code}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setNarratorTone(tone.code)}
                                className={`rounded border px-1.5 py-2 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                                  narratorTone === tone.code
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                    : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                                }`}
                              >
                                {tone.label === 'Conversational' ? 'Casual' : tone.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-md border border-stone-800 bg-stone-950/60 p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-stone-300">
                            Multi-language batch ({multiLanguages.length}/10)
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowMultiLangBatch((v) => !v)}
                            className="text-amber-300 hover:underline text-[11px]"
                          >
                            {showMultiLangBatch ? 'Hide languages' : 'Select multiple'}
                          </button>
                        </div>
                        {showMultiLangBatch && (
                          <div className="grid grid-cols-3 gap-1 max-h-32 overflow-y-auto pr-1">
                            {VOICE_LANGUAGES.map((lang) => {
                              const checked = multiLanguages.includes(lang.code);
                              return (
                                <button
                                  key={lang.code}
                                  type="button"
                                  disabled={!canEdit || (!checked && multiLanguages.length >= 10)}
                                  onClick={() =>
                                    setMultiLanguages((prev) =>
                                      prev.includes(lang.code)
                                        ? prev.length > 1
                                          ? prev.filter((c) => c !== lang.code)
                                          : prev
                                        : [...prev, lang.code].slice(0, 10),
                                    )
                                  }
                                  className={`px-1.5 py-1 rounded border text-[10px] truncate text-left disabled:opacity-40 ${
                                    checked
                                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                      : 'border-stone-800 bg-stone-900 text-stone-400 hover:text-stone-200'
                                  }`}
                                >
                                  {lang.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-100 px-3 py-2">
                      Own Narration mode active — AI duration, voice gender, and language dropdowns are overridden by your uploaded or recorded audio.
                    </p>
                  )}

                  <div className="space-y-2.5">
                    {coreEngineMode !== 'audio_only' && !audioOnly && (
                      <div>
                        <span className="block text-sm text-stone-300 mb-1">Orientation / ratio</span>
                        <div className="grid grid-cols-3 gap-2">
                          {ASPECT_RATIOS.map((ratio) => (
                            <button
                              key={ratio.code}
                              type="button"
                              disabled={!canEdit}
                              onClick={() => setAspectRatio(ratio.code)}
                              className={`rounded-md border px-2 py-1.5 text-center transition-colors disabled:opacity-50 ${
                                aspectRatio === ratio.code
                                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                  : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
                              }`}
                            >
                              <p className="text-xs font-semibold">{ratio.label}</p>
                              <p className="text-[10px] text-stone-400 truncate">{ratio.hint}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {scriptMode !== 'own_narration' && (
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-sm text-stone-300">Target duration</span>
                          <span className="text-stone-400">
                            {targetDuration > monthlyQuotaSeconds - usedQuotaSeconds
                              ? `Exceeds remaining ${Math.max(0, monthlyQuotaSeconds - usedQuotaSeconds)}s quota`
                              : `${quotaAfterDraft}s / ${monthlyQuotaSeconds}s left after`}
                          </span>
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                          {DURATION_PRESETS.map((preset) => (
                            <button
                              key={preset.seconds}
                              type="button"
                              disabled={!canEdit}
                              onClick={() => setTargetDuration(preset.seconds)}
                              className={`rounded-md border py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                                targetDuration === preset.seconds
                                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                  : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="bg-music" className="block text-xs text-stone-300 mb-1">
                          Background music
                        </label>
                        <select
                          id="bg-music"
                          disabled={!canEdit}
                          value={backgroundMusic}
                          onChange={(e) => setBackgroundMusic(e.target.value as BackgroundMusicCode)}
                          className="w-full bg-stone-950 border border-stone-700 rounded-md px-2 py-1.5 text-xs text-stone-100"
                        >
                          {BACKGROUND_MUSIC_TRACKS.map((track) => (
                            <option key={track.code} value={track.code}>
                              {track.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="block text-xs text-stone-300 mb-1">Pacing</span>
                        <div className="grid grid-cols-2 gap-1">
                          {(['normal', 'fast'] as const).map((p) => (
                            <button
                              key={p}
                              type="button"
                              disabled={!canEdit}
                              onClick={() => setPacing(p)}
                              className={`rounded-md border py-1.5 text-xs capitalize ${
                                pacing === p
                                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                  : 'border-stone-800 bg-stone-950 text-stone-400 hover:border-stone-600'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {coreEngineMode !== 'audio_only' && !audioOnly && (
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="block text-[11px] text-stone-400 mb-1">Resolution</span>
                          <div className="grid grid-cols-2 gap-1">
                            {(['720p', '1080p'] as const).map((res) => (
                              <button
                                key={res}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setResolution(res)}
                                className={`rounded border py-1 text-[10px] ${
                                  resolution === res
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                    : 'border-stone-800 bg-stone-950 text-stone-400'
                                }`}
                              >
                                {res}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="block text-[11px] text-stone-400 mb-1">Color mode</span>
                          <div className="grid grid-cols-2 gap-1">
                            {([
                              { code: 'color', label: 'Color' },
                              { code: 'bw', label: 'B&W' },
                            ] as const).map((cm) => (
                              <button
                                key={cm.code}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setColorMode(cm.code)}
                                className={`rounded border py-1 text-[10px] ${
                                  colorMode === cm.code
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                    : 'border-stone-800 bg-stone-950 text-stone-400'
                                }`}
                              >
                                {cm.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label htmlFor="scene-boundary" className="block text-[11px] text-stone-400 mb-1">
                            Scene split
                          </label>
                          <select
                            id="scene-boundary"
                            disabled={!canEdit}
                            value={sceneBoundaryMode}
                            onChange={(e) =>
                              setSceneBoundaryMode(e.target.value as SceneBoundaryModeCode)
                            }
                            className="w-full bg-stone-950 border border-stone-800 rounded px-1.5 py-1 text-[10px] text-stone-200"
                          >
                            <option value="auto">Auto</option>
                            <option value="sentence">Sentence</option>
                            <option value="manual">Manual</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <span className="block text-[11px] text-stone-400">Effort level</span>
                      <div className="grid grid-cols-4 gap-1">
                        {(['low', 'medium', 'high', 'xhigh'] as const).map((ef) => (
                          <button
                            key={ef}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => setEffort(ef)}
                            className={`rounded border py-1 text-[10px] uppercase font-medium ${
                              effort === ef
                                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                : 'border-stone-800 bg-stone-950 text-stone-400'
                            }`}
                          >
                            {ef}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      {scriptMode !== 'own_narration' && (
                        <div>
                          <span className="block text-sm text-stone-300 mb-1">Voice</span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {VOICE_GENDERS.map((g) => (
                              <button
                                key={g.code}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setVoiceGender(g.code)}
                                className={`rounded-md border py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                                  voiceGender === g.code
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                    : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
                                }`}
                              >
                                {g.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex flex-col justify-end gap-1.5 text-xs col-span-1">
                        <label className="flex items-center justify-between rounded-md border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 cursor-pointer">
                          <span className="text-stone-200">Edit script first</span>
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={editScriptFirst}
                            onChange={(e) => setEditScriptFirst(e.target.checked)}
                            className="w-3.5 h-3.5 accent-amber-400"
                          />
                        </label>
                        {coreEngineMode === 'canvas' && (
                          <label className="flex items-center justify-between rounded-md border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 cursor-pointer">
                            <span className="text-stone-200">Pen in hand</span>
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={penInHand}
                              onChange={(e) => setPenInHand(e.target.checked)}
                              className="w-3.5 h-3.5 accent-amber-400"
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    {(coreEngineMode === 'canvas' || coreEngineMode === 'sketch') && (
                      <label className="flex items-center justify-between rounded-md border border-stone-800 bg-stone-950/60 px-2.5 py-1.5 cursor-pointer text-xs">
                        <span className="text-stone-200">
                          On-screen text from script only
                        </span>
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={scriptOnlyOnScreenText}
                          onChange={(e) => setScriptOnlyOnScreenText(e.target.checked)}
                          className="w-3.5 h-3.5 accent-amber-400"
                        />
                      </label>
                    )}

                    <p className="text-[11px] text-stone-400">
                      Voice cloning requires a signed consent record in the{' '}
                      <span className="text-amber-300">Safety &amp; Voice Consent Ledger</span> below.
                    </p>
                  </div>

                  {projectEngine === 'trim' && (
                    <div>
                      <label htmlFor="trim-source-asset" className="block text-sm text-stone-300 mb-1">
                        Source media clip (Media library)
                      </label>
                      <select
                        id="trim-source-asset"
                        disabled={!canEdit}
                        value={sourceAssetId}
                        onChange={(e) => setSourceAssetId(e.target.value)}
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      >
                        <option value="">Select uploaded video or audio…</option>
                        {assets
                          .filter((a) => a.mimeType.startsWith('video/') || a.mimeType.startsWith('audio/'))
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.originalFilename}
                            </option>
                          ))}
                      </select>
                      {sourceAssetId && (
                        <p className="text-[11px] text-amber-300 mt-1">
                          Trim window: {trimStartSec.toFixed(1)}s → {trimEndSec.toFixed(1)}s
                        </p>
                      )}
                    </div>
                  )}

                  {coreEngineMode !== 'audio_only' && !audioOnly && (
                    <div className="rounded-md border border-stone-800 bg-stone-950/60 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-stone-200 flex items-center gap-1.5">
                          <Wand2 className="w-3.5 h-3.5 text-amber-400" />
                          AI Presenter &amp; Webcam Layout
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { code: 'none', label: 'None' },
                          { code: 'avatar', label: 'AI Avatar' },
                          { code: 'webcam', label: 'Webcam' },
                        ] as const).map((pm) => (
                          <button
                            key={pm.code}
                            type="button"
                            disabled={!canEdit}
                            onClick={() => setPresenterMode(pm.code)}
                            className={`rounded border py-1 text-[11px] ${
                              presenterMode === pm.code
                                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-stone-200'
                            }`}
                          >
                            {pm.label}
                          </button>
                        ))}
                      </div>

                      {presenterMode === 'avatar' && (
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            aria-label="Built-in presenter avatar"
                            disabled={!canEdit}
                            value={avatarId}
                            onChange={(e) => setAvatarId(e.target.value)}
                            className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-100"
                          >
                            {BUILT_IN_AVATARS.map((av) => (
                              <option key={av.id} value={av.id}>
                                {av.label}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Custom selfie avatar image"
                            disabled={!canEdit}
                            value={avatarAssetId}
                            onChange={(e) => setAvatarAssetId(e.target.value)}
                            className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-100"
                          >
                            <option value="">Or upload selfie…</option>
                            {assets
                              .filter((a) => a.mimeType.startsWith('image/'))
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.originalFilename}
                                </option>
                              ))}
                          </select>
                        </div>
                      )}

                      {presenterMode !== 'none' && (
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-stone-400">PiP layout</span>
                          <div className="flex gap-1">
                            {([
                              { code: 'pip_circle', label: 'Round circle' },
                              { code: 'split_screen', label: aspectRatio === '9:16' ? 'Top / bottom' : 'Split-screen' },
                            ] as const).map((ly) => (
                              <button
                                key={ly.code}
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setWebcamLayout(ly.code)}
                                className={`px-2 py-0.5 rounded border ${
                                  webcamLayout === ly.code
                                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                    : 'border-stone-800 text-stone-400'
                                }`}
                              >
                                {ly.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="pt-1 border-t border-stone-800 space-y-1.5">
                        <span className="block text-[11px] text-stone-400">
                          Character consistency (Beta)
                        </span>
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={300}
                          value={characterDescription}
                          onChange={(e) => setCharacterDescription(e.target.value)}
                          placeholder="e.g. Young software mentor in navy hoodie with glasses"
                          className="w-full bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                        />
                        {assets.some((a) => a.mimeType.startsWith('image/')) && (
                          <select
                            aria-label="Character reference image"
                            disabled={!canEdit}
                            value={characterRefAssetId}
                            onChange={(e) => setCharacterRefAssetId(e.target.value)}
                            className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] text-stone-200"
                          >
                            <option value="">No reference image</option>
                            {assets
                              .filter((a) => a.mimeType.startsWith('image/'))
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  Ref: {a.originalFilename}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="rounded-md border border-stone-800 bg-stone-950/60 p-3 space-y-2">
                    <label className="flex items-center justify-between gap-3 cursor-pointer text-sm">
                      <span className="text-stone-200">Stamp Brilliant P logo &amp; outro card</span>
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={brandOverlay}
                        onChange={(e) => setBrandOverlay(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                    </label>
                    {brandOverlay && (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={64}
                          value={outroHandle}
                          onChange={(e) => setOutroHandle(e.target.value)}
                          placeholder="Outro handle or QR label (e.g. @brilliantp)"
                          className="w-full bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        {assets.some((a) => a.mimeType.startsWith('image/')) && (
                          <select
                            aria-label="Custom logo image"
                            disabled={!canEdit}
                            value={logoAssetId}
                            onChange={(e) => setLogoAssetId(e.target.value)}
                            className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] text-stone-200"
                          >
                            <option value="">Default Brilliant P logo</option>
                            {assets
                              .filter((a) => a.mimeType.startsWith('image/'))
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  Logo: {a.originalFilename}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-md border border-stone-800 bg-stone-950/60 p-3 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-stone-200">
                      <Link2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Reference style video URL (metadata only)</span>
                    </div>
                    <input
                      type="url"
                      disabled={!canEdit}
                      maxLength={300}
                      value={referenceUrl}
                      onChange={(e) => setReferenceUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=... (YouTube/Instagram/TikTok)"
                      className="w-full bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label htmlFor="voice-instructions" className="block text-xs text-stone-300 mb-1">
                        Voice instructions (optional)
                      </label>
                      <input
                        id="voice-instructions"
                        type="text"
                        disabled={!canEdit}
                        maxLength={500}
                        value={voiceInstructions}
                        onChange={(e) => setVoiceInstructions(e.target.value)}
                        placeholder="e.g. Enthusiastic pace, pause before key tips, warm tone"
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                      />
                    </div>
                    <div>
                      <label htmlFor="video-instructions" className="block text-xs text-stone-300 mb-1">
                        Video instructions (optional)
                      </label>
                      <input
                        id="video-instructions"
                        type="text"
                        disabled={!canEdit}
                        maxLength={500}
                        value={videoInstructions}
                        onChange={(e) => setVideoInstructions(e.target.value)}
                        placeholder="e.g. Show more diagrams, skip long intro, bold callouts"
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  {assets.length > 0 && (
                    <div className="rounded-md border border-stone-800 bg-stone-950/60 p-3 space-y-2.5">
                      <div>
                        <label htmlFor="custom-audio-asset" className="block text-xs text-stone-300 mb-1">
                          Linked narration audio (optional)
                        </label>
                        <select
                          id="custom-audio-asset"
                          disabled={!canEdit}
                          value={customAudioAssetId}
                          onChange={(e) => setCustomAudioAssetId(e.target.value)}
                          className="w-full bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                        >
                          <option value="">Use narration script plan</option>
                          {assets
                            .filter((a) => a.mimeType.startsWith('audio/'))
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.originalFilename}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <p className="text-xs text-stone-300 mb-1.5 flex items-center gap-1.5">
                          <Paperclip className="w-3.5 h-3.5 text-amber-400" />
                          <span>Attach media or PDFs ({attachedAssetIds.length}/10)</span>
                        </p>
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {assets.map((asset) => {
                            const checked = attachedAssetIds.includes(asset.id);
                            const mode = mediaDisplayModes[asset.id] ?? 'still';
                            return (
                              <div
                                key={asset.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <button
                                  type="button"
                                  disabled={!canEdit || (!checked && attachedAssetIds.length >= 10)}
                                  onClick={() =>
                                    setAttachedAssetIds((prev) =>
                                      prev.includes(asset.id)
                                        ? prev.filter((id) => id !== asset.id)
                                        : [...prev, asset.id].slice(0, 10),
                                    )
                                  }
                                  className={`px-2 py-1 rounded border text-[11px] truncate flex-1 text-left transition-colors disabled:opacity-40 ${
                                    checked
                                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                      : 'border-stone-800 bg-stone-900 text-stone-400 hover:text-stone-200'
                                  }`}
                                >
                                  {asset.originalFilename}
                                </button>
                                {checked && asset.mimeType.startsWith('image/') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMediaDisplayModes((prev) => ({
                                        ...prev,
                                        [asset.id]: mode === 'still' ? 'animated' : 'still',
                                      }))
                                    }
                                    className="px-1.5 py-1 rounded border border-stone-700 bg-stone-950 text-[10px] text-amber-200 shrink-0 capitalize"
                                  >
                                    {mode}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="project-prompt" className="block text-sm text-stone-300">
                        {scriptMode === 'own_script'
                          ? 'Exact narration script'
                          : scriptMode === 'pdf_document'
                            ? 'Document / PDF / notes instructions'
                            : scriptMode === 'own_narration'
                              ? 'Notes matching your narration'
                              : 'Topic or creative brief'}
                      </label>
                      <span className="text-[11px] text-stone-500">
                        {projectPrompt.length.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()}
                      </span>
                    </div>
                    <textarea
                      id="project-prompt"
                      rows={3}
                      disabled={!canEdit}
                      maxLength={MAX_PROMPT_LENGTH}
                      value={projectPrompt}
                      onChange={(e) => setProjectPrompt(e.target.value)}
                      placeholder={
                        SCRIPT_MODE_TEMPLATES.find((t) => t.code === scriptMode)?.placeholder ??
                        'Key concepts, target length, tone, or scene notes…'
                      }
                      className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy || !activeWorkspaceId || !canEdit}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    {multiLanguages.length > 1 && scriptMode !== 'own_narration'
                      ? `Save ${multiLanguages.length} language drafts`
                      : editScriptFirst
                        ? 'Save & open script editor'
                        : 'Save draft project'}
                  </button>
                </form>
              </section>

              <div className={studioViewMode === 'modern' ? 'space-y-6' : 'lg:col-span-7 space-y-6'}>
                <section className="rounded-lg border border-stone-800 bg-stone-900/40 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="text-lg font-semibold text-stone-100">Projects</h2>
                    <span className="text-xs text-stone-400">
                      {filteredProjects.length} of {projects.length}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 mb-4">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={projectSearch}
                        onChange={(e) => setProjectSearch(e.target.value)}
                        placeholder="Search projects…"
                        aria-label="Search projects"
                        className="w-full bg-stone-950 border border-stone-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                    </div>
                    <select
                      aria-label="Filter projects by status"
                      value={projectStatusFilter}
                      onChange={(e) => setProjectStatusFilter(e.target.value)}
                      className="bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs text-stone-200"
                    >
                      <option value="all">All statuses</option>
                      <option value="draft">Draft</option>
                      <option value="queued">Queued</option>
                      <option value="rendering">Rendering</option>
                      <option value="ready">Ready</option>
                      <option value="failed">Failed</option>
                    </select>
                    <select
                      aria-label="Filter projects by playlist"
                      value={playlistFilter}
                      onChange={(e) => setPlaylistFilter(e.target.value)}
                      className="bg-stone-950 border border-stone-800 rounded-md px-2.5 py-1.5 text-xs text-stone-200"
                    >
                      <option value="all">All playlists</option>
                      <option value="__none__">No playlist</option>
                      {availablePlaylists.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredProjects.length === 0 ? (
                    <p className="text-sm text-stone-400 py-6">
                      {projects.length === 0
                        ? 'No projects in this workspace yet. Create your first draft on the left.'
                        : 'No projects match your current search or filter.'}
                    </p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-3">
                      {filteredProjects.map((project) => {
                        const stylePreset = getVisualStylePreset(project.specJson?.visualStyle);
                        const estSeconds = project.specJson?.targetDurationSeconds ?? 60;
                        const coreMode = project.specJson?.coreEngineMode;
                        const modeLabel =
                          project.engineType === 'manim'
                            ? 'Math/Code'
                            : project.engineType === 'trim'
                              ? 'Lossless Trim'
                              : coreMode === 'audio_only' || project.specJson?.audioOnly
                                ? 'Audio-Only'
                                : coreMode === 'sketch'
                                  ? 'Sketch'
                                  : coreMode === 'studio'
                                    ? 'Studio'
                                    : 'Canvas';
                        const latestJob = renderJobs.find(
                          (j) => j.projectId === project.id && j.status === 'succeeded' && j.outputAssetId,
                        );
                        const activeRenderJob = renderJobs.find(
                          (j) =>
                            j.projectId === project.id &&
                            (j.status === 'queued' || j.status === 'running'),
                        );
                        const isAudio = coreMode === 'audio_only' || Boolean(project.specJson?.audioOnly);
                        return (
                          <article
                            key={project.id}
                            className="rounded-lg border border-stone-800 bg-stone-950/70 overflow-hidden flex flex-col justify-between"
                          >
                            <div className="p-3.5 border-b border-stone-800/80 bg-gradient-to-br from-stone-900 to-stone-950 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingProject(project)}
                                  className="text-left text-sm font-semibold text-stone-100 hover:text-amber-300 truncate block max-w-full"
                                >
                                  {project.title}
                                </button>
                                <span
                                  className={`text-[11px] font-medium shrink-0 ${
                                    latestJob?.outputAssetId
                                      ? 'text-emerald-300'
                                      : activeRenderJob
                                        ? 'text-amber-300'
                                        : 'text-purple-300'
                                  }`}
                                >
                                  {latestJob?.outputAssetId
                                    ? 'MP4 Ready'
                                    : activeRenderJob
                                      ? 'Rendering…'
                                      : modeLabel}
                                </span>
                              </div>
                              <p className="text-xs text-stone-400 truncate">
                                {isAudio
                                  ? 'Podcast Narration + Music'
                                  : project.specJson?.customStyleName || stylePreset.shortLabel}
                                <span aria-hidden="true"> · </span>
                                {getNarratorVoiceLabel(
                                  project.specJson?.voiceId,
                                  project.specJson?.voiceGender,
                                )}
                                {project.specJson?.dualVoiceConversational ? ' (Dual)' : ''}
                              </p>
                              <p className="text-[11px] text-stone-400">
                                <span className="text-amber-300">~{estSeconds}s</span>
                                {!isAudio && project.specJson?.aspectRatio && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span>{project.specJson.aspectRatio}</span>
                                  </>
                                )}
                                <span aria-hidden="true"> · </span>
                                <span>{getVoiceLanguageLabel(project.specJson?.voiceLanguage)}</span>
                                <span aria-hidden="true"> · </span>
                                <span className="capitalize text-stone-200">{project.status}</span>
                                {project.specJson?.playlistName && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    <span className="text-purple-300">{project.specJson.playlistName}</span>
                                  </>
                                )}
                              </p>
                              {assigningPlaylistProjectId === project.id && canEdit && (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void handleAssignPlaylist(project, playlistInput);
                                  }}
                                  className="flex items-center gap-1.5 pt-1"
                                >
                                  <input
                                    type="text"
                                    list="workspace-playlists-list"
                                    maxLength={60}
                                    value={playlistInput}
                                    onChange={(e) => setPlaylistInput(e.target.value)}
                                    placeholder="Playlist name (blank clears)"
                                    aria-label="Playlist name"
                                    className="flex-1 min-w-0 bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                  />
                                  <datalist id="workspace-playlists-list">
                                    {availablePlaylists.map((name) => (
                                      <option key={name} value={name} />
                                    ))}
                                  </datalist>
                                  <button
                                    type="submit"
                                    disabled={busy}
                                    className="px-2 py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-medium disabled:opacity-50"
                                  >
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAssigningPlaylistProjectId(null);
                                      setPlaylistInput('');
                                    }}
                                    className="px-1.5 py-1 rounded border border-stone-700 text-[11px] text-stone-300"
                                  >
                                    Cancel
                                  </button>
                                </form>
                              )}
                            </div>

                            <div className="p-2.5 flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setWatchingIsSample(false);
                                    setWatchingIsPublic(false);
                                    setWatchingProject(project);
                                  }}
                                  aria-label={`Play animated preview for ${project.title}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium transition-colors"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                  Play
                                </button>
                                {latestJob?.outputAssetId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handlePreviewAsset({
                                        id: latestJob.outputAssetId!,
                                        originalFilename: `${project.title.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'video'}.mp4`,
                                        mimeType: 'video/mp4',
                                        sizeBytes: 0,
                                        scanStatus: 'ready',
                                        createdAt: latestJob.createdAt,
                                      })
                                    }
                                    aria-label={`Watch rendered MP4 for ${project.title}`}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium transition-colors"
                                  >
                                    Watch MP4
                                  </button>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleQueueRender(project)}
                                    aria-label={`Queue MP4 render for ${project.title}`}
                                    className="px-2 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-[11px] font-medium text-stone-200 transition-colors disabled:opacity-50"
                                  >
                                    Render
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setEditingProject(project)}
                                  aria-label={`Edit ${project.title}`}
                                  className="inline-flex items-center justify-center p-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-stone-200"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Download ${project.title}`}
                                  onClick={() => {
                                    if (latestJob?.outputAssetId) {
                                      void handleDownloadAsset({
                                        id: latestJob.outputAssetId,
                                        originalFilename: `${project.title.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'video'}.mp4`,
                                        mimeType: 'video/mp4',
                                        sizeBytes: 0,
                                        scanStatus: 'ready',
                                        createdAt: latestJob.createdAt,
                                      });
                                    } else {
                                      void handleDownloadProjectSrt(project.id, project.title);
                                    }
                                  }}
                                  className="inline-flex items-center justify-center p-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-stone-200"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                {canEdit && (
                                  <button
                                    type="button"
                                    aria-label={`Assign playlist for ${project.title}`}
                                    onClick={() => {
                                      setAssigningPlaylistProjectId(
                                        assigningPlaylistProjectId === project.id ? null : project.id,
                                      );
                                      setPlaylistInput(project.specJson?.playlistName ?? '');
                                    }}
                                    className="p-1.5 rounded text-stone-400 hover:text-stone-100"
                                  >
                                    <Folder className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Copy share link for ${project.title}`}
                                  onClick={() => handleCopyShareLink(project)}
                                  className="p-1.5 rounded text-stone-400 hover:text-stone-100"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                                {canEdit && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    aria-label={`Duplicate ${project.title}`}
                                    onClick={() => void handleDuplicateProject(project)}
                                    className="p-1.5 rounded text-stone-400 hover:text-stone-100"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {canEdit && (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${project.title}`}
                                    disabled={busy}
                                    onClick={() => void handleDeleteProject(project)}
                                    className="p-1.5 rounded text-stone-500 hover:text-red-300"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-stone-800 bg-stone-900/40 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                    <div>
                      <h2 className="text-lg font-semibold text-stone-100">Render queue</h2>
                      {renderQuota && (
                        <p className="text-xs text-stone-400 mt-0.5">
                          {renderQuota.usedRenderSeconds} / {renderQuota.monthlyRenderSecondsQuota}s
                          used this month · {renderQuota.activeJobs}/
                          {renderQuota.maxActivePerWorkspace} active
                        </p>
                      )}
                    </div>
                  </div>
                  {renderJobs.length === 0 ? (
                    <p className="text-sm text-stone-400 py-4">
                      No renders queued yet. Select Render on any project above.
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-800">
                      {renderJobs.map((job) => {
                        const progressPct =
                          job.status === 'succeeded'
                            ? 100
                            : job.status === 'running'
                              ? 62
                              : job.status === 'queued'
                                ? 18
                                : 100;
                        const barClass =
                          job.status === 'succeeded'
                            ? 'bg-emerald-400'
                            : job.status === 'running'
                              ? 'bg-amber-400'
                              : job.status === 'queued'
                                ? 'bg-sky-400'
                                : 'bg-red-500/60';
                        return (
                          <li key={job.id} className="py-3.5 space-y-2 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-stone-100 truncate">{job.projectTitle}</p>
                                <p className="text-xs text-stone-400 mt-0.5">
                                  {job.engineType} · {job.durationSeconds}s ·{' '}
                                  {job.status.replace('_', ' ')} · attempt {job.attemptCount}/
                                  {job.maxAttempts}
                                </p>
                                {job.errorMessage && (
                                  <p className="text-xs text-red-300 mt-1">{job.errorMessage}</p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {job.outputAssetId && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handlePreviewAsset({
                                          id: job.outputAssetId!,
                                          originalFilename: `${job.projectTitle.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'video'}.mp4`,
                                          mimeType: 'video/mp4',
                                          sizeBytes: 0,
                                          scanStatus: 'ready',
                                          createdAt: job.createdAt,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white"
                                    >
                                      <Play className="w-3 h-3 fill-current" />
                                      Watch
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleDownloadAsset({
                                          id: job.outputAssetId!,
                                          originalFilename: `${job.engineType}-output.mp4`,
                                          mimeType: 'video/mp4',
                                          sizeBytes: 0,
                                          scanStatus: 'ready',
                                          createdAt: job.createdAt,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      MP4
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDownloadProjectSrt(job.projectId, job.projectTitle)
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-700 hover:border-stone-500 text-xs text-stone-300"
                                >
                                  <Download className="w-3 h-3" />
                                  SRT
                                </button>
                                {canEdit && job.status === 'queued' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleCancelRender(job)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-700 hover:border-red-400 text-xs text-stone-300"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                    Cancel
                                  </button>
                                )}
                                {canEdit &&
                                  (job.status === 'dead_letter' ||
                                    job.status === 'failed' ||
                                    job.status === 'cancelled') && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleRetryRender(job)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-500/40 hover:bg-amber-500/15 text-xs text-amber-200"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      Retry
                                    </button>
                                  )}
                              </div>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${barClass}`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-lg border border-stone-800 bg-stone-900/40 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                    <div>
                      <h2 className="text-lg font-semibold text-stone-100">Media library</h2>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Private uploads with short-lived signed links.
                      </p>
                    </div>
                    <label
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 text-sm transition-colors ${
                        storageConfigured && canEdit
                          ? 'cursor-pointer hover:border-amber-400 text-stone-100'
                          : 'opacity-50 cursor-not-allowed text-stone-400'
                      }`}
                    >
                      <Upload className="w-4 h-4" />
                      Upload file
                      <input
                        type="file"
                        accept=".mp4,.webm,.mov,.mp3,.wav,.ogg,.png,.jpg,.jpeg,.webp,.txt,.pdf"
                        className="sr-only"
                        disabled={!storageConfigured || !canEdit || busy}
                        onChange={(e) => void handleUploadSelected(e)}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(
                      [
                        ['all', 'All'],
                        ['video', 'Video'],
                        ['audio', 'Audio'],
                        ['image', 'Images / Logos'],
                        ['doc', 'Scripts / PDFs'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setMediaTypeFilter(id)}
                        className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                          mediaTypeFilter === id
                            ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                            : 'border-stone-800 bg-stone-950/60 text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {filteredAssets.length === 0 ? (
                    <p className="text-sm text-stone-400 py-4">
                      {assets.length === 0
                        ? 'No uploaded media yet.'
                        : 'No files in this category.'}
                    </p>
                  ) : (
                    <ul className="divide-y divide-stone-800">
                      {filteredAssets.map((asset) => {
                        const previewable =
                          asset.mimeType.startsWith('video/') ||
                          asset.mimeType.startsWith('audio/') ||
                          asset.mimeType.startsWith('image/');
                        return (
                          <li
                            key={asset.id}
                            className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="text-stone-100 truncate">{asset.originalFilename}</p>
                              <p className="text-xs text-stone-400">
                                {asset.mimeType} · {formatBytes(asset.sizeBytes)}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs text-stone-400 capitalize mr-1">
                                {asset.scanStatus}
                              </span>
                              {previewable && (
                                <button
                                  type="button"
                                  onClick={() => void handlePreviewAsset(asset)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Preview
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDownloadAsset(asset)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200 transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  aria-label={`Delete ${asset.originalFilename}`}
                                  disabled={busy}
                                  onClick={() => void handleDeleteAsset(asset)}
                                  className="p-1.5 rounded text-stone-500 hover:text-red-300 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                <section className="rounded-lg border border-stone-800 bg-stone-900/40 p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Users className="w-4 h-4 text-amber-400" />
                    <h2 className="text-lg font-semibold text-stone-100">Team & access</h2>
                  </div>

                  {isOwner && (
                    <form
                      onSubmit={(e) => void handleInviteMember(e)}
                      className="flex flex-col sm:flex-row gap-2 mb-5"
                    >
                      <label htmlFor="invite-email" className="sr-only">
                        Teammate email
                      </label>
                      <input
                        id="invite-email"
                        type="email"
                        required
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="teammate@example.com"
                        className="flex-1 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <label htmlFor="invite-role" className="sr-only">
                        Role
                      </label>
                      <select
                        id="invite-role"
                        value={inviteRole}
                        onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
                        className="bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                      <button
                        type="submit"
                        disabled={busy || !user.emailVerified}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-stone-100 hover:bg-white text-stone-950 text-sm font-medium transition-colors disabled:opacity-50"
                      >
                        <UserPlus className="w-4 h-4" />
                        Invite
                      </button>
                    </form>
                  )}

                  <ul className="divide-y divide-stone-800">
                    {members.map((member) => (
                      <li
                        key={member.userId}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="text-stone-100 truncate">
                            {member.displayName || member.email}
                            {member.userId === currentDbUserId ? ' (You)' : ''}
                          </p>
                          <p className="text-xs text-stone-400 truncate">{member.email}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isOwner ? (
                            <select
                              aria-label={`Role for ${member.email}`}
                              value={member.role}
                              disabled={busy}
                              onChange={(e) =>
                                void handleChangeMemberRole(
                                  member,
                                  e.target.value as WorkspaceRole,
                                )
                              }
                              className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-stone-100"
                            >
                              <option value="owner">owner</option>
                              <option value="editor">editor</option>
                              <option value="viewer">viewer</option>
                            </select>
                          ) : (
                            <span className="text-xs text-stone-300 capitalize">{member.role}</span>
                          )}
                          {(isOwner || member.userId === currentDbUserId) && (
                            <button
                              type="button"
                              aria-label={`Remove ${member.email}`}
                              disabled={busy}
                              onClick={() => void handleRemoveMember(member)}
                              className="p-1 rounded text-stone-500 hover:text-red-300 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 pt-4 border-t border-stone-800">
                    <p className="text-xs uppercase tracking-wider text-stone-400 mb-2">
                      Role permissions
                    </p>
                    <div className="grid sm:grid-cols-3 gap-2 text-xs">
                      <div className="rounded border border-stone-800 bg-stone-950/60 p-2.5">
                        <p className="font-semibold text-amber-300">Owner</p>
                        <p className="text-stone-400 mt-0.5">
                          Full access, team invites, spend cap & pause toggle.
                        </p>
                      </div>
                      <div className="rounded border border-stone-800 bg-stone-950/60 p-2.5">
                        <p className="font-semibold text-stone-200">Editor</p>
                        <p className="text-stone-400 mt-0.5">
                          Edit drafts, upload media, record consents & trigger renders. Cannot change spend cap.
                        </p>
                      </div>
                      <div className="rounded border border-stone-800 bg-stone-950/60 p-2.5">
                        <p className="font-semibold text-stone-300">Viewer</p>
                        <p className="text-stone-400 mt-0.5">
                          Read-only workspace access and signed media downloads.
                        </p>
                      </div>
                    </div>
                  </div>

                  {isOwner && (
                    <div className="mt-4 pt-4 border-t border-stone-800">
                      <p className="text-xs uppercase tracking-wider text-stone-400 mb-2">
                        Pending invites ({invites.length})
                      </p>
                      {invites.length === 0 ? (
                        <p className="text-xs text-stone-500">No pending email invites.</p>
                      ) : (
                        <ul className="space-y-2">
                          {invites.map((invite) => (
                            <li
                              key={invite.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300"
                            >
                              <span className="truncate">
                                {invite.email} ({invite.role}) · expires{' '}
                                {new Date(invite.expiresAt).toLocaleDateString()}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busy || !user.emailVerified}
                                  onClick={() => void handleResendInvite(invite)}
                                  className="text-amber-300 hover:text-amber-200 disabled:opacity-50"
                                >
                                  Resend
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRevokeInvite(invite)}
                                  className="text-stone-400 hover:text-red-300"
                                >
                                  Revoke
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-stone-800 bg-stone-900/40 p-6 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-2.5">
                      {safetyState?.workspaceKillSwitch || safetyState?.globalKillSwitch ? (
                        <ShieldOff className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
                      ) : (
                        <ShieldCheck className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <h2 className="text-lg font-semibold text-stone-100">Safety & consent</h2>
                        {safetyState && (
                          <p className="text-xs text-stone-400 mt-0.5">
                            Monthly AI spend cap: ${(safetyState.usedAiMicrousd / 1_000_000).toFixed(2)}{' '}
                            / ${safetyState.monthlyAiUsdCap.toFixed(2)}
                            {safetyState.globalKillSwitch
                              ? ' · Paused platform-wide'
                              : safetyState.workspaceKillSwitch
                                ? ' · Rendering & AI paused'
                                : ' · Active'}
                          </p>
                        )}
                      </div>
                    </div>
                    {isOwner && safetyState && (
                      <button
                        type="button"
                        disabled={busy || safetyState.globalKillSwitch}
                        onClick={() => void handleToggleKillSwitch()}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-colors disabled:opacity-50 ${
                          safetyState.workspaceKillSwitch
                            ? 'border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/15'
                            : 'border-red-500/40 text-red-200 hover:bg-red-500/15'
                        }`}
                      >
                        {safetyState.workspaceKillSwitch ? 'Resume workspace' : 'Pause rendering & AI'}
                      </button>
                    )}
                  </div>

                  <div className="border-t border-stone-800 pt-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Mic className="w-4 h-4 text-amber-400" />
                      <h3 id="voice-consent-section" className="text-sm font-semibold text-stone-100">Voice consent ledger</h3>
                    </div>
                    <p className="text-xs text-stone-400">
                      Voice cloning is blocked unless an active, unrevoked consent record exists for
                      the speaker in this workspace.
                    </p>
                    {canEdit && (
                      <form
                        onSubmit={(e) => void handleRecordVoiceConsent(e)}
                        className="grid sm:grid-cols-12 gap-2"
                      >
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          value={consentSubjectName}
                          onChange={(e) => setConsentSubjectName(e.target.value)}
                          placeholder="Speaker full name"
                          aria-label="Speaker full name"
                          className="sm:col-span-5 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <select
                          aria-label="Optional consent audio asset"
                          value={consentAudioAssetId}
                          onChange={(e) => setConsentAudioAssetId(e.target.value)}
                          className="sm:col-span-4 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        >
                          <option value="">No audio linked</option>
                          {assets
                            .filter((a) => a.mimeType.startsWith('audio/'))
                            .map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.originalFilename}
                              </option>
                            ))}
                        </select>
                        <button
                          type="submit"
                          disabled={busy}
                          className="sm:col-span-3 px-3 py-2 rounded-md bg-stone-100 hover:bg-white text-stone-950 text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          Record consent
                        </button>
                      </form>
                    )}

                    {voiceConsents.length === 0 ? (
                      <p className="text-xs text-stone-500">No voice consents recorded yet.</p>
                    ) : (
                      <ul className="divide-y divide-stone-800">
                        {voiceConsents.map((consent) => (
                          <li
                            key={consent.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="text-stone-100 truncate">{consent.subjectName}</p>
                              <p className="text-xs text-stone-400">
                                {consent.revokedAt
                                  ? `Revoked ${new Date(consent.revokedAt).toLocaleString()} · Cloning blocked`
                                  : `Active · Recorded ${new Date(consent.recordedAt).toLocaleString()}`}{' '}
                                · {consent.consentTextVersion}
                              </p>
                            </div>
                            {canEdit && !consent.revokedAt && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRevokeVoiceConsent(consent)}
                                className="px-2.5 py-1 rounded border border-stone-700 hover:border-red-400 text-xs text-stone-300"
                              >
                                Revoke
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="border-t border-stone-800 pt-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Flag className="w-4 h-4 text-amber-400" />
                      <h3 className="text-sm font-semibold text-stone-100">Report abuse</h3>
                    </div>
                    <form
                      onSubmit={(e) => void handleSubmitAbuseReport(e)}
                      className="space-y-2.5"
                    >
                      <div className="grid sm:grid-cols-12 gap-2">
                        <select
                          aria-label="Abuse category"
                          value={abuseCategory}
                          onChange={(e) => setAbuseCategory(e.target.value as AbuseCategory)}
                          className="sm:col-span-4 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        >
                          <option value="deepfake">Unauthorized voice / deepfake</option>
                          <option value="copyright">Copyright concern</option>
                          <option value="harassment">Harassment</option>
                          <option value="spam">Spam</option>
                          <option value="malware">Suspicious file</option>
                          <option value="other">Other</option>
                        </select>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={160}
                          value={abuseTargetRef}
                          onChange={(e) => setAbuseTargetRef(e.target.value)}
                          placeholder="Project title, file, or item"
                          aria-label="Reported item"
                          className="sm:col-span-8 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                      <textarea
                        rows={2}
                        required
                        minLength={5}
                        maxLength={1500}
                        value={abuseDetails}
                        onChange={(e) => setAbuseDetails(e.target.value)}
                        placeholder="Describe what happened so it can be reviewed…"
                        aria-label="Report details"
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 rounded-md border border-stone-700 hover:border-amber-400 text-xs font-medium text-stone-100 transition-colors disabled:opacity-50"
                      >
                        Submit report
                      </button>
                    </form>

                    {isOwner && abuseReports.length > 0 && (
                      <div className="pt-3 border-t border-stone-800/80 space-y-2">
                        <p className="text-xs uppercase tracking-wider text-stone-400">
                          Recent workspace reports
                        </p>
                        <ul className="space-y-1.5">
                          {abuseReports.slice(0, 5).map((report) => (
                            <li
                              key={report.id}
                              className="text-xs text-stone-300 flex items-center justify-between gap-2"
                            >
                              <span className="truncate">
                                {report.category} · {report.targetRef}
                              </span>
                              <span className="text-stone-400 shrink-0 capitalize">
                                {report.status}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </section>

                <section
                  id="privacy-data-section"
                  className="rounded-lg border border-stone-800 bg-stone-900/40 p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-stone-100">
                        Privacy &amp; data controls
                      </h2>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Manage workspace retention, export your records, or delete your account.
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="rounded-md border border-stone-800 bg-stone-950/60 p-4 space-y-2.5">
                      <label
                        htmlFor="retention-period-select"
                        className="block text-sm font-medium text-stone-100"
                      >
                        Uploaded-file retention
                      </label>
                      <p className="text-xs text-stone-400">
                        Sets the retention deadline applied across projects in this workspace.
                      </p>
                      <div className="flex items-center gap-2">
                        <select
                          id="retention-period-select"
                          disabled={!isOwner || busy}
                          value={retentionDays}
                          onChange={(e) => void handleUpdateRetention(Number(e.target.value))}
                          className="flex-1 bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100 disabled:opacity-50"
                        >
                          <option value={7}>7 days</option>
                          <option value={30}>30 days</option>
                          <option value={90}>90 days</option>
                          <option value={365}>365 days</option>
                          <option value={0}>Keep until deleted</option>
                        </select>
                      </div>
                      {!isOwner && (
                        <p className="text-[11px] text-stone-500">
                          Only workspace owners can change retention settings.
                        </p>
                      )}
                    </div>

                    <div className="rounded-md border border-stone-800 bg-stone-950/60 p-4 space-y-2.5 flex flex-col justify-between">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-stone-100">Export workspace data</p>
                        <p className="text-xs text-stone-400">
                          Download projects, scripts, members, media metadata, and voice consent logs as JSON.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!isOwner || busy}
                        onClick={() => void handleExportWorkspaceJson()}
                        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-md border border-stone-700 hover:border-amber-400 text-xs font-medium text-stone-100 transition-colors disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export JSON archive
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-stone-800 pt-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-red-300">Delete account</p>
                      <p className="text-xs text-stone-400">
                        Removes your profile and permanently deletes solo-owner workspaces.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setDeleteConfirmEmail('');
                        setShowDeleteAccountModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-red-500/50 hover:bg-red-950/50 text-xs font-medium text-red-300 transition-colors disabled:opacity-50"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Delete my account
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}
      </main>

      <Suspense fallback={null}>
      {watchingProject && (
        <AnimatedVideoPlayerModal
          project={watchingProject}
          currentDbUserId={currentDbUserId}
          canEdit={canEdit && !watchingIsPublic && !watchingIsSample}
          isOwner={isOwner && !watchingIsPublic && !watchingIsSample}
          isPublicWatch={watchingIsPublic}
          isShowcaseSample={watchingIsSample}
          imageAssetIds={
            watchingIsPublic || watchingIsSample
              ? []
              : (watchingProject.specJson?.attachedAssetIds ?? []).filter((id) =>
                  assets.some((a) => a.id === id && a.mimeType.startsWith('image/')),
                )
          }
          renderedAssetId={
            watchingIsPublic || watchingIsSample
              ? null
              : (renderJobs.find(
                  (j) =>
                    j.projectId === watchingProject.id &&
                    j.status === 'succeeded' &&
                    j.outputAssetId,
                )?.outputAssetId ?? null)
          }
          renderedJobStatus={
            watchingIsPublic || watchingIsSample
              ? null
              : (renderJobs.find((j) => j.projectId === watchingProject.id)?.status ?? null)
          }
          resolveAssetUrl={
            watchingIsPublic || watchingIsSample ? undefined : resolveWorkspaceAssetUrl
          }
          onDownloadRenderedMp4={(assetId, title) => {
            void handleDownloadAsset({
              id: assetId,
              originalFilename: `${title.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'video'}.mp4`,
              mimeType: 'video/mp4',
              sizeBytes: 0,
              scanStatus: 'ready',
              createdAt: new Date().toISOString(),
            });
          }}
          onUseAsDraft={(sampleProj) =>
            handleLoadSampleOrTemplate({
              title: sampleProj.title,
              prompt: (sampleProj.specJson?.scenes ?? [])
                .map((s) => `${s.header}: ${s.narration}`)
                .join('\n\n'),
              engineType: sampleProj.engineType,
              coreEngineMode: sampleProj.specJson?.coreEngineMode,
              visualStyle: sampleProj.specJson?.visualStyle,
              aspectRatio: sampleProj.specJson?.aspectRatio,
              targetDurationSeconds: sampleProj.specJson?.targetDurationSeconds,
              voiceLanguage: sampleProj.specJson?.voiceLanguage,
              backgroundMusic: sampleProj.specJson?.backgroundMusic,
              narratorTone: sampleProj.specJson?.narratorTone,
            })
          }
          onDownloadSrt={handleDownloadProjectSrt}
          onCopyShareLink={handleCopyShareLink}
          brandKit={brandKit}
          onCreateShort={
            canEdit && !watchingIsPublic && !watchingIsSample
              ? () => handleCreateShortFromProject(watchingProject)
              : undefined
          }
          onClose={() => {
            setWatchingProject(null);
            setWatchingIsSample(false);
            setWatchingIsPublic(false);
          }}
        />
      )}

      {showDeleteAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <form
            onSubmit={(e) => void handleDeleteAccount(e)}
            className="w-full max-w-md rounded-xl border border-red-500/40 bg-stone-950 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-red-300">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h2 id="delete-account-title" className="text-base font-semibold">
                  Delete your account?
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close delete account dialog"
                onClick={() => setShowDeleteAccountModal(false)}
                className="p-1 rounded text-stone-400 hover:text-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-stone-300 leading-relaxed">
              This permanently removes your personal details and deletes any workspace where you are
              the sole owner. Shared workspaces stay active with ownership preserved.
            </p>
            <div>
              <label
                htmlFor="confirm-delete-email"
                className="block text-xs text-stone-400 mb-1"
              >
                Type <span className="font-semibold text-stone-100">{user?.email}</span> to confirm
              </label>
              <input
                id="confirm-delete-email"
                type="email"
                required
                value={deleteConfirmEmail}
                onChange={(e) => setDeleteConfirmEmail(e.target.value)}
                placeholder={user?.email ?? 'you@example.com'}
                className="w-full bg-stone-900 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-red-400"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowDeleteAccountModal(false)}
                className="px-3.5 py-2 rounded-md border border-stone-700 text-xs text-stone-200 hover:border-stone-500"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  busy ||
                  !user?.email ||
                  deleteConfirmEmail.trim().toLowerCase() !== user.email.toLowerCase()
                }
                className="px-3.5 py-2 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-40"
              >
                Permanently delete
              </button>
            </div>
          </form>
        </div>
      )}

      {editingProject && (
        <StoryboardModal
          project={editingProject}
          assets={assets}
          monthlyQuotaSeconds={monthlyQuotaSeconds}
          usedQuotaSeconds={usedQuotaSeconds}
          canEdit={canEdit}
          busy={busy}
          onClose={() => setEditingProject(null)}
          onSave={async (payload) => {
            await handleSaveStoryboard(payload);
          }}
          onSaveAndRender={async (payload) => {
            const updated = await handleSaveStoryboard(payload);
            if (updated) {
              setWatchingIsSample(false);
              setWatchingIsPublic(false);
              setWatchingProject(updated);
              await handleQueueRender(updated);
            }
          }}
          onDownloadSrt={handleDownloadProjectSrt}
          onExtractFile={async (file) => {
            const uploaded = await uploadFileToWorkspace(file);
            if (!uploaded) return null;
            return handleExtractDocumentAsset(uploaded.id);
          }}
          onUploadFile={uploadFileToWorkspace}
          resolveAssetUrl={resolveWorkspaceAssetUrl}
          brandKit={brandKit}
          onCreateShort={
            canEdit
              ? (liveScenes, liveTitle) =>
                  handleCreateShortFromProject(editingProject, liveScenes, liveTitle)
              : undefined
          }
        />
      )}

      {showBrandKitModal && (
        <BrandKitModal
          initialBrandKit={brandKit}
          assets={assets}
          canEdit={canEdit}
          busy={busy}
          onSave={handleSaveBrandKit}
          onClose={() => setShowBrandKitModal(false)}
        />
      )}

      {showStyleGallery && (
        <StyleGalleryModal
          selectedStyleId={selectedStylePreset.id}
          voiceLanguage={voiceLanguage}
          referenceUrl={referenceUrl}
          onSelectStyle={(style, applySample, customOptions) => {
            setSelectedStyleId(style.id);
            setSelectedSubStyleId(style.id);
            setProjectEngine(style.recommendedEngine);
            setAspectRatio(style.defaultAspectRatio);
            if (customOptions?.referenceUrl) {
              setReferenceUrl(customOptions.referenceUrl);
            }
            if (customOptions?.customStyleName) {
              setCustomStyleName(customOptions.customStyleName);
            }
            if (typeof customOptions?.penInHand === 'boolean') {
              setPenInHand(customOptions.penInHand);
            }
            if (customOptions?.canvasVariant) {
              setCanvasVariant(customOptions.canvasVariant);
            }
            if (applySample) {
              setProjectTitle(style.sampleTitle);
              setProjectPrompt(style.samplePrompt);
            }
          }}
          onUploadStyleReference={() => {
            setActiveNavTab('library');
            setNoticeMsg('Upload a reference image in Media library, then attach it to your style.');
          }}
          onClose={() => setShowStyleGallery(false)}
        />
      )}

      {showVoicePopover && (
        <NarratorVoicePopover
          selectedVoiceId={voiceId}
          dualVoiceConversational={dualVoiceConversational}
          canEdit={canEdit}
          onSelectVoice={(id, gender) => {
            setVoiceId(id);
            setVoiceGender(gender);
          }}
          onToggleConversational={setDualVoiceConversational}
          onOpenVoiceCloneLedger={() => {
            setActiveNavTab('library');
            setTimeout(() => {
              document
                .getElementById('voice-consent-section')
                ?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
          onClose={() => setShowVoicePopover(false)}
        />
      )}

      {showApiModal && (
        <ApiSnippetModal
          workspaceId={activeWorkspaceId}
          onClose={() => setShowApiModal(false)}
        />
      )}

      {previewAssetState && (
        <MediaPreviewModal
          asset={previewAssetState.asset}
          signedUrl={previewAssetState.signedUrl}
          canEdit={canEdit}
          onClose={() => setPreviewAssetState(null)}
          onCreateTrimDraft={({ assetId, filename, startSeconds, endSeconds }) => {
            setProjectEngine('trim');
            setSelectedSubStyleId('clean-walkthrough');
            setSelectedStyleId('screencast-ui');
            setSourceAssetId(assetId);
            setTrimStartSec(startSeconds);
            setTrimEndSec(endSeconds);
            setProjectTitle(`Trim: ${filename}`.slice(0, 120));
            setProjectPrompt(
              `Lossless stream-copy trim of "${filename}" from ${startSeconds.toFixed(1)}s to ${endSeconds.toFixed(1)}s.`,
            );
            setPreviewAssetState(null);
            setNoticeMsg('Loaded clip and trim markers into the New video project form.');
          }}
        />
      )}
      </Suspense>

      {user && studioViewMode === 'modern' && (
        <nav
          aria-label="Mobile studio navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-stone-800 bg-stone-950/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-4 gap-1 max-w-md mx-auto">
            <button
              type="button"
              onClick={() => setActiveNavTab('create')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                activeNavTab === 'create'
                  ? 'bg-purple-600/20 text-purple-200'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Plus className="w-4 h-4" />
              Create
            </button>
            <button
              type="button"
              onClick={() => setActiveNavTab('library')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                activeNavTab === 'library'
                  ? 'bg-purple-600/20 text-purple-200'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Folder className="w-4 h-4" />
              Library
            </button>
            <button
              type="button"
              onClick={() => setActiveNavTab('courses')}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                activeNavTab === 'courses'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-stone-400 hover:text-stone-100'
              }`}
            >
              <Layers className="w-4 h-4" />
              Courses
            </button>
            <button
              type="button"
              onClick={() => setShowBrandKitModal(true)}
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[10px] font-medium text-amber-200 hover:bg-amber-500/15 transition-colors"
            >
              <span
                className="w-4 h-4 rounded-full border border-white/50"
                style={{ backgroundColor: brandKit.primaryColor }}
              />
              Brand
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
