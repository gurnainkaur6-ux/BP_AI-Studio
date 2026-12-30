import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, FileText, Image as ImageIcon, Scissors, Sparkles, X } from 'lucide-react';
import {
  AUDIENCE_LEVELS,
  type AudienceLevelCode,
  buildStudentWorksheetHtml,
  buildStudyNotesHtml,
  buildStudyNotesMarkdown,
  buildTeacherAnswerKeyHtml,
  buildYoutubeChaptersText,
  formatChapterTimestamp,
  sanitizeHexColor,
  type StoryboardScene,
  SUBJECT_TRACKS,
  type SubjectTrackCode,
  type WorkspaceBrandKit,
} from '../lib/visual-styles.ts';

interface PublishPackModalProps {
  title: string;
  scenes: StoryboardScene[];
  visualStyle?: string;
  audienceLevel?: AudienceLevelCode;
  subjectTrack?: SubjectTrackCode;
  brandKit?: WorkspaceBrandKit;
  onCreateShort?: () => Promise<void> | void;
  onClose: () => void;
}

type ThumbThemeId = 'indigo-pop' | 'chalkboard-cyan' | 'amber-paper' | 'emerald-clean';

const THUMB_THEMES: Record<
  ThumbThemeId,
  {
    label: string;
    bgA: string;
    bgB: string;
    accent: string;
    badgeBg: string;
    badgeText: string;
    ink: string;
    subInk: string;
    cardBg: string;
  }
> = {
  'indigo-pop': {
    label: 'Brilliant Navy',
    bgA: '#0b1128',
    bgB: '#1e1b4b',
    accent: '#facc15',
    badgeBg: '#7c3aed',
    badgeText: '#ffffff',
    ink: '#ffffff',
    subInk: '#cbd5e1',
    cardBg: 'rgba(255,255,255,0.08)',
  },
  'chalkboard-cyan': {
    label: 'Neon Chalkboard',
    bgA: '#0f172a',
    bgB: '#0c4a6e',
    accent: '#38bdf8',
    badgeBg: '#0ea5e9',
    badgeText: '#0f172a',
    ink: '#f8fafc',
    subInk: '#bae6fd',
    cardBg: 'rgba(15,23,42,0.55)',
  },
  'amber-paper': {
    label: 'Sketch Paper',
    bgA: '#fef3c7',
    bgB: '#fffbeb',
    accent: '#b45309',
    badgeBg: '#1c1917',
    badgeText: '#facc15',
    ink: '#1c1917',
    subInk: '#57534e',
    cardBg: 'rgba(180,83,9,0.08)',
  },
  'emerald-clean': {
    label: 'Growth Emerald',
    bgA: '#064e3b',
    bgB: '#0f766e',
    accent: '#fde047',
    badgeBg: '#10b981',
    badgeText: '#022c22',
    ink: '#ffffff',
    subInk: '#d1fae5',
    cardBg: 'rgba(255,255,255,0.1)',
  },
};

function defaultThemeForStyle(style?: string): ThumbThemeId {
  if (style === 'neon-chalkboard' || style === 'kinetic-typography') return 'chalkboard-cyan';
  if (style === 'paper-cutout') return 'emerald-clean';
  if (style === 'sketch-whiteboard' || style === 'comic-novel') return 'amber-paper';
  return 'indigo-pop';
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(cand).width <= maxWidth) {
      cur = cand;
    } else {
      if (cur) lines.push(cur);
      if (lines.length >= maxLines) break;
      cur = w;
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  return lines;
}

