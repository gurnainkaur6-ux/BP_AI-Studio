import { GetObjectCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
dotenv.config();

import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { extractText } from 'unpdf';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { loadAppConfig } from './src/config/env.ts';
import { closePool } from './src/db/index.ts';
import { ensureRevokedSessionsTable, persistRevokedSession } from './src/db/revoked-sessions.ts';
import {
  addProjectComment,
  countWorkspaceOwners,
  createProjectInWorkspace,
  createProjectShareLink,
  createWorkspace,
  createWorkspaceInvite,
  deleteAssetInWorkspace,
  deleteProjectComment,
  deleteProjectInWorkspace,
  deleteUserAccount,
  deleteWorkspaceTemplate,
  duplicateProjectInWorkspace,
  ensureDefaultWorkspace,
  exportWorkspaceData,
  findAccessibleProjectById,
  findPublicSharedProjectByToken,
  getAssetInWorkspace,
  getMembership,
  getOrCreateUser,
  getProjectInWorkspace,
  getProjectShareStatus,
  getWorkspaceBrandKit,
  getWorkspaceRetentionDays,
  listAssetsForWorkspace,
  listLicenseRegister,
  listProjectComments,
  listProjectsForWorkspace,
  listWorkspaceMembersAndInvites,
  listWorkspaceTemplates,
  markAssetUploaded,
  registerPendingAsset,
  removeWorkspaceMember,
  resendWorkspaceInvite,
  revokeProjectShareLinks,
  revokeWorkspaceInvite,
  saveWorkspaceBrandKit,
  saveWorkspaceTemplate,
  seedInitialLicenseRegister,
  setWorkspaceRetentionDays,
  updateProjectInWorkspace,
  updateWorkspaceMemberRole,
} from './src/db/queries.ts';
import {
  cancelQueuedRenderJob,
  enqueueRenderJob,
  getWorkspaceRenderQuotaSummary,
  listRenderJobsForWorkspace,
  retryDeadLetterJob,
} from './src/db/render-jobs.ts';
import {
  createAbuseReport,
  createVoiceConsent,
  getVoiceConsentById,
  getWorkspaceSafetyState,
  listVoiceConsents,
  listWorkspaceAbuseReports,
  recordModerationEvent,
  revokeVoiceConsent,
  setWorkspaceKillSwitch,
} from './src/db/safety.ts';
import firebaseConfig from './firebase-applet-config.json';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  canChangeMemberRole,
  canRemoveMember,
  hasWorkspacePermission,
} from './src/lib/rbac.ts';
import {
  checkAiSpendAndKillSwitch,
  isVoiceCloningAllowed,
  moderateTextContent,
} from './src/lib/safety.ts';
import {
  createSignedSessionToken,
  revokeSignedSessionToken,
} from './src/lib/session-cookie.ts';
import {
  type AudienceLevelCode,
  type BackgroundMusicCode,
  buildDefaultScenes,
  buildProjectSpec,
  buildSrtFromScenes,
  type CanvasVariantCode,
  type ColorModeCode,
  type CoreEngineMode,
  detectAudienceAndSubject,
  type EffortCode,
  getVisualStylePreset,
  isSafeReferenceUrl,
  MAX_PROMPT_LENGTH,
  MAX_SCENES,
  type MediaDisplayModeCode,
  type OwnNarrationModeCode,
  type PacingCode,
  type PresenterModeCode,
  type ProjectVersion,
  type ResolutionCode,
  type SceneBoundaryModeCode,
  type SceneComponent,
  type ScriptModeCode,
  type StoryboardScene,
  type StudioSubModeCode,
  type SubjectTrackCode,
  VALID_VISUAL_STYLE_IDS,
  VALID_VOICE_LANGUAGE_CODES,
  type VoiceLanguageCode,
  type WebcamLayoutCode,
} from './src/lib/visual-styles.ts';
import { parseScriptOrSrtToScenes } from './src/lib/templates.ts';
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  createS3Client,
  createSignedDownloadUrl,
  createSignedUploadUrl,
  deleteLocalStorageObject,
  readLocalStorageObject,
  sanitizeFilename,
  StorageNotConfiguredError,
  verifyLocalStorageToken,
  writeLocalStorageObject,
} from './src/lib/storage.ts';
import { scanUploadedBuffer } from './src/lib/upload-scanner.ts';
import {
  readCookie,
  requireAuth,
  SESSION_COOKIE_NAME,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { csrfProtection } from './src/middleware/csrf.ts';
import { createRateLimiter } from './src/middleware/rate-limit.ts';
import { applyCors, buildSecurityHeaders, enforceHttps } from './src/middleware/security.ts';
import { startEmbeddedWorker, stopEmbeddedWorker } from './src/worker/runner.ts';

const config = loadAppConfig();
const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(enforceHttps(config));
app.use(buildSecurityHeaders(config));
app.use(applyCors(config));
app.use(csrfProtection(config.allowedOrigins));
const jsonParser = express.json({ limit: '1mb' });
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/storage/upload/')) {
    next();
    return;
  }
  jsonParser(req, res, next);
});

const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120, keyPrefix: 'api' });
const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20, keyPrefix: 'auth' });
const mutationLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20, keyPrefix: 'mut' });

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

const UuidSchema = z.string().uuid();
const CreateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
});
const VoiceLanguageEnum = z.enum(
  VALID_VOICE_LANGUAGE_CODES as unknown as [VoiceLanguageCode, ...VoiceLanguageCode[]],
);
const SceneSchema = z.object({
  id: z.string().trim().min(1).max(40),
  header: z.string().trim().min(1).max(48),
  narration: z.string().trim().max(800),
  visualPrompt: z.string().trim().max(400),
  durationSeconds: z.number().min(2).max(180),
  chapter: z.string().trim().max(48).optional(),
  layout: z
    .enum(['auto', 'story', 'timeline', 'flowchart', 'chart', 'formula', 'code_block', 'quiz_card'])
    .optional(),
  formulaOrCode: z.string().trim().max(260).optional(),
  quizOptions: z.array(z.string().trim().max(80)).max(4).optional(),
  quizAnswer: z.string().trim().max(80).optional(),
  referenceAssetId: z.string().uuid().optional().nullable(),
  audioAssetId: z.string().uuid().optional().nullable(),
  altLanguage: VoiceLanguageEnum.optional(),
  altNarration: z.string().trim().max(800).optional(),
});
const SceneComponentSchema = z.object({
  id: z.string().trim().min(1).max(48),
  sceneId: z.string().trim().min(1).max(40),
  kind: z.enum(['text', 'shape', 'illustration', 'image']),
  description: z.string().trim().min(1).max(240),
  animationType: z.enum(['sketch', 'fade', 'slide', 'pop', 'draw_on']),
  editPrompt: z.string().trim().max(240).optional(),
});
const ProjectVersionSchema = z.object({
  id: z.string().trim().min(1).max(48),
  label: z.string().trim().min(1).max(60),
  savedAt: z.string().trim().min(4).max(40),
  scenes: z.array(SceneSchema).max(60),
});
const CreateProjectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  engineType: z.enum(['topic', 'whiteboard', 'manim', 'trim']),
  prompt: z.string().trim().max(MAX_PROMPT_LENGTH).optional(),
  coreEngineMode: z.enum(['canvas', 'sketch', 'studio', 'audio_only']).optional(),
  canvasVariant: z.enum(['compact', 'expanded']).optional(),
  studioSubMode: z.enum(['2d', '3d', 'enhanced_whiteboard']).optional(),
  classicStylePreset: z.string().trim().max(40).optional(),
  customStyleName: z.string().trim().max(60).optional(),
  colorMode: z.enum(['color', 'bw']).optional(),
  resolution: z.enum(['720p', '1080p']).optional(),
  effort: z.enum(['low', 'medium', 'high', 'xhigh']).optional(),
  pacing: z.enum(['normal', 'fast']).optional(),
  editScriptFirst: z.boolean().optional(),
  sceneBoundaryMode: z.enum(['auto', 'sentence', 'manual']).optional(),
  scriptOnlyOnScreenText: z.boolean().optional(),
  ownNarrationMode: z.enum(['none', 'upload', 'record_audio', 'record_webcam']).optional(),
  webcamLayout: z.enum(['audio_only', 'pip_circle', 'split_screen']).optional(),
  presenterMode: z.enum(['none', 'avatar', 'webcam']).optional(),
  avatarId: z.string().trim().max(40).optional(),
  avatarAssetId: z.string().uuid().optional().nullable(),
  logoAssetId: z.string().uuid().optional().nullable(),
  characterDescription: z.string().trim().max(300).optional(),
  characterRefAssetId: z.string().uuid().optional().nullable(),
  backgroundMusic: z
    .enum(['none', 'soft_ambient', 'upbeat_corporate', 'lofi_study', 'doc_piano', 'tech_pulse'])
    .optional(),
  multiLanguages: z.array(VoiceLanguageEnum).max(10).optional(),
  mediaDisplayModes: z.record(z.string().uuid(), z.enum(['still', 'animated'])).optional(),
  visualStyle: z.string().trim().min(2).max(60).optional(),
  subStyle: z.string().trim().min(1).max(40).optional(),
  voiceLanguage: VoiceLanguageEnum.optional(),
  narratorTone: z.enum(['calm', 'energetic', 'conversational']).optional(),
  voiceGender: z.enum(['female', 'male']).optional(),
  voiceId: z.string().trim().max(24).optional(),
  dualVoiceConversational: z.boolean().optional(),
  penInHand: z.boolean().optional(),
  audioOnly: z.boolean().optional(),
  scriptMode: z
    .enum(['ai_prompt', 'own_script', 'lesson_notes', 'pdf_document', 'own_narration'])
    .optional(),
  voiceInstructions: z.string().trim().max(500).optional(),
  videoInstructions: z.string().trim().max(500).optional(),
  referenceUrl: z.string().trim().max(300).optional().nullable(),
  customAudioAssetId: z.string().uuid().optional().nullable(),
  attachedAssetIds: z.array(z.string().uuid()).max(10).optional(),
  aspectRatio: z.enum(['16:9', '9:16', '1:1']).optional(),
  targetDurationSeconds: z.number().int().min(5).max(3600).optional(),
  brandOverlay: z.boolean().optional(),
  outroHandle: z.string().trim().max(64).optional(),
  playlistName: z.string().trim().max(60).optional(),
  audienceLevel: z.enum(['kids', 'school', 'college', 'pro']).optional(),
  subjectTrack: z
    .enum(['tech', 'science_math', 'sst_humanities', 'business_econ', 'languages', 'skills'])
    .optional(),
  keywordHeaders: z.array(z.string().trim().min(1).max(32)).max(6).optional(),
  scenes: z.array(SceneSchema).max(60).optional(),
  components: z.array(SceneComponentSchema).max(48).optional(),
  versions: z.array(ProjectVersionSchema).max(10).optional(),
  sourceAssetId: z.string().uuid().optional().nullable(),
  trimStartSeconds: z.number().min(0).max(3600).optional(),
  trimEndSeconds: z.number().positive().max(3600).optional(),
});
const UpdateProjectSchema = CreateProjectSchema.partial();
const CreateInviteSchema = z.object({
  email: z.string().trim().email().max(180),
  role: z.enum(['editor', 'viewer']),
});
const UpdateMemberRoleSchema = z.object({
  role: z.enum(['owner', 'editor', 'viewer']),
});
const PresignUploadSchema = z.object({
  filename: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive().max(config.quotas.maxUploadBytes),
  projectId: z.string().uuid().optional().nullable(),
});

