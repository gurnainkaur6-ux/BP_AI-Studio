import type {
  AspectRatioCode,
  BackgroundMusicCode,
  CoreEngineMode,
  NarratorToneCode,
  ProjectSpec,
  StoryboardScene,
  TargetDurationSeconds,
  VoiceLanguageCode,
} from './visual-styles.ts';

export type ShowcaseCategory = 'All' | 'Whiteboard' | '2D Animated' | '3D Animated';

export interface ShowcaseSampleVideo {
  id: string;
  title: string;
  category: Exclude<ShowcaseCategory, 'All'>;
  description: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  coreEngineMode: CoreEngineMode;
  visualStyle: string;
  aspectRatio: AspectRatioCode;
  durationSeconds: TargetDurationSeconds;
  voiceLanguage: VoiceLanguageCode;
  backgroundMusic: BackgroundMusicCode;
  narratorTone: NarratorToneCode;
  scenes: StoryboardScene[];
  accentBg: string;
  accentFg: string;
}

export const SHOWCASE_SAMPLE_VIDEOS: ShowcaseSampleVideo[] = [
  {
    id: 'sample-digital-footprint',
    title: 'Lock Down Your Digital Footprint',
    category: 'Whiteboard',
    description: 'Hand-drawn cream sketch explainer on app permissions, 2FA, and passkeys.',
    engineType: 'whiteboard',
    coreEngineMode: 'sketch',
    visualStyle: 'sketch-whiteboard',
    aspectRatio: '16:9',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'soft_ambient',
    narratorTone: 'conversational',
    accentBg: 'from-[#f4ecd8] to-[#e9dcc0]',
    accentFg: 'text-stone-900',
    scenes: [
      {
        id: 'sf-1',
        header: 'OPENING APPS',
        narration: 'Every app you open leaves a trace of location, device, and usage data.',
        visualPrompt: 'Phone screen sending location pin signals',
        durationSeconds: 8,
      },
      {
        id: 'sf-2',
        header: 'SOCIAL ACCOUNTS',
        narration: 'Vacation photo tags instantly reveal when your home is empty.',
        visualPrompt: 'Camera photo with warning risk icon',
        durationSeconds: 7,
      },
      {
        id: 'sf-3',
        header: 'LOCK DOWN',
        narration: 'Turn on two-factor authentication and switch location access to while using.',
        visualPrompt: 'Shield lock protecting social inbox',
        durationSeconds: 8,
      },
      {
        id: 'sf-4',
        header: 'PASSWORD MANAGER',
        narration: 'Generate unique passwords once and sign in safely everywhere.',
        visualPrompt: 'Key vault icon with green check recap',
        durationSeconds: 7,
      },
    ],
  },
  {
    id: 'sample-newton-force',
    title: 'Force & Friction on a Slope',
    category: 'Whiteboard',
    description: 'Neon chalkboard physics diagram breaking down vector forces step by step.',
    engineType: 'manim',
    coreEngineMode: 'canvas',
    visualStyle: 'neon-chalkboard',
    aspectRatio: '16:9',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'tech_pulse',
    narratorTone: 'energetic',
    accentBg: 'from-[#0d1117] to-[#1b2434]',
    accentFg: 'text-amber-200',
    scenes: [
      {
        id: 'nf-1',
        header: 'FORCE VECTORS',
        narration: 'A bicycle moving up a slope fights gravity pulling straight downward.',
        visualPrompt: 'Code diagram showing force equation arrows',
        durationSeconds: 10,
      },
      {
        id: 'nf-2',
        header: 'FRICTION GRIP',
        narration: 'Tire friction pushes forward so the wheels do not slip backward.',
        visualPrompt: 'Chart comparing grip and speed',
        durationSeconds: 10,
      },
      {
        id: 'nf-3',
        header: 'QUICK RECAP',
        narration: 'Net force equals push minus gravity slope and drag combined.',
        visualPrompt: 'Checkmark summary formula',
        durationSeconds: 10,
      },
    ],
  },
  {
    id: 'sample-punjabi-2fa',
    title: '2FA On Karo (Hinglish Reel)',
    category: '2D Animated',
    description: 'Punchy 9:16 social tip tailored for Instagram Reels and YouTube Shorts.',
    engineType: 'topic',
    coreEngineMode: 'studio',
    visualStyle: 'kinetic-typography',
    aspectRatio: '9:16',
    durationSeconds: 30,
    voiceLanguage: 'pa_en',
    backgroundMusic: 'upbeat_corporate',
    narratorTone: 'energetic',
    accentBg: 'from-[#311b59] to-[#6d28d9]',
    accentFg: 'text-white',
    scenes: [
      {
        id: 'pa-1',
        header: 'STOP REUSING PASSWORDS',
        narration: 'Ek hi password har app te rakhna sab ton bada risk hai.',
        visualPrompt: 'Warning risk alert next to phone',
        durationSeconds: 10,
      },
      {
        id: 'pa-2',
        header: 'TURN ON 2FA NOW',
        narration: 'Settings vich jao, two-factor authentication activate karo.',
        visualPrompt: 'Lock down shield icon animation',
        durationSeconds: 10,
      },
      {
        id: 'pa-3',
        header: 'SHARE THIS TIP',
        narration: 'Apne friends naal share karo te account safe rakho.',
        visualPrompt: 'Users community heart icon',
        durationSeconds: 10,
      },
    ],
  },
  {
    id: 'sample-saas-explainer',
    title: 'How Cloud Sync Keeps Teams Aligned',
    category: '2D Animated',
    description: 'Modern flat-vector product overview for landing pages and onboarding.',
    engineType: 'topic',
    coreEngineMode: 'studio',
    visualStyle: 'flat-vector',
    aspectRatio: '16:9',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'upbeat_corporate',
    narratorTone: 'conversational',
    accentBg: 'from-[#0f2942] to-[#1e5f8f]',
    accentFg: 'text-sky-100',
    scenes: [
      {
        id: 'cs-1',
        header: 'ONE CLOUD WORKSPACE',
        narration: 'Upload scripts, slides, and voice clips into one shared workspace.',
        visualPrompt: 'Cloud upload storage sync icon',
        durationSeconds: 10,
      },
      {
        id: 'cs-2',
        header: 'TEAM REVIEW',
        narration: 'Teammates leave timestamped feedback right inside the watch view.',
        visualPrompt: 'Users reviewing timeline chart',
        durationSeconds: 10,
      },
      {
        id: 'cs-3',
        header: 'LAUNCH FASTER',
        narration: 'Approve scenes, export your video, and publish on schedule.',
        visualPrompt: 'Rocket launch star highlight',
        durationSeconds: 10,
      },
    ],
  },
  {
    id: 'sample-study-habits',
    title: '3 Study Habits That Double Recall',
    category: '2D Animated',
    description: 'Warm study lesson paced for classrooms, LinkedIn, and short explainers.',
    engineType: 'whiteboard',
    coreEngineMode: 'canvas',
    visualStyle: 'paper-cutout',
    aspectRatio: '1:1',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'lofi_study',
    narratorTone: 'calm',
    accentBg: 'from-[#1f3a31] to-[#2e6351]',
    accentFg: 'text-emerald-100',
    scenes: [
      {
        id: 'sh-1',
        header: 'ACTIVE RECALL',
        narration: 'Close the book and explain the idea aloud in your own words.',
        visualPrompt: 'Book and brain memory idea icon',
        durationSeconds: 10,
      },
      {
        id: 'sh-2',
        header: 'SPACED INTERVALS',
        narration: 'Review notes after one day, three days, and one week.',
        visualPrompt: 'Clock time habit schedule icon',
        durationSeconds: 10,
      },
      {
        id: 'sh-3',
        header: 'TEACH SOMEONE',
        narration: 'Short five-minute explainers turn passive reading into mastery.',
        visualPrompt: 'Mic speaking star recap',
        durationSeconds: 10,
      },
    ],
  },
  {
    id: 'sample-story-wifi',
    title: 'The Free Airport Wi-Fi Trap',
    category: '3D Animated',
    description: 'Isometric storytelling mini-clip explaining public hotspot risks.',
    engineType: 'topic',
    coreEngineMode: 'studio',
    visualStyle: 'isometric-25d',
    aspectRatio: '16:9',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'doc_piano',
    narratorTone: 'calm',
    accentBg: 'from-[#281e3b] to-[#4c326e]',
    accentFg: 'text-purple-100',
    scenes: [
      {
        id: 'wf-1',
        header: 'FREE HOTSPOT',
        narration: 'Connecting to an open airport Wi-Fi looks harmless while waiting to board.',
        visualPrompt: 'Wi-Fi signal globe travel pin',
        durationSeconds: 10,
      },
      {
        id: 'wf-2',
        header: 'BANKING RISK',
        narration: 'Unencrypted networks expose logins, inbox tokens, and banking sessions.',
        visualPrompt: 'Money coin warning threat alert',
        durationSeconds: 10,
      },
      {
        id: 'wf-3',
        header: 'USE A VPN',
        narration: 'Switch to cellular data or an encrypted tunnel before signing in.',
        visualPrompt: 'Shield lock safe checkmark',
        durationSeconds: 10,
      },
    ],
  },
];