function triggerDownload(content: string | Blob, filename: string, mime?: string) {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], { type: mime ?? 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PublishPackModal({
  title,
  scenes,
  visualStyle,
  audienceLevel,
  subjectTrack,
  brandKit,
  onCreateShort,
  onClose,
}: PublishPackModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const brandLabel = brandKit?.brandName?.trim() || 'Brilliant P';
  const [headline, setHeadline] = useState(title.slice(0, 60));
  const [tagline, setTagline] = useState(
    brandKit?.introTagline?.trim() || 'Complete Step-by-Step Visual Explainer',
  );
  const [badgeText, setBadgeText] = useState(() => {
    const subj = SUBJECT_TRACKS.find((s) => s.code === subjectTrack)?.label;
    return subj ? subj.toUpperCase().slice(0, 22) : 'FULL LESSON';
  });
  const [themeId, setThemeId] = useState<ThumbThemeId>(() => defaultThemeForStyle(visualStyle));
  const [showBrand, setShowBrand] = useState(true);
  const [copiedDesc, setCopiedDesc] = useState(false);
  const [creatingShort, setCreatingShort] = useState(false);

  const totalSeconds = scenes.reduce((sum, s) => sum + Math.max(2, Math.round(s.durationSeconds || 5)), 0);
  const chaptersText = buildYoutubeChaptersText(scenes);
  const audienceLabel = AUDIENCE_LEVELS.find((a) => a.code === audienceLevel)?.label;
  const subjectLabel = SUBJECT_TRACKS.find((s) => s.code === subjectTrack)?.label;
  const safeSlug = title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 48) || 'brilliant_p_lesson';

  const youtubeDescription = [
    `${headline.trim() || title}`,
    '',
    tagline.trim() ? tagline.trim() : null,
    [audienceLabel, subjectLabel, `Duration: ${formatChapterTimestamp(totalSeconds)}`, `${scenes.length} scenes`]
      .filter(Boolean)
      .join(' | '),
    '',
    'CHAPTERS',
    chaptersText,
    '',
    'KEY TOPICS COVERED',
    ...scenes.slice(0, 8).map((s, i) => `${i + 1}. ${s.header}`),
    '',
    brandKit?.outroCta?.trim() ? brandKit.outroCta.trim() : null,
    brandKit?.outroHandle?.trim() ? brandKit.outroHandle.trim() : null,
    `Made with ${brandLabel} Studio`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = 1280;
    const h = 720;
    const baseTheme = THUMB_THEMES[themeId];
    const theme = brandKit
      ? {
          ...baseTheme,
          accent: sanitizeHexColor(brandKit.accentColor, baseTheme.accent),
          badgeBg: sanitizeHexColor(brandKit.primaryColor, baseTheme.badgeBg),
        }
      : baseTheme;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, theme.bgA);
    grad.addColorStop(1, theme.bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric grid
    ctx.strokeStyle = themeId === 'amber-paper' ? 'rgba(28,25,23,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Accent bars
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    // Right-side visual card deck preview
    ctx.fillStyle = theme.cardBg;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(830, 148, 382, 424, 24);
    ctx.fill();
    ctx.stroke();

    const miniColors = ['#0ea5e9', '#10b981', '#f97316', '#8b5cf6'];
    const previewCount = Math.min(4, Math.max(1, scenes.length));
    for (let i = 0; i < previewCount; i++) {
      const sy = 186 + i * 88;
      ctx.fillStyle = miniColors[i % miniColors.length]!;
      ctx.beginPath();
      ctx.roundRect(862, sy, 56, 56, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 890, sy + 29);

      ctx.fillStyle = theme.ink;
      ctx.font = 'bold 21px "Noto Sans Devanagari", "Noto Sans Gurmukhi", "DejaVu Sans", sans-serif';
      ctx.textAlign = 'left';
      const scLabel = (scenes[i]?.header || `Scene ${i + 1}`).slice(0, 22);
      ctx.fillText(scLabel, 936, sy + 29);
    }

    // Badge pill
    const badge = (badgeText.trim() || 'FULL LESSON').toUpperCase();
    ctx.font = 'bold 26px "DejaVu Sans", sans-serif';
    const badgeW = Math.min(540, Math.max(190, ctx.measureText(badge).width + 52));
    ctx.fillStyle = theme.badgeBg;
    ctx.beginPath();
    ctx.roundRect(68, 76, badgeW, 56, 12);
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 94, 105);

    // Main Headline
    ctx.fillStyle = theme.ink;
    ctx.font = 'bold 74px "Noto Sans Devanagari", "Noto Sans Gurmukhi", "DejaVu Sans", sans-serif';
    ctx.textBaseline = 'top';
    const hLines = wrapCanvasLines(ctx, headline.trim() || title, 720, 3);
    let hy = 172;
    for (const line of hLines) {
      ctx.fillText(line, 68, hy);
      hy += 90;
    }

    // Tagline underline + copy
    ctx.fillStyle = theme.accent;
    ctx.fillRect(68, Math.max(hy + 12, 430), 210, 8);
    ctx.fillStyle = theme.subInk;
    ctx.font = '600 32px "Noto Sans Devanagari", "Noto Sans Gurmukhi", "DejaVu Sans", sans-serif';
    const tLines = wrapCanvasLines(ctx, tagline.trim(), 700, 2);
    let ty = Math.max(hy + 42, 460);
    for (const tl of tLines) {
      ctx.fillText(tl, 68, ty);
      ty += 42;
    }

    // Bottom runtime & brand mark
    ctx.fillStyle = theme.subInk;
    ctx.font = 'bold 24px "DejaVu Sans Mono", monospace';
    ctx.fillText(`${scenes.length} SCENES  ·  ${formatChapterTimestamp(totalSeconds)}`, 68, 636);

    if (showBrand) {
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      ctx.font = 'bold 30px "DejaVu Sans", sans-serif';
      ctx.fillText(brandLabel.toUpperCase().slice(0, 26), w - 68, 634);
    }
  }, [headline, tagline, badgeText, themeId, showBrand, scenes, title, totalSeconds, brandKit, brandLabel]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) triggerDownload(blob, `${safeSlug}_thumbnail_1280x720.png`);
    }, 'image/png');
  };

  const handleCopyDescription = async () => {
    try {
      await navigator.clipboard.writeText(youtubeDescription);
      setCopiedDesc(true);
      window.setTimeout(() => setCopiedDesc(false), 1800);
    } catch {
      // Fallback: download text file
      triggerDownload(youtubeDescription, `${safeSlug}_youtube_pack.txt`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="YouTube Thumbnail and Publish Pack"
    >
      <div className="bg-stone-900 border border-stone-700 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-stone-100">
              Publish Pack &amp; YouTube Thumbnail (1280×720)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-stone-100"
            aria-label="Close publish pack"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid lg:grid-cols-12 gap-5">
          {/* Left: Live 1280x720 Canvas Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="rounded-xl overflow-hidden border border-stone-700 bg-stone-950 aspect-video shadow-lg">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                className="w-full h-full block"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Download Thumbnail PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    buildStudyNotesHtml(title, scenes, { audienceLevel, subjectTrack }),
                    `${safeSlug}_study_notes.html`,
                    'text/html;charset=utf-8',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-emerald-200 border border-stone-700 text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                Study Notes (.html)
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    buildStudyNotesMarkdown(title, scenes, { audienceLevel, subjectTrack }),
                    `${safeSlug}_study_notes.md`,
                    'text/markdown;charset=utf-8',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-200 border border-stone-700 text-xs font-medium"
              >
                <FileText className="w-3.5 h-3.5" />
                Notes (.md)
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    buildStudentWorksheetHtml(title, scenes, {
                      audienceLevel,
                      subjectTrack,
                      brandName: brandLabel,
                      primaryColor: brandKit?.primaryColor,
                      accentColor: brandKit?.accentColor,
                    }),
                    `${safeSlug}_student_worksheet.html`,
                    'text/html;charset=utf-8',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-purple-200 border border-stone-700 text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                Student Worksheet
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    buildTeacherAnswerKeyHtml(title, scenes, {
                      audienceLevel,
                      subjectTrack,
                      brandName: brandLabel,
                      primaryColor: brandKit?.primaryColor,
                      accentColor: brandKit?.accentColor,
                    }),
                    `${safeSlug}_teacher_key.html`,
                    'text/html;charset=utf-8',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-emerald-200 border border-stone-700 text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5" />
                Teacher Key
              </button>
              {onCreateShort && (
                <button
                  type="button"
                  disabled={creatingShort}
                  onClick={() => {
                    setCreatingShort(true);
                    void Promise.resolve(onCreateShort()).finally(() => setCreatingShort(false));
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  {creatingShort ? 'Creating Short…' : 'Create 60s Short (9:16)'}
                </button>
              )}
            </div>
          </div>

          {/* Right: Thumbnail Controls + YouTube Description */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="space-y-2">
              <label className="block text-[11px] uppercase tracking-wider text-stone-400">
                Thumbnail Headline
                <input
                  type="text"
                  maxLength={70}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="mt-1 w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-xs text-stone-100 normal-case tracking-normal focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] uppercase tracking-wider text-stone-400">
                  Badge Pill
                  <input
                    type="text"
                    maxLength={24}
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    className="mt-1 w-full bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 normal-case tracking-normal focus:outline-none focus:ring-1 focus:ring-amber-400"
                  />
                </label>
                <label className="block text-[11px] uppercase tracking-wider text-stone-400">
                  Theme
                  <select
                    value={themeId}
                    onChange={(e) => setThemeId(e.target.value as ThumbThemeId)}
                    className="mt-1 w-full bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-xs text-stone-100 normal-case tracking-normal focus:outline-none focus:ring-1 focus:ring-amber-400"
                  >
                    {(Object.keys(THUMB_THEMES) as ThumbThemeId[]).map((id) => (
                      <option key={id} value={id}>
                        {THUMB_THEMES[id].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-[11px] uppercase tracking-wider text-stone-400">
                Sub-Tagline
                <input
                  type="text"
                  maxLength={80}
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="mt-1 w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-1.5 text-xs text-stone-100 normal-case tracking-normal focus:outline-none focus:ring-1 focus:ring-amber-400"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showBrand}
                  onChange={(e) => setShowBrand(e.target.checked)}
                  className="accent-amber-500"
                />
                Show {brandLabel} mark on thumbnail
              </label>
            </div>

            <div className="pt-3 border-t border-stone-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider text-stone-400">
                  YouTube Description &amp; Chapters
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyDescription()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-amber-200 border border-stone-700"
                  >
                    {copiedDesc ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedDesc ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(youtubeDescription, `${safeSlug}_youtube_pack.txt`)
                    }
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-[11px] text-stone-200 border border-stone-700"
                  >
                    <Download className="w-3 h-3" />
                    .txt
                  </button>
                </div>
              </div>
              <textarea
                readOnly
                value={youtubeDescription}
                rows={9}
                className="w-full bg-stone-950 border border-stone-800 rounded-lg p-2.5 text-[11px] font-mono text-stone-300 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
