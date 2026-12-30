import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db, isTransientConnectionError } from './index.ts';
import {
  assets,
  auditLogs,
  projects,
  renderJobs,
  usageLedger,
  workspaces,
} from './schema.ts';
import { computeRetryBackoffMs, shouldDeadLetter } from '../worker/sandbox.ts';

export const QUEUE_LIMITS = {
  maxActiveJobsPerUser: 2,
  maxActiveJobsPerWorkspace: 5,
  maxWorkerConcurrency: Math.max(1, Math.min(4, Number(process.env['WORKER_MAX_CONCURRENCY'] ?? 2))),
  maxAttemptsDefault: 3,
  maxAttemptsCap: 5,
} as const;

export interface ClaimedRenderJob {
  id: string;
  workspaceId: string;
  projectId: string;
  requestedByUserId: string | null;
  engineType: string;
  attemptCount: number;
  maxAttempts: number;
  timeoutSeconds: number;
  durationSeconds: number;
  projectTitle: string;
  projectSpecJson: Record<string, unknown>;
  workspaceKillSwitch: boolean;
}

function wrapDbError(context: string, error: unknown): never {
  if (isTransientConnectionError(error)) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Render queue DB transient disconnect (${context}): ${message}`);
  } else {
    console.error(`Render queue DB error (${context}):`, error instanceof Error ? error.message : error);
  }
  throw new Error('Render queue request failed. Please try again later.', { cause: error });
}

export async function getWorkspaceRenderQuotaSummary(workspaceId: string) {
  try {
    const [ws] = await db
      .select({
        monthlyRenderSecondsQuota: workspaces.monthlyRenderSecondsQuota,
        monthlyAiUsdCap: workspaces.monthlyAiUsdCap,
        killSwitchEnabled: workspaces.killSwitchEnabled,
      })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);

    const [usage] = await db
      .select({
        usedRenderSeconds: sql<number>`COALESCE(SUM(CASE WHEN ${usageLedger.unitType} = 'render_sec' THEN ${usageLedger.delta} ELSE 0 END), 0)::int`,
      })
      .from(usageLedger)
      .where(eq(usageLedger.workspaceId, workspaceId));

    const [activeCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(renderJobs)
      .where(
        and(
          eq(renderJobs.workspaceId, workspaceId),
          inArray(renderJobs.status, ['queued', 'running']),
        ),
      );

    return {
      monthlyRenderSecondsQuota: ws?.monthlyRenderSecondsQuota ?? 18000,
      monthlyAiUsdCap: ws?.monthlyAiUsdCap ?? 25,
      killSwitchEnabled: ws?.killSwitchEnabled ?? false,
      usedRenderSeconds: usage?.usedRenderSeconds ?? 0,
      activeJobs: activeCount?.count ?? 0,
      maxActivePerUser: QUEUE_LIMITS.maxActiveJobsPerUser,
      maxActivePerWorkspace: QUEUE_LIMITS.maxActiveJobsPerWorkspace,
      maxWorkerConcurrency: QUEUE_LIMITS.maxWorkerConcurrency,
    };
  } catch (error) {
    wrapDbError('getWorkspaceRenderQuotaSummary', error);
  }
}

export async function listRenderJobsForWorkspace(workspaceId: string) {
  try {
    return await db
      .select({
        id: renderJobs.id,
        workspaceId: renderJobs.workspaceId,
        projectId: renderJobs.projectId,
        projectTitle: projects.title,
        idempotencyKey: renderJobs.idempotencyKey,
        engineType: renderJobs.engineType,
        status: renderJobs.status,
        attemptCount: renderJobs.attemptCount,
        maxAttempts: renderJobs.maxAttempts,
        timeoutSeconds: renderJobs.timeoutSeconds,
        durationSeconds: renderJobs.durationSeconds,
        computeMs: renderJobs.computeMs,
        outputAssetId: renderJobs.outputAssetId,
        errorCode: renderJobs.errorCode,
        errorMessage: renderJobs.errorMessage,
        deadLetteredAt: renderJobs.deadLetteredAt,
        createdAt: renderJobs.createdAt,
        startedAt: renderJobs.startedAt,
        finishedAt: renderJobs.finishedAt,
      })
      .from(renderJobs)
      .innerJoin(projects, eq(renderJobs.projectId, projects.id))
      .where(eq(renderJobs.workspaceId, workspaceId))
      .orderBy(desc(renderJobs.createdAt))
      .limit(50);
  } catch (error) {
    wrapDbError('listRenderJobsForWorkspace', error);
  }
}

export async function enqueueRenderJob(input: {
  workspaceId: string;
  projectId: string;
  userId: string;
  idempotencyKey: string;
  durationSeconds: number;
  timeoutSeconds?: number;
}) {
  try {
    return await db.transaction(async (tx) => {
      // Idempotency check first: return existing job without creating duplicates or re-charging.
      const [existing] = await tx
        .select()
        .from(renderJobs)
        .where(
          and(
            eq(renderJobs.workspaceId, input.workspaceId),
            eq(renderJobs.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1);
      if (existing) {
        return { job: existing, deduplicated: true as const };
      }

      const [project] = await tx
        .select({
          id: projects.id,
          engineType: projects.engineType,
          workspaceId: projects.workspaceId,
        })
        .from(projects)
        .where(and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)))
        .limit(1);
      if (!project) {
        return { error: 'NOT_FOUND' as const, message: 'Project not found in this workspace.' };
      }

      const [ws] = await tx
        .select({
          monthlyRenderSecondsQuota: workspaces.monthlyRenderSecondsQuota,
          killSwitchEnabled: workspaces.killSwitchEnabled,
        })
        .from(workspaces)
        .where(eq(workspaces.id, input.workspaceId))
        .limit(1);
      if (!ws || ws.killSwitchEnabled) {
        return {
          error: 'KILL_SWITCH' as const,
          message: 'Rendering is temporarily paused for this workspace.',
        };
      }

      const [userActive] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(renderJobs)
        .where(
          and(
            eq(renderJobs.requestedByUserId, input.userId),
            inArray(renderJobs.status, ['queued', 'running']),
          ),
        );
      if ((userActive?.count ?? 0) >= QUEUE_LIMITS.maxActiveJobsPerUser) {
        return {
          error: 'QUOTA_EXCEEDED' as const,
          message: `You can have at most ${QUEUE_LIMITS.maxActiveJobsPerUser} active renders at once.`,
        };
      }

      const [wsActive] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(renderJobs)
        .where(
          and(
            eq(renderJobs.workspaceId, input.workspaceId),
            inArray(renderJobs.status, ['queued', 'running']),
          ),
        );
      if ((wsActive?.count ?? 0) >= QUEUE_LIMITS.maxActiveJobsPerWorkspace) {
        return {
          error: 'QUOTA_EXCEEDED' as const,
          message: `Workspace concurrency limit reached (${QUEUE_LIMITS.maxActiveJobsPerWorkspace} active jobs).`,
        };
      }

      const [usage] = await tx
        .select({
          usedSec: sql<number>`COALESCE(SUM(CASE WHEN ${usageLedger.unitType} = 'render_sec' THEN ${usageLedger.delta} ELSE 0 END), 0)::int`,
        })
        .from(usageLedger)
        .where(eq(usageLedger.workspaceId, input.workspaceId));

      if ((usage?.usedSec ?? 0) + input.durationSeconds > ws.monthlyRenderSecondsQuota) {
        return {
          error: 'QUOTA_EXCEEDED' as const,
          message: 'Monthly render quota reached for this workspace.',
        };
      }

      const [job] = await tx
        .insert(renderJobs)
        .values({
          workspaceId: input.workspaceId,
          projectId: project.id,
          requestedByUserId: input.userId,
          idempotencyKey: input.idempotencyKey,
          engineType: project.engineType,
          status: 'queued',
          attemptCount: 0,
          maxAttempts: QUEUE_LIMITS.maxAttemptsDefault,
          timeoutSeconds: Math.max(30, Math.min(input.timeoutSeconds ?? 300, 1200)),
          durationSeconds: input.durationSeconds,
          nextRunAt: new Date(),
        })
        .returning();

      await tx
        .update(projects)
        .set({ status: 'queued', updatedAt: new Date() })
        .where(and(eq(projects.id, project.id), eq(projects.workspaceId, input.workspaceId)));

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.userId,
        action: 'render.enqueued',
        resource: `render_jobs/${job.id}`,
        metadataJson: { engineType: project.engineType, durationSeconds: input.durationSeconds },
      });

      return { job, deduplicated: false as const };
    });
  } catch (error) {
    wrapDbError('enqueueRenderJob', error);
  }
}

/**
 * Claims the next eligible queued job (or expired stale running lease) atomically
 * using PostgreSQL row locking with SKIP LOCKED for safe multi-worker polling.
 */
export async function claimNextRenderJob(workerId: string): Promise<ClaimedRenderJob | null> {
  try {
    return await db.transaction(async (tx) => {
      const claimResult = await tx.execute<{ id: string }>(sql`
        UPDATE render_jobs
        SET
          status = 'running',
          attempt_count = attempt_count + 1,
          locked_by = ${workerId},
          locked_at = NOW(),
          started_at = COALESCE(started_at, NOW()),
          error_code = NULL,
          error_message = NULL
        WHERE id = (
          SELECT id
          FROM render_jobs
          WHERE
            (status = 'queued' AND next_run_at <= NOW())
            OR (
              status = 'running'
              AND locked_at IS NOT NULL
              AND locked_at < NOW() - make_interval(secs => timeout_seconds + 15)
            )
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT 1
        )
        RETURNING id
      `);

      const claimedId = claimResult.rows[0]?.id;
      if (!claimedId) return null;

      const [row] = await tx
        .select({
          id: renderJobs.id,
          workspaceId: renderJobs.workspaceId,
          projectId: renderJobs.projectId,
          requestedByUserId: renderJobs.requestedByUserId,
          engineType: renderJobs.engineType,
          attemptCount: renderJobs.attemptCount,
          maxAttempts: renderJobs.maxAttempts,
          timeoutSeconds: renderJobs.timeoutSeconds,
          durationSeconds: renderJobs.durationSeconds,
          projectTitle: projects.title,
          projectSpecJson: projects.specJson,
          workspaceKillSwitch: workspaces.killSwitchEnabled,
        })
        .from(renderJobs)
        .innerJoin(projects, eq(renderJobs.projectId, projects.id))
        .innerJoin(workspaces, eq(renderJobs.workspaceId, workspaces.id))
        .where(eq(renderJobs.id, claimedId))
        .limit(1);

      return row ?? null;
    });
  } catch (error) {
    wrapDbError('claimNextRenderJob', error);
  }
}

/**
 * Completes a render job, registers the output asset, and records a single idempotent
 * usage_ledger charge (ON CONFLICT DO NOTHING prevents duplicate billing on retries).
 */
export async function completeRenderJob(input: {
  jobId: string;
  workspaceId: string;
  projectId: string;
  computeMs: number;
  durationSeconds: number;
  outputStorageKey: string;
  outputFilename: string;
  outputMimeType: string;
  outputSizeBytes: number;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [outputAsset] = await tx
        .insert(assets)
        .values({
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          storageKey: input.outputStorageKey,
          originalFilename: input.outputFilename,
          kind: 'output',
          mimeType: input.outputMimeType,
          sizeBytes: input.outputSizeBytes,
          scanStatus: 'ready',
        })
        .onConflictDoUpdate({
          target: assets.storageKey,
          set: {
            sizeBytes: input.outputSizeBytes,
            scanStatus: 'ready',
          },
        })
        .returning({ id: assets.id });

      await tx
        .update(renderJobs)
        .set({
          status: 'succeeded',
          computeMs: input.computeMs,
          outputAssetId: outputAsset.id,
          lockedBy: null,
          lockedAt: null,
          finishedAt: new Date(),
        })
        .where(eq(renderJobs.id, input.jobId));

      await tx
        .update(projects)
        .set({ status: 'ready', updatedAt: new Date() })
        .where(and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)));

      // Unique index on (render_job_id, unit_type) ensures zero duplicate charges on retry.
      await tx
        .insert(usageLedger)
        .values({
          workspaceId: input.workspaceId,
          renderJobId: input.jobId,
          unitType: 'render_sec',
          delta: input.durationSeconds,
          note: 'Completed video render',
        })
        .onConflictDoNothing();

      return outputAsset;
    });
  } catch (error) {
    wrapDbError('completeRenderJob', error);
  }
}

export async function failRenderJob(input: {
  jobId: string;
  workspaceId: string;
  projectId: string;
  attemptCount: number;
  maxAttempts: number;
  errorCode: string;
  errorMessage: string;
}) {
  const deadLetter = shouldDeadLetter(input.attemptCount, input.maxAttempts, input.errorCode);
  const nextRunAt = new Date(Date.now() + computeRetryBackoffMs(input.attemptCount));
  const sanitizedMessage = input.errorMessage.slice(0, 280);

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(renderJobs)
        .set({
          status: deadLetter ? 'dead_letter' : 'queued',
          errorCode: input.errorCode.slice(0, 64),
          errorMessage: sanitizedMessage,
          lockedBy: null,
          lockedAt: null,
          nextRunAt: deadLetter ? new Date() : nextRunAt,
          deadLetteredAt: deadLetter ? new Date() : null,
          finishedAt: deadLetter ? new Date() : null,
        })
        .where(eq(renderJobs.id, input.jobId));

      if (deadLetter) {
        await tx
          .update(projects)
          .set({ status: 'failed', updatedAt: new Date() })
          .where(and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)));
      }
    });
  } catch (error) {
    wrapDbError('failRenderJob', error);
  }
}

export async function cancelQueuedRenderJob(
  workspaceId: string,
  jobId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [cancelled] = await tx
        .update(renderJobs)
        .set({
          status: 'cancelled',
          lockedBy: null,
          lockedAt: null,
          finishedAt: new Date(),
        })
        .where(
          and(
            eq(renderJobs.workspaceId, workspaceId),
            eq(renderJobs.id, jobId),
            eq(renderJobs.status, 'queued'),
          ),
        )
        .returning();
      if (!cancelled) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'render.cancelled',
        resource: `render_jobs/${jobId}`,
        metadataJson: {},
      });
      return cancelled;
    });
  } catch (error) {
    wrapDbError('cancelQueuedRenderJob', error);
  }
}

export async function retryDeadLetterJob(
  workspaceId: string,
  jobId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [requeued] = await tx
        .update(renderJobs)
        .set({
          status: 'queued',
          attemptCount: 0,
          errorCode: null,
          errorMessage: null,
          deadLetteredAt: null,
          finishedAt: null,
          lockedBy: null,
          lockedAt: null,
          nextRunAt: new Date(),
        })
        .where(
          and(
            eq(renderJobs.workspaceId, workspaceId),
            eq(renderJobs.id, jobId),
            inArray(renderJobs.status, ['dead_letter', 'failed', 'cancelled']),
          ),
        )
        .returning();
      if (!requeued) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'render.retried',
        resource: `render_jobs/${jobId}`,
        metadataJson: {},
      });
      return requeued;
    });
  } catch (error) {
    wrapDbError('retryDeadLetterJob', error);
  }
}
