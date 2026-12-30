import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { PublishPackModal } from './PublishPackModal.tsx';
import { ProceduralMusicEngine } from '../lib/audio-synth.ts';
import { authFetch } from '../lib/firebase.ts';
import {
  drawAnimatedBoardFrame,
  type WhiteboardBoardMode,
} from '../lib/whiteboard-scenes.ts';
import {
  BACKGROUND_MUSIC_TRACKS,
  type BackgroundMusicCode,
  buildDefaultScenes,
  buildStudyNotesHtml,
  buildYoutubeChaptersText,
  getNarratorVoiceLabel,
  getVisualStylePreset,
  getVoiceLanguageLabel,
  NARRATOR_VOICES,
  type ProjectSpec,
  type StoryboardScene,
} from '../lib/visual-styles.ts';

export interface WatchableProject {
  id: string;
  workspaceId?: string;
  title: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  specJson?: Partial<ProjectSpec>;
}

interface CommentItem {
  id: string;
  authorUserId: string;
  authorName: string;
  timestampSeconds: number;
  body: string;
  createdAt: string;
}

interface AnimatedVideoPlayerModalProps {
  project: WatchableProject;
  currentDbUserId?: string;
  canEdit?: boolean;
  isOwner?: boolean;
  isPublicWatch?: boolean;
  isShowcaseSample?: boolean;
  imageAssetIds?: string[];
  renderedAssetId?: string | null;
  renderedJobStatus?: string | null;
  resolveAssetUrl?: (assetId: string) => Promise<string | null>;
  onDownloadRenderedMp4?: (assetId: string, title: string) => void;
  onUseAsDraft?: (project: WatchableProject) => void;
  onDownloadSrt?: (projectId: string, title: string) => Promise<void>;
  onCopyShareLink?: (project: WatchableProject) => void;
  brandKit?: import('../lib/visual-styles.ts').WorkspaceBrandKit;
  onCreateShort?: () => Promise<void> | void;
  onClose: () => void;
}

interface StyleTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  isLight: boolean;
  dashed: boolean;
}

function getStyleTheme(styleId: string, colorMode?: 'color' | 'bw'): StyleTheme {
  if (colorMode === 'bw') {
    return {
      bg: '#f8f8f6',
      surface: '#ffffff',
      ink: '#111111',
      muted: '#555555',
      accent: '#111111',
      accent2: '#444444',
      isLight: true,
      dashed: true,
    };
  }
  switch (styleId) {
    case 'neon-chalkboard':
      return {
        bg: '#0f172a',
        surface: '#162136',
        ink: '#f8fafc',
        muted: '#94a3b8',
        accent: '#38bdf8',
        accent2: '#facc15',
        isLight: false,
        dashed: true,
      };
    case 'comic-novel':
      return {
        bg: '#fef9c3',
        surface: '#ffffff',
        ink: '#18181b',
        muted: '#52525b',
        accent: '#ef4444',
        accent2: '#2563eb',
        isLight: true,
        dashed: false,
      };
    case 'kinetic-typography':
      return {
        bg: '#18181b',
        surface: '#27272a',
        ink: '#fafafa',
        muted: '#a1a1aa',
        accent: '#a855f7',
        accent2: '#f59e0b',
        isLight: false,
        dashed: false,
      };
    case 'flat-vector':
    case 'isometric-25d':
    case 'data-infographic':
      return {
        bg: '#eef2ff',
        surface: '#ffffff',
        ink: '#1e1b4b',
        muted: '#475569',
        accent: '#4f46e5',
        accent2: '#0ea5e9',
        isLight: true,
        dashed: false,
      };
    case 'pixel-art':
      return {
        bg: '#1a1026',
        surface: '#28183b',
        ink: '#f4f4f5',
        muted: '#c4b5fd',
        accent: '#22d3ee',
        accent2: '#f472b6',
        isLight: false,
        dashed: false,
      };
    case 'paper-cutout':
      return {
        bg: '#ecfdf5',
        surface: '#ffffff',
        ink: '#064e3b',
        muted: '#047857',
        accent: '#10b981',
        accent2: '#f59e0b',
        isLight: true,
        dashed: false,
      };
    default:
      return {
        bg: '#f7f1e3',
        surface: '#fffdf7',
        ink: '#1c1917',
        muted: '#57534e',
        accent: '#b45309',
        accent2: '#7c3aed',
        isLight: true,
        dashed: true,
      };
  }
}