const SESSION_EXPIRES_MS = 5 * 24 * 60 * 60 * 1000;

function setSessionCookie(res: Response, value: string, maxAgeMs: number): void {
  const maxAgeSeconds = Math.max(0, Math.floor(maxAgeMs / 1000));
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

async function resolveAuthenticatedUser(req: AuthRequest) {
  return getOrCreateUser(
    req.user!.uid,
    req.user!.email ?? '',
    (req.user!.name as string | undefined) ?? null,
    Boolean(req.user!.email_verified),
  );
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    environment: config.appEnv,
    service: 'brilliant-p-studio-api',
  });
});

app.post('/api/auth/session', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const sessionToken = createSignedSessionToken(
      decoded,
      SESSION_EXPIRES_MS,
      firebaseConfig.projectId,
    );
    const user = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      (decoded.name as string | undefined) ?? null,
      Boolean(decoded.email_verified),
    );
    setSessionCookie(res, sessionToken, SESSION_EXPIRES_MS);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      },
    });
  } catch (error) {
    console.error('Failed to create session cookie:', error);
    res.status(401).json({ error: 'Could not establish a verified session.' });
  }
});

app.post('/api/auth/logout', async (req: Request, res: Response) => {
  const existing = readCookie(req.headers.cookie, SESSION_COOKIE_NAME);
  if (existing) {
    const revoked = revokeSignedSessionToken(existing, firebaseConfig.projectId);
    if (revoked) {
      await persistRevokedSession(revoked.jti, revoked.exp);
    }
  }
  setSessionCookie(res, '', 0);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveAuthenticatedUser(req);
    const label = user.displayName?.split(' ')[0] || user.email.split('@')[0] || 'My';
    const userWorkspaces = await ensureDefaultWorkspace(user.id, label);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      },
      workspaces: userWorkspaces,
    });
  } catch (error) {
    console.error('Failed to load profile:', error);
    res.status(500).json({ error: 'Failed to load account profile.' });
  }
});

let licenseRegisterSeedPromise: Promise<void> | null = null;
let cachedLicenses: { rows: Awaited<ReturnType<typeof listLicenseRegister>>; expiresAt: number } | null = null;
const LICENSE_CACHE_TTL_MS = 60_000;

function ensureLicenseRegisterSeeded(): Promise<void> {
  if (!licenseRegisterSeedPromise) {
    licenseRegisterSeedPromise = seedInitialLicenseRegister().catch((err) => {
      licenseRegisterSeedPromise = null;
      throw err;
    });
  }
  return licenseRegisterSeedPromise;
}

app.get('/api/licenses', async (_req: Request, res: Response) => {
  try {
    await ensureLicenseRegisterSeeded();
    if (!cachedLicenses || Date.now() >= cachedLicenses.expiresAt) {
      const rows = await listLicenseRegister();
      cachedLicenses = { rows, expiresAt: Date.now() + LICENSE_CACHE_TTL_MS };
    }
    res.json({ licenses: cachedLicenses.rows });
  } catch (error) {
    console.error('Failed to load license register:', error);
    res.status(500).json({ error: 'Unable to load license register.' });
  }
});

app.get('/api/workspaces', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await resolveAuthenticatedUser(req);
    const label = user.displayName?.split(' ')[0] || user.email.split('@')[0] || 'My';
    const userWorkspaces = await ensureDefaultWorkspace(user.id, label);
    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      },
      workspaces: userWorkspaces,
    });
  } catch (error) {
    console.error('Failed to list workspaces:', error);
    res.status(500).json({ error: 'Failed to load workspaces.' });
  }
});

app.post('/api/workspaces', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = CreateWorkspaceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Workspace name must be between 2 and 80 characters.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const workspace = await createWorkspace(user.id, parsed.data.name);
    res.status(201).json({ workspace });
  } catch (error) {
    console.error('Failed to create workspace:', error);
    res.status(500).json({ error: 'Failed to create workspace.' });
  }
});

app.get('/api/workspaces/:workspaceId/members', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'members:read')) {
      res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
      return;
    }
    const data = await listWorkspaceMembersAndInvites(workspaceIdCheck.data);
    res.json({
      members: data.members,
      invites: hasWorkspacePermission(membership.role, 'members:manage') ? data.invites : [],
      role: membership.role,
    });
  } catch (error) {
    console.error('Failed to load workspace members:', error);
    res.status(500).json({ error: 'Failed to load workspace members.' });
  }
});

app.post('/api/workspaces/:workspaceId/invites', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  const parsed = CreateInviteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address and role (editor or viewer).' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    if (!user.emailVerified) {
      res.status(403).json({ error: 'Please verify your email address before inviting teammates.' });
      return;
    }
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'members:manage')) {
      res.status(403).json({ error: 'Forbidden: only workspace owners can invite members.' });
      return;
    }
    const { invite, inviteToken } = await createWorkspaceInvite({
      workspaceId: workspaceIdCheck.data,
      invitedByUserId: user.id,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    res.status(201).json({ invite, inviteToken });
  } catch (error) {
    console.error('Failed to create workspace invite:', error);
    res.status(500).json({ error: 'Failed to create invite.' });
  }
});

app.post(
  '/api/workspaces/:workspaceId/invites/:inviteId/resend',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const inviteIdCheck = UuidSchema.safeParse(req.params.inviteId);
    if (!workspaceIdCheck.success || !inviteIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or invite id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      if (!user.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before resending invites.' });
        return;
      }
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'members:manage')) {
        res.status(403).json({ error: 'Forbidden: only workspace owners can resend invites.' });
        return;
      }
      const resent = await resendWorkspaceInvite(
        workspaceIdCheck.data,
        inviteIdCheck.data,
        user.id,
      );
      if (!resent) {
        res.status(404).json({ error: 'Invite not found.' });
        return;
      }
      res.json(resent);
    } catch (error) {
      console.error('Failed to resend invite:', error);
      res.status(500).json({ error: 'Failed to resend invite.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/invites/:inviteId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const inviteIdCheck = UuidSchema.safeParse(req.params.inviteId);
    if (!workspaceIdCheck.success || !inviteIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or invite id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'members:manage')) {
        res.status(403).json({ error: 'Forbidden: only workspace owners can revoke invites.' });
        return;
      }
      const revoked = await revokeWorkspaceInvite(
        workspaceIdCheck.data,
        inviteIdCheck.data,
        user.id,
      );
      if (!revoked) {
        res.status(404).json({ error: 'Invite not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to revoke invite:', error);
      res.status(500).json({ error: 'Failed to revoke invite.' });
    }
  },
);

app.patch(
  '/api/workspaces/:workspaceId/members/:memberUserId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const memberIdCheck = UuidSchema.safeParse(req.params.memberUserId);
    if (!workspaceIdCheck.success || !memberIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or member id.' });
      return;
    }
    const parsed = UpdateMemberRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const actorMembership = await getMembership(workspaceIdCheck.data, user.id);
      if (!actorMembership) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const targetMembership = await getMembership(workspaceIdCheck.data, memberIdCheck.data);
      if (!targetMembership) {
        res.status(404).json({ error: 'Member not found in this workspace.' });
        return;
      }
      const ownerCount = await countWorkspaceOwners(workspaceIdCheck.data);
      const check = canChangeMemberRole({
        actorRole: actorMembership.role,
        targetCurrentRole: targetMembership.role,
        targetNextRole: parsed.data.role,
        ownerCount,
      });
      if (!check.allowed) {
        res.status(403).json({ error: check.reason });
        return;
      }
      const updated = await updateWorkspaceMemberRole({
        workspaceId: workspaceIdCheck.data,
        actorUserId: user.id,
        targetUserId: memberIdCheck.data,
        nextRole: parsed.data.role,
      });
      res.json({ member: updated });
    } catch (error) {
      console.error('Failed to update member role:', error);
      res.status(500).json({ error: 'Failed to update member role.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/members/:memberUserId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const memberIdCheck = UuidSchema.safeParse(req.params.memberUserId);
    if (!workspaceIdCheck.success || !memberIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or member id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const actorMembership = await getMembership(workspaceIdCheck.data, user.id);
      if (!actorMembership) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const targetMembership = await getMembership(workspaceIdCheck.data, memberIdCheck.data);
      if (!targetMembership) {
        res.status(404).json({ error: 'Member not found in this workspace.' });
        return;
      }
      const ownerCount = await countWorkspaceOwners(workspaceIdCheck.data);
      const check = canRemoveMember({
        actorRole: actorMembership.role,
        actorUserId: user.id,
        targetUserId: memberIdCheck.data,
        targetCurrentRole: targetMembership.role,
        ownerCount,
      });
      if (!check.allowed) {
        res.status(403).json({ error: check.reason });
        return;
      }
      await removeWorkspaceMember({
        workspaceId: workspaceIdCheck.data,
        actorUserId: user.id,
        targetUserId: memberIdCheck.data,
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to remove member:', error);
      res.status(500).json({ error: 'Failed to remove member.' });
    }
  },
);

app.get('/api/workspaces/:workspaceId/projects', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'projects:read')) {
      res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
      return;
    }
    const items = await listProjectsForWorkspace(workspaceIdCheck.data);
    res.json({ projects: items, role: membership.role });
  } catch (error) {
    console.error('Failed to list projects:', error);
    res.status(500).json({ error: 'Failed to load projects.' });
  }
});

