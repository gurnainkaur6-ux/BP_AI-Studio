import { drawKeywordSceneIcon, getSceneIconLabel, matchSceneIcon } from './scene-icons.ts';
import type { StoryboardScene } from './visual-styles.ts';

export type WhiteboardBoardMode = 'brilliant_reel' | 'cream_diagram';

export type StorySceneLayout =
  | 'dialogue'
  | 'comparison'
  | 'checklist'
  | 'staircase'
  | 'mountain'
  | 'wall_break'
  | 'podium'
  | 'three_step'
  | 'timeline'
  | 'flowchart'
  | 'chart'
  | 'formula'
  | 'code_block'
  | 'quiz_card';

export interface SceneDrawTheme {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  isLight: boolean;
  dashed: boolean;
}

const STEP_COLORS = ['#0ea5e9', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#eab308', '#ef4444'];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/** Deterministic pseudo-random stars so the dark backdrop never flickers between frames. */
const STAR_POINTS = Array.from({ length: 42 }, (_, i) => {
  const x = ((i * 73 + 19) % 97) / 97;
  const y = ((i * 41 + 11) % 89) / 89;
  const r = 1 + (i % 3) * 0.7;
  const a = 0.18 + (i % 4) * 0.14;
  return { x, y, r, a };
});

export function pickStorySceneLayout(scene: StoryboardScene, index: number, total: number): StorySceneLayout {
  if (scene.layout && scene.layout !== 'auto' && scene.layout !== 'story') {
    return scene.layout;
  }
  const text = `${scene.header} ${scene.narration} ${scene.visualPrompt ?? ''} ${scene.formulaOrCode ?? ''}`.toLowerCase();
  if (/\b(mcq|quiz|option a|answer:|previous year question|pyq)\b/.test(text) || (scene.quizOptions && scene.quizOptions.length > 0)) {
    return 'quiz_card';
  }
  if (/\b(def |function |const |import |select |print\(|console\.log|algorithm|python|javascript)\b/.test(text)) {
    return 'code_block';
  }
  if (/(formula|equation|theorem|h2o|co2|f\s*=\s*ma|e\s*=\s*mc|sqrt|\b\w\s*=\s*[^=\s])/.test(text) && scene.layout !== 'story') {
    return 'formula';
  }
  if (/\b(18\d\d|19\d\d|20\d\d|century|timeline|dynasty|revolution|independence|era)\b/.test(text)) {
    return 'timeline';
  }
  if (/\b(supply|demand|gdp|inflation|revenue|profit|chart|graph|curve|market)\b/.test(text)) {
    return 'chart';
  }
  if (/\b(cycle|workflow|pipeline|carbon cycle|water cycle|ecosystem|system)\b/.test(text)) {
    return 'flowchart';
  }
  if (/communicat|speak|talk|hello|call|chat|conver|message|listen|greet|phone|scam|social/.test(text)) {
    return 'dialogue';
  }
  if (/what\s*\+?\s*how|compare|vs\.?|versus|difference|before|after|smart habit|risk.*opportun/.test(text)) {
    return 'comparison';
  }
  if (/problem|attack|crime|hack|breach|threat|blocker|error|fail|crack|wall|phish|danger|fraud/.test(text)) {
    return 'wall_break';
  }
  if (/challeng|mountain|peak|goal|summit|overcome|breakthrough|climb|impact/.test(text)) {
    return 'mountain';
  }
  if (/success|recap|win|trophy|podium|career|award|celebrat|best|takeaway/.test(text) && index === total - 1) {
    return 'podium';
  }
  if (/start|finish|step|path|journey|roadmap|plan|growth|process|learn|basics|concept/.test(text)) {
    return index % 2 === 0 ? 'staircase' : 'three_step';
  }
  if (/promise|commit|password|lock|check|rule|safe|protect|shield|pin|2fa|auth|verify/.test(text)) {
    return 'checklist';
  }
  const cycle: StorySceneLayout[] = [
    'three_step',
    'dialogue',
    'comparison',
    'staircase',
    'checklist',
    'wall_break',
    'mountain',
    'podium',
  ];
  return cycle[index % cycle.length]!;
}

/** Draws an angled marker pen whose tip sits cleanly at (x, y). */
function drawMarkerPen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.68);
  // Subtle drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.roundRect(14, -6, 62, 18, 4);
  ctx.fill();
  // Nib tip
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, -7);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  // Barrel collar
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(14, -8, 12, 16);
  // Main barrel
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.roundRect(26, -9, 54, 18, 4);
  ctx.fill();
  // Color accent stripe & end cap
  ctx.fillStyle = color;
  ctx.fillRect(34, -9, 10, 18);
  ctx.beginPath();
  ctx.roundRect(72, -9, 14, 18, 4);
  ctx.fill();
  ctx.restore();
}

function drawStickFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  height: number,
  color: string,
  progress: number,
  waveRight = false,
) {
  const headR = height * 0.14;
  const bodyTop = topY + headR * 2;
  const hipY = bodyTop + height * 0.38;
  const feetY = topY + height;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, height * 0.042);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Head
  const headP = clamp01(progress * 3);
  ctx.beginPath();
  ctx.arc(cx, topY + headR, headR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * headP);
  ctx.stroke();

  if (progress > 0.25) {
    const bodyP = clamp01((progress - 0.25) / 0.28);
    ctx.beginPath();
    ctx.moveTo(cx, bodyTop);
    ctx.lineTo(cx, bodyTop + (hipY - bodyTop) * bodyP);
    ctx.stroke();
  }
  if (progress > 0.45) {
    const armP = clamp01((progress - 0.45) / 0.3);
    const shoulderY = bodyTop + height * 0.1;
    const armSpan = height * 0.26 * armP;
    ctx.beginPath();
    ctx.moveTo(cx - armSpan, shoulderY + height * 0.14 * armP);
    ctx.lineTo(cx, shoulderY);
    ctx.lineTo(cx + armSpan, waveRight ? shoulderY - height * 0.18 * armP : shoulderY + height * 0.14 * armP);
    ctx.stroke();
  }
  if (progress > 0.68) {
    const legP = clamp01((progress - 0.68) / 0.32);
    const legX = height * 0.22 * legP;
    const legY = hipY + (feetY - hipY) * legP;
    ctx.beginPath();
    ctx.moveTo(cx - legX, legY);
    ctx.lineTo(cx, hipY);
    ctx.lineTo(cx + legX, legY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCheckStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  progress: number,
  color = '#16a34a',
) {
  if (progress <= 0) return;
  const p = easeOutCubic(progress);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.6 + 0.4 * p, 0.6 + 0.4 * p);
  ctx.fillStyle = '#dcfce7';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, r * 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (p > 0.25) {
    const ck = clamp01((p - 0.25) / 0.75);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(4, r * 0.16);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, 0);
    const midX = -r * 0.12;
    const midY = r * 0.3;
    if (ck < 0.45) {
      const t = ck / 0.45;
      ctx.lineTo(-r * 0.42 + (midX + r * 0.42) * t, midY * t);
    } else {
      ctx.lineTo(midX, midY);
      const t = (ck - 0.45) / 0.55;
      ctx.lineTo(midX + (r * 0.45 - midX) * t, midY + (-r * 0.34 - midY) * t);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function extractShortCallouts(scene: StoryboardScene): [string, string, string] {
  const source = `${scene.header} ${scene.visualPrompt ?? ''} ${scene.narration}`
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^(the|and|for|you|your|with|that|this|from|into|today|about|will|can|how|why|our|are|was|were|not|have|has|but|all|just|more|very|like|use|using)$/i.test(w));
  const pick = (i: number, fallback: string) => (source[i] ?? fallback).toUpperCase().slice(0, 12);
  const w1 = pick(0, 'STEP 1');
  const w2 = source.find((w) => w.toUpperCase() !== w1)?.toUpperCase().slice(0, 12) ?? 'KEY IDEA';
  const w3 =
    source.find((w) => w.toUpperCase() !== w1 && w.toUpperCase() !== w2)?.toUpperCase().slice(0, 12) ??
    'ACTION';
  return [w1, w2, w3];
}

function drawStoryIllustration(
  ctx: CanvasRenderingContext2D,
  layout: StorySceneLayout,
  scene: StoryboardScene,
  sceneIndex: number,
  x: number,
  y: number,
  w: number,
  h: number,
  progress: number,
  theme: SceneDrawTheme,
  showPen: boolean,
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const p = clamp01(progress);
  let penPos: { x: number; y: number; color: string } | null = null;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (layout === 'timeline') {
    const trackY = y + h * 0.52;
    const xStart = x + w * 0.1;
    const xEnd = x + w * 0.9;
    const lineP = easeOutCubic(clamp01(p * 1.4));
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(xStart, trackY);
    ctx.lineTo(xStart + (xEnd - xStart) * lineP, trackY);
    ctx.stroke();

    const [c1, c2, c3] = extractShortCallouts(scene);
    const years = (scene.narration.match(/\b(1[0-9]{3}|20[0-9]{2})\b/g) ?? []).slice(0, 3);
    const nodes = [
      { label: years[0] ?? 'PHASE 1', desc: c1, color: '#0ea5e9' },
      { label: years[1] ?? 'PHASE 2', desc: c2, color: '#f97316' },
      { label: years[2] ?? 'PHASE 3', desc: c3, color: '#10b981' },
    ];
    nodes.forEach((node, i) => {
      const np = easeOutCubic(clamp01((p - i * 0.2) * 2.1));
      if (np <= 0) return;
      const nx = xStart + ((xEnd - xStart) * (i + 0.5)) / 3;
      const above = i % 2 === 0;
      const cardY = above ? trackY - h * 0.34 : trackY + h * 0.1;
      ctx.fillStyle = node.color;
      ctx.beginPath();
      ctx.arc(nx, trackY, 13 * np, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(nx, trackY, 5 * np, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = node.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(nx, above ? trackY - 14 : trackY + 14);
      ctx.lineTo(nx, above ? cardY + h * 0.22 : cardY);
      ctx.stroke();

      const cw = w * 0.26;
      const ch = h * 0.22;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(nx - cw / 2, cardY, cw, ch, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = node.color;
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.056)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(node.label, nx, cardY + ch * 0.44);
      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.044)}px Inter, sans-serif`;
      ctx.fillText(node.desc, nx, cardY + ch * 0.78);
      penPos = { x: nx, y: trackY, color: node.color };
    });
    ctx.textAlign = 'left';
  } else if (layout === 'flowchart') {
    const [c1, c2, c3] = extractShortCallouts(scene);
    const items = [
      { title: '1. INPUT', label: c1, color: '#0ea5e9' },
      { title: '2. PROCESS', label: c2, color: '#8b5cf6' },
      { title: '3. OUTPUT', label: c3, color: '#10b981' },
    ];
    const boxW = w * 0.25;
    const boxH = h * 0.34;
    const by = cy - boxH / 2;
    items.forEach((it, i) => {
      const bp = easeOutCubic(clamp01((p - i * 0.22) * 2.1));
      if (bp <= 0) return;
      const bx = x + w * (0.06 + i * 0.315);
      ctx.fillStyle = `${it.color}1a`;
      ctx.strokeStyle = it.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW * bp, boxH, 16);
      ctx.fill();
      ctx.stroke();
      if (bp > 0.65) {
        ctx.textAlign = 'center';
        ctx.fillStyle = it.color;
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.048)}px Inter, sans-serif`;
        ctx.fillText(it.title, bx + boxW / 2, by + boxH * 0.38);
        ctx.fillStyle = '#0f172a';
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.058)}px Inter, sans-serif`;
        ctx.fillText(it.label, bx + boxW / 2, by + boxH * 0.68);
      }
      if (i < 2 && bp > 0.75) {
        const ax1 = bx + boxW + 6;
        const ax2 = ax1 + w * 0.05;
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax1, cy);
        ctx.lineTo(ax2, cy);
        ctx.lineTo(ax2 - 10, cy - 8);
        ctx.moveTo(ax2, cy);
        ctx.lineTo(ax2 - 10, cy + 8);
        ctx.stroke();
      }
      penPos = { x: bx + boxW * bp, y: by + boxH * 0.5, color: it.color };
    });
    // Feedback loop arrow beneath for cycles
    if (p > 0.75) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.82, by + boxH + 14);
      ctx.lineTo(x + w * 0.82, by + boxH + h * 0.14);
      ctx.lineTo(x + w * 0.18, by + boxH + h * 0.14);
      ctx.lineTo(x + w * 0.18, by + boxH + 12);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = 'left';
  } else if (layout === 'chart') {
    const gx = x + w * 0.14;
    const gy = y + h * 0.14;
    const gw = w * 0.74;
    const gh = h * 0.68;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy + gh);
    ctx.lineTo(gx + gw, gy + gh);
    ctx.stroke();

    // Subtle gridlines
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 3; r++) {
      const ly = gy + (gh * r) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, ly);
      ctx.lineTo(gx + gw, ly);
      ctx.stroke();
    }

    // Demand (downward) & Supply (upward) curves + bars
    const cp = easeOutCubic(clamp01(p * 1.4));
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx + gw * 0.08, gy + gh * 0.86);
    ctx.lineTo(gx + gw * (0.08 + 0.82 * cp), gy + gh * (0.86 - 0.72 * cp));
    ctx.stroke();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(gx + gw * 0.08, gy + gh * 0.16);
    ctx.lineTo(gx + gw * (0.08 + 0.82 * cp), gy + gh * (0.16 + 0.68 * cp));
    ctx.stroke();

    if (cp > 0.55) {
      const eqX = gx + gw * 0.5;
      const eqY = gy + gh * 0.49;
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(eqX, eqY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.05)}px Inter, sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText('Equilibrium', eqX + 16, eqY + 6);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillText('Trend / Supply', gx + gw * 0.62, gy + gh * 0.18);
      ctx.fillStyle = '#f97316';
      ctx.fillText('Demand', gx + gw * 0.68, gy + gh * 0.88);
    }
    penPos = { x: gx + gw * (0.08 + 0.82 * cp), y: gy + gh * (0.86 - 0.72 * cp), color: '#0ea5e9' };
  } else if (layout === 'formula') {
    const formulaText =
      scene.formulaOrCode?.trim() ||
      scene.visualPrompt?.trim() ||
      scene.header;
    const bw = w * 0.84;
    const bh = h * 0.46;
    const bx = cx - bw / 2;
    const by = cy - bh / 2 - h * 0.05;
    ctx.fillStyle = '#eff6ff';
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#2563eb';
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.044)}px Inter, sans-serif`;
    ctx.fillText('KEY FORMULA / EQUATION', cx, by + bh * 0.25);

    ctx.fillStyle = '#0f172a';
    const fs = Math.round(Math.min(w, h) * (formulaText.length > 26 ? 0.065 : 0.088));
    ctx.font = `800 ${fs}px "Courier New", monospace`;
    ctx.fillText(formulaText.slice(0, 38), cx, by + bh * 0.64);

    if (p > 0.4) {
      const [c1, c2] = extractShortCallouts(scene);
      ctx.fillStyle = '#475569';
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.044)}px Inter, sans-serif`;
      ctx.fillText(`Remember: ${c1}  •  ${c2}`, cx, by + bh + h * 0.14);
    }
    ctx.textAlign = 'left';
    penPos = { x: bx + bw * p, y: by + bh * 0.65, color: '#2563eb' };
  } else if (layout === 'code_block') {
    const bw = w * 0.86;
    const bh = h * 0.64;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    // Window traffic lights
    ['#ef4444', '#eab308', '#22c55e'].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(bx + 22 + i * 20, by + 22, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    const rawCode =
      scene.formulaOrCode?.trim() ||
      `# ${scene.header}\nresult = solve("${extractShortCallouts(scene)[0].toLowerCase()}")\nprint(result)`;
    const lines = rawCode.split('\n').slice(0, 5);
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.052)}px "Courier New", monospace`;
    lines.forEach((line, li) => {
      const chars = Math.ceil(line.length * clamp01((p - li * 0.14) * 2.2));
      ctx.fillStyle = li === 0 ? '#7dd3fc' : li === lines.length - 1 ? '#86efac' : '#f8fafc';
      ctx.fillText(line.slice(0, Math.max(0, chars)), bx + 26, by + 70 + li * (bh * 0.145));
    });
    penPos = { x: bx + bw * 0.6, y: by + bh * 0.6, color: '#38bdf8' };
  } else if (layout === 'quiz_card') {
    const bw = w * 0.86;
    const bh = h * 0.78;
    const bx = cx - bw / 2;
    const by = cy - bh / 2;
    ctx.fillStyle = '#fefce8';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#a16207';
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.044)}px Inter, sans-serif`;
    ctx.fillText('QUICK CHECK · PAUSE & SOLVE', cx, by + bh * 0.16);

    ctx.fillStyle = '#0f172a';
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.055)}px Inter, sans-serif`;
    ctx.fillText(scene.header.slice(0, 32), cx, by + bh * 0.3);

    const opts =
      scene.quizOptions && scene.quizOptions.length > 0
        ? scene.quizOptions.slice(0, 4)
        : ['Option A — Core idea', 'Option B — Example', 'Option C — Cause', 'Option D — All of these'];
    const reveal = p > 0.72;
    opts.forEach((opt, oi) => {
      const col = oi % 2;
      const row = Math.floor(oi / 2);
      const ow = bw * 0.42;
      const oh = bh * 0.2;
      const ox = bx + bw * (0.06 + col * 0.46);
      const oy = by + bh * (0.4 + row * 0.26);
      const isCorrect =
        reveal &&
        ((scene.quizAnswer && opt.toLowerCase().includes(scene.quizAnswer.toLowerCase())) ||
          (!scene.quizAnswer && oi === 0));
      ctx.fillStyle = isCorrect ? '#dcfce7' : '#ffffff';
      ctx.strokeStyle = isCorrect ? '#16a34a' : '#cbd5e1';
      ctx.lineWidth = isCorrect ? 4 : 2;
      ctx.beginPath();
      ctx.roundRect(ox, oy, ow, oh, 10);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = isCorrect ? '#14532d' : '#1e293b';
      ctx.font = `700 ${Math.round(Math.min(w, h) * 0.042)}px Inter, sans-serif`;
      ctx.fillText(opt.slice(0, 22), ox + 12, oy + oh * 0.62);
    });
    penPos = { x: bx + bw * 0.5, y: by + bh * 0.72, color: '#16a34a' };
  } else if (layout === 'dialogue') {
    const figH = Math.min(h * 0.56, w * 0.38);
    const leftX = x + w * 0.3;
    const rightX = x + w * 0.7;
    const topY = y + h * 0.34;
    drawStickFigure(ctx, leftX, topY, figH, '#2563eb', clamp01(p * 1.35), false);
    drawStickFigure(ctx, rightX, topY, figH, '#9333ea', clamp01((p - 0.15) * 1.35), true);

    if (p > 0.3) {
      const bp = easeOutCubic((p - 0.3) / 0.35);
      const bw = w * 0.34;
      const bh = h * 0.22;
      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(leftX - bw * 0.42, y + h * 0.08, bw * bp, bh, bh / 2);
      ctx.fill();
      ctx.stroke();
      if (bp > 0.65) {
        const [word1] = extractShortCallouts(scene);
        ctx.fillStyle = '#1d4ed8';
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.075)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(word1, leftX - bw * 0.42 + bw / 2, y + h * 0.08 + bh * 0.64);
      }
      penPos = { x: leftX - bw * 0.42 + bw * bp, y: y + h * 0.08 + bh * 0.7, color: '#2563eb' };
    }
    if (p > 0.55) {
      const bp = easeOutCubic((p - 0.55) / 0.35);
      const bw = w * 0.34;
      const bh = h * 0.22;
      ctx.fillStyle = '#faf5ff';
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(rightX - bw * 0.58, y + h * 0.1, bw * bp, bh, bh / 2);
      ctx.fill();
      ctx.stroke();
      if (bp > 0.65) {
        const [, word2] = extractShortCallouts(scene);
        ctx.fillStyle = '#7e22ce';
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.07)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(word2, rightX - bw * 0.58 + bw / 2, y + h * 0.1 + bh * 0.64);
      }
      penPos = { x: rightX - bw * 0.58 + bw * bp, y: y + h * 0.1 + bh * 0.65, color: '#9333ea' };
    }
    ctx.textAlign = 'left';
  } else if (layout === 'comparison') {
    const gap = w * 0.07;
    const boxW = (w * 0.84 - gap) / 2;
    const boxH = h * 0.54;
    const boxY = y + h * 0.14;
    const leftX = cx - gap / 2 - boxW;
    const rightX = cx + gap / 2;
    const [w1, w2] = extractShortCallouts(scene);

    const p1 = easeOutCubic(p * 1.6);
    ctx.strokeStyle = '#2563eb';
    ctx.fillStyle = '#eff6ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(leftX, boxY, boxW * p1, boxH, 14);
    ctx.fill();
    ctx.stroke();
    if (p1 > 0.7) {
      ctx.fillStyle = '#1d4ed8';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.095)}px "Space Grotesk", Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('WHAT', leftX + boxW / 2, boxY + boxH * 0.44);
      ctx.fillStyle = '#334155';
      ctx.font = `600 ${Math.round(Math.min(w, h) * 0.055)}px Inter, sans-serif`;
      ctx.fillText(w1, leftX + boxW / 2, boxY + boxH * 0.74);
    }
    penPos = { x: leftX + boxW * p1, y: boxY + boxH * 0.8, color: '#2563eb' };

    if (p > 0.35) {
      const p2 = easeOutCubic((p - 0.35) / 0.45);
      ctx.strokeStyle = '#f97316';
      ctx.fillStyle = '#fff7ed';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(rightX, boxY, boxW * p2, boxH, 14);
      ctx.fill();
      ctx.stroke();
      if (p2 > 0.7) {
        ctx.fillStyle = '#c2410c';
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.095)}px "Space Grotesk", Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('HOW', rightX + boxW / 2, boxY + boxH * 0.44);
        ctx.fillStyle = '#334155';
        ctx.font = `600 ${Math.round(Math.min(w, h) * 0.055)}px Inter, sans-serif`;
        ctx.fillText(w2, rightX + boxW / 2, boxY + boxH * 0.74);
      }
      penPos = { x: rightX + boxW * p2, y: boxY + boxH * 0.8, color: '#f97316' };
    }
    if (p > 0.72) {
      const ap = easeOutCubic((p - 0.72) / 0.28);
      const ay = boxY + boxH + h * 0.14;
      const ax1 = x + w * 0.16;
      const ax2 = ax1 + w * 0.68 * ap;
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ax1, ay);
      ctx.lineTo(ax2, ay);
      ctx.stroke();
      if (ap > 0.85) {
        ctx.beginPath();
        ctx.moveTo(ax2 - 14, ay - 10);
        ctx.lineTo(ax2, ay);
        ctx.lineTo(ax2 - 14, ay + 10);
        ctx.stroke();
      }
    }
    ctx.textAlign = 'left';
  } else if (layout === 'checklist') {
    const docW = Math.min(w * 0.56, h * 0.68);
    const docH = h * 0.76;
    const docX = cx - docW * 0.58;
    const docY = y + (h - docH) / 2;
    const dp = easeOutCubic(p * 1.6);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(docX, docY, docW, docH * dp, 12);
    ctx.fill();
    ctx.stroke();

    if (dp > 0.5) {
      ctx.fillStyle = '#dc2626';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.068)}px "Space Grotesk", Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(extractShortCallouts(scene)[0], docX + docW / 2, docY + docH * 0.17);
      ctx.textAlign = 'left';
    }
    const lineCount = 4;
    for (let li = 0; li < lineCount; li++) {
      const lp = clamp01((p - 0.25 - li * 0.11) / 0.18);
      if (lp <= 0) continue;
      const ly = docY + docH * (0.31 + li * 0.12);
      const lx1 = docX + docW * 0.14;
      const lx2 = lx1 + docW * 0.72 * lp;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(lx1, ly);
      ctx.lineTo(lx2, ly);
      ctx.stroke();
      penPos = { x: lx2, y: ly, color: '#2563eb' };
    }
    if (p > 0.62) {
      // Blue signature wave
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 3;
      const sp = clamp01((p - 0.62) / 0.25);
      ctx.beginPath();
      const sx0 = docX + docW * 0.16;
      const sy0 = docY + docH * 0.84;
      for (let i = 0; i <= 18 * sp; i++) {
        const t = i / 18;
        const sx = sx0 + t * docW * 0.45;
        const sy = sy0 + Math.sin(t * Math.PI * 5) * 6;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    if (p > 0.65) {
      const checkR = Math.min(w, h) * 0.15;
      const chX = docX + docW + checkR * 0.3;
      const chY = docY + docH * 0.62;
      drawCheckStamp(ctx, chX, chY, checkR, (p - 0.65) / 0.35);
      penPos = { x: chX + checkR * 0.4, y: chY - checkR * 0.2, color: '#16a34a' };
    }
  } else if (layout === 'staircase') {
    const steps = 4;
    const startX = x + w * 0.12;
    const startY = y + h * 0.78;
    const stepW = (w * 0.72) / steps;
    const stepH = (h * 0.5) / steps;
    const drawnSteps = Math.max(0.05, clamp01(p * 1.4) * steps);

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    let lastX = startX;
    let lastY = startY;
    for (let s = 0; s < steps; s++) {
      const local = clamp01(drawnSteps - s);
      if (local <= 0) break;
      const sx1 = startX + s * stepW;
      const sy1 = startY - s * stepH;
      const hx = sx1 + stepW * Math.min(1, local * 2);
      ctx.lineTo(hx, sy1);
      lastX = hx;
      lastY = sy1;
      if (local > 0.5) {
        const vy = sy1 - stepH * clamp01((local - 0.5) * 2);
        ctx.lineTo(sx1 + stepW, vy);
        lastX = sx1 + stepW;
        lastY = vy;
      }
    }
    ctx.stroke();
    penPos = { x: lastX, y: lastY, color: '#ef4444' };

    // Start circle
    ctx.fillStyle = '#dcfce7';
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(startX, startY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#16a34a';
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.055)}px Inter, sans-serif`;
    ctx.fillText('START', startX - 10, startY + 34);

    if (p > 0.45) {
      drawStickFigure(
        ctx,
        startX + stepW * 1.4,
        startY - stepH * 1.4 - h * 0.34,
        h * 0.34,
        '#2563eb',
        (p - 0.45) / 0.35,
        true,
      );
    }
    if (p > 0.72) {
      const flagX = startX + steps * stepW;
      const flagY = startY - steps * stepH;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(flagX, flagY);
      ctx.lineTo(flagX, flagY - h * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(flagX, flagY - h * 0.2);
      ctx.lineTo(flagX + 38, flagY - h * 0.14);
      ctx.lineTo(flagX, flagY - h * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.fillText('FINISH', flagX - 54, flagY + 26);
    }
  } else if (layout === 'mountain') {
    const baseY = y + h * 0.78;
    const peakX = cx;
    const peakY = y + h * 0.16;
    const leftBase = x + w * 0.12;
    const rightBase = x + w * 0.88;
    const mp = easeOutCubic(p * 1.4);

    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(leftBase, baseY);
    if (mp < 0.5) {
      const t = mp / 0.5;
      const px = leftBase + (peakX - leftBase) * t;
      const py = baseY + (peakY - baseY) * t;
      ctx.lineTo(px, py);
      penPos = { x: px, y: py, color: '#1c1917' };
    } else {
      ctx.lineTo(peakX, peakY);
      const t = (mp - 0.5) / 0.5;
      const px = peakX + (rightBase - peakX) * t;
      const py = peakY + (baseY - peakY) * t;
      ctx.lineTo(px, py);
      penPos = { x: px, y: py, color: '#1c1917' };
    }
    ctx.stroke();

    if (p > 0.45) {
      const pathP = easeOutCubic((p - 0.45) / 0.35);
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(leftBase + w * 0.08, baseY);
      ctx.lineTo(leftBase + w * 0.08 + (peakX - leftBase - w * 0.08) * pathP, baseY - (baseY - peakY - 12) * pathP);
      ctx.stroke();
    }
    if (p > 0.7) {
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX, peakY - h * 0.14);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(peakX, peakY - h * 0.14);
      ctx.lineTo(peakX + 34, peakY - h * 0.09);
      ctx.lineTo(peakX, peakY - h * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.068)}px "Space Grotesk", Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(extractShortCallouts(scene)[0], cx, y + h * 0.92);
      ctx.textAlign = 'left';
    }
  } else if (layout === 'wall_break') {
    const wallX = x + w * 0.12;
    const wallY = y + h * 0.24;
    const wallW = w * 0.76;
    const wallH = h * 0.5;
    const rows = 4;
    const cols = 4;
    const brickW = wallW / cols;
    const brickH = wallH / rows;
    const totalBricks = rows * cols;
    const showBricks = Math.ceil(clamp01(p * 1.65) * totalBricks);

    ctx.strokeStyle = '#ea580c';
    ctx.fillStyle = '#fff7ed';
    ctx.lineWidth = 3.5;
    let count = 0;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 1 ? brickW * 0.35 : 0;
      for (let c = 0; c < cols; c++) {
        if (count >= showBricks) break;
        count++;
        const bx = wallX + c * brickW + (c === 0 ? 0 : offset * 0.4);
        const by = wallY + r * brickH;
        const bw = Math.min(brickW - 6, wallX + wallW - bx);
        ctx.fillRect(bx, by, bw, brickH - 5);
        ctx.strokeRect(bx, by, bw, brickH - 5);
        penPos = { x: bx + bw, y: by + brickH / 2, color: '#ea580c' };
      }
    }
    // Red lightning crack down the center
    if (p > 0.58) {
      const cp = easeOutCubic((p - 0.58) / 0.32);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 6;
      const crackPts: [number, number][] = [
        [cx - 8, wallY - 10],
        [cx + 16, wallY + wallH * 0.28],
        [cx - 18, wallY + wallH * 0.54],
        [cx + 14, wallY + wallH * 0.78],
        [cx - 6, wallY + wallH + 10],
      ];
      ctx.beginPath();
      ctx.moveTo(crackPts[0]![0], crackPts[0]![1]);
      const segs = cp * (crackPts.length - 1);
      for (let s = 1; s < crackPts.length; s++) {
        if (segs >= s) {
          ctx.lineTo(crackPts[s]![0], crackPts[s]![1]);
        } else {
          const prev = crackPts[s - 1]!;
          const cur = crackPts[s]!;
          const t = clamp01(segs - (s - 1));
          const lx = prev[0] + (cur[0] - prev[0]) * t;
          const ly = prev[1] + (cur[1] - prev[1]) * t;
          ctx.lineTo(lx, ly);
          penPos = { x: lx, y: ly, color: '#dc2626' };
          break;
        }
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#dc2626';
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.08)}px "Space Grotesk", Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(extractShortCallouts(scene)[0], cx, y + h * 0.14);
    ctx.textAlign = 'left';
  } else if (layout === 'podium') {
    const baseY = y + h * 0.8;
    const p1 = easeOutCubic(p * 1.6);
    const barW = w * 0.22;
    const bars = [
      { idx: 1, x: cx - barW * 1.5, h: h * 0.22 * p1, num: '2', color: '#475569' },
      { idx: 0, x: cx - barW * 0.5, h: h * 0.34 * p1, num: '1', color: '#eab308' },
      { idx: 2, x: cx + barW * 0.5, h: h * 0.16 * p1, num: '3', color: '#64748b' },
    ];
    for (const b of bars) {
      ctx.fillStyle = b.idx === 0 ? '#fef9c3' : '#f1f5f9';
      ctx.strokeStyle = b.idx === 0 ? '#ca8a04' : '#334155';
      ctx.lineWidth = 4;
      ctx.fillRect(b.x, baseY - b.h, barW, b.h);
      ctx.strokeRect(b.x, baseY - b.h, barW, b.h);
      if (p1 > 0.6) {
        ctx.fillStyle = b.color;
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.085)}px "Space Grotesk", Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(b.num, b.x + barW / 2, baseY - b.h * 0.4);
      }
    }
    if (p > 0.42) {
      drawStickFigure(ctx, cx, baseY - h * 0.34 - h * 0.33, h * 0.33, '#16a34a', (p - 0.42) / 0.35, true);
    }
    if (p > 0.68) {
      // Confetti dots
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const dist = (0.28 + (i % 3) * 0.1) * Math.min(w, h) * easeOutCubic((p - 0.68) / 0.32);
        ctx.fillStyle = STEP_COLORS[i % STEP_COLORS.length]!;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * dist, y + h * 0.3 + Math.sin(angle) * dist * 0.55, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#16a34a';
      ctx.font = `800 ${Math.round(Math.min(w, h) * 0.07)}px "Space Grotesk", Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('KEY TAKEAWAY', cx, y + h * 0.93);
    }
    ctx.textAlign = 'left';
  } else {
    // Video 2 inspired 3-step connected flow diagram with keyword-matched icons
    const callouts = extractShortCallouts(scene);
    const icons = [
      matchSceneIcon(`${scene.header} ${callouts[0]}`, sceneIndex),
      matchSceneIcon(`${scene.visualPrompt ?? ''} ${callouts[1]}`, sceneIndex + 1),
      matchSceneIcon(`${scene.narration} ${callouts[2]}`, sceneIndex + 2),
    ];
    const colW = w / 3;
    const iconY = y + h * 0.44;
    const iconR = Math.min(colW * 0.32, h * 0.25);

    for (let i = 0; i < 3; i++) {
      const sp = clamp01((p - i * 0.22) / 0.42);
      if (sp <= 0) continue;
      const icx = x + colW * (i + 0.5);
      // Soft tinted circle behind each icon
      ctx.fillStyle = `${STEP_COLORS[(sceneIndex + i) % STEP_COLORS.length]!}1a`;
      ctx.strokeStyle = STEP_COLORS[(sceneIndex + i) % STEP_COLORS.length]!;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(icx, iconY, iconR * 1.18 * easeOutCubic(sp), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      drawKeywordSceneIcon(
        ctx,
        icons[i]!,
        icx,
        iconY,
        iconR * 0.85,
        sp,
        STEP_COLORS[(sceneIndex + i) % STEP_COLORS.length]!,
        theme.isLight ? theme.ink : '#1c1917',
      );
      if (sp > 0.5) {
        ctx.fillStyle = '#1c1917';
        ctx.font = `800 ${Math.round(Math.min(w, h) * 0.052)}px "Space Grotesk", Inter, sans-serif`;
        ctx.textAlign = 'center';
        const label = callouts[i] || getSceneIconLabel(icons[i]!).toUpperCase().slice(0, 12);
        ctx.fillText(label, icx, iconY + iconR * 1.56);
      }
      if (i < 2 && sp > 0.72) {
        const ax1 = icx + iconR * 1.28;
        const ax2 = x + colW * (i + 1.5) - iconR * 1.28;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax1, iconY);
        ctx.lineTo(ax2, iconY);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax2 - 10, iconY - 8);
        ctx.lineTo(ax2, iconY);
        ctx.lineTo(ax2 - 10, iconY + 8);
        ctx.stroke();
      }
      penPos = { x: icx + iconR * 0.5, y: iconY + iconR * 0.5, color: STEP_COLORS[(sceneIndex + i) % STEP_COLORS.length]! };
    }
    ctx.textAlign = 'left';
  }

  if (showPen && penPos && p > 0.03 && p < 0.96) {
    drawMarkerPen(ctx, penPos.x, penPos.y, penPos.color, Math.min(w, h) / 620);
  }
  ctx.restore();
}

function drawKaraokeCaptions(
  ctx: CanvasRenderingContext2D,
  narration: string,
  progress: number,
  cx: number,
  topY: number,
  maxWidth: number,
  fontSize: number,
  isDark: boolean,
  highlightColor: string,
) {
  const words = narration.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  ctx.save();
  ctx.font = `700 ${fontSize}px Inter, "Noto Sans Gurmukhi", "Noto Sans Devanagari", sans-serif`;
  const activeIdx = Math.min(words.length - 1, Math.floor(clamp01(progress) * words.length));

  // Show a crisp rolling window of ~10 words around the active word so captions never crowd
  const winSize = maxWidth < 680 ? 8 : 12;
  const pageIdx = Math.floor(activeIdx / winSize);
  const sliceWords = words.slice(pageIdx * winSize, pageIdx * winSize + winSize);
  const localActive = activeIdx - pageIdx * winSize;

  // Wrap slice into up to 2 centered lines
  const lines: { word: string; isActive: boolean }[][] = [[]];
  let curW = 0;
  sliceWords.forEach((word, i) => {
    const ww = ctx.measureText(`${word} `).width;
    if (curW + ww > maxWidth && lines[lines.length - 1]!.length > 0 && lines.length < 2) {
      lines.push([]);
      curW = 0;
    }
    lines[lines.length - 1]!.push({ word, isActive: i === localActive });
    curW += ww;
  });

  const lineH = fontSize * 1.55;
  lines.forEach((line, li) => {
    const spaceW = ctx.measureText(' ').width;
    const totalW =
      line.reduce((sum, item) => sum + ctx.measureText(item.word).width, 0) +
      Math.max(0, line.length - 1) * spaceW;
    let x = cx - totalW / 2;
    const y = topY + li * lineH;

    for (const item of line) {
      const ww = ctx.measureText(item.word).width;
      if (item.isActive) {
        ctx.fillStyle = highlightColor;
        ctx.beginPath();
        ctx.roundRect(x - 7, y - fontSize * 0.88, ww + 14, fontSize * 1.25, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = isDark ? '#f8fafc' : '#1c1917';
      }
      ctx.fillText(item.word, x, y);
      x += ww + spaceW;
    }
  });
  ctx.restore();
}

export interface CanvasBrandKit {
  brandName?: string;
  primaryColor?: string;
  accentColor?: string;
  introTagline?: string;
  outroCta?: string;
  outroHandle?: string;
}

function safeCanvasHex(raw: string | undefined, fallback: string): string {
  const c = (raw ?? '').trim();
  return /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : fallback;
}

export function drawRecapOutroFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  projectTitle: string,
  scenes: StoryboardScene[],
  progress: number,
  brandKit?: CanvasBrandKit,
) {
  const brandName = brandKit?.brandName?.trim() || 'Brilliant P';
  const primaryColor = safeCanvasHex(brandKit?.primaryColor, '#2563eb');
  const accentColor = safeCanvasHex(brandKit?.accentColor, '#facc15');
  const tagline = brandKit?.introTagline?.trim() || projectTitle.slice(0, 40) || 'Discover. Learn. Build. Grow.';
  const outroCta = brandKit?.outroCta?.trim() || 'Save & Share!';
  const outroHandle = brandKit?.outroHandle?.trim() || '';

  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0a1026');
  grad.addColorStop(1, '#1a1f47');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle top progress bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w * clamp01(progress), 7);

  ctx.textAlign = 'center';
  const titleSize = Math.round(Math.min(w, h) * 0.068);
  ctx.fillStyle = accentColor;
  ctx.font = `800 ${titleSize}px "Space Grotesk", Inter, sans-serif`;
  ctx.fillText('RECAP', w / 2, h * 0.16);

  const list = scenes.slice(0, 5);
  const itemSize = Math.round(Math.min(w, h) * 0.052);
  const startY = h * 0.28;
  const gapY = Math.min(h * 0.095, 78);
  list.forEach((s, i) => {
    const ip = easeOutCubic((progress - i * 0.12) / 0.35);
    if (ip <= 0) return;
    ctx.globalAlpha = ip;
    ctx.fillStyle = STEP_COLORS[i % STEP_COLORS.length]!;
    ctx.font = `700 ${itemSize}px "Space Grotesk", Inter, sans-serif`;
    ctx.fillText(`${i + 1}. ${s.header}`, w / 2, startY + i * gapY);
  });
  ctx.globalAlpha = 1;

  // Brand footer + CTA pill
  const footY = h * 0.77;
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.round(Math.min(w, h) * 0.072)}px "Space Grotesk", Inter, sans-serif`;
  ctx.fillText(brandName.slice(0, 32), w / 2, footY);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 ${Math.round(Math.min(w, h) * 0.03)}px Inter, sans-serif`;
  ctx.fillText(
    outroHandle ? `${tagline.slice(0, 36)}  ·  ${outroHandle.slice(0, 28)}` : tagline.slice(0, 52),
    w / 2,
    footY + Math.min(w, h) * 0.054,
  );

  const pillW = Math.min(w * 0.62, 340);
  const pillH = Math.max(40, Math.round(Math.min(w, h) * 0.072));
  ctx.fillStyle = primaryColor;
  ctx.beginPath();
  ctx.roundRect(w / 2 - pillW / 2, footY + Math.min(w, h) * 0.092, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(pillH * 0.4)}px Inter, sans-serif`;
  ctx.fillText(outroCta.slice(0, 28), w / 2, footY + Math.min(w, h) * 0.092 + pillH * 0.64);
  ctx.restore();
}

