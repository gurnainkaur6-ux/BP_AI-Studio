import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  abuseReports,
  auditLogs,
  moderationEvents,
  usageLedger,
  voiceConsents,
  workspaces,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Safety DB error (${context}):`, error);
  throw new Error('Safety request failed. Please try again later.', { cause: error });
}

export async function recordModerationEvent(input: {
  workspaceId?: string | null;
  actorUserId?: string | null;
  targetType: 'project' | 'render' | 'upload';
  targetRef?: string | null;
  decision: 'allow' | 'review' | 'block';
  reason: string;
}) {
  try {
    const [row] = await db
      .insert(moderationEvents)
      .values({
        workspaceId: input.workspaceId ?? null,
        actorUserId: input.actorUserId ?? null,
        targetType: input.targetType,
        targetRef: input.targetRef ?? null,
        decision: input.decision,
        reason: input.reason.slice(0, 240),
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('recordModerationEvent', error);
  }
}

export async function getWorkspaceSafetyState(workspaceId: string) {
  try {
    const [ws] = await db
      .select({
        killSwitchEnabled: workspaces.killSwitchEnabled,
        monthlyAiUsdCap: workspaces.monthlyAiUsdCap,
      })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    const [aiUsage] = await db
      .select({
        usedAiMicrousd: sql<number>`COALESCE(SUM(CASE WHEN ${usageLedger.unitType} = 'ai_microusd' THEN ${usageLedger.delta} ELSE 0 END), 0)::int`,
      })
      .from(usageLedger)
      .where(eq(usageLedger.workspaceId, workspaceId));

    return {
      globalKillSwitch: process.env['AI_KILL_SWITCH'] === 'true',
      workspaceKillSwitch: ws?.killSwitchEnabled ?? false,
      monthlyAiUsdCap: ws?.monthlyAiUsdCap ?? 25,
      usedAiMicrousd: aiUsage?.usedAiMicrousd ?? 0,
    };
  } catch (error) {
    wrapDbError('getWorkspaceSafetyState', error);
  }
}

export async function setWorkspaceKillSwitch(
  workspaceId: string,
  actorUserId: string,
  enabled: boolean,
) {
  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(workspaces)
        .set({ killSwitchEnabled: enabled, updatedAt: new Date() })
        .where(eq(workspaces.id, workspaceId))
        .returning({
          id: workspaces.id,
          killSwitchEnabled: workspaces.killSwitchEnabled,
        });
      if (!updated) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: enabled ? 'safety.kill_switch_enabled' : 'safety.kill_switch_disabled',
        resource: `workspaces/${workspaceId}`,
        metadataJson: { enabled },
      });
      return updated;
    });
  } catch (error) {
    wrapDbError('setWorkspaceKillSwitch', error);
  }
}

export async function listVoiceConsents(workspaceId: string) {
  try {
    return await db
      .select({
        id: voiceConsents.id,
        subjectName: voiceConsents.subjectName,
        consentAudioAssetId: voiceConsents.consentAudioAssetId,
        consentTextVersion: voiceConsents.consentTextVersion,
        recordedAt: voiceConsents.recordedAt,
        revokedAt: voiceConsents.revokedAt,
      })
      .from(voiceConsents)
      .where(eq(voiceConsents.workspaceId, workspaceId))
      .orderBy(desc(voiceConsents.recordedAt));
  } catch (error) {
    wrapDbError('listVoiceConsents', error);
  }
}

export async function getVoiceConsentById(workspaceId: string, consentId: string) {
  try {
    const [row] = await db
      .select({
        id: voiceConsents.id,
        workspaceId: voiceConsents.workspaceId,
        subjectName: voiceConsents.subjectName,
        revokedAt: voiceConsents.revokedAt,
      })
      .from(voiceConsents)
      .where(and(eq(voiceConsents.workspaceId, workspaceId), eq(voiceConsents.id, consentId)))
      .limit(1);
    return row ?? null;
  } catch (error) {
    wrapDbError('getVoiceConsentById', error);
  }
}

export async function createVoiceConsent(input: {
  workspaceId: string;
  verifierUserId: string;
  subjectName: string;
  consentAudioAssetId?: string | null;
  consentTextVersion?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(voiceConsents)
        .values({
          workspaceId: input.workspaceId,
          verifierUserId: input.verifierUserId,
          subjectName: input.subjectName,
          consentAudioAssetId: input.consentAudioAssetId ?? null,
          consentTextVersion: input.consentTextVersion ?? 'v1.0',
        })
        .returning({
          id: voiceConsents.id,
          subjectName: voiceConsents.subjectName,
          consentAudioAssetId: voiceConsents.consentAudioAssetId,
          consentTextVersion: voiceConsents.consentTextVersion,
          recordedAt: voiceConsents.recordedAt,
          revokedAt: voiceConsents.revokedAt,
        });

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.verifierUserId,
        action: 'voice_consent.recorded',
        resource: `voice_consents/${row.id}`,
        metadataJson: { subjectName: input.subjectName },
      });
      return row;
    });
  } catch (error) {
    wrapDbError('createVoiceConsent', error);
  }
}

export async function revokeVoiceConsent(
  workspaceId: string,
  consentId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [row] = await tx
        .update(voiceConsents)
        .set({ revokedAt: new Date() })
        .where(and(eq(voiceConsents.workspaceId, workspaceId), eq(voiceConsents.id, consentId)))
        .returning({
          id: voiceConsents.id,
          revokedAt: voiceConsents.revokedAt,
        });
      if (!row) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'voice_consent.revoked',
        resource: `voice_consents/${consentId}`,
        metadataJson: {},
      });
      return row;
    });
  } catch (error) {
    wrapDbError('revokeVoiceConsent', error);
  }
}

export async function createAbuseReport(input: {
  workspaceId?: string | null;
  reporterUserId: string;
  targetRef: string;
  category: 'harassment' | 'copyright' | 'deepfake' | 'spam' | 'malware' | 'other';
  details: string;
}) {
  try {
    const [row] = await db
      .insert(abuseReports)
      .values({
        workspaceId: input.workspaceId ?? null,
        reporterUserId: input.reporterUserId,
        targetRef: input.targetRef.slice(0, 160),
        category: input.category,
        details: input.details.slice(0, 1500),
        status: 'open',
      })
      .returning({
        id: abuseReports.id,
        category: abuseReports.category,
        status: abuseReports.status,
        createdAt: abuseReports.createdAt,
      });
    return row;
  } catch (error) {
    wrapDbError('createAbuseReport', error);
  }
}

export async function listWorkspaceAbuseReports(workspaceId: string) {
  try {
    return await db
      .select({
        id: abuseReports.id,
        targetRef: abuseReports.targetRef,
        category: abuseReports.category,
        details: abuseReports.details,
        status: abuseReports.status,
        createdAt: abuseReports.createdAt,
      })
      .from(abuseReports)
      .where(eq(abuseReports.workspaceId, workspaceId))
      .orderBy(desc(abuseReports.createdAt))
      .limit(50);
  } catch (error) {
    wrapDbError('listWorkspaceAbuseReports', error);
  }
}