app.post('/api/workspaces/:workspaceId/projects', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  const parsed = CreateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project payload.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
      res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
      return;
    }
    const moderation = moderateTextContent(
      [
        parsed.data.title,
        parsed.data.prompt ?? '',
        parsed.data.voiceInstructions ?? '',
        parsed.data.videoInstructions ?? '',
        parsed.data.characterDescription ?? '',
        parsed.data.customStyleName ?? '',
        parsed.data.playlistName ?? '',
      ].join('\n'),
    );
    if (moderation.decision === 'block') {
      await recordModerationEvent({
        workspaceId: workspaceIdCheck.data,
        actorUserId: user.id,
        targetType: 'project',
        targetRef: parsed.data.title.slice(0, 120),
        decision: 'block',
        reason: moderation.reason ?? 'Blocked by content safety policy.',
      });
      res.status(422).json({
        error: moderation.reason ?? 'This project brief cannot be saved due to safety policy.',
      });
      return;
    }
    if (parsed.data.visualStyle && !VALID_VISUAL_STYLE_IDS.has(parsed.data.visualStyle)) {
      res.status(400).json({ error: 'Selected visual style is not supported.' });
      return;
    }
    if (parsed.data.referenceUrl && !isSafeReferenceUrl(parsed.data.referenceUrl)) {
      res.status(400).json({ error: 'Reference video URL must be a valid public http(s) link.' });
      return;
    }
    const referencedAssetIds = Array.from(
      new Set(
        [
          parsed.data.sourceAssetId,
          parsed.data.customAudioAssetId,
          parsed.data.avatarAssetId,
          parsed.data.logoAssetId,
          parsed.data.characterRefAssetId,
          ...(parsed.data.attachedAssetIds ?? []),
          ...(parsed.data.scenes?.map((s) => s.referenceAssetId) ?? []),
        ].filter((id): id is string => Boolean(id)),
      ),
    );
    for (const assetId of referencedAssetIds) {
      const found = await getAssetInWorkspace(workspaceIdCheck.data, assetId);
      if (!found) {
        res.status(404).json({ error: 'One of the selected media files was not found in this workspace.' });
        return;
      }
    }
    const specJson = buildProjectSpec({
      prompt: parsed.data.prompt,
      coreEngineMode: parsed.data.coreEngineMode,
      canvasVariant: parsed.data.canvasVariant,
      studioSubMode: parsed.data.studioSubMode,
      classicStylePreset: parsed.data.classicStylePreset,
      customStyleName: parsed.data.customStyleName,
      colorMode: parsed.data.colorMode,
      resolution: parsed.data.resolution,
      effort: parsed.data.effort,
      pacing: parsed.data.pacing,
      editScriptFirst: parsed.data.editScriptFirst,
      sceneBoundaryMode: parsed.data.sceneBoundaryMode,
      scriptOnlyOnScreenText: parsed.data.scriptOnlyOnScreenText,
      ownNarrationMode: parsed.data.ownNarrationMode,
      webcamLayout: parsed.data.webcamLayout,
      presenterMode: parsed.data.presenterMode,
      avatarId: parsed.data.avatarId,
      avatarAssetId: parsed.data.avatarAssetId ?? null,
      logoAssetId: parsed.data.logoAssetId ?? null,
      characterDescription: parsed.data.characterDescription,
      characterRefAssetId: parsed.data.characterRefAssetId ?? null,
      backgroundMusic: parsed.data.backgroundMusic,
      multiLanguages: parsed.data.multiLanguages,
      mediaDisplayModes: parsed.data.mediaDisplayModes,
      visualStyle: parsed.data.visualStyle,
      subStyle: parsed.data.subStyle,
      voiceLanguage: parsed.data.voiceLanguage,
      narratorTone: parsed.data.narratorTone,
      voiceGender: parsed.data.voiceGender,
      voiceId: parsed.data.voiceId,
      dualVoiceConversational: parsed.data.dualVoiceConversational,
      penInHand: parsed.data.penInHand,
      audioOnly: parsed.data.audioOnly,
      scriptMode: parsed.data.scriptMode,
      voiceInstructions: parsed.data.voiceInstructions,
      videoInstructions: parsed.data.videoInstructions,
      referenceUrl: parsed.data.referenceUrl ?? undefined,
      customAudioAssetId: parsed.data.customAudioAssetId ?? null,
      attachedAssetIds: parsed.data.attachedAssetIds,
      aspectRatio: parsed.data.aspectRatio,
      targetDurationSeconds: parsed.data.targetDurationSeconds,
      brandOverlay: parsed.data.brandOverlay,
      outroHandle: parsed.data.outroHandle,
      playlistName: parsed.data.playlistName,
      audienceLevel: parsed.data.audienceLevel,
      subjectTrack: parsed.data.subjectTrack,
      keywordHeaders: parsed.data.keywordHeaders,
      scenes: parsed.data.scenes,
      components: parsed.data.components,
      versions: parsed.data.versions,
      sourceAssetId: parsed.data.sourceAssetId ?? null,
      trimStartSeconds: parsed.data.trimStartSeconds,
      trimEndSeconds: parsed.data.trimEndSeconds,
    });
    const project = await createProjectInWorkspace({
      workspaceId: workspaceIdCheck.data,
      userId: user.id,
      title: parsed.data.title,
      engineType: parsed.data.engineType,
      prompt: parsed.data.prompt,
      specJson: specJson as unknown as Record<string, unknown>,
    });
    if (moderation.decision === 'review') {
      await recordModerationEvent({
        workspaceId: workspaceIdCheck.data,
        actorUserId: user.id,
        targetType: 'project',
        targetRef: project.id,
        decision: 'review',
        reason: moderation.reason ?? 'Flagged for optional review.',
      });
    }
    res.status(201).json({
      project,
      moderationNotice: moderation.decision === 'review' ? moderation.reason : undefined,
    });
  } catch (error) {
    console.error('Failed to create project:', error);
    res.status(500).json({ error: 'Failed to create project.' });
  }
});

