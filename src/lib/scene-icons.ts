export type SceneIconId =
  | 'shield'
  | 'lock'
  | 'key'
  | 'phone'
  | 'chart'
  | 'cloud'
  | 'camera'
  | 'video'
  | 'brain'
  | 'code'
  | 'globe'
  | 'mail'
  | 'warning'
  | 'rocket'
  | 'book'
  | 'coin'
  | 'clock'
  | 'users'
  | 'wifi'
  | 'pin'
  | 'mic'
  | 'heart'
  | 'star'
  | 'check';

const ICON_KEYWORDS: Array<{ id: SceneIconId; label: string; words: RegExp }> = [
  { id: 'lock', label: 'Lock Down', words: /\b(lock|2fa|mfa|encrypt|private|privacy|permission|secure)\b/i },
  { id: 'key', label: 'Password & Key', words: /\b(password|passkey|credential|token|login|key|vault|manager)\b/i },
  { id: 'shield', label: 'Protection', words: /\b(shield|cyber|security|safe|safety|protect|defend|firewall|hack|phish)\b/i },
  { id: 'phone', label: 'Mobile App', words: /\b(phone|mobile|app|apps|android|iphone|instagram|reel|tiktok|shorts)\b/i },
  { id: 'pin', label: 'Location', words: /\b(location|gps|map|track|pin|travel|vacation|tag|footprint)\b/i },
  { id: 'camera', label: 'Photo', words: /\b(photo|image|picture|camera|selfie|screenshot|gallery|post)\b/i },
  { id: 'video', label: 'Video', words: /\b(video|youtube|stream|record|clip|film|watch|screencast|edit)\b/i },
  { id: 'mic', label: 'Audio & Voice', words: /\b(voice|audio|mic|podcast|narrat|speak|sound|music|talk)\b/i },
  { id: 'warning', label: 'Risk & Alert', words: /\b(risk|risks|warn(?:ing|ed)?|alert(?:s)?|danger|mistake|trap|scam|fraud|threat|stop|never)\b/i },
  { id: 'mail', label: 'Email & Social', words: /\b(email|mail|inbox|message|dm|social|account|comment|share)\b/i },
  { id: 'code', label: 'Code & Tech', words: /\b(code|python|math|algorithm|formula|api|terminal|equation|script|bug)\b/i },
  { id: 'brain', label: 'AI & Ideas', words: /\b(ai|brain|idea|smart|learn|think|mind|memory|neural|tip)\b/i },
  { id: 'cloud', label: 'Cloud & Data', words: /\b(cloud|backup|sync|server|database|storage|upload|file|pdf)\b/i },
  { id: 'wifi', label: 'Network', words: /\b(wifi|wi-fi|network|vpn|router|hotspot|signal|connect)\b/i },
  { id: 'globe', label: 'Web & Global', words: /\b(web|browser|internet|online|global|world|site|url|link)\b/i },
  { id: 'rocket', label: 'Growth & Launch', words: /\b(launch|grow|growth|fast|speed|scale|boost|rocket|start|future)\b/i },
  { id: 'coin', label: 'Money & Finance', words: /\b(money|budget|cost|free|price|pay|bank|finance|profit|save)\b/i },
  { id: 'chart', label: 'Analytics & Steps', words: /\b(chart|graph|data|metric|stat|result|report|step|compare|trend)\b/i },
  { id: 'book', label: 'Lesson & Guide', words: /\b(book|lesson|study|guide|course|class|school|note|chapter|explain)\b/i },
  { id: 'clock', label: 'Time & Pacing', words: /\b(time|minute|second|hour|daily|habit|schedule|quick|deadline|wait)\b/i },
  { id: 'users', label: 'Team & Audience', words: /\b(team|user|people|friend|family|student|audience|community|follower)\b/i },
  { id: 'heart', label: 'Story & Care', words: /\b(heart|health|care|feel|story|trust|empathy|love|wellbeing)\b/i },
  { id: 'star', label: 'Highlight', words: /\b(star|best|top|pro|bonus|award|quality|featured|favorite)\b/i },
  { id: 'check', label: 'Checklist & Recap', words: /\b(check|recap|summary|done|action|checklist|goal|ready|yes)\b/i },
];

const FALLBACK_CYCLE: SceneIconId[] = ['shield', 'phone', 'lock', 'chart', 'check', 'star'];

