import { spawn } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const SANDBOX_LIMITS = {
  maxDocumentBytes: 512 * 1024, // 512 KB max text/markdown lecture brief
  maxDocumentLines: 5000,
  maxScenes: 60,
  maxDurationSeconds: 1800,
  defaultTimeoutSeconds: 600,
  maxTimeoutSeconds: 1200,
  maxStderrBytes: 16 * 1024,
} as const;

export const NON_RETRYABLE_ERROR_CODES = new Set<string>([
  'VALIDATION_ERROR',
  'UNSAFE_INPUT',
  'QUOTA_EXCEEDED',
  'KILL_SWITCH',
  'UNSUPPORTED_ENGINE',
]);

export function computeRetryBackoffMs(attemptCount: number, randomValue: number = Math.random()): number {
  const safeAttempt = Math.max(1, Math.min(attemptCount, 6));
  const baseMs = 5_000 * 2 ** (safeAttempt - 1); // 5s, 10s, 20s, 40s...
  const cappedMs = Math.min(baseMs, 300_000); // max 5 min
  const jitter = Math.floor(Math.max(0, Math.min(1, randomValue)) * 0.25 * cappedMs);
  return cappedMs + jitter;
}

export function shouldDeadLetter(attemptCount: number, maxAttempts: number, errorCode: string): boolean {
  if (NON_RETRYABLE_ERROR_CODES.has(errorCode)) {
    return true;
  }
  return attemptCount >= maxAttempts;
}

export function resolveJobPath(jobDir: string, relativeName: string): string {
  const resolvedRoot = path.resolve(jobDir);
  const resolvedTarget = path.resolve(resolvedRoot, relativeName);
  if (!resolvedTarget.startsWith(resolvedRoot + path.sep)) {
    throw new Error('Unsafe path traversal outside job sandbox rejected.');
  }
  return resolvedTarget;
}

export async function withJobSandboxDir<T>(
  jobId: string,
  fn: (jobDir: string) => Promise<T>,
): Promise<T> {
  if (!/^[0-9a-f-]{8,64}$/i.test(jobId)) {
    throw new Error('Invalid job identifier for sandbox directory.');
  }
  const jobDir = await fs.mkdtemp(path.join(os.tmpdir(), `bp-job-${jobId}-`));
  try {
    return await fn(jobDir);
  } finally {
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
  }
}

export interface ParsedScene {
  index: number;
  heading: string;
  body: string;
  estimatedSeconds: number;
}

/**
 * Sandboxed plain-text / markdown document parser.
 * Rejects binary data, strips control characters, and caps total size, lines, and scenes.
 */
