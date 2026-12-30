import fs from 'node:fs/promises';
import os from 'node:os';
import { isTransientConnectionError } from '../db/index.ts';
import { getAssetInWorkspace, getWorkspaceBrandKit } from '../db/queries.ts';
import {
  claimNextRenderJob,
  completeRenderJob,
  failRenderJob,
  QUEUE_LIMITS,
  type ClaimedRenderJob,
} from '../db/render-jobs.ts';
import {
  buildWorkspaceStorageKey,
  readLocalStorageObject,
  writeLocalStorageObject,
} from '../lib/storage.ts';
import { buildDefaultScenes, getVisualStylePreset, type StoryboardScene } from '../lib/visual-styles.ts';
import {
  parseDocumentSandboxed,
  renderStyledStoryboardMp4,
  resolveJobPath,
  validateManimScriptSafety,
  withJobSandboxDir,
} from './sandbox.ts';

const WORKER_ID = `worker-${os.hostname()}-${process.pid}`;
const POLL_INTERVAL_MS = 5000;
const MAX_BACKOFF_MS = 20000;

let stopping = false;
let activeWorkers = 0;
let started = false;
let pollTimer: NodeJS.Timeout | null = null;

function resolveScenesForJob(job: ClaimedRenderJob, promptText: string): StoryboardScene[] {
  const spec = job.projectSpecJson;
  if (Array.isArray(spec['scenes']) && spec['scenes'].length > 0) {
    return (spec['scenes'] as StoryboardScene[]).slice(0, 60);
  }
  const stylePreset = getVisualStylePreset(
    typeof spec['visualStyle'] === 'string' ? spec['visualStyle'] : undefined,
  );
  const headers = Array.isArray(spec['keywordHeaders'])
    ? (spec['keywordHeaders'] as string[])
    : stylePreset.keywordHeaders;
  return buildDefaultScenes(headers, Math.max(12, Math.min(job.durationSeconds || 30, 1800)), promptText);
}