function formatTimeStamp(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function AnimatedVideoPlayerModal({
  project,
  currentDbUserId = '',
  canEdit = false,
  isOwner = false,
  isPublicWatch = false,
  isShowcaseSample = false,
  imageAssetIds = [],
  renderedAssetId = null,
  renderedJobStatus = null,
  resolveAssetUrl,
  onDownloadRenderedMp4,
  onUseAsDraft,
  onDownloadSrt,
  onCopyShareLink,
  brandKit,
  onCreateShort,
  onClose,
}: AnimatedVideoPlayerModalProps) {
  const stylePreset = getVisualStylePreset(project.specJson?.visualStyle);
  const aspectRatio = project.specJson?.aspectRatio ?? stylePreset.defaultAspectRatio;
  const dims = useMemo(() => {
    if (aspectRatio === '9:16') return { w: 720, h: 1280 };
    if (aspectRatio === '1:1') return { w: 720, h: 720 };
    return { w: 1280, h: 720 };
  }, [aspectRatio]);

  const scenes: StoryboardScene[] = useMemo(() => {
    if (project.specJson?.scenes && project.specJson.scenes.length > 0) {
      return project.specJson.scenes;
    }
    return buildDefaultScenes(
      project.specJson?.keywordHeaders ?? stylePreset.keywordHeaders,
      Math.min(project.specJson?.targetDurationSeconds ?? 32, 1800),
      project.specJson?.prompt,
    );
  }, [project.specJson, stylePreset.keywordHeaders]);

  const totalDurationSec = useMemo(
    () => scenes.reduce((sum, s) => sum + Math.max(2, s.durationSeconds || 8), 0),
    [scenes],
  );

  const canUseWorkspaceFeatures = Boolean(project.workspaceId) && !isPublicWatch && !isShowcaseSample;

  const modalRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const lastSpokenSceneRef = useRef<number>(-1);
  const musicEngineRef = useRef<ProceduralMusicEngine | null>(null);
  const loadedImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const loadedAudioUrlsRef = useRef<Record<string, string>>({});
  const sceneAudioElRef = useRef<HTMLAudioElement | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [musicTrack, setMusicTrack] = useState<BackgroundMusicCode>(
    project.specJson?.backgroundMusic ?? 'soft_ambient',
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showSidebar, setShowSidebar] = useState<boolean>(canUseWorkspaceFeatures);
  const [imageVersion, setImageVersion] = useState(0);
  const [viewMode, setViewMode] = useState<'canvas' | 'mp4'>('canvas');
  const [boardMode, setBoardMode] = useState<WhiteboardBoardMode>(() => {
    if (aspectRatio === '9:16') return 'brilliant_reel';
    if (
      stylePreset.id === 'neon-chalkboard' ||
      stylePreset.id === 'kinetic-typography' ||
      project.specJson?.coreEngineMode === 'studio'
    ) {
      return 'brilliant_reel';
    }
    return 'cream_diagram';
  });
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [mp4Loading, setMp4Loading] = useState(false);

  // Team review comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentBody, setCommentBody] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // Public unlisted share link state
  const [publicLinkEnabled, setPublicLinkEnabled] = useState(false);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  // Interactive Quiz / MCQ overlay state
  const [quizMode, setQuizMode] = useState<'pause' | 'countdown' | 'off'>('pause');
  const [activeQuizIdx, setActiveQuizIdx] = useState<number | null>(null);
  const [quizSelectedOpt, setQuizSelectedOpt] = useState<number | null>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);
  const [quizCountdown, setQuizCountdown] = useState(5);
  const [quizScore, setQuizScore] = useState<{ correct: number; attempted: number }>({
    correct: 0,
    attempted: 0,
  });
  const handledQuizzesRef = useRef<Set<number>>(new Set());
  const [showPublishPack, setShowPublishPack] = useState(false);
  const [portraitFocus, setPortraitFocus] = useState(false);
  const [swipeHint, setSwipeHint] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeHintTimerRef = useRef<number | null>(null);

  const hasAnyQuizScene = useMemo(
    () =>
      scenes.some(
        (s) =>
          (s.layout === 'quiz_card' || (Array.isArray(s.quizOptions) && s.quizOptions.length > 0)) &&
          (s.quizOptions?.filter((o) => o.trim().length > 0).length ?? 0) > 0,
      ),
    [scenes],
  );

  const theme = getStyleTheme(stylePreset.id, project.specJson?.colorMode);

  // Lazy-create Web Audio synthesizer
  useEffect(() => {
    const engine = new ProceduralMusicEngine();
    musicEngineRef.current = engine;
    return () => {
      engine.dispose();
      musicEngineRef.current = null;
    };
  }, []);

  // Load workspace logo & attached/scene images into HTMLImageElement cache
  useEffect(() => {
    if (!resolveAssetUrl || isPublicWatch || isShowcaseSample) return;
    const candidateIds = Array.from(
      new Set(
        [
          project.specJson?.logoAssetId || brandKit?.logoAssetId,
          ...imageAssetIds,
          ...(project.specJson?.scenes?.map((s) => s.referenceAssetId) ?? []),
        ].filter((id): id is string => Boolean(id)),
      ),
    );
    if (candidateIds.length === 0) return;

    let active = true;
    void Promise.all(
      candidateIds.map(async (assetId) => {
        if (loadedImagesRef.current[assetId]) return;
        const url = await resolveAssetUrl(assetId);
        if (!url || !active) return;
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            if (active) {
              loadedImagesRef.current[assetId] = img;
              setImageVersion((v) => v + 1);
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        });
      }),
    );
    return () => {
      active = false;
    };
  }, [resolveAssetUrl, isPublicWatch, isShowcaseSample, project.specJson, imageAssetIds, brandKit?.logoAssetId]);

  // Preload signed URLs for recorded per-scene voiceover clips
  useEffect(() => {
    if (!resolveAssetUrl || isPublicWatch || isShowcaseSample) return;
    const audioIds = Array.from(
      new Set(
        scenes
          .map((s) => s.audioAssetId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    if (audioIds.length === 0) return;
    let active = true;
    void Promise.all(
      audioIds.map(async (assetId) => {
        if (loadedAudioUrlsRef.current[assetId]) return;
        const url = await resolveAssetUrl(assetId);
        if (url && active) {
          loadedAudioUrlsRef.current[assetId] = url;
        }
      }),
    );
    return () => {
      active = false;
    };
  }, [resolveAssetUrl, isPublicWatch, isShowcaseSample, scenes]);

  // Resolve inline streaming URL for the rendered MP4 whenever available
  useEffect(() => {
    if (!renderedAssetId || !resolveAssetUrl || isPublicWatch || isShowcaseSample) {
      setRenderedVideoUrl(null);
      return;
    }
    let active = true;
    setMp4Loading(true);
    void resolveAssetUrl(renderedAssetId)
      .then((url) => {
        if (!active) return;
        if (url) {
          const sep = url.includes('?') ? '&' : '?';
          setRenderedVideoUrl(`${url}${sep}inline=1`);
        } else {
          setRenderedVideoUrl(null);
        }
      })
      .finally(() => {
        if (active) setMp4Loading(false);
      });
    return () => {
      active = false;
    };
  }, [renderedAssetId, resolveAssetUrl, isPublicWatch, isShowcaseSample]);

  // Load comments & public share status for workspace members
  useEffect(() => {
    if (!canUseWorkspaceFeatures || !project.workspaceId) return;
    let active = true;
    void (async () => {
      try {
        const [commentsRes, shareRes] = await Promise.all([
          authFetch(`/api/workspaces/${project.workspaceId}/projects/${project.id}/comments`),
          authFetch(`/api/workspaces/${project.workspaceId}/projects/${project.id}/share-link`),
        ]);
        if (active && commentsRes.ok) {
          const data = await commentsRes.json();
          setComments((data.comments ?? []) as CommentItem[]);
        }
        if (active && shareRes.ok) {
          const sData = await shareRes.json();
          setPublicLinkEnabled(Boolean(sData.enabled));
        }
      } catch {
        // Non-blocking — player keeps playing smoothly
      }
    })();
    return () => {
      active = false;
    };
  }, [canUseWorkspaceFeatures, project.workspaceId, project.id]);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const getSceneAtTime = useCallback(
    (timeSec: number) => {
      let acc = 0;
      for (let i = 0; i < scenes.length; i++) {
        const dur = Math.max(2, scenes[i]!.durationSeconds || 8);
        if (timeSec < acc + dur || i === scenes.length - 1) {
          return { index: i, scene: scenes[i]!, localTime: Math.max(0, timeSec - acc), duration: dur };
        }
        acc += dur;
      }
      return { index: 0, scene: scenes[0]!, localTime: 0, duration: 8 };
    },
    [scenes],
  );

  const stopRecordedSceneAudio = useCallback(() => {
    const el = sceneAudioElRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
  }, []);

  const speakScene = useCallback(
    (sceneIndex: number) => {
      if (voiceMuted || isExporting) return;
      const scene = scenes[sceneIndex];
      if (!scene) return;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      stopRecordedSceneAudio();

      // Prefer the teacher's real recorded/attached audio clip over browser TTS
      if (scene.audioAssetId) {
        const playUrl = (url: string) => {
          if (voiceMuted || isExporting) return;
          const audio = new Audio(url);
          audio.playbackRate = Math.max(0.5, Math.min(2.2, playbackRate));
          audio.muted = voiceMuted;
          sceneAudioElRef.current = audio;
          void audio.play().catch(() => {});
        };
        const cached = loadedAudioUrlsRef.current[scene.audioAssetId];
        if (cached) {
          playUrl(cached);
          return;
        }
        if (resolveAssetUrl) {
          void resolveAssetUrl(scene.audioAssetId).then((url) => {
            if (url) {
              loadedAudioUrlsRef.current[scene.audioAssetId!] = url;
              if (lastSpokenSceneRef.current === sceneIndex) {
                playUrl(url);
              }
            }
          });
          return;
        }
      }

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const baseVoice = NARRATOR_VOICES.find((v) => v.id === project.specJson?.voiceId);
      const alternateMale = Boolean(project.specJson?.dualVoiceConversational) && sceneIndex % 2 === 1;
      const targetGender = alternateMale
        ? (baseVoice?.gender === 'male' ? 'female' : 'male')
        : (baseVoice?.gender ?? project.specJson?.voiceGender ?? 'female');

      const utterance = new SpeechSynthesisUtterance(scene.narration || scene.header);
      utterance.pitch = baseVoice?.pitch ?? (targetGender === 'male' ? 0.9 : 1.04);
      const baseRate = project.specJson?.pacing === 'fast' ? 1.15 : (baseVoice?.rate ?? 1.0);
      utterance.rate = Math.max(0.5, Math.min(2.2, baseRate * playbackRate));
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) =>
        targetGender === 'female'
          ? /female|zira|samantha|victoria|karen|susan|aria|jenny/i.test(v.name)
          : /male|david|mark|daniel|alex|fred|guy|christopher/i.test(v.name),
      );
      if (matched) utterance.voice = matched;
      window.speechSynthesis.speak(utterance);
    },
    [voiceMuted, isExporting, scenes, project.specJson, playbackRate, resolveAssetUrl, stopRecordedSceneAudio],
  );

  const drawFrame = useCallback(
    (timeSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { w, h } = dims;
      const { index, scene, localTime, duration } = getSceneAtTime(timeSec);
      const effectiveLogoId = project.specJson?.logoAssetId || brandKit?.logoAssetId || undefined;
      const logoImg = effectiveLogoId ? loadedImagesRef.current[effectiveLogoId] : undefined;
      const sceneAssetId =
        scene.referenceAssetId ||
        (imageAssetIds.length > 0 ? imageAssetIds[index % imageAssetIds.length] : undefined);
      const sceneImg = sceneAssetId ? loadedImagesRef.current[sceneAssetId] : undefined;

      drawAnimatedBoardFrame({
        ctx,
        w,
        h,
        boardMode,
        projectTitle: project.title,
        brandOverlay: project.specJson?.brandOverlay,
        outroHandle: project.specJson?.outroHandle || brandKit?.outroHandle || undefined,
        logoImg,
        sceneImg,
        scene,
        scenes,
        sceneIndex: index,
        localTime,
        duration,
        totalTime: timeSec,
        totalDuration: totalDurationSec,
        theme,
        penInHand: project.specJson?.penInHand !== false,
        brandKit,
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dims, boardMode, getSceneAtTime, theme, project, scenes, totalDurationSec, imageAssetIds, imageVersion, brandKit],
  );

  // Sync canvas draw on every elapsed change
  useEffect(() => {
    drawFrame(elapsedSec);
  }, [elapsedSec, drawFrame]);

  // Keep procedural music synced with play/pause/mute/track
  useEffect(() => {
    const engine = musicEngineRef.current;
    if (!engine) return;
    engine.setMuted(voiceMuted);
    if (viewMode === 'mp4') {
      engine.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }
    if ((isPlaying || isExporting) && musicTrack !== 'none' && !voiceMuted) {
      engine.start(musicTrack);
    } else if (!isPlaying && !isExporting) {
      engine.stop();
    } else if (musicTrack === 'none' || voiceMuted) {
      engine.stop();
    }
  }, [isPlaying, isExporting, musicTrack, voiceMuted, viewMode]);

  // Keep MP4 playback rate synchronized
  useEffect(() => {
    if (videoElRef.current) {
      videoElRef.current.playbackRate = playbackRate;
    }
    if (sceneAudioElRef.current) {
      sceneAudioElRef.current.playbackRate = Math.max(0.5, Math.min(2.2, playbackRate));
      sceneAudioElRef.current.muted = voiceMuted;
    }
  }, [playbackRate, viewMode, renderedVideoUrl, voiceMuted]);

  useEffect(() => {
    if (!isPlaying || viewMode === 'mp4') {
      stopRecordedSceneAudio();
    }
  }, [isPlaying, viewMode, stopRecordedSceneAudio]);

  // Playback loop
  useEffect(() => {
    if (!isPlaying || isExporting) {
      lastTickRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (now: number) => {
      if (lastTickRef.current === null) lastTickRef.current = now;
      const deltaSec = ((now - lastTickRef.current) / 1000) * playbackRate;
      lastTickRef.current = now;
      setElapsedSec((prev) => {
        const next = prev + deltaSec;
        if (next >= totalDurationSec) {
          setIsPlaying(false);
          return totalDurationSec;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, isExporting, totalDurationSec, playbackRate]);

  // Speak scene transitions cleanly + trigger interactive quiz check when enabled
  useEffect(() => {
    if (!isPlaying || isExporting || viewMode !== 'canvas') return;
    const { index, scene } = getSceneAtTime(elapsedSec);
    if (index !== lastSpokenSceneRef.current) {
      lastSpokenSceneRef.current = index;
      speakScene(index);
    }
    if (
      quizMode !== 'off' &&
      activeQuizIdx === null &&
      !handledQuizzesRef.current.has(index) &&
      (scene.layout === 'quiz_card' || (scene.quizOptions?.length ?? 0) > 0) &&
      (scene.quizOptions?.filter((o) => o.trim().length > 0).length ?? 0) > 0
    ) {
      handledQuizzesRef.current.add(index);
      setIsPlaying(false);
      setActiveQuizIdx(index);
      setQuizSelectedOpt(null);
      setQuizRevealed(false);
      setQuizCountdown(5);
    }
  }, [elapsedSec, isPlaying, isExporting, viewMode, getSceneAtTime, speakScene, quizMode, activeQuizIdx]);

  // Countdown timer for Countdown Reveal quiz mode
  useEffect(() => {
    if (activeQuizIdx === null || quizMode !== 'countdown' || quizRevealed) return;
    if (quizCountdown <= 0) {
      setQuizRevealed(true);
      return;
    }
    const t = window.setTimeout(() => setQuizCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeQuizIdx, quizMode, quizRevealed, quizCountdown]);

  // Cleanup speech synthesis & recorded scene audio on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      stopRecordedSceneAudio();
    };
  }, [stopRecordedSceneAudio]);

  const handleTogglePlay = useCallback(() => {
    if (elapsedSec >= totalDurationSec) {
      lastSpokenSceneRef.current = -1;
      setElapsedSec(0);
      setIsPlaying(true);
      return;
    }
    if (isPlaying) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      stopRecordedSceneAudio();
    }
    setIsPlaying((v) => !v);
  }, [elapsedSec, totalDurationSec, isPlaying]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (modalRef.current?.requestFullscreen) {
        await modalRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in nested iframes
    }
  }, []);

  const jumpToSceneIndex = useCallback(
    (targetIdx: number) => {
      if (scenes.length === 0) return;
      const clamped = Math.max(0, Math.min(scenes.length - 1, targetIdx));
      let startSec = 0;
      for (let i = 0; i < clamped; i++) {
        startSec += Math.max(2, Math.round(scenes[i]?.durationSeconds || 5));
      }
      lastSpokenSceneRef.current = -1;
      setElapsedSec(startSec);
      setSwipeHint(`Scene ${clamped + 1} / ${scenes.length}`);
      if (swipeHintTimerRef.current) {
        window.clearTimeout(swipeHintTimerRef.current);
      }
      swipeHintTimerRef.current = window.setTimeout(() => setSwipeHint(null), 1100);
    },
    [scenes],
  );

  useEffect(() => {
    return () => {
      if (swipeHintTimerRef.current) {
        window.clearTimeout(swipeHintTimerRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts (Space, ArrowLeft/Right, M, F, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (e.key === 'Escape' && !document.fullscreenElement) {
        if (showPublishPack) {
          setShowPublishPack(false);
          return;
        }
        onClose();
        return;
      }
      if (inField || isExporting) return;
      if (e.key === ' ') {
        e.preventDefault();
        if (viewMode === 'mp4') {
          const vid = videoElRef.current;
          if (vid) {
            if (vid.paused) void vid.play().catch(() => {});
            else vid.pause();
          }
          return;
        }
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        lastSpokenSceneRef.current = -1;
        setElapsedSec((prev) => Math.min(totalDurationSec, prev + 5));
      } else if (e.key === 'ArrowLeft') {
        lastSpokenSceneRef.current = -1;
        setElapsedSec((prev) => Math.max(0, prev - 5));
      } else if (e.key === 'm' || e.key === 'M') {
        setVoiceMuted((v) => {
          if (!v && typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          return !v;
        });
      } else if (e.key === 'f' || e.key === 'F') {
        void handleToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, isExporting, handleTogglePlay, totalDurationSec, handleToggleFullscreen, showPublishPack, viewMode]);

  const handleExportWebm = async () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setExportError('Your browser does not support WebM video recording.');
      return;
    }
    setExportError(null);
    setIsPlaying(false);
    setIsExporting(true);
    setExportProgress(0);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    try {
      const videoStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      const musicEngine = musicEngineRef.current;
      if (musicEngine && musicTrack !== 'none' && !voiceMuted) {
        musicEngine.start(musicTrack);
        const audioStream = musicEngine.getCaptureAudioStream();
        if (audioStream) {
          for (const audioTrack of audioStream.getAudioTracks()) {
            tracks.push(audioTrack);
          }
        }
      }
      const combinedStream = new MediaStream(tracks);
      const preferredTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9',
        'video/webm',
      ];
      const mimeType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) ?? 'video/webm';

      const recorder = new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 2_500_000,
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });

      recorder.start();
      const exportDur = Math.min(totalDurationSec, 90);
      const stepSec = 1 / 24;
      for (let t = 0; t <= exportDur; t += stepSec) {
        drawFrame(t);
        setElapsedSec(t);
        setExportProgress(Math.round((t / exportDur) * 100));
        await new Promise((r) => setTimeout(r, 16));
      }
      recorder.stop();
      musicEngine?.stop();
      const blob = await done;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${project.title.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'brilliant-p-video'}.webm`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not export WebM video.');
      musicEngineRef.current?.stop();
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!project.workspaceId || !commentBody.trim()) return;
    setCommentError(null);
    setCommentBusy(true);
    try {
      const res = await authFetch(
        `/api/workspaces/${project.workspaceId}/projects/${project.id}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            timestampSeconds: elapsedSec,
            body: commentBody.trim(),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not post comment.');
      setComments((prev) =>
        [...prev, data.comment as CommentItem].sort((a, b) => a.timestampSeconds - b.timestampSeconds),
      );
      setCommentBody('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!project.workspaceId) return;
    setCommentBusy(true);
    try {
      const res = await authFetch(
        `/api/workspaces/${project.workspaceId}/projects/${project.id}/comments/${commentId}`,
        { method: 'DELETE' },
      );
      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    } finally {
      setCommentBusy(false);
    }
  };

  const handleCreatePublicLink = async () => {
    if (!project.workspaceId || !canEdit) return;
    setShareBusy(true);
    setShareNotice(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${project.workspaceId}/projects/${project.id}/share-link`,
        { method: 'POST' },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create public link.');
      const fullUrl = `${window.location.origin}${data.sharePath}`;
      setPublicLinkEnabled(true);
      setGeneratedShareUrl(fullUrl);
      void navigator.clipboard?.writeText(fullUrl);
      setShareNotice('Unlisted public link created and copied.');
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : 'Could not create link.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokePublicLink = async () => {
    if (!project.workspaceId || !canEdit) return;
    setShareBusy(true);
    setShareNotice(null);
    try {
      const res = await authFetch(
        `/api/workspaces/${project.workspaceId}/projects/${project.id}/share-link`,
        { method: 'DELETE' },
      );
      if (!res.ok) throw new Error('Could not revoke link.');
      setPublicLinkEnabled(false);
      setGeneratedShareUrl(null);
      setShareNotice('Public share link revoked.');
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : 'Could not revoke link.');
    } finally {
      setShareBusy(false);
    }
  };

  const currentInfo = getSceneAtTime(elapsedSec);

  return (
    <div
      ref={modalRef}
      className={`fixed inset-0 z-50 bg-black/90 flex items-center justify-center ${
        portraitFocus ? 'p-0' : 'p-2 sm:p-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Watch ${project.title}`}
    >
      <div
        className={`w-full flex flex-col bg-stone-950 text-stone-100 shadow-2xl overflow-hidden ${
          portraitFocus
            ? 'h-full max-w-none rounded-none border-0'
            : 'max-w-6xl max-h-[95vh] rounded-xl border border-stone-700'
        }`}
      >
        <div className="px-4 sm:px-5 py-3 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold truncate">{project.title}</h2>
            <p className="text-[11px] sm:text-xs text-stone-400">
              {project.specJson?.customStyleName || stylePreset.shortLabel}
              {' · '}
              {aspectRatio}
              {' · '}
              {getNarratorVoiceLabel(project.specJson?.voiceId, project.specJson?.voiceGender)}
              {' · '}
              {getVoiceLanguageLabel(project.specJson?.voiceLanguage)}
              {isPublicWatch ? ' · Unlisted Watch View' : ''}
              {isShowcaseSample ? ' · Sample Showcase' : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {canUseWorkspaceFeatures && (renderedAssetId || renderedJobStatus === 'queued' || renderedJobStatus === 'running') && (
              <div className="inline-flex items-center rounded-md border border-stone-700 bg-stone-900/80 p-0.5 mr-1">
                <button
                  type="button"
                  onClick={() => setViewMode('canvas')}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    viewMode === 'canvas'
                      ? 'bg-purple-600 text-white'
                      : 'text-stone-300 hover:text-stone-100'
                  }`}
                >
                  Animated
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setViewMode('mp4');
                  }}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                    viewMode === 'mp4'
                      ? 'bg-emerald-600 text-white'
                      : renderedAssetId
                        ? 'text-emerald-300 hover:text-emerald-200'
                        : 'text-amber-300'
                  }`}
                >
                  {renderedAssetId ? 'Final MP4' : 'Rendering…'}
                </button>
              </div>
            )}
            {isShowcaseSample && onUseAsDraft && (
              <button
                type="button"
                onClick={() => {
                  onUseAsDraft(project);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Use as draft
              </button>
            )}
            {canUseWorkspaceFeatures && (
              <button
                type="button"
                onClick={() => setShowSidebar((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                  showSidebar
                    ? 'border-purple-400/70 bg-purple-500/15 text-purple-100'
                    : 'border-stone-700 text-stone-300 hover:border-stone-500'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Notes ({comments.length})</span>
              </button>
            )}
            {onCopyShareLink && !isPublicWatch && !isShowcaseSample && (
              <button
                type="button"
                onClick={() => onCopyShareLink(project)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-stone-700 hover:border-purple-400 text-xs text-stone-200"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Team link</span>
              </button>
            )}
            <button
              type="button"
              aria-label={portraitFocus ? 'Exit portrait focus view' : 'Full-screen portrait view'}
              title={portraitFocus ? 'Exit portrait focus' : 'Full-screen portrait view'}
              onClick={() => setPortraitFocus((v) => !v)}
              className={`p-1.5 rounded-md border transition-colors ${
                portraitFocus
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-stone-700 text-stone-300 hover:text-stone-100 hover:border-stone-500'
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              onClick={() => void handleToggleFullscreen()}
              className="p-1.5 rounded-md border border-stone-700 text-stone-300 hover:text-stone-100 hover:border-stone-500"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label="Close video player"
              onClick={onClose}
              className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          <div className="flex-1 min-w-0 bg-stone-950 flex flex-col items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {viewMode === 'mp4' ? (
              renderedVideoUrl ? (
                <div className="w-full flex flex-col items-center gap-3">
                  <video
                    ref={videoElRef}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    src={renderedVideoUrl}
                    className="max-h-[54vh] w-auto max-w-full rounded-lg border border-emerald-500/40 shadow-lg bg-black"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-emerald-300">
                    <span>Rendered H.264 MP4 is ready.</span>
                    {renderedAssetId && onDownloadRenderedMp4 && (
                      <button
                        type="button"
                        onClick={() => onDownloadRenderedMp4(renderedAssetId, project.title)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download MP4
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-lg rounded-xl border border-stone-800 bg-stone-900/70 p-8 text-center space-y-2.5">
                  <p className="text-sm font-medium text-stone-100">
                    {mp4Loading
                      ? 'Loading rendered MP4…'
                      : renderedJobStatus === 'queued' || renderedJobStatus === 'running'
                        ? 'Your MP4 is rendering in the background…'
                        : 'Final MP4 not ready yet.'}
                  </p>
                  <p className="text-xs text-stone-400">
                    Switch to the Animated tab to watch immediately with voiceover and music. This tab unlocks as soon as rendering finishes.
                  </p>
                </div>
              )
            ) : (
              <div
                className="relative flex flex-col items-center w-full touch-pan-y"
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  const start = touchStartRef.current;
                  touchStartRef.current = null;
                  const t = e.changedTouches[0];
                  if (!start || !t || activeQuizIdx !== null) return;
                  const dx = t.clientX - start.x;
                  const dy = t.clientY - start.y;
                  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                    jumpToSceneIndex(dx < 0 ? currentInfo.index + 1 : currentInfo.index - 1);
                  }
                }}
              >
                <canvas
                  ref={canvasRef}
                  width={dims.w}
                  height={dims.h}
                  className={`${
                    portraitFocus ? 'max-h-[78vh]' : 'max-h-[54vh]'
                  } w-auto max-w-full rounded-lg border border-stone-800 shadow-lg bg-stone-900`}
                />
                {swipeHint && (
                  <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 border border-white/20 text-[11px] font-semibold text-white">
                    {swipeHint}
                  </div>
                )}
                {activeQuizIdx !== null && scenes[activeQuizIdx] && (() => {
                  const qScene = scenes[activeQuizIdx]!;
                  const letters = ['A', 'B', 'C', 'D'];
                  const opts = (qScene.quizOptions ?? [])
                    .slice(0, 4)
                    .map((text, oi) => ({ letter: letters[oi] ?? String(oi + 1), text: text.trim() }))
                    .filter((o) => o.text.length > 0);
                  const ansRaw = (qScene.quizAnswer ?? '').trim();
                  const correctIdx = opts.findIndex(
                    (opt) =>
                      ansRaw.length > 0 &&
                      (ansRaw.toUpperCase() === opt.letter ||
                        ansRaw.toLowerCase() === opt.text.toLowerCase()),
                  );
                  const handlePick = (oi: number) => {
                    if (quizRevealed) return;
                    setQuizSelectedOpt(oi);
                    setQuizRevealed(true);
                    if (correctIdx >= 0) {
                      setQuizScore((prev) => ({
                        correct: prev.correct + (oi === correctIdx ? 1 : 0),
                        attempted: prev.attempted + 1,
                      }));
                    }
                  };
                  const resumeFromQuiz = () => {
                    setActiveQuizIdx(null);
                    setQuizSelectedOpt(null);
                    setQuizRevealed(false);
                    setIsPlaying(true);
                  };
                  return (
                    <div className="absolute inset-0 flex items-center justify-center p-4 bg-stone-950/75 backdrop-blur-xs rounded-lg">
                      <div className="w-full max-w-xl rounded-2xl border border-amber-400/60 bg-stone-900 p-5 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                            <HelpCircle className="w-3.5 h-3.5" />
                            Quick Quiz Check
                          </span>
                          <div className="flex items-center gap-2 text-[11px]">
                            {quizScore.attempted > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-mono">
                                Score: {quizScore.correct}/{quizScore.attempted}
                              </span>
                            )}
                            {quizMode === 'countdown' && !quizRevealed && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-mono">
                                Reveal in {quizCountdown}s
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-sm font-semibold text-stone-100 leading-snug">
                          {qScene.visualPrompt || qScene.narration || qScene.header}
                        </p>
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          {opts.map((opt, oi) => {
                            const isPicked = quizSelectedOpt === oi;
                            const isRight = correctIdx === oi;
                            let cls =
                              'border-stone-700 bg-stone-950 hover:border-amber-400 text-stone-100';
                            if (quizRevealed) {
                              if (isRight) {
                                cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                              } else if (isPicked && !isRight) {
                                cls = 'border-rose-400 bg-rose-500/20 text-rose-100';
                              } else {
                                cls = 'border-stone-800 bg-stone-950/60 text-stone-400';
                              }
                            }
                            return (
                              <button
                                key={opt.letter}
                                type="button"
                                onClick={() => handlePick(oi)}
                                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-colors ${cls}`}
                              >
                                <span className="w-5 h-5 rounded-md bg-stone-800 flex items-center justify-center font-mono text-[11px] font-bold shrink-0">
                                  {opt.letter}
                                </span>
                                <span className="flex-1">{opt.text}</span>
                                {quizRevealed && isRight && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                                )}
                                {quizRevealed && isPicked && !isRight && (
                                  <XCircle className="w-4 h-4 text-rose-300 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-stone-400">
                            {quizRevealed
                              ? correctIdx >= 0
                                ? `Correct answer: ${opts[correctIdx]!.letter}. ${opts[correctIdx]!.text}`
                                : 'Great thinking! Press Continue to keep watching.'
                              : quizMode === 'countdown'
                                ? 'Pick an option or wait for the answer reveal.'
                                : 'Select an answer to check your understanding.'}
                          </span>
                          <button
                            type="button"
                            onClick={resumeFromQuiz}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold shrink-0"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            {quizRevealed ? 'Continue' : 'Skip'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                {exportError && <p className="mt-2.5 text-xs text-red-300">{exportError}</p>}
                <p className="mt-2 text-[10px] text-stone-500 hidden sm:block">
                  Shortcuts: Space play/pause · Left/Right ±5s · M mute · F fullscreen
                </p>
              </div>
            )}
          </div>

          {canUseWorkspaceFeatures && showSidebar && (
            <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-stone-800 bg-stone-900/40 flex flex-col max-h-[36vh] lg:max-h-none overflow-hidden">
              {canEdit && (
                <div className="p-3.5 border-b border-stone-800 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-stone-100 inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-purple-300" />
                      Public share link
                    </span>
                    <span className="text-[11px] text-stone-400">
                      {publicLinkEnabled ? 'Active' : 'Off'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={shareBusy}
                      onClick={() => void handleCreatePublicLink()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-medium disabled:opacity-50"
                    >
                      <Link2 className="w-3 h-3" />
                      {publicLinkEnabled ? 'Rotate link' : 'Create public link'}
                    </button>
                    {publicLinkEnabled && (
                      <button
                        type="button"
                        disabled={shareBusy}
                        onClick={() => void handleRevokePublicLink()}
                        className="px-2.5 py-1.5 rounded border border-red-500/40 hover:bg-red-950/50 text-red-300 text-[11px] font-medium disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                  {generatedShareUrl && (
                    <p className="text-[10px] text-stone-300 break-all bg-stone-950 border border-stone-800 rounded px-2 py-1">
                      {generatedShareUrl}
                    </p>
                  )}
                  {shareNotice && <p className="text-[11px] text-emerald-300">{shareNotice}</p>}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-stone-200">
                  Timestamped review notes ({comments.length})
                </p>
                {comments.length === 0 ? (
                  <p className="text-[11px] text-stone-500">
                    No review notes yet. Pause at any frame and leave feedback below.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {comments.map((c) => {
                      const canDelete = isOwner || c.authorUserId === currentDbUserId;
                      return (
                        <li
                          key={c.id}
                          className="rounded-md border border-stone-800 bg-stone-950/70 p-2.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                lastSpokenSceneRef.current = -1;
                                setElapsedSec(Math.min(totalDurationSec, c.timestampSeconds));
                                setIsPlaying(false);
                              }}
                              className="text-[11px] font-mono font-semibold text-amber-300 hover:underline"
                            >
                              {formatTimeStamp(c.timestampSeconds)}
                            </button>
                            <span className="text-[10px] text-stone-400 truncate flex-1">
                              {c.authorName}
                            </span>
                            {canDelete && (
                              <button
                                type="button"
                                aria-label="Delete comment"
                                disabled={commentBusy}
                                onClick={() => void handleDeleteComment(c.id)}
                                className="text-stone-500 hover:text-red-300"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-stone-200 leading-snug">{c.body}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <form
                onSubmit={(e) => void handleAddComment(e)}
                className="p-3 border-t border-stone-800 space-y-2"
              >
                {commentError && <p className="text-[11px] text-red-300">{commentError}</p>}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    required
                    maxLength={600}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={`Note at ${formatTimeStamp(elapsedSec)}…`}
                    aria-label="Review note at current timestamp"
                    className="flex-1 min-w-0 bg-stone-950 border border-stone-700 rounded px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  />
                  <button
                    type="submit"
                    disabled={commentBusy || !commentBody.trim()}
                    className="px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium disabled:opacity-40"
                  >
                    Post
                  </button>
                </div>
              </form>
            </aside>
          )}
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-stone-800 bg-stone-900/50 space-y-2.5">
          <div className="flex items-center gap-3 relative">
            <span className="text-[11px] font-mono text-stone-400 w-10">
              {formatTimeStamp(elapsedSec)}
            </span>
            <input
              type="range"
              min={0}
              max={totalDurationSec}
              step={0.1}
              value={Math.min(elapsedSec, totalDurationSec)}
              aria-label="Seek video timeline"
              disabled={isExporting}
              onChange={(e) => {
                const next = Number(e.target.value);
                lastSpokenSceneRef.current = -1;
                setElapsedSec(next);
              }}
              className="flex-1 accent-purple-500"
            />
            <span className="text-[11px] font-mono text-stone-400 w-10 text-right">
              {formatTimeStamp(totalDurationSec)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {isPlaying ? 'Pause' : elapsedSec >= totalDurationSec ? 'Replay' : 'Play'}
              </button>
              <button
                type="button"
                disabled={isExporting}
                aria-label="Restart video"
                onClick={() => {
                  lastSpokenSceneRef.current = -1;
                  handledQuizzesRef.current.clear();
                  setActiveQuizIdx(null);
                  setQuizScore({ correct: 0, attempted: 0 });
                  setElapsedSec(0);
                  setIsPlaying(true);
                }}
                className="p-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-stone-200 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={voiceMuted ? 'Unmute narration and music' : 'Mute narration and music'}
                onClick={() => {
                  if (!voiceMuted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceMuted((v) => !v);
                }}
                className="p-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-stone-200"
              >
                {voiceMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-purple-300" />
                )}
              </button>
              <label className="inline-flex items-center gap-1 text-[11px] text-stone-300">
                <select
                  aria-label="Playback speed"
                  value={playbackRate}
                  disabled={isExporting}
                  onChange={(e) => setPlaybackRate(Number(e.target.value))}
                  className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] font-mono text-purple-200"
                >
                  {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
                    <option key={spd} value={spd}>
                      {spd}x
                    </option>
                  ))}
                </select>
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-300">
                <Music className="w-3.5 h-3.5 text-amber-300" />
                <select
                  aria-label="Background music track"
                  value={musicTrack}
                  disabled={isExporting}
                  onChange={(e) => setMusicTrack(e.target.value as BackgroundMusicCode)}
                  className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] text-stone-200"
                >
                  {BACKGROUND_MUSIC_TRACKS.map((track) => (
                    <option key={track.code} value={track.code}>
                      {track.label}
                    </option>
                  ))}
                </select>
              </label>
              {viewMode === 'canvas' && (
                <div className="inline-flex items-center rounded-md border border-stone-700 bg-stone-950 p-0.5 text-[11px]">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => setBoardMode('brilliant_reel')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      boardMode === 'brilliant_reel'
                        ? 'bg-purple-600 text-white font-medium'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Reel Board
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => setBoardMode('cream_diagram')}
                    className={`px-2 py-0.5 rounded transition-colors ${
                      boardMode === 'cream_diagram'
                        ? 'bg-amber-500 text-stone-950 font-medium'
                        : 'text-stone-400 hover:text-stone-100'
                    }`}
                  >
                    Cream Sketch
                  </button>
                </div>
              )}
              {hasAnyQuizScene && viewMode === 'canvas' && (
                <label className="inline-flex items-center gap-1 text-[11px] text-stone-300">
                  <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
                  <select
                    aria-label="Quiz mode"
                    value={quizMode}
                    onChange={(e) => {
                      setQuizMode(e.target.value as 'pause' | 'countdown' | 'off');
                      setActiveQuizIdx(null);
                    }}
                    className="bg-stone-950 border border-stone-700 rounded px-2 py-1 text-[11px] text-amber-200"
                  >
                    <option value="pause">Quiz: Pause &amp; Score</option>
                    <option value="countdown">Quiz: Countdown</option>
                    <option value="off">Quiz: Off</option>
                  </select>
                </label>
              )}
              {quizScore.attempted > 0 && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-[11px] font-mono text-emerald-200">
                  Score {quizScore.correct}/{quizScore.attempted}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setShowPublishPack(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20 text-xs text-amber-200 font-medium"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Publish Pack
              </button>
              <button
                type="button"
                onClick={() => {
                  const text = buildYoutubeChaptersText(scenes);
                  const blob = new Blob([`${project.title}\n\n${text}\n`], { type: 'text/plain;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-chapters.txt`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-xs text-stone-200"
              >
                <Download className="w-3.5 h-3.5" />
                Chapters
              </button>
              <button
                type="button"
                onClick={() => {
                  const html = buildStudyNotesHtml(project.title, scenes, {
                    audienceLevel: project.specJson?.audienceLevel,
                    subjectTrack: project.specJson?.subjectTrack,
                  });
                  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-study-notes.html`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-purple-500/40 hover:border-purple-400 text-xs text-purple-200"
              >
                <Download className="w-3.5 h-3.5" />
                Study Notes
              </button>
              {onDownloadSrt && !isPublicWatch && !isShowcaseSample && (
                <button
                  type="button"
                  onClick={() => void onDownloadSrt(project.id, project.title)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 hover:border-stone-500 text-xs text-stone-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  SRT
                </button>
              )}
              {renderedAssetId && onDownloadRenderedMp4 && !isPublicWatch && !isShowcaseSample && (
                <button
                  type="button"
                  onClick={() => onDownloadRenderedMp4(renderedAssetId, project.title)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download MP4
                </button>
              )}
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportWebm()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {isExporting ? `Exporting ${exportProgress}%…` : 'Export WebM'}
              </button>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {scenes.map((scene, idx) => {
              const isCurrent = idx === currentInfo.index;
              let startSec = 0;
              for (let i = 0; i < idx; i++) startSec += Math.max(2, scenes[i]!.durationSeconds || 8);
              return (
                <button
                  key={scene.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    lastSpokenSceneRef.current = -1;
                    setElapsedSec(startSec);
                    setIsPlaying(true);
                  }}
                  className={`px-2 py-0.5 rounded border text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'border-purple-400 bg-purple-500/20 text-purple-100'
                      : 'border-stone-800 bg-stone-950 text-stone-400 hover:text-stone-100'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-70 mr-1">{formatTimeStamp(startSec)}</span>
                  {scene.chapter ? `${scene.chapter} · ` : ''}{scene.header}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {showPublishPack && (
        <PublishPackModal
          title={project.title}
          scenes={scenes}
          visualStyle={project.specJson?.visualStyle}
          audienceLevel={project.specJson?.audienceLevel}
          subjectTrack={project.specJson?.subjectTrack}
          brandKit={brandKit}
          onCreateShort={onCreateShort}
          onClose={() => setShowPublishPack(false)}
        />
      )}
    </div>
  );
}