export function drawAnimatedBoardFrame(input: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  boardMode: WhiteboardBoardMode;
  projectTitle: string;
  brandOverlay?: boolean;
  outroHandle?: string;
  logoImg?: HTMLImageElement;
  sceneImg?: HTMLImageElement;
  scene: StoryboardScene;
  scenes: StoryboardScene[];
  sceneIndex: number;
  localTime: number;
  duration: number;
  totalTime: number;
  totalDuration: number;
  theme: SceneDrawTheme;
  penInHand: boolean;
  brandKit?: CanvasBrandKit;
}) {
  const { ctx, w, h, boardMode, scene, scenes, sceneIndex, localTime, duration, totalTime, totalDuration, theme, penInHand, brandKit } = input;
  const isVertical = h > w;

  // Show the Recap Outro for the final 2.4s on multi-scene videos (when >= 10s total)
  if (boardMode === 'brilliant_reel' && scenes.length >= 2 && totalDuration >= 10 && totalTime > totalDuration - 2.4) {
    const outroP = (totalTime - (totalDuration - 2.4)) / 2.4;
    drawRecapOutroFrame(ctx, w, h, input.projectTitle, scenes, outroP, brandKit);
    return;
  }

  const drawProgress = clamp01(localTime / Math.min(3.2, Math.max(1.8, duration * 0.68)));
  const captionProgress = clamp01(localTime / Math.max(0.5, duration));
  const sceneFadeIn = clamp01(localTime / 0.25);
  const stepColor = STEP_COLORS[sceneIndex % STEP_COLORS.length]!;
  const layout = pickStorySceneLayout(scene, sceneIndex, scenes.length);

  ctx.save();
  ctx.globalAlpha = 1;

  if (boardMode === 'brilliant_reel') {
    // Video 3 inspired starry deep-navy frame + cream rounded whiteboard card + step pills + karaoke captions
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#090f24');
    grad.addColorStop(1, '#151b3d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle starry background
    for (const s of STAR_POINTS) {
      ctx.fillStyle = `rgba(226,232,240,${s.a})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const padX = Math.round(w * (isVertical ? 0.065 : 0.055));
    ctx.textAlign = 'center';
    const metaSize = Math.round(Math.min(w, h) * 0.028);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `700 ${metaSize}px Inter, sans-serif`;
    const customBrandUpper = (brandKit?.brandName?.trim() || 'BRILLIANT P').toUpperCase();
    const brandText =
      input.brandOverlay && (input.outroHandle?.trim() || brandKit?.outroHandle?.trim())
        ? (input.outroHandle?.trim() || brandKit?.outroHandle?.trim() || customBrandUpper).toUpperCase()
        : customBrandUpper;
    ctx.fillText(`${brandText}  •  ${input.projectTitle.toUpperCase().slice(0, 26)}`, w / 2, h * (isVertical ? 0.052 : 0.058));

    // Scene pill badge (e.g. "S1 of 4")
    const pillText = `S${sceneIndex + 1} of ${scenes.length}`;
    const pillW = Math.max(92, Math.round(Math.min(w, h) * 0.16));
    const pillH = Math.max(26, Math.round(Math.min(w, h) * 0.042));
    const pillY = h * (isVertical ? 0.068 : 0.075);
    ctx.fillStyle = stepColor;
    ctx.beginPath();
    ctx.roundRect(w / 2 - pillW / 2, pillY, pillW, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(pillH * 0.5)}px Inter, sans-serif`;
    ctx.fillText(pillText, w / 2, pillY + pillH * 0.68);

    // Bold white headline
    const headerSize = Math.round(Math.min(w, h) * (isVertical ? 0.064 : 0.058));
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${headerSize}px "Space Grotesk", Inter, sans-serif`;
    ctx.fillText(scene.header.toUpperCase().slice(0, 28), w / 2, pillY + pillH + headerSize * 1.18);

    // Cream rounded whiteboard card with pastel colored border
    const cardTop = pillY + pillH + headerSize * 1.55;
    const cardH = h * (isVertical ? 0.49 : 0.54);
    const cardW = w - padX * 2;
    ctx.fillStyle = '#fffdf7';
    ctx.strokeStyle = stepColor;
    ctx.lineWidth = Math.max(4, Math.round(Math.min(w, h) * 0.0065));
    ctx.beginPath();
    ctx.roundRect(padX, cardTop, cardW, cardH, 26);
    ctx.fill();
    ctx.stroke();

    // Scene illustration or uploaded image inside card
    ctx.save();
    ctx.globalAlpha = sceneFadeIn;
    if (input.sceneImg) {
      const boxW = cardW * 0.78;
      const boxH = cardH * 0.72;
      const sc = 0.9 + 0.1 * easeOutCubic(drawProgress);
      const dw = boxW * sc;
      const dh = boxH * sc;
      ctx.beginPath();
      ctx.roundRect(w / 2 - dw / 2, cardTop + (cardH - dh) / 2, dw, dh, 16);
      ctx.clip();
      ctx.drawImage(input.sceneImg, w / 2 - dw / 2, cardTop + (cardH - dh) / 2, dw, dh);
    } else {
      drawStoryIllustration(
        ctx,
        layout,
        scene,
        sceneIndex,
        padX + 20,
        cardTop + 16,
        cardW - 40,
        cardH - 32,
        drawProgress,
        theme,
        penInHand,
      );
    }
    ctx.restore();

    // Step indicator pill row below whiteboard
    const dotRowY = cardTop + cardH + Math.min(w, h) * 0.055;
    const maxDots = Math.min(scenes.length, 7);
    const dotR = Math.max(16, Math.round(Math.min(w, h) * (isVertical ? 0.032 : 0.025)));
    const dotGap = dotR * 2.55;
    const rowStartX = w / 2 - ((maxDots - 1) * dotGap) / 2;
    for (let i = 0; i < maxDots; i++) {
      const dx = rowStartX + i * dotGap;
      const active = i === sceneIndex;
      ctx.fillStyle = STEP_COLORS[i % STEP_COLORS.length]!;
      ctx.globalAlpha = active ? 1 : 0.55;
      ctx.beginPath();
      ctx.arc(dx, dotRowY, active ? dotR * 1.15 : dotR * 0.92, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(dotR * 0.72)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`S${i + 1}`, dx, dotRowY + dotR * 0.25);
    }

    // Word-by-word karaoke captions below step pills
    const capFontSize = Math.round(Math.min(w, h) * (isVertical ? 0.044 : 0.034));
    drawKaraokeCaptions(
      ctx,
      scene.narration || scene.header,
      captionProgress,
      w / 2,
      dotRowY + dotR * 2.15,
      cardW * 0.96,
      capFontSize,
      true,
      '#2563eb',
    );
    ctx.textAlign = 'left';

    // Top-right logo if uploaded
    if (input.brandOverlay && input.logoImg) {
      const lh = 34;
      const lw = Math.min(110, (input.logoImg.width / Math.max(1, input.logoImg.height)) * lh);
      ctx.drawImage(input.logoImg, w - padX - lw, 16, lw, lh);
    }
  } else {
    // Video 2 inspired clean cream whiteboard paper + bold accent header + yellow underline + 3-step / story diagram
    ctx.fillStyle = '#f8f3e6';
    ctx.fillRect(0, 0, w, h);

    // Subtle paper grain grid
    ctx.strokeStyle = 'rgba(28,25,23,0.04)';
    ctx.lineWidth = 1;
    for (let gx = 48; gx < w; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 48; gy < h; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const pad = Math.round(Math.min(w, h) * 0.065);
    const headerSize = Math.round(Math.min(w, h) * (isVertical ? 0.072 : 0.074));
    const headerWords = scene.header.toUpperCase().split(/\s+/).filter(Boolean);
    const headerY = pad + headerSize * 0.95;

    // Centered bold header with last word highlighted in red (like Video 2!)
    ctx.font = `800 ${headerSize}px "Space Grotesk", Inter, sans-serif`;
    const joined = headerWords.join(' ');
    const fullW = ctx.measureText(joined).width;
    let hx = w / 2 - fullW / 2;
    headerWords.forEach((word, wi) => {
      const isAccent = wi === headerWords.length - 1;
      ctx.fillStyle = isAccent ? '#dc2626' : '#1c1917';
      ctx.fillText(word, hx, headerY);
      hx += ctx.measureText(`${word} `).width;
    });

    // Hand-drawn yellow underline stroke
    const uProgress = easeOutCubic(drawProgress * 1.35);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(6, headerSize * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w / 2 - fullW * 0.52, headerY + headerSize * 0.24);
    ctx.lineTo(w / 2 - fullW * 0.52 + fullW * 1.04 * uProgress, headerY + headerSize * 0.22);
    ctx.stroke();

    // Small brand/scene tag
    ctx.fillStyle = '#78716c';
    ctx.font = `700 ${Math.round(Math.min(w, h) * 0.022)}px Inter, sans-serif`;
    ctx.fillText(`${input.projectTitle.toUpperCase().slice(0, 32)}  ·  SCENE ${sceneIndex + 1}/${scenes.length}`, pad, pad * 0.72);
    if (input.brandOverlay && input.logoImg) {
      const lh = 32;
      const lw = Math.min(100, (input.logoImg.width / Math.max(1, input.logoImg.height)) * lh);
      ctx.drawImage(input.logoImg, w - pad - lw, pad * 0.3, lw, lh);
    } else {
      const brandLabel = input.outroHandle?.trim() || brandKit?.outroHandle?.trim() || brandKit?.brandName?.trim() || 'Brilliant P';
      ctx.fillStyle = safeCanvasHex(brandKit?.primaryColor, '#b45309');
      const mw = ctx.measureText(brandLabel).width;
      ctx.fillText(brandLabel, w - pad - mw, pad * 0.72);
    }

    // Center storytelling canvas (open cream paper — zero boxed clutter!)
    const artTop = headerY + headerSize * 0.55;
    const artH = h - artTop - h * 0.19;
    ctx.save();
    ctx.globalAlpha = sceneFadeIn;
    if (input.sceneImg) {
      const bw = w * 0.62;
      const bh = artH * 0.86;
      ctx.beginPath();
      ctx.roundRect(w / 2 - bw / 2, artTop + (artH - bh) / 2, bw, bh, 18);
      ctx.clip();
      ctx.drawImage(input.sceneImg, w / 2 - bw / 2, artTop + (artH - bh) / 2, bw, bh);
    } else {
      drawStoryIllustration(
        ctx,
        layout,
        scene,
        sceneIndex,
        pad,
        artTop,
        w - pad * 2,
        artH,
        drawProgress,
        theme,
        penInHand,
      );
    }
    ctx.restore();

    // Karaoke captions on warm bottom strip
    const capFontSize = Math.round(Math.min(w, h) * (isVertical ? 0.036 : 0.032));
    drawKaraokeCaptions(
      ctx,
      scene.narration || scene.header,
      captionProgress,
      w / 2,
      h - h * 0.135,
      w - pad * 2.2,
      capFontSize,
      false,
      '#b45309',
    );
  }

  // Bottom progress rail across entire video
  ctx.fillStyle = boardMode === 'brilliant_reel' ? 'rgba(255,255,255,0.14)' : 'rgba(28,25,23,0.12)';
  ctx.fillRect(0, h - 7, w, 7);
  ctx.fillStyle = boardMode === 'brilliant_reel' ? stepColor : '#dc2626';
  ctx.fillRect(0, h - 7, w * clamp01(totalTime / Math.max(1, totalDuration)), 7);
  ctx.restore();
}