app.patch(
  '/api/workspaces/:workspaceId/projects/:projectId',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projectIdCheck = UuidSchema.safeParse(req.params.projectId);
    if (!workspaceIdCheck.success || !projectIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    const parsed = UpdateProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid project update payload.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const existing = await getProjectInWorkspace(workspaceIdCheck.data, projectIdCheck.data);
      if (!existing) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      if (parsed.data.visualStyle && !VALID_VISUAL_STYLE_IDS.has(parsed.data.visualStyle)) {
        res.status(400).json({ error: 'Selected visual style is not supported.' });
        return;
      }
      if (parsed.data.referenceUrl && !isSafeReferenceUrl(parsed.data.referenceUrl)) {
        res.status(400).json({ error: 'Reference video URL must be a valid public http(s) link.' });
        return;
      }
      const patchAssetIds = Array.from(
        new Set(
          [
            parsed.data.sourceAssetId,
            parsed.data.customAudioAssetId,
            parsed.data.avatarAssetId,
            parsed.data.logoAssetId,
            parsed.data.characterRefAssetId,
            ...(parsed.data.attachedAssetIds ?? []),
            ...(parsed.data.scenes?.map((s) => s.referenceAssetId) ?? []),
          ].filter((id): id is string => Boolean(id)),
        ),
      );
      for (const assetId of patchAssetIds) {
        const asset = await getAssetInWorkspace(workspaceIdCheck.data, assetId);
        if (!asset) {
          res.status(404).json({ error: 'One of the selected media files was not found in this workspace.' });
          return;
        }
      }
      const textToCheck = [
        parsed.data.title ?? existing.title,
        parsed.data.prompt ?? '',
        parsed.data.voiceInstructions ?? '',
        parsed.data.videoInstructions ?? '',
        parsed.data.characterDescription ?? '',
        parsed.data.customStyleName ?? '',
        parsed.data.playlistName ?? '',
        ...(parsed.data.scenes?.map((s) => `${s.header} ${s.narration} ${s.visualPrompt}`) ?? []),
        ...(parsed.data.components?.map((c) => `${c.description} ${c.editPrompt ?? ''}`) ?? []),
      ].join('\n');
      const moderation = moderateTextContent(textToCheck);
      if (moderation.decision === 'block') {
        await recordModerationEvent({
          workspaceId: workspaceIdCheck.data,
          actorUserId: user.id,
          targetType: 'project',
          targetRef: existing.id,
          decision: 'block',
          reason: moderation.reason ?? 'Blocked by content safety policy.',
        });
        res.status(422).json({
          error: moderation.reason ?? 'Update blocked by content safety policy.',
        });
        return;
      }

      const prevSpec = (existing.specJson ?? {}) as Record<string, unknown>;
      const nextSpec = buildProjectSpec({
        prompt: parsed.data.prompt ?? (typeof prevSpec.prompt === 'string' ? prevSpec.prompt : undefined),
        coreEngineMode:
          parsed.data.coreEngineMode ?? (prevSpec.coreEngineMode as CoreEngineMode | undefined),
        canvasVariant:
          parsed.data.canvasVariant ?? (prevSpec.canvasVariant as CanvasVariantCode | undefined),
        studioSubMode:
          parsed.data.studioSubMode ?? (prevSpec.studioSubMode as StudioSubModeCode | undefined),
        classicStylePreset:
          parsed.data.classicStylePreset ??
          (typeof prevSpec.classicStylePreset === 'string' ? prevSpec.classicStylePreset : undefined),
        customStyleName:
          parsed.data.customStyleName ??
          (typeof prevSpec.customStyleName === 'string' ? prevSpec.customStyleName : undefined),
        colorMode: parsed.data.colorMode ?? (prevSpec.colorMode as ColorModeCode | undefined),
        resolution: parsed.data.resolution ?? (prevSpec.resolution as ResolutionCode | undefined),
        effort: parsed.data.effort ?? (prevSpec.effort as EffortCode | undefined),
        pacing: parsed.data.pacing ?? (prevSpec.pacing as PacingCode | undefined),
        editScriptFirst:
          parsed.data.editScriptFirst ??
          (typeof prevSpec.editScriptFirst === 'boolean' ? prevSpec.editScriptFirst : false),
        sceneBoundaryMode:
          parsed.data.sceneBoundaryMode ??
          (prevSpec.sceneBoundaryMode as SceneBoundaryModeCode | undefined),
        scriptOnlyOnScreenText:
          parsed.data.scriptOnlyOnScreenText ??
          (typeof prevSpec.scriptOnlyOnScreenText === 'boolean'
            ? prevSpec.scriptOnlyOnScreenText
            : false),
        ownNarrationMode:
          parsed.data.ownNarrationMode ??
          (prevSpec.ownNarrationMode as OwnNarrationModeCode | undefined),
        webcamLayout:
          parsed.data.webcamLayout ?? (prevSpec.webcamLayout as WebcamLayoutCode | undefined),
        presenterMode:
          parsed.data.presenterMode ?? (prevSpec.presenterMode as PresenterModeCode | undefined),
        avatarId:
          parsed.data.avatarId ??
          (typeof prevSpec.avatarId === 'string' ? prevSpec.avatarId : undefined),
        avatarAssetId:
          parsed.data.avatarAssetId !== undefined
            ? parsed.data.avatarAssetId
            : (prevSpec.avatarAssetId as string | null | undefined),
        logoAssetId:
          parsed.data.logoAssetId !== undefined
            ? parsed.data.logoAssetId
            : (prevSpec.logoAssetId as string | null | undefined),
        characterDescription:
          parsed.data.characterDescription ??
          (typeof prevSpec.characterDescription === 'string'
            ? prevSpec.characterDescription
            : undefined),
        characterRefAssetId:
          parsed.data.characterRefAssetId !== undefined
            ? parsed.data.characterRefAssetId
            : (prevSpec.characterRefAssetId as string | null | undefined),
        backgroundMusic:
          parsed.data.backgroundMusic ??
          (prevSpec.backgroundMusic as BackgroundMusicCode | undefined),
        multiLanguages:
          parsed.data.multiLanguages ??
          (Array.isArray(prevSpec.multiLanguages)
            ? (prevSpec.multiLanguages as VoiceLanguageCode[])
            : undefined),
        mediaDisplayModes:
          parsed.data.mediaDisplayModes ??
          (prevSpec.mediaDisplayModes && typeof prevSpec.mediaDisplayModes === 'object'
            ? (prevSpec.mediaDisplayModes as Record<string, MediaDisplayModeCode>)
            : undefined),
        visualStyle:
          parsed.data.visualStyle ??
          (typeof prevSpec.visualStyle === 'string' ? prevSpec.visualStyle : 'sketch-whiteboard'),
        subStyle:
          parsed.data.subStyle ??
          (typeof prevSpec.subStyle === 'string' ? prevSpec.subStyle : undefined),
        voiceLanguage:
          parsed.data.voiceLanguage ??
          (prevSpec.voiceLanguage as VoiceLanguageCode | undefined),
        narratorTone:
          parsed.data.narratorTone ??
          (prevSpec.narratorTone as 'calm' | 'energetic' | 'conversational' | undefined),
        voiceGender:
          parsed.data.voiceGender ??
          (prevSpec.voiceGender as 'female' | 'male' | undefined),
        voiceId:
          parsed.data.voiceId ??
          (typeof prevSpec.voiceId === 'string' ? prevSpec.voiceId : undefined),
        dualVoiceConversational:
          parsed.data.dualVoiceConversational ??
          (typeof prevSpec.dualVoiceConversational === 'boolean'
            ? prevSpec.dualVoiceConversational
            : false),
        penInHand:
          parsed.data.penInHand ??
          (typeof prevSpec.penInHand === 'boolean' ? prevSpec.penInHand : false),
        audioOnly:
          parsed.data.audioOnly ??
          (typeof prevSpec.audioOnly === 'boolean' ? prevSpec.audioOnly : false),
        scriptMode:
          parsed.data.scriptMode ??
          (prevSpec.scriptMode as ScriptModeCode | undefined),
        voiceInstructions:
          parsed.data.voiceInstructions ??
          (typeof prevSpec.voiceInstructions === 'string' ? prevSpec.voiceInstructions : undefined),
        videoInstructions:
          parsed.data.videoInstructions ??
          (typeof prevSpec.videoInstructions === 'string' ? prevSpec.videoInstructions : undefined),
        referenceUrl:
          parsed.data.referenceUrl !== undefined
            ? (parsed.data.referenceUrl ?? undefined)
            : (typeof prevSpec.referenceUrl === 'string' ? prevSpec.referenceUrl : undefined),
        customAudioAssetId:
          parsed.data.customAudioAssetId !== undefined
            ? parsed.data.customAudioAssetId
            : (prevSpec.customAudioAssetId as string | null | undefined),
        attachedAssetIds:
          parsed.data.attachedAssetIds ??
          (Array.isArray(prevSpec.attachedAssetIds)
            ? (prevSpec.attachedAssetIds as string[])
            : []),
        aspectRatio:
          parsed.data.aspectRatio ?? (prevSpec.aspectRatio as '16:9' | '9:16' | '1:1' | undefined),
        targetDurationSeconds:
          parsed.data.targetDurationSeconds ??
          (typeof prevSpec.targetDurationSeconds === 'number'
            ? prevSpec.targetDurationSeconds
            : 60),
        brandOverlay:
          parsed.data.brandOverlay ??
          (typeof prevSpec.brandOverlay === 'boolean' ? prevSpec.brandOverlay : false),
        outroHandle:
          parsed.data.outroHandle ??
          (typeof prevSpec.outroHandle === 'string' ? prevSpec.outroHandle : undefined),
        playlistName:
          parsed.data.playlistName !== undefined
            ? parsed.data.playlistName
            : typeof prevSpec.playlistName === 'string'
              ? prevSpec.playlistName
              : undefined,
        audienceLevel:
          parsed.data.audienceLevel ??
          (prevSpec.audienceLevel as AudienceLevelCode | undefined),
        subjectTrack:
          parsed.data.subjectTrack ??
          (prevSpec.subjectTrack as SubjectTrackCode | undefined),
        keywordHeaders:
          parsed.data.keywordHeaders ??
          (Array.isArray(prevSpec.keywordHeaders)
            ? (prevSpec.keywordHeaders as string[])
            : undefined),
        scenes:
          parsed.data.scenes ??
          (Array.isArray(prevSpec.scenes) ? (prevSpec.scenes as StoryboardScene[]) : undefined),
        components:
          parsed.data.components ??
          (Array.isArray(prevSpec.components) ? (prevSpec.components as SceneComponent[]) : []),
        versions:
          parsed.data.versions ??
          (Array.isArray(prevSpec.versions) ? (prevSpec.versions as ProjectVersion[]) : []),
        sourceAssetId:
          parsed.data.sourceAssetId !== undefined
            ? parsed.data.sourceAssetId
            : (prevSpec.sourceAssetId as string | null | undefined),
        trimStartSeconds:
          parsed.data.trimStartSeconds ??
          (typeof prevSpec.trimStartSeconds === 'number' ? prevSpec.trimStartSeconds : undefined),
        trimEndSeconds:
          parsed.data.trimEndSeconds ??
          (typeof prevSpec.trimEndSeconds === 'number' ? prevSpec.trimEndSeconds : undefined),
      });

      const updated = await updateProjectInWorkspace({
        workspaceId: workspaceIdCheck.data,
        projectId: projectIdCheck.data,
        actorUserId: user.id,
        title: parsed.data.title,
        engineType: parsed.data.engineType,
        specJson: nextSpec as unknown as Record<string, unknown>,
      });
      res.json({ project: updated });
    } catch (error) {
      console.error('Failed to update project:', error);
      res.status(500).json({ error: 'Failed to update project.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/projects/:projectId/duplicate',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projectIdCheck = UuidSchema.safeParse(req.params.projectId);
    if (!workspaceIdCheck.success || !projectIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const copy = await duplicateProjectInWorkspace(
        workspaceIdCheck.data,
        projectIdCheck.data,
        user.id,
      );
      if (!copy) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.status(201).json({ project: copy });
    } catch (error) {
      console.error('Failed to duplicate project:', error);
      res.status(500).json({ error: 'Failed to duplicate project.' });
    }
  },
);

app.get(
  '/api/workspaces/:workspaceId/projects/:projectId/srt',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projectIdCheck = UuidSchema.safeParse(req.params.projectId);
    if (!workspaceIdCheck.success || !projectIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:read')) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const project = await getProjectInWorkspace(workspaceIdCheck.data, projectIdCheck.data);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const spec = (project.specJson ?? {}) as Record<string, unknown>;
      const scenes =
        Array.isArray(spec.scenes) && spec.scenes.length > 0
          ? (spec.scenes as StoryboardScene[])
          : buildDefaultScenes(
              getVisualStylePreset(
                typeof spec.visualStyle === 'string' ? spec.visualStyle : undefined,
              ).keywordHeaders,
              typeof spec.targetDurationSeconds === 'number' ? spec.targetDurationSeconds : 60,
              typeof spec.prompt === 'string' ? spec.prompt : undefined,
            );
      const srtContent = buildSrtFromScenes(scenes);
      const safeFilename = sanitizeFilename(`${project.title}.srt`);
      res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(srtContent);
    } catch (error) {
      console.error('Failed to export SRT:', error);
      res.status(500).json({ error: 'Failed to export captions.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/projects/:projectId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projectIdCheck = UuidSchema.safeParse(req.params.projectId);
    if (!workspaceIdCheck.success || !projectIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:delete')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const deleted = await deleteProjectInWorkspace(
        workspaceIdCheck.data,
        projectIdCheck.data,
        user.id,
      );
      if (!deleted) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete project:', error);
      res.status(500).json({ error: 'Failed to delete project.' });
    }
  },
);

app.get('/api/workspaces/:workspaceId/assets', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'assets:read')) {
      res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
      return;
    }
    const rows = await listAssetsForWorkspace(workspaceIdCheck.data);
    res.json({ assets: rows, storageConfigured: config.storage.configured });
  } catch (error) {
    console.error('Failed to list assets:', error);
    res.status(500).json({ error: 'Failed to load assets.' });
  }
});

