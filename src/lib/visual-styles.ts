export type VideoEngineType = 'topic' | 'whiteboard' | 'manim' | 'trim';

export type VisualStyleCategory =
  | 'Sketch & Art'
  | 'Motion & Modern'
  | 'Story & Live'
  | 'Tech & Retro';

export type VoiceLanguageCode =
  | 'en'
  | 'hi'
  | 'pa'
  | 'pa_en'
  | 'hinglish'
  | 'es'
  | 'fr'
  | 'de'
  | 'ta'
  | 'te'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'ur'
  | 'ar'
  | 'ja'
  | 'zh'
  | 'kn'
  | 'ml'
  | 'or'
  | 'as'
  | 'ne'
  | 'si'
  | 'pt'
  | 'it'
  | 'nl'
  | 'ru'
  | 'uk'
  | 'pl'
  | 'tr'
  | 'vi'
  | 'th'
  | 'id'
  | 'ms'
  | 'tl'
  | 'ko'
  | 'fa'
  | 'he'
  | 'sw'
  | 'el'
  | 'sv'
  | 'no'
  | 'da'
  | 'fi'
  | 'cs'
  | 'ro';
export type CoreEngineMode = 'canvas' | 'sketch' | 'studio' | 'audio_only';
export type CanvasVariantCode = 'compact' | 'expanded';
export type StudioSubModeCode = '2d' | '3d' | 'enhanced_whiteboard';
export type ColorModeCode = 'color' | 'bw';
export type ResolutionCode = '720p' | '1080p';
export type EffortCode = 'low' | 'medium' | 'high' | 'xhigh';
export type PacingCode = 'normal' | 'fast';
export type SceneBoundaryModeCode = 'auto' | 'sentence' | 'manual';
export type OwnNarrationModeCode = 'none' | 'upload' | 'record_audio' | 'record_webcam';
export type WebcamLayoutCode = 'audio_only' | 'pip_circle' | 'split_screen';
export type PresenterModeCode = 'none' | 'avatar' | 'webcam';
export type BackgroundMusicCode =
  | 'none'
  | 'soft_ambient'
  | 'upbeat_corporate'
  | 'lofi_study'
  | 'doc_piano'
  | 'tech_pulse';
export type MediaDisplayModeCode = 'still' | 'animated';
export type NarratorToneCode = 'calm' | 'energetic' | 'conversational';
export type VoiceGenderCode = 'female' | 'male';
export type ScriptModeCode = 'ai_prompt' | 'own_script' | 'lesson_notes' | 'pdf_document' | 'own_narration';
export type AspectRatioCode = '16:9' | '9:16' | '1:1';
export type TargetDurationSeconds = 15 | 30 | 60 | 120 | 300 | 600 | 900 | 1200 | 1800 | 3600;
export type SceneComponentKind = 'text' | 'shape' | 'illustration' | 'image';
export type SceneAnimationType = 'sketch' | 'fade' | 'slide' | 'pop' | 'draw_on';
export type AudienceLevelCode = 'kids' | 'school' | 'college' | 'pro';
export type SubjectTrackCode =
  | 'tech'
  | 'science_math'
  | 'sst_humanities'
  | 'business_econ'
  | 'languages'
  | 'skills';
export type SceneLayoutCode =
  | 'auto'
  | 'story'
  | 'timeline'
  | 'flowchart'
  | 'chart'
  | 'formula'
  | 'code_block'
  | 'quiz_card';

export const MAX_PROMPT_LENGTH = 60000;
export const MAX_SCENES = 60;

export const AUDIENCE_LEVELS: Array<{ code: AudienceLevelCode; label: string; hint: string }> = [
  { code: 'kids', label: 'Kids (K–5)', hint: 'Playful story pace' },
  { code: 'school', label: 'School (6–12)', hint: 'Board exam & NCERT' },
  { code: 'college', label: 'College & Exams', hint: 'Deep dives & PYQs' },
  { code: 'pro', label: 'Pro & Skills', hint: 'Career & practical' },
];

export const SUBJECT_TRACKS: Array<{ code: SubjectTrackCode; label: string; hint: string }> = [
  { code: 'skills', label: 'Skills & Career', hint: 'Soft skills, tools, jobs' },
  { code: 'tech', label: 'Tech & Coding', hint: 'Code, AI, cloud, data' },
  { code: 'science_math', label: 'Science & Math', hint: 'Formulas, labs, proofs' },
  { code: 'sst_humanities', label: 'SST / History / Geo', hint: 'Timelines & chapters' },
  { code: 'business_econ', label: 'Business & Econ', hint: 'Markets, finance, strategy' },
  { code: 'languages', label: 'Languages & Lit', hint: 'Grammar, speaking, stories' },
];

export const SCENE_LAYOUT_OPTIONS: Array<{ code: SceneLayoutCode; label: string }> = [
  { code: 'auto', label: 'Auto (Smart)' },
  { code: 'story', label: 'Story Board' },
  { code: 'timeline', label: 'Timeline (History)' },
  { code: 'flowchart', label: 'Flow / Cycle (Process)' },
  { code: 'chart', label: 'Chart / Curve (Econ/Data)' },
  { code: 'formula', label: 'Formula Card (Math/Sci)' },
  { code: 'code_block', label: 'Code Block (Tech)' },
  { code: 'quiz_card', label: 'Quiz / MCQ (Recall)' },
];

export interface StoryboardScene {
  id: string;
  header: string;
  narration: string;
  visualPrompt: string;
  durationSeconds: number;
  chapter?: string;
  layout?: SceneLayoutCode;
  formulaOrCode?: string;
  quizOptions?: string[];
  quizAnswer?: string;
  referenceAssetId?: string | null;
  audioAssetId?: string | null;
  altLanguage?: VoiceLanguageCode;
  altNarration?: string;
}

export interface SceneComponent {
  id: string;
  sceneId: string;
  kind: SceneComponentKind;
  description: string;
  animationType: SceneAnimationType;
  editPrompt?: string;
}

export interface ProjectVersion {
  id: string;
  label: string;
  savedAt: string;
  scenes: StoryboardScene[];
}

export interface VisualStylePreset {
  id: string;
  label: string;
  shortLabel: string;
  category: VisualStyleCategory;
  bestFor: string;
  description: string;
  recommendedEngine: VideoEngineType;
  defaultAspectRatio: AspectRatioCode;
  sampleTitle: string;
  samplePrompt: string;
  keywordHeaders: string[];
  accentTag: string;
}

export interface EngineSubStyleOption {
  id: string;
  label: string;
  stylePresetId: string;
}

export const ENGINE_SUB_STYLES: Record<VideoEngineType, EngineSubStyleOption[]> = {
  whiteboard: [
    { id: 'ink-on-cream', label: 'Ink on Cream', stylePresetId: 'sketch-whiteboard' },
    { id: 'dark-chalkboard', label: 'Dark Chalkboard', stylePresetId: 'neon-chalkboard' },
    { id: 'neon-glow', label: 'Neon Glow', stylePresetId: 'neon-chalkboard' },
    { id: 'comic-panel', label: 'Comic Panel', stylePresetId: 'comic-novel' },
  ],
  manim: [
    { id: 'minimal-dark', label: 'Minimal Dark', stylePresetId: 'data-infographic' },
    { id: 'terminal', label: 'Terminal', stylePresetId: 'pixel-art' },
    { id: 'blueprint', label: 'Blueprint', stylePresetId: 'isometric-25d' },
  ],
  topic: [
    { id: 'flat-vector', label: 'Flat Vector', stylePresetId: 'flat-vector' },
    { id: 'kinetic-type', label: 'Kinetic Type', stylePresetId: 'kinetic-typography' },
    { id: 'character-story', label: 'Character Story', stylePresetId: 'character-story' },
    { id: 'virtual-host', label: 'Virtual Host', stylePresetId: 'ai-avatar' },
  ],
  trim: [
    { id: 'clean-walkthrough', label: 'UI Walkthrough', stylePresetId: 'screencast-ui' },
    { id: 'talking-head', label: 'Talking Head', stylePresetId: 'talking-head-broll' },
    { id: 'mini-drama', label: 'Mini-Drama', stylePresetId: 'live-action-skit' },
  ],
};

export const VOICE_LANGUAGES: Array<{ code: VoiceLanguageCode; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'hi', label: 'Hindi' },
  { code: 'pa_en', label: 'Punjabi + English' },
  { code: 'hinglish', label: 'Hinglish' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'or', label: 'Odia' },
  { code: 'as', label: 'Assamese' },
  { code: 'ur', label: 'Urdu' },
  { code: 'ne', label: 'Nepali' },
  { code: 'si', label: 'Sinhala' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'it', label: 'Italian' },
  { code: 'nl', label: 'Dutch' },
  { code: 'ru', label: 'Russian' },
  { code: 'uk', label: 'Ukrainian' },
  { code: 'pl', label: 'Polish' },
  { code: 'tr', label: 'Turkish' },
  { code: 'ar', label: 'Arabic' },
  { code: 'fa', label: 'Persian' },
  { code: 'he', label: 'Hebrew' },
  { code: 'sw', label: 'Swahili' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'th', label: 'Thai' },
  { code: 'id', label: 'Indonesian' },
  { code: 'ms', label: 'Malay' },
  { code: 'tl', label: 'Tagalog / Filipino' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'zh', label: 'Mandarin Chinese' },
  { code: 'el', label: 'Greek' },
  { code: 'sv', label: 'Swedish' },
  { code: 'no', label: 'Norwegian' },
  { code: 'da', label: 'Danish' },
  { code: 'fi', label: 'Finnish' },
  { code: 'cs', label: 'Czech' },
  { code: 'ro', label: 'Romanian' },
];

export const VALID_VOICE_LANGUAGE_CODES: readonly VoiceLanguageCode[] = VOICE_LANGUAGES.map(
  (l) => l.code,
);

export const CORE_ENGINE_MODES: Array<{
  code: CoreEngineMode;
  label: string;
  tagline: string;
  dbEngine: VideoEngineType;
}> = [
  {
    code: 'canvas',
    label: 'Canvas',
    tagline: 'Enhanced whiteboard + Pen-in-Hand',
    dbEngine: 'whiteboard',
  },
  {
    code: 'sketch',
    label: 'Sketch',
    tagline: 'Classic line-art + Reference frame upload',
    dbEngine: 'whiteboard',
  },
  {
    code: 'studio',
    label: 'Brilliant P Studio',
    tagline: '2D / 3D / Enhanced animation up to 60m',
    dbEngine: 'topic',
  },
  {
    code: 'audio_only',
    label: 'Audio-Only',
    tagline: 'Podcast narration + background music',
    dbEngine: 'topic',
  },
];

export const CLASSIC_STYLE_PRESETS: Array<{
  id: string;
  label: string;
  hint: string;
  mapsToStyleId: string;
}> = [
  { id: 'classic', label: 'Classic', hint: 'Clean whiteboard line-art', mapsToStyleId: 'sketch-whiteboard' },
  { id: 'classic_words', label: 'Classic (with words)', hint: 'Keyword headers underlined', mapsToStyleId: 'sketch-whiteboard' },
  { id: 'chalkboard_bow', label: 'Chalkboard (Black on White)', hint: 'High-contrast chalk strokes', mapsToStyleId: 'sketch-whiteboard' },
  { id: 'chalkboard_color', label: 'Chalkboard Color', hint: 'Dark board with glowing chalk', mapsToStyleId: 'neon-chalkboard' },
  { id: 'improved_beta', label: 'Improved (Beta)', hint: 'Polished modern vector ink', mapsToStyleId: 'flat-vector' },
  { id: 'dry_erase', label: 'Dry Erase', hint: 'Glossy marker explainer look', mapsToStyleId: 'sketch-whiteboard' },
  { id: 'professional_clean', label: 'Professional Clean', hint: 'Corporate deck visuals', mapsToStyleId: 'data-infographic' },
  { id: 'crayon', label: 'Crayon', hint: 'Warm playful storybook feel', mapsToStyleId: 'paper-cutout' },
  { id: 'infographics', label: 'Infographics', hint: 'Timelines, flows & data', mapsToStyleId: 'data-infographic' },
  { id: 'creative', label: 'Creative', hint: 'Comic panels & bold motion', mapsToStyleId: 'comic-novel' },
  { id: 'formal', label: 'Formal (Sketch)', hint: 'Executive presentation ink', mapsToStyleId: 'sketch-whiteboard' },
  { id: 'pen_in_hand', label: 'Pen in Hand', hint: 'Animated hand draws each frame', mapsToStyleId: 'sketch-whiteboard' },
];

export const BACKGROUND_MUSIC_TRACKS: Array<{ code: BackgroundMusicCode; label: string }> = [
  { code: 'none', label: 'None (Narration only)' },
  { code: 'soft_ambient', label: 'Soft Ambient' },
  { code: 'upbeat_corporate', label: 'Upbeat Corporate' },
  { code: 'lofi_study', label: 'Lo-Fi Study' },
  { code: 'doc_piano', label: 'Documentary Piano' },
  { code: 'tech_pulse', label: 'Tech Pulse' },
];

export const BUILT_IN_AVATARS: Array<{ id: string; label: string }> = [
  { id: 'mentor_neutral', label: 'Studio Mentor' },
  { id: 'educator_warm', label: 'Friendly Educator' },
  { id: 'tech_presenter', label: 'Tech Presenter' },
  { id: 'executive_host', label: 'Executive Host' },
];

export function getVoiceLanguageLabel(code: string | undefined): string {
  return VOICE_LANGUAGES.find((l) => l.code === code)?.label ?? 'English';
}

export const NARRATOR_TONES: Array<{ code: NarratorToneCode; label: string }> = [
  { code: 'calm', label: 'Calm' },
  { code: 'energetic', label: 'Energetic' },
  { code: 'conversational', label: 'Conversational' },
];

export const VOICE_GENDERS: Array<{ code: VoiceGenderCode; label: string }> = [
  { code: 'female', label: 'Female' },
  { code: 'male', label: 'Male' },
];

export interface NarratorVoiceOption {
  id: string;
  label: string;
  gender: VoiceGenderCode;
  toneHint: string;
  pitch: number;
  rate: number;
}