export interface StarterTemplate {
  id: string;
  label: string;
  formatTag: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  coreEngineMode: CoreEngineMode;
  visualStyle: string;
  aspectRatio: AspectRatioCode;
  durationSeconds: TargetDurationSeconds;
  voiceLanguage: VoiceLanguageCode;
  backgroundMusic: BackgroundMusicCode;
  narratorTone: NarratorToneCode;
  titleTemplate: string;
  promptTemplate: string;
  playlistName: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'tpl-reel-tip',
    label: 'Quick Reel Tip',
    formatTag: '9:16 · 30s',
    engineType: 'topic',
    coreEngineMode: 'studio',
    visualStyle: 'kinetic-typography',
    aspectRatio: '9:16',
    durationSeconds: 30,
    voiceLanguage: 'en',
    backgroundMusic: 'upbeat_corporate',
    narratorTone: 'energetic',
    titleTemplate: '30-Second Security Tip',
    promptTemplate:
      'Hook: One setting most people forget to turn on.\n\nPoint 1: Open Settings and lock down app permissions.\n\nPoint 2: Enable 2FA with an authenticator app.\n\nCTA: Save this Reel and share it with one friend.',
    playlistName: 'Reels & Shorts',
  },
  {
    id: 'tpl-youtube-explainer',
    label: 'YouTube Explainer',
    formatTag: '16:9 · 2m',
    engineType: 'whiteboard',
    coreEngineMode: 'sketch',
    visualStyle: 'sketch-whiteboard',
    aspectRatio: '16:9',
    durationSeconds: 120,
    voiceLanguage: 'en',
    backgroundMusic: 'soft_ambient',
    narratorTone: 'conversational',
    titleTemplate: 'Complete Topic Explainer',
    promptTemplate:
      'Intro: Why this topic matters right now.\n\nProblem: The common mistake people make every day.\n\nSolution: Walk through 3 clear steps with simple examples.\n\nRecap: One action checklist viewers can complete today.',
    playlistName: 'YouTube Lessons',
  },
  {
    id: 'tpl-classroom-lesson',
    label: 'Classroom Lesson',
    formatTag: '16:9 · 5m',
    engineType: 'whiteboard',
    coreEngineMode: 'canvas',
    visualStyle: 'flat-vector',
    aspectRatio: '16:9',
    durationSeconds: 300,
    voiceLanguage: 'en',
    backgroundMusic: 'lofi_study',
    narratorTone: 'calm',
    titleTemplate: 'Chapter Lesson Walkthrough',
    promptTemplate:
      'Learning Goal: Define the core concept clearly.\n\nVisual Example: Show a real-world analogy students recognize.\n\nPractice Question: Pause and invite students to solve.\n\nSummary: Three bullet takeaways for exam review.',
    playlistName: 'Classroom Series',
  },
  {
    id: 'tpl-linkedin-square',
    label: 'LinkedIn Square',
    formatTag: '1:1 · 60s',
    engineType: 'topic',
    coreEngineMode: 'studio',
    visualStyle: 'data-infographic',
    aspectRatio: '1:1',
    durationSeconds: 60,
    voiceLanguage: 'en',
    backgroundMusic: 'tech_pulse',
    narratorTone: 'conversational',
    titleTemplate: 'Industry Insight Breakdown',
    promptTemplate:
      'Insight: The shift leaders should watch this quarter.\n\nMetric: Compare before and after workflow speed.\n\nTakeaway: Three practical moves for small teams.',
    playlistName: 'LinkedIn Posts',
  },
  {
    id: 'tpl-hinglish-explainer',
    label: 'Punjabi / Hinglish',
    formatTag: '9:16 · 60s',
    engineType: 'whiteboard',
    coreEngineMode: 'sketch',
    visualStyle: 'sketch-whiteboard',
    aspectRatio: '9:16',
    durationSeconds: 60,
    voiceLanguage: 'pa_en',
    backgroundMusic: 'upbeat_corporate',
    narratorTone: 'energetic',
    titleTemplate: 'Digital Safety Hinglish Guide',
    promptTemplate:
      'Intro: Apna digital footprint kive safe rakhiye?\n\nTip 1: Public Wi-Fi te banking apps avoid karo.\n\nTip 2: Har account layi unique password te 2FA on karo.\n\nOutro: Video nu save karo te family naal share karo.',
    playlistName: 'Punjabi & Hinglish',
  },
  {
    id: 'tpl-math-code',
    label: 'Math & Code Breakdown',
    formatTag: '16:9 · 2m',
    engineType: 'manim',
    coreEngineMode: 'canvas',
    visualStyle: 'neon-chalkboard',
    aspectRatio: '16:9',
    durationSeconds: 120,
    voiceLanguage: 'en',
    backgroundMusic: 'doc_piano',
    narratorTone: 'calm',
    titleTemplate: 'Algorithm Visual Proof',
    promptTemplate:
      'Concept: State the input, output, and intuition.\n\nStep-by-step: Trace the core formula on a simple example.\n\nComplexity: Compare speed as input size grows.\n\nSummary: When to choose this approach in real code.',
    playlistName: 'Math & Code',
  },
  {
    id: 'tpl-kids-science-story',
    label: 'Kids Story Lesson (K–5)',
    formatTag: '16:9 · 5m',
    engineType: 'whiteboard',
    coreEngineMode: 'sketch',
    visualStyle: 'sketch-whiteboard',
    aspectRatio: '16:9',
    durationSeconds: 300,
    voiceLanguage: 'en',
    backgroundMusic: 'soft_ambient',
    narratorTone: 'energetic',
    titleTemplate: 'How Plants Make Food (Kids Story)',
    promptTemplate:
      '# Chapter 1: Meet Sunny the Leaf\nIntro: Imagine every green leaf is a tiny solar kitchen that cooks food using sunlight, air, and water.\n\n# Chapter 2: The Water Cycle\nProcess: Roots drink water -> stems carry it up -> leaves catch carbon dioxide (CO2) from the air.\n\n# Chapter 3: Formula Magic\nFormula: CO2 + H2O + Sunlight -> Glucose + Oxygen (O2).\n\n# Chapter 4: Fun Quiz\nQuiz: Which gas do plants release for us to breathe? Option A: Oxygen, Option B: Nitrogen, Option C: Carbon dioxide, Option D: Helium.',
    playlistName: 'Kids Learning Series',
  },
  {
    id: 'tpl-sst-oneshot',
    label: 'SST One-Shot (15m Board Prep)',
    formatTag: '16:9 · 15m',
    engineType: 'whiteboard',
    coreEngineMode: 'studio',
    visualStyle: 'data-infographic',
    aspectRatio: '16:9',
    durationSeconds: 900,
    voiceLanguage: 'en',
    backgroundMusic: 'lofi_study',
    narratorTone: 'calm',
    titleTemplate: 'Class 10 Manufacturing Industries One-Shot',
    promptTemplate:
      '# Chapter 1: Why Manufacturing Matters\nOverview: Manufacturing turns raw materials into higher-value goods and drives jobs, exports, and GDP growth.\n\n# Chapter 2: Classification Timeline\nTimeline: Agro-based (cotton, jute, sugar) vs Mineral-based (iron, steel, cement) industries from 1854 to today.\n\n# Chapter 3: Industrial Flow\nProcess: Raw material -> Transport -> Factory power -> Finished goods -> Market distribution.\n\n# Chapter 4: Pollution & Fixes\nCompare: Air, water, and thermal pollution vs wastewater recycling, scrubbers, and clean energy.\n\n# Chapter 5: Board Exam PYQ\nQuiz: Which city is called the Cottonopolis of India? Option A: Mumbai, Option B: Kanpur, Option C: Jaipur, Option D: Bhopal.',
    playlistName: 'Board Exam One-Shots',
  },
  {
    id: 'tpl-econ-deepdive',
    label: 'Economics Explainer (15m)',
    formatTag: '16:9 · 15m',
    engineType: 'topic',
    coreEngineMode: 'canvas',
    visualStyle: 'flat-vector',
    aspectRatio: '16:9',
    durationSeconds: 900,
    voiceLanguage: 'en',
    backgroundMusic: 'doc_piano',
    narratorTone: 'conversational',
    titleTemplate: 'Supply, Demand & Money Explained',
    promptTemplate:
      '# Chapter 1: Incentives Rule Markets\nHook: Every price you see is a tug-of-war between buyers who want more for less and sellers who want higher margins.\n\n# Chapter 2: Supply & Demand Chart\nChart: When demand rises faster than supply, prices climb until market equilibrium resets.\n\n# Chapter 3: Inflation & Purchasing Power\nFormula: Real Income = Nominal Income - Inflation Rate (%).\n\n# Chapter 4: Smart Decisions\nQuiz: If interest rates rise sharply, what usually happens to borrowing? Option A: It slows down, Option B: It doubles, Option C: Prices freeze, Option D: Nothing changes.',
    playlistName: 'Economics & Finance',
  },
  {
    id: 'tpl-tech-career-course',
    label: 'Tech & Skills Module (20m)',
    formatTag: '16:9 · 20m',
    engineType: 'manim',
    coreEngineMode: 'studio',
    visualStyle: 'neon-chalkboard',
    aspectRatio: '16:9',
    durationSeconds: 1200,
    voiceLanguage: 'en',
    backgroundMusic: 'tech_pulse',
    narratorTone: 'conversational',
    titleTemplate: 'Python & Problem Solving Crash Course',
    promptTemplate:
      '# Chapter 1: Course Roadmap\nRoadmap: From beginner syntax to writing clean functions, debugging errors, and acing technical interviews.\n\n# Chapter 2: First Python Function\nCode: def greet(name): return f"Welcome, {name}!" — always test edge cases early.\n\n# Chapter 3: How Data Flows\nProcess: Input validation -> Core algorithm -> Clean output -> Automated tests.\n\n# Chapter 4: Career Readiness\nQuiz: Which habit helps most in code reviews? Option A: Clear small commits, Option B: Huge untested PRs, Option C: Skipping logs, Option D: Hardcoded secrets.',
    playlistName: 'Tech & Career Courses',
  },
];