app.post(
  '/api/workspaces/:workspaceId/assets/presign-upload',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    const parsed = PresignUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid upload request.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:upload')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }

      if (!ALLOWED_UPLOAD_MIME_TYPES.has(parsed.data.mimeType)) {
        res.status(400).json({
          error: 'Unsupported file type. Upload MP4, WebM, MOV, MP3, WAV, OGG, PNG, JPG, WebP, TXT, or PDF.',
        });
        return;
      }

      const signed = await createSignedUploadUrl(config.storage, {
        workspaceId: workspaceIdCheck.data,
        filename: parsed.data.filename,
        mimeType: parsed.data.mimeType,
        sizeBytes: parsed.data.sizeBytes,
        maxUploadBytes: config.quotas.maxUploadBytes,
      });

      const asset = await registerPendingAsset({
        workspaceId: workspaceIdCheck.data,
        projectId: parsed.data.projectId ?? null,
        storageKey: signed.storageKey,
        originalFilename: parsed.data.filename,
        mimeType: parsed.data.mimeType,
        sizeBytes: parsed.data.sizeBytes,
      });

      res.status(201).json({
        asset,
        uploadUrl: signed.uploadUrl,
        expiresInSeconds: signed.expiresInSeconds,
        requiredHeaders: signed.requiredHeaders,
      });
    } catch (error) {
      if (error instanceof StorageNotConfiguredError) {
        res.status(503).json({ error: error.message });
        return;
      }
      console.error('Failed to presign upload:', error);
      res.status(400).json({ error: 'Unable to prepare file upload.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/assets/:assetId/confirm-upload',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const assetIdCheck = UuidSchema.safeParse(req.params.assetId);
    if (!workspaceIdCheck.success || !assetIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or asset id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:upload')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const updated = await markAssetUploaded(workspaceIdCheck.data, assetIdCheck.data);
      if (!updated) {
        res.status(404).json({ error: 'Asset not found.' });
        return;
      }
      res.json({ asset: updated });
    } catch (error) {
      console.error('Failed to confirm upload:', error);
      res.status(500).json({ error: 'Failed to confirm upload.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/assets/:assetId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const assetIdCheck = UuidSchema.safeParse(req.params.assetId);
    if (!workspaceIdCheck.success || !assetIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or asset id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:delete')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const deleted = await deleteAssetInWorkspace(
        workspaceIdCheck.data,
        assetIdCheck.data,
        user.id,
      );
      if (!deleted) {
        res.status(404).json({ error: 'Asset not found.' });
        return;
      }
      if (config.storage.driver === 'local') {
        await deleteLocalStorageObject(workspaceIdCheck.data, deleted.storageKey).catch(() => {});
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete asset:', error);
      res.status(500).json({ error: 'Failed to delete asset.' });
    }
  },
);

app.get(
  '/api/workspaces/:workspaceId/assets/:assetId/signed-url',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const assetIdCheck = UuidSchema.safeParse(req.params.assetId);
    if (!workspaceIdCheck.success || !assetIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or asset id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:read')) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const asset = await getAssetInWorkspace(workspaceIdCheck.data, assetIdCheck.data);
      if (!asset) {
        res.status(404).json({ error: 'Asset not found.' });
        return;
      }
      const signed = await createSignedDownloadUrl(
        config.storage,
        workspaceIdCheck.data,
        asset.storageKey,
        {
          mimeType: asset.mimeType,
          filename: asset.originalFilename,
        },
      );
      res.json(signed);
    } catch (error) {
      if (error instanceof StorageNotConfiguredError) {
        res.status(503).json({ error: error.message });
        return;
      }
      console.error('Failed to sign download URL:', error);
      res.status(500).json({ error: 'Unable to create download link.' });
    }
  },
);

const MAX_EXTRACT_BINARY_BYTES = 5 * 1024 * 1024; // 5 MB max uploaded PDF/text file for extraction

app.post(
  '/api/workspaces/:workspaceId/assets/:assetId/extract',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const assetIdCheck = UuidSchema.safeParse(req.params.assetId);
    if (!workspaceIdCheck.success || !assetIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or asset id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const asset = await getAssetInWorkspace(workspaceIdCheck.data, assetIdCheck.data);
      if (!asset) {
        res.status(404).json({ error: 'Asset not found.' });
        return;
      }

      const lowerName = asset.originalFilename.toLowerCase();
      const isPdf = asset.mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
      const isText =
        asset.mimeType === 'text/plain' ||
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md') ||
        lowerName.endsWith('.srt');

      if (!isPdf && !isText) {
        res.status(400).json({ error: 'Only PDF, TXT, MD, or SRT files can be extracted into chapters.' });
        return;
      }

      let rawBuffer: Buffer;
      if (config.storage.driver === 'local') {
        rawBuffer = await readLocalStorageObject(workspaceIdCheck.data, asset.storageKey);
      } else {
        const client = createS3Client(config.storage);
        const obj = await client.send(
          new GetObjectCommand({ Bucket: config.storage.bucket, Key: asset.storageKey }),
        );
        const bytes = await obj.Body?.transformToByteArray();
        if (!bytes) {
          res.status(404).json({ error: 'Could not read uploaded file bytes.' });
          return;
        }
        rawBuffer = Buffer.from(bytes);
      }

      if (rawBuffer.byteLength === 0 || rawBuffer.byteLength > MAX_EXTRACT_BINARY_BYTES) {
        res.status(400).json({ error: 'Uploaded file is empty or exceeds the 5 MB limit.' });
        return;
      }

      let extractedRaw = '';
      let pageCount = 1;

      if (isPdf) {
        const result = await extractText(new Uint8Array(rawBuffer), { mergePages: true });
        extractedRaw = Array.isArray(result.text) ? result.text.join('\n\n') : String(result.text ?? '');
        pageCount = Math.max(1, Number(result.totalPages) || 1);
      } else {
        if (rawBuffer.includes(0)) {
          res.status(400).json({ error: 'Binary file rejected. Upload a valid UTF-8 text or SRT file.' });
          return;
        }
        extractedRaw = rawBuffer.toString('utf8');
      }

      const cleaned = extractedRaw
        .replace(/\r\n/g, '\n')
        .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (!cleaned) {
        res.status(422).json({
          error: isPdf
            ? 'No selectable text found in this PDF. Try a text-based PDF or paste notes manually.'
            : 'Uploaded notes file contains no readable text.',
        });
        return;
      }

      const truncated = cleaned.length > MAX_PROMPT_LENGTH;
      const text = truncated ? cleaned.slice(0, MAX_PROMPT_LENGTH) : cleaned;
      const isSrt =
        lowerName.endsWith('.srt') ||
        /\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/.test(text);

      const scenes = isSrt
        ? parseScriptOrSrtToScenes(text, MAX_SCENES)
        : buildDefaultScenes([], Math.min(1800, Math.max(60, Math.round(text.split(/\s+/).length / 2.2))), text);

      const detected = detectAudienceAndSubject(text);
      res.json({
        text,
        scenes,
        pageCount,
        truncated,
        detected,
      });
    } catch (error) {
      if (error instanceof StorageNotConfiguredError) {
        res.status(503).json({ error: error.message });
        return;
      }
      console.error('Failed to extract document text:', error);
      res.status(500).json({ error: 'Failed to extract text from document.' });
    }
  },
);

const EnqueueRenderSchema = z.object({
  projectId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(120),
  durationSeconds: z.number().int().min(1).max(3600).default(5),
  timeoutSeconds: z.number().int().min(30).max(1200).optional(),
});

app.get(
  '/api/workspaces/:workspaceId/renders',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:read')) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const [jobs, quota] = await Promise.all([
        listRenderJobsForWorkspace(workspaceIdCheck.data),
        getWorkspaceRenderQuotaSummary(workspaceIdCheck.data),
      ]);
      res.json({ jobs, quota });
    } catch (error) {
      console.error('Failed to list render jobs:', error);
      res.status(500).json({ error: 'Failed to load render queue.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/renders',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    const parsed = EnqueueRenderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid render request.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const safetyState = await getWorkspaceSafetyState(workspaceIdCheck.data);
      const spendCheck = checkAiSpendAndKillSwitch({
        ...safetyState,
        estimatedCostMicrousd: 0,
      });
      if (!spendCheck.allowed) {
        res.status(spendCheck.code === 'KILL_SWITCH' ? 403 : 429).json({
          error: spendCheck.reason ?? 'Rendering is currently unavailable for this workspace.',
          code: spendCheck.code,
        });
        return;
      }
      const result = await enqueueRenderJob({
        workspaceId: workspaceIdCheck.data,
        projectId: parsed.data.projectId,
        userId: user.id,
        idempotencyKey: parsed.data.idempotencyKey,
        durationSeconds: parsed.data.durationSeconds,
        timeoutSeconds: parsed.data.timeoutSeconds,
      });
      if ('error' in result) {
        const status =
          result.error === 'NOT_FOUND'
            ? 404
            : result.error === 'KILL_SWITCH'
              ? 403
              : 429;
        res.status(status).json({ error: result.message, code: result.error });
        return;
      }
      res.status(result.deduplicated ? 200 : 201).json({
        job: result.job,
        deduplicated: result.deduplicated,
      });
    } catch (error) {
      console.error('Failed to enqueue render job:', error);
      res.status(500).json({ error: 'Failed to enqueue render job.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/renders/:jobId/cancel',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const jobIdCheck = UuidSchema.safeParse(req.params.jobId);
    if (!workspaceIdCheck.success || !jobIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or job id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const cancelled = await cancelQueuedRenderJob(
        workspaceIdCheck.data,
        jobIdCheck.data,
        user.id,
      );
      if (!cancelled) {
        res.status(404).json({ error: 'Queued render job not found.' });
        return;
      }
      res.json({ job: cancelled });
    } catch (error) {
      console.error('Failed to cancel render job:', error);
      res.status(500).json({ error: 'Failed to cancel render job.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/renders/:jobId/retry',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const jobIdCheck = UuidSchema.safeParse(req.params.jobId);
    if (!workspaceIdCheck.success || !jobIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or job id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const requeued = await retryDeadLetterJob(
        workspaceIdCheck.data,
        jobIdCheck.data,
        user.id,
      );
      if (!requeued) {
        res.status(404).json({ error: 'Failed or cancelled render job not found.' });
        return;
      }
      res.json({ job: requeued });
    } catch (error) {
      console.error('Failed to retry render job:', error);
      res.status(500).json({ error: 'Failed to retry render job.' });
    }
  },
);

const KillSwitchSchema = z.object({
  enabled: z.boolean(),
});
const CreateVoiceConsentSchema = z.object({
  subjectName: z.string().trim().min(2).max(120),
  consentAudioAssetId: z.string().uuid().optional().nullable(),
  consentTextVersion: z.string().trim().min(2).max(24).optional(),
});
const VoiceCloneCheckSchema = z.object({
  consentId: z.string().uuid().optional(),
});
const AbuseReportSchema = z.object({
  workspaceId: z.string().uuid().optional().nullable(),
  targetRef: z.string().trim().min(2).max(160),
  category: z.enum(['harassment', 'copyright', 'deepfake', 'spam', 'malware', 'other']),
  details: z.string().trim().min(5).max(1500),
});

app.get(
  '/api/workspaces/:workspaceId/safety',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'workspace:read')) {
        res.status(403).json({ error: 'Forbidden: no access to this workspace.' });
        return;
      }
      const canManage = hasWorkspacePermission(membership.role, 'workspace:manage');
      const [safety, voiceConsents, abuseReports] = await Promise.all([
        getWorkspaceSafetyState(workspaceIdCheck.data),
        listVoiceConsents(workspaceIdCheck.data),
        canManage ? listWorkspaceAbuseReports(workspaceIdCheck.data) : Promise.resolve([]),
      ]);
      res.json({ safety, voiceConsents, abuseReports });
    } catch (error) {
      console.error('Failed to load safety settings:', error);
      res.status(500).json({ error: 'Failed to load safety settings.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/safety/kill-switch',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    const parsed = KillSwitchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid kill switch payload.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'workspace:manage')) {
        res.status(403).json({ error: 'Forbidden: only workspace owners can change this setting.' });
        return;
      }
      const updated = await setWorkspaceKillSwitch(
        workspaceIdCheck.data,
        user.id,
        parsed.data.enabled,
      );
      if (!updated) {
        res.status(404).json({ error: 'Workspace not found.' });
        return;
      }
      res.json({ workspaceKillSwitch: updated.killSwitchEnabled });
    } catch (error) {
      console.error('Failed to toggle kill switch:', error);
      res.status(500).json({ error: 'Failed to update safety switch.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/voice-consents',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    const parsed = CreateVoiceConsentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enter the speaker name (2 to 120 characters).' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:upload')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      if (parsed.data.consentAudioAssetId) {
        const asset = await getAssetInWorkspace(
          workspaceIdCheck.data,
          parsed.data.consentAudioAssetId,
        );
        if (!asset) {
          res.status(404).json({ error: 'Selected consent audio asset was not found in this workspace.' });
          return;
        }
      }
      const consent = await createVoiceConsent({
        workspaceId: workspaceIdCheck.data,
        verifierUserId: user.id,
        subjectName: parsed.data.subjectName,
        consentAudioAssetId: parsed.data.consentAudioAssetId ?? null,
        consentTextVersion: parsed.data.consentTextVersion,
      });
      res.status(201).json({ consent });
    } catch (error) {
      console.error('Failed to record voice consent:', error);
      res.status(500).json({ error: 'Failed to record voice consent.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/voice-consents/:consentId',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    const consentIdCheck = UuidSchema.safeParse(req.params.consentId);
    if (!workspaceIdCheck.success || !consentIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or consent id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'assets:upload')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const revoked = await revokeVoiceConsent(
        workspaceIdCheck.data,
        consentIdCheck.data,
        user.id,
      );
      if (!revoked) {
        res.status(404).json({ error: 'Voice consent record not found.' });
        return;
      }
      res.json({ ok: true, revokedAt: revoked.revokedAt });
    } catch (error) {
      console.error('Failed to revoke voice consent:', error);
      res.status(500).json({ error: 'Failed to revoke voice consent.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/voice-clone-check',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
    if (!workspaceIdCheck.success) {
      res.status(400).json({ error: 'Invalid workspace id.' });
      return;
    }
    const parsed = VoiceCloneCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid voice consent check request.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(workspaceIdCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const consent = parsed.data.consentId
        ? await getVoiceConsentById(workspaceIdCheck.data, parsed.data.consentId)
        : null;
      const check = isVoiceCloningAllowed(
        consent
          ? {
              workspaceId: consent.workspaceId,
              targetWorkspaceId: workspaceIdCheck.data,
              revokedAt: consent.revokedAt,
            }
          : null,
      );
      if (!check.allowed) {
        res.status(403).json({ allowed: false, error: check.reason });
        return;
      }
      res.json({ allowed: true });
    } catch (error) {
      console.error('Failed to check voice cloning consent:', error);
      res.status(500).json({ error: 'Failed to verify voice consent.' });
    }
  },
);

app.post(
  '/api/abuse-reports',
  mutationLimiter,
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = AbuseReportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete the category, target, and details (5+ characters).' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      let validatedWorkspaceId: string | null = null;
      if (parsed.data.workspaceId) {
        const membership = await getMembership(parsed.data.workspaceId, user.id);
        if (!membership) {
          res.status(403).json({ error: 'Forbidden: no access to the referenced workspace.' });
          return;
        }
        validatedWorkspaceId = parsed.data.workspaceId;
      }
      const report = await createAbuseReport({
        workspaceId: validatedWorkspaceId,
        reporterUserId: user.id,
        targetRef: parsed.data.targetRef,
        category: parsed.data.category,
        details: parsed.data.details,
      });
      res.status(201).json({ report });
    } catch (error) {
      console.error('Failed to submit abuse report:', error);
      res.status(500).json({ error: 'Failed to submit abuse report.' });
    }
  },
);

app.put('/api/storage/upload/:token', (req: Request, res: Response) => {
  const token = typeof req.params.token === 'string' ? req.params.token : '';
  let payload;
  try {
    payload = verifyLocalStorageToken(token, 'put');
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : 'Invalid upload token.' });
    return;
  }

  const contentTypeHeader = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase();
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(payload.mimeType) || contentTypeHeader !== payload.mimeType) {
    res.status(400).json({ error: 'Uploaded Content-Type does not match signed request.' });
    return;
  }

  const maxBytes = payload.maxBytes ?? config.quotas.maxUploadBytes;
  const declaredLength = Number(req.headers['content-length'] ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    res.status(413).json({ error: 'Uploaded file exceeds signed size limit.' });
    return;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  let aborted = false;

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      aborted = true;
      res.status(413).json({ error: 'Uploaded file exceeds signed size limit.' });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    const buffer = Buffer.concat(chunks);
    const scan = scanUploadedBuffer(buffer, payload.mimeType);
    if (!scan.safe) {
      recordModerationEvent({
        workspaceId: payload.workspaceId,
        targetType: 'upload',
        targetRef: payload.storageKey,
        decision: 'block',
        reason: scan.reason ?? 'Upload rejected by safety scan.',
      })
        .catch(() => {})
        .finally(() => {
          res.status(422).json({
            error: scan.reason ?? 'Uploaded file failed safety verification.',
            scanStatus: scan.scanStatus,
          });
        });
      return;
    }
    writeLocalStorageObject(payload.workspaceId, payload.storageKey, buffer)
      .then(() => {
        res.status(200).json({ ok: true, sizeBytes: buffer.length, scanStatus: scan.scanStatus });
      })
      .catch((error) => {
        console.error('Local signed upload failed:', error);
        res.status(500).json({ error: 'Failed to store uploaded file.' });
      });
  });

  req.on('error', () => {
    if (!aborted && !res.headersSent) {
      res.status(400).json({ error: 'Upload stream interrupted.' });
    }
  });
});

app.get('/api/storage/download/:token', async (req: Request, res: Response) => {
  const token = typeof req.params.token === 'string' ? req.params.token : '';
  let payload;
  try {
    payload = verifyLocalStorageToken(token, 'get');
  } catch (error) {
    res.status(403).json({ error: error instanceof Error ? error.message : 'Invalid download token.' });
    return;
  }

  try {
    const data = await readLocalStorageObject(payload.workspaceId, payload.storageKey);
    const totalLength = data.byteLength;
    const safeName = sanitizeFilename(payload.filename ?? 'download.bin');
    const isInline = req.query.inline === '1';
    const disposition = isInline ? 'inline' : 'attachment';

    res.setHeader('Content-Type', payload.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    const rangeHeader = req.headers.range;
    if (rangeHeader && typeof rangeHeader === 'string' && /^bytes=\d*-\d*$/.test(rangeHeader.trim())) {
      const [rawStart, rawEnd] = rangeHeader.trim().slice(6).split('-');
      const start = rawStart ? Number.parseInt(rawStart, 10) : 0;
      const end = rawEnd ? Math.min(totalLength - 1, Number.parseInt(rawEnd, 10)) : totalLength - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= totalLength || start > end) {
        res.status(416).setHeader('Content-Range', `bytes */${totalLength}`).end();
        return;
      }
      const chunk = data.subarray(start, end + 1);
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
      res.setHeader('Content-Length', String(chunk.byteLength));
      res.send(chunk);
      return;
    }

    res.setHeader('Content-Length', String(totalLength));
    res.send(data);
  } catch (error) {
    console.error('Local signed download failed:', error);
    res.status(404).json({ error: 'File not found.' });
  }
});

// Shareable watch-view lookup — strictly gated by auth + workspace membership
app.get('/api/projects/:projectId', requireAuth, async (req: AuthRequest, res: Response) => {
  const projectIdCheck = UuidSchema.safeParse(req.params.projectId);
  if (!projectIdCheck.success) {
    res.status(400).json({ error: 'Invalid project id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const project = await findAccessibleProjectById(user.id, projectIdCheck.data);
    if (!project) {
      res.status(404).json({ error: 'Project not found or you do not have access.' });
      return;
    }
    res.json({ project });
  } catch (error) {
    console.error('Failed to fetch shared project:', error);
    res.status(500).json({ error: 'Could not load project.' });
  }
});

// Workspace JSON data export (owner-only; excludes internal storage keys)
app.get('/api/workspaces/:workspaceId/export', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || membership.role !== 'owner') {
      res.status(403).json({ error: 'Forbidden: workspace owner role required to export data.' });
      return;
    }
    const payload = await exportWorkspaceData(workspaceIdCheck.data);
    if (!payload) {
      res.status(404).json({ error: 'Workspace not found.' });
      return;
    }
    const safeSlug = sanitizeFilename(payload.workspace.slug || 'workspace');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="brilliant-p-export-${safeSlug}.json"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(JSON.stringify(payload, null, 2));
  } catch (error) {
    console.error('Failed to export workspace data:', error);
    res.status(500).json({ error: 'Failed to export workspace data.' });
  }
});

const RetentionUpdateSchema = z.object({
  retentionDays: z.union([
    z.literal(0),
    z.literal(7),
    z.literal(30),
    z.literal(90),
    z.literal(365),
  ]),
});

app.get('/api/workspaces/:workspaceId/retention', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden: workspace membership required.' });
      return;
    }
    const retentionDays = await getWorkspaceRetentionDays(workspaceIdCheck.data);
    res.json({ retentionDays });
  } catch (error) {
    console.error('Failed to load retention policy:', error);
    res.status(500).json({ error: 'Could not load retention policy.' });
  }
});