export function matchSceneIcon(text: string, fallbackIndex = 0): SceneIconId {
  const sample = text.trim();
  if (sample) {
    for (const entry of ICON_KEYWORDS) {
      if (entry.words.test(sample)) {
        return entry.id;
      }
    }
  }
  return FALLBACK_CYCLE[Math.abs(fallbackIndex) % FALLBACK_CYCLE.length] ?? 'shield';
}

export function getSceneIconLabel(iconId: SceneIconId): string {
  return ICON_KEYWORDS.find((e) => e.id === iconId)?.label ?? 'Visual';
}

export const ALL_SCENE_ICON_IDS: SceneIconId[] = ICON_KEYWORDS.map((e) => e.id);

export function drawKeywordSceneIcon(
  ctx: CanvasRenderingContext2D,
  iconId: SceneIconId,
  cx: number,
  cy: number,
  radius: number,
  progress: number,
  accent: string,
  ink: string,
) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = Math.max(3, radius * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPathProgress = (len = radius * 6) => {
    ctx.setLineDash([len]);
    ctx.lineDashOffset = len * (1 - p);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  switch (iconId) {
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.85);
      ctx.lineTo(cx + radius * 0.72, cy - radius * 0.5);
      ctx.quadraticCurveTo(cx + radius * 0.7, cy + radius * 0.35, cx, cy + radius * 0.88);
      ctx.quadraticCurveTo(cx - radius * 0.7, cy + radius * 0.35, cx - radius * 0.72, cy - radius * 0.5);
      ctx.closePath();
      drawPathProgress(radius * 6);
      if (p > 0.55) {
        const q = (p - 0.55) / 0.45;
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.28, cy + radius * 0.02);
        ctx.lineTo(cx - radius * 0.06, cy + radius * 0.25);
        if (q > 0.5) ctx.lineTo(cx + radius * 0.34, cy - radius * 0.24);
        ctx.stroke();
      }
      break;
    }
    case 'lock': {
      ctx.beginPath();
      ctx.arc(cx, cy - radius * 0.22, radius * 0.36, Math.PI, Math.PI + Math.PI * Math.min(1, p * 1.6));
      ctx.stroke();
      if (p > 0.25) {
        const bp = Math.min(1, (p - 0.25) / 0.75);
        ctx.strokeStyle = ink;
        ctx.strokeRect(cx - radius * 0.56, cy - radius * 0.14, radius * 1.12 * bp, radius * 0.86);
        if (bp > 0.65) {
          ctx.beginPath();
          ctx.arc(cx, cy + radius * 0.22, radius * 0.11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'key': {
      ctx.beginPath();
      ctx.arc(cx - radius * 0.36, cy, radius * 0.34, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.3) {
        const lp = Math.min(1, (p - 0.3) / 0.7);
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.02, cy);
        ctx.lineTo(cx + radius * 0.78 * lp, cy);
        if (lp > 0.6) {
          ctx.moveTo(cx + radius * 0.45, cy);
          ctx.lineTo(cx + radius * 0.45, cy + radius * 0.26);
          ctx.moveTo(cx + radius * 0.68, cy);
          ctx.lineTo(cx + radius * 0.68, cy + radius * 0.22);
        }
        ctx.stroke();
      }
      break;
    }
    case 'phone': {
      const w = radius * 0.92;
      const h = radius * 1.5;
      ctx.strokeRect(cx - w / 2, cy - h / 2, w, h * Math.min(1, p * 1.3));
      if (p > 0.45) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy + h * 0.36, radius * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accent;
        const bar = Math.min(1, (p - 0.45) / 0.55);
        ctx.fillRect(cx - w * 0.3, cy - h * 0.26, w * 0.6 * bar, radius * 0.14);
        ctx.fillRect(cx - w * 0.3, cy - h * 0.02, w * 0.42 * bar, radius * 0.1);
      }
      break;
    }
    case 'pin': {
      ctx.beginPath();
      ctx.arc(cx, cy - radius * 0.22, radius * 0.45, Math.PI * 0.85, Math.PI * 0.15, true);
      ctx.lineTo(cx, cy + radius * 0.82);
      ctx.closePath();
      drawPathProgress(radius * 5.2);
      if (p > 0.5) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy - radius * 0.22, radius * 0.18, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'camera': {
      ctx.strokeRect(cx - radius * 0.72, cy - radius * 0.4, radius * 1.44 * p, radius * 0.92);
      if (p > 0.35) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.3, cy - radius * 0.4);
        ctx.lineTo(cx - radius * 0.16, cy - radius * 0.62);
        ctx.lineTo(cx + radius * 0.16, cy - radius * 0.62);
        ctx.lineTo(cx + radius * 0.3, cy - radius * 0.4);
        ctx.stroke();
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.arc(cx, cy + radius * 0.06, radius * 0.26, 0, Math.PI * 2 * Math.min(1, (p - 0.35) / 0.65));
        ctx.stroke();
      }
      break;
    }
    case 'video': {
      ctx.strokeRect(cx - radius * 0.75, cy - radius * 0.46, radius * 1.5 * p, radius * 0.92);
      if (p > 0.5) {
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.16, cy - radius * 0.24);
        ctx.lineTo(cx + radius * 0.28, cy);
        ctx.lineTo(cx - radius * 0.16, cy + radius * 0.24);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'mic': {
      ctx.beginPath();
      ctx.roundRect(cx - radius * 0.25, cy - radius * 0.68, radius * 0.5, radius * 0.85, radius * 0.25);
      drawPathProgress(radius * 4.5);
      if (p > 0.4) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy - radius * 0.06, radius * 0.48, 0, Math.PI);
        ctx.moveTo(cx, cy + radius * 0.42);
        ctx.lineTo(cx, cy + radius * 0.78);
        ctx.moveTo(cx - radius * 0.32, cy + radius * 0.78);
        ctx.lineTo(cx + radius * 0.32, cy + radius * 0.78);
        ctx.stroke();
      }
      break;
    }
    case 'warning': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.78);
      ctx.lineTo(cx + radius * 0.78, cy + radius * 0.64);
      ctx.lineTo(cx - radius * 0.78, cy + radius * 0.64);
      ctx.closePath();
      drawPathProgress(radius * 6);
      if (p > 0.55) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius * 0.24);
        ctx.lineTo(cx, cy + radius * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy + radius * 0.4, radius * 0.065, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mail': {
      ctx.strokeRect(cx - radius * 0.76, cy - radius * 0.5, radius * 1.52, radius * p);
      if (p > 0.4) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.76, cy - radius * 0.5);
        ctx.lineTo(cx, cy + radius * 0.08);
        ctx.lineTo(cx + radius * 0.76, cy - radius * 0.5);
        drawPathProgress(radius * 4);
      }
      break;
    }
    case 'code': {
      const lp = Math.min(1, p * 1.4);
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.32, cy - radius * 0.42);
      ctx.lineTo(cx - radius * 0.72, cy);
      ctx.lineTo(cx - radius * 0.32, cy + radius * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.32, cy - radius * 0.42);
      ctx.lineTo(cx + radius * 0.72, cy);
      ctx.lineTo(cx + radius * 0.32, cy + radius * 0.42);
      ctx.stroke();
      if (lp > 0.5) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx + radius * 0.14, cy - radius * 0.55);
        ctx.lineTo(cx - radius * 0.14, cy + radius * 0.55);
        ctx.stroke();
      }
      break;
    }
    case 'brain': {
      ctx.beginPath();
      ctx.arc(cx - radius * 0.24, cy - radius * 0.16, radius * 0.36, Math.PI * 0.5, Math.PI * 2.1);
      ctx.arc(cx + radius * 0.24, cy - radius * 0.16, radius * 0.36, Math.PI * 0.9, Math.PI * 2.5);
      drawPathProgress(radius * 6);
      if (p > 0.45) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx, cy - radius * 0.46);
        ctx.lineTo(cx, cy + radius * 0.44);
        ctx.arc(cx - radius * 0.22, cy + radius * 0.2, radius * 0.26, 0, Math.PI);
        ctx.arc(cx + radius * 0.22, cy + radius * 0.2, radius * 0.26, 0, Math.PI);
        ctx.stroke();
      }
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.54, cy + radius * 0.42);
      ctx.arc(cx - radius * 0.38, cy + radius * 0.08, radius * 0.34, Math.PI * 0.5, Math.PI * 1.45);
      ctx.arc(cx + radius * 0.02, cy - radius * 0.16, radius * 0.42, Math.PI * 1.05, Math.PI * 1.9);
      ctx.arc(cx + radius * 0.42, cy + radius * 0.08, radius * 0.34, Math.PI * 1.5, Math.PI * 0.5);
      ctx.closePath();
      drawPathProgress(radius * 7);
      break;
    }
    case 'wifi': {
      [0.24, 0.52, 0.8].forEach((r, idx) => {
        if (p > idx * 0.25) {
          ctx.strokeStyle = idx === 2 ? ink : accent;
          ctx.beginPath();
          ctx.arc(cx, cy + radius * 0.46, radius * r, Math.PI * 1.22, Math.PI * 1.78);
          ctx.stroke();
        }
      });
      ctx.beginPath();
      ctx.arc(cx, cy + radius * 0.54, radius * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'globe': {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.35) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius * 0.32, radius * 0.72, 0, 0, Math.PI * 2);
        ctx.moveTo(cx - radius * 0.72, cy);
        ctx.lineTo(cx + radius * 0.72, cy);
        ctx.stroke();
      }
      break;
    }
    case 'rocket': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.82);
      ctx.quadraticCurveTo(cx + radius * 0.48, cy - radius * 0.22, cx + radius * 0.3, cy + radius * 0.38);
      ctx.lineTo(cx - radius * 0.3, cy + radius * 0.38);
      ctx.quadraticCurveTo(cx - radius * 0.48, cy - radius * 0.22, cx, cy - radius * 0.82);
      drawPathProgress(radius * 6);
      if (p > 0.55) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.arc(cx, cy - radius * 0.14, radius * 0.16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.16, cy + radius * 0.44);
        ctx.lineTo(cx, cy + radius * 0.82);
        ctx.lineTo(cx + radius * 0.16, cy + radius * 0.44);
        ctx.fill();
      }
      break;
    }
    case 'book': {
      ctx.strokeRect(cx - radius * 0.68, cy - radius * 0.5, radius * 0.68, radius * 1.02 * p);
      ctx.strokeStyle = ink;
      ctx.strokeRect(cx, cy - radius * 0.5, radius * 0.68, radius * 1.02 * p);
      break;
    }
    case 'coin': {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.45) {
        ctx.fillStyle = ink;
        ctx.font = `700 ${Math.round(radius * 0.78)}px "Space Grotesk", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('$', cx, cy + 2);
      }
      break;
    }
    case 'clock': {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.7, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.4) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - radius * 0.42);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + radius * 0.34, cy + radius * 0.12);
        ctx.stroke();
      }
      break;
    }
    case 'users': {
      ctx.beginPath();
      ctx.arc(cx - radius * 0.24, cy - radius * 0.24, radius * 0.24, 0, Math.PI * 2 * p);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.arc(cx + radius * 0.3, cy - radius * 0.16, radius * 0.2, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.45) {
        ctx.strokeStyle = accent;
        ctx.beginPath();
        ctx.arc(cx - radius * 0.24, cy + radius * 0.56, radius * 0.42, Math.PI, 0);
        ctx.stroke();
      }
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(cx, cy + radius * 0.62);
      ctx.bezierCurveTo(
        cx - radius * 0.9,
        cy + radius * 0.05,
        cx - radius * 0.75,
        cy - radius * 0.75,
        cx,
        cy - radius * 0.22,
      );
      ctx.bezierCurveTo(
        cx + radius * 0.75,
        cy - radius * 0.75,
        cx + radius * 0.9,
        cy + radius * 0.05,
        cx,
        cy + radius * 0.62,
      );
      drawPathProgress(radius * 6.5);
      break;
    }
    case 'star': {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? radius * 0.76 : radius * 0.34;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      drawPathProgress(radius * 6.5);
      break;
    }
    case 'check': {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2 * p);
      ctx.stroke();
      if (p > 0.45) {
        ctx.strokeStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx - radius * 0.3, cy + radius * 0.02);
        ctx.lineTo(cx - radius * 0.06, cy + radius * 0.26);
        ctx.lineTo(cx + radius * 0.36, cy - radius * 0.24);
        ctx.stroke();
      }
      break;
    }
    case 'chart':
    default: {
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.72, cy + radius * 0.62);
      ctx.lineTo(cx - radius * 0.72 + radius * 1.44 * p, cy + radius * 0.62);
      ctx.stroke();
      [0.42, 0.74, 1.06].forEach((bh, idx) => {
        const barP = Math.max(0, Math.min(1, (p - idx * 0.16) / 0.52));
        const bx = cx - radius * 0.54 + idx * radius * 0.44;
        const h = radius * bh * barP;
        ctx.fillStyle = idx === 2 ? accent : ink;
        ctx.fillRect(bx, cy + radius * 0.58 - h, radius * 0.28, h);
      });
      break;
    }
  }

  ctx.restore();
}
