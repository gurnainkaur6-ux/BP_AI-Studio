import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  History,
  Image as ImageIcon,
  Layers,
  Mic,
  Play,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  ScrollText,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  countWords,
  estimateReadSeconds,
  parseScriptOrSrtToScenes,
} from '../lib/templates.ts';
import {
  applyNaturalLanguageEdit,
  AUDIENCE_LEVELS,
  type AudienceLevelCode,
  BACKGROUND_MUSIC_TRACKS,
  type BackgroundMusicCode,
  buildDefaultScenes,
  buildStudentWorksheetHtml,
  buildStudyNotesHtml,
  buildTeacherAnswerKeyHtml,
  getVisualStylePreset,
  isSafeReferenceUrl,
  MAX_SCENES,
  NARRATOR_TONES,
  type NarratorToneCode,
  type PacingCode,
  SCENE_LAYOUT_OPTIONS,
  type SceneLayoutCode,
  type ProjectSpec,
  type ProjectVersion,
  SCENE_ANIMATION_TYPES,
  type SceneAnimationType,
  type SceneComponent,
  type SceneComponentKind,
  type StoryboardScene,
  SUBJECT_TRACKS,
  type SubjectTrackCode,
  VOICE_GENDERS,
  type VoiceGenderCode,
  VOICE_LANGUAGES,
  type VoiceLanguageCode,
  type WorkspaceBrandKit,
} from '../lib/visual-styles.ts';

type EditorTab = 'scenes' | 'visual_edit' | 'frames' | 'time_align' | 'components' | 'audio';

export interface StoryboardAssetOption {
  id: string;
  originalFilename: string;
  mimeType: string;
}

interface EditableProject {
  id: string;
  title: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  specJson?: Partial<ProjectSpec>;
}

export interface StoryboardSavePayload {
  projectId: string;
  title: string;
  scenes: StoryboardScene[];
  components: SceneComponent[];
  versions: ProjectVersion[];
  targetDurationSeconds: number;
  voiceLanguage: VoiceLanguageCode;
  voiceGender: VoiceGenderCode;
  narratorTone: NarratorToneCode;
  pacing: PacingCode;
  backgroundMusic: BackgroundMusicCode;
  voiceInstructions?: string;
  customAudioAssetId?: string | null;
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
}

interface StoryboardModalProps {
  project: EditableProject;
  assets: StoryboardAssetOption[];
  monthlyQuotaSeconds: number;
  usedQuotaSeconds: number;
  canEdit: boolean;
  busy: boolean;
  onClose: () => void;
  onSave: (payload: StoryboardSavePayload) => Promise<void>;
  onSaveAndRender: (payload: StoryboardSavePayload) => Promise<void>;
  onDownloadSrt: (projectId: string, title: string) => Promise<void>;
  onExtractFile?: (file: File) => Promise<{
    text: string;
    scenes: StoryboardScene[];
    pageCount: number;
  } | null>;
  onUploadFile?: (file: File) => Promise<StoryboardAssetOption | null>;
  resolveAssetUrl?: (assetId: string) => Promise<string | null>;
  brandKit?: WorkspaceBrandKit;
  onCreateShort?: (liveScenes: StoryboardScene[], liveTitle: string) => Promise<void> | void;
}

const TIMELINE_CHIP_COLORS = [
  'border-amber-400/60 bg-amber-500/15 text-amber-200',
  'border-sky-400/60 bg-sky-500/15 text-sky-200',
  'border-emerald-400/60 bg-emerald-500/15 text-emerald-200',
  'border-violet-400/60 bg-violet-500/15 text-violet-200',
  'border-rose-400/60 bg-rose-500/15 text-rose-200',
  'border-teal-400/60 bg-teal-500/15 text-teal-200',
];

const QUICK_EDIT_PROMPTS = [
  'Set scene 1 title to START HERE',
  'Shorten pacing for Reels',
  'Uppercase all headers',
  'Add scene: Quick Recap and 2FA Checklist',
];

