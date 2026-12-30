import { type ChangeEvent, type DragEvent, type FormEvent, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  Film,
  Globe,
  Link2,
  Mic,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  type AspectRatioCode,
  AUDIENCE_LEVELS,
  type AudienceLevelCode,
  BACKGROUND_MUSIC_TRACKS,
  type BackgroundMusicCode,
  BUILT_IN_AVATARS,
  type CanvasVariantCode,
  CLASSIC_STYLE_PRESETS,
  type ColorModeCode,
  CORE_ENGINE_MODES,
  type CoreEngineMode,
  detectAudienceAndSubject,
  DURATION_PRESETS,
  type EffortCode,
  getNarratorVoiceLabel,
  getVisualStylePreset,
  getVoiceLanguageLabel,
  MAX_PROMPT_LENGTH,
  type MediaDisplayModeCode,
  NARRATOR_TONES,
  type NarratorToneCode,
  type OwnNarrationModeCode,
  type PacingCode,
  type PresenterModeCode,
  type ResolutionCode,
  type SceneBoundaryModeCode,
  type ScriptModeCode,
  type StoryboardScene,
  type StudioSubModeCode,
  SUBJECT_TRACKS,
  type SubjectTrackCode,
  type TargetDurationSeconds,
  VISUAL_STYLES,
  type VisualStylePreset,
  VOICE_LANGUAGES,
  type VoiceGenderCode,
  type VoiceLanguageCode,
  type WebcamLayoutCode,
} from '../lib/visual-styles.ts';
import { countWords, estimateReadSeconds } from '../lib/templates.ts';
import { OwnNarrationPanel } from './OwnNarrationPanel.tsx';
import { StylePreviewCard } from './StylePreviewCard.tsx';

export interface ComposerAssetOption {
  id: string;
  originalFilename: string;
  mimeType: string;
}

interface ModernComposerProps {
  workspaceName: string | null;
  canEdit: boolean;
  busy: boolean;
  monthlyQuotaSeconds: number;
  usedQuotaSeconds: number;
  assets: ComposerAssetOption[];

  projectTitle: string;
  setProjectTitle: (v: string) => void;
  projectPrompt: string;
  setProjectPrompt: (v: string) => void;
  projectEngine: 'topic' | 'whiteboard' | 'manim' | 'trim';
  setProjectEngine: (v: 'topic' | 'whiteboard' | 'manim' | 'trim') => void;
  coreEngineMode: CoreEngineMode;
  setCoreEngineMode: (v: CoreEngineMode) => void;
  canvasVariant: CanvasVariantCode;
  setCanvasVariant: (v: CanvasVariantCode) => void;
  studioSubMode: StudioSubModeCode;
  setStudioSubMode: (v: StudioSubModeCode) => void;
  scriptMode: ScriptModeCode;
  setScriptMode: (v: ScriptModeCode) => void;
  selectedStylePreset: VisualStylePreset;
  setSelectedStyleId: (v: string) => void;
  classicStylePreset: string;
  setClassicStylePreset: (v: string) => void;
  customStyleName: string;
  setCustomStyleName: (v: string) => void;
  aspectRatio: AspectRatioCode;
  setAspectRatio: (v: AspectRatioCode) => void;
  targetDuration: TargetDurationSeconds;
  setTargetDuration: (v: TargetDurationSeconds) => void;
  voiceLanguage: VoiceLanguageCode;
  setVoiceLanguage: (v: VoiceLanguageCode) => void;
  multiLanguages: VoiceLanguageCode[];
  setMultiLanguages: (fn: (prev: VoiceLanguageCode[]) => VoiceLanguageCode[]) => void;
  voiceGender: VoiceGenderCode;
  voiceId: string;
  dualVoiceConversational: boolean;
  narratorTone: NarratorToneCode;
  setNarratorTone: (v: NarratorToneCode) => void;
  penInHand: boolean;
  setPenInHand: (v: boolean) => void;
  audioOnly: boolean;
  setAudioOnly: (v: boolean) => void;
  colorMode: ColorModeCode;
  setColorMode: (v: ColorModeCode) => void;
  resolution: ResolutionCode;
  setResolution: (v: ResolutionCode) => void;
  effort: EffortCode;
  setEffort: (v: EffortCode) => void;
  pacing: PacingCode;
  setPacing: (v: PacingCode) => void;
  editScriptFirst: boolean;
  setEditScriptFirst: (v: boolean) => void;
  sceneBoundaryMode: SceneBoundaryModeCode;
  setSceneBoundaryMode: (v: SceneBoundaryModeCode) => void;
  scriptOnlyOnScreenText: boolean;
  setScriptOnlyOnScreenText: (v: boolean) => void;
  ownNarrationMode: OwnNarrationModeCode;
  setOwnNarrationMode: (v: OwnNarrationModeCode) => void;
  webcamLayout: WebcamLayoutCode;
  setWebcamLayout: (v: WebcamLayoutCode) => void;
  presenterMode: PresenterModeCode;
  setPresenterMode: (v: PresenterModeCode) => void;
  avatarId: string;
  setAvatarId: (v: string) => void;
  avatarAssetId: string;
  setAvatarAssetId: (v: string) => void;
  logoAssetId: string;
  setLogoAssetId: (v: string) => void;
  characterDescription: string;
  setCharacterDescription: (v: string) => void;
  characterRefAssetId: string;
  setCharacterRefAssetId: (v: string) => void;
  backgroundMusic: BackgroundMusicCode;
  setBackgroundMusic: (v: BackgroundMusicCode) => void;
  brandOverlay: boolean;
  setBrandOverlay: (v: boolean) => void;
  outroHandle: string;
  setOutroHandle: (v: string) => void;
  referenceUrl: string;
  setReferenceUrl: (v: string) => void;
  voiceInstructions: string;
  setVoiceInstructions: (v: string) => void;
  videoInstructions: string;
  setVideoInstructions: (v: string) => void;
  customAudioAssetId: string;
  setCustomAudioAssetId: (v: string) => void;
  attachedAssetIds: string[];
  setAttachedAssetIds: (fn: (prev: string[]) => string[]) => void;
  mediaDisplayModes: Record<string, MediaDisplayModeCode>;
  setMediaDisplayModes: (
    fn: (prev: Record<string, MediaDisplayModeCode>) => Record<string, MediaDisplayModeCode>,
  ) => void;
  audienceLevel: AudienceLevelCode;
  setAudienceLevel: (v: AudienceLevelCode) => void;
  subjectTrack: SubjectTrackCode;
  setSubjectTrack: (v: SubjectTrackCode) => void;