export async function executeRenderJob(job: ClaimedRenderJob): Promise<void> {
  if (job.workspaceKillSwitch) {
    await failRenderJob({
      jobId: job.id,
      workspaceId: job.workspaceId,
      projectId: job.projectId,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      errorCode: 'KILL_SWITCH',
      errorMessage: 'Rendering is paused for this workspace.',
    });
    return;
  }

  const promptText =
    typeof job.projectSpecJson['prompt'] === 'string' && job.projectSpecJson['prompt'].trim().length > 0
      ? job.projectSpecJson['prompt']
      : job.projectTitle;

  if (job.engineType === 'manim') {
    const check = validateManimScriptSafety(promptText);
    if (!check.safe) {
      await failRenderJob({
        jobId: job.id,
        workspaceId: job.workspaceId,
        projectId: job.projectId,
        attemptCount: job.attemptCount,
        maxAttempts: job.maxAttempts,
        errorCode: 'UNSAFE_INPUT',
        errorMessage: check.reason ?? 'Unsafe script rejected.',
      });
      return;
    }
  }

  parseDocumentSandboxed(promptText);

  const outputFilename = `${job.projectId.slice(0, 8)}-${job.engineType}.mp4`;
  const storageKey = buildWorkspaceStorageKey(job.workspaceId, 'outputs', outputFilename, job.id);
  const scenes = resolveScenesForJob(job, promptText);
  const visualStyle =
    typeof job.projectSpecJson['visualStyle'] === 'string'
      ? job.projectSpecJson['visualStyle']
      : 'sketch-whiteboard';
  const colorMode =
    typeof job.projectSpecJson['colorMode'] === 'string'
      ? job.projectSpecJson['colorMode']
      : undefined;
  const aspectRatio =
    typeof job.projectSpecJson['aspectRatio'] === 'string'
      ? job.projectSpecJson['aspectRatio']
      : '16:9';

  const customAudioAssetId =
    typeof job.projectSpecJson['customAudioAssetId'] === 'string' &&
    /^[0-9a-f-]{36}$/i.test(job.projectSpecJson['customAudioAssetId'])
      ? job.projectSpecJson['customAudioAssetId']
      : null;

  const brandKit = await getWorkspaceBrandKit(job.workspaceId).catch(() => null);

  const logoAssetId =
    typeof job.projectSpecJson['logoAssetId'] === 'string' &&
    /^[0-9a-f-]{36}$/i.test(job.projectSpecJson['logoAssetId'])
      ? job.projectSpecJson['logoAssetId']
      : (brandKit?.logoAssetId ?? null);

  const isUuid = (val: unknown): val is string =>
    typeof val === 'string' && /^[0-9a-f-]{36}$/i.test(val);

  const stageAsset = async (
    jobDir: string,
    assetId: string,
    label: string,
    allowedPrefix: 'audio' | 'image',
    maxBytes: number,
  ): Promise<string | undefined> => {
    try {
      const asset = await getAssetInWorkspace(job.workspaceId, assetId);
      if (!asset) return undefined;
      const mimeOk =
        allowedPrefix === 'audio'
          ? asset.mimeType.startsWith('audio/') || asset.mimeType === 'video/webm'
          : asset.mimeType.startsWith('image/') && !asset.mimeType.includes('svg');
      if (!mimeOk) return undefined;
      const extRegex =
        allowedPrefix === 'audio'
          ? /\.(mp3|wav|ogg|m4a|webm)$/i
          : /\.(png|jpg|jpeg|webp)$/i;
      const extMatch = asset.originalFilename.match(extRegex);
      const safeExt = (extMatch ? extMatch[1] : allowedPrefix === 'audio' ? 'webm' : 'png').toLowerCase();
      const staged = resolveJobPath(jobDir, `${label}.${safeExt}`);
      const bytes = await readLocalStorageObject(job.workspaceId, asset.storageKey);
      if (bytes.byteLength === 0 || bytes.byteLength > maxBytes) return undefined;
      await fs.writeFile(staged, bytes);
      return staged;
    } catch (err) {
      console.warn(
        `[${WORKER_ID}] Could not stage ${label} (${assetId}) for job ${job.id}:`,
        err instanceof Error ? err.message : err,
      );
      return undefined;
    }
  };

  const result = await withJobSandboxDir(job.id, async (jobDir) => {
    const voiceoverPath = customAudioAssetId
      ? await stageAsset(jobDir, customAudioAssetId, 'voiceover-in', 'audio', 50 * 1024 * 1024)
      : undefined;
    const logoPath = logoAssetId
      ? await stageAsset(jobDir, logoAssetId, 'workspace-logo', 'image', 10 * 1024 * 1024)
      : undefined;

    const preparedScenes = await Promise.all(
      scenes.map(async (s, idx) => {
        const imagePath = isUuid(s.referenceAssetId)
          ? await stageAsset(jobDir, s.referenceAssetId, `scene-img-${idx}`, 'image', 15 * 1024 * 1024)
          : undefined;
        const audioPath = isUuid(s.audioAssetId)
          ? await stageAsset(jobDir, s.audioAssetId, `scene-aud-${idx}`, 'audio', 25 * 1024 * 1024)
          : undefined;
        return {
          header: s.header,
          narration: s.narration,
          visualPrompt: s.visualPrompt,
          durationSeconds: Math.max(2, Math.min(90, Math.round(s.durationSeconds || 5))),
          ...(s.chapter ? { chapter: s.chapter } : {}),
          ...(s.layout ? { layout: s.layout } : {}),
          ...(s.formulaOrCode ? { formulaOrCode: s.formulaOrCode } : {}),
          ...(Array.isArray(s.quizOptions) && s.quizOptions.length > 0 ? { quizOptions: s.quizOptions } : {}),
          ...(s.quizAnswer ? { quizAnswer: s.quizAnswer } : {}),
          ...(imagePath ? { imagePath } : {}),
          ...(audioPath ? { audioPath } : {}),
        };
      }),
    );

    const renderRes = await renderStyledStoryboardMp4({
      jobDir,
      outputFilename,
      title: job.projectTitle,
      visualStyle,
      colorMode,
      aspectRatio,
      voiceoverPath,
      logoPath,
      ...(brandKit ? { brandKit } : {}),
      scenes: preparedScenes,
      timeoutMs: job.timeoutSeconds * 1000,
    });
    const outputPath = resolveJobPath(jobDir, outputFilename);
    const data = await fs.readFile(outputPath);

    await writeLocalStorageObject(job.workspaceId, storageKey, data);

    return {
      computeMs: renderRes.durationMs,
      sizeBytes: data.byteLength,
      totalDurationSeconds: renderRes.totalDurationSeconds,
    };
  });

  await completeRenderJob({
    jobId: job.id,
    workspaceId: job.workspaceId,
    projectId: job.projectId,
    computeMs: result.computeMs,
    durationSeconds: Math.max(1, result.totalDurationSeconds || job.durationSeconds || 5),
    outputStorageKey: storageKey,
    outputFilename,
    outputMimeType: 'video/mp4',
    outputSizeBytes: result.sizeBytes,
  });

  console.log(
    `[${WORKER_ID}] Rendered ${outputFilename} (${visualStyle}, ${result.totalDurationSeconds}s, ${result.sizeBytes} B, ${result.computeMs} ms)`,
  );
}