export function parseDocumentSandboxed(raw: Buffer | string): ParsedScene[] {
  const buffer = typeof raw === 'string' ? Buffer.from(raw, 'utf8') : raw;
  if (buffer.byteLength === 0) {
    throw new Error('Document is empty.');
  }
  if (buffer.byteLength > SANDBOX_LIMITS.maxDocumentBytes) {
    throw new Error(`Document exceeds ${SANDBOX_LIMITS.maxDocumentBytes} byte limit.`);
  }
  // Reject null bytes (typical of binary files disguised as text)
  if (buffer.includes(0)) {
    throw new Error('Binary content rejected by document parser.');
  }

  const text = buffer
    .toString('utf8')
    .replace(/\r\n/g, '\n')
    // Strip ASCII control characters except tab and newline
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');

  const lines = text.split('\n').slice(0, SANDBOX_LIMITS.maxDocumentLines);
  const paragraphs = lines
    .join('\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .slice(0, SANDBOX_LIMITS.maxScenes);

  if (paragraphs.length === 0) {
    throw new Error('Document contains no readable scenes.');
  }

  return paragraphs.map((block, idx) => {
    const firstLine = block.split('\n')[0] ?? '';
    const heading = firstLine.replace(/^#+\s*/, '').slice(0, 80) || `Scene ${idx + 1}`;
    const body = block.slice(0, 600);
    const wordCount = body.split(/\s+/).filter(Boolean).length;
    const estimatedSeconds = Math.max(3, Math.min(20, Math.ceil(wordCount / 2.5)));
    return {
      index: idx + 1,
      heading,
      body,
      estimatedSeconds,
    };
  });
}

const FORBIDDEN_MANIM_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\bimport\s+(os|sys|subprocess|socket|urllib|http|requests|shutil|pathlib|ctypes|pickle|tempfile)\b/i, reason: 'Blocked system or network import.' },
  { pattern: /\bfrom\s+(os|sys|subprocess|socket|urllib|http|requests|shutil|pathlib|ctypes|pickle|tempfile)\s+import\b/i, reason: 'Blocked system or network import.' },
  { pattern: /\b(__import__|eval|exec|compile|open|getattr|setattr|delattr|globals|locals)\s*\(/i, reason: 'Blocked dynamic execution or file builtin.' },
  { pattern: /\bos\.system|\bsubprocess\./i, reason: 'Blocked process execution call.' },
];

export function validateManimScriptSafety(code: string): { safe: boolean; reason?: string } {
  if (code.length > 16_000) {
    return { safe: false, reason: 'Manim script exceeds 16 KB limit.' };
  }
  for (const rule of FORBIDDEN_MANIM_PATTERNS) {
    if (rule.pattern.test(code)) {
      return { safe: false, reason: rule.reason };
    }
  }
  return { safe: true };
}

export function buildSandboxedFfmpegTrimArgs(input: {
  jobDir: string;
  inputFilename: string;
  outputFilename: string;
  startSeconds?: number;
  durationSeconds?: number;
}): string[] {
  const inputPath = resolveJobPath(input.jobDir, input.inputFilename);
  const outputPath = resolveJobPath(input.jobDir, input.outputFilename);

  const args: string[] = [
    '-hide_banner',
    '-nostdin',
    '-loglevel',
    'error',
    '-protocol_whitelist',
    'file',
    '-y',
  ];

  if (typeof input.startSeconds === 'number' && input.startSeconds > 0) {
    args.push('-ss', String(Math.min(input.startSeconds, 3600)));
  }

  args.push('-i', inputPath);

  if (typeof input.durationSeconds === 'number' && input.durationSeconds > 0) {
    args.push('-t', String(Math.min(input.durationSeconds, SANDBOX_LIMITS.maxDurationSeconds)));
  }

  // Stream copy matches lossless cut behavior without bundling GPL LosslessCut.
  args.push('-c', 'copy', '-movflags', '+faststart', outputPath);
  return args;
}

export function buildSandboxedFfmpegPlaceholderArgs(input: {
  jobDir: string;
  outputFilename: string;
  durationSeconds: number;
  hexColor?: string;
}): string[] {
  const outputPath = resolveJobPath(input.jobDir, input.outputFilename);
  const safeDuration = Math.max(1, Math.min(input.durationSeconds, 15));
  const color = input.hexColor && /^#[0-9a-f]{6}$/i.test(input.hexColor)
    ? `0x${input.hexColor.slice(1)}`
    : '0x1c1917';

  return [
    '-hide_banner',
    '-nostdin',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    `color=c=${color}:s=1280x720:r=24:d=${safeDuration}`,
    '-f',
    'lavfi',
    '-i',
    `anullsrc=r=44100:cl=stereo:d=${safeDuration}`,
    '-shortest',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    outputPath,
  ];
}

export interface StyledSceneSlide {
  header: string;
  narration: string;
  visualPrompt: string;
  durationSeconds: number;
  chapter?: string;
  layout?: string;
  formulaOrCode?: string;
  quizOptions?: string[];
  quizAnswer?: string;
  imagePath?: string;
  audioPath?: string;
}

interface RenderPalette {
  bg: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  subBg: string;
}

const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const FONT_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const FONT_MONO_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf';
const FONT_MONO_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf';

const SCRIPT_FONT_CANDIDATES: Array<{
  pattern: RegExp;
  bold: string;
  regular: string;
}> = [
  {
    pattern: /[\u0900-\u097F]/, // Devanagari (Hindi, Marathi, Sanskrit, Nepali)
    bold: '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf',
  },
  {
    pattern: /[\u0A00-\u0A7F]/, // Gurmukhi (Punjabi)
    bold: '/usr/share/fonts/truetype/noto/NotoSansGurmukhi-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansGurmukhi-Regular.ttf',
  },
  {
    pattern: /[\u0980-\u09FF]/, // Bengali / Assamese
    bold: '/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf',
  },
  {
    pattern: /[\u0A80-\u0AFF]/, // Gujarati
    bold: '/usr/share/fonts/truetype/noto/NotoSansGujarati-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansGujarati-Regular.ttf',
  },
  {
    pattern: /[\u0B80-\u0BFF]/, // Tamil
    bold: '/usr/share/fonts/truetype/noto/NotoSansTamil-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansTamil-Regular.ttf',
  },
  {
    pattern: /[\u0C00-\u0C7F]/, // Telugu
    bold: '/usr/share/fonts/truetype/noto/NotoSansTelugu-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansTelugu-Regular.ttf',
  },
  {
    pattern: /[\u0C80-\u0CFF]/, // Kannada
    bold: '/usr/share/fonts/truetype/noto/NotoSansKannada-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansKannada-Regular.ttf',
  },
  {
    pattern: /[\u0D00-\u0D7F]/, // Malayalam
    bold: '/usr/share/fonts/truetype/noto/NotoSansMalayalam-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansMalayalam-Regular.ttf',
  },
  {
    pattern: /[\u0B00-\u0B7F]/, // Oriya / Odia
    bold: '/usr/share/fonts/truetype/noto/NotoSansOriya-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansOriya-Regular.ttf',
  },
  {
    pattern: /[\u0600-\u06FF]/, // Arabic / Urdu / Persian
    bold: '/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf',
    regular: '/usr/share/fonts/truetype/noto/NotoSansArabic-Regular.ttf',
  },
];

const EXISTING_FONTS = new Set<string>();
for (const p of [
  FONT_BOLD,
  FONT_REGULAR,
  FONT_MONO_BOLD,
  FONT_MONO_REGULAR,
  ...SCRIPT_FONT_CANDIDATES.flatMap((c) => [c.bold, c.regular]),
]) {
  try {
    if (fsSync.existsSync(p)) EXISTING_FONTS.add(p);
  } catch {
    // Ignore inaccessible paths
  }
}

const ASS_SCRIPT_FONT_FAMILIES: Array<{ pattern: RegExp; family: string }> = [
  { pattern: /[\u0900-\u097F]/, family: 'Noto Sans Devanagari' },
  { pattern: /[\u0A00-\u0A7F]/, family: 'Noto Sans Gurmukhi' },
  { pattern: /[\u0980-\u09FF]/, family: 'Noto Sans Bengali' },
  { pattern: /[\u0A80-\u0AFF]/, family: 'Noto Sans Gujarati' },
  { pattern: /[\u0B80-\u0BFF]/, family: 'Noto Sans Tamil' },
  { pattern: /[\u0C00-\u0C7F]/, family: 'Noto Sans Telugu' },
  { pattern: /[\u0C80-\u0CFF]/, family: 'Noto Sans Kannada' },
  { pattern: /[\u0D00-\u0D7F]/, family: 'Noto Sans Malayalam' },
  { pattern: /[\u0B00-\u0B7F]/, family: 'Noto Sans Oriya' },
  { pattern: /[\u0600-\u06FF]/, family: 'Noto Sans Arabic' },
];

const COMPLEX_SCRIPT_REGEX = /[\u0600-\u06FF\u0900-\u0D7F]/;

export function hasComplexScript(text: string): boolean {
  return COMPLEX_SCRIPT_REGEX.test(text);
}

export function pickAssFontName(text: string, mono = false): string {
  for (const entry of ASS_SCRIPT_FONT_FAMILIES) {
    if (entry.pattern.test(text)) return entry.family;
  }
  return mono ? 'DejaVu Sans Mono' : 'DejaVu Sans';
}

export function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

function ffmpegHexToAssColor(hex: string): string {
  const clean = hex.trim().replace(/^0x/i, '').replace(/^#/, '').split('@')[0] ?? 'ffffff';
  const normalized = clean.length === 6 ? clean : 'ffffff';
  const r = normalized.slice(0, 2);
  const g = normalized.slice(2, 4);
  const b = normalized.slice(4, 6);
  return `&H00${b}${g}${r}&`.toUpperCase();
}

function formatAssTime(sec: number): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function buildAssHeader(w: number, h: number): string {
  return [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${w}`,
    `PlayResY: ${h}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    'Style: Base,DejaVu Sans,28,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ].join('\n');
}

interface AssCollector {
  w: number;
  h: number;
  dur: number;
  events: string[];
  add: (opts: {
    text: string;
    x: number;
    y: number;
    fontSize: number;
    color: string;
    bold?: boolean;
    mono?: boolean;
    align?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    start?: number;
    end?: number;
  }) => void;
  hasEvents: () => boolean;
  toFileContent: () => string;
}

function createAssCollector(w: number, h: number, dur: number): AssCollector {
  const events: string[] = [];
  return {
    w,
    h,
    dur,
    events,
    add({ text, x, y, fontSize, color, bold = true, mono = false, align = 7, start = 0, end = dur }) {
      const font = pickAssFontName(text, mono);
      const assColor = ffmpegHexToAssColor(color);
      // libass interprets \fs against the font's full ascent+descent box, which looks ~24% smaller than FreeType drawtext px size.
      const scaledFs = Math.round(fontSize * 1.32);
      const tags = `{\\an${align}\\pos(${Math.round(x)},${Math.round(y)})\\fn${font}\\fs${scaledFs}\\b${bold ? 1 : 0}\\1c${assColor}\\bord0\\shad0}`;
      events.push(
        `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},Base,,0,0,0,,${tags}${escapeAssText(text)}`,
      );
    },
    hasEvents: () => events.length > 0,
    toFileContent: () => `${buildAssHeader(w, h)}\n${events.join('\n')}\n`,
  };
}

export function pickFontForText(text: string, bold = true, mono = false): string {
  for (const cand of SCRIPT_FONT_CANDIDATES) {
    if (cand.pattern.test(text)) {
      const preferred = bold ? cand.bold : cand.regular;
      if (EXISTING_FONTS.has(preferred)) return preferred;
      if (EXISTING_FONTS.has(cand.regular)) return cand.regular;
    }
  }
  if (mono) {
    const preferred = bold ? FONT_MONO_BOLD : FONT_MONO_REGULAR;
    if (EXISTING_FONTS.has(preferred)) return preferred;
  }
  return bold ? FONT_BOLD : FONT_REGULAR;
}

function getRenderPalette(visualStyle?: string, colorMode?: string): RenderPalette {
  if (colorMode === 'bw') {
    return {
      bg: '0xf8f8f6',
      card: '0xffffff',
      ink: '0x111111',
      muted: '0x555555',
      accent: '0x111111',
      subBg: '0x1c1917@0.90',
    };
  }
  switch (visualStyle) {
    case 'neon-chalkboard':
      return {
        bg: '0x0f172a',
        card: '0x162136',
        ink: '0xf8fafc',
        muted: '0x94a3b8',
        accent: '0x38bdf8',
        subBg: '0x020617@0.90',
      };
    case 'comic-novel':
      return {
        bg: '0xfef9c3',
        card: '0xffffff',
        ink: '0x18181b',
        muted: '0x52525b',
        accent: '0xef4444',
        subBg: '0x18181b@0.90',
      };
    case 'kinetic-typography':
      return {
        bg: '0x18181b',
        card: '0x27272a',
        ink: '0xfafafa',
        muted: '0xa1a1aa',
        accent: '0xa855f7',
        subBg: '0x09090b@0.92',
      };
    case 'flat-vector':
    case 'isometric-25d':
    case 'data-infographic':
      return {
        bg: '0xeef2ff',
        card: '0xffffff',
        ink: '0x1e1b4b',
        muted: '0x475569',
        accent: '0x4f46e5',
        subBg: '0x1e1b4b@0.92',
      };
    case 'paper-cutout':
      return {
        bg: '0xecfdf5',
        card: '0xffffff',
        ink: '0x064e3b',
        muted: '0x047857',
        accent: '0x10b981',
        subBg: '0x064e3b@0.92',
      };
    default:
      return {
        bg: '0xf7f1e3',
        card: '0xfffdf7',
        ink: '0x1c1917',
        muted: '0x57534e',
        accent: '0xb45309',
        subBg: '0x1c1917@0.90',
      };
  }
}

export function normalizeSymbolsForFfmpeg(raw: string): string {
  return raw
    .replace(/→|➜|⇒/g, ' -> ')
    .replace(/←|⇐/g, ' <- ')
    .replace(/↔|⇔/g, ' <-> ')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/≠/g, '!=')
    .replace(/≈/g, '~')
    .replace(/×/g, ' x ')
    .replace(/÷/g, ' / ')
    .replace(/±/g, '+/-')
    .replace(/°/g, ' deg ')
    .replace(/₹/g, 'Rs. ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/₀/g, '0').replace(/₁/g, '1').replace(/₂/g, '2').replace(/₃/g, '3').replace(/₄/g, '4')
    .replace(/₅/g, '5').replace(/₆/g, '6').replace(/₇/g, '7').replace(/₈/g, '8').replace(/₉/g, '9')
    .replace(/π/g, 'pi').replace(/Δ/g, 'Delta ').replace(/α/g, 'alpha ').replace(/β/g, 'beta ')
    .replace(/θ/g, 'theta ').replace(/∑/g, 'SUM ').replace(/√/g, 'sqrt').replace(/∫/g, 'INT ')
    .replace(/∞/g, 'infinity').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    // Strip ASCII control characters and emoji/unmapped symbols while preserving Indic, Arabic, Latin & CJK text
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[^\p{L}\p{M}\p{N}\p{P}\p{Zs}+\-=<>/|^~%$@#&*()[\]{}:;.,!?'"\\]/gu, '');
}

function wrapTextLinesForSlide(raw: string, maxChars: number, maxLines: number): string[] {
  const words = normalizeSymbolsForFfmpeg(raw.replace(/[\r\n\t]+/g, ' '))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return [' '];
  const lines: string[] = [];
  let current = '';
  let truncated = false;
  for (let wi = 0; wi < words.length; wi++) {
    const word = words[wi]!;
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  if (truncated && lines.length > 0) {
    const last = lines[lines.length - 1]!.replace(/[,;:\-–(]+$/, '').trim();
    lines[lines.length - 1] = last.length + 3 <= maxChars ? `${last}...` : `${last.slice(0, Math.max(1, maxChars - 3))}...`;
  }
  return lines.length > 0 ? lines : [' '];
}

function wrapTextForSlide(raw: string, maxChars: number, maxLines: number): string {
  return wrapTextLinesForSlide(raw, maxChars, maxLines).join('\n') || ' ';
}

function formatMetaTitle(rawTitle: string, maxChars: number): string {
  const cleaned = normalizeSymbolsForFfmpeg(rawTitle.replace(/[\r\n\t]+/g, ' '))
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .trim()
    .toUpperCase();
  const base = cleaned || 'VIDEO REEL';
  if (base.length <= maxChars) return base;
  return wrapTextLinesForSlide(base, maxChars, 1)[0] ?? base.slice(0, maxChars);
}

function escapeFfmpegPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:');
}

function resolveSlideLayout(scene: StyledSceneSlide): string {
  const explicit = scene.layout?.trim();
  if (explicit && explicit !== 'auto') return explicit;
  const text = `${scene.header} ${scene.narration} ${scene.visualPrompt}`.toLowerCase();
  if (scene.quizOptions && scene.quizOptions.length > 0) return 'quiz_card';
  if (/\b(mcq|quiz|question|option a|answer:)\b/.test(text)) return 'quiz_card';
  if (/\b(def |function |const |import |select |print\(|console\.log|return )\b/.test(text)) return 'code_block';
  if (scene.formulaOrCode && /(=|\^|sqrt|int |sum |h2o|co2|delta)/i.test(scene.formulaOrCode)) return 'formula';
  if (/(=|\^|sqrt|∫|∑|h2o|co2|formula|equation|theorem)/.test(text)) return 'formula';
  if (/\b(18\d\d|19\d\d|20\d\d|century|timeline|era|revolution|history)\b/.test(text)) return 'timeline';
  if (/\b(supply|demand|gdp|inflation|%|growth|chart|graph|revenue|price)\b/.test(text)) return 'chart';
  if (/\b(cycle|process|workflow|step 1|->|→|input|output|flow)\b/.test(text)) return 'flowchart';
  return 'story';
}

async function buildDiagramCardFilters(opts: {
  jobDir: string;
  sceneIdx: number;
  layout: string;
  scene: StyledSceneSlide;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  darkBg?: boolean;
  ass: AssCollector;
}): Promise<string[] | null> {
  const { jobDir, sceneIdx, layout, scene, x, y, w, h, accent, ass } = opts;
  if (layout === 'story') return null;

  const filters: string[] = [];
  const prefix = `dg-${sceneIdx}`;
  const writeTxt = async (name: string, content: string): Promise<string> => {
    const file = resolveJobPath(jobDir, `${prefix}-${name}.txt`);
    await fs.writeFile(file, content, 'utf8');
    return file;
  };
  const pushText = async (p: {
    name: string;
    text: string;
    fontSize: number;
    color: string;
    xExpr: string;
    yExpr: string;
    assX: number;
    assY: number;
    align?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    bold?: boolean;
    mono?: boolean;
    lineSpacing?: number;
    startSec?: number;
  }) => {
    if (hasComplexScript(p.text)) {
      ass.add({
        text: p.text,
        x: p.assX,
        y: p.assY,
        fontSize: p.fontSize,
        color: p.color,
        bold: p.bold ?? true,
        mono: p.mono ?? false,
        align: p.align ?? 7,
        start: p.startSec ?? 0,
      });
      return;
    }
    const tf = await writeTxt(p.name, p.text);
    const font = pickFontForText(p.text, p.bold ?? true, p.mono ?? false);
    const ls = p.lineSpacing ? `:line_spacing=${p.lineSpacing}` : '';
    const en = p.startSec && p.startSec > 0 ? `:enable='gte(t,${p.startSec.toFixed(2)})'` : '';
    filters.push(
      `drawtext=fontfile=${font}:textfile=${escapeFfmpegPath(tf)}:expansion=none:fontcolor=${p.color}:fontsize=${p.fontSize}${ls}:x=${p.xExpr}:y=${p.yExpr}${en}`,
    );
  };

  if (layout === 'code_block') {
    const rawCode =
      scene.formulaOrCode?.trim() ||
      scene.narration ||
      'def solve(x):\n  return x * 2';
    const codeLines = rawCode
      .split(/\r?\n|;\s*/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6);
    const headerH = 32;
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x0f172a@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${headerH}:color=0x1e293b@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${accent}@0.8:t=3`,
      `drawbox=x=${x + 14}:y=${y + 10}:w=12:h=12:color=0xef4444@1:t=fill`,
      `drawbox=x=${x + 34}:y=${y + 10}:w=12:h=12:color=0xfacc15@1:t=fill`,
      `drawbox=x=${x + 54}:y=${y + 10}:w=12:h=12:color=0x22c55e@1:t=fill`,
    );
    const titleFile = await writeTxt('code-title', 'CODE EDITOR');
    filters.push(
      `drawtext=fontfile=${FONT_MONO_BOLD}:textfile=${escapeFfmpegPath(titleFile)}:expansion=none:fontcolor=0x94a3b8:fontsize=15:x=${x + w - 125}:y=${y + 9}`,
    );
    const fontSize = Math.max(15, Math.min(24, Math.round(h / 11.5)));
    const lineH = Math.round(fontSize * 1.65);
    const startY = y + headerH + 20;
    const maxChars = Math.max(22, Math.floor((w - 50) / (fontSize * 0.62)));
    const wrapped = codeLines.flatMap((line) => wrapTextLinesForSlide(line, maxChars, 2)).slice(0, 7);
    for (let li = 0; li < wrapped.length; li++) {
      const text = wrapped[li]!;
      await pushText({
        name: `code-${li}`,
        text,
        fontSize,
        color: '0x7dd3fc',
        xExpr: `${x + 22}`,
        yExpr: `${startY + li * lineH}`,
        assX: x + 22,
        assY: startY + li * lineH,
        align: 7,
        bold: false,
        mono: true,
        startSec: li * 0.14,
      });
    }
    return filters;
  }

  if (layout === 'formula') {
    const rawFormula =
      scene.formulaOrCode?.trim() ||
      scene.visualPrompt ||
      scene.header;
    const fontSize = Math.max(18, Math.min(30, Math.round(Math.min(w, h) * 0.085)));
    const maxChars = Math.max(18, Math.floor((w - 56) / (fontSize * 0.64)));
    const lines = wrapTextLinesForSlide(rawFormula, maxChars, 4);
    const lblFile = await writeTxt('fml-lbl', 'KEY FORMULA / EQUATION');
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xeff6ff@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x2563eb@1:t=4`,
      `drawbox=x=${x}:y=${y}:w=12:h=${h}:color=0x2563eb@1:t=fill`,
      `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(lblFile)}:expansion=none:fontcolor=0x1d4ed8:fontsize=16:x=${x + 28}:y=${y + 20}`,
    );
    const lineH = Math.round(fontSize * 1.55);
    const blockH = lines.length * lineH;
    const startY = y + 36 + Math.round((h - 48 - blockH) / 2);
    for (let li = 0; li < lines.length; li++) {
      const txt = lines[li]!;
      await pushText({
        name: `fml-${li}`,
        text: txt,
        fontSize,
        color: '0x0f172a',
        xExpr: `${x}+(${w}-text_w)/2`,
        yExpr: `${startY + li * lineH}`,
        assX: x + Math.round(w / 2),
        assY: startY + li * lineH,
        align: 8,
        bold: true,
        mono: true,
        startSec: li * 0.18,
      });
    }
    return filters;
  }

  if (layout === 'timeline') {
    const midY = y + Math.round(h * 0.46);
    const padInner = Math.max(24, Math.round(w * 0.08));
    const lineW = w - padInner * 2;
    const nodes = [
      { label: 'PHASE 1', color: '0x0ea5e9' },
      { label: 'PHASE 2', color: accent },
      { label: 'PHASE 3', color: '0x10b981' },
    ];
    const lblFile = await writeTxt('tl-lbl', 'CHRONOLOGICAL TIMELINE');
    const cueLines = wrapTextLinesForSlide(scene.visualPrompt || scene.narration || scene.header, Math.max(24, Math.floor(w / 14)), 2);
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xfefce8@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=${accent}@0.85:t=3`,
      `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(lblFile)}:expansion=none:fontcolor=${accent}:fontsize=16:x=${x}+(${w}-text_w)/2:y=${y + 18}`,
      `drawbox=x=${x + padInner}:y=${midY - 3}:w=${lineW}:h=6:color=0x334155@0.85:t=fill`,
    );
    const step = lineW / 2;
    const nodeSize = 26;
    for (let ni = 0; ni < nodes.length; ni++) {
      const nx = Math.round(x + padInner + ni * step - nodeSize / 2);
      const node = nodes[ni]!;
      const revealAt = (ni * 0.28).toFixed(2);
      const nf = await writeTxt(`tl-n-${ni}`, node.label);
      filters.push(
        `drawbox=x=${nx - 3}:y=${midY - nodeSize / 2 - 3}:w=${nodeSize + 6}:h=${nodeSize + 6}:color=0xffffff@1:t=fill:enable='gte(t,${revealAt})'`,
        `drawbox=x=${nx}:y=${midY - nodeSize / 2}:w=${nodeSize}:h=${nodeSize}:color=${node.color}@1:t=fill:enable='gte(t,${revealAt})'`,
        `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(nf)}:expansion=none:fontcolor=0x1e293b:fontsize=15:x=${nx + nodeSize / 2}-text_w/2:y=${midY - nodeSize / 2 - 26}:enable='gte(t,${revealAt})'`,
      );
    }
    const cueFontSize = Math.max(16, Math.min(22, Math.round(h * 0.068)));
    for (let ci = 0; ci < cueLines.length; ci++) {
      const txt = cueLines[ci]!;
      await pushText({
        name: `tl-c-${ci}`,
        text: txt,
        fontSize: cueFontSize,
        color: '0x1c1917',
        xExpr: `${x}+(${w}-text_w)/2`,
        yExpr: `${midY + 42 + ci * Math.round(cueFontSize * 1.45)}`,
        assX: x + Math.round(w / 2),
        assY: midY + 42 + ci * Math.round(cueFontSize * 1.45),
        align: 8,
        bold: true,
        startSec: 0.25,
      });
    }
    return filters;
  }

  if (layout === 'flowchart') {
    const steps = ['INPUT', 'PROCESS', 'OUTPUT'];
    const rawParts = (scene.visualPrompt || scene.narration || '').split(/\s*(?:->|→|,)\s*/).filter(Boolean);
    const stepLabels = steps.map((fallback, idx) =>
      wrapTextLinesForSlide(rawParts[idx] || fallback, 14, 2).join('\n'),
    );
    const colors = ['0x0ea5e9', accent, '0x10b981'];
    const lblFile = await writeTxt('fl-lbl', 'PROCESS & WORKFLOW');
    const gap = Math.max(16, Math.round(w * 0.04));
    const boxW = Math.floor((w - 48 - gap * 2) / 3);
    const boxH = Math.min(130, Math.round(h * 0.44));
    const boxY = y + Math.round((h - boxH) / 2) + 8;
    const startX = x + 24;
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xf8fafc@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x0ea5e9@0.8:t=3`,
      `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(lblFile)}:expansion=none:fontcolor=0x0369a1:fontsize=16:x=${x}+(${w}-text_w)/2:y=${y + 18}`,
    );
    for (let si = 0; si < 3; si++) {
      const bx = startX + si * (boxW + gap);
      const txt = stepLabels[si]!;
      const revealAt = si * 0.26;
      const en = revealAt > 0 ? `:enable='gte(t,${revealAt.toFixed(2)})'` : '';
      filters.push(
        `drawbox=x=${bx + 4}:y=${boxY + 4}:w=${boxW}:h=${boxH}:color=0x000000@0.12:t=fill${en}`,
        `drawbox=x=${bx}:y=${boxY}:w=${boxW}:h=${boxH}:color=${colors[si]}@1:t=fill${en}`,
      );
      await pushText({
        name: `fl-s-${si}`,
        text: txt,
        fontSize: Math.max(14, Math.min(20, Math.round(boxW / 9.5))),
        color: '0xffffff',
        xExpr: `${bx}+(${boxW}-text_w)/2`,
        yExpr: `${boxY}+(${boxH}-text_h)/2`,
        assX: bx + Math.round(boxW / 2),
        assY: boxY + Math.round(boxH / 2),
        align: 5,
        bold: true,
        lineSpacing: 6,
        startSec: revealAt,
      });
      if (si < 2) {
        const ax = bx + boxW + 2;
        const aw = gap - 4;
        const ay = boxY + Math.round(boxH / 2) - 4;
        filters.push(`drawbox=x=${ax}:y=${ay}:w=${aw}:h=8:color=0x475569@0.85:t=fill:enable='gte(t,${(revealAt + 0.16).toFixed(2)})'`);
      }
    }
    return filters;
  }

  if (layout === 'chart') {
    const lblFile = await writeTxt('ch-lbl', 'DATA & TREND CHART');
    const axisX = x + Math.round(w * 0.14);
    const axisY = y + h - Math.round(h * 0.24);
    const chartW = Math.round(w * 0.72);
    const chartH = Math.round(h * 0.52);
    const bars = [0.32, 0.52, 0.74, 0.92];
    const barColors = ['0x60a5fa', '0x38bdf8', '0x818cf8', '0x10b981'];
    const barGap = Math.round(chartW * 0.08);
    const barW = Math.floor((chartW - barGap * 5) / 4);
    const cueText = wrapTextLinesForSlide(scene.visualPrompt || scene.header, Math.max(24, Math.floor(w / 14)), 1)[0] || '';
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xf0f9ff@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x0284c7@0.85:t=3`,
      `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(lblFile)}:expansion=none:fontcolor=0x0369a1:fontsize=16:x=${x}+(${w}-text_w)/2:y=${y + 16}`,
      `drawbox=x=${axisX}:y=${axisY - Math.round(chartH * 0.33)}:w=${chartW}:h=1:color=0x94a3b8@0.35:t=fill`,
      `drawbox=x=${axisX}:y=${axisY - Math.round(chartH * 0.66)}:w=${chartW}:h=1:color=0x94a3b8@0.35:t=fill`,
      `drawbox=x=${axisX}:y=${axisY - chartH}:w=4:h=${chartH}:color=0x1e293b@1:t=fill`,
      `drawbox=x=${axisX}:y=${axisY}:w=${chartW}:h=4:color=0x1e293b@1:t=fill`,
    );
    for (let bi = 0; bi < bars.length; bi++) {
      const bh = Math.round(chartH * bars[bi]!);
      const bx = axisX + barGap + bi * (barW + barGap);
      filters.push(
        `drawbox=x=${bx}:y=${axisY - bh}:w=${barW}:h=${bh}:color=${barColors[bi]}@0.95:t=fill:enable='gte(t,${(bi * 0.2).toFixed(2)})'`,
      );
    }
    await pushText({
      name: 'ch-cue',
      text: cueText,
      fontSize: 16,
      color: '0x0f172a',
      xExpr: `${x}+(${w}-text_w)/2`,
      yExpr: `${axisY + 18}`,
      assX: x + Math.round(w / 2),
      assY: axisY + 18,
      align: 8,
      bold: true,
    });
    return filters;
  }

  if (layout === 'quiz_card') {
    const rawOpts = (scene.quizOptions ?? []).map((o) => o.trim()).filter(Boolean).slice(0, 4);
    const optsList = rawOpts.length > 0 ? rawOpts : ['Option A', 'Option B', 'Option C', 'Option D'];
    const letters = ['A', 'B', 'C', 'D'];
    const headerH = Math.min(82, Math.round(h * 0.28));
    const qLines = wrapTextLinesForSlide(scene.visualPrompt || scene.narration || scene.header, Math.max(24, Math.floor(w / 14)), 2);
    const badgeFile = await writeTxt('qz-badge', 'QUIZ / MCQ CHECK');
    filters.push(
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xfffbeb@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${headerH}:color=0xfacc15@1:t=fill`,
      `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0xd97706@1:t=4`,
      `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(badgeFile)}:expansion=none:fontcolor=0x78350f:fontsize=14:x=${x + 18}:y=${y + 10}`,
    );
    const qFontSize = Math.max(15, Math.min(20, Math.round(h * 0.062)));
    for (let qi = 0; qi < qLines.length; qi++) {
      const txt = qLines[qi]!;
      await pushText({
        name: `qz-q-${qi}`,
        text: txt,
        fontSize: qFontSize,
        color: '0x1c1917',
        xExpr: `${x + 18}`,
        yExpr: `${y + 30 + qi * Math.round(qFontSize * 1.25)}`,
        assX: x + 18,
        assY: y + 30 + qi * Math.round(qFontSize * 1.25),
        align: 7,
        bold: true,
      });
    }
    const gridPad = 16;
    const gridGap = 12;
    const cellW = Math.floor((w - gridPad * 2 - gridGap) / 2);
    const availH = h - headerH - gridPad * 2 - gridGap;
    const cellH = Math.max(44, Math.floor(availH / 2));
    for (let oi = 0; oi < 4; oi++) {
      const col = oi % 2;
      const row = Math.floor(oi / 2);
      const cx = x + gridPad + col * (cellW + gridGap);
      const cy = y + headerH + gridPad + row * (cellH + gridGap);
      const optRaw = optsList[oi] ?? `Option ${letters[oi]}`;
      const isCorrect =
        Boolean(scene.quizAnswer?.trim()) &&
        (scene.quizAnswer!.trim().toUpperCase() === letters[oi] ||
          scene.quizAnswer!.trim().toLowerCase() === optRaw.toLowerCase());
      const optLabel = `${letters[oi]}. ${wrapTextLinesForSlide(optRaw, Math.max(12, Math.floor(cellW / 12)), 1)[0] ?? optRaw}`;
      const revealAt = oi * 0.14;
      const en = revealAt > 0 ? `:enable='gte(t,${revealAt.toFixed(2)})'` : '';
      filters.push(
        `drawbox=x=${cx}:y=${cy}:w=${cellW}:h=${cellH}:color=${isCorrect ? '0xdcfce7' : '0xffffff'}@1:t=fill${en}`,
        `drawbox=x=${cx}:y=${cy}:w=${cellW}:h=${cellH}:color=${isCorrect ? '0x16a34a' : '0x94a3b8'}@1:t=2${en}`,
      );
      await pushText({
        name: `qz-o-${oi}`,
        text: optLabel,
        fontSize: Math.max(14, Math.min(18, Math.round(cellH * 0.3))),
        color: isCorrect ? '0x14532d' : '0x1e293b',
        xExpr: `${cx + 12}`,
        yExpr: `${cy}+(${cellH}-text_h)/2`,
        assX: cx + 12,
        assY: cy + Math.round(cellH / 2),
        align: 4,
        bold: true,
        startSec: revealAt,
      });
    }
    return filters;
  }

  return null;
}