  onSubmit: (e: FormEvent) => void;
  onUploadFile: (file: File) => Promise<ComposerAssetOption | null>;
  onExtractDocumentAsset?: (assetId: string) => Promise<{
    text: string;
    scenes: StoryboardScene[];
    pageCount: number;
    truncated?: boolean;
    detected?: { audienceLevel?: AudienceLevelCode; subjectTrack?: SubjectTrackCode };
  } | null>;
  onOpenStyleGallery: () => void;
  onOpenVoicePicker: () => void;
}

const SUGGESTED_STYLE_IDS = ['sketch-whiteboard', 'neon-chalkboard', 'comic-novel'];

export function ModernComposer(props: ModernComposerProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAttachPanel, setShowAttachPanel] = useState(false);
  const [showCustomStyleInput, setShowCustomStyleInput] = useState(false);
  const [showMultiLangGrid, setShowMultiLangGrid] = useState(false);
  const [showPreviewCard, setShowPreviewCard] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [audienceLocked, setAudienceLocked] = useState(false);
  const [subjectLocked, setSubjectLocked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTab: 'prompt' | 'script' | 'own_narration' =
    props.scriptMode === 'own_script' || props.scriptMode === 'pdf_document'
      ? 'script'
      : props.scriptMode === 'own_narration'
        ? 'own_narration'
        : 'prompt';

  const isOwnNarration = activeTab === 'own_narration';
  const remainingQuota = Math.max(0, props.monthlyQuotaSeconds - props.usedQuotaSeconds);
  const selectedVoiceLabel = getNarratorVoiceLabel(props.voiceId, props.voiceGender);

  const maybeAutoDetect = (text: string) => {
    const found = detectAudienceAndSubject(text);
    if (!audienceLocked && found.audienceLevel) {
      props.setAudienceLevel(found.audienceLevel);
    }
    if (!subjectLocked && found.subjectTrack) {
      props.setSubjectTrack(found.subjectTrack);
    }
  };

  const processUploadedFile = async (file: File) => {
    const uploaded = await props.onUploadFile(file);
    if (!uploaded) return;
    props.setAttachedAssetIds((prev) =>
      prev.includes(uploaded.id) ? prev : [uploaded.id, ...prev].slice(0, 10),
    );
    if (!props.projectTitle.trim()) {
      props.setProjectTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80));
    }
    const lowerName = file.name.toLowerCase();
    const isDoc =
      uploaded.mimeType === 'application/pdf' ||
      uploaded.mimeType === 'text/plain' ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.md') ||
      lowerName.endsWith('.srt');
    if (isDoc) {
      props.setScriptMode('pdf_document');
      if (props.onExtractDocumentAsset) {
        setExtractStatus(`Extracting chapters from "${file.name}"…`);
        const extracted = await props.onExtractDocumentAsset(uploaded.id);
        if (extracted && extracted.text) {
          props.setProjectPrompt(extracted.text);
          if (!audienceLocked && extracted.detected?.audienceLevel) {
            props.setAudienceLevel(extracted.detected.audienceLevel);
          }
          if (!subjectLocked && extracted.detected?.subjectTrack) {
            props.setSubjectTrack(extracted.detected.subjectTrack);
          }
          setExtractStatus(
            `Imported ${extracted.scenes.length} scenes from ${extracted.pageCount} page${extracted.pageCount === 1 ? '' : 's'}${extracted.truncated ? ' (trimmed to fit limit)' : ''}.`,
          );
        } else {
          setExtractStatus('File attached. Paste text manually if this PDF is scanned images.');
        }
      }
    }
  };

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!props.canEdit) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const suggestedStyles = SUGGESTED_STYLE_IDS.map((id) => getVisualStylePreset(id));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center space-y-2 pt-2">
        <div className="w-10 h-10 mx-auto rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
          <Film className="w-5 h-5" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-stone-100">
          What animated video will you make today?
        </h1>
        <p className="text-sm text-stone-400">
          {props.workspaceName
            ? `Creating in ${props.workspaceName} · ${remainingQuota}s remaining this month`
            : 'Choose or create a workspace to start.'}
        </p>
      </div>

      <form onSubmit={props.onSubmit} className="space-y-4">
        <div className="rounded-2xl border border-stone-700/80 bg-stone-900/60 shadow-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-stone-950/70 p-1 border border-stone-800">
              <button
                type="button"
                onClick={() => props.setScriptMode('ai_prompt')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'prompt'
                    ? 'bg-purple-600/25 text-purple-100'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Prompt
              </button>
              <button
                type="button"
                onClick={() => props.setScriptMode('own_script')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'script'
                    ? 'bg-purple-600/25 text-purple-100'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Script
              </button>
              <button
                type="button"
                onClick={() => props.setScriptMode('own_narration')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'own_narration'
                    ? 'bg-purple-600/25 text-purple-100'
                    : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                Own narration
              </button>
            </div>

            <span className="text-xs text-stone-500">
              {props.projectPrompt.length.toLocaleString()} / {MAX_PROMPT_LENGTH.toLocaleString()} characters
            </span>
          </div>

          <input
            type="text"
            required
            disabled={!props.canEdit}
            minLength={2}
            maxLength={120}
            value={props.projectTitle}
            onChange={(e) => props.setProjectTitle(e.target.value)}
            placeholder="Project title (e.g. Why the sky turns pink at sunset)"
            aria-label="Project title"
            className="w-full bg-stone-950/70 border border-stone-800 rounded-lg px-3.5 py-2 text-sm text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-purple-400 disabled:opacity-50"
          />

          {activeTab !== 'own_narration' ? (
            <textarea
              rows={activeTab === 'script' ? 4 : 3}
              disabled={!props.canEdit}
              maxLength={MAX_PROMPT_LENGTH}
              value={props.projectPrompt}
              onChange={(e) => {
                props.setProjectPrompt(e.target.value);
                maybeAutoDetect(e.target.value);
              }}
              placeholder={
                activeTab === 'script'
                  ? 'Paste your script or drop a PDF/TXT/MD/SRT below to auto-extract chapters.'
                  : 'Describe your video. Try "Class 10 Manufacturing Industries one-shot" or "Explain Python functions for beginners."'
              }
              aria-label={activeTab === 'script' ? 'Exact narration script' : 'Video prompt'}
              className="w-full bg-transparent text-base text-stone-100 placeholder:text-stone-500 focus:outline-none resize-y min-h-[84px]"
            />
          ) : (
            <div className="space-y-3">
              <OwnNarrationPanel
                mode={props.ownNarrationMode}
                webcamLayout={props.webcamLayout}
                canEdit={props.canEdit}
                onModeChange={props.setOwnNarrationMode}
                onWebcamLayoutChange={props.setWebcamLayout}
                onUploadRecordedFile={async (file) => {
                  const uploaded = await props.onUploadFile(file);
                  if (uploaded) {
                    props.setCustomAudioAssetId(uploaded.id);
                    props.setAttachedAssetIds((prev) =>
                      prev.includes(uploaded.id) ? prev : [uploaded.id, ...prev].slice(0, 10),
                    );
                  }
                }}
              />
              <textarea
                rows={2}
                disabled={!props.canEdit}
                maxLength={MAX_PROMPT_LENGTH}
                value={props.projectPrompt}
                onChange={(e) => props.setProjectPrompt(e.target.value)}
                placeholder="Optional visual notes synced to your narration recording…"
                className="w-full bg-stone-950/70 border border-stone-800 rounded-lg px-3 py-2 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>
          )}

          {props.projectPrompt.trim().length > 0 && (() => {
            const words = countWords(props.projectPrompt);
            const estSec = estimateReadSeconds(
              props.projectPrompt,
              props.pacing === 'fast' ? 170 : 145,
            );
            const estLabel =
              estSec >= 60
                ? `~${Math.floor(estSec / 60)}m ${estSec % 60}s`
                : `~${estSec}s`;
            const targetLabel =
              props.targetDuration >= 60
                ? `${Math.round(props.targetDuration / 60)}m`
                : `${props.targetDuration}s`;
            const normalized = props.projectPrompt.replace(/\r\n/g, '\n').trim();
            const rawBlocks = (normalized.includes('\n\n')
              ? normalized.split(/\n{2,}/)
              : normalized.split('\n')
            )
              .map((b) => b.trim())
              .filter(Boolean);
            const sceneCount = rawBlocks.length;
            const overSceneCap = sceneCount > 60;
            const overBudget = estSec > props.targetDuration * 1.15;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
                <span>
                  {words} {words === 1 ? 'word' : 'words'} · {estLabel} read time · {sceneCount} {sceneCount === 1 ? 'block' : 'blocks'}
                </span>
                <span className={overSceneCap || overBudget ? 'text-amber-300 font-medium' : 'text-emerald-300'}>
                  {overSceneCap
                    ? `${sceneCount} blocks exceeds 60-scene limit — split into Part 1 & Part 2`
                    : overBudget
                      ? `Longer than ${targetLabel} target — extend duration to 15m/20m/30m`
                      : `Fits ${targetLabel} target`}
                </span>
              </div>
            );
          })()}

          {activeTab === 'script' && (
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-wider text-stone-500">
                <span className="h-px flex-1 bg-stone-800" />
                <span>OR</span>
                <span className="h-px flex-1 bg-stone-800" />
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (props.canEdit) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => void handleDrop(e)}
                className={`rounded-xl border border-dashed px-4 py-4 flex items-center justify-between gap-4 transition-colors ${
                  isDragging
                    ? 'border-purple-400 bg-purple-500/10'
                    : 'border-stone-700 bg-stone-950/40 hover:border-stone-500'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-purple-500/15 text-purple-300 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm text-stone-200 truncate">
                      Drag &amp; drop a file here or{' '}
                      <button
                        type="button"
                        disabled={!props.canEdit}
                        onClick={() => fileInputRef.current?.click()}
                        className="text-purple-300 hover:text-purple-200 underline underline-offset-2 font-medium"
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5 truncate">
                      PDF, TXT, MD, SRT, PNG, JPEG, or WebP · Auto-extracts chapters securely
                    </p>
                  </div>
                </div>
                <Upload className="w-4 h-4 text-purple-300 shrink-0" />
              </div>
              {extractStatus && (
                <p className="text-[11px] text-emerald-300">{extractStatus}</p>
              )}
              <p className="text-[11px] text-stone-400">
                Tip: Start headings with <code className="text-purple-300"># Chapter 1: Title</code> to auto-build timestamped chapters &amp; study notes.
              </p>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.txt,.md,.srt,.png,.jpg,.jpeg,.webp,.mp3,.wav,.m4a,.mp4,.webm"
            onChange={(e) => void handleFilePick(e)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!props.canEdit}
                onClick={() => setShowAttachPanel((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-700 bg-stone-950 hover:border-stone-500 text-xs text-stone-200 transition-colors disabled:opacity-50"
              >
                <Paperclip className="w-3.5 h-3.5 text-stone-400" />
                Attach
                {props.attachedAssetIds.length > 0 && (
                  <span className="text-purple-300">({props.attachedAssetIds.length})</span>
                )}
              </button>
              <button
                type="button"
                disabled={!props.canEdit}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-stone-400 hover:text-stone-100 transition-colors disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload file
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-stone-300">Review script</span>
              <button
                type="button"
                role="switch"
                aria-checked={props.editScriptFirst}
                aria-label="Review script before rendering"
                disabled={!props.canEdit}
                onClick={() => props.setEditScriptFirst(!props.editScriptFirst)}
                className={`w-10 h-5 rounded-full transition-colors relative disabled:opacity-50 ${
                  props.editScriptFirst ? 'bg-purple-600' : 'bg-stone-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    props.editScriptFirst ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {showAttachPanel && (
            <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-3 space-y-2">
              {props.assets.length === 0 ? (
                <p className="text-xs text-stone-400">
                  No uploaded files yet. Click Upload file above to add PDFs, audio, images, or video clips.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {props.assets.map((asset) => {
                    const checked = props.attachedAssetIds.includes(asset.id);
                    const mode = props.mediaDisplayModes[asset.id] ?? 'still';
                    return (
                      <div key={asset.id} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={!props.canEdit || (!checked && props.attachedAssetIds.length >= 10)}
                          onClick={() =>
                            props.setAttachedAssetIds((prev) =>
                              prev.includes(asset.id)
                                ? prev.filter((id) => id !== asset.id)
                                : [...prev, asset.id].slice(0, 10),
                            )
                          }
                          className={`flex-1 text-left px-2.5 py-1.5 rounded border text-xs truncate disabled:opacity-40 ${
                            checked
                              ? 'border-purple-400 bg-purple-500/15 text-purple-100'
                              : 'border-stone-800 bg-stone-900 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {asset.originalFilename}
                        </button>
                        {checked && asset.mimeType.startsWith('image/') && (
                          <button
                            type="button"
                            onClick={() =>
                              props.setMediaDisplayModes((prev) => ({
                                ...prev,
                                [asset.id]: mode === 'still' ? 'animated' : 'still',
                              }))
                            }
                            className="px-2 py-1 rounded border border-stone-700 text-[10px] text-amber-200 capitalize"
                          >
                            {mode}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-stone-800 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={props.onOpenStyleGallery}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-700 bg-stone-950 hover:border-purple-400 text-xs font-medium text-stone-100 transition-colors max-w-[200px]"
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 shrink-0" />
              <span className="truncate">
                {props.customStyleName || props.selectedStylePreset.shortLabel}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-stone-400 shrink-0" />
            </button>

            <button
              type="button"
              disabled={!props.canEdit}
              onClick={() => setShowCustomStyleInput((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-purple-300 hover:text-purple-200 transition-colors disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Custom style
            </button>

            <div className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-950 px-2 py-1">
              <select
                aria-label="Aspect ratio"
                disabled={!props.canEdit || props.audioOnly || props.coreEngineMode === 'audio_only'}
                value={props.aspectRatio}
                onChange={(e) => props.setAspectRatio(e.target.value as AspectRatioCode)}
                className="bg-transparent text-xs text-stone-200 focus:outline-none disabled:opacity-40"
              >
                {ASPECT_RATIOS.map((r) => (
                  <option key={r.code} value={r.code} className="bg-stone-950">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {!isOwnNarration && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-950 px-2 py-1">
                <Clock className="w-3 h-3 text-stone-400" />
                <select
                  aria-label="Target duration"
                  disabled={!props.canEdit}
                  value={props.targetDuration}
                  onChange={(e) =>
                    props.setTargetDuration(Number(e.target.value) as TargetDurationSeconds)
                  }
                  className="bg-transparent text-xs text-stone-200 focus:outline-none disabled:opacity-40"
                >
                  {DURATION_PRESETS.map((d) => (
                    <option key={d.seconds} value={d.seconds} className="bg-stone-950">
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!isOwnNarration && (
              <button
                type="button"
                onClick={props.onOpenVoicePicker}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-800 bg-stone-950 hover:border-purple-400 px-2.5 py-1.5 text-xs text-stone-200 transition-colors"
              >
                <Mic className="w-3 h-3 text-purple-300" />
                <span>
                  {selectedVoiceLabel}
                  {props.dualVoiceConversational ? ' · Dual' : ''}
                </span>
                <ChevronDown className="w-3 h-3 text-stone-400" />
              </button>
            )}

            {!isOwnNarration && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-950 px-2 py-1">
                <Globe className="w-3 h-3 text-stone-400" />
                <select
                  aria-label="Voiceover language"
                  disabled={!props.canEdit}
                  value={props.voiceLanguage}
                  onChange={(e) => {
                    const next = e.target.value as VoiceLanguageCode;
                    props.setVoiceLanguage(next);
                    props.setMultiLanguages((prev) =>
                      prev.length <= 1 ? [next] : prev.includes(next) ? prev : [...prev.slice(0, 9), next],
                    );
                  }}
                  className="bg-transparent text-xs text-stone-200 focus:outline-none max-w-[115px] disabled:opacity-40"
                >
                  {VOICE_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-stone-950">
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-950 px-2 py-1">
              <select
                aria-label="Audience level"
                disabled={!props.canEdit}
                value={props.audienceLevel}
                onChange={(e) => {
                  setAudienceLocked(true);
                  props.setAudienceLevel(e.target.value as AudienceLevelCode);
                }}
                className="bg-transparent text-xs text-amber-200 focus:outline-none max-w-[125px] disabled:opacity-40"
              >
                {AUDIENCE_LEVELS.map((lvl) => (
                  <option key={lvl.code} value={lvl.code} className="bg-stone-950">
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg border border-stone-800 bg-stone-950 px-2 py-1">
              <select
                aria-label="Subject track"
                disabled={!props.canEdit}
                value={props.subjectTrack}
                onChange={(e) => {
                  setSubjectLocked(true);
                  props.setSubjectTrack(e.target.value as SubjectTrackCode);
                }}
                className="bg-transparent text-xs text-sky-200 focus:outline-none max-w-[140px] disabled:opacity-40"
              >
                {SUBJECT_TRACKS.map((trk) => (
                  <option key={trk.code} value={trk.code} className="bg-stone-950">
                    {trk.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showCustomStyleInput && (
            <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
              <input
                type="text"
                disabled={!props.canEdit}
                maxLength={60}
                value={props.customStyleName}
                onChange={(e) => props.setCustomStyleName(e.target.value)}
                placeholder="Custom style label (e.g. Brand Notebook)"
                className="bg-stone-950 border border-stone-700 rounded-md px-3 py-1.5 text-xs text-stone-100"
              />
              <input
                type="url"
                disabled={!props.canEdit}
                maxLength={300}
                value={props.referenceUrl}
                onChange={(e) => props.setReferenceUrl(e.target.value)}
                placeholder="Reference video URL (metadata only)"
                className="bg-stone-950 border border-stone-700 rounded-md px-3 py-1.5 text-xs text-stone-100"
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-400 hover:text-stone-100 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Advanced settings
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
            />
          </button>

          {showAdvanced && (
            <div className="w-full rounded-xl border border-stone-800 bg-stone-900/50 p-4 space-y-4 text-left">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {CORE_ENGINE_MODES.map((mode) => {
                  const selected =
                    props.coreEngineMode === mode.code &&
                    props.projectEngine !== 'manim' &&
                    props.projectEngine !== 'trim';
                  return (
                    <button
                      key={mode.code}
                      type="button"
                      disabled={!props.canEdit}
                      onClick={() => {
                        props.setCoreEngineMode(mode.code);
                        props.setProjectEngine(mode.dbEngine);
                        props.setAudioOnly(mode.code === 'audio_only');
                        if (mode.code === 'canvas') props.setPenInHand(true);
                        if (mode.code === 'sketch') props.setPenInHand(false);
                      }}
                      className={`text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-500/10 text-amber-100'
                          : 'border-stone-800 bg-stone-950/60 text-stone-300 hover:border-stone-600'
                      }`}
                    >
                      <p className="font-semibold">{mode.label}</p>
                      <p className="text-[10px] text-stone-400 truncate mt-0.5">{mode.tagline}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => props.setProjectEngine('manim')}
                  className={`px-2.5 py-1 rounded border ${
                    props.projectEngine === 'manim'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                      : 'border-stone-800 bg-stone-950 text-stone-400'
                  }`}
                >
                  Math / Code (Manim)
                </button>
                <button
                  type="button"
                  onClick={() => props.setProjectEngine('trim')}
                  className={`px-2.5 py-1 rounded border ${
                    props.projectEngine === 'trim'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                      : 'border-stone-800 bg-stone-950 text-stone-400'
                  }`}
                >
                  Lossless Cut &amp; Trim
                </button>
                {props.coreEngineMode === 'canvas' && (
                  <button
                    type="button"
                    onClick={() =>
                      props.setCanvasVariant(
                        props.canvasVariant === 'compact' ? 'expanded' : 'compact',
                      )
                    }
                    className="px-2.5 py-1 rounded border border-stone-800 bg-stone-950 text-stone-300 capitalize"
                  >
                    Canvas: {props.canvasVariant}
                  </button>
                )}
                {props.coreEngineMode === 'studio' && (
                  <select
                    aria-label="Studio animation mode"
                    value={props.studioSubMode}
                    onChange={(e) => props.setStudioSubMode(e.target.value as StudioSubModeCode)}
                    className="bg-stone-950 border border-stone-800 rounded px-2 py-1 text-stone-200"
                  >
                    <option value="2d">2D Animation</option>
                    <option value="3d">3D Animation</option>
                    <option value="enhanced_whiteboard">Enhanced Whiteboard</option>
                  </select>
                )}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label htmlFor="adv-classic-preset" className="block text-stone-400 mb-1">
                    Classic style preset
                  </label>
                  <select
                    id="adv-classic-preset"
                    value={props.classicStylePreset}
                    onChange={(e) => {
                      const id = e.target.value;
                      props.setClassicStylePreset(id);
                      const p = CLASSIC_STYLE_PRESETS.find((x) => x.id === id);
                      if (p) props.setSelectedStyleId(p.mapsToStyleId);
                    }}
                    className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                  >
                    {CLASSIC_STYLE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adv-bg-music" className="block text-stone-400 mb-1">
                    Background music
                  </label>
                  <select
                    id="adv-bg-music"
                    value={props.backgroundMusic}
                    onChange={(e) =>
                      props.setBackgroundMusic(e.target.value as BackgroundMusicCode)
                    }
                    className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                  >
                    {BACKGROUND_MUSIC_TRACKS.map((track) => (
                      <option key={track.code} value={track.code}>
                        {track.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adv-tone" className="block text-stone-400 mb-1">
                    Narrator tone
                  </label>
                  <select
                    id="adv-tone"
                    value={props.narratorTone}
                    onChange={(e) => props.setNarratorTone(e.target.value as NarratorToneCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                  >
                    {NARRATOR_TONES.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="adv-presenter" className="block text-stone-400 mb-1">
                    Presenter / Webcam
                  </label>
                  <select
                    id="adv-presenter"
                    value={props.presenterMode}
                    onChange={(e) => props.setPresenterMode(e.target.value as PresenterModeCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                  >
                    <option value="none">None</option>
                    <option value="avatar">AI Avatar</option>
                    <option value="webcam">Webcam overlay</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                <select
                  aria-label="Resolution"
                  value={props.resolution}
                  onChange={(e) => props.setResolution(e.target.value as ResolutionCode)}
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1.5 text-stone-200"
                >
                  <option value="1080p">1080p Full HD</option>
                  <option value="720p">720p HD</option>
                </select>
                <select
                  aria-label="Color mode"
                  value={props.colorMode}
                  onChange={(e) => props.setColorMode(e.target.value as ColorModeCode)}
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1.5 text-stone-200"
                >
                  <option value="color">Color</option>
                  <option value="bw">Black &amp; White</option>
                </select>
                <select
                  aria-label="Pacing"
                  value={props.pacing}
                  onChange={(e) => props.setPacing(e.target.value as PacingCode)}
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1.5 text-stone-200"
                >
                  <option value="normal">Normal pacing</option>
                  <option value="fast">Fast pacing</option>
                </select>
                <select
                  aria-label="Effort"
                  value={props.effort}
                  onChange={(e) => props.setEffort(e.target.value as EffortCode)}
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1.5 text-stone-200"
                >
                  <option value="low">Effort: Low</option>
                  <option value="medium">Effort: Medium</option>
                  <option value="high">Effort: High</option>
                  <option value="xhigh">Effort: XHigh</option>
                </select>
                <select
                  aria-label="Scene boundary mode"
                  value={props.sceneBoundaryMode}
                  onChange={(e) =>
                    props.setSceneBoundaryMode(e.target.value as SceneBoundaryModeCode)
                  }
                  className="bg-stone-950 border border-stone-800 rounded px-2 py-1.5 text-stone-200"
                >
                  <option value="auto">Scenes: Auto</option>
                  <option value="sentence">Scenes: Sentence</option>
                  <option value="manual">Scenes: Manual</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-stone-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.penInHand}
                    onChange={(e) => props.setPenInHand(e.target.checked)}
                    className="accent-amber-400"
                  />
                  Pen in hand
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.scriptOnlyOnScreenText}
                    onChange={(e) => props.setScriptOnlyOnScreenText(e.target.checked)}
                    className="accent-amber-400"
                  />
                  On-screen text from script only
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.brandOverlay}
                    onChange={(e) => props.setBrandOverlay(e.target.checked)}
                    className="accent-amber-400"
                  />
                  Stamp Brilliant P logo &amp; outro
                </label>
              </div>

              {props.brandOverlay && (
                <div className="grid sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={64}
                    value={props.outroHandle}
                    onChange={(e) => props.setOutroHandle(e.target.value)}
                    placeholder="Outro handle (e.g. @brilliantp)"
                    className="bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                  />
                  <select
                    aria-label="Custom logo image"
                    value={props.logoAssetId}
                    onChange={(e) => props.setLogoAssetId(e.target.value)}
                    className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-xs text-stone-100"
                  >
                    <option value="">Default Brilliant P logo</option>
                    {props.assets
                      .filter((a) => a.mimeType.startsWith('image/'))
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          Logo: {a.originalFilename}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {props.presenterMode !== 'none' && (
                <div className="grid sm:grid-cols-3 gap-2 text-xs">
                  {props.presenterMode === 'avatar' && (
                    <>
                      <select
                        aria-label="Built-in avatar"
                        value={props.avatarId}
                        onChange={(e) => props.setAvatarId(e.target.value)}
                        className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                      >
                        {BUILT_IN_AVATARS.map((av) => (
                          <option key={av.id} value={av.id}>
                            {av.label}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Custom selfie image"
                        value={props.avatarAssetId}
                        onChange={(e) => props.setAvatarAssetId(e.target.value)}
                        className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                      >
                        <option value="">Or choose selfie image…</option>
                        {props.assets
                          .filter((a) => a.mimeType.startsWith('image/'))
                          .map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.originalFilename}
                            </option>
                          ))}
                      </select>
                    </>
                  )}
                  <select
                    aria-label="PiP layout"
                    value={props.webcamLayout}
                    onChange={(e) => props.setWebcamLayout(e.target.value as WebcamLayoutCode)}
                    className="bg-stone-950 border border-stone-700 rounded px-2 py-1.5 text-stone-100"
                  >
                    <option value="pip_circle">PiP: Round circle</option>
                    <option value="split_screen">Split-screen / Top-bottom</option>
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={500}
                  value={props.voiceInstructions}
                  onChange={(e) => props.setVoiceInstructions(e.target.value)}
                  placeholder="Voice instructions (optional)"
                  className="bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <input
                  type="text"
                  maxLength={500}
                  value={props.videoInstructions}
                  onChange={(e) => props.setVideoInstructions(e.target.value)}
                  placeholder="Video instructions (optional)"
                  className="bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={props.characterDescription}
                  onChange={(e) => props.setCharacterDescription(e.target.value)}
                  placeholder="Character consistency description (Beta)"
                  className="bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                />
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    maxLength={300}
                    value={props.referenceUrl}
                    onChange={(e) => props.setReferenceUrl(e.target.value)}
                    placeholder="Reference style URL (metadata only)"
                    className="w-full bg-stone-950 border border-stone-700 rounded pl-8 pr-2.5 py-1.5 text-xs text-stone-100"
                  />
                </div>
              </div>

              {props.assets.some((a) => a.mimeType.startsWith('image/')) && (
                <select
                  aria-label="Character reference image"
                  value={props.characterRefAssetId}
                  onChange={(e) => props.setCharacterRefAssetId(e.target.value)}
                  className="w-full sm:w-auto bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-200"
                >
                  <option value="">Character reference image (optional)</option>
                  {props.assets
                    .filter((a) => a.mimeType.startsWith('image/'))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        Ref: {a.originalFilename}
                      </option>
                    ))}
                </select>
              )}

              {!isOwnNarration && (
                <div className="border-t border-stone-800 pt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-300">
                      Multi-language batch ({props.multiLanguages.length}/10):{' '}
                      <span className="text-stone-400">
                        {props.multiLanguages.map(getVoiceLanguageLabel).join(', ')}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMultiLangGrid((v) => !v)}
                      className="text-amber-300 hover:underline"
                    >
                      {showMultiLangGrid ? 'Hide' : 'Pick languages'}
                    </button>
                  </div>
                  {showMultiLangGrid && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 max-h-36 overflow-y-auto pr-1">
                      {VOICE_LANGUAGES.map((lang) => {
                        const checked = props.multiLanguages.includes(lang.code);
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            disabled={!props.canEdit || (!checked && props.multiLanguages.length >= 10)}
                            onClick={() =>
                              props.setMultiLanguages((prev) =>
                                prev.includes(lang.code)
                                  ? prev.length > 1
                                    ? prev.filter((c) => c !== lang.code)
                                    : prev
                                  : [...prev, lang.code].slice(0, 10),
                              )
                            }
                            className={`px-1.5 py-1 rounded border text-[10px] truncate text-left ${
                              checked
                                ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                                : 'border-stone-800 bg-stone-950 text-stone-400'
                            }`}
                          >
                            {lang.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={props.busy || !props.canEdit}
            className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-lg transition-colors disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {props.multiLanguages.length > 1 && !isOwnNarration
              ? `Create ${props.multiLanguages.length} language drafts`
              : props.editScriptFirst
                ? 'Save & review script'
                : 'Create video draft'}
          </button>

          <button
            type="button"
            onClick={() => setShowPreviewCard((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-purple-300 hover:text-purple-200 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            Preview {props.customStyleName || props.selectedStylePreset.shortLabel}
          </button>

          {showPreviewCard && (
            <div className="w-full max-w-md pt-1">
              <StylePreviewCard
                stylePreset={props.selectedStylePreset}
                voiceLanguage={props.voiceLanguage}
                aspectRatio={props.aspectRatio}
                onApplySample={() => {
                  props.setProjectTitle(props.selectedStylePreset.sampleTitle);
                  props.setProjectPrompt(props.selectedStylePreset.samplePrompt);
                  props.setProjectEngine(props.selectedStylePreset.recommendedEngine);
                  props.setAspectRatio(props.selectedStylePreset.defaultAspectRatio);
                }}
              />
            </div>
          )}
        </div>
      </form>

      <div className="pt-2 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-6">
            <h2 className="text-sm font-semibold text-stone-200">Create own style</h2>
            <h2 className="text-sm font-semibold text-stone-200 hidden sm:block">Suggested styles</h2>
          </div>
          <button
            type="button"
            onClick={props.onOpenStyleGallery}
            className="inline-flex items-center gap-1 text-xs font-medium text-purple-300 hover:text-purple-200"
          >
            View all styles ({VISUAL_STYLES.length})
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={props.onOpenStyleGallery}
            className="rounded-xl border border-dashed border-purple-400/50 bg-gradient-to-br from-purple-950/60 to-stone-950 p-4 flex flex-col items-center justify-center text-center gap-2 hover:border-purple-300 transition-colors min-h-[128px]"
          >
            <div className="w-10 h-10 rounded-xl bg-stone-100 text-purple-700 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-stone-100">Create a style</p>
              <p className="text-[11px] text-stone-400 mt-0.5">Video link or image</p>
            </div>
          </button>

          {suggestedStyles.map((style) => {
            const active = style.id === props.selectedStylePreset.id;
            return (
              <div
                key={style.id}
                className={`rounded-xl border p-2 transition-colors ${
                  active
                    ? 'border-purple-400 bg-purple-500/10'
                    : 'border-stone-800 bg-stone-900/40 hover:border-stone-600'
                }`}
              >
                <StylePreviewCard
                  stylePreset={style}
                  voiceLanguage={props.voiceLanguage}
                  aspectRatio={style.defaultAspectRatio}
                  onApplySample={() => {
                    props.setSelectedStyleId(style.id);
                    props.setProjectEngine(style.recommendedEngine);
                    props.setAspectRatio(style.defaultAspectRatio);
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    props.setSelectedStyleId(style.id);
                    props.setProjectEngine(style.recommendedEngine);
                    props.setAspectRatio(style.defaultAspectRatio);
                  }}
                  className="mt-1.5 w-full text-left px-1 text-xs font-medium text-stone-200 hover:text-purple-200 truncate"
                >
                  {style.shortLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-center text-[11px] text-stone-500 pt-2">
        Brilliant P Studio renders drafts locally with zero paid API keys. Always verify generated narration and media rights before publishing.
      </p>
    </div>
  );
}