export const NARRATOR_VOICES: NarratorVoiceOption[] = [
  { id: 'female_1', label: 'Female 1', gender: 'female', toneHint: 'Clear studio narrator', pitch: 1.0, rate: 1.0 },
  { id: 'female_2', label: 'Female 2', gender: 'female', toneHint: 'Warm storyteller', pitch: 1.05, rate: 0.96 },
  { id: 'female_3', label: 'Female 3', gender: 'female', toneHint: 'Crisp educator', pitch: 0.98, rate: 1.04 },
  { id: 'female_4', label: 'Female 4', gender: 'female', toneHint: 'Upbeat explainer', pitch: 1.12, rate: 1.08 },
  { id: 'female_5', label: 'Female 5', gender: 'female', toneHint: 'Calm documentary', pitch: 0.94, rate: 0.92 },
  { id: 'female_6', label: 'Female 6', gender: 'female', toneHint: 'Friendly tutor', pitch: 1.08, rate: 1.0 },
  { id: 'female_7', label: 'Female 7', gender: 'female', toneHint: 'Executive brief', pitch: 0.96, rate: 1.02 },
  { id: 'male_1', label: 'Male 1', gender: 'male', toneHint: 'Clear studio narrator', pitch: 0.92, rate: 1.0 },
  { id: 'male_2', label: 'Male 2', gender: 'male', toneHint: 'Deep documentary', pitch: 0.84, rate: 0.94 },
  { id: 'male_3', label: 'Male 3', gender: 'male', toneHint: 'Energetic tech host', pitch: 0.98, rate: 1.08 },
  { id: 'male_4', label: 'Male 4', gender: 'male', toneHint: 'Friendly mentor', pitch: 0.95, rate: 0.98 },
  { id: 'male_5', label: 'Male 5', gender: 'male', toneHint: 'Calm professor', pitch: 0.88, rate: 0.92 },
  { id: 'male_6', label: 'Male 6', gender: 'male', toneHint: 'Fast-paced shorts', pitch: 1.02, rate: 1.12 },
  { id: 'male_7', label: 'Male 7', gender: 'male', toneHint: 'Crisp newsroom', pitch: 0.9, rate: 1.03 },
];

export function getNarratorVoiceLabel(
  voiceId: string | undefined,
  gender: VoiceGenderCode = 'female',
): string {
  const match = NARRATOR_VOICES.find((v) => v.id === voiceId);
  if (match) return match.label;
  return gender === 'male' ? 'Male 1' : 'Female 1';
}

export const SCRIPT_MODE_TEMPLATES: Array<{
  code: ScriptModeCode;
  label: string;
  description: string;
  placeholder: string;
}> = [
  {
    code: 'ai_prompt',
    label: 'Prompt content',
    description: 'Topic, audience, key points, and tone.',
    placeholder: 'Topic: Digital footprint. Audience: college students. Points: 2FA, location off, password manager. Tone: casual.',
  },
  {
    code: 'own_script',
    label: 'Exact script mode',
    description: 'Use pasted text as-is with zero rewriting.',
    placeholder: 'Paste your compliance-approved narration script verbatim…',
  },
  {
    code: 'pdf_document',
    label: 'Document / PDF / Notes',
    description: 'Attach a PDF, SOP, or notes to convert into scenes.',
    placeholder: 'Select a PDF/TXT below and specify which sections to summarize…',
  },
  {
    code: 'own_narration',
    label: 'Own narration mode',
    description: 'Upload audio/video, record mic, or record webcam.',
    placeholder: 'Optional notes for visual scenes to align with your recording…',
  },
];

export const SCENE_ANIMATION_TYPES: Array<{ code: SceneAnimationType; label: string }> = [
  { code: 'sketch', label: 'Sketch' },
  { code: 'draw_on', label: 'Draw-On' },
  { code: 'fade', label: 'Fade' },
  { code: 'slide', label: 'Slide' },
  { code: 'pop', label: 'Pop' },
];

export const ASPECT_RATIOS: Array<{ code: AspectRatioCode; label: string; hint: string }> = [
  { code: '16:9', label: '16:9', hint: 'Landscape' },
  { code: '9:16', label: '9:16', hint: 'Vertical / Reels' },
  { code: '1:1', label: '1:1', hint: 'Square' },
];

export const DURATION_PRESETS: Array<{ seconds: TargetDurationSeconds; label: string }> = [
  { seconds: 15, label: '15s' },
  { seconds: 30, label: '30s' },
  { seconds: 60, label: '60s' },
  { seconds: 120, label: '2m' },
  { seconds: 300, label: '5m' },
  { seconds: 600, label: '10m' },
  { seconds: 900, label: '15m' },
  { seconds: 1200, label: '20m' },
  { seconds: 1800, label: '30m' },
  { seconds: 3600, label: '60m' },
];

export const STYLE_CATEGORIES: Array<'All' | VisualStyleCategory> = [
  'All',
  'Sketch & Art',
  'Motion & Modern',
  'Story & Live',
  'Tech & Retro',
];

export const VISUAL_STYLES: VisualStylePreset[] = [
  {
    id: 'sketch-whiteboard',
    label: '2D Hand-Drawn Sketch (Cream Whiteboard)',
    shortLabel: 'Cream Sketch',
    category: 'Sketch & Art',
    bestFor: 'Explainers & cyber safety lessons',
    description:
      'Hand-drawn ink sketches on a warm cream canvas with bold, underlined keyword headers synced to voiceover — clean and watermark-free.',
    recommendedEngine: 'whiteboard',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Lock Down Your Digital Footprint',
    samplePrompt:
      'Walk viewers through opening apps, checking social accounts, locking down privacy settings, and switching to a password manager.',
    keywordHeaders: ['OPENING APPS', 'SOCIAL ACCOUNTS', 'LOCK DOWN', 'PASSWORD MANAGER'],
    accentTag: 'Watermark-free',
  },
  {
    id: 'flat-vector',
    label: '2D Motion Graphics (Flat Vector)',
    shortLabel: 'Flat Vector',
    category: 'Motion & Modern',
    bestFor: 'Tech & SaaS brands',
    description:
      'Clean geometric icons, smooth transitions, and bold color accents animating phones, locks, and location pins.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '16:9',
    sampleTitle: 'How Location Pins Expose You',
    samplePrompt:
      'Use crisp flat-vector icons showing a phone screen, lock icon, and moving location pin to explain app permission risks.',
    keywordHeaders: ['APP PERMISSIONS', 'LOCATION OFF', 'LOCK ICON', 'SAFE DEVICE'],
    accentTag: 'Modern',
  },
  {
    id: 'kinetic-typography',
    label: 'Kinetic Typography',
    shortLabel: 'Kinetic Type',
    category: 'Motion & Modern',
    bestFor: 'Reels, Shorts & quick tips',
    description:
      'Punchy animated headline text synced tightly to upbeat music and voiceover for fast retention.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '9:16',
    sampleTitle: '30-Second Privacy Checklist',
    samplePrompt:
      'Fast punchy text tips: turn on 2FA, turn off location tracking, review tagged photos, and lock your accounts.',
    keywordHeaders: ['2FA ON KARO', 'LOCATION OFF', 'AUDIT TAGS', 'STAY PRIVATE'],
    accentTag: '9:16 Ready',
  },
  {
    id: 'character-story',
    label: 'Character / Storytelling Animation',
    shortLabel: 'Character Story',
    category: 'Story & Live',
    bestFor: 'Emotional connect & awareness',
    description:
      'Follow one relatable character through a mini-story showing real-world consequences of oversharing online.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '16:9',
    sampleTitle: 'The Vacation Photo Mistake',
    samplePrompt:
      'A short character story where someone tags a live vacation photo publicly and learns how to protect their home and privacy.',
    keywordHeaders: ['THE TRIP', 'LIVE TAG', 'RISK ALERT', 'SMART HABIT'],
    accentTag: 'Relatable',
  },
  {
    id: 'screencast-ui',
    label: 'Screencast / UI Walkthrough',
    shortLabel: 'UI Walkthrough',
    category: 'Tech & Retro',
    bestFor: 'Practical tutorials & workshops',
    description:
      'Step-by-step guided phone or laptop interface walkthrough highlighting exact privacy toggles and menus.',
    recommendedEngine: 'trim',
    defaultAspectRatio: '9:16',
    sampleTitle: 'Turn On Instagram Privacy & 2FA',
    samplePrompt:
      'Record and trim a clean screen walkthrough showing Instagram privacy settings, location permissions, and password manager setup.',
    keywordHeaders: ['OPEN SETTINGS', 'PRIVACY TAB', 'ENABLE 2FA', 'DONE'],
    accentTag: 'Tutorial',
  },
  {
    id: 'talking-head-broll',
    label: 'Talking Head + B-Roll / Overlays',
    shortLabel: 'Talking Head',
    category: 'Story & Live',
    bestFor: 'YouTube & LinkedIn trust',
    description:
      'Presenter framed on camera alongside pop-up graphics, screen snippets, and concise callout cards.',
    recommendedEngine: 'trim',
    defaultAspectRatio: '16:9',
    sampleTitle: 'My 3 Daily Cyber Habits',
    samplePrompt:
      'Speaker explains why digital hygiene matters with clean side overlays showing password manager and 2FA screenshots.',
    keywordHeaders: ['INTRO', 'B-ROLL CLIP', 'KEY RULE', 'TAKEAWAY'],
    accentTag: 'Trust-first',
  },
  {
    id: 'isometric-25d',
    label: 'Isometric / 2.5D Animation',
    shortLabel: 'Isometric 2.5D',
    category: 'Motion & Modern',
    bestFor: 'Complex technical concepts',
    description:
      'Tilted miniature digital worlds showing connected servers, devices, data flows, and security gateways.',
    recommendedEngine: 'manim',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Where Your Data Actually Travels',
    samplePrompt:
      'Show a tilted 2.5D map connecting a phone, social servers, ad brokers, and an encrypted vault.',
    keywordHeaders: ['USER DEVICE', 'CLOUD NODES', 'DATA TRAIL', 'ENCRYPTED'],
    accentTag: 'Technical',
  },
  {
    id: 'paper-cutout',
    label: 'Paper Cutout / Collage Style',
    shortLabel: 'Paper Collage',
    category: 'Sketch & Art',
    bestFor: 'Trendy editorial explainers',
    description:
      'Textured paper layers, torn edges, and tactile stickers with a warmer aesthetic than plain whiteboards.',
    recommendedEngine: 'whiteboard',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Your Scrapbook of Clues Online',
    samplePrompt:
      'Layer ripped notes, polaroids, and sticker icons to reveal how small online posts combine into a full profile.',
    keywordHeaders: ['POSTED CLUES', 'OLD TAGS', 'FULL PUZZLE', 'CLEAN UP'],
    accentTag: 'Editorial',
  },
  {
    id: 'animation-3d',
    label: '3D Animation',
    shortLabel: '3D Scene',
    category: 'Motion & Modern',
    bestFor: 'High-impact brand campaigns',
    description:
      'Lit 3D environments and depth-of-field motion built for flagship launches and awareness campaigns.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Shield Your Digital Identity',
    samplePrompt:
      'Cinematic 3D visual of a glowing glass shield forming around a smartphone and user profile vault.',
    keywordHeaders: ['IDENTITY', 'EXPOSURE', '3D SHIELD', 'PROTECTED'],
    accentTag: 'High-impact',
  },
  {
    id: 'screenlife-pov',
    label: 'Screenlife / POV Style',
    shortLabel: 'Screenlife POV',
    category: 'Tech & Retro',
    bestFor: 'Urgent, suspenseful hooks',
    description:
      'Told entirely from inside a phone or laptop with live chat bubbles, notifications, tags, and alert pop-ups.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '9:16',
    sampleTitle: 'POV: Stranger Tracks Your Live Tag',
    samplePrompt:
      'First-person phone notifications showing a photo tag, suspicious login alert, and instant 2FA save.',
    keywordHeaders: ['NEW TAG', 'LOGIN ALERT', 'DENY ACCESS', 'LOCKED'],
    accentTag: 'High hook',
  },
  {
    id: 'comic-novel',
    label: 'Comic Book / Graphic Novel',
    shortLabel: 'Comic Panels',
    category: 'Sketch & Art',
    bestFor: 'Memorable stories & younger viewers',
    description:
      'Bold ink panels, speech bubbles, and dramatic sound bursts casting scammers as villains and 2FA as your shield.',
    recommendedEngine: 'whiteboard',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Phisher vs. The 2FA Shield',
    samplePrompt:
      'Four comic panels showing a scammer villain sending a trap link, an ALERT! burst, and a password manager shield blocking it.',
    keywordHeaders: ['TRAP LINK!', 'ALERT!', '2FA SHIELD', 'BLOCKED!'],
    accentTag: 'Dramatic',
  },
  {
    id: 'neon-chalkboard',
    label: 'Chalkboard / Neon Glow',
    shortLabel: 'Neon Glow',
    category: 'Tech & Retro',
    bestFor: 'Modern cyber safety channels',
    description:
      'Deep navy-black canvas with glowing neon ink strokes and icons — an inverted, modern take on whiteboard animation.',
    recommendedEngine: 'whiteboard',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Neon Guide to Strong Passwords',
    samplePrompt:
      'Dark canvas illuminated with cyan and amber glowing lines connecting password length, passkeys, and 2FA.',
    keywordHeaders: ['WEAK KEY', 'PASSKEY', 'NEON 2FA', 'ZERO BREACH'],
    accentTag: 'Cyber look',
  },
  {
    id: 'stop-motion',
    label: 'Stop-Motion Animation',
    shortLabel: 'Stop-Motion',
    category: 'Sketch & Art',
    bestFor: 'Handmade scroll-stopping feeds',
    description:
      'Frame-by-frame movement of sticky notes, cutouts, miniature phones, and tiny padlocks with charming rhythm.',
    recommendedEngine: 'whiteboard',
    defaultAspectRatio: '9:16',
    sampleTitle: 'Paper Lock & Key Challenge',
    samplePrompt:
      'Stop-motion style sticky notes flipping over to reveal simple privacy swaps anyone can do in two minutes.',
    keywordHeaders: ['STEP 1', 'STEP 2', 'LOCK IT', 'SAFE!'],
    accentTag: 'Tactile',
  },
  {
    id: 'pixel-art',
    label: 'Pixel Art / Retro Gaming',
    shortLabel: 'Pixel 8-Bit',
    category: 'Tech & Retro',
    bestFor: 'Students & Gen-Z audiences',
    description:
      '8-bit game HUD where creating a strong password or enabling 2FA unlocks a shield and levels up your character.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Level Up Your Cyber Shield',
    samplePrompt:
      'Retro arcade animation where each privacy upgrade adds HP and unlocks the 2FA Shield badge.',
    keywordHeaders: ['START GAME', 'STRONG PASS', 'SHIELD +1', 'LEVEL UP!'],
    accentTag: '8-Bit',
  },
  {
    id: 'data-infographic',
    label: 'Animated Infographic / Data Viz',
    shortLabel: 'Data Viz',
    category: 'Tech & Retro',
    bestFor: 'LinkedIn & corporate training',
    description:
      'Crisp timelines, numbers, and flowcharts mapping exactly what can be traced from a single public post.',
    recommendedEngine: 'manim',
    defaultAspectRatio: '16:9',
    sampleTitle: 'What One Public Photo Reveals',
    samplePrompt:
      'Animated flowchart mapping timestamp, background landmark, metadata, and friend graph from one unguarded photo.',
    keywordHeaders: ['1 PHOTO', 'METADATA', 'TRACE MAP', 'CONTROL'],
    accentTag: 'Corporate',
  },
  {
    id: 'live-action-skit',
    label: 'Live-Action Skit / Mini-Drama',
    shortLabel: 'Mini-Drama',
    category: 'Story & Live',
    bestFor: 'Viral Reels & YouTube Shorts',
    description:
      'Fast two-character contrast skit: one posts everything live while the other keeps privacy settings locked down.',
    recommendedEngine: 'trim',
    defaultAspectRatio: '9:16',
    sampleTitle: 'Oversharer vs. Privacy Pro',
    samplePrompt:
      'Short funny two-person roleplay comparing real-time public check-ins against smart delayed posting with privacy on.',
    keywordHeaders: ['LIVE POST', 'WAIT—NO!', 'PRIVATE MODE', 'WINS'],
    accentTag: 'Viral skit',
  },
  {
    id: 'ai-avatar',
    label: 'AI Avatar / Virtual Presenter',
    shortLabel: 'Virtual Host',
    category: 'Story & Live',
    bestFor: 'Fast multilingual dubbing',
    description:
      'Digital presenter delivering tips on camera with clean bullet cards ready for English, Hindi, and Punjabi voice tracks.',
    recommendedEngine: 'topic',
    defaultAspectRatio: '16:9',
    sampleTitle: 'Digital Footprint Basics (Multilingual)',
    samplePrompt:
      'Virtual presenter covers core privacy tips with side bullet cards built for English, Hindi, and Punjabi versions.',
    keywordHeaders: ['TIP 01', 'TIP 02', 'TIP 03', 'RECAP'],
    accentTag: 'EN / HI / PA',
  },
];