app.patch('/api/workspaces/:workspaceId/retention', requireAuth, async (req: AuthRequest, res: Response) => {
  const workspaceIdCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!workspaceIdCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  const parsed = RetentionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Retention period must be 0, 7, 30, 90, or 365 days.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(workspaceIdCheck.data, user.id);
    if (!membership || membership.role !== 'owner') {
      res.status(403).json({ error: 'Forbidden: workspace owner role required.' });
      return;
    }
    const retentionDays = await setWorkspaceRetentionDays(
      workspaceIdCheck.data,
      user.id,
      parsed.data.retentionDays,
    );
    res.json({ retentionDays });
  } catch (error) {
    console.error('Failed to update retention policy:', error);
    res.status(500).json({ error: 'Could not update retention policy.' });
  }
});

const DeleteAccountSchema = z.object({
  confirmEmail: z.string().trim().email().max(180),
});

app.delete('/api/auth/account', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = DeleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please type your account email address to confirm deletion.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    if (parsed.data.confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
      res.status(400).json({ error: 'Confirmation email does not match your signed-in account.' });
      return;
    }
    const result = await deleteUserAccount(user.id);
    // Best-effort cleanup of local storage files from deleted solo-owner workspaces
    for (const obj of result.deletedStorageObjects) {
      try {
        await deleteLocalStorageObject(obj.workspaceId, obj.storageKey);
      } catch {
        // Ignore missing/already-removed local files during account deletion cleanup
      }
    }
    const existing = readCookie(req.headers.cookie, SESSION_COOKIE_NAME);
    if (existing) {
      revokeSignedSessionToken(existing, firebaseConfig.projectId);
    }
    setSessionCookie(res, '', 0);
    res.json({ ok: true, deletedWorkspaceIds: result.deletedWorkspaceIds });
  } catch (error) {
    console.error('Failed to delete account:', error);
    res.status(500).json({ error: 'Account deletion failed. Please try again.' });
  }
});