export async function processNextRenderJob(): Promise<boolean> {
  if (stopping || activeWorkers >= QUEUE_LIMITS.maxWorkerConcurrency) {
    return false;
  }
  const job = await claimNextRenderJob(WORKER_ID);
  if (!job) {
    return false;
  }
  activeWorkers += 1;
  try {
    await executeRenderJob(job);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected render error.';
    const errorCode = message.startsWith('RENDER_TIMEOUT') ? 'RENDER_TIMEOUT' : 'RENDER_FAILED';
    console.error(`[${WORKER_ID}] Failed job ${job.id}:`, errorCode, message);
    await failRenderJob({
      jobId: job.id,
      workspaceId: job.workspaceId,
      projectId: job.projectId,
      attemptCount: job.attemptCount,
      maxAttempts: job.maxAttempts,
      errorCode,
      errorMessage: message,
    });
  } finally {
    activeWorkers -= 1;
  }
  return true;
}

export function startEmbeddedWorker(): void {
  if (started || process.env.EMBEDDED_WORKER === 'false') return;
  started = true;
  stopping = false;
  let consecutiveErrors = 0;

  const tick = async () => {
    if (stopping) return;
    try {
      const worked = await processNextRenderJob();
      consecutiveErrors = 0;
      if (!stopping) {
        pollTimer = setTimeout(() => {
          void tick();
        }, worked ? 200 : POLL_INTERVAL_MS);
        pollTimer.unref?.();
      }
    } catch (error) {
      consecutiveErrors += 1;
      const delayMs = Math.min(MAX_BACKOFF_MS, POLL_INTERVAL_MS * Math.pow(2, Math.min(consecutiveErrors, 3)));
      const message = error instanceof Error ? error.message : String(error);
      if (isTransientConnectionError(error)) {
        if (consecutiveErrors === 1) {
          console.warn(`[${WORKER_ID}] Database reconnecting; retrying in ${delayMs}ms.`);
        }
      } else {
        console.warn(`[${WORKER_ID}] Worker tick error:`, message);
      }
      if (!stopping) {
        pollTimer = setTimeout(() => {
          void tick();
        }, delayMs);
        pollTimer.unref?.();
      }
    }
  };

  console.log(`[${WORKER_ID}] Embedded Brilliant P render worker started.`);
  void tick();
}

export function stopEmbeddedWorker(): void {
  stopping = true;
  started = false;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}