const VISUAL_STYLE_MAP = new Map<string, VisualStylePreset>(
  VISUAL_STYLES.map((style) => [style.id, style]),
);

export const VALID_VISUAL_STYLE_IDS = new Set<string>(VISUAL_STYLE_MAP.keys());

export function getVisualStylePreset(id: string | undefined | null): VisualStylePreset {
  if (id && VISUAL_STYLE_MAP.has(id)) {
    return VISUAL_STYLE_MAP.get(id)!;
  }
  return VISUAL_STYLES[0]!;
}

function cleanSceneHeaderFromText(raw: string, fallback: string, maxChars = 24): string {
  const words = raw
    .replace(/[^a-zA-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return fallback;
  const kept: string[] = [];
  let length = 0;
  for (const word of words.slice(0, 4)) {
    const upper = word.toUpperCase();
    const nextLength = kept.length > 0 ? length + 1 + upper.length : upper.length;
    if (nextLength <= maxChars) {
      kept.push(upper);
      length = nextLength;
    } else if (kept.length === 0) {
      kept.push(upper.slice(0, maxChars));
      break;
    } else {
      break;
    }
  }
  const trailingStopWords = new Set(['AND', 'OR', 'THE', 'OF', 'IN', 'ON', 'TO', 'FOR', 'A', 'AN', 'WITH']);
  while (kept.length > 1 && trailingStopWords.has(kept[kept.length - 1]!)) {
    kept.pop();
  }
  return kept.join(' ') || fallback;
}

export function buildDefaultScenes(
  headers: string[],
  targetDurationSeconds: number,
  prompt?: string,
): StoryboardScene[] {
  const cleanedPrompt = prompt?.trim() ?? '';

  // 1) If the user pasted a multi-paragraph or multi-line script, preserve every block as a scene.
  if (cleanedPrompt) {
    const normalized = cleanedPrompt.replace(/\r\n/g, '\n');
    const blocks = normalized.includes('\n\n')
      ? normalized.split(/\n{2,}/)
      : normalized.includes('\n')
        ? normalized.split('\n')
        : [];
    const usableBlocks = blocks.map((b) => b.trim()).filter(Boolean).slice(0, MAX_SCENES);
    if (usableBlocks.length >= 2) {
      const perScene = Math.min(90, Math.max(3, Math.round(targetDurationSeconds / usableBlocks.length)));
      let currentChapter = 'Introduction';
      return usableBlocks.map((block, idx) => {
        const chapterMatch = block.match(/^(?:#{1,3}\s*|CHAPTER\s+\d+[:\-]\s*)(.+)$/im);
        if (chapterMatch && chapterMatch[1]) {
          currentChapter = chapterMatch[1].replace(/^#+\s*/, '').trim().slice(0, 48);
        }
        const cleanedBlock = block.replace(/^#{1,3}\s*/gm, '').trim();
        const colonMatch = cleanedBlock.match(/^([A-Za-z0-9 &/_-]{2,36}):\s*(.+)$/s);
        const header = colonMatch
          ? cleanSceneHeaderFromText(colonMatch[1] ?? '', `SCENE ${idx + 1}`, 34)
          : cleanSceneHeaderFromText(cleanedBlock, `SCENE ${idx + 1}`, 34);
        const narration = (colonMatch ? (colonMatch[2] ?? '').trim() : cleanedBlock).slice(0, 800);
        const lower = narration.toLowerCase();
        const layout: SceneLayoutCode = /\b(mcq|quiz|question|option a|answer:)\b/.test(lower)
          ? 'quiz_card'
          : /\b(def |function |const |import |select |print\(|console\.log)\b/.test(lower)
            ? 'code_block'
            : /(=|\^|sqrt|∫|∑|h2o|co2|formula|equation|theorem)/.test(lower)
              ? 'formula'
              : /\b(18\d\d|19\d\d|20\d\d|century|timeline|era|revolution)\b/.test(lower)
                ? 'timeline'
                : /\b(supply|demand|gdp|inflation|%|growth|chart|graph|revenue)\b/.test(lower)
                  ? 'chart'
                  : /\b(cycle|process|workflow|step 1|->|→|input|output)\b/.test(lower)
                    ? 'flowchart'
                    : 'auto';
        return {
          id: `scene-${idx + 1}`,
          header,
          narration,
          visualPrompt: narration.length > 90 ? `${narration.slice(0, 88).trim()}...` : narration,
          durationSeconds: perScene,
          chapter: currentChapter,
          ...(layout !== 'auto' ? { layout } : {}),
        };
      });
    }

    // 2) Short topic prompt (e.g. "cyber world"): build 4 cohesive, topic-specific scenes.
    const topicLabel =
      cleanedPrompt.length > 52 ? `${cleanedPrompt.slice(0, 49).trim()}...` : cleanedPrompt;
    const topicHeader = cleanSceneHeaderFromText(cleanedPrompt, 'KEY TOPIC', 18);
    const perScene = Math.max(4, Math.round(targetDurationSeconds / 4));
    const isLongSentence = cleanedPrompt.split(/\s+/).length >= 10;

    return [
      {
        id: 'scene-1',
        header: `INTRO: ${topicHeader}`,
        narration: isLongSentence
          ? cleanedPrompt.slice(0, 500)
          : `Welcome! Today we explore ${topicLabel} and why it matters in everyday life.`,
        visualPrompt: `Why ${topicLabel} matters right now.`,
        durationSeconds: perScene,
      },
      {
        id: 'scene-2',
        header: 'CORE CONCEPTS',
        narration: `Let us break down how ${topicLabel} works using simple visual steps you can remember.`,
        visualPrompt: `Step-by-step guide to ${topicLabel} fundamentals.`,
        durationSeconds: perScene,
      },
      {
        id: 'scene-3',
        header: 'REAL WORLD IMPACT',
        narration: `See the biggest risks, opportunities, and smart habits connected to ${topicLabel}.`,
        visualPrompt: `Everyday examples, risks, and smart habits for ${topicLabel}.`,
        durationSeconds: perScene,
      },
      {
        id: 'scene-4',
        header: 'KEY TAKEAWAYS',
        narration: `Key takeaway: stay curious, apply what you learned about ${topicLabel}, and share this video.`,
        visualPrompt: `Quick checklist to apply ${topicLabel} with confidence.`,
        durationSeconds: perScene,
      },
    ];
  }

  // 3) No prompt supplied — use the style's sample keyword headers.
  const safeHeaders = headers.length > 0 ? headers : ['INTRO', 'KEY IDEA', 'ACTION', 'SUMMARY'];
  const perScene = Math.max(3, Math.round(targetDurationSeconds / safeHeaders.length));
  return safeHeaders.slice(0, 6).map((header, idx) => ({
    id: `scene-${idx + 1}`,
    header,
    narration: `Walk through "${header}" clearly with concise examples and bold visual callouts.`,
    visualPrompt: `Draw clean ${header.toLowerCase()} visual icon with bold underlined title.`,
    durationSeconds: perScene,
  }));
}

export function isSafeReferenceUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 300) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
    return false;
  }
  if (
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^0\./.test(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  return host.includes('.');
}

export function applyNaturalLanguageEdit(
  scenes: StoryboardScene[],
  instruction: string,
): { scenes: StoryboardScene[]; summary: string } {
  const text = instruction.trim();
  if (!text) {
    return { scenes, summary: 'Enter a plain-English instruction to edit the storyboard.' };
  }
  const lower = text.toLowerCase();

  // 1. Set scene N header/title to X
  const headerMatch = text.match(
    /scene\s+(\d+)\s+(?:header|title)\s+(?:to|=)\s+["']?([^"'\n]+)["']?/i,
  );
  if (headerMatch) {
    const idx = Number(headerMatch[1]) - 1;
    const nextHeader = headerMatch[2]!.trim().slice(0, 48).toUpperCase();
    if (idx < 0 || idx >= scenes.length) {
      return {
        scenes,
        summary: `Scene ${idx + 1} does not exist (this storyboard has ${scenes.length} scene${scenes.length === 1 ? '' : 's'}).`,
      };
    }
    if (nextHeader) {
      return {
        scenes: scenes.map((s, i) => (i === idx ? { ...s, header: nextHeader } : s)),
        summary: `Updated scene ${idx + 1} header to "${nextHeader}".`,
      };
    }
  }

  // 2. Set scene N duration to X seconds
  const durMatch = text.match(/scene\s+(\d+)\s+(?:duration|length|time)\s+(?:to|=)?\s*(\d+)/i);
  if (durMatch) {
    const idx = Number(durMatch[1]) - 1;
    if (idx < 0 || idx >= scenes.length) {
      return {
        scenes,
        summary: `Scene ${idx + 1} does not exist (this storyboard has ${scenes.length} scene${scenes.length === 1 ? '' : 's'}).`,
      };
    }
    const nextSec = Math.min(180, Math.max(2, Number(durMatch[2])));
    return {
      scenes: scenes.map((s, i) => (i === idx ? { ...s, durationSeconds: nextSec } : s)),
      summary: `Set scene ${idx + 1} duration to ${nextSec}s.`,
    };
  }

  // 3. Replace "old" with "new"
  const replaceMatch = text.match(
    /replace\s+["']?([^"']+?)["']?\s+with\s+["']?([^"'\n]+?)["']?$/i,
  );
  if (replaceMatch) {
    const fromText = replaceMatch[1]!.trim();
    const toText = replaceMatch[2]!.trim();
    if (fromText.length >= 2) {
      const escaped = fromText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'gi');
      let count = 0;
      const updated = scenes.map((s) => {
        const nextHeader = s.header.replace(regex, () => {
          count += 1;
          return toText;
        });
        const nextNarration = s.narration.replace(regex, () => {
          count += 1;
          return toText;
        });
        const nextVisual = s.visualPrompt.replace(regex, () => {
          count += 1;
          return toText;
        });
        return {
          ...s,
          header: nextHeader.slice(0, 48),
          narration: nextNarration.slice(0, 800),
          visualPrompt: nextVisual.slice(0, 400),
        };
      });
      return {
        scenes: updated,
        summary:
          count > 0
            ? `Replaced "${fromText}" with "${toText}" (${count} match${count === 1 ? '' : 'es'}).`
            : `No matches found for "${fromText}".`,
      };
    }
  }

  // 4. Shorten / tighten pacing
  if (lower.includes('shorten') || lower.includes('faster') || lower.includes('tighter')) {
    return {
      scenes: scenes.map((s) => ({
        ...s,
        durationSeconds: Math.max(3, Math.round(s.durationSeconds * 0.8)),
      })),
      summary: 'Shortened each scene by ~20% for faster pacing.',
    };
  }

  // 5. Longer / slower pacing
  if (lower.includes('longer') || lower.includes('slower') || lower.includes('expand')) {
    return {
      scenes: scenes.map((s) => ({
        ...s,
        durationSeconds: Math.min(180, Math.round(s.durationSeconds * 1.25)),
      })),
      summary: 'Extended each scene by ~25% for a slower pace.',
    };
  }

  // 6. Uppercase headers
  if (lower.includes('uppercase') || lower.includes('caps')) {
    return {
      scenes: scenes.map((s) => ({ ...s, header: s.header.toUpperCase() })),
      summary: 'Converted all scene headers to uppercase.',
    };
  }

  // 7. Add a new scene / tip / CTA
  if (lower.startsWith('add ') || lower.includes('add scene') || lower.includes('append ')) {
    if (scenes.length >= MAX_SCENES) {
      return { scenes, summary: `Maximum of ${MAX_SCENES} scenes reached.` };
    }
    const cleanBody = text.replace(/^(add scene|add a scene|add|append)\s*:?\s*/i, '').trim();
    const header = (cleanBody.split(/[:.—-]/)[0] || `SCENE ${scenes.length + 1}`)
      .trim()
      .slice(0, 32)
      .toUpperCase();
    return {
      scenes: [
        ...scenes,
        {
          id: `scene-${Date.now()}`,
          header: header || `SCENE ${scenes.length + 1}`,
          narration: cleanBody || 'Summarize the key takeaway clearly for the viewer.',
          visualPrompt: `Draw clean ${header.toLowerCase()} visual callout with crisp icon.`,
          durationSeconds: 10,
        },
      ],
      summary: `Added new scene "${header}".`,
    };
  }

  // 8. Fallback: append visual direction note to visual prompts
  const note = text.slice(0, 120);
  return {
    scenes: scenes.map((s) => ({
      ...s,
      visualPrompt: `${s.visualPrompt} (${note})`.slice(0, 400),
    })),
    summary: `Applied visual cue "${note}" across all ${scenes.length} scenes.`,
  };
}

export interface ProjectSpec {
  prompt?: string;
  coreEngineMode: CoreEngineMode;
  canvasVariant: CanvasVariantCode;
  studioSubMode: StudioSubModeCode;
  classicStylePreset?: string;
  customStyleName?: string;
  colorMode: ColorModeCode;
  resolution: ResolutionCode;
  effort: EffortCode;
  pacing: PacingCode;
  editScriptFirst: boolean;
  sceneBoundaryMode: SceneBoundaryModeCode;
  scriptOnlyOnScreenText: boolean;
  ownNarrationMode: OwnNarrationModeCode;
  webcamLayout: WebcamLayoutCode;
  presenterMode: PresenterModeCode;
  avatarId?: string;
  avatarAssetId?: string | null;
  logoAssetId?: string | null;
  characterDescription?: string;
  characterRefAssetId?: string | null;
  backgroundMusic: BackgroundMusicCode;
  multiLanguages: VoiceLanguageCode[];
  mediaDisplayModes: Record<string, MediaDisplayModeCode>;
  visualStyle: string;
  subStyle?: string;
  voiceLanguage: VoiceLanguageCode;
  narratorTone: NarratorToneCode;
  voiceGender: VoiceGenderCode;
  voiceId: string;
  dualVoiceConversational: boolean;
  penInHand: boolean;
  audioOnly: boolean;
  scriptMode: ScriptModeCode;
  voiceInstructions?: string;
  videoInstructions?: string;
  referenceUrl?: string;
  customAudioAssetId?: string | null;
  attachedAssetIds: string[];
  aspectRatio: AspectRatioCode;
  targetDurationSeconds: number;
  brandOverlay: boolean;
  outroHandle?: string;
  watermarkFree: boolean;
  keywordHeaders: string[];
  scenes: StoryboardScene[];
  components: SceneComponent[];
  versions: ProjectVersion[];
  sourceAssetId?: string | null;
  trimStartSeconds?: number;
  trimEndSeconds?: number;
  playlistName?: string;
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
}

export function buildProjectSpec(input: {
  prompt?: string;
  coreEngineMode?: CoreEngineMode;
  canvasVariant?: CanvasVariantCode;
  studioSubMode?: StudioSubModeCode;
  classicStylePreset?: string;
  customStyleName?: string;
  playlistName?: string;
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
  colorMode?: ColorModeCode;
  resolution?: ResolutionCode;
  effort?: EffortCode;
  pacing?: PacingCode;
  editScriptFirst?: boolean;
  sceneBoundaryMode?: SceneBoundaryModeCode;
  scriptOnlyOnScreenText?: boolean;
  ownNarrationMode?: OwnNarrationModeCode;
  webcamLayout?: WebcamLayoutCode;
  presenterMode?: PresenterModeCode;
  avatarId?: string;
  avatarAssetId?: string | null;
  logoAssetId?: string | null;
  characterDescription?: string;
  characterRefAssetId?: string | null;
  backgroundMusic?: BackgroundMusicCode;
  multiLanguages?: VoiceLanguageCode[];
  mediaDisplayModes?: Record<string, MediaDisplayModeCode>;
  visualStyle?: string;
  subStyle?: string;
  voiceLanguage?: VoiceLanguageCode;
  narratorTone?: NarratorToneCode;
  voiceGender?: VoiceGenderCode;
  voiceId?: string;
  dualVoiceConversational?: boolean;
  penInHand?: boolean;
  audioOnly?: boolean;
  scriptMode?: ScriptModeCode;
  voiceInstructions?: string;
  videoInstructions?: string;
  referenceUrl?: string;
  customAudioAssetId?: string | null;
  attachedAssetIds?: string[];
  aspectRatio?: AspectRatioCode;
  targetDurationSeconds?: number;
  brandOverlay?: boolean;
  outroHandle?: string;
  keywordHeaders?: string[];
  scenes?: StoryboardScene[];
  components?: SceneComponent[];
  versions?: ProjectVersion[];
  sourceAssetId?: string | null;
  trimStartSeconds?: number;
  trimEndSeconds?: number;
}): ProjectSpec {
  const styleId = input.visualStyle ?? 'sketch-whiteboard';
  if (!VALID_VISUAL_STYLE_IDS.has(styleId)) {
    throw new Error(`Unsupported visual style: ${styleId}`);
  }
  const preset = getVisualStylePreset(styleId);
  const coreEngineMode: CoreEngineMode = input.coreEngineMode ?? 'canvas';
  const canvasVariant: CanvasVariantCode = input.canvasVariant ?? 'compact';
  const studioSubMode: StudioSubModeCode = input.studioSubMode ?? '2d';
  const colorMode: ColorModeCode = input.colorMode ?? 'color';
  const resolution: ResolutionCode = input.resolution ?? '1080p';
  const effort: EffortCode = input.effort ?? 'medium';
  const pacing: PacingCode = input.pacing ?? 'normal';
  const editScriptFirst = Boolean(input.editScriptFirst);
  const sceneBoundaryMode: SceneBoundaryModeCode = input.sceneBoundaryMode ?? 'auto';
  const scriptOnlyOnScreenText = Boolean(input.scriptOnlyOnScreenText);
  const ownNarrationMode: OwnNarrationModeCode = input.ownNarrationMode ?? 'none';
  const webcamLayout: WebcamLayoutCode = input.webcamLayout ?? 'pip_circle';
  const presenterMode: PresenterModeCode = input.presenterMode ?? 'none';
  const backgroundMusic: BackgroundMusicCode = input.backgroundMusic ?? 'none';
  const voiceLanguage: VoiceLanguageCode = input.voiceLanguage ?? 'en';
  const narratorTone: NarratorToneCode = input.narratorTone ?? 'conversational';
  const voiceGender: VoiceGenderCode = input.voiceGender ?? 'female';
  const matchedVoice = NARRATOR_VOICES.find((v) => v.id === input.voiceId);
  const voiceId = matchedVoice?.id ?? (voiceGender === 'male' ? 'male_1' : 'female_1');
  const dualVoiceConversational = Boolean(input.dualVoiceConversational);
  const penInHand = Boolean(input.penInHand);
  const audioOnly = Boolean(input.audioOnly) || coreEngineMode === 'audio_only';
  const scriptMode: ScriptModeCode = input.scriptMode ?? 'ai_prompt';
  const aspectRatio: AspectRatioCode = input.aspectRatio ?? preset.defaultAspectRatio;
  const targetDurationSeconds = Math.min(
    3600,
    Math.max(5, Math.round(input.targetDurationSeconds ?? 60)),
  );
  const brandOverlay = Boolean(input.brandOverlay);
  const cleanedHeaders = (input.keywordHeaders ?? preset.keywordHeaders)
    .map((h) => h.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 6);
  const keywordHeaders = cleanedHeaders.length > 0 ? cleanedHeaders : preset.keywordHeaders;

  const trimmedRefUrl = input.referenceUrl?.trim();
  if (trimmedRefUrl && !isSafeReferenceUrl(trimmedRefUrl)) {
    throw new Error('Reference URL must be a valid public http(s) link.');
  }

  const attachedAssetIds = Array.from(new Set(input.attachedAssetIds ?? [])).slice(0, 10);
  const multiLanguages = Array.from(
    new Set((input.multiLanguages ?? [voiceLanguage]).filter((code) => VALID_VOICE_LANGUAGE_CODES.includes(code))),
  ).slice(0, 10);
  const mediaDisplayModes: Record<string, MediaDisplayModeCode> = {};
  for (const [k, v] of Object.entries(input.mediaDisplayModes ?? {})) {
    if (attachedAssetIds.includes(k) && (v === 'still' || v === 'animated')) {
      mediaDisplayModes[k] = v;
    }
  }

  const validLayouts = new Set<SceneLayoutCode>([
    'auto',
    'story',
    'timeline',
    'flowchart',
    'chart',
    'formula',
    'code_block',
    'quiz_card',
  ]);
  const normalizeScene = (s: StoryboardScene, idx: number): StoryboardScene => ({
    id: s.id?.trim() || `scene-${idx + 1}`,
    header: s.header.trim().slice(0, 48) || `SCENE ${idx + 1}`,
    narration: s.narration.trim().slice(0, 800),
    visualPrompt: s.visualPrompt.trim().slice(0, 400),
    durationSeconds: Math.min(180, Math.max(2, Math.round(s.durationSeconds || 10))),
    ...(s.chapter?.trim() ? { chapter: s.chapter.trim().slice(0, 48) } : {}),
    ...(s.layout && validLayouts.has(s.layout) ? { layout: s.layout } : {}),
    ...(s.formulaOrCode?.trim() ? { formulaOrCode: s.formulaOrCode.trim().slice(0, 260) } : {}),
    ...(Array.isArray(s.quizOptions) && s.quizOptions.some((o) => typeof o === 'string' && o.trim().length > 0)
      ? { quizOptions: s.quizOptions.slice(0, 4).map((o) => (typeof o === 'string' ? o.trim().slice(0, 80) : '')) }
      : {}),
    ...(s.quizAnswer?.trim() ? { quizAnswer: s.quizAnswer.trim().slice(0, 80) } : {}),
    ...(s.referenceAssetId ? { referenceAssetId: s.referenceAssetId } : {}),
    ...(s.audioAssetId ? { audioAssetId: s.audioAssetId } : {}),
    ...(s.altLanguage && VALID_VOICE_LANGUAGE_CODES.includes(s.altLanguage)
      ? { altLanguage: s.altLanguage }
      : {}),
    ...(s.altNarration?.trim() ? { altNarration: s.altNarration.trim().slice(0, 800) } : {}),
  });

  const scenes: StoryboardScene[] =
    input.scenes && input.scenes.length > 0
      ? input.scenes.slice(0, MAX_SCENES).map(normalizeScene)
      : buildDefaultScenes(keywordHeaders, Math.min(targetDurationSeconds, 1800), input.prompt);

  const validKinds = new Set<SceneComponentKind>(['text', 'shape', 'illustration', 'image']);
  const validAnims = new Set<SceneAnimationType>(['sketch', 'fade', 'slide', 'pop', 'draw_on']);
  const components: SceneComponent[] = (input.components ?? [])
    .slice(0, 48)
    .map((c, idx) => ({
      id: c.id?.trim() || `comp-${idx + 1}`,
      sceneId: c.sceneId?.trim() || scenes[0]?.id || 'scene-1',
      kind: validKinds.has(c.kind) ? c.kind : 'illustration',
      description: c.description.trim().slice(0, 240),
      animationType: validAnims.has(c.animationType) ? c.animationType : 'sketch',
      ...(c.editPrompt?.trim() ? { editPrompt: c.editPrompt.trim().slice(0, 240) } : {}),
    }))
    .filter((c) => c.description.length > 0);

  const versions: ProjectVersion[] = (input.versions ?? []).slice(-10).map((v, idx) => ({
    id: v.id?.trim() || `v-${idx + 1}`,
    label: v.label.trim().slice(0, 60) || `Snapshot ${idx + 1}`,
    savedAt: v.savedAt || new Date().toISOString(),
    scenes: (v.scenes ?? []).slice(0, MAX_SCENES).map(normalizeScene),
  }));

  return {
    ...(input.prompt?.trim() ? { prompt: input.prompt.trim().slice(0, MAX_PROMPT_LENGTH) } : {}),
    coreEngineMode,
    canvasVariant,
    studioSubMode,
    ...(input.classicStylePreset?.trim()
      ? { classicStylePreset: input.classicStylePreset.trim().slice(0, 40) }
      : {}),
    ...(input.customStyleName?.trim()
      ? { customStyleName: input.customStyleName.trim().slice(0, 60) }
      : {}),
    colorMode,
    resolution,
    effort,
    pacing,
    editScriptFirst,
    sceneBoundaryMode,
    scriptOnlyOnScreenText,
    ownNarrationMode,
    webcamLayout,
    presenterMode,
    ...(input.avatarId?.trim() ? { avatarId: input.avatarId.trim().slice(0, 40) } : {}),
    ...(input.avatarAssetId ? { avatarAssetId: input.avatarAssetId } : {}),
    ...(input.logoAssetId ? { logoAssetId: input.logoAssetId } : {}),
    ...(input.characterDescription?.trim()
      ? { characterDescription: input.characterDescription.trim().slice(0, 300) }
      : {}),
    ...(input.characterRefAssetId ? { characterRefAssetId: input.characterRefAssetId } : {}),
    backgroundMusic,
    multiLanguages: multiLanguages.length > 0 ? multiLanguages : [voiceLanguage],
    mediaDisplayModes,
    visualStyle: preset.id,
    ...(input.subStyle?.trim() ? { subStyle: input.subStyle.trim().slice(0, 40) } : {}),
    voiceLanguage,
    narratorTone,
    voiceGender,
    voiceId,
    dualVoiceConversational,
    penInHand,
    audioOnly,
    scriptMode,
    ...(input.voiceInstructions?.trim()
      ? { voiceInstructions: input.voiceInstructions.trim().slice(0, 500) }
      : {}),
    ...(input.videoInstructions?.trim()
      ? { videoInstructions: input.videoInstructions.trim().slice(0, 500) }
      : {}),
    ...(trimmedRefUrl ? { referenceUrl: trimmedRefUrl } : {}),
    ...(input.customAudioAssetId ? { customAudioAssetId: input.customAudioAssetId } : {}),
    attachedAssetIds,
    aspectRatio,
    targetDurationSeconds,
    brandOverlay,
    ...(input.outroHandle?.trim() ? { outroHandle: input.outroHandle.trim().slice(0, 64) } : {}),
    ...(input.playlistName?.trim() ? { playlistName: input.playlistName.trim().slice(0, 60) } : {}),
    ...(input.audienceLevel ? { audienceLevel: input.audienceLevel } : {}),
    ...(input.subjectTrack ? { subjectTrack: input.subjectTrack } : {}),
    watermarkFree: !brandOverlay,
    keywordHeaders,
    scenes,
    components,
    versions,
    ...(input.sourceAssetId ? { sourceAssetId: input.sourceAssetId } : {}),
    ...(typeof input.trimStartSeconds === 'number' && input.trimStartSeconds >= 0
      ? { trimStartSeconds: Math.round(input.trimStartSeconds * 10) / 10 }
      : {}),
    ...(typeof input.trimEndSeconds === 'number' && input.trimEndSeconds > 0
      ? { trimEndSeconds: Math.round(input.trimEndSeconds * 10) / 10 }
      : {}),
  };
}

function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds * 1000));
  const hours = Math.floor(safe / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export function buildSrtFromScenes(scenes: StoryboardScene[]): string {
  if (scenes.length === 0) {
    return `1\n00:00:00,000 --> 00:00:05,000\nBrilliant P AI Video Studio\n`;
  }
  let cursor = 0;
  return scenes
    .map((scene, index) => {
      const dur = Math.max(1, scene.durationSeconds || 5);
      const start = formatSrtTimestamp(cursor);
      const end = formatSrtTimestamp(cursor + dur);
      cursor += dur;
      const body = (scene.narration || scene.header || `Scene ${index + 1}`)
        .replace(/\r?\n/g, ' ')
        .trim();
      return `${index + 1}\n${start} --> ${end}\n${scene.header ? `${scene.header}: ` : ''}${body}\n`;
    })
    .join('\n');
}

export function formatChapterTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function buildYoutubeChaptersText(scenes: StoryboardScene[]): string {
  let cursor = 0;
  const lines: string[] = [];
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i]!;
    const label = s.chapter && s.chapter !== scenes[i - 1]?.chapter
      ? `${s.chapter} — ${s.header}`
      : s.header || `Scene ${i + 1}`;
    lines.push(`${formatChapterTimestamp(cursor)} ${label}`);
    cursor += Math.max(2, Math.round(s.durationSeconds || 5));
  }
  return lines.join('\n');
}

export function detectAudienceAndSubject(text: string): {
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
} {
  const lower = text.toLowerCase();
  if (lower.length < 4) return {};

  let audienceLevel: AudienceLevelCode | undefined;
  if (/\b(kids|children|class [1-5]|grade [1-5]|story|cartoon|nursery|k-5|bacho|chote)\b/.test(lower)) {
    audienceLevel = 'kids';
  } else if (/\b(class (6|7|8|9|10|11|12)|grade (6|7|8|9|10|11|12)|ncert|cbse|icse|board exam|school|one-?shot|pyq|sst)\b/.test(lower)) {
    audienceLevel = 'school';
  } else if (/\b(college|university|semester|degree|btech|bsc|mba|jee|neet|upsc|gate|exam prep|thesis)\b/.test(lower)) {
    audienceLevel = 'college';
  } else if (/\b(professional|career|interview|corporate|enterprise|sop|workflow|onboarding|saas|developer|engineer|manager|startup|resume|leadership)\b/.test(lower)) {
    audienceLevel = 'pro';
  }

  let subjectTrack: SubjectTrackCode | undefined;
  if (/\b(python|javascript|typescript|react|sql|api|code|coding|programming|software|cloud|devops|ai|machine learning|cyber|security|linux|docker|git|database|algorithm|web dev|def |function )\b/.test(lower)) {
    subjectTrack = 'tech';
  } else if (/\b(physics|chemistry|biology|math|maths|algebra|calculus|geometry|theorem|equation|formula|newton|atom|molecule|cell|photosynthesis|dna|gravity|thermodynamics|optics|h2o|co2)\b/.test(lower)) {
    subjectTrack = 'science_math';
  } else if (/\b(history|geography|civics|polity|sst|social science|empire|revolution|constitution|freedom struggle|continent|climate|agriculture|manufacturing|democracy|timeline|century|18\d\d|19\d\d)\b/.test(lower)) {
    subjectTrack = 'sst_humanities';
  } else if (/\b(economics|economy|finance|gdp|inflation|supply|demand|market|business|marketing|accounting|stock|tax|startup|strategy|revenue|profit|interest rate|banking)\b/.test(lower)) {
    subjectTrack = 'business_econ';
  } else if (/\b(grammar|vocabulary|literature|poem|essay|speaking|pronunciation|hindi|punjabi|english|urdu|sanskrit|spanish|french|translation|writing|reading|tense)\b/.test(lower)) {
    subjectTrack = 'languages';
  } else if (/\b(skill|skills|communication|productivity|time management|habit|mindset|public speaking|confidence|excel|design|study tips|focus|7 cs|soft skill)\b/.test(lower)) {
    subjectTrack = 'skills';
  }

  return {
    ...(audienceLevel ? { audienceLevel } : {}),
    ...(subjectTrack ? { subjectTrack } : {}),
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStudyNotesMarkdown(
  title: string,
  scenes: StoryboardScene[],
  meta?: { audienceLevel?: AudienceLevelCode; subjectTrack?: SubjectTrackCode },
): string {
  const safeTitle = title.trim() || 'Brilliant P Study Notes';
  const audienceLabel = AUDIENCE_LEVELS.find((a) => a.code === meta?.audienceLevel)?.label;
  const subjectLabel = SUBJECT_TRACKS.find((s) => s.code === meta?.subjectTrack)?.label;
  const lines: string[] = [`# ${safeTitle}`, ''];
  if (audienceLabel || subjectLabel) {
    lines.push(
      `> ${[audienceLabel, subjectLabel].filter(Boolean).join(' · ')} · Generated by Brilliant P Studio`,
      '',
    );
  }

  lines.push('## Chapter Timestamps', '', '```text', buildYoutubeChaptersText(scenes), '```', '');
  lines.push('## Revision Notes', '');

  let currentChapter = '';
  const quizItems: Array<{ index: number; question: string; options: string[]; answer?: string }> = [];

  scenes.forEach((scene, idx) => {
    const ch = scene.chapter?.trim();
    if (ch && ch !== currentChapter) {
      currentChapter = ch;
      lines.push(`### ${ch}`, '');
    }
    lines.push(`#### ${idx + 1}. ${scene.header} (${Math.max(2, Math.round(scene.durationSeconds || 5))}s)`);
    if (scene.narration?.trim()) {
      lines.push('', scene.narration.trim());
    }
    if (scene.formulaOrCode?.trim()) {
      lines.push('', '```', scene.formulaOrCode.trim(), '```');
    }
    if (scene.layout === 'quiz_card' || (scene.quizOptions && scene.quizOptions.length > 0)) {
      quizItems.push({
        index: idx + 1,
        question: scene.narration?.trim() || scene.header,
        options: (scene.quizOptions ?? []).filter((o) => o.trim().length > 0),
        answer: scene.quizAnswer?.trim() || undefined,
      });
    }
    lines.push('');
  });

  if (quizItems.length > 0) {
    lines.push('## Practice Quiz & Self-Check', '');
    quizItems.forEach((q, qi) => {
      lines.push(`**Q${qi + 1}.** ${q.question}`);
      const letters = ['A', 'B', 'C', 'D'];
      q.options.forEach((opt, oi) => {
        lines.push(`- **${letters[oi] ?? oi + 1}.** ${opt}`);
      });
      lines.push('');
    });
    const answered = quizItems.filter((q) => q.answer);
    if (answered.length > 0) {
      lines.push('## Answer Key', '');
      quizItems.forEach((q, qi) => {
        if (q.answer) {
          lines.push(`- **Q${qi + 1}:** ${q.answer}`);
        }
      });
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function buildStudyNotesHtml(
  title: string,
  scenes: StoryboardScene[],
  meta?: { audienceLevel?: AudienceLevelCode; subjectTrack?: SubjectTrackCode },
): string {
  const safeTitle = title.trim() || 'Brilliant P Study Notes';
  const audienceLabel = AUDIENCE_LEVELS.find((a) => a.code === meta?.audienceLevel)?.label;
  const subjectLabel = SUBJECT_TRACKS.find((s) => s.code === meta?.subjectTrack)?.label;
  const totalSec = scenes.reduce((sum, s) => sum + Math.max(2, Math.round(s.durationSeconds || 5)), 0);
  const letters = ['A', 'B', 'C', 'D'];

  let cursor = 0;
  let lastChapter = '';
  const notesHtml: string[] = [];
  const quizItems: Array<{ num: number; question: string; options: string[]; answer?: string }> = [];

  scenes.forEach((scene, idx) => {
    const dur = Math.max(2, Math.round(scene.durationSeconds || 5));
    const ts = formatChapterTimestamp(cursor);
    cursor += dur;

    const ch = scene.chapter?.trim();
    if (ch && ch !== lastChapter) {
      lastChapter = ch;
      notesHtml.push(`<h2 class="chapter">${escapeHtml(ch)}</h2>`);
    }

    const formulaBlock = scene.formulaOrCode?.trim()
      ? `<pre class="formula">${escapeHtml(scene.formulaOrCode.trim())}</pre>`
      : '';

    const cueBlock =
      scene.visualPrompt?.trim() && scene.visualPrompt.trim() !== scene.narration?.trim()
        ? `<p class="cue"><strong>Visual key:</strong> ${escapeHtml(scene.visualPrompt.trim())}</p>`
        : '';

    notesHtml.push(`
      <article class="scene-card">
        <div class="scene-head">
          <span class="scene-num">${idx + 1}. ${escapeHtml(scene.header)}</span>
          <span class="scene-ts">${escapeHtml(ts)} (${dur}s)</span>
        </div>
        <p>${escapeHtml(scene.narration?.trim() || scene.header)}</p>
        ${formulaBlock}
        ${cueBlock}
      </article>
    `);

    if (scene.layout === 'quiz_card' || (scene.quizOptions && scene.quizOptions.length > 0)) {
      quizItems.push({
        num: quizItems.length + 1,
        question: scene.narration?.trim() || scene.header,
        options: (scene.quizOptions ?? []).filter((o) => o.trim().length > 0),
        answer: scene.quizAnswer?.trim() || undefined,
      });
    }
  });

  const quizHtml =
    quizItems.length > 0
      ? `
        <section class="quiz-section">
          <h2>Practice Quiz &amp; MCQ Sheet</h2>
          ${quizItems
            .map(
              (q) => `
              <div class="quiz-card">
                <p class="quiz-q"><strong>Q${q.num}.</strong> ${escapeHtml(q.question)}</p>
                ${
                  q.options.length > 0
                    ? `<ol class="quiz-opts">${q.options
                        .map(
                          (opt, oi) =>
                            `<li><span class="opt-key">${letters[oi] ?? oi + 1}</span> ${escapeHtml(opt)}</li>`,
                        )
                        .join('')}</ol>`
                    : `<div class="write-line"></div>`
                }
              </div>`,
            )
            .join('')}
          ${
            quizItems.some((q) => q.answer)
              ? `<div class="answer-key">
                  <h3>Answer Key</h3>
                  <ul>${quizItems
                    .filter((q) => q.answer)
                    .map((q) => `<li><strong>Q${q.num}:</strong> ${escapeHtml(q.answer!)}</li>`)
                    .join('')}</ul>
                </div>`
              : ''
          }
        </section>`
      : '';

  const subtitle = [
    audienceLabel,
    subjectLabel,
    `${scenes.length} scenes`,
    formatChapterTimestamp(totalSec),
  ]
    .filter(Boolean)
    .join(' · ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} — Study Notes</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif; color: #1c1917; background: #faf8f3; margin: 0; padding: 32px 20px; line-height: 1.55; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e7e5e4; border-radius: 14px; padding: 36px 40px; box-shadow: 0 8px 30px rgba(0,0,0,0.05); }
    .brand { font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; color: #b45309; font-weight: 700; margin: 0 0 6px; }
    h1 { font-size: 28px; margin: 0 0 6px; color: #0f172a; }
    .meta { font-size: 13px; color: #57534e; margin: 0 0 22px; padding-bottom: 16px; border-bottom: 2px solid #facc15; }
    h2 { font-size: 19px; color: #0f172a; margin: 28px 0 12px; }
    h2.chapter { border-left: 4px solid #7c3aed; padding-left: 10px; }
    .scene-card { border: 1px solid #e7e5e4; border-radius: 10px; padding: 14px 18px; margin-bottom: 12px; background: #fffdf9; page-break-inside: avoid; }
    .scene-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 6px; }
    .scene-num { font-weight: 700; font-size: 15px; color: #1c1917; }
    .scene-ts { font-family: "DejaVu Sans Mono", monospace; font-size: 12px; color: #64748b; white-space: nowrap; }
    .scene-card p { margin: 4px 0; font-size: 14px; }
    .cue { font-size: 12.5px; color: #475569; margin-top: 8px; }
    .formula { background: #0f172a; color: #e2e8f0; padding: 10px 14px; border-radius: 8px; font-family: "DejaVu Sans Mono", monospace; font-size: 13px; overflow-x: auto; margin: 8px 0; white-space: pre-wrap; }
    .quiz-section { margin-top: 32px; padding-top: 20px; border-top: 2px dashed #cbd5e1; page-break-before: auto; }
    .quiz-card { border: 1px solid #dbeafe; background: #f8fafc; border-radius: 10px; padding: 14px 18px; margin-bottom: 12px; page-break-inside: avoid; }
    .quiz-q { margin: 0 0 10px; font-size: 14.5px; }
    .quiz-opts { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .quiz-opts li { background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 10px; font-size: 13.5px; }
    .opt-key { display: inline-block; width: 20px; font-weight: 700; color: #1d4ed8; }
    .write-line { border-bottom: 1px dashed #94a3b8; height: 24px; margin-top: 8px; }
    .answer-key { margin-top: 20px; padding: 14px 18px; border-radius: 10px; background: #ecfdf5; border: 1px solid #6ee7b7; }
    .answer-key h3 { margin: 0 0 8px; font-size: 15px; color: #065f46; }
    .answer-key ul { margin: 0; padding-left: 18px; font-size: 13.5px; color: #064e3b; }
    .chapters { background: #f1f5f9; border-radius: 8px; padding: 12px 16px; font-family: "DejaVu Sans Mono", monospace; font-size: 12.5px; white-space: pre-wrap; margin: 0; }
    .print-bar { text-align: right; margin-bottom: 14px; }
    .print-btn { background: #7c3aed; color: #fff; border: 0; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 0; box-shadow: none; padding: 0; } .print-bar { display: none; } }
    @media (max-width: 600px) { .sheet { padding: 20px; } .quiz-opts { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="print-bar">
      <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
    <p class="brand">Brilliant P Studio · Revision Handout</p>
    <h1>${escapeHtml(safeTitle)}</h1>
    <p class="meta">${escapeHtml(subtitle)}</p>
    <h2>Chapter Timestamps</h2>
    <pre class="chapters">${escapeHtml(buildYoutubeChaptersText(scenes))}</pre>
    <h2>Key Notes &amp; Walkthrough</h2>
    ${notesHtml.join('\n')}
    ${quizHtml}
  </div>
</body>
</html>`;
}

export interface CourseBookletLesson {
  title: string;
  durationSeconds?: number;
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
  scenes: StoryboardScene[];
}

export function buildCourseBookletHtml(
  courseName: string,
  lessons: CourseBookletLesson[],
): string {
  const safeCourse = courseName.trim() || 'Brilliant P Course Series';
  const totalSec = lessons.reduce((sum, lesson) => {
    const lessonSec =
      lesson.scenes.length > 0
        ? lesson.scenes.reduce((s, sc) => s + Math.max(2, Math.round(sc.durationSeconds || 5)), 0)
        : Math.max(0, Math.round(lesson.durationSeconds || 0));
    return sum + lessonSec;
  }, 0);
  const letters = ['A', 'B', 'C', 'D'];

  const tocHtml = lessons
    .map((lesson, idx) => {
      const lessonSec =
        lesson.scenes.length > 0
          ? lesson.scenes.reduce((s, sc) => s + Math.max(2, Math.round(sc.durationSeconds || 5)), 0)
          : Math.max(0, Math.round(lesson.durationSeconds || 0));
      return `<li><a href="#lesson-${idx + 1}"><span class="toc-num">EP ${String(idx + 1).padStart(2, '0')}</span> <span class="toc-title">${escapeHtml(lesson.title)}</span> <span class="toc-dur">${escapeHtml(formatChapterTimestamp(lessonSec))}</span></a></li>`;
    })
    .join('\n');

  const bodyHtml = lessons
    .map((lesson, idx) => {
      const lessonSec =
        lesson.scenes.length > 0
          ? lesson.scenes.reduce((s, sc) => s + Math.max(2, Math.round(sc.durationSeconds || 5)), 0)
          : Math.max(0, Math.round(lesson.durationSeconds || 0));
      const aud = AUDIENCE_LEVELS.find((a) => a.code === lesson.audienceLevel)?.label;
      const subj = SUBJECT_TRACKS.find((s) => s.code === lesson.subjectTrack)?.label;
      const meta = [aud, subj, `${lesson.scenes.length} scenes`, formatChapterTimestamp(lessonSec)]
        .filter(Boolean)
        .join(' · ');

      let cursor = 0;
      const quizItems: Array<{ num: number; question: string; options: string[]; answer?: string }> = [];
      const sceneCards = lesson.scenes
        .map((scene, sIdx) => {
          const dur = Math.max(2, Math.round(scene.durationSeconds || 5));
          const ts = formatChapterTimestamp(cursor);
          cursor += dur;
          if (scene.layout === 'quiz_card' || (scene.quizOptions && scene.quizOptions.length > 0)) {
            quizItems.push({
              num: quizItems.length + 1,
              question: scene.narration?.trim() || scene.header,
              options: (scene.quizOptions ?? []).filter((o) => o.trim().length > 0),
              answer: scene.quizAnswer?.trim() || undefined,
            });
          }
          const formula = scene.formulaOrCode?.trim()
            ? `<pre class="formula">${escapeHtml(scene.formulaOrCode.trim())}</pre>`
            : '';
          return `<article class="scene-card">
            <div class="scene-head">
              <span class="scene-num">${sIdx + 1}. ${escapeHtml(scene.header)}</span>
              <span class="scene-ts">${escapeHtml(ts)} (${dur}s)</span>
            </div>
            <p>${escapeHtml(scene.narration?.trim() || scene.header)}</p>
            ${formula}
          </article>`;
        })
        .join('\n');

      const quizHtml =
        quizItems.length > 0
          ? `<div class="quiz-section">
              <h3>Episode ${idx + 1} Quiz Check</h3>
              ${quizItems
                .map(
                  (q) => `<div class="quiz-card">
                    <p class="quiz-q"><strong>Q${q.num}.</strong> ${escapeHtml(q.question)}</p>
                    ${
                      q.options.length > 0
                        ? `<ol class="quiz-opts">${q.options
                            .map((opt, oi) => `<li><span class="opt-key">${letters[oi] ?? oi + 1}</span> ${escapeHtml(opt)}</li>`)
                            .join('')}</ol>`
                        : ''
                    }
                  </div>`,
                )
                .join('')}
              ${
                quizItems.some((q) => q.answer)
                  ? `<div class="answer-key"><h4>Answer Key</h4><ul>${quizItems
                      .filter((q) => q.answer)
                      .map((q) => `<li><strong>Q${q.num}:</strong> ${escapeHtml(q.answer!)}</li>`)
                      .join('')}</ul></div>`
                  : ''
              }
            </div>`
          : '';

      return `<section class="lesson" id="lesson-${idx + 1}">
        <p class="ep-pill">Episode ${String(idx + 1).padStart(2, '0')} of ${String(lessons.length).padStart(2, '0')}</p>
        <h2>${escapeHtml(lesson.title)}</h2>
        <p class="meta">${escapeHtml(meta)}</p>
        ${lesson.scenes.length > 0 ? `<pre class="chapters">${escapeHtml(buildYoutubeChaptersText(lesson.scenes))}</pre>` : ''}
        ${sceneCards || '<p class="empty-note">No scene script added for this episode yet.</p>'}
        ${quizHtml}
      </section>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeCourse)} — Course Booklet</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif; color: #1c1917; background: #faf8f3; margin: 0; padding: 32px 20px; line-height: 1.55; }
    .book { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #e7e5e4; border-radius: 16px; padding: 40px 44px; box-shadow: 0 10px 34px rgba(0,0,0,0.05); }
    .cover { padding-bottom: 28px; margin-bottom: 28px; border-bottom: 3px solid #facc15; }
    .brand { font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #b45309; font-weight: 700; margin: 0 0 8px; }
    h1 { font-size: 32px; margin: 0 0 8px; color: #0f172a; }
    .cover-meta { font-size: 14px; color: #57534e; margin: 0; }
    .toc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px 22px; margin-bottom: 32px; }
    .toc h2 { font-size: 16px; margin: 0 0 10px; color: #0f172a; }
    .toc ol { list-style: none; padding: 0; margin: 0; }
    .toc li { border-bottom: 1px solid #e2e8f0; }
    .toc li:last-child { border-bottom: 0; }
    .toc a { display: flex; align-items: center; gap: 12px; padding: 8px 0; text-decoration: none; color: #1e293b; font-size: 14px; }
    .toc-num { font-family: "DejaVu Sans Mono", monospace; font-size: 11px; font-weight: 700; color: #7c3aed; background: #f5f3ff; padding: 2px 7px; border-radius: 6px; }
    .toc-title { flex: 1; font-weight: 600; }
    .toc-dur { font-family: "DejaVu Sans Mono", monospace; font-size: 12px; color: #64748b; }
    .lesson { padding-top: 28px; margin-top: 28px; border-top: 2px dashed #cbd5e1; page-break-before: always; }
    .lesson:first-of-type { border-top: 0; margin-top: 0; padding-top: 0; page-break-before: auto; }
    .ep-pill { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #7c3aed; background: #f5f3ff; padding: 3px 10px; border-radius: 999px; margin: 0 0 8px; }
    h2 { font-size: 24px; margin: 0 0 6px; color: #0f172a; }
    h3 { font-size: 17px; margin: 20px 0 10px; color: #0f172a; }
    .meta { font-size: 13px; color: #57534e; margin: 0 0 14px; }
    .chapters { background: #f1f5f9; border-radius: 8px; padding: 10px 14px; font-family: "DejaVu Sans Mono", monospace; font-size: 12px; white-space: pre-wrap; margin: 0 0 16px; }
    .scene-card { border: 1px solid #e7e5e4; border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; background: #fffdf9; page-break-inside: avoid; }
    .scene-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 4px; }
    .scene-num { font-weight: 700; font-size: 14.5px; color: #1c1917; }
    .scene-ts { font-family: "DejaVu Sans Mono", monospace; font-size: 12px; color: #64748b; }
    .scene-card p { margin: 4px 0; font-size: 13.5px; }
    .formula { background: #0f172a; color: #e2e8f0; padding: 10px 14px; border-radius: 8px; font-family: "DejaVu Sans Mono", monospace; font-size: 12.5px; white-space: pre-wrap; margin: 8px 0 0; }
    .quiz-section { margin-top: 18px; }
    .quiz-card { border: 1px solid #dbeafe; background: #f8fafc; border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; page-break-inside: avoid; }
    .quiz-q { margin: 0 0 8px; font-size: 14px; }
    .quiz-opts { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .quiz-opts li { background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; font-size: 13px; }
    .opt-key { display: inline-block; width: 18px; font-weight: 700; color: #1d4ed8; }
    .answer-key { margin-top: 10px; padding: 10px 14px; border-radius: 8px; background: #ecfdf5; border: 1px solid #6ee7b7; }
    .answer-key h4 { margin: 0 0 6px; font-size: 14px; color: #065f46; }
    .answer-key ul { margin: 0; padding-left: 18px; font-size: 13px; color: #064e3b; }
    .empty-note { color: #78716c; font-style: italic; font-size: 13.5px; }
    .print-bar { text-align: right; margin-bottom: 14px; }
    .print-btn { background: #7c3aed; color: #fff; border: 0; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .book { border: 0; box-shadow: none; padding: 0; } .print-bar { display: none; } }
    @media (max-width: 600px) { .book { padding: 20px; } .quiz-opts { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="book">
    <div class="print-bar">
      <button type="button" class="print-btn" onclick="window.print()">Print / Save Course PDF</button>
    </div>
    <header class="cover">
      <p class="brand">Brilliant P Studio · Course Series Booklet</p>
      <h1>${escapeHtml(safeCourse)}</h1>
      <p class="cover-meta">${lessons.length} episode${lessons.length === 1 ? '' : 's'} · Total runtime ${escapeHtml(formatChapterTimestamp(totalSec))}</p>
    </header>
    <nav class="toc">
      <h2>Table of Contents</h2>
      <ol>${tocHtml}</ol>
    </nav>
    ${bodyHtml}
  </div>
</body>
</html>`;
}

export interface WorkspaceBrandKit {
  brandName: string;
  primaryColor: string;
  accentColor: string;
  introTagline: string;
  outroCta: string;
  outroHandle: string;
  logoAssetId?: string | null;
}

export const DEFAULT_BRAND_KIT: WorkspaceBrandKit = {
  brandName: 'Brilliant P',
  primaryColor: '#7c3aed',
  accentColor: '#facc15',
  introTagline: 'Discover. Learn. Build. Grow.',
  outroCta: 'Save & Share!',
  outroHandle: '',
  logoAssetId: null,
};

export function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  const clean = (raw ?? '').trim();
  return /^#[0-9a-f]{6}$/i.test(clean) ? clean.toLowerCase() : fallback;
}

/**
 * Picks the highest-impact scenes from a long lesson and scales pacing so the
 * resulting 9:16 vertical Short fits cleanly within maxSeconds (default 60s).
 */
export function pickShortScenes(
  scenes: StoryboardScene[],
  maxSeconds = 60,
): StoryboardScene[] {
  if (scenes.length === 0) return [];
  const cap = Math.max(15, Math.min(90, Math.round(maxSeconds)));
  const scored = scenes.map((scene, idx) => {
    let score = 0;
    if (idx === 0) score += 100; // Hook / opening
    if (idx === scenes.length - 1 && scenes.length > 1) score += 60; // Takeaway / recap
    const layout = scene.layout ?? 'story';
    if (layout === 'quiz_card' || (scene.quizOptions?.length ?? 0) > 0) score += 50;
    else if (layout === 'formula' || layout === 'code_block') score += 45;
    else if (layout === 'chart' || layout === 'timeline' || layout === 'flowchart') score += 38;
    if (scene.formulaOrCode?.trim()) score += 15;
    if (scene.narration?.trim().length > 40) score += 10;
    if (scene.referenceAssetId) score += 8;
    return { scene, idx, score };
  });

  const targetCount = Math.min(scenes.length, Math.max(3, Math.min(6, Math.floor(cap / 9))));
  const chosen = scored
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx);

  const perSceneDur = Math.max(4, Math.min(12, Math.floor(cap / chosen.length)));
  let remaining = cap;
  return chosen.map((item, i) => {
    const isLast = i === chosen.length - 1;
    const dur = isLast ? Math.max(4, Math.min(15, remaining)) : Math.min(perSceneDur, Math.max(4, remaining - 4 * (chosen.length - 1 - i)));
    remaining -= dur;
    return {
      ...item.scene,
      id: `short-${i + 1}`,
      durationSeconds: dur,
    };
  });
}

export interface ParsedCurriculumEpisode {
  courseName: string;
  episodeTitle: string;
  audienceLevel: AudienceLevelCode;
  subjectTrack: SubjectTrackCode;
  scenes: StoryboardScene[];
}

export const SAMPLE_CURRICULUM_CSV = [
  'course,episode,chapter,scene_header,narration,visual_prompt,duration,layout,audience,subject,formula_or_code,quiz_options,quiz_answer',
  'Python Foundations,Variables & Data Types,Intro,WELCOME TO PYTHON,"Today we master variables, strings, numbers, and lists in Python.",Input -> Store -> Print,8,flowchart,school,tech,,,',
  'Python Foundations,Variables & Data Types,Core Concept,VARIABLES EXPLAINED,"A variable is a labeled box that stores a value in memory.",Memory box diagram,10,code_block,school,tech,"name = ""Brilliant P""; score = 95",,',
  'Python Foundations,Variables & Data Types,Quiz Check,QUICK RECALL,"Which data type holds whole numbers like 42?",Pick the Python integer type,10,quiz_card,school,tech,,int|str|float|list,A',
  'Python Foundations,Loops & Logic,Intro,WHY LOOPS MATTER,"Loops automate repetitive work cleanly with just three lines of code.",Loop repetition diagram,10,code_block,school,tech,"for i in range(5): print(i)",,',
  'Python Foundations,Loops & Logic,Summary,IF ELSE DECISIONS,"Use conditions to let programs choose the smartest path.",Condition -> True / False,8,flowchart,school,tech,,,',
].join('\n');

function splitCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export function parseCurriculumCsv(rawCsv: string): ParsedCurriculumEpisode[] {
  const rows = splitCsvRows(rawCsv);
  if (rows.length < 2) return [];

  const header = rows[0]!.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const claimed = new Set<number>();
  const colIdx = (aliases: string[]): number => {
    const exact = header.findIndex((h, i) => !claimed.has(i) && aliases.includes(h));
    if (exact >= 0) {
      claimed.add(exact);
      return exact;
    }
    const partial = header.findIndex(
      (h, i) => !claimed.has(i) && aliases.some((a) => h.includes(a)),
    );
    if (partial >= 0) {
      claimed.add(partial);
      return partial;
    }
    return -1;
  };

  const cCourse = colIdx(['course', 'series', 'playlist']);
  const cHeader = colIdx(['scene_header', 'header', 'heading', 'slide']);
  const cEpisode = colIdx(['episode', 'lesson', 'title']);
  const cChapter = colIdx(['chapter', 'module', 'section']);
  const cNarration = colIdx(['narration', 'script', 'body', 'text']);
  const cVisual = colIdx(['visual_prompt', 'visual', 'cue', 'diagram']);
  const cDuration = colIdx(['duration', 'seconds', 'sec']);
  const cLayout = colIdx(['layout', 'type']);
  const cAudience = colIdx(['audience', 'level']);
  const cSubject = colIdx(['subject', 'track']);
  const cFormula = colIdx(['formula_or_code', 'formula', 'code']);
  const cQuizOpts = colIdx(['quiz_options', 'options', 'choices', 'mcq_options']);
  const cQuizAns = colIdx(['quiz_answer', 'answer_key', 'correct_answer', 'answer']);

  const validLayouts = new Set<SceneLayoutCode>([
    'auto',
    'story',
    'timeline',
    'flowchart',
    'chart',
    'formula',
    'code_block',
    'quiz_card',
  ]);
  const validAudiences = new Set<AudienceLevelCode>(AUDIENCE_LEVELS.map((a) => a.code));
  const validSubjects = new Set<SubjectTrackCode>(SUBJECT_TRACKS.map((s) => s.code));

  const map = new Map<string, ParsedCurriculumEpisode>();

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r]!;
    const courseName = (cCourse >= 0 ? cells[cCourse] : '')?.trim().slice(0, 60) || 'Imported Course';
    const episodeTitle =
      (cEpisode >= 0 ? cells[cEpisode] : '')?.trim().slice(0, 100) ||
      (cHeader >= 0 ? cells[cHeader] : '')?.trim().slice(0, 100) ||
      `Episode ${map.size + 1}`;
    const key = `${courseName}||${episodeTitle}`;
    const rawAud = (cAudience >= 0 ? cells[cAudience] : '')?.toLowerCase().trim() as AudienceLevelCode;
    const rawSubj = (cSubject >= 0 ? cells[cSubject] : '')?.toLowerCase().trim() as SubjectTrackCode;

    if (!map.has(key)) {
      if (map.size >= 25) continue;
      const detected = detectAudienceAndSubject(`${courseName} ${episodeTitle}`);
      map.set(key, {
        courseName,
        episodeTitle,
        audienceLevel: validAudiences.has(rawAud) ? rawAud : (detected.audienceLevel ?? 'pro'),
        subjectTrack: validSubjects.has(rawSubj) ? rawSubj : (detected.subjectTrack ?? 'skills'),
        scenes: [],
      });
    }

    const ep = map.get(key)!;
    if (ep.scenes.length >= MAX_SCENES) continue;

    const rawLayout = (cLayout >= 0 ? cells[cLayout] : '')?.toLowerCase().trim() as SceneLayoutCode;
    const durVal = Number(cDuration >= 0 ? cells[cDuration] : 8);
    const sceneHeader = (cHeader >= 0 ? cells[cHeader] : '')?.trim().slice(0, 48) || `SCENE ${ep.scenes.length + 1}`;
    const narration = (cNarration >= 0 ? cells[cNarration] : '')?.trim().slice(0, 800) || sceneHeader;
    const visualPrompt = (cVisual >= 0 ? cells[cVisual] : '')?.trim().slice(0, 400) || sceneHeader;
    const chapter = (cChapter >= 0 ? cells[cChapter] : '')?.trim().slice(0, 48) || undefined;
    const formulaOrCode = (cFormula >= 0 ? cells[cFormula] : '')?.trim().slice(0, 260) || undefined;
    const rawQuizOpts = (cQuizOpts >= 0 ? cells[cQuizOpts] : '')?.trim() ?? '';
    const parsedQuizOpts = rawQuizOpts
      ? rawQuizOpts
          .split(/[|;]/)
          .map((o) => o.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 4)
      : [];
    const rawQuizAns = (cQuizAns >= 0 ? cells[cQuizAns] : '')?.trim().slice(0, 80) || '';
    const quizAnswer = /^[a-d]$/i.test(rawQuizAns)
      ? rawQuizAns.toUpperCase()
      : rawQuizAns || undefined;

    ep.scenes.push({
      id: `csv-${ep.scenes.length + 1}`,
      header: sceneHeader,
      narration,
      visualPrompt,
      durationSeconds: Number.isFinite(durVal) && durVal > 0 ? Math.min(180, Math.max(2, Math.round(durVal))) : 8,
      ...(chapter ? { chapter } : {}),
      ...(validLayouts.has(rawLayout) ? { layout: rawLayout } : {}),
      ...(formulaOrCode ? { formulaOrCode } : {}),
      ...(parsedQuizOpts.length > 0
        ? { quizOptions: parsedQuizOpts }
        : rawLayout === 'quiz_card'
          ? { quizOptions: ['Option A', 'Option B', 'Option C', 'Option D'] }
          : {}),
      ...(quizAnswer ? { quizAnswer } : {}),
    });
  }

  return Array.from(map.values()).filter((e) => e.scenes.length > 0);
}

export function buildStudentWorksheetHtml(
  title: string,
  scenes: StoryboardScene[],
  meta?: {
    audienceLevel?: AudienceLevelCode;
    subjectTrack?: SubjectTrackCode;
    brandName?: string;
    primaryColor?: string;
    accentColor?: string;
  },
): string {
  const safeTitle = title.trim() || 'Lesson Worksheet';
  const brand = meta?.brandName?.trim() || 'Brilliant P';
  const primary = sanitizeHexColor(meta?.primaryColor, '#6d28d9');
  const accent = sanitizeHexColor(meta?.accentColor, '#facc15');
  const audienceLabel = AUDIENCE_LEVELS.find((a) => a.code === meta?.audienceLevel)?.label;
  const subjectLabel = SUBJECT_TRACKS.find((s) => s.code === meta?.subjectTrack)?.label;
  const letters = ['A', 'B', 'C', 'D'];

  const keyPrompts = scenes.slice(0, 8).map((s, idx) => `
    <div class="prompt-item">
      <p><strong>${idx + 1}. ${escapeHtml(s.header)}</strong> — Explain this concept in your own words:</p>
      <div class="line"></div>
      <div class="line"></div>
    </div>
  `);

  const quizItems = scenes.filter(
    (s) => s.layout === 'quiz_card' || (Array.isArray(s.quizOptions) && s.quizOptions.some((o) => o.trim())),
  );
  const mcqHtml =
    quizItems.length > 0
      ? `<section class="section">
          <h2>Multiple Choice Practice (No Answer Key)</h2>
          ${quizItems
            .map((q, qi) => {
              const opts = (q.quizOptions ?? [])
                .slice(0, 4)
                .map((opt, oi) => ({ letter: letters[oi] ?? String(oi + 1), text: opt.trim() }))
                .filter((o) => o.text.length > 0);
              return `<div class="mcq">
                <p><strong>Q${qi + 1}.</strong> ${escapeHtml(q.visualPrompt || q.narration || q.header)}</p>
                <ol>${opts
                  .map(
                    (opt) =>
                      `<li><span class="box"></span> <strong>${opt.letter}.</strong> ${escapeHtml(opt.text)}</li>`,
                  )
                  .join('')}</ol>
              </div>`;
            })
            .join('')}
        </section>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} — Student Worksheet</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif; color: #1c1917; background: #fafaf9; margin: 0; padding: 28px 18px; line-height: 1.5; }
    .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #d6d3d1; border-radius: 14px; padding: 36px 40px; }
    .brand { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: ${primary}; font-weight: 700; margin: 0 0 6px; }
    h1 { font-size: 26px; margin: 0 0 4px; color: #0f172a; }
    .meta { font-size: 13px; color: #57534e; margin: 0 0 18px; }
    .student-bar { display: grid; grid-template-columns: 2fr 1fr; gap: 18px; padding: 12px 14px; border: 1.5px solid #cbd5e1; border-radius: 8px; margin-bottom: 24px; font-size: 13px; }
    .student-bar span { border-bottom: 1px solid #64748b; display: inline-block; min-width: 140px; margin-left: 6px; }
    h2 { font-size: 17px; color: #0f172a; margin: 22px 0 10px; padding-bottom: 4px; border-bottom: 2px solid ${accent}; }
    .prompt-item { margin-bottom: 14px; page-break-inside: avoid; }
    .prompt-item p { margin: 0 0 6px; font-size: 13.5px; }
    .line { border-bottom: 1px dashed #94a3b8; height: 22px; }
    .mcq { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; page-break-inside: avoid; }
    .mcq p { margin: 0 0 8px; font-size: 13.5px; }
    .mcq ol { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; font-size: 13px; }
    .box { display: inline-block; width: 13px; height: 13px; border: 1.5px solid #475569; border-radius: 3px; vertical-align: -2px; margin-right: 4px; }
    .print-bar { text-align: right; margin-bottom: 12px; }
    .print-btn { background: ${primary}; color: #fff; border: 0; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 0; padding: 0; } .print-bar { display: none; } }
    @media (max-width: 600px) { .mcq ol, .student-bar { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="print-bar"><button type="button" class="print-btn" onclick="window.print()">Print Student Worksheet</button></div>
    <p class="brand">${escapeHtml(brand)} · Student Practice Worksheet</p>
    <h1>${escapeHtml(safeTitle)}</h1>
    <p class="meta">${escapeHtml([audienceLabel, subjectLabel, 'Student Copy — No Answers'].filter(Boolean).join(' · '))}</p>
    <div class="student-bar">
      <div><strong>Student Name:</strong><span></span></div>
      <div><strong>Date:</strong><span></span></div>
    </div>
    <section class="section">
      <h2>Short-Answer Reflection</h2>
      ${keyPrompts.join('\n')}
    </section>
    ${mcqHtml}
  </div>
</body>
</html>`;
}

export function buildTeacherAnswerKeyHtml(
  title: string,
  scenes: StoryboardScene[],
  meta?: {
    audienceLevel?: AudienceLevelCode;
    subjectTrack?: SubjectTrackCode;
    brandName?: string;
    primaryColor?: string;
    accentColor?: string;
  },
): string {
  const safeTitle = title.trim() || 'Lesson Teacher Guide';
  const brand = meta?.brandName?.trim() || 'Brilliant P';
  const primary = sanitizeHexColor(meta?.primaryColor, '#047857');
  const letters = ['A', 'B', 'C', 'D'];
  let cursor = 0;

  const guideRows = scenes.map((s, idx) => {
    const dur = Math.max(2, Math.round(s.durationSeconds || 5));
    const ts = formatChapterTimestamp(cursor);
    cursor += dur;
    return `<tr>
      <td class="mono">${escapeHtml(ts)}</td>
      <td><strong>${idx + 1}. ${escapeHtml(s.header)}</strong>${s.chapter ? `<div class="sub">${escapeHtml(s.chapter)}</div>` : ''}</td>
      <td>${escapeHtml(s.narration || s.visualPrompt || '')}</td>
      <td>${s.formulaOrCode ? `<code>${escapeHtml(s.formulaOrCode)}</code>` : escapeHtml(s.layout || 'story')}</td>
    </tr>`;
  });

  const quizItems = scenes.filter(
    (s) => s.layout === 'quiz_card' || (Array.isArray(s.quizOptions) && s.quizOptions.some((o) => o.trim())),
  );
  const keyHtml =
    quizItems.length > 0
      ? `<section class="key-box">
          <h2>MCQ Answer Key</h2>
          <ol>${quizItems
            .map((q) => {
              const rawOpts = (q.quizOptions ?? []).slice(0, 4).map((o) => o.trim());
              const ans = q.quizAnswer?.trim() || 'Not specified';
              const idx = letters.indexOf(ans.toUpperCase());
              const resolved = idx >= 0 && rawOpts[idx] ? `${ans.toUpperCase()} — ${rawOpts[idx]}` : ans;
              return `<li><strong>${escapeHtml(q.visualPrompt || q.header)}:</strong> <span class="ans">${escapeHtml(resolved)}</span></li>`;
            })
            .join('')}</ol>
        </section>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} — Teacher Answer Key</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif; color: #1c1917; background: #f8fafc; margin: 0; padding: 28px 18px; line-height: 1.5; }
    .sheet { max-width: 900px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 34px 38px; }
    .brand { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: ${primary}; font-weight: 700; margin: 0 0 6px; }
    h1 { font-size: 26px; margin: 0 0 12px; color: #0f172a; }
    h2 { font-size: 17px; color: #0f172a; margin: 22px 0 10px; }
    .key-box { background: #ecfdf5; border: 1.5px solid #6ee7b7; border-radius: 10px; padding: 14px 18px; margin-bottom: 22px; }
    .key-box h2 { margin-top: 0; color: #065f46; }
    .key-box ol { margin: 0; padding-left: 20px; font-size: 13.5px; }
    .ans { font-weight: 700; color: #065f46; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; }
    .mono { font-family: "DejaVu Sans Mono", monospace; white-space: nowrap; }
    .sub { font-size: 11px; color: #64748b; }
    code { font-family: "DejaVu Sans Mono", monospace; background: #0f172a; color: #e2e8f0; padding: 2px 5px; border-radius: 4px; font-size: 11.5px; }
    .print-bar { text-align: right; margin-bottom: 12px; }
    .print-btn { background: ${primary}; color: #fff; border: 0; border-radius: 8px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: 0; padding: 0; } .print-bar { display: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="print-bar"><button type="button" class="print-btn" onclick="window.print()">Print Teacher Key</button></div>
    <p class="brand">${escapeHtml(brand)} · Teacher Copy &amp; Answer Key</p>
    <h1>${escapeHtml(safeTitle)}</h1>
    ${keyHtml}
    <h2>Lesson Pacing &amp; Talking Points</h2>
    <table>
      <thead><tr><th>Time</th><th>Scene</th><th>Key Explanation</th><th>Formula / Format</th></tr></thead>
      <tbody>${guideRows.join('\n')}</tbody>
    </table>
  </div>
</body>
</html>`;
}

export function buildCourseCertificateHtml(opts: {
  learnerName: string;
  courseName: string;
  instructorName?: string;
  completionDate?: string;
  episodeCount: number;
  totalRuntimeLabel: string;
  brandName?: string;
  primaryColor?: string;
  accentColor?: string;
}): string {
  const brand = opts.brandName?.trim() || 'Brilliant P';
  const primary = sanitizeHexColor(opts.primaryColor, '#7c3aed');
  const accent = sanitizeHexColor(opts.accentColor, '#facc15');
  const dateLabel = opts.completionDate?.trim() || new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const instructor = opts.instructorName?.trim() || `${brand} Instructor`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Certificate — ${escapeHtml(opts.learnerName)} — ${escapeHtml(opts.courseName)}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", Georgia, serif; background: #f1f5f9; margin: 0; padding: 28px; display: flex; flex-direction: column; align-items: center; }
    .print-bar { width: 100%; max-width: 980px; text-align: right; margin-bottom: 12px; }
    .print-btn { background: ${primary}; color: #fff; border: 0; border-radius: 8px; padding: 9px 18px; font-size: 13px; font-weight: 600; cursor: pointer; font-family: system-ui, sans-serif; }
    .cert { width: 100%; max-width: 980px; aspect-ratio: 1.414 / 1; background: #fffdf8; border: 12px solid ${primary}; outline: 4px solid ${accent}; outline-offset: -22px; padding: 62px 72px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; box-shadow: 0 20px 60px rgba(15,23,42,0.12); position: relative; }
    .brand { font-family: system-ui, sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: ${primary}; margin: 0; }
    .subtitle { font-family: system-ui, sans-serif; font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: #64748b; margin: 10px 0 0; }
    h1 { font-size: 46px; margin: 10px 0 18px; color: #0f172a; letter-spacing: 0.02em; }
    .present { font-size: 16px; color: #475569; margin: 0 0 8px; font-style: italic; }
    .learner { font-size: 42px; font-weight: 700; color: ${primary}; border-bottom: 3px solid ${accent}; display: inline-block; padding: 0 28px 6px; margin: 4px 0 18px; }
    .course { font-size: 26px; font-weight: 700; color: #0f172a; margin: 6px 0; font-family: system-ui, sans-serif; }
    .stats { font-size: 14px; color: #475569; font-family: system-ui, sans-serif; margin: 6px 0 0; }
    .sigs { display: flex; justify-content: space-around; align-items: flex-end; gap: 40px; margin-top: 28px; }
    .sig { min-width: 220px; font-family: system-ui, sans-serif; }
    .sig-val { font-size: 17px; font-weight: 700; color: #0f172a; padding-bottom: 6px; border-bottom: 1.5px solid #334155; }
    .sig-lbl { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; margin-top: 6px; }
    .seal { width: 82px; height: 82px; border-radius: 999px; background: ${accent}; border: 4px solid ${primary}; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; font-weight: 800; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #0f172a; flex-shrink: 0; }
    @media print { body { background: #fff; padding: 0; } .print-bar { display: none; } .cert { box-shadow: none; max-width: none; } }
  </style>
</head>
<body>
  <div class="print-bar"><button type="button" class="print-btn" onclick="window.print()">Print / Save Certificate PDF</button></div>
  <div class="cert">
    <div>
      <p class="brand">${escapeHtml(brand)}</p>
      <p class="subtitle">Official Certificate of Completion</p>
      <h1>Certificate of Achievement</h1>
    </div>
    <div>
      <p class="present">This is proudly presented to</p>
      <div class="learner">${escapeHtml(opts.learnerName.trim() || 'Student Name')}</div>
      <p class="present">for successfully completing the course series</p>
      <div class="course">${escapeHtml(opts.courseName.trim() || 'Brilliant P Course')}</div>
      <p class="stats">${opts.episodeCount} episode${opts.episodeCount === 1 ? '' : 's'} · ${escapeHtml(opts.totalRuntimeLabel)} total learning time</p>
    </div>
    <div class="sigs">
      <div class="sig">
        <div class="sig-val">${escapeHtml(instructor)}</div>
        <div class="sig-lbl">Instructor</div>
      </div>
      <div class="seal">Verified<br/>Course</div>
      <div class="sig">
        <div class="sig-val">${escapeHtml(dateLabel)}</div>
        <div class="sig-lbl">Date Completed</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Generates a single print-ready multi-page HTML/PDF pack with one landscape
 * certificate per student name (capped at 100 students per batch).
 */
export function buildBulkCertificatesHtml(opts: {
  learnerNames: string[];
  courseName: string;
  instructorName?: string;
  completionDate?: string;
  episodeCount: number;
  totalRuntimeLabel: string;
  brandName?: string;
  primaryColor?: string;
  accentColor?: string;
}): string {
  const cleaned = opts.learnerNames
    .map((n) => n.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 100);
  const names = cleaned.length > 0 ? cleaned : ['Student Name'];
  if (names.length === 1) {
    return buildCourseCertificateHtml({
      learnerName: names[0]!,
      courseName: opts.courseName,
      instructorName: opts.instructorName,
      completionDate: opts.completionDate,
      episodeCount: opts.episodeCount,
      totalRuntimeLabel: opts.totalRuntimeLabel,
      brandName: opts.brandName,
      primaryColor: opts.primaryColor,
      accentColor: opts.accentColor,
    });
  }

  const brand = opts.brandName?.trim() || 'Brilliant P';
  const primary = sanitizeHexColor(opts.primaryColor, '#7c3aed');
  const accent = sanitizeHexColor(opts.accentColor, '#facc15');
  const dateLabel =
    opts.completionDate?.trim() ||
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const instructor = opts.instructorName?.trim() || `${brand} Instructor`;

  const pages = names
    .map(
      (name) => `
  <div class="cert">
    <div>
      <p class="brand">${escapeHtml(brand)}</p>
      <p class="subtitle">Official Certificate of Completion</p>
      <h1>Certificate of Achievement</h1>
    </div>
    <div>
      <p class="present">This is proudly presented to</p>
      <div class="learner">${escapeHtml(name)}</div>
      <p class="present">for successfully completing the course series</p>
      <div class="course">${escapeHtml(opts.courseName.trim() || 'Brilliant P Course')}</div>
      <p class="stats">${opts.episodeCount} episode${opts.episodeCount === 1 ? '' : 's'} · ${escapeHtml(opts.totalRuntimeLabel)} total learning time</p>
    </div>
    <div class="sigs">
      <div class="sig">
        <div class="sig-val">${escapeHtml(instructor)}</div>
        <div class="sig-lbl">Instructor</div>
      </div>
      <div class="seal">Verified<br/>Course</div>
      <div class="sig">
        <div class="sig-val">${escapeHtml(dateLabel)}</div>
        <div class="sig-lbl">Date Completed</div>
      </div>
    </div>
  </div>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Class Certificates (${names.length}) — ${escapeHtml(opts.courseName)}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", Georgia, serif; background: #f1f5f9; margin: 0; padding: 28px; display: flex; flex-direction: column; align-items: center; gap: 28px; }
    .print-bar { width: 100%; max-width: 980px; text-align: right; }
    .print-btn { background: ${primary}; color: #fff; border: 0; border-radius: 8px; padding: 9px 18px; font-size: 13px; font-weight: 600; cursor: pointer; font-family: system-ui, sans-serif; }
    .cert { width: 100%; max-width: 980px; aspect-ratio: 1.414 / 1; background: #fffdf8; border: 12px solid ${primary}; outline: 4px solid ${accent}; outline-offset: -22px; padding: 62px 72px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; box-shadow: 0 20px 60px rgba(15,23,42,0.12); page-break-after: always; break-after: page; }
    .cert:last-child { page-break-after: auto; break-after: auto; }
    .brand { font-family: system-ui, sans-serif; font-size: 14px; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: ${primary}; margin: 0; }
    .subtitle { font-family: system-ui, sans-serif; font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: #64748b; margin: 10px 0 0; }
    h1 { font-size: 46px; margin: 10px 0 18px; color: #0f172a; }
    .present { font-size: 16px; color: #475569; margin: 0 0 8px; font-style: italic; }
    .learner { font-size: 42px; font-weight: 700; color: ${primary}; border-bottom: 3px solid ${accent}; display: inline-block; padding: 0 28px 6px; margin: 4px 0 18px; }
    .course { font-size: 26px; font-weight: 700; color: #0f172a; margin: 6px 0; font-family: system-ui, sans-serif; }
    .stats { font-size: 14px; color: #475569; font-family: system-ui, sans-serif; margin: 6px 0 0; }
    .sigs { display: flex; justify-content: space-around; align-items: flex-end; gap: 40px; margin-top: 28px; }
    .sig { min-width: 220px; font-family: system-ui, sans-serif; }
    .sig-val { font-size: 17px; font-weight: 700; color: #0f172a; padding-bottom: 6px; border-bottom: 1.5px solid #334155; }
    .sig-lbl { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #64748b; margin-top: 6px; }
    .seal { width: 82px; height: 82px; border-radius: 999px; background: ${accent}; border: 4px solid ${primary}; display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; font-weight: 800; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #0f172a; flex-shrink: 0; }
    @media print { body { background: #fff; padding: 0; gap: 0; } .print-bar { display: none; } .cert { box-shadow: none; max-width: none; } }
  </style>
</head>
<body>
  <div class="print-bar"><button type="button" class="print-btn" onclick="window.print()">Print All ${names.length} Certificates (PDF)</button></div>
  ${pages}
</body>
</html>`;
}

export function buildFlashcardsHtml(
  title: string,
  scenes: StoryboardScene[],
  opts?: {
    brandName?: string;
    primaryColor?: string;
    accentColor?: string;
  },
): string {
  const safeTitle = title.trim() || 'Lesson Flashcards';
  const brand = opts?.brandName?.trim() || 'Brilliant P';
  const primary = sanitizeHexColor(opts?.primaryColor, '#6d28d9');
  const accent = sanitizeHexColor(opts?.accentColor, '#f59e0b');
  const cards = scenes
    .map((sc, idx) => {
      const front = sc.header?.trim() || `Concept ${idx + 1}`;
      const isQuiz = sc.layout === 'quiz_card' && Array.isArray(sc.quizOptions) && sc.quizOptions.some((o) => o.trim());
      let back = sc.narration?.trim() || sc.visualPrompt?.trim() || 'Key takeaway';
      if (isQuiz && sc.quizAnswer?.trim()) {
        const letter = sc.quizAnswer.trim().toUpperCase();
        const slotIdx = ['A', 'B', 'C', 'D'].indexOf(letter);
        const matchText = slotIdx >= 0 ? sc.quizOptions?.[slotIdx]?.trim() : '';
        back = matchText ? `Answer: ${letter} — ${matchText}` : `Answer: ${letter}`;
      }
      const formula = sc.formulaOrCode?.trim()
        ? `<pre class="formula">${escapeHtml(sc.formulaOrCode.trim())}</pre>`
        : '';
      const altNote = sc.altNarration?.trim()
        ? `<p class="alt"><strong>${escapeHtml((sc.altLanguage ?? 'alt').toUpperCase())}:</strong> ${escapeHtml(sc.altNarration.trim())}</p>`
        : '';
      return `<article class="card">
        <div class="face front">
          <span class="badge">Card ${idx + 1}${sc.chapter ? ` · ${escapeHtml(sc.chapter)}` : ''}</span>
          <h2>${escapeHtml(front)}</h2>
          ${formula}
          <span class="hint">FRONT · Cut along dashed line</span>
        </div>
        <div class="face back">
          <span class="badge back-badge">Quick Revision</span>
          <p>${escapeHtml(back)}</p>
          ${altNote}
          <span class="hint">BACK · ~${Math.max(2, Math.round(sc.durationSeconds || 5))}s</span>
        </div>
      </article>`;
    })
    .join('\n');

  const revisionRows = scenes
    .map((sc, idx) => {
      const summary = (sc.narration?.trim() || sc.visualPrompt?.trim() || '').slice(0, 180);
      return `<li><strong>${idx + 1}. ${escapeHtml(sc.header || `Scene ${idx + 1}`)}:</strong> ${escapeHtml(summary)}</li>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)} — Flashcards & Quick Revision</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: "Noto Sans", "DejaVu Sans", system-ui, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 28px; }
    .wrap { max-width: 960px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 3px solid ${primary}; padding-bottom: 14px; margin-bottom: 24px; }
    .brand { font-size: 11px; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: ${primary}; }
    h1 { font-size: 24px; margin: 4px 0 0; }
    .print-btn { background: ${primary}; color: #fff; border: 0; border-radius: 8px; padding: 9px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: 1fr; gap: 14px; }
    .card { display: grid; grid-template-columns: 1fr 1fr; border: 1.5px dashed #94a3b8; border-radius: 12px; background: #fff; overflow: hidden; break-inside: avoid; }
    .face { padding: 16px 18px; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; min-height: 128px; }
    .front { border-right: 1.5px dashed #cbd5e1; background: #fffdf8; }
    .back { background: #ffffff; }
    .badge { align-self: flex-start; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 3px 8px; border-radius: 999px; background: ${accent}; color: #0f172a; }
    .back-badge { background: ${primary}; color: #fff; }
    .card h2 { font-size: 16px; margin: 2px 0; color: #0f172a; }
    .card p { font-size: 13px; line-height: 1.5; margin: 0; color: #334155; }
    .formula { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; margin: 2px 0; white-space: pre-wrap; }
    .alt { font-size: 12px; color: #475569; border-left: 3px solid ${accent}; padding-left: 8px; }
    .hint { font-size: 10px; letter-spacing: 0.06em; text-transform: uppercase; color: #94a3b8; }
    .sheet { margin-top: 28px; padding: 20px 24px; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; break-before: auto; }
    .sheet h2 { font-size: 18px; margin: 0 0 12px; color: ${primary}; }
    .sheet ol { margin: 0; padding-left: 20px; display: grid; gap: 8px; font-size: 13px; line-height: 1.5; }
    @media print { body { background: #fff; padding: 10mm; } .print-btn { display: none; } }
    @media (max-width: 640px) { .card { grid-template-columns: 1fr; } .front { border-right: 0; border-bottom: 1.5px dashed #cbd5e1; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <div class="brand">${escapeHtml(brand)} · Study Pack</div>
        <h1>${escapeHtml(safeTitle)} — Flashcards</h1>
      </div>
      <button type="button" class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </header>
    <section class="grid">${cards}</section>
    <section class="sheet">
      <h2>1-Page Quick Revision Sheet</h2>
      <ol>${revisionRows}</ol>
    </section>
  </div>
</body>
</html>`;
}