// Timestamped team review comments on watch view (workspace members only)
const CreateCommentSchema = z.object({
  timestampSeconds: z.number().min(0).max(3600),
  body: z.string().trim().min(1).max(600),
});

app.get(
  '/api/workspaces/:workspaceId/projects/:projectId/comments',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    if (!wsCheck.success || !projCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership) {
        res.status(403).json({ error: 'Forbidden: workspace membership required.' });
        return;
      }
      const project = await getProjectInWorkspace(wsCheck.data, projCheck.data);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const comments = await listProjectComments(wsCheck.data, projCheck.data);
      res.json({ comments });
    } catch (error) {
      console.error('Failed to load project comments:', error);
      res.status(500).json({ error: 'Could not load comments.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/projects/:projectId/comments',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    if (!wsCheck.success || !projCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    const parsed = CreateCommentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Comment must be 1–600 characters with a valid timestamp.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership) {
        res.status(403).json({ error: 'Forbidden: workspace membership required.' });
        return;
      }
      const project = await getProjectInWorkspace(wsCheck.data, projCheck.data);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const moderation = moderateTextContent(parsed.data.body);
      if (moderation.decision === 'block') {
        res.status(422).json({ error: moderation.reason ?? 'Comment blocked by safety policy.' });
        return;
      }
      const comment = await addProjectComment({
        workspaceId: wsCheck.data,
        projectId: projCheck.data,
        actorUserId: user.id,
        timestampSeconds: parsed.data.timestampSeconds,
        body: parsed.data.body,
      });
      res.status(201).json({ comment });
    } catch (error) {
      console.error('Failed to add project comment:', error);
      res.status(500).json({ error: 'Could not post comment.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/projects/:projectId/comments/:commentId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    const commentCheck = UuidSchema.safeParse(req.params.commentId);
    if (!wsCheck.success || !projCheck.success || !commentCheck.success) {
      res.status(400).json({ error: 'Invalid identifier.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership) {
        res.status(403).json({ error: 'Forbidden: workspace membership required.' });
        return;
      }
      const outcome = await deleteProjectComment({
        workspaceId: wsCheck.data,
        projectId: projCheck.data,
        commentId: commentCheck.data,
        actorUserId: user.id,
        isOwner: membership.role === 'owner',
      });
      if (outcome === 'not_found') {
        res.status(404).json({ error: 'Comment not found.' });
        return;
      }
      if (outcome === 'forbidden') {
        res.status(403).json({ error: 'Only the author or workspace owner can delete this comment.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete project comment:', error);
      res.status(500).json({ error: 'Could not delete comment.' });
    }
  },
);

// Revocable public unlisted share links (read-only, zero private metadata leaked)
app.get(
  '/api/workspaces/:workspaceId/projects/:projectId/share-link',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    if (!wsCheck.success || !projCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership) {
        res.status(403).json({ error: 'Forbidden: workspace membership required.' });
        return;
      }
      const status = await getProjectShareStatus(wsCheck.data, projCheck.data);
      res.json(status);
    } catch (error) {
      console.error('Failed to load share link status:', error);
      res.status(500).json({ error: 'Could not load share link status.' });
    }
  },
);

app.post(
  '/api/workspaces/:workspaceId/projects/:projectId/share-link',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    if (!wsCheck.success || !projCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const project = await getProjectInWorkspace(wsCheck.data, projCheck.data);
      if (!project) {
        res.status(404).json({ error: 'Project not found.' });
        return;
      }
      const created = await createProjectShareLink(wsCheck.data, projCheck.data, user.id);
      res.status(201).json({
        enabled: true,
        token: created.token,
        createdAt: created.createdAt,
        sharePath: `/?watch=${encodeURIComponent(created.token)}`,
      });
    } catch (error) {
      console.error('Failed to create public share link:', error);
      res.status(500).json({ error: 'Could not create public share link.' });
    }
  },
);

app.delete(
  '/api/workspaces/:workspaceId/projects/:projectId/share-link',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const projCheck = UuidSchema.safeParse(req.params.projectId);
    if (!wsCheck.success || !projCheck.success) {
      res.status(400).json({ error: 'Invalid workspace or project id.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      await revokeProjectShareLinks(wsCheck.data, projCheck.data, user.id);
      res.json({ enabled: false });
    } catch (error) {
      console.error('Failed to revoke share link:', error);
      res.status(500).json({ error: 'Could not revoke public share link.' });
    }
  },
);

const publicWatchRateLimit = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
  keyPrefix: 'public-watch',
});

app.get('/api/public/watch/:token', publicWatchRateLimit, async (req: Request, res: Response) => {
  const token = typeof req.params.token === 'string' ? req.params.token.trim() : '';
  if (!token || token.length < 16 || token.length > 128 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    res.status(400).json({ error: 'Invalid watch link token.' });
    return;
  }
  try {
    const project = await findPublicSharedProjectByToken(token);
    if (!project) {
      res.status(404).json({ error: 'This shared video link is invalid or has been revoked.' });
      return;
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ project });
  } catch (error) {
    console.error('Failed to load public watch video:', error);
    res.status(500).json({ error: 'Could not load shared video.' });
  }
});

// Workspace-saved reusable templates
const SaveTemplateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  engineType: z.enum(['topic', 'whiteboard', 'manim', 'trim']),
  specJson: z.record(z.string(), z.unknown()).optional(),
});