async function runSegmentEncodeWithMedia(opts: {
  jobDir: string;
  segPath: string;
  dims: { w: number; h: number };
  fps: number;
  dur: number;
  bgColor: string;
  audioExpr: string;
  baseVfFilters: string[];
  fadeOutStart: number;
  fadeOutDuration: number;
  ass?: AssCollector;
  assFilename?: string;
  sceneImagePath?: string;
  sceneImageBox?: { x: number; y: number; w: number; h: number };
  logoPath?: string;
  logoBox?: { right: number; top: number; maxW: number; maxH: number };
  sceneAudioPath?: string;
  timeoutMs: number;
}): Promise<{ usedSceneAudio: boolean }> {
  let assFilter = '';
  if (opts.ass && opts.ass.hasEvents() && opts.assFilename) {
    const assPath = resolveJobPath(opts.jobDir, opts.assFilename);
    await fs.writeFile(assPath, opts.ass.toFileContent(), 'utf8');
    assFilter = `ass=${escapeFfmpegPath(assPath)}`;
  }

  const runAttempt = async (includeSceneAudio: boolean, includeImages: boolean) => {
    const inputs: string[] = [
      '-f', 'lavfi', '-i', `color=c=${opts.bgColor}:s=${opts.dims.w}x${opts.dims.h}:r=${opts.fps}:d=${opts.dur}`,
      '-f', 'lavfi', '-i', `aevalsrc=${opts.audioExpr}:s=44100:d=${opts.dur}`,
    ];
    let nextIdx = 2;
    let imgIdx: number | null = null;
    let logoIdx: number | null = null;
    let audioIdx: number | null = null;

    if (includeImages && opts.sceneImagePath && opts.sceneImageBox) {
      imgIdx = nextIdx++;
      inputs.push('-loop', '1', '-t', String(opts.dur), '-i', opts.sceneImagePath);
    }
    if (includeImages && opts.logoPath && opts.logoBox) {
      logoIdx = nextIdx++;
      inputs.push('-loop', '1', '-t', String(opts.dur), '-i', opts.logoPath);
    }
    if (includeSceneAudio && opts.sceneAudioPath) {
      audioIdx = nextIdx++;
      inputs.push('-i', opts.sceneAudioPath);
    }

    const vChain: string[] = [];
    const baseStr = opts.baseVfFilters.join(',');
    vChain.push(`[0:v]${baseStr}[vbase]`);
    let lastV = 'vbase';

    if (imgIdx !== null && opts.sceneImageBox) {
      const b = opts.sceneImageBox;
      vChain.push(
        `[${imgIdx}:v]scale=${b.w}:${b.h}:force_original_aspect_ratio=decrease,format=rgba,fade=t=in:st=0.12:d=0.38:alpha=1[simg]`,
      );
      vChain.push(
        `[${lastV}][simg]overlay=x=${b.x}+(${b.w}-w)/2:y=${b.y}+(${b.h}-h)/2:eof_action=repeat[vimg]`,
      );
      lastV = 'vimg';
    }

    if (logoIdx !== null && opts.logoBox) {
      const lb = opts.logoBox;
      vChain.push(
        `[${logoIdx}:v]scale=${lb.maxW}:${lb.maxH}:force_original_aspect_ratio=decrease,format=rgba[lg]`,
      );
      vChain.push(
        `[${lastV}][lg]overlay=x=W-${lb.right}-w:y=${lb.top}:eof_action=repeat[vlg]`,
      );
      lastV = 'vlg';
    }

    const tailFilters = [
      ...(assFilter ? [assFilter] : []),
      'fade=t=in:st=0:d=0.22',
      `fade=t=out:st=${opts.fadeOutStart.toFixed(2)}:d=${opts.fadeOutDuration.toFixed(2)}`,
    ].join(',');
    vChain.push(`[${lastV}]${tailFilters}[vout]`);

    const afFade = `afade=t=in:st=0:d=0.12,afade=t=out:st=${Math.max(0.2, opts.dur - 0.35).toFixed(2)}:d=0.35`;
    let aChain: string;
    if (audioIdx !== null) {
      aChain = `[1:a]volume=0.14,${afFade}[bg];[${audioIdx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.0,apad=whole_dur=${opts.dur}[vo];[bg][vo]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]`;
    } else {
      aChain = `[1:a]${afFade}[aout]`;
    }

    const args = [
      '-hide_banner',
      '-nostdin',
      '-loglevel',
      'error',
      '-y',
      ...inputs,
      '-filter_complex',
      `${vChain.join(';')};${aChain}`,
      '-map', '[vout]',
      '-map', '[aout]',
      '-shortest',
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-ac', '2',
      opts.segPath,
    ];
    await runSandboxedFfmpeg(args, opts.jobDir, opts.timeoutMs);
  };

  try {
    await runAttempt(Boolean(opts.sceneAudioPath), Boolean(opts.sceneImagePath || opts.logoPath));
    return { usedSceneAudio: Boolean(opts.sceneAudioPath) };
  } catch (err) {
    if (opts.sceneAudioPath) {
      try {
        console.warn('[sandbox] Per-scene audio mix failed; retrying segment with ambient audio:', err instanceof Error ? err.message : err);
        await runAttempt(false, Boolean(opts.sceneImagePath || opts.logoPath));
        return { usedSceneAudio: false };
      } catch (err2) {
        if (opts.sceneImagePath || opts.logoPath) {
          console.warn('[sandbox] Media overlay failed; retrying clean segment:', err2 instanceof Error ? err2.message : err2);
          await runAttempt(false, false);
          return { usedSceneAudio: false };
        }
        throw err2;
      }
    }
    if (opts.sceneImagePath || opts.logoPath) {
      console.warn('[sandbox] Image/logo overlay failed; retrying clean segment:', err instanceof Error ? err.message : err);
      await runAttempt(false, false);
      return { usedSceneAudio: false };
    }
    throw err;
  }
}