export interface WorkspaceTemplateRecord {
  id: string;
  name: string;
  engineType: 'topic' | 'whiteboard' | 'manim' | 'trim';
  specJson: Partial<ProjectSpec>;
  createdAt: string;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadSeconds(text: string, wordsPerMinute = 145): number {
  const words = countWords(text);
  if (words === 0) return 0;
  return Math.max(2, Math.round((words / wordsPerMinute) * 60));
}

function parseSrtTimeToSeconds(raw: string): number {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!m) return 0;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const sec = Number(m[3]);
  const ms = Number((m[4] ?? '0').padEnd(3, '0'));
  return h * 3600 + min * 60 + sec + ms / 1000;
}

function deriveHeaderFromLine(text: string, idx: number): string {
  const cleaned = text
    .replace(/[^a-zA-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join(' ')
    .toUpperCase();
  return cleaned ? cleaned.slice(0, 32) : `SCENE ${idx + 1}`;
}

export function parseScriptOrSrtToScenes(
  rawInput: string,
  maxScenes = 60,
): StoryboardScene[] {
  const normalized = rawInput.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // Detect SRT timestamp blocks
  const hasSrt = /\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/.test(
    normalized,
  );
  if (hasSrt) {
    const blocks = normalized.split(/\n{2,}/);
    const parsed: StoryboardScene[] = [];
    for (const block of blocks) {
      if (parsed.length >= maxScenes) break;
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx < 0) continue;
      const timeLine = lines[timeLineIdx] ?? '';
      const [startStr = '00:00:00,000', endStr = '00:00:05,000'] = timeLine.split('-->');
      const startSec = parseSrtTimeToSeconds(startStr);
      const endSec = parseSrtTimeToSeconds(endStr);
      const text = lines
        .slice(timeLineIdx + 1)
        .join(' ')
        .trim();
      if (!text) continue;
      const dur = Math.max(3, Math.min(180, Math.round(endSec - startSec) || estimateReadSeconds(text)));
      parsed.push({
        id: `srt-${parsed.length + 1}`,
        header: deriveHeaderFromLine(text, parsed.length),
        narration: text.slice(0, 500),
        visualPrompt: `Illustrated visual for ${deriveHeaderFromLine(text, parsed.length).toLowerCase()}`,
        durationSeconds: dur,
      });
    }
    if (parsed.length > 0) return parsed;
  }

  // Fallback: split by blank lines or single lines when multi-line script
  const paragraphs = normalized.includes('\n\n')
    ? normalized.split(/\n{2,}/)
    : normalized.split('\n');
  const scenes: StoryboardScene[] = [];
  for (const para of paragraphs) {
    if (scenes.length >= maxScenes) break;
    const trimmed = para.trim();
    if (!trimmed) continue;
    const colonMatch = trimmed.match(/^([A-Za-z0-9 &/_-]{2,30}):\s*(.+)$/);
    const header = colonMatch
      ? (colonMatch[1] ?? '').trim().toUpperCase().slice(0, 32)
      : deriveHeaderFromLine(trimmed, scenes.length);
    const body = (colonMatch ? (colonMatch[2] ?? '').trim() : trimmed).slice(0, 500);
    if (!body) continue;
    scenes.push({
      id: `imp-${scenes.length + 1}`,
      header,
      narration: body,
      visualPrompt: `Hand-drawn visual representing ${header.toLowerCase()}`,
      durationSeconds: Math.max(4, Math.min(120, estimateReadSeconds(body))),
    });
  }
  return scenes;
}
