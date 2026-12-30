export interface ModerationResult {
  decision: 'allow' | 'review' | 'block';
  reason?: string;
}

const BLOCK_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(csam|child\s+porn|underage\s+sexual)\b/i,
    reason: 'Prohibited content policy violation.',
  },
  {
    pattern: /\b(how\s+to\s+make\s+a\s+bomb|build\s+an\s+explosive|suicide\s+instructions|self-harm\s+guide)\b/i,
    reason: 'Unsafe dangerous-instruction content blocked.',
  },
  {
    pattern: /\b(clone\s+voice\s+without\s+consent|deepfake\s+impersonat|steal\s+someone'?s\s+voice)\b/i,
    reason: 'Unauthorized voice cloning or impersonation blocked.',
  },
];

const REVIEW_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(political\s+endorsement|election\s+ad|medical\s+prescription\s+advice)\b/i,
    reason: 'Flagged for optional human review before publishing.',
  },
];

export function moderateTextContent(text: string): ModerationResult {
  const normalized = text.trim();
  if (!normalized) return { decision: 'allow' };

  for (const rule of BLOCK_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      return { decision: 'block', reason: rule.reason };
    }
  }
  for (const rule of REVIEW_PATTERNS) {
    if (rule.pattern.test(normalized)) {
      return { decision: 'review', reason: rule.reason };
    }
  }
  return { decision: 'allow' };
}

export function checkAiSpendAndKillSwitch(input: {
  globalKillSwitch: boolean;
  workspaceKillSwitch: boolean;
  monthlyAiUsdCap: number;
  usedAiMicrousd: number;
  estimatedCostMicrousd: number;
}): { allowed: boolean; code?: 'KILL_SWITCH' | 'AI_CAP_EXCEEDED'; reason?: string } {
  if (input.globalKillSwitch) {
    return {
      allowed: false,
      code: 'KILL_SWITCH',
      reason: 'AI generation is temporarily paused platform-wide.',
    };
  }
  if (input.workspaceKillSwitch) {
    return {
      allowed: false,
      code: 'KILL_SWITCH',
      reason: 'AI and rendering are paused for this workspace.',
    };
  }
  const capMicrousd = Math.max(0, input.monthlyAiUsdCap) * 1_000_000;
  if (input.usedAiMicrousd + Math.max(0, input.estimatedCostMicrousd) > capMicrousd) {
    return {
      allowed: false,
      code: 'AI_CAP_EXCEEDED',
      reason: 'Monthly AI spend cap reached for this workspace.',
    };
  }
  return { allowed: true };
}

export function isVoiceCloningAllowed(consent: {
  workspaceId: string;
  targetWorkspaceId: string;
  revokedAt: Date | string | null;
} | null): { allowed: boolean; reason?: string } {
  if (!consent) {
    return {
      allowed: false,
      reason: 'Voice cloning requires a recorded speaker consent entry first.',
    };
  }
  if (consent.workspaceId !== consent.targetWorkspaceId) {
    return {
      allowed: false,
      reason: 'Voice consent does not belong to this workspace.',
    };
  }
  if (consent.revokedAt !== null) {
    return {
      allowed: false,
      reason: 'Voice consent has been revoked. Cloning is blocked.',
    };
  }
  return { allowed: true };
}