app.get('/api/workspaces/:workspaceId/templates', requireAuth, async (req: AuthRequest, res: Response) => {
  const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!wsCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(wsCheck.data, user.id);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden: workspace membership required.' });
      return;
    }
    const templates = await listWorkspaceTemplates(wsCheck.data);
    res.json({ templates });
  } catch (error) {
    console.error('Failed to load workspace templates:', error);
    res.status(500).json({ error: 'Could not load templates.' });
  }
});

app.post('/api/workspaces/:workspaceId/templates', requireAuth, async (req: AuthRequest, res: Response) => {
  const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!wsCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  const parsed = SaveTemplateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Template name must be 2–60 characters.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(wsCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
      res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
      return;
    }
    const raw = (parsed.data.specJson ?? {}) as Record<string, unknown>;
    const sanitizedSpec: Record<string, unknown> = {
      coreEngineMode: raw.coreEngineMode,
      visualStyle: raw.visualStyle,
      subStyle: raw.subStyle,
      aspectRatio: raw.aspectRatio,
      targetDurationSeconds: raw.targetDurationSeconds,
      voiceLanguage: raw.voiceLanguage,
      voiceGender: raw.voiceGender,
      voiceId: raw.voiceId,
      narratorTone: raw.narratorTone,
      backgroundMusic: raw.backgroundMusic,
      penInHand: raw.penInHand,
      colorMode: raw.colorMode,
      brandOverlay: raw.brandOverlay,
      outroHandle: typeof raw.outroHandle === 'string' ? raw.outroHandle.slice(0, 64) : undefined,
      playlistName: typeof raw.playlistName === 'string' ? raw.playlistName.slice(0, 60) : undefined,
      prompt: typeof raw.prompt === 'string' ? raw.prompt.slice(0, 2000) : undefined,
    };
    const template = await saveWorkspaceTemplate({
      workspaceId: wsCheck.data,
      actorUserId: user.id,
      name: parsed.data.name,
      engineType: parsed.data.engineType,
      specJson: sanitizedSpec,
    });
    res.status(201).json({ template });
  } catch (error) {
    console.error('Failed to save workspace template:', error);
    res.status(500).json({ error: 'Could not save template.' });
  }
});

app.delete(
  '/api/workspaces/:workspaceId/templates/:templateId',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
    const tplCheck = UuidSchema.safeParse(req.params.templateId);
    if (!wsCheck.success || !tplCheck.success) {
      res.status(400).json({ error: 'Invalid identifier.' });
      return;
    }
    try {
      const user = await resolveAuthenticatedUser(req);
      const membership = await getMembership(wsCheck.data, user.id);
      if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
        res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
        return;
      }
      const removed = await deleteWorkspaceTemplate(wsCheck.data, tplCheck.data, user.id);
      if (!removed) {
        res.status(404).json({ error: 'Template not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete workspace template:', error);
      res.status(500).json({ error: 'Could not delete template.' });
    }
  },
);

const BrandKitSchema = z.object({
  brandName: z.string().trim().min(1).max(40),
  primaryColor: z.string().trim().regex(/^#[0-9a-f]{6}$/i),
  accentColor: z.string().trim().regex(/^#[0-9a-f]{6}$/i),
  introTagline: z.string().trim().max(80).default(''),
  outroCta: z.string().trim().min(1).max(40).default('Save & Share!'),
  outroHandle: z.string().trim().max(64).default(''),
  logoAssetId: z.string().uuid().optional().nullable(),
});

app.get('/api/workspaces/:workspaceId/brand-kit', requireAuth, async (req: AuthRequest, res: Response) => {
  const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!wsCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(wsCheck.data, user.id);
    if (!membership) {
      res.status(403).json({ error: 'Forbidden: workspace membership required.' });
      return;
    }
    const brandKit = await getWorkspaceBrandKit(wsCheck.data);
    res.json({ brandKit });
  } catch (error) {
    console.error('Failed to load workspace brand kit:', error);
    res.status(500).json({ error: 'Could not load brand kit.' });
  }
});

app.put('/api/workspaces/:workspaceId/brand-kit', requireAuth, mutationLimiter, async (req: AuthRequest, res: Response) => {
  const wsCheck = UuidSchema.safeParse(req.params.workspaceId);
  if (!wsCheck.success) {
    res.status(400).json({ error: 'Invalid workspace id.' });
    return;
  }
  const parsed = BrandKitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid brand kit fields or hex color format (#RRGGBB).' });
    return;
  }
  try {
    const user = await resolveAuthenticatedUser(req);
    const membership = await getMembership(wsCheck.data, user.id);
    if (!membership || !hasWorkspacePermission(membership.role, 'projects:write')) {
      res.status(403).json({ error: 'Forbidden: editor or owner role required.' });
      return;
    }
    if (parsed.data.logoAssetId) {
      const logoAsset = await getAssetInWorkspace(wsCheck.data, parsed.data.logoAssetId);
      if (!logoAsset || !logoAsset.mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'Logo asset must be an uploaded image in this workspace.' });
        return;
      }
    }
    const brandKit = await saveWorkspaceBrandKit({
      workspaceId: wsCheck.data,
      actorUserId: user.id,
      brandKit: parsed.data,
    });
    res.json({ brandKit });
  } catch (error) {
    console.error('Failed to save workspace brand kit:', error);
    res.status(500).json({ error: 'Could not save brand kit.' });
  }
});

app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const bodyErr = err as { type?: string; status?: number; statusCode?: number };
  if (
    bodyErr?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && (bodyErr?.status === 400 || bodyErr?.statusCode === 400))
  ) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
    res.status(413).json({ error: 'Request payload is too large.' });
    return;
  }
  if (req.path.startsWith('/api/')) {
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error.' });
    return;
  }
  next(err);
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`Brilliant P API & Studio listening on port ${config.port} (${config.appEnv})`);
    void ensureLicenseRegisterSeeded().catch((err) => {
      console.warn('Initial license register seed deferred:', err);
    });
    void ensureRevokedSessionsTable().catch((err) => {
      console.warn('Initial revoked_sessions table init deferred:', err);
    });
    startEmbeddedWorker();
  });

  const handleShutdown = () => {
    stopEmbeddedWorker();
    void closePool();
  };
  process.once('SIGTERM', handleShutdown);
  process.once('SIGINT', handleShutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