export function StoryboardModal({
  project,
  assets,
  monthlyQuotaSeconds,
  usedQuotaSeconds,
  canEdit,
  busy,
  onClose,
  onSave,
  onSaveAndRender,
  onDownloadSrt,
  onExtractFile,
  onUploadFile,
  resolveAssetUrl,
  brandKit,
  onCreateShort,
}: StoryboardModalProps) {
  const [tab, setTab] = useState<EditorTab>('scenes');
  const [title, setTitle] = useState(project.title);
  const [scenes, setScenes] = useState<StoryboardScene[]>([]);
  const [components, setComponents] = useState<SceneComponent[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);

  const [editInstruction, setEditInstruction] = useState('');
  const [editSummary, setEditSummary] = useState<string | null>(null);
  const [undoScenes, setUndoScenes] = useState<StoryboardScene[] | null>(null);

  const [frameIdx, setFrameIdx] = useState(0);
  const [versionLabel, setVersionLabel] = useState('');

  const [newCompSceneId, setNewCompSceneId] = useState('');
  const [newCompKind, setNewCompKind] = useState<SceneComponentKind>('illustration');
  const [newCompAnim, setNewCompAnim] = useState<SceneAnimationType>('sketch');
  const [newCompDesc, setNewCompDesc] = useState('');

  const [audioLanguage, setAudioLanguage] = useState<VoiceLanguageCode>('en');
  const [audioGender, setAudioGender] = useState<VoiceGenderCode>('female');
  const [audioTone, setAudioTone] = useState<NarratorToneCode>('conversational');
  const [audioPacing, setAudioPacing] = useState<PacingCode>('normal');
  const [audioMusic, setAudioMusic] = useState<BackgroundMusicCode>('none');
  const [audioInstructions, setAudioInstructions] = useState('');
  const [audioCustomAssetId, setAudioCustomAssetId] = useState('');
  const [audienceLevel, setAudienceLevel] = useState<AudienceLevelCode>('pro');
  const [subjectTrack, setSubjectTrack] = useState<SubjectTrackCode>('skills');
  const [showScriptImporter, setShowScriptImporter] = useState(false);
  const [importText, setImportText] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [importingFile, setImportingFile] = useState(false);

  const [recordingSceneId, setRecordingSceneId] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [uploadingAudioSceneId, setUploadingAudioSceneId] = useState<string | null>(null);
  const [previewAudioSceneId, setPreviewAudioSceneId] = useState<string | null>(null);
  const [previewAudioUrl, setPreviewAudioUrl] = useState<string | null>(null);
  const [loadingAudioPreviewId, setLoadingAudioPreviewId] = useState<string | null>(null);
  const [teleprompterIdx, setTeleprompterIdx] = useState<number | null>(null);
  const [teleprompterFontPx, setTeleprompterFontPx] = useState<number>(30);
  const [teleprompterAutoScroll, setTeleprompterAutoScroll] = useState<boolean>(false);
  const [confirmAction, setConfirmAction] = useState<'close' | 'short' | null>(null);
  const [dragSceneIdx, setDragSceneIdx] = useState<number | null>(null);
  const [dragOverSceneIdx, setDragOverSceneIdx] = useState<number | null>(null);
  const [showMultilingualEditor, setShowMultilingualEditor] = useState(false);
  const [altEditorLang, setAltEditorLang] = useState<VoiceLanguageCode>('hi');
  const initialSnapshotRef = useRef<string>('');
  const teleprompterScrollRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recorderStreamRef = useRef<MediaStream | null>(null);
  const recorderChunksRef = useRef<Blob[]>([]);
  const recorderTimerRef = useRef<number | null>(null);
  const recorderStartedAtRef = useRef<number>(0);

  const cleanupRecorder = () => {
    if (recorderTimerRef.current !== null) {
      window.clearInterval(recorderTimerRef.current);
      recorderTimerRef.current = null;
    }
    if (recorderStreamRef.current) {
      recorderStreamRef.current.getTracks().forEach((t) => t.stop());
      recorderStreamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupRecorder();
    };
  }, []);

  useEffect(() => {
    if (teleprompterIdx === null || !teleprompterAutoScroll) return;
    const el = teleprompterScrollRef.current;
    if (!el) return;
    const timer = window.setInterval(() => {
      el.scrollTop += 1;
    }, 35);
    return () => window.clearInterval(timer);
  }, [teleprompterIdx, teleprompterAutoScroll]);

  useEffect(() => {
    if (teleprompterIdx === null) return;
    if (teleprompterScrollRef.current) teleprompterScrollRef.current.scrollTop = 0;
    setPreviewAudioSceneId(null);
    setPreviewAudioUrl(null);
  }, [teleprompterIdx]);

  useEffect(() => {
    if (teleprompterIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') {
        if (e.key !== 'Escape') return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setTeleprompterAutoScroll(false);
        setTeleprompterIdx(null);
        setPreviewAudioSceneId(null);
        setPreviewAudioUrl(null);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setTeleprompterIdx((i) => (i !== null ? Math.min(scenes.length - 1, i + 1) : 0));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setTeleprompterIdx((i) => (i !== null ? Math.max(0, i - 1) : 0));
      } else if ((e.key === ' ' || e.key.toLowerCase() === 'r') && canEdit && onUploadFile) {
        e.preventDefault();
        const active = scenes[teleprompterIdx];
        if (!active) return;
        if (recordingSceneId === active.id) {
          stopSceneRecording();
        } else if (recordingSceneId === null && uploadingAudioSceneId !== active.id) {
          void startSceneRecording(teleprompterIdx, active.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teleprompterIdx, scenes, canEdit, onUploadFile, recordingSceneId, uploadingAudioSceneId]);

  const toggleAudioPreview = async (sceneId: string, audioAssetId: string) => {
    if (previewAudioSceneId === sceneId) {
      setPreviewAudioSceneId(null);
      setPreviewAudioUrl(null);
      return;
    }
    if (!resolveAssetUrl) return;
    setLoadingAudioPreviewId(sceneId);
    setRecordingError(null);
    try {
      const url = await resolveAssetUrl(audioAssetId);
      if (url) {
        setPreviewAudioSceneId(sceneId);
        setPreviewAudioUrl(url);
      } else {
        setRecordingError('Could not load voice preview URL.');
      }
    } finally {
      setLoadingAudioPreviewId(null);
    }
  };

  useEffect(() => {
    setTitle(project.title);
    const existing = project.specJson?.scenes;
    const initialScenes =
      Array.isArray(existing) && existing.length > 0
        ? existing.map((s) => ({ ...s }))
        : buildDefaultScenes(
            project.specJson?.keywordHeaders ??
              getVisualStylePreset(project.specJson?.visualStyle).keywordHeaders,
            Math.min(project.specJson?.targetDurationSeconds ?? 60, 300),
            project.specJson?.prompt,
          );
    setScenes(initialScenes);
    setComponents(
      Array.isArray(project.specJson?.components)
        ? project.specJson!.components!.map((c) => ({ ...c }))
        : [],
    );
    setVersions(
      Array.isArray(project.specJson?.versions)
        ? project.specJson!.versions!.map((v) => ({
            ...v,
            scenes: v.scenes.map((s) => ({ ...s })),
          }))
        : [],
    );
    setAudioLanguage(project.specJson?.voiceLanguage ?? 'en');
    setAudioGender(project.specJson?.voiceGender ?? 'female');
    setAudioTone(project.specJson?.narratorTone ?? 'conversational');
    setAudioPacing(project.specJson?.pacing ?? 'normal');
    setAudioMusic(project.specJson?.backgroundMusic ?? 'none');
    setAudioInstructions(project.specJson?.voiceInstructions ?? '');
    setAudioCustomAssetId(project.specJson?.customAudioAssetId ?? '');
    setAudienceLevel(project.specJson?.audienceLevel ?? 'pro');
    setSubjectTrack(project.specJson?.subjectTrack ?? 'skills');
    setFrameIdx(0);
    setNewCompSceneId(initialScenes[0]?.id ?? 'scene-1');
    setEditSummary(null);
    setUndoScenes(null);
    setConfirmAction(null);
    setTab('scenes');
    initialSnapshotRef.current = JSON.stringify({
      title: project.title.trim(),
      scenes: initialScenes,
      components: Array.isArray(project.specJson?.components)
        ? project.specJson!.components!
        : [],
      versions: Array.isArray(project.specJson?.versions)
        ? project.specJson!.versions!
        : [],
      voiceLanguage: project.specJson?.voiceLanguage ?? 'en',
      voiceGender: project.specJson?.voiceGender ?? 'female',
      narratorTone: project.specJson?.narratorTone ?? 'conversational',
      pacing: project.specJson?.pacing ?? 'normal',
      backgroundMusic: project.specJson?.backgroundMusic ?? 'none',
      voiceInstructions: (project.specJson?.voiceInstructions ?? '').trim(),
      customAudioAssetId: project.specJson?.customAudioAssetId ?? '',
      audienceLevel: project.specJson?.audienceLevel ?? 'pro',
      subjectTrack: project.specJson?.subjectTrack ?? 'skills',
    });
  }, [project]);

  const isSketchEngine = project.specJson?.coreEngineMode === 'sketch';

  const imageAssets = useMemo(
    () => assets.filter((a) => a.mimeType.startsWith('image/') && !a.mimeType.includes('svg')),
    [assets],
  );
  const audioAssets = useMemo(
    () => assets.filter((a) => a.mimeType.startsWith('audio/') || a.mimeType === 'video/webm'),
    [assets],
  );

  const stopSceneRecording = () => {
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      cleanupRecorder();
      setRecordingSceneId(null);
      setRecordingSeconds(0);
    }
  };

  const measureAudioDuration = (blob: Blob, fallbackSeconds: number): Promise<number> => {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const audio = document.createElement('audio');
      audio.preload = 'metadata';
      let done = false;
      const finish = (secs: number) => {
        if (done) return;
        done = true;
        URL.revokeObjectURL(url);
        resolve(Math.min(180, Math.max(2, Math.round(secs))));
      };
      const timer = window.setTimeout(() => finish(fallbackSeconds), 1800);
      audio.onloadedmetadata = () => {
        window.clearTimeout(timer);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          finish(Math.ceil(audio.duration));
        } else {
          finish(fallbackSeconds);
        }
      };
      audio.onerror = () => {
        window.clearTimeout(timer);
        finish(fallbackSeconds);
      };
      audio.src = url;
    });
  };

  const startSceneRecording = async (sceneIdx: number, sceneId: string) => {
    if (!onUploadFile) return;
    setRecordingError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordingError('Microphone recording is not supported in this browser. Upload an MP3/WAV instead.');
      return;
    }
    try {
      cleanupRecorder();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorderStreamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorderChunksRef.current = [];
      recorderStartedAtRef.current = Date.now();
      setRecordingSceneId(sceneId);
      setRecordingSeconds(0);

      recorderTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(Math.floor((Date.now() - recorderStartedAtRef.current) / 1000));
      }, 250);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recorderChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const elapsedSec = Math.max(2, Math.ceil((Date.now() - recorderStartedAtRef.current) / 1000));
        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recorderChunksRef.current, { type: blobType });
        cleanupRecorder();
        setRecordingSceneId(null);
        setRecordingSeconds(0);
        if (blob.size === 0) return;

        setUploadingAudioSceneId(sceneId);
        try {
          const syncedSeconds = await measureAudioDuration(blob, elapsedSec);
          const safeName = `scene-${sceneIdx + 1}-voice-${Date.now()}.webm`;
          const file = new File([blob], safeName, { type: blobType.split(';')[0] || 'audio/webm' });
          const uploaded = await onUploadFile(file);
          if (uploaded) {
            updateSceneById(sceneId, {
              audioAssetId: uploaded.id,
              durationSeconds: syncedSeconds,
            });
          } else {
            setRecordingError('Could not save the recorded audio clip.');
          }
        } catch {
          setRecordingError('Failed to upload recorded voiceover.');
        } finally {
          setUploadingAudioSceneId(null);
        }
      };

      recorder.start();
    } catch {
      cleanupRecorder();
      setRecordingSceneId(null);
      setRecordingError('Microphone access was denied or unavailable.');
    }
  };

  const totalSeconds = scenes.reduce(
    (sum, s) => sum + Math.max(2, Number(s.durationSeconds) || 0),
    0,
  );
  const remainingAfter = Math.max(0, monthlyQuotaSeconds - usedQuotaSeconds - totalSeconds);

  const timelineSegments = useMemo(() => {
    let cursor = 0;
    return scenes.map((scene, index) => {
      const dur = Math.max(2, Number(scene.durationSeconds) || 5);
      const startSec = cursor;
      const endSec = cursor + dur;
      cursor = endSec;
      return {
        index,
        scene,
        startSec,
        endSec,
        duration: dur,
        colorClass: TIMELINE_CHIP_COLORS[index % TIMELINE_CHIP_COLORS.length]!,
      };
    });
  }, [scenes]);

  const updateScene = (idx: number, patch: Partial<StoryboardScene>) => {
    setScenes((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const updateSceneById = (sceneId: string, patch: Partial<StoryboardScene>) => {
    setScenes((prev) => prev.map((item) => (item.id === sceneId ? { ...item, ...patch } : item)));
  };

  const addScene = () => {
    if (scenes.length >= MAX_SCENES) return;
    setScenes((prev) => [
      ...prev,
      {
        id: `scene-${Date.now()}`,
        header: `SCENE ${prev.length + 1}`,
        narration: '',
        visualPrompt: 'Simple visual icon synced with voiceover.',
        durationSeconds: 10,
      },
    ]);
  };

  const removeScene = (idx: number) => {
    if (scenes.length <= 1) return;
    const removedId = scenes[idx]?.id;
    setScenes((prev) => prev.filter((_, i) => i !== idx));
    if (removedId) {
      setComponents((prev) => prev.filter((c) => c.sceneId !== removedId));
    }
    setFrameIdx((prev) => Math.max(0, Math.min(prev, scenes.length - 2)));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= scenes.length) return;
    setScenes((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved!);
      return copy;
    });
  };

  const reorderScenes = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= scenes.length ||
      toIdx >= scenes.length ||
      recordingSceneId !== null ||
      uploadingAudioSceneId !== null
    ) {
      return;
    }
    setUndoScenes(scenes.map((s) => ({ ...s })));
    setScenes((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved!);
      return copy;
    });
  };

  const handleApplyVisualEdit = (instructionOverride?: string) => {
    const text = (instructionOverride ?? editInstruction).trim();
    if (!text) return;
    const result = applyNaturalLanguageEdit(scenes, text);
    setUndoScenes(scenes.map((s) => ({ ...s })));
    setScenes(result.scenes);
    setEditSummary(result.summary);
    if (!instructionOverride) {
      setEditInstruction('');
    }
  };

  const handleSaveSnapshot = () => {
    const label = versionLabel.trim() || `Version ${versions.length + 1}`;
    const snapshot: ProjectVersion = {
      id: `v-${Date.now()}`,
      label: label.slice(0, 60),
      savedAt: new Date().toISOString(),
      scenes: scenes.map((s) => ({ ...s })),
    };
    setVersions((prev) => [...prev.slice(-9), snapshot]);
    setVersionLabel('');
    setEditSummary(`Saved snapshot "${snapshot.label}". Save draft to persist.`);
  };

  const handleRestoreVersion = (version: ProjectVersion) => {
    setUndoScenes(scenes.map((s) => ({ ...s })));
    setScenes(version.scenes.map((s) => ({ ...s })));
    setFrameIdx(0);
    setEditSummary(`Restored snapshot "${version.label}".`);
  };

  const handleAddComponent = () => {
    if (!newCompDesc.trim() || components.length >= 24) return;
    const targetSceneId =
      scenes.some((s) => s.id === newCompSceneId) ? newCompSceneId : scenes[0]?.id ?? 'scene-1';
    setComponents((prev) => [
      ...prev,
      {
        id: `comp-${Date.now()}`,
        sceneId: targetSceneId,
        kind: newCompKind,
        description: newCompDesc.trim().slice(0, 240),
        animationType: newCompAnim,
      },
    ]);
    setNewCompDesc('');
  };

  const updateComponent = (id: string, patch: Partial<SceneComponent>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const removeComponent = (id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  };

  const safeRefUrl =
    project.specJson?.referenceUrl && isSafeReferenceUrl(project.specJson.referenceUrl)
      ? project.specJson.referenceUrl
      : null;

  const activeFrameScene = scenes[frameIdx] ?? scenes[0];

  const payload: StoryboardSavePayload = {
    projectId: project.id,
    title: title.trim() || project.title,
    scenes,
    components,
    versions,
    targetDurationSeconds: Math.min(3600, Math.max(5, Math.round(totalSeconds))),
    voiceLanguage: audioLanguage,
    voiceGender: audioGender,
    narratorTone: audioTone,
    pacing: audioPacing,
    backgroundMusic: audioMusic,
    voiceInstructions: audioInstructions.trim() || undefined,
    customAudioAssetId: audioCustomAssetId || null,
    audienceLevel,
    subjectTrack,
  };

  const currentSnapshot = JSON.stringify({
    title: title.trim(),
    scenes,
    components,
    versions,
    voiceLanguage: audioLanguage,
    voiceGender: audioGender,
    narratorTone: audioTone,
    pacing: audioPacing,
    backgroundMusic: audioMusic,
    voiceInstructions: audioInstructions.trim(),
    customAudioAssetId: audioCustomAssetId,
    audienceLevel,
    subjectTrack,
  });
  const isDirty = canEdit && initialSnapshotRef.current !== '' && currentSnapshot !== initialSnapshotRef.current;

  const requestClose = () => {
    if (isDirty) {
      setConfirmAction('close');
      return;
    }
    onClose();
  };

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (teleprompterIdx !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      requestCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [teleprompterIdx]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="storyboard-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-800 flex items-center justify-between gap-4 bg-stone-950">
          <div className="min-w-0 flex-1">
            <h2 id="storyboard-modal-title" className="text-lg font-semibold">
              Studio storyboard editor
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Est. {totalSeconds}s · {remainingAfter}s remaining in monthly quota after this render
              {project.specJson?.audioOnly ? ' · Audio-only podcast mode' : ''}
              {project.specJson?.penInHand ? ' · Pen-in-hand enabled' : ''}
              {isDirty ? ' · Unsaved changes' : ''}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close storyboard editor"
            onClick={requestClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmAction === 'close' && (
          <div className="px-6 py-2.5 border-b border-amber-500/40 bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <span>You have unsaved storyboard changes. Discard them and close?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-2.5 py-1 rounded border border-stone-600 text-stone-200 hover:border-stone-400"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmAction(null);
                  onClose();
                }}
                className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold"
              >
                Discard &amp; close
              </button>
            </div>
          </div>
        )}

        {confirmAction === 'short' && onCreateShort && (
          <div className="px-6 py-2.5 border-b border-amber-500/40 bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <span>You have unsaved changes. Save this project before creating the 60s Short?</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-2.5 py-1 rounded border border-stone-600 text-stone-200 hover:border-stone-400"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmAction(null);
                  void onCreateShort(scenes, title || project.title);
                }}
                className="px-2.5 py-1 rounded border border-rose-500/50 text-rose-200 hover:bg-rose-950/50"
              >
                Skip save &amp; open Short
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmAction(null);
                  void onSave(payload).then(() => onCreateShort(scenes, title || project.title));
                }}
                className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold"
              >
                Save &amp; Create Short
              </button>
            </div>
          </div>
        )}

        <div className="px-6 pt-3 pb-2 border-b border-stone-800 flex flex-wrap items-center gap-1.5 bg-stone-950">
          {(
            [
              ['scenes', 'Scenes & Script', Layers],
              ['visual_edit', 'Visual edit', Sparkles],
              ['frames', 'Frames & versions', History],
              ['time_align', 'Time align', Clock],
              ['components', 'Components', Plus],
              ['audio', 'Edit audio', Volume2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                tab === id
                  ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                  : 'border-stone-800 bg-stone-900/60 text-stone-400 hover:text-stone-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {safeRefUrl && (
            <div className="rounded-md border border-stone-800 bg-stone-900/50 px-3 py-2 text-xs text-stone-300 flex flex-wrap items-center justify-between gap-2">
              <span className="truncate">
                Style reference:{' '}
                <a
                  href={safeRefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-300 hover:underline"
                >
                  {safeRefUrl}
                </a>
              </span>
              <span className="text-[11px] text-stone-500">Saved reference link</span>
            </div>
          )}

          {tab === 'scenes' && (
            <>
              <div className="grid sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label
                    htmlFor="storyboard-title"
                    className="block text-xs uppercase tracking-wider text-stone-400 mb-1.5"
                  >
                    Project title
                  </label>
                  <input
                    id="storyboard-title"
                    type="text"
                    disabled={!canEdit}
                    value={title}
                    maxLength={120}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor="storyboard-audience"
                    className="block text-xs uppercase tracking-wider text-stone-400 mb-1.5"
                  >
                    Audience
                  </label>
                  <select
                    id="storyboard-audience"
                    disabled={!canEdit}
                    value={audienceLevel}
                    onChange={(e) => setAudienceLevel(e.target.value as AudienceLevelCode)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-md px-2.5 py-2 text-xs text-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                  >
                    {AUDIENCE_LEVELS.map((lvl) => (
                      <option key={lvl.code} value={lvl.code}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label
                    htmlFor="storyboard-subject"
                    className="block text-xs uppercase tracking-wider text-stone-400 mb-1.5"
                  >
                    Subject track
                  </label>
                  <select
                    id="storyboard-subject"
                    disabled={!canEdit}
                    value={subjectTrack}
                    onChange={(e) => setSubjectTrack(e.target.value as SubjectTrackCode)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-md px-2.5 py-2 text-xs text-sky-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                  >
                    {SUBJECT_TRACKS.map((trk) => (
                      <option key={trk.code} value={trk.code}>
                        {trk.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const allNarration = scenes.map((s) => s.narration).join(' ');
                const totalWords = countWords(allNarration);
                const estTotalSec = estimateReadSeconds(allNarration, audioPacing === 'fast' ? 170 : 145);
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-800 bg-stone-900/40 px-3 py-2 text-xs">
                    <span className="text-stone-300">
                      {totalWords} words total · ~{estTotalSec}s narration read time
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTeleprompterIdx(0)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] text-amber-200 font-medium"
                      >
                        <ScrollText className="w-3 h-3" />
                        Teleprompter
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => setShowScriptImporter((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-stone-700 hover:border-amber-400 text-[11px] text-stone-200"
                        >
                          <Upload className="w-3 h-3" />
                          Import Script / SRT
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}

              {showScriptImporter && canEdit && (
                <div className="rounded-lg border border-stone-700 bg-stone-950 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-stone-100">
                      Paste a script or upload a .pdf / .txt / .md / .srt file (up to {MAX_SCENES} scenes)
                    </p>
                    <label className="cursor-pointer px-2.5 py-1 rounded border border-stone-700 hover:border-amber-400 text-[11px] text-stone-200">
                      {importingFile ? 'Extracting…' : 'Choose file'}
                      <input
                        type="file"
                        accept=".pdf,.txt,.md,.srt,text/plain,application/pdf"
                        className="sr-only"
                        disabled={importingFile}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
                            if (!onExtractFile) {
                              setImportNotice('PDF extraction unavailable. Upload via Create screen or paste text.');
                              return;
                            }
                            setImportingFile(true);
                            setImportNotice(`Extracting text from "${file.name}"…`);
                            void onExtractFile(file)
                              .then((res) => {
                                if (res && res.scenes.length > 0) {
                                  setUndoScenes(scenes.map((s) => ({ ...s })));
                                  setImportText(res.text);
                                  setImportNotice(`Extracted ${res.scenes.length} scenes from ${res.pageCount} page(s). Click Parse into scenes.`);
                                } else {
                                  setImportNotice('No readable text found in PDF.');
                                }
                              })
                              .finally(() => setImportingFile(false));
                            return;
                          }
                          if (file.size > 512_000) {
                            setImportNotice('File is too large (max 512 KB).');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setImportText(reader.result);
                              setImportNotice(`Loaded "${file.name}". Click Parse into scenes.`);
                            }
                          };
                          reader.readAsText(file);
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={60000}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={'# Chapter 1: Intro\nHOOK: Welcome to our lesson.\n\nSTEP ONE: Lock down your apps and turn on 2FA.\n\nOr upload a PDF / .md / .srt file above.'}
                    className="w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  {importNotice && <p className="text-[11px] text-emerald-300">{importNotice}</p>}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowScriptImporter(false);
                        setImportNotice(null);
                      }}
                      className="px-2.5 py-1 rounded border border-stone-700 text-[11px] text-stone-300"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={!importText.trim() || importingFile}
                      onClick={() => {
                        const parsed = parseScriptOrSrtToScenes(importText, MAX_SCENES);
                        if (parsed.length === 0) {
                          setImportNotice('Could not detect any scenes. Separate blocks with blank lines.');
                          return;
                        }
                        setUndoScenes(scenes.map((s) => ({ ...s })));
                        setScenes(parsed);
                        setImportNotice(`Imported ${parsed.length} scenes. Remember to Save draft.`);
                        setShowScriptImporter(false);
                        setImportText('');
                      }}
                      className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-semibold disabled:opacity-40"
                    >
                      Parse into scenes
                    </button>
                  </div>
                </div>
              )}

              {recordingError && recordingSceneId === null && (
                <div className="rounded-md border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-[11px] text-rose-200 flex items-center justify-between gap-2">
                  <span>{recordingError}</span>
                  <button
                    type="button"
                    onClick={() => setRecordingError(null)}
                    className="text-rose-300 hover:text-white shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {scenes.length > 0 && (
                <div className="rounded-lg border border-stone-800 bg-stone-900/60 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-stone-300">
                      Scene timeline · drag blocks to reorder ({scenes.reduce((s, x) => s + Math.max(2, Math.round(x.durationSeconds || 5)), 0)}s total)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {showMultilingualEditor && (
                        <select
                          aria-label="Default secondary script language"
                          value={altEditorLang}
                          onChange={(e) => setAltEditorLang(e.target.value as VoiceLanguageCode)}
                          className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] text-stone-200"
                        >
                          {VOICE_LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowMultilingualEditor((v) => !v)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                          showMultilingualEditor
                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                            : 'border-stone-700 text-stone-300 hover:border-stone-500'
                        }`}
                      >
                        {showMultilingualEditor ? 'Hide multilingual side-by-side' : 'Multilingual script view'}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
                    {scenes.map((sc, sIdx) => {
                      const dur = Math.max(2, Math.round(sc.durationSeconds || 5));
                      const chipColor = TIMELINE_CHIP_COLORS[sIdx % TIMELINE_CHIP_COLORS.length]!;
                      const isDragOver = dragOverSceneIdx === sIdx && dragSceneIdx !== sIdx;
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          draggable={canEdit && recordingSceneId === null && uploadingAudioSceneId === null}
                          onDragStart={() => setDragSceneIdx(sIdx)}
                          onDragOver={(e) => {
                            if (dragSceneIdx === null) return;
                            e.preventDefault();
                            setDragOverSceneIdx(sIdx);
                          }}
                          onDragLeave={() => {
                            if (dragOverSceneIdx === sIdx) setDragOverSceneIdx(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (dragSceneIdx !== null) reorderScenes(dragSceneIdx, sIdx);
                            setDragSceneIdx(null);
                            setDragOverSceneIdx(null);
                          }}
                          onDragEnd={() => {
                            setDragSceneIdx(null);
                            setDragOverSceneIdx(null);
                          }}
                          onClick={() => {
                            document
                              .getElementById(`storyboard-scene-card-${sc.id}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                          }}
                          style={{ flexGrow: Math.min(dur, 45), minWidth: 84 }}
                          title={`Drag to reorder or click to jump to Scene ${sIdx + 1}: ${sc.header}`}
                          className={`px-2 py-1.5 rounded-md border text-left transition-all ${chipColor} ${
                            isDragOver ? 'ring-2 ring-amber-400 scale-[1.03]' : ''
                          } ${dragSceneIdx === sIdx ? 'opacity-50' : ''} ${
                            canEdit && recordingSceneId === null && uploadingAudioSceneId === null
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-pointer'
                          }`}
                        >
                          <div className="text-[10px] font-bold truncate">
                            {sIdx + 1}. {sc.header || 'SCENE'}
                          </div>
                          <div className="text-[9px] opacity-80 font-mono">{dur}s</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {scenes.map((scene, idx) => (
                  <div
                    id={`storyboard-scene-card-${scene.id}`}
                    key={scene.id}
                    className="rounded-lg border border-stone-800 bg-stone-900/50 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-300">
                        Scene {idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] text-stone-400 inline-flex items-center gap-1">
                          Sec
                          <input
                            type="number"
                            min={2}
                            max={180}
                            disabled={!canEdit}
                            value={scene.durationSeconds}
                            onChange={(e) =>
                              updateScene(idx, { durationSeconds: Number(e.target.value) || 5 })
                            }
                            className="w-16 bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-stone-100"
                          />
                        </label>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              aria-label={`Move scene ${idx + 1} up`}
                              disabled={idx === 0 || recordingSceneId !== null || uploadingAudioSceneId !== null}
                              onClick={() => moveScene(idx, -1)}
                              className="p-1 rounded border border-stone-700 text-stone-300 hover:border-stone-500 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move scene ${idx + 1} down`}
                              disabled={idx === scenes.length - 1 || recordingSceneId !== null || uploadingAudioSceneId !== null}
                              onClick={() => moveScene(idx, 1)}
                              className="p-1 rounded border border-stone-700 text-stone-300 hover:border-stone-500 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete scene ${idx + 1}`}
                              disabled={scenes.length <= 1 || recordingSceneId !== null || uploadingAudioSceneId !== null}
                              onClick={() => removeScene(idx)}
                              className="p-1 rounded border border-stone-700 text-stone-400 hover:text-red-300 hover:border-red-500/50 disabled:opacity-30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <input
                      type="text"
                      disabled={!canEdit}
                      maxLength={48}
                      value={scene.header}
                      onChange={(e) => updateScene(idx, { header: e.target.value })}
                      placeholder="Bold header (e.g. LOCK DOWN)"
                      aria-label={`Scene ${idx + 1} header`}
                      className="w-full bg-stone-950 border border-stone-700 rounded px-3 py-1.5 text-sm font-semibold text-stone-100 uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                    />

                    {showMultilingualEditor ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <span className="text-[10px] uppercase tracking-wider text-stone-400 font-semibold">
                            Primary ({audioLanguage.toUpperCase()})
                          </span>
                          <textarea
                            rows={3}
                            disabled={!canEdit}
                            maxLength={800}
                            value={scene.narration}
                            onChange={(e) => updateScene(idx, { narration: e.target.value })}
                            placeholder="Voiceover narration line…"
                            aria-label={`Scene ${idx + 1} narration`}
                            className="w-full bg-stone-950 border border-stone-700 rounded px-3 py-1.5 text-sm text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">
                              Secondary script
                            </span>
                            <select
                              disabled={!canEdit}
                              aria-label={`Scene ${idx + 1} secondary language`}
                              value={scene.altLanguage ?? altEditorLang}
                              onChange={(e) =>
                                updateScene(idx, { altLanguage: e.target.value as VoiceLanguageCode })
                              }
                              className="bg-stone-950 border border-stone-700 rounded px-1.5 py-0.5 text-[10px] text-stone-200"
                            >
                              {VOICE_LANGUAGES.map((l) => (
                                <option key={l.code} value={l.code}>
                                  {l.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <textarea
                            rows={3}
                            disabled={!canEdit}
                            maxLength={800}
                            value={scene.altNarration ?? ''}
                            onChange={(e) =>
                              updateScene(idx, {
                                altLanguage: scene.altLanguage ?? altEditorLang,
                                altNarration: e.target.value,
                              })
                            }
                            placeholder="Translated or bilingual narration notes…"
                            aria-label={`Scene ${idx + 1} secondary narration`}
                            className="w-full bg-stone-950 border border-sky-500/40 rounded px-3 py-1.5 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-sky-400 disabled:opacity-60"
                          />
                        </div>
                      </div>
                    ) : (
                      <textarea
                        rows={2}
                        disabled={!canEdit}
                        maxLength={800}
                        value={scene.narration}
                        onChange={(e) => updateScene(idx, { narration: e.target.value })}
                        placeholder="Voiceover narration line…"
                        aria-label={`Scene ${idx + 1} narration`}
                        className="w-full bg-stone-950 border border-stone-700 rounded px-3 py-1.5 text-sm text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                      />
                    )}
                    <p className="text-[10px] text-stone-500">
                      {countWords(scene.narration)} words · ~{estimateReadSeconds(scene.narration, audioPacing === 'fast' ? 170 : 145)}s read time
                      {scene.altNarration?.trim() ? ` · +${(scene.altLanguage ?? altEditorLang).toUpperCase()} translation saved` : ''}
                    </p>

                    <input
                      type="text"
                      disabled={!canEdit}
                      maxLength={400}
                      value={scene.visualPrompt}
                      onChange={(e) => updateScene(idx, { visualPrompt: e.target.value })}
                      placeholder="Visual cue or sketch prompt…"
                      aria-label={`Scene ${idx + 1} visual prompt`}
                      className="w-full bg-stone-950 border border-stone-800 rounded px-3 py-1.5 text-xs text-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                    />
                    <div className="grid sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        disabled={!canEdit}
                        maxLength={48}
                        value={scene.chapter ?? ''}
                        onChange={(e) => updateScene(idx, { chapter: e.target.value || undefined })}
                        placeholder="Chapter (e.g. Module 1)"
                        aria-label={`Scene ${idx + 1} chapter`}
                        className="bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-[11px] text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                      />
                      <select
                        disabled={!canEdit}
                        value={scene.layout ?? 'auto'}
                        onChange={(e) =>
                          updateScene(idx, { layout: e.target.value as SceneLayoutCode })
                        }
                        aria-label={`Scene ${idx + 1} layout`}
                        className="bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-[11px] text-stone-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                      >
                        {SCENE_LAYOUT_OPTIONS.map((opt) => (
                          <option key={opt.code} value={opt.code}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        disabled={!canEdit}
                        maxLength={260}
                        value={scene.formulaOrCode ?? ''}
                        onChange={(e) =>
                          updateScene(idx, { formulaOrCode: e.target.value || undefined })
                        }
                        placeholder="Formula / code snippet (opt)"
                        aria-label={`Scene ${idx + 1} formula or code`}
                        className="bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-[11px] font-mono text-sky-200 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                      />
                    </div>
                    {scene.layout === 'quiz_card' && (
                      <div className="rounded-md border border-amber-500/30 bg-amber-950/20 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-amber-200">
                            Quiz / MCQ Options &amp; Answer Key
                          </span>
                          <select
                            disabled={!canEdit}
                            value={scene.quizAnswer ?? ''}
                            onChange={(e) =>
                              updateScene(idx, { quizAnswer: e.target.value || undefined })
                            }
                            aria-label={`Scene ${idx + 1} correct answer`}
                            className="bg-stone-950 border border-amber-500/40 rounded px-2 py-0.5 text-[11px] text-emerald-200 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          >
                            <option value="">Correct answer (opt)</option>
                            <option value="A">Option A</option>
                            <option value="B">Option B</option>
                            <option value="C">Option C</option>
                            <option value="D">Option D</option>
                          </select>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-1.5">
                          {(['A', 'B', 'C', 'D'] as const).map((letter, oi) => {
                            const opts = scene.quizOptions ?? ['', '', '', ''];
                            return (
                              <input
                                key={letter}
                                type="text"
                                disabled={!canEdit}
                                maxLength={80}
                                value={opts[oi] ?? ''}
                                onChange={(e) => {
                                  const nextOpts = [
                                    opts[0] ?? '',
                                    opts[1] ?? '',
                                    opts[2] ?? '',
                                    opts[3] ?? '',
                                  ];
                                  nextOpts[oi] = e.target.value;
                                  updateScene(idx, { quizOptions: nextOpts });
                                }}
                                placeholder={`Option ${letter}`}
                                aria-label={`Scene ${idx + 1} option ${letter}`}
                                className="bg-stone-950 border border-stone-800 rounded px-2 py-1 text-[11px] text-stone-100 focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:opacity-60"
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {canEdit && (
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-stone-800/80">
                        {onUploadFile && (
                          recordingSceneId === scene.id ? (
                            <button
                              type="button"
                              onClick={stopSceneRecording}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold animate-pulse"
                            >
                              <Square className="w-3 h-3 fill-current" />
                              Stop ({recordingSeconds}s)
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={uploadingAudioSceneId === scene.id || (recordingSceneId !== null && recordingSceneId !== scene.id)}
                              onClick={() => void startSceneRecording(idx, scene.id)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-stone-800 hover:bg-stone-700 border border-stone-700 text-amber-200 text-[11px] font-medium disabled:opacity-50"
                            >
                              <Mic className="w-3 h-3" />
                              {uploadingAudioSceneId === scene.id
                                ? 'Saving clip…'
                                : scene.audioAssetId
                                  ? 'Re-record voice'
                                  : 'Record voice'}
                            </button>
                          )
                        )}
                        <div className="inline-flex items-center gap-1">
                          <Volume2 className="w-3 h-3 text-stone-500" />
                          <select
                            value={scene.audioAssetId ?? ''}
                            onChange={(e) =>
                              updateScene(idx, { audioAssetId: e.target.value || null })
                            }
                            aria-label={`Scene ${idx + 1} voiceover clip`}
                            className="bg-stone-950 border border-stone-800 rounded px-2 py-0.5 text-[11px] text-stone-200 max-w-[165px] focus:outline-none focus:ring-1 focus:ring-amber-400"
                          >
                            <option value="">Ambient audio only</option>
                            {audioAssets.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.originalFilename}
                              </option>
                            ))}
                          </select>
                          {scene.audioAssetId && (
                            <>
                              {resolveAssetUrl && (
                                <button
                                  type="button"
                                  disabled={loadingAudioPreviewId === scene.id}
                                  onClick={() => void toggleAudioPreview(scene.id, scene.audioAssetId!)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10px] text-emerald-200 font-medium disabled:opacity-50"
                                >
                                  <Play className="w-2.5 h-2.5 fill-current" />
                                  {loadingAudioPreviewId === scene.id
                                    ? 'Loading…'
                                    : previewAudioSceneId === scene.id
                                      ? 'Hide'
                                      : 'Listen'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (previewAudioSceneId === scene.id) {
                                    setPreviewAudioSceneId(null);
                                    setPreviewAudioUrl(null);
                                  }
                                  updateScene(idx, { audioAssetId: null });
                                }}
                                title="Remove voice clip"
                                className="text-[10px] text-stone-500 hover:text-rose-300 px-1"
                              >
                                Clear
                              </button>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setTeleprompterIdx(idx)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-stone-700 hover:border-amber-400 text-[10px] text-amber-200"
                        >
                          <ScrollText className="w-2.5 h-2.5" />
                          Teleprompter
                        </button>
                        <div className="inline-flex items-center gap-1">
                          <ImageIcon className="w-3 h-3 text-stone-500" />
                          <select
                            value={scene.referenceAssetId ?? ''}
                            onChange={(e) =>
                              updateScene(idx, { referenceAssetId: e.target.value || null })
                            }
                            aria-label={`Scene ${idx + 1} visual image`}
                            className="bg-stone-950 border border-stone-800 rounded px-2 py-0.5 text-[11px] text-stone-200 max-w-[155px] focus:outline-none focus:ring-1 focus:ring-sky-400"
                          >
                            <option value="">No scene image</option>
                            {imageAssets.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.originalFilename}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                    {previewAudioSceneId === scene.id && previewAudioUrl && (
                      <div className="pt-1">
                        <audio
                          controls
                          autoPlay
                          src={previewAudioUrl}
                          className="w-full h-8 rounded"
                        />
                      </div>
                    )}
                    {canEdit && assets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-stone-500">Insert marker:</span>
                        {assets.slice(0, 4).map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() =>
                              updateScene(idx, {
                                narration: `${scene.narration} [[MEDIA:${asset.originalFilename}]]`.trim(),
                              })
                            }
                            className="px-1.5 py-0.5 rounded border border-stone-800 hover:border-amber-400/60 text-[10px] text-stone-300 truncate max-w-[140px]"
                          >
                            + {asset.originalFilename}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {canEdit && scenes.length < MAX_SCENES && (
                <button
                  type="button"
                  onClick={addScene}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add scene
                </button>
              )}
            </>
          )}

          {tab === 'visual_edit' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-stone-100">
                  Visual editing with natural language
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Apply quick structured edits across your storyboard in plain English (for example:
                  “Set scene 2 title to LOCK DOWN”, “Replace password with passkey”, “Shorten pacing”,
                  or “Add scene: 2FA Recap”). Runs instantly locally without external charges.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={editInstruction}
                  onChange={(e) => setEditInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyVisualEdit();
                    }
                  }}
                  placeholder='e.g. Set scene 1 title to "LOCK DOWN"'
                  className="flex-1 bg-stone-900 border border-stone-700 rounded-md px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={!canEdit || !editInstruction.trim()}
                  onClick={() => handleApplyVisualEdit()}
                  className="px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-50"
                >
                  Apply edit
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_EDIT_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => handleApplyVisualEdit(chip)}
                    className="px-2.5 py-1 rounded border border-stone-700 bg-stone-900 hover:border-amber-400 text-[11px] text-stone-300 disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {editSummary && (
                <div className="rounded-md border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
                  <span>{editSummary}</span>
                  {undoScenes && (
                    <button
                      type="button"
                      onClick={() => {
                        setScenes(undoScenes);
                        setUndoScenes(null);
                        setEditSummary('Reverted the last edit.');
                      }}
                      className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Undo
                    </button>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-stone-800 bg-stone-900/40 p-4 space-y-2">
                <p className="text-xs uppercase tracking-wider text-stone-400">Live scene summary</p>
                <ul className="divide-y divide-stone-800 text-xs">
                  {scenes.map((s, idx) => (
                    <li key={s.id} className="py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-stone-100">
                          {idx + 1}. {s.header}
                        </p>
                        <p className="text-stone-400 truncate mt-0.5">{s.visualPrompt}</p>
                      </div>
                      <span className="text-amber-300 shrink-0">{s.durationSeconds}s</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {tab === 'frames' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-stone-100">Frame-by-frame editor</h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Inspect individual frames, attach a reference image from your Media library, and
                    keep saved version snapshots.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous frame"
                    disabled={frameIdx <= 0}
                    onClick={() => setFrameIdx((prev) => Math.max(0, prev - 1))}
                    className="p-1.5 rounded border border-stone-700 hover:border-stone-500 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-stone-300">
                    Frame {frameIdx + 1} / {scenes.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next frame"
                    disabled={frameIdx >= scenes.length - 1}
                    onClick={() => setFrameIdx((prev) => Math.min(scenes.length - 1, prev + 1))}
                    className="p-1.5 rounded border border-stone-700 hover:border-stone-500 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeFrameScene && (
                <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4 grid md:grid-cols-2 gap-4">
                  <div className="rounded-md border border-dashed border-stone-600 bg-[#f6efe2] text-stone-900 p-5 flex flex-col justify-between min-h-[180px]">
                    <p className="text-sm font-black uppercase underline decoration-2 underline-offset-4">
                      {activeFrameScene.header}
                    </p>
                    <p className="text-xs text-stone-700 mt-3 leading-relaxed">
                      {activeFrameScene.visualPrompt || 'Visual description not set yet.'}
                    </p>
                    <div className="mt-4 flex items-center justify-between text-[11px] text-stone-600">
                      <span>{activeFrameScene.durationSeconds}s duration</span>
                      <span>
                        {activeFrameScene.referenceAssetId
                          ? `Ref: ${
                              imageAssets.find((a) => a.id === activeFrameScene.referenceAssetId)
                                ?.originalFilename ?? 'Attached image'
                            }`
                          : 'No ref image'}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-stone-400 mb-1">Frame description</label>
                      <textarea
                        rows={3}
                        disabled={!canEdit}
                        maxLength={400}
                        value={activeFrameScene.visualPrompt}
                        onChange={(e) =>
                          updateScene(frameIdx, { visualPrompt: e.target.value })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-stone-400 mb-1">
                        {isSketchEngine
                          ? 'Reference image upload (Sketch exclusive)'
                          : 'Attach reference image (Sketch engine feature)'}
                      </label>
                      <select
                        disabled={!canEdit || !isSketchEngine}
                        value={activeFrameScene.referenceAssetId ?? ''}
                        onChange={(e) =>
                          updateScene(frameIdx, {
                            referenceAssetId: e.target.value || null,
                          })
                        }
                        className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100 disabled:opacity-50"
                      >
                        <option value="">No reference image</option>
                        {imageAssets.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.originalFilename}
                          </option>
                        ))}
                      </select>
                      {!isSketchEngine && (
                        <p className="text-[11px] text-stone-500 mt-1">
                          Frame-level reference image matching is exclusive to the Sketch engine.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-stone-800 bg-stone-900/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs uppercase tracking-wider text-stone-400">
                    Version history ({versions.length}/10)
                  </p>
                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={versionLabel}
                        maxLength={60}
                        onChange={(e) => setVersionLabel(e.target.value)}
                        placeholder="Snapshot label (optional)"
                        className="bg-stone-950 border border-stone-700 rounded px-2.5 py-1 text-xs text-stone-100"
                      />
                      <button
                        type="button"
                        onClick={handleSaveSnapshot}
                        className="px-2.5 py-1 rounded border border-amber-500/40 hover:bg-amber-500/15 text-xs text-amber-200"
                      >
                        Save snapshot
                      </button>
                    </div>
                  )}
                </div>

                {versions.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    No saved snapshots yet. Save one before trying major edits.
                  </p>
                ) : (
                  <ul className="divide-y divide-stone-800">
                    {[...versions].reverse().map((ver) => (
                      <li
                        key={ver.id}
                        className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="text-stone-100 font-medium">{ver.label}</span>
                          <span className="text-stone-400 ml-2">
                            {new Date(ver.savedAt).toLocaleString()} · {ver.scenes.length} scenes
                          </span>
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleRestoreVersion(ver)}
                            className="text-amber-300 hover:text-amber-200"
                          >
                            Restore
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === 'time_align' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-stone-100">Time-alignment editor</h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Adjust exact duration timing for each color-coded narration segment so visuals and
                  captions stay aligned.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {timelineSegments.map((seg) => (
                  <div
                    key={seg.scene.id}
                    className={`rounded-full border px-3 py-1 text-xs font-medium ${seg.colorClass}`}
                  >
                    #{seg.index + 1} {seg.scene.header} · {seg.startSec.toFixed(1)}s–
                    {seg.endSec.toFixed(1)}s
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                {timelineSegments.map((seg) => (
                  <div
                    key={seg.scene.id}
                    className="rounded-md border border-stone-800 bg-stone-900/50 p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-stone-100">
                        #{seg.index + 1} {seg.scene.header}{' '}
                        <span className="font-normal text-stone-400">
                          ({seg.startSec.toFixed(1)}s → {seg.endSec.toFixed(1)}s)
                        </span>
                      </p>
                      <p className="text-xs text-stone-400 truncate mt-0.5">
                        {seg.scene.narration || 'No narration line entered yet.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          updateScene(seg.index, {
                            durationSeconds: Math.max(2, seg.duration - 1),
                          })
                        }
                        className="px-2 py-1 rounded border border-stone-700 text-xs hover:border-stone-500 disabled:opacity-40"
                      >
                        -1s
                      </button>
                      <input
                        type="number"
                        min={2}
                        max={180}
                        disabled={!canEdit}
                        aria-label={`Duration for scene ${seg.index + 1}`}
                        value={seg.duration}
                        onChange={(e) =>
                          updateScene(seg.index, {
                            durationSeconds: Math.min(180, Math.max(2, Number(e.target.value) || 2)),
                          })
                        }
                        className="w-16 bg-stone-950 border border-stone-700 rounded px-2 py-1 text-xs text-center"
                      />
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          updateScene(seg.index, {
                            durationSeconds: Math.min(180, seg.duration + 1),
                          })
                        }
                        className="px-2 py-1 rounded border border-stone-700 text-xs hover:border-stone-500 disabled:opacity-40"
                      >
                        +1s
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'components' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-stone-100">
                  Component-by-component editing
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Break a scene into editable visual pieces (text, shape, illustration, or image)
                  with individual draw/transition styles.
                </p>
              </div>

              {canEdit && (
                <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4 grid sm:grid-cols-12 gap-2.5">
                  <select
                    aria-label="Component scene"
                    value={newCompSceneId}
                    onChange={(e) => setNewCompSceneId(e.target.value)}
                    className="sm:col-span-3 bg-stone-950 border border-stone-700 rounded px-2.5 py-2 text-xs text-stone-100"
                  >
                    {scenes.map((s, idx) => (
                      <option key={s.id} value={s.id}>
                        Scene {idx + 1}: {s.header}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Component kind"
                    value={newCompKind}
                    onChange={(e) => setNewCompKind(e.target.value as SceneComponentKind)}
                    className="sm:col-span-2 bg-stone-950 border border-stone-700 rounded px-2.5 py-2 text-xs text-stone-100"
                  >
                    <option value="illustration">Illustration</option>
                    <option value="text">Text</option>
                    <option value="shape">Shape</option>
                    <option value="image">Image</option>
                  </select>
                  <select
                    aria-label="Component animation"
                    value={newCompAnim}
                    onChange={(e) => setNewCompAnim(e.target.value as SceneAnimationType)}
                    className="sm:col-span-2 bg-stone-950 border border-stone-700 rounded px-2.5 py-2 text-xs text-stone-100"
                  >
                    {SCENE_ANIMATION_TYPES.map((anim) => (
                      <option key={anim.code} value={anim.code}>
                        {anim.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={240}
                    value={newCompDesc}
                    onChange={(e) => setNewCompDesc(e.target.value)}
                    placeholder="Element description (e.g. Lock icon next to phone)"
                    className="sm:col-span-3 bg-stone-950 border border-stone-700 rounded px-2.5 py-2 text-xs text-stone-100"
                  />
                  <button
                    type="button"
                    disabled={!newCompDesc.trim() || components.length >= 24}
                    onClick={handleAddComponent}
                    className="sm:col-span-2 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              )}

              {components.length === 0 ? (
                <p className="text-xs text-stone-500">
                  No individual scene components added yet.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {components.map((comp) => {
                    const sceneIdx = scenes.findIndex((s) => s.id === comp.sceneId);
                    return (
                      <li
                        key={comp.id}
                        className="rounded-md border border-stone-800 bg-stone-900/50 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-amber-300 font-medium capitalize">
                            {sceneIdx >= 0 ? `Scene ${sceneIdx + 1}` : 'Scene'} · {comp.kind}
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              disabled={!canEdit}
                              value={comp.animationType}
                              onChange={(e) =>
                                updateComponent(comp.id, {
                                  animationType: e.target.value as SceneAnimationType,
                                })
                              }
                              className="bg-stone-950 border border-stone-700 rounded px-2 py-0.5 text-[11px] text-stone-200"
                            >
                              {SCENE_ANIMATION_TYPES.map((anim) => (
                                <option key={anim.code} value={anim.code}>
                                  {anim.label}
                                </option>
                              ))}
                            </select>
                            {canEdit && (
                              <button
                                type="button"
                                aria-label="Delete component"
                                onClick={() => removeComponent(comp.id)}
                                className="text-stone-400 hover:text-red-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={240}
                          value={comp.description}
                          onChange={(e) =>
                            updateComponent(comp.id, { description: e.target.value })
                          }
                          className="w-full bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100"
                        />
                        <input
                          type="text"
                          disabled={!canEdit}
                          maxLength={240}
                          value={comp.editPrompt ?? ''}
                          onChange={(e) =>
                            updateComponent(comp.id, { editPrompt: e.target.value })
                          }
                          placeholder="Optional edit note (e.g. Make outline thicker and emerald)"
                          className="w-full bg-stone-950 border border-stone-800 rounded px-2.5 py-1 text-[11px] text-stone-300"
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-stone-100">
                  Separate audio controls
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Adjust narration voice, language, pacing, music track, or custom recording without
                  modifying your visual frames.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 rounded-lg border border-stone-800 bg-stone-900/50 p-4">
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Spoken language</label>
                  <select
                    disabled={!canEdit}
                    value={audioLanguage}
                    onChange={(e) => setAudioLanguage(e.target.value as VoiceLanguageCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    {VOICE_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Voice gender</label>
                  <select
                    disabled={!canEdit}
                    value={audioGender}
                    onChange={(e) => setAudioGender(e.target.value as VoiceGenderCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    {VOICE_GENDERS.map((g) => (
                      <option key={g.code} value={g.code}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Narrator tone</label>
                  <select
                    disabled={!canEdit}
                    value={audioTone}
                    onChange={(e) => setAudioTone(e.target.value as NarratorToneCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    {NARRATOR_TONES.map((t) => (
                      <option key={t.code} value={t.code}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-stone-400 mb-1">Pacing</label>
                  <select
                    disabled={!canEdit}
                    value={audioPacing}
                    onChange={(e) => setAudioPacing(e.target.value as PacingCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    <option value="normal">Normal</option>
                    <option value="fast">Fast</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-stone-400 mb-1">Background music</label>
                  <select
                    disabled={!canEdit}
                    value={audioMusic}
                    onChange={(e) => setAudioMusic(e.target.value as BackgroundMusicCode)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    {BACKGROUND_MUSIC_TRACKS.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-stone-400 mb-1">
                    Custom uploaded narration audio
                  </label>
                  <select
                    disabled={!canEdit}
                    value={audioCustomAssetId}
                    onChange={(e) => setAudioCustomAssetId(e.target.value)}
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  >
                    <option value="">Use generated narration plan</option>
                    {audioAssets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.originalFilename}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-stone-400 mb-1">Voice instructions</label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    maxLength={500}
                    value={audioInstructions}
                    onChange={(e) => setAudioInstructions(e.target.value)}
                    placeholder="Tone, accent, professor style, pauses, or emphasis…"
                    className="w-full bg-stone-950 border border-stone-700 rounded-md px-3 py-2 text-xs text-stone-100"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-950">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onDownloadSrt(project.id, title || project.title)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-stone-700 hover:border-stone-500 text-xs font-medium text-stone-200"
            >
              <Download className="w-3.5 h-3.5" />
              Download SRT
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const html = buildStudyNotesHtml(title || project.title, scenes, {
                  audienceLevel,
                  subjectTrack,
                });
                const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${(title || project.title).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-study-notes.html`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-purple-500/40 hover:border-purple-400 text-xs font-medium text-purple-200"
            >
              <Download className="w-3.5 h-3.5" />
              Study Notes &amp; Quiz
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const html = buildStudentWorksheetHtml(title || project.title, scenes, {
                  audienceLevel,
                  subjectTrack,
                  brandName: brandKit?.brandName,
                  primaryColor: brandKit?.primaryColor,
                  accentColor: brandKit?.accentColor,
                });
                const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${(title || project.title).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-student-worksheet.html`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border border-stone-700 hover:border-purple-400 text-xs font-medium text-purple-200"
            >
              <Download className="w-3.5 h-3.5" />
              Worksheet
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const html = buildTeacherAnswerKeyHtml(title || project.title, scenes, {
                  audienceLevel,
                  subjectTrack,
                  brandName: brandKit?.brandName,
                  primaryColor: brandKit?.primaryColor,
                  accentColor: brandKit?.accentColor,
                });
                const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${(title || project.title).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-teacher-key.html`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border border-stone-700 hover:border-emerald-400 text-xs font-medium text-emerald-200"
            >
              <Download className="w-3.5 h-3.5" />
              Teacher Key
            </button>
            {canEdit && onCreateShort && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (isDirty) {
                    setConfirmAction('short');
                    return;
                  }
                  void onCreateShort(scenes, title || project.title);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border border-rose-500/40 hover:border-rose-400 text-xs font-medium text-rose-200"
              >
                <Scissors className="w-3.5 h-3.5" />
                60s Short
              </button>
            )}
          </div>

          {canEdit && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSave(payload)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-700 hover:border-amber-400 text-xs font-medium text-stone-100 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Save draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSaveAndRender(payload)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                Save &amp; Render ({Math.min(1800, payload.targetDurationSeconds)}s)
              </button>
            </div>
          )}
        </div>
      </div>

      {teleprompterIdx !== null && scenes[teleprompterIdx] && (() => {
        const tpScene = scenes[teleprompterIdx]!;
        const isRecordingThis = recordingSceneId === tpScene.id;
        const estSec = estimateReadSeconds(
          tpScene.narration || tpScene.header,
          audioPacing === 'fast' ? 170 : 145,
        );
        return (
          <div
            className="fixed inset-0 z-[60] bg-stone-950/98 flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label="Teleprompter Recording Mode"
          >
            <div className="px-6 py-4 border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-amber-400">
                  Teleprompter · Scene {teleprompterIdx + 1} of {scenes.length} · ~{estSec}s read time · {scenes.filter((s) => Boolean(s.audioAssetId)).length}/{scenes.length} recorded
                </p>
                <h3 className="text-base font-bold text-stone-100 uppercase tracking-wide">
                  {tpScene.header}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  {scenes.map((sc, si) => (
                    <button
                      key={sc.id}
                      type="button"
                      title={`Scene ${si + 1}: ${sc.header}${sc.audioAssetId ? ' (Recorded)' : ''}`}
                      onClick={() => setTeleprompterIdx(si)}
                      className={`h-2 rounded-full transition-all ${
                        si === teleprompterIdx
                          ? 'w-6 bg-amber-400'
                          : sc.audioAssetId
                            ? 'w-2.5 bg-emerald-400/80 hover:bg-emerald-300'
                            : 'w-2 bg-stone-700 hover:bg-stone-500'
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-[10px] text-stone-500 hidden sm:inline">
                    Shortcuts: Space/R Record · ←/→ Scene · Esc Close
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTeleprompterFontPx((p) => Math.max(20, p - 4))}
                  className="px-2.5 py-1 rounded border border-stone-700 text-xs text-stone-200 hover:border-amber-400"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setTeleprompterFontPx((p) => Math.min(54, p + 4))}
                  className="px-2.5 py-1 rounded border border-stone-700 text-xs text-stone-200 hover:border-amber-400"
                >
                  A+
                </button>
                <button
                  type="button"
                  onClick={() => setTeleprompterAutoScroll((v) => !v)}
                  className={`px-3 py-1 rounded border text-xs font-medium ${
                    teleprompterAutoScroll
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-stone-700 text-stone-300 hover:border-stone-500'
                  }`}
                >
                  Auto-scroll: {teleprompterAutoScroll ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTeleprompterAutoScroll(false);
                    setTeleprompterIdx(null);
                  }}
                  aria-label="Close teleprompter"
                  className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:text-white hover:bg-stone-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={teleprompterScrollRef}
              className="flex-1 overflow-y-auto px-6 sm:px-14 py-10 flex items-start justify-center"
            >
              <div className="max-w-4xl w-full space-y-6 pb-40">
                <p
                  className="text-stone-50 leading-relaxed font-medium whitespace-pre-wrap"
                  style={{ fontSize: `${teleprompterFontPx}px` }}
                >
                  {tpScene.narration || tpScene.visualPrompt || tpScene.header}
                </p>
                {tpScene.formulaOrCode && (
                  <pre className="p-4 rounded-xl bg-stone-900 border border-stone-700 text-sky-300 text-lg font-mono overflow-x-auto">
                    {tpScene.formulaOrCode}
                  </pre>
                )}
              </div>
            </div>

            {isRecordingThis && (
              <div className="px-6 pb-2 bg-stone-950 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-rose-300">Recording {recordingSeconds}s / ~{estSec}s target</span>
                  <span className={recordingSeconds > estSec ? 'text-rose-400 font-semibold' : 'text-emerald-300'}>
                    {recordingSeconds > estSec ? `+${recordingSeconds - estSec}s over target` : `${Math.max(0, estSec - recordingSeconds)}s remaining`}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      recordingSeconds > estSec
                        ? 'bg-rose-500'
                        : recordingSeconds >= estSec * 0.8
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((recordingSeconds / Math.max(1, estSec)) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            {recordingError && (
              <p className="px-6 py-2 text-center text-xs text-rose-300 bg-rose-950/40">
                {recordingError}
              </p>
            )}

            <div className="px-6 py-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 bg-stone-950">
              <button
                type="button"
                disabled={teleprompterIdx <= 0}
                onClick={() => setTeleprompterIdx((i) => (i !== null ? Math.max(0, i - 1) : 0))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-700 text-sm text-stone-200 hover:border-amber-400 disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
                Prev Scene
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && onUploadFile && (
                  isRecordingThis ? (
                    <button
                      type="button"
                      onClick={stopSceneRecording}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold animate-pulse"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      Stop &amp; Save ({recordingSeconds}s)
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        uploadingAudioSceneId === tpScene.id ||
                        (recordingSceneId !== null && recordingSceneId !== tpScene.id)
                      }
                      onClick={() => void startSceneRecording(teleprompterIdx, tpScene.id)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold disabled:opacity-50"
                    >
                      <Mic className="w-4 h-4" />
                      {uploadingAudioSceneId === tpScene.id
                        ? 'Saving clip…'
                        : tpScene.audioAssetId
                          ? 'Re-record Voice'
                          : 'Record Voice'}
                    </button>
                  )
                )}
                {tpScene.audioAssetId && resolveAssetUrl && (
                  <button
                    type="button"
                    disabled={loadingAudioPreviewId === tpScene.id}
                    onClick={() => void toggleAudioPreview(tpScene.id, tpScene.audioAssetId!)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/50 text-emerald-200 text-xs font-medium hover:bg-emerald-500/15"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {previewAudioSceneId === tpScene.id ? 'Hide Clip' : 'Listen'}
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={teleprompterIdx >= scenes.length - 1}
                onClick={() =>
                  setTeleprompterIdx((i) =>
                    i !== null ? Math.min(scenes.length - 1, i + 1) : 0,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-stone-700 text-sm text-stone-200 hover:border-amber-400 disabled:opacity-35"
              >
                Next Scene
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {previewAudioSceneId === tpScene.id && previewAudioUrl && (
              <div className="px-6 pb-3 bg-stone-950">
                <audio controls autoPlay src={previewAudioUrl} className="w-full h-9" />
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