export interface RenderBrandKit {
  brandName?: string;
  primaryColor?: string;
  accentColor?: string;
  introTagline?: string;
  outroCta?: string;
  outroHandle?: string;
}

function toFfmpegHex(raw: string | undefined, fallback: string): string {
  const clean = (raw ?? '').trim();
  return /^#[0-9a-f]{6}$/i.test(clean) ? `0x${clean.slice(1).toLowerCase()}` : fallback;
}

export async function renderStyledStoryboardMp4(input: {
  jobDir: string;
  outputFilename: string;
  title: string;
  visualStyle?: string;
  colorMode?: string;
  aspectRatio?: string;
  scenes: StyledSceneSlide[];
  voiceoverPath?: string;
  logoPath?: string;
  brandKit?: RenderBrandKit;
  timeoutMs?: number;
}): Promise<{ durationMs: number; totalDurationSeconds: number }> {
  const started = Date.now();
  const safeTotalTimeoutMs =
    typeof input.timeoutMs === 'number' && Number.isFinite(input.timeoutMs) && input.timeoutMs > 0
      ? Math.max(15_000, input.timeoutMs)
      : 120_000;
  const safeScenes = input.scenes.slice(0, SANDBOX_LIMITS.maxScenes);
  if (safeScenes.length === 0) {
    throw new Error('Cannot render a video with zero scenes.');
  }
  let usedAnySceneAudio = false;

  const brandName = (input.brandKit?.brandName?.trim() || 'Brilliant P').slice(0, 40);
  const brandUpper = brandName.toUpperCase();
  const brandPrimaryHex = toFfmpegHex(input.brandKit?.primaryColor, '0x2563eb');
  const brandAccentHex = toFfmpegHex(input.brandKit?.accentColor, '0xfacc15');
  const brandTagline = (input.brandKit?.introTagline?.trim() || 'Discover. Learn. Build. Grow.').slice(0, 80);
  const brandOutroCta = (input.brandKit?.outroCta?.trim() || 'Save & Share!').slice(0, 40);
  const brandHandle = (input.brandKit?.outroHandle?.trim() || '').slice(0, 64);

  const palette = getRenderPalette(input.visualStyle, input.colorMode);
  const dims =
    input.aspectRatio === '9:16'
      ? { w: 720, h: 1280 }
      : input.aspectRatio === '1:1'
        ? { w: 720, h: 720 }
        : { w: 1280, h: 720 };
  const isVertical = dims.h > dims.w;
  const isReelMode =
    isVertical ||
    input.visualStyle === 'neon-chalkboard' ||
    input.visualStyle === 'kinetic-typography' ||
    input.visualStyle === 'ai-avatar';
  // Consistent FPS across every segment so FFmpeg stream-copy concat stays rock solid.
  const fps = safeScenes.length > 12 ? 12 : 24;
  const stepHex = ['0x0ea5e9', '0x10b981', '0xf97316', '0x8b5cf6', '0xec4899', '0xeab308', '0xef4444'];
  const chordRoots = [220, 246.94, 261.63, 293.66, 329.63, 196.0, 220];

  const layoutLabelMap: Record<string, string> = {
    timeline: 'TIMELINE',
    flowchart: 'FLOW & CYCLE',
    chart: 'DATA & CURVE',
    formula: 'FORMULA & PROOF',
    code_block: 'CODE BLOCK',
    quiz_card: 'QUIZ / MCQ',
    story: 'STORY BOARD',
  };

  const segmentFiles: string[] = [];
  let totalDurationSeconds = 0;

  if (isReelMode) {
    // ── Reel Board Mode (matches BrilliantP_Short_03_7Cs_Part2 signature look) ──
    const padX = Math.round(dims.w * (isVertical ? 0.06 : 0.055));
    const cardW = dims.w - padX * 2;
    const brandY = Math.round(dims.h * 0.045);
    const pillW = Math.max(120, Math.round(dims.w * 0.2));
    const pillH = 34;
    const pillY = Math.round(dims.h * 0.082);
    const headerSize = Math.round(Math.min(dims.w, dims.h) * (isVertical ? 0.06 : 0.056));
    const headerY = pillY + pillH + 22;
    const cardTop = headerY + headerSize + 24;
    const cardH = Math.round(dims.h * (isVertical ? 0.44 : 0.48));
    const pillRowY = cardTop + cardH + Math.round(dims.h * 0.036);
    const capTop = pillRowY + 58;
    const capH = Math.max(128, dims.h - capTop - 40);
    const metaSize = Math.round(Math.min(dims.w, dims.h) * 0.025);
    const bodySize = Math.round(Math.min(dims.w, dims.h) * (isVertical ? 0.04 : 0.035));
    const subSize = Math.round(Math.min(dims.w, dims.h) * (isVertical ? 0.03 : 0.028));

    const badgeLabels = ['COMMUNICATE', 'KEY STEP', 'ACTION PLAN', 'COMMITMENT', 'CHALLENGE', 'MINDSET', 'SUCCESS'];

    for (let i = 0; i < safeScenes.length; i++) {
      const scene = safeScenes[i]!;
      const dur = Math.max(2, Math.min(90, Math.round(scene.durationSeconds || 5)));
      totalDurationSeconds += dur;
      const accent = stepHex[i % stepHex.length]!;
      const rootHz = chordRoots[i % chordRoots.length]!;

      const metaFile = resolveJobPath(input.jobDir, `meta-${i}.txt`);
      const pillFile = resolveJobPath(input.jobDir, `pill-${i}.txt`);
      const headerFile = resolveJobPath(input.jobDir, `header-${i}.txt`);
      const tagFile = resolveJobPath(input.jobDir, `tag-${i}.txt`);
      const numFile = resolveJobPath(input.jobDir, `num-${i}.txt`);

      const cleanCue =
        scene.formulaOrCode && scene.formulaOrCode.trim().length > 0
          ? `${scene.formulaOrCode.trim()} - ${scene.visualPrompt || scene.header}`
          : scene.visualPrompt && scene.visualPrompt.trim().length > 0
            ? scene.visualPrompt
            : scene.narration || scene.header;

      const promptLines = wrapTextLinesForSlide(cleanCue, isVertical ? 26 : 38, 4);
      const subLines = wrapTextLinesForSlide(scene.narration || scene.header, isVertical ? 36 : 64, 4);
      const resolvedLayout = resolveSlideLayout(scene);
      const sceneTag =
        layoutLabelMap[resolvedLayout] ||
        (scene.chapter ? scene.chapter.toUpperCase().slice(0, 18) : null) ||
        badgeLabels[i % badgeLabels.length] ||
        'KEY IDEA';
      const metaText = `${brandUpper}  |  ${formatMetaTitle(scene.chapter ? `${input.title} - ${scene.chapter}` : input.title, 38)}`;
      const headerText = wrapTextForSlide(scene.header.toUpperCase(), isVertical ? 20 : 30, 1);

      const writes: Array<Promise<void>> = [
        fs.writeFile(metaFile, metaText, 'utf8'),
        fs.writeFile(pillFile, `S${i + 1} OF ${safeScenes.length}`, 'utf8'),
        fs.writeFile(headerFile, headerText, 'utf8'),
        fs.writeFile(tagFile, sceneTag, 'utf8'),
        fs.writeFile(numFile, String(i + 1).padStart(2, '0'), 'utf8'),
      ];

      const promptLineFiles: string[] = [];
      for (let pi = 0; pi < promptLines.length; pi++) {
        const pf = resolveJobPath(input.jobDir, `prompt-${i}-${pi}.txt`);
        promptLineFiles.push(pf);
        writes.push(fs.writeFile(pf, promptLines[pi]!, 'utf8'));
      }

      const subLineFiles: string[] = [];
      for (let si = 0; si < subLines.length; si++) {
        const sf = resolveJobPath(input.jobDir, `sub-${i}-${si}.txt`);
        subLineFiles.push(sf);
        writes.push(fs.writeFile(sf, subLines[si]!, 'utf8'));
      }

      await Promise.all(writes);

      const segPath = resolveJobPath(input.jobDir, `seg-${i}.mp4`);
      segmentFiles.push(segPath);

      // Step indicator boxes row below whiteboard
      const maxDots = Math.min(safeScenes.length, 7);
      const dotW = isVertical ? 54 : 62;
      const dotH = 38;
      const dotGap = isVertical ? 14 : 18;
      const totalDotsW = maxDots * dotW + (maxDots - 1) * dotGap;
      const dotsStartX = Math.round((dims.w - totalDotsW) / 2);
      const dotFilters: string[] = [];
      for (let d = 0; d < maxDots; d++) {
        const dx = dotsStartX + d * (dotW + dotGap);
        const active = d === i;
        const dc = stepHex[d % stepHex.length]!;
        const dFile = resolveJobPath(input.jobDir, `dot-${i}-${d}.txt`);
        await fs.writeFile(dFile, `S${d + 1}`, 'utf8');
        if (active) {
          dotFilters.push(
            `drawbox=x=${dx - 3}:y=${pillRowY - 3}:w=${dotW + 6}:h=${dotH + 6}:color=0xffffff@1:t=fill`,
          );
        }
        dotFilters.push(
          `drawbox=x=${dx}:y=${pillRowY}:w=${dotW}:h=${dotH}:color=${dc}@${active ? '1' : '0.45'}:t=fill`,
        );
        dotFilters.push(
          `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(dFile)}:expansion=none:fontcolor=0xffffff:fontsize=18:x=${dx}+(${dotW}-text_w)/2:y=${pillRowY}+(${dotH}-text_h)/2`,
        );
      }

      // Inner whiteboard visual composition (vertically balanced inside card)
      const emW = isVertical ? Math.round(cardW * 0.44) : Math.round(cardW * 0.25);
      const emH = isVertical ? Math.round(cardH * 0.4) : Math.max(130, cardH - 64);
      const promptLineH = Math.round(bodySize * 1.48);
      const innerBlockH = isVertical ? emH + 46 + promptLines.length * promptLineH : cardH;
      const emX = isVertical ? padX + Math.round((cardW - emW) / 2) : padX + 38;
      const emY = isVertical
        ? cardTop + Math.max(36, Math.round((cardH - innerBlockH) / 2))
        : cardTop + Math.round((cardH - emH) / 2);
      const barW = Math.round(emW * 0.16);
      const barGap = Math.round(emW * 0.08);
      const barStartX = emX + Math.round((emW - (barW * 3 + barGap * 2)) / 2);
      const tagY = isVertical ? emY + emH + 26 : cardTop + Math.round(cardH * 0.22);
      const textStartY = isVertical
        ? tagY + Math.round(metaSize * 1.8) + 8
        : cardTop + Math.round(cardH * 0.34);
      const textXExpr = isVertical ? '(w-text_w)/2' : `${emX + emW + 46}`;
      const fadeOutStart = Math.max(0.3, dur - 0.25);

      const ass = createAssCollector(dims.w, dims.h, dur);
      const hasSceneImg = Boolean(scene.imagePath);

      const promptFilters: string[] = [];
      for (let pi = 0; pi < promptLines.length; pi++) {
        const line = promptLines[pi] ?? '';
        const ly = textStartY + pi * promptLineH;
        if (hasComplexScript(line)) {
          ass.add({
            text: line,
            x: isVertical ? Math.round(dims.w / 2) : emX + emW + 46,
            y: ly,
            fontSize: bodySize,
            color: '0x1c1917',
            bold: true,
            align: isVertical ? 8 : 7,
          });
        } else {
          promptFilters.push(
            `drawtext=fontfile=${pickFontForText(line, true)}:textfile=${escapeFfmpegPath(promptLineFiles[pi]!)}:expansion=none:fontcolor=0x1c1917:fontsize=${bodySize}:x=${textXExpr}:y=${ly}`,
          );
        }
      }

      const subLineH = Math.round(subSize * 1.5);
      const subBlockH = subLines.length * subLineH;
      const subStartY = capTop + Math.round((capH - subBlockH) / 2) + 2;
      const subFilters: string[] = [];
      for (let si = 0; si < subLines.length; si++) {
        const line = subLines[si] ?? '';
        const ly = subStartY + si * subLineH;
        if (hasComplexScript(line)) {
          ass.add({
            text: line,
            x: Math.round(dims.w / 2),
            y: ly,
            fontSize: subSize,
            color: '0xf8fafc',
            bold: true,
            align: 8,
          });
        } else {
          subFilters.push(
            `drawtext=fontfile=${pickFontForText(line, true)}:textfile=${escapeFfmpegPath(subLineFiles[si]!)}:expansion=none:fontcolor=0xf8fafc:fontsize=${subSize}:x=(w-text_w)/2:y=${ly}`,
          );
        }
      }

      const diagramFilters = await buildDiagramCardFilters({
        jobDir: input.jobDir,
        sceneIdx: i,
        layout: resolvedLayout,
        scene,
        x: padX + 18,
        y: cardTop + 18,
        w: cardW - 36,
        h: cardH - 36,
        accent,
        ass,
      });

      const metaFilterList: string[] = [];
      if (hasComplexScript(metaText)) {
        ass.add({ text: metaText, x: Math.round(dims.w / 2), y: brandY, fontSize: metaSize, color: '0xcbd5e1', bold: true, align: 8 });
      } else {
        metaFilterList.push(
          `drawtext=fontfile=${pickFontForText(metaText, true)}:textfile=${escapeFfmpegPath(metaFile)}:expansion=none:fontcolor=0xcbd5e1:fontsize=${metaSize}:x=(w-text_w)/2:y=${brandY}`,
        );
      }

      const headerFilterList: string[] = [];
      if (hasComplexScript(headerText)) {
        ass.add({ text: headerText, x: Math.round(dims.w / 2), y: headerY, fontSize: headerSize, color: '0xffffff', bold: true, align: 8 });
      } else {
        headerFilterList.push(
          `drawtext=fontfile=${pickFontForText(headerText, true)}:textfile=${escapeFfmpegPath(headerFile)}:expansion=none:fontcolor=0xffffff:fontsize=${headerSize}:x=(w-text_w)/2:y=${headerY}`,
        );
      }

      const tagFilterList: string[] = [];
      if (hasComplexScript(sceneTag)) {
        ass.add({
          text: sceneTag,
          x: isVertical ? Math.round(dims.w / 2) : emX + emW + 46,
          y: tagY,
          fontSize: Math.round(metaSize * 1.05),
          color: accent,
          bold: true,
          align: isVertical ? 8 : 7,
        });
      } else {
        tagFilterList.push(
          `drawtext=fontfile=${pickFontForText(sceneTag, true)}:textfile=${escapeFfmpegPath(tagFile)}:expansion=none:fontcolor=${accent}:fontsize=${Math.round(metaSize * 1.05)}:x=${textXExpr}:y=${tagY}`,
        );
      }

      const innerCardFilters = diagramFilters ?? [
        // Emblem illustration panel inside whiteboard (or framed uploaded image backdrop)
        `drawbox=x=${emX + 6}:y=${emY + 6}:w=${emW}:h=${emH}:color=${accent}@0.22:t=fill`,
        `drawbox=x=${emX}:y=${emY}:w=${emW}:h=${emH}:color=${hasSceneImg ? '0xffffff' : accent}@1:t=fill`,
        ...(hasSceneImg
          ? [`drawbox=x=${emX}:y=${emY}:w=${emW}:h=${emH}:color=${accent}@0.9:t=4`]
          : [
              `drawbox=x=${emX}:y=${emY}:w=${emW}:h=8:color=0xffffff@0.22:t=fill`,
              `drawbox=x=${barStartX}:y=${emY + emH - 36}:w=${barW}:h=18:color=0xffffff@0.65:t=fill`,
              `drawbox=x=${barStartX + barW + barGap}:y=${emY + emH - 50}:w=${barW}:h=32:color=0xffffff@0.82:t=fill`,
              `drawbox=x=${barStartX + (barW + barGap) * 2}:y=${emY + emH - 64}:w=${barW}:h=46:color=0xffffff@0.96:t=fill`,
              `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(numFile)}:expansion=none:fontcolor=0xffffff:fontsize=${Math.round(emH * 0.36)}:x=${emX}+(${emW}-text_w)/2:y=${emY}+(${emH}-text_h)/2-24`,
            ]),
        ...tagFilterList,
        ...promptFilters,
      ];

      const baseVfFilters = [
        'drawgrid=width=64:height=64:thickness=1:color=0xffffff@0.035',
        ...metaFilterList,
        `drawbox=x=${Math.round((dims.w - pillW) / 2)}:y=${pillY}:w=${pillW}:h=${pillH}:color=${accent}@1:t=fill`,
        `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(pillFile)}:expansion=none:fontcolor=0xffffff:fontsize=18:x=(w-text_w)/2:y=${pillY}+(${pillH}-text_h)/2`,
        ...headerFilterList,
        `drawbox=x=${padX + 6}:y=${cardTop + 8}:w=${cardW}:h=${cardH}:color=0x000000@0.35:t=fill`,
        `drawbox=x=${padX}:y=${cardTop}:w=${cardW}:h=${cardH}:color=0xfffdf7@1:t=fill`,
        `drawbox=x=${padX}:y=${cardTop}:w=${cardW}:h=${cardH}:color=${accent}@1:t=6`,
        ...innerCardFilters,
        ...dotFilters,
        `drawbox=x=${padX}:y=${capTop}:w=${cardW}:h=${capH}:color=0x0f172a@0.78:t=fill`,
        `drawbox=x=${padX}:y=${capTop}:w=${cardW}:h=3:color=${accent}@0.9:t=fill`,
        ...subFilters,
        `drawbox=x=0:y=${dims.h - 10}:w=${dims.w}:h=10:color=0xffffff@0.15:t=fill`,
        `drawbox=x=0:y=${dims.h - 10}:w=${Math.round((dims.w * (i + 1)) / (safeScenes.length + 1))}:h=10:color=${accent}@1:t=fill`,
      ];

      const audioExpr = `(0.05*sin(2*PI*${rootHz}*t)+0.03*sin(2*PI*${(rootHz * 1.25).toFixed(2)}*t)+0.025*sin(2*PI*${(rootHz * 1.5).toFixed(2)}*t))+0.14*exp(-6*t)*sin(2*PI*${(rootHz * 2).toFixed(2)}*t)`;

      const sceneImageBox = hasSceneImg
        ? diagramFilters
          ? { x: padX + cardW - 148, y: cardTop + 26, w: 120, h: 78 }
          : { x: emX + 8, y: emY + 8, w: emW - 16, h: emH - 16 }
        : undefined;

      const segOutcome = await runSegmentEncodeWithMedia({
        jobDir: input.jobDir,
        segPath,
        dims,
        fps,
        dur,
        bgColor: '0x0b1128',
        audioExpr,
        baseVfFilters,
        fadeOutStart,
        fadeOutDuration: 0.22,
        ass,
        assFilename: `seg-${i}.ass`,
        sceneImagePath: scene.imagePath,
        sceneImageBox,
        logoPath: input.logoPath,
        logoBox: input.logoPath ? { right: padX, top: Math.max(12, brandY - 6), maxW: 110, maxH: 42 } : undefined,
        sceneAudioPath: scene.audioPath,
        timeoutMs: Math.max(15_000, Math.round(safeTotalTimeoutMs / (safeScenes.length + 1))),
      });
      if (segOutcome.usedSceneAudio) usedAnySceneAudio = true;
    }

    // Append Brilliant P RECAP Outro Slide for multi-scene reels
    if (safeScenes.length >= 2) {
      const outroDur = 3;
      totalDurationSeconds += outroDur;
      const outroSeg = resolveJobPath(input.jobDir, 'seg-outro.mp4');
      segmentFiles.push(outroSeg);

      const recapTitleFile = resolveJobPath(input.jobDir, 'outro-title.txt');
      const brandOutroFile = resolveJobPath(input.jobDir, 'outro-brand.txt');
      const taglineFile = resolveJobPath(input.jobDir, 'outro-tag.txt');
      const ctaFile = resolveJobPath(input.jobDir, 'outro-cta.txt');

      await Promise.all([
        fs.writeFile(recapTitleFile, 'RECAP', 'utf8'),
        fs.writeFile(brandOutroFile, brandName, 'utf8'),
        fs.writeFile(taglineFile, brandHandle ? `${brandTagline}  |  ${brandHandle}` : brandTagline, 'utf8'),
        fs.writeFile(ctaFile, brandOutroCta, 'utf8'),
      ]);

      const outroAss = createAssCollector(dims.w, dims.h, outroDur);
      const outroLines: string[] = [];
      const listItems = safeScenes.slice(0, 6);
      const itemFontSize = Math.round(Math.min(dims.w, dims.h) * (isVertical ? 0.044 : 0.046));
      const listStartY = Math.round(dims.h * 0.22);
      const listGap = Math.round(dims.h * (isVertical ? 0.068 : 0.082));
      for (let li = 0; li < listItems.length; li++) {
        const lf = resolveJobPath(input.jobDir, `outro-item-${li}.txt`);
        const itemText = `${li + 1}. ${wrapTextForSlide(listItems[li]!.header, 28, 1)}`;
        if (hasComplexScript(itemText)) {
          outroAss.add({
            text: itemText,
            x: Math.round(dims.w / 2),
            y: listStartY + li * listGap,
            fontSize: itemFontSize,
            color: stepHex[li % stepHex.length]!,
            bold: true,
            align: 8,
          });
        } else {
          await fs.writeFile(lf, itemText, 'utf8');
          outroLines.push(
            `drawtext=fontfile=${pickFontForText(itemText, true)}:textfile=${escapeFfmpegPath(lf)}:expansion=none:fontcolor=${stepHex[li % stepHex.length]}:fontsize=${itemFontSize}:x=(w-text_w)/2:y=${listStartY + li * listGap}`,
          );
        }
      }
      if (safeScenes.length > 6) {
        const moreFile = resolveJobPath(input.jobDir, 'outro-more.txt');
        await fs.writeFile(moreFile, `+ ${safeScenes.length - 6} more scenes covered`, 'utf8');
        outroLines.push(
          `drawtext=fontfile=${FONT_REGULAR}:textfile=${escapeFfmpegPath(moreFile)}:expansion=none:fontcolor=0x94a3b8:fontsize=${Math.round(Math.min(dims.w, dims.h) * 0.028)}:x=(w-text_w)/2:y=${listStartY + 6 * listGap}`,
        );
      }

      const ctaW = Math.min(Math.round(dims.w * 0.56), 340);
      const ctaH = 54;
      const ctaY = Math.round(dims.h * 0.84);
      const outroBaseFilters = [
        'drawgrid=width=64:height=64:thickness=1:color=0xffffff@0.035',
        `drawbox=x=0:y=0:w=${dims.w}:h=8:color=${brandAccentHex}@1:t=fill`,
        `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(recapTitleFile)}:expansion=none:fontcolor=${brandAccentHex}:fontsize=${Math.round(Math.min(dims.w, dims.h) * 0.068)}:x=(w-text_w)/2:y=${Math.round(dims.h * 0.11)}`,
        ...outroLines,
        `drawtext=fontfile=${pickFontForText(brandName, true)}:textfile=${escapeFfmpegPath(brandOutroFile)}:expansion=none:fontcolor=0xffffff:fontsize=${Math.round(Math.min(dims.w, dims.h) * 0.07)}:x=(w-text_w)/2:y=${Math.round(dims.h * 0.72)}`,
        `drawtext=fontfile=${FONT_REGULAR}:textfile=${escapeFfmpegPath(taglineFile)}:expansion=none:fontcolor=0xcbd5e1:fontsize=${Math.round(Math.min(dims.w, dims.h) * 0.028)}:x=(w-text_w)/2:y=${Math.round(dims.h * 0.79)}`,
        `drawbox=x=${Math.round((dims.w - ctaW) / 2)}:y=${ctaY}:w=${ctaW}:h=${ctaH}:color=${brandPrimaryHex}@1:t=fill`,
        `drawtext=fontfile=${pickFontForText(brandOutroCta, true)}:textfile=${escapeFfmpegPath(ctaFile)}:expansion=none:fontcolor=0xffffff:fontsize=24:x=(w-text_w)/2:y=${ctaY}+(${ctaH}-text_h)/2`,
        'drawbox=x=0:y=' + (dims.h - 10) + `:w=${dims.w}:h=10:color=${brandAccentHex}@1:t=fill`,
      ];

      await runSegmentEncodeWithMedia({
        jobDir: input.jobDir,
        segPath: outroSeg,
        dims,
        fps,
        dur: outroDur,
        bgColor: '0x0a1026',
        audioExpr: '(0.06*sin(2*PI*261.63*t)+0.04*sin(2*PI*329.63*t)+0.04*sin(2*PI*392.00*t))+0.14*exp(-4*t)*sin(2*PI*523.25*t)',
        baseVfFilters: outroBaseFilters,
        fadeOutStart: 2.6,
        fadeOutDuration: 0.4,
        ass: outroAss,
        assFilename: 'seg-outro.ass',
        logoPath: input.logoPath,
        logoBox: input.logoPath ? { right: 28, top: 22, maxW: 110, maxH: 42 } : undefined,
        timeoutMs: 15_000,
      });
    }
  } else {
    // ── Cream Sketch Mode (16:9 whiteboard paper with shadowed card & ambient audio) ──
    const pad = Math.round(Math.min(dims.w, dims.h) * 0.065);
    const headerTop = Math.round(pad * 1.45);
    const headerSize = Math.round(Math.min(dims.w, dims.h) * 0.062);
    const cardTop = headerTop + headerSize + Math.round(pad * 0.68);
    const subH = Math.round(dims.h * 0.165);
    const subTop = dims.h - pad - subH;
    const cardH = Math.max(160, subTop - cardTop - Math.round(pad * 0.45));
    const cardW = dims.w - pad * 2;
    const bodySize = Math.round(Math.min(dims.w, dims.h) * 0.034);
    const badgeTagSize = Math.round(Math.min(dims.w, dims.h) * 0.022);
    const badgeNumSize = Math.round(Math.min(dims.w, dims.h) * 0.105);
    const subSize = Math.round(Math.min(dims.w, dims.h) * 0.027);
    const metaSize = Math.round(Math.min(dims.w, dims.h) * 0.022);
    const badgeLabels = ['OVERVIEW', 'BREAKDOWN', 'IMPACT', 'TAKEAWAY', 'INSIGHT', 'SUMMARY'];

    for (let i = 0; i < safeScenes.length; i++) {
      const scene = safeScenes[i]!;
      const dur = Math.max(2, Math.min(90, Math.round(scene.durationSeconds || 6)));
      totalDurationSeconds += dur;
      const rootHz = chordRoots[i % chordRoots.length]!;

      const metaFile = resolveJobPath(input.jobDir, `meta-${i}.txt`);
      const headerFile = resolveJobPath(input.jobDir, `header-${i}.txt`);
      const tagFile = resolveJobPath(input.jobDir, `tag-${i}.txt`);
      const numFile = resolveJobPath(input.jobDir, `num-${i}.txt`);
      const promptFile = resolveJobPath(input.jobDir, `prompt-${i}.txt`);
      const subFile = resolveJobPath(input.jobDir, `sub-${i}.txt`);
      const brandFile = resolveJobPath(input.jobDir, `brand-${i}.txt`);

      const cleanCardText =
        scene.formulaOrCode && scene.formulaOrCode.trim().length > 0
          ? `${scene.formulaOrCode.trim()}\n${scene.visualPrompt || scene.header}`
          : scene.visualPrompt && scene.visualPrompt.trim().length > 0
            ? scene.visualPrompt
            : scene.narration || scene.header;
      const resolvedLayout = resolveSlideLayout(scene);
      const creamTag =
        layoutLabelMap[resolvedLayout] ||
        (scene.chapter ? scene.chapter.toUpperCase().slice(0, 18) : null) ||
        badgeLabels[i % badgeLabels.length] ||
        'KEY IDEA';
      const metaText = `${wrapTextForSlide(input.title.toUpperCase(), 32, 1)}  |  SCENE ${i + 1} OF ${safeScenes.length}`;
      const headerText = wrapTextForSlide(scene.header.toUpperCase(), 30, 1);
      const promptText = wrapTextForSlide(cleanCardText, 42, 4);
      const subText = wrapTextForSlide(scene.narration || scene.header, 64, 3);

      await Promise.all([
        fs.writeFile(metaFile, metaText, 'utf8'),
        fs.writeFile(brandFile, `${brandUpper} STUDIO`, 'utf8'),
        fs.writeFile(headerFile, headerText, 'utf8'),
        fs.writeFile(tagFile, creamTag, 'utf8'),
        fs.writeFile(numFile, String(i + 1).padStart(2, '0'), 'utf8'),
        fs.writeFile(promptFile, promptText, 'utf8'),
        fs.writeFile(subFile, subText, 'utf8'),
      ]);

      const segPath = resolveJobPath(input.jobDir, `seg-${i}.mp4`);
      segmentFiles.push(segPath);

      const underlineY = headerTop + headerSize + 10;
      const badgeX = pad + 34;
      const badgeW = Math.round(cardW * 0.25);
      const badgeH = Math.max(120, cardH - 64);
      const badgeY = cardTop + Math.round((cardH - badgeH) / 2);
      const barW = Math.round(badgeW * 0.16);
      const barGap = Math.round(badgeW * 0.08);
      const barsStartX = badgeX + Math.round((badgeW - (barW * 3 + barGap * 2)) / 2);
      const textX = badgeX + badgeW + 46;
      const textY = cardTop + Math.round(cardH * 0.3);
      const tagY = cardTop + Math.round(cardH * 0.2);
      const fadeOutStart = Math.max(0.3, dur - 0.3);

      const ass = createAssCollector(dims.w, dims.h, dur);
      const hasSceneImg = Boolean(scene.imagePath);

      const diagramFilters = await buildDiagramCardFilters({
        jobDir: input.jobDir,
        sceneIdx: i,
        layout: resolvedLayout,
        scene,
        x: pad + 22,
        y: cardTop + 18,
        w: cardW - 44,
        h: cardH - 36,
        accent: palette.accent,
        ass,
      });

      const creamTagFilters: string[] = [];
      if (hasComplexScript(creamTag)) {
        ass.add({ text: creamTag, x: textX, y: tagY, fontSize: badgeTagSize, color: palette.accent, bold: true, align: 7 });
      } else {
        creamTagFilters.push(
          `drawtext=fontfile=${pickFontForText(creamTag, true)}:textfile=${escapeFfmpegPath(tagFile)}:expansion=none:fontcolor=${palette.accent}:fontsize=${badgeTagSize}:x=${textX}:y=${tagY}`,
        );
      }

      const creamPromptFilters: string[] = [];
      if (hasComplexScript(promptText)) {
        ass.add({ text: promptText, x: textX, y: textY, fontSize: bodySize, color: palette.ink, bold: true, align: 7 });
      } else {
        creamPromptFilters.push(
          `drawtext=fontfile=${pickFontForText(promptText, true)}:textfile=${escapeFfmpegPath(promptFile)}:expansion=none:fontcolor=${palette.ink}:fontsize=${bodySize}:line_spacing=14:x=${textX}:y=${textY}`,
        );
      }

      const creamMetaFilters: string[] = [];
      if (hasComplexScript(metaText)) {
        ass.add({ text: metaText, x: pad, y: Math.round(pad * 0.5), fontSize: metaSize, color: palette.muted, bold: true, align: 7 });
      } else {
        creamMetaFilters.push(
          `drawtext=fontfile=${pickFontForText(metaText, true)}:textfile=${escapeFfmpegPath(metaFile)}:expansion=none:fontcolor=${palette.muted}:fontsize=${metaSize}:x=${pad}:y=${Math.round(pad * 0.5)}`,
        );
      }

      const creamHeaderFilters: string[] = [];
      if (hasComplexScript(headerText)) {
        ass.add({ text: headerText, x: pad, y: headerTop, fontSize: headerSize, color: palette.ink, bold: true, align: 7 });
      } else {
        creamHeaderFilters.push(
          `drawtext=fontfile=${pickFontForText(headerText, true)}:textfile=${escapeFfmpegPath(headerFile)}:expansion=none:fontcolor=${palette.ink}:fontsize=${headerSize}:x=${pad}:y=${headerTop}`,
        );
      }

      const creamSubFilters: string[] = [];
      if (hasComplexScript(subText)) {
        ass.add({ text: subText, x: Math.round(dims.w / 2), y: subTop + Math.round(subH / 2), fontSize: subSize, color: '0xfafaf9', bold: false, align: 5 });
      } else {
        creamSubFilters.push(
          `drawtext=fontfile=${pickFontForText(subText, false)}:textfile=${escapeFfmpegPath(subFile)}:expansion=none:fontcolor=0xfafaf9:fontsize=${subSize}:line_spacing=10:x=(w-text_w)/2:y=${subTop}+(${subH}-text_h)/2`,
        );
      }

      const innerCreamFilters = diagramFilters ?? [
        `drawbox=x=${badgeX + 6}:y=${badgeY + 6}:w=${badgeW}:h=${badgeH}:color=${palette.accent}@0.18:t=fill`,
        `drawbox=x=${badgeX}:y=${badgeY}:w=${badgeW}:h=${badgeH}:color=${hasSceneImg ? '0xffffff' : palette.accent}@0.98:t=fill`,
        ...(hasSceneImg
          ? [`drawbox=x=${badgeX}:y=${badgeY}:w=${badgeW}:h=${badgeH}:color=${palette.accent}@0.95:t=3`]
          : [
              `drawbox=x=${badgeX + 12}:y=${badgeY + 12}:w=${badgeW - 24}:h=${badgeH - 24}:color=0xffffff@0.28:t=2`,
              `drawbox=x=${barsStartX}:y=${badgeY + badgeH - 36}:w=${barW}:h=16:color=0xffffff@0.65:t=fill`,
              `drawbox=x=${barsStartX + barW + barGap}:y=${badgeY + badgeH - 48}:w=${barW}:h=28:color=0xffffff@0.82:t=fill`,
              `drawbox=x=${barsStartX + (barW + barGap) * 2}:y=${badgeY + badgeH - 60}:w=${barW}:h=40:color=0xffffff@0.95:t=fill`,
              `drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(numFile)}:expansion=none:fontcolor=0xffffff:fontsize=${badgeNumSize}:x=${badgeX}+(${badgeW}-text_w)/2:y=${badgeY}+(${badgeH}-text_h)/2-14`,
            ]),
        ...creamTagFilters,
        ...creamPromptFilters,
      ];

      const baseVfFilters = [
        'drawgrid=width=48:height=48:thickness=1:color=0x1c1917@0.05',
        `drawbox=x=${pad + 6}:y=${cardTop + 8}:w=${cardW}:h=${cardH}:color=0x000000@0.09:t=fill`,
        `drawbox=x=${pad}:y=${cardTop}:w=${cardW}:h=${cardH}:color=${palette.card}@1:t=fill`,
        `drawbox=x=${pad}:y=${cardTop}:w=${cardW}:h=${cardH}:color=${palette.accent}@0.85:t=3`,
        `drawbox=x=${pad}:y=${cardTop}:w=8:h=${cardH}:color=${palette.accent}@1:t=fill`,
        ...innerCreamFilters,
        `drawbox=x=${pad}:y=${underlineY}:w=${Math.round(cardW * 0.42)}:h=6:color=${brandAccentHex}@1:t=fill`,
        `drawbox=x=${pad}:y=${subTop}:w=${cardW}:h=${subH}:color=${palette.subBg}:t=fill`,
        `drawbox=x=${pad}:y=${subTop}:w=${cardW}:h=3:color=${palette.accent}@0.9:t=fill`,
        ...creamMetaFilters,
        ...(input.logoPath
          ? []
          : [`drawtext=fontfile=${FONT_BOLD}:textfile=${escapeFfmpegPath(brandFile)}:expansion=none:fontcolor=${palette.accent}:fontsize=${metaSize}:x=w-${pad}-text_w:y=${Math.round(pad * 0.5)}`]),
        ...creamHeaderFilters,
        ...creamSubFilters,
        `drawbox=x=0:y=${dims.h - 10}:w=${dims.w}:h=10:color=${palette.muted}@0.25:t=fill`,
        `drawbox=x=0:y=${dims.h - 10}:w=${Math.round((dims.w * (i + 1)) / safeScenes.length)}:h=10:color=${palette.accent}@1:t=fill`,
      ];

      const audioExpr = `(0.04*sin(2*PI*${rootHz}*t)+0.025*sin(2*PI*${(rootHz * 1.25).toFixed(2)}*t))+0.1*exp(-6*t)*sin(2*PI*${(rootHz * 2).toFixed(2)}*t)`;

      const sceneImageBox = hasSceneImg
        ? diagramFilters
          ? { x: pad + cardW - 148, y: cardTop + 26, w: 120, h: 78 }
          : { x: badgeX + 8, y: badgeY + 8, w: badgeW - 16, h: badgeH - 16 }
        : undefined;

      const segOutcome = await runSegmentEncodeWithMedia({
        jobDir: input.jobDir,
        segPath,
        dims,
        fps,
        dur,
        bgColor: palette.bg,
        audioExpr,
        baseVfFilters,
        fadeOutStart,
        fadeOutDuration: 0.25,
        ass,
        assFilename: `seg-${i}.ass`,
        sceneImagePath: scene.imagePath,
        sceneImageBox,
        logoPath: input.logoPath,
        logoBox: input.logoPath ? { right: pad, top: Math.max(10, Math.round(pad * 0.3)), maxW: 132, maxH: 46 } : undefined,
        sceneAudioPath: scene.audioPath,
        timeoutMs: Math.max(15_000, Math.round(safeTotalTimeoutMs / safeScenes.length)),
      });
      if (segOutcome.usedSceneAudio) usedAnySceneAudio = true;
    }
  }

  const concatListPath = resolveJobPath(input.jobDir, 'concat.txt');
  await fs.writeFile(
    concatListPath,
    segmentFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8',
  );
  const finalPath = resolveJobPath(input.jobDir, input.outputFilename);
  const mixGlobalVoiceover = Boolean(input.voiceoverPath && !usedAnySceneAudio);
  const stitchedPath = mixGlobalVoiceover
    ? resolveJobPath(input.jobDir, 'stitched-bg.mp4')
    : finalPath;

  await runSandboxedFfmpeg(
    [
      '-hide_banner',
      '-nostdin',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      stitchedPath,
    ],
    input.jobDir,
    60_000,
  );

  // Mix uploaded voiceover narration cleanly over ducked ambient chords (only when no per-scene clips were mixed)
  if (mixGlobalVoiceover && input.voiceoverPath) {
    try {
      await runSandboxedFfmpeg(
        [
          '-hide_banner',
          '-nostdin',
          '-loglevel',
          'error',
          '-y',
          '-i',
          stitchedPath,
          '-i',
          input.voiceoverPath,
          '-filter_complex',
          '[0:a]volume=0.16[bg];[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.0[vo];[bg][vo]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[aout]',
          '-map',
          '0:v',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          finalPath,
        ],
        input.jobDir,
        Math.max(45_000, Math.round(safeTotalTimeoutMs * 0.25)),
      );
    } catch (err) {
      console.warn('[sandbox] Voiceover mix failed; falling back to ambient audio:', err instanceof Error ? err.message : err);
      await fs.copyFile(stitchedPath, finalPath);
    }
  }

  return { durationMs: Date.now() - started, totalDurationSeconds };
}

export async function runSandboxedFfmpeg(
  args: string[],
  jobDir: string,
  timeoutMs: number,
): Promise<{ durationMs: number }> {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn('ffmpeg', args, {
      cwd: jobDir,
      shell: false,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { PATH: process.env.PATH ?? '/usr/bin:/bin' },
    });

    let stderr = '';
    let timedOut = false;

    const safeTimeoutMs =
      typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs > 0
        ? Math.max(1000, timeoutMs)
        : 60_000;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, safeTimeoutMs);

    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < SANDBOX_LIMITS.maxStderrBytes) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`FFmpeg failed to start: ${err.message}`));
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (timedOut) {
        reject(new Error('RENDER_TIMEOUT: FFmpeg exceeded execution timeout.'));
        return;
      }
      if (code !== 0) {
        reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(0, 300)}`));
        return;
      }
      resolve({ durationMs: Date.now() - started });
    });
  });
}
