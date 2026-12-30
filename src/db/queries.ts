import crypto from 'node:crypto';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { isWorkspaceRole, type WorkspaceRole } from '../lib/rbac.ts';
import {
  assets,
  auditLogs,
  licenseRegister,
  projects,
  renderJobs,
  users,
  voiceConsents,
  workspaceInvites,
  workspaceMembers,
  workspaces,
} from './schema.ts';

export type { WorkspaceRole };
export type VideoEngineType = 'topic' | 'whiteboard' | 'manim' | 'trim';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database request failed. Please try again later.', { cause: error });
}

function slugifyWorkspaceName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'studio'}-${suffix}`;
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  emailVerified = false,
) {
  try {
    const [row] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        emailVerified,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          emailVerified,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function listWorkspacesForUser(userId: string) {
  try {
    return await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        planTier: workspaces.planTier,
        monthlyRenderSecondsQuota: workspaces.monthlyRenderSecondsQuota,
        monthlyAiUsdCap: workspaces.monthlyAiUsdCap,
        role: workspaceMembers.role,
        createdAt: workspaces.createdAt,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, userId))
      .orderBy(desc(workspaces.createdAt));
  } catch (error) {
    wrapDbError('listWorkspacesForUser', error);
  }
}

export async function ensureDefaultWorkspace(userId: string, label: string) {
  const existing = await listWorkspacesForUser(userId);
  if (existing.length > 0) {
    return existing;
  }
  await createWorkspace(userId, `${label}'s Studio`);
  return listWorkspacesForUser(userId);
}

export async function createWorkspace(userId: string, name: string) {
  try {
    return await db.transaction(async (tx) => {
      const [ws] = await tx
        .insert(workspaces)
        .values({
          name,
          slug: slugifyWorkspaceName(name),
        })
        .returning();

      await tx.insert(workspaceMembers).values({
        workspaceId: ws.id,
        userId,
        role: 'owner',
      });

      await tx.insert(auditLogs).values({
        workspaceId: ws.id,
        actorUserId: userId,
        action: 'workspace.created',
        resource: `workspaces/${ws.id}`,
        metadataJson: { name },
      });

      return { ...ws, role: 'owner' as WorkspaceRole };
    });
  } catch (error) {
    wrapDbError('createWorkspace', error);
  }
}

export async function getMembership(workspaceId: string, userId: string) {
  try {
    const [row] = await db
      .select({
        workspaceId: workspaceMembers.workspaceId,
        userId: workspaceMembers.userId,
        role: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, userId)))
      .limit(1);
    if (!row || !isWorkspaceRole(row.role)) {
      return null;
    }
    return { workspaceId: row.workspaceId, userId: row.userId, role: row.role };
  } catch (error) {
    wrapDbError('getMembership', error);
  }
}

export async function listWorkspaceMembersAndInvites(workspaceId: string) {
  try {
    const members = await db
      .select({
        userId: users.id,
        email: users.email,
        displayName: users.displayName,
        emailVerified: users.emailVerified,
        role: workspaceMembers.role,
        joinedAt: workspaceMembers.createdAt,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .where(eq(workspaceMembers.workspaceId, workspaceId))
      .orderBy(workspaceMembers.createdAt);

    const invites = await db
      .select({
        id: workspaceInvites.id,
        email: workspaceInvites.email,
        role: workspaceInvites.role,
        status: workspaceInvites.status,
        expiresAt: workspaceInvites.expiresAt,
        createdAt: workspaceInvites.createdAt,
      })
      .from(workspaceInvites)
      .where(
        and(
          eq(workspaceInvites.workspaceId, workspaceId),
          eq(workspaceInvites.status, 'pending'),
        ),
      )
      .orderBy(desc(workspaceInvites.createdAt));

    return { members, invites };
  } catch (error) {
    wrapDbError('listWorkspaceMembersAndInvites', error);
  }
}

export async function countWorkspaceOwners(workspaceId: string): Promise<number> {
  try {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.role, 'owner'),
        ),
      );
    return row?.count ?? 0;
  } catch (error) {
    wrapDbError('countWorkspaceOwners', error);
  }
}

export async function createWorkspaceInvite(input: {
  workspaceId: string;
  invitedByUserId: string;
  email: string;
  role: 'editor' | 'viewer';
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  try {
    return await db.transaction(async (tx) => {
      const [invite] = await tx
        .insert(workspaceInvites)
        .values({
          workspaceId: input.workspaceId,
          email: normalizedEmail,
          role: input.role,
          invitedByUserId: input.invitedByUserId,
          tokenHash,
          status: 'pending',
          expiresAt,
        })
        .returning({
          id: workspaceInvites.id,
          email: workspaceInvites.email,
          role: workspaceInvites.role,
          status: workspaceInvites.status,
          expiresAt: workspaceInvites.expiresAt,
          createdAt: workspaceInvites.createdAt,
        });

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.invitedByUserId,
        action: 'member.invited',
        resource: `workspace_invites/${invite.id}`,
        metadataJson: { email: normalizedEmail, role: input.role },
      });

      return { invite, inviteToken: rawToken };
    });
  } catch (error) {
    wrapDbError('createWorkspaceInvite', error);
  }
}

export async function updateWorkspaceMemberRole(input: {
  workspaceId: string;
  actorUserId: string;
  targetUserId: string;
  nextRole: WorkspaceRole;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(workspaceMembers)
        .set({ role: input.nextRole })
        .where(
          and(
            eq(workspaceMembers.workspaceId, input.workspaceId),
            eq(workspaceMembers.userId, input.targetUserId),
          ),
        )
        .returning();
      if (!updated) return null;

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'member.role_updated',
        resource: `workspace_members/${input.targetUserId}`,
        metadataJson: { nextRole: input.nextRole },
      });
      return updated;
    });
  } catch (error) {
    wrapDbError('updateWorkspaceMemberRole', error);
  }
}

export async function removeWorkspaceMember(input: {
  workspaceId: string;
  actorUserId: string;
  targetUserId: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(workspaceMembers)
        .where(
          and(
            eq(workspaceMembers.workspaceId, input.workspaceId),
            eq(workspaceMembers.userId, input.targetUserId),
          ),
        )
        .returning();
      if (!deleted) return null;

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'member.removed',
        resource: `workspace_members/${input.targetUserId}`,
        metadataJson: {},
      });
      return deleted;
    });
  } catch (error) {
    wrapDbError('removeWorkspaceMember', error);
  }
}

export async function revokeWorkspaceInvite(
  workspaceId: string,
  inviteId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [revoked] = await tx
        .update(workspaceInvites)
        .set({ status: 'revoked' })
        .where(
          and(
            eq(workspaceInvites.workspaceId, workspaceId),
            eq(workspaceInvites.id, inviteId),
          ),
        )
        .returning({ id: workspaceInvites.id, status: workspaceInvites.status });
      if (!revoked) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'member.invite_revoked',
        resource: `workspace_invites/${inviteId}`,
        metadataJson: {},
      });
      return revoked;
    });
  } catch (error) {
    wrapDbError('revokeWorkspaceInvite', error);
  }
}

export async function resendWorkspaceInvite(
  workspaceId: string,
  inviteId: string,
  actorUserId: string,
) {
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  try {
    return await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(workspaceInvites)
        .set({ tokenHash, expiresAt, status: 'pending' })
        .where(
          and(
            eq(workspaceInvites.workspaceId, workspaceId),
            eq(workspaceInvites.id, inviteId),
          ),
        )
        .returning({
          id: workspaceInvites.id,
          email: workspaceInvites.email,
          role: workspaceInvites.role,
          status: workspaceInvites.status,
          expiresAt: workspaceInvites.expiresAt,
          createdAt: workspaceInvites.createdAt,
        });
      if (!updated) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'member.invite_resent',
        resource: `workspace_invites/${inviteId}`,
        metadataJson: { email: updated.email },
      });
      return { invite: updated, inviteToken: rawToken };
    });
  } catch (error) {
    wrapDbError('resendWorkspaceInvite', error);
  }
}

export async function listProjectsForWorkspace(workspaceId: string) {
  try {
    return await db
      .select({
        id: projects.id,
        workspaceId: projects.workspaceId,
        title: projects.title,
        engineType: projects.engineType,
        specJson: projects.specJson,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(eq(projects.workspaceId, workspaceId))
      .orderBy(desc(projects.createdAt));
  } catch (error) {
    wrapDbError('listProjectsForWorkspace', error);
  }
}

export async function createProjectInWorkspace(input: {
  workspaceId: string;
  userId: string;
  title: string;
  engineType: VideoEngineType;
  prompt?: string;
  specJson?: Record<string, unknown>;
}) {
  const storedSpec: Record<string, unknown> = input.specJson
    ? input.specJson
    : input.prompt
      ? { prompt: input.prompt }
      : {};
  try {
    return await db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          workspaceId: input.workspaceId,
          createdByUserId: input.userId,
          title: input.title,
          engineType: input.engineType,
          specJson: storedSpec,
          status: 'draft',
        })
        .returning({
          id: projects.id,
          workspaceId: projects.workspaceId,
          title: projects.title,
          engineType: projects.engineType,
          specJson: projects.specJson,
          status: projects.status,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt,
        });

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.userId,
        action: 'project.created',
        resource: `projects/${project.id}`,
        metadataJson: {
          engineType: input.engineType,
          visualStyle: typeof storedSpec.visualStyle === 'string' ? storedSpec.visualStyle : undefined,
        },
      });

      return project;
    });
  } catch (error) {
    wrapDbError('createProjectInWorkspace', error);
  }
}

export async function getProjectInWorkspace(workspaceId: string, projectId: string) {
  try {
    const [project] = await db
      .select({
        id: projects.id,
        workspaceId: projects.workspaceId,
        title: projects.title,
        engineType: projects.engineType,
        specJson: projects.specJson,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .where(and(eq(projects.workspaceId, workspaceId), eq(projects.id, projectId)))
      .limit(1);
    return project ?? null;
  } catch (error) {
    wrapDbError('getProjectInWorkspace', error);
  }
}

export async function updateProjectInWorkspace(input: {
  workspaceId: string;
  projectId: string;
  actorUserId: string;
  title?: string;
  engineType?: VideoEngineType;
  specJson?: Record<string, unknown>;
}) {
  try {
    return await db.transaction(async (tx) => {
      const updates: {
        title?: string;
        engineType?: string;
        specJson?: Record<string, unknown>;
        updatedAt: Date;
      } = { updatedAt: new Date() };
      if (input.title !== undefined) updates.title = input.title;
      if (input.engineType !== undefined) updates.engineType = input.engineType;
      if (input.specJson !== undefined) updates.specJson = input.specJson;

      const [updated] = await tx
        .update(projects)
        .set(updates)
        .where(and(eq(projects.workspaceId, input.workspaceId), eq(projects.id, input.projectId)))
        .returning({
          id: projects.id,
          workspaceId: projects.workspaceId,
          title: projects.title,
          engineType: projects.engineType,
          specJson: projects.specJson,
          status: projects.status,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt,
        });
      if (!updated) return null;

      await tx.insert(auditLogs).values({
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'project.updated',
        resource: `projects/${input.projectId}`,
        metadataJson: { title: updated.title },
      });
      return updated;
    });
  } catch (error) {
    wrapDbError('updateProjectInWorkspace', error);
  }
}

export async function duplicateProjectInWorkspace(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [source] = await tx
        .select()
        .from(projects)
        .where(and(eq(projects.workspaceId, workspaceId), eq(projects.id, projectId)))
        .limit(1);
      if (!source) return null;

      const copyTitle = `${source.title} (Copy)`.slice(0, 120);
      const [copy] = await tx
        .insert(projects)
        .values({
          workspaceId,
          createdByUserId: actorUserId,
          title: copyTitle,
          engineType: source.engineType,
          specJson: source.specJson ?? {},
          status: 'draft',
        })
        .returning({
          id: projects.id,
          workspaceId: projects.workspaceId,
          title: projects.title,
          engineType: projects.engineType,
          specJson: projects.specJson,
          status: projects.status,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt,
        });

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'project.duplicated',
        resource: `projects/${copy.id}`,
        metadataJson: { sourceProjectId: projectId },
      });
      return copy;
    });
  } catch (error) {
    wrapDbError('duplicateProjectInWorkspace', error);
  }
}

export async function deleteProjectInWorkspace(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(projects)
        .where(and(eq(projects.workspaceId, workspaceId), eq(projects.id, projectId)))
        .returning({ id: projects.id });
      if (!deleted) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'project.deleted',
        resource: `projects/${projectId}`,
        metadataJson: {},
      });
      return deleted;
    });
  } catch (error) {
    wrapDbError('deleteProjectInWorkspace', error);
  }
}

export async function listAssetsForWorkspace(workspaceId: string) {
  try {
    return await db
      .select({
        id: assets.id,
        workspaceId: assets.workspaceId,
        projectId: assets.projectId,
        originalFilename: assets.originalFilename,
        kind: assets.kind,
        mimeType: assets.mimeType,
        sizeBytes: assets.sizeBytes,
        scanStatus: assets.scanStatus,
        createdAt: assets.createdAt,
      })
      .from(assets)
      .where(eq(assets.workspaceId, workspaceId))
      .orderBy(desc(assets.createdAt));
  } catch (error) {
    wrapDbError('listAssetsForWorkspace', error);
  }
}

export async function registerPendingAsset(input: {
  workspaceId: string;
  projectId?: string | null;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}) {
  try {
    const [asset] = await db
      .insert(assets)
      .values({
        workspaceId: input.workspaceId,
        projectId: input.projectId ?? null,
        storageKey: input.storageKey,
        originalFilename: input.originalFilename,
        kind: 'upload',
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        scanStatus: 'pending',
      })
      .returning({
        id: assets.id,
        workspaceId: assets.workspaceId,
        projectId: assets.projectId,
        originalFilename: assets.originalFilename,
        mimeType: assets.mimeType,
        sizeBytes: assets.sizeBytes,
        scanStatus: assets.scanStatus,
        storageKey: assets.storageKey,
        createdAt: assets.createdAt,
      });
    return asset;
  } catch (error) {
    wrapDbError('registerPendingAsset', error);
  }
}

export async function markAssetUploaded(workspaceId: string, assetId: string) {
  try {
    const [updated] = await db
      .update(assets)
      .set({ scanStatus: 'ready' })
      .where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
      .returning({
        id: assets.id,
        workspaceId: assets.workspaceId,
        projectId: assets.projectId,
        originalFilename: assets.originalFilename,
        mimeType: assets.mimeType,
        sizeBytes: assets.sizeBytes,
        scanStatus: assets.scanStatus,
        createdAt: assets.createdAt,
      });
    return updated ?? null;
  } catch (error) {
    wrapDbError('markAssetUploaded', error);
  }
}

export async function getAssetInWorkspace(workspaceId: string, assetId: string) {
  try {
    const [row] = await db
      .select({
        id: assets.id,
        workspaceId: assets.workspaceId,
        storageKey: assets.storageKey,
        originalFilename: assets.originalFilename,
        mimeType: assets.mimeType,
        scanStatus: assets.scanStatus,
      })
      .from(assets)
      .where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
      .limit(1);
    return row ?? null;
  } catch (error) {
    wrapDbError('getAssetInWorkspace', error);
  }
}

export async function deleteAssetInWorkspace(
  workspaceId: string,
  assetId: string,
  actorUserId: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(assets)
        .where(and(eq(assets.workspaceId, workspaceId), eq(assets.id, assetId)))
        .returning({ id: assets.id, storageKey: assets.storageKey });
      if (!deleted) return null;

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'asset.deleted',
        resource: `assets/${assetId}`,
        metadataJson: {},
      });
      return deleted;
    });
  } catch (error) {
    wrapDbError('deleteAssetInWorkspace', error);
  }
}

export async function listLicenseRegister() {
  try {
    return await db
      .select({
        id: licenseRegister.id,
        assetName: licenseRegister.assetName,
        category: licenseRegister.category,
        licenseSpdx: licenseRegister.licenseSpdx,
        commercialOk: licenseRegister.commercialOk,
        attributionRequired: licenseRegister.attributionRequired,
        sourceUrl: licenseRegister.sourceUrl,
        notes: licenseRegister.notes,
      })
      .from(licenseRegister)
      .orderBy(licenseRegister.assetName);
  } catch (error) {
    wrapDbError('listLicenseRegister', error);
  }
}

export async function seedInitialLicenseRegister() {
  const rows = [
    {
      assetName: 'MoneyPrinterTurbo',
      category: 'engine',
      licenseSpdx: 'MIT',
      commercialOk: true,
      attributionRequired: true,
      sourceUrl: 'https://github.com/harry0703/MoneyPrinterTurbo',
      notes: 'CPU-only topic-to-video worker adapter.',
    },
    {
      assetName: 'whiteboard-animator',
      category: 'engine',
      licenseSpdx: 'MIT',
      commercialOk: true,
      attributionRequired: true,
      sourceUrl: 'https://github.com/masihsultani/whiteboard-animator',
      notes: 'Draw-on image animation worker adapter.',
    },
    {
      assetName: 'Manim Community',
      category: 'engine',
      licenseSpdx: 'MIT',
      commercialOk: true,
      attributionRequired: true,
      sourceUrl: 'https://github.com/ManimCommunity/manim',
      notes: 'Sandboxed Python/LaTeX worker; 3b1b Pi creature assets excluded.',
    },
    {
      assetName: 'OpenCut',
      category: 'engine',
      licenseSpdx: 'MIT',
      commercialOk: true,
      attributionRequired: true,
      sourceUrl: 'https://github.com/OpenCut-app/OpenCut',
      notes: 'Browser timeline editor reference.',
    },
    {
      assetName: 'FFmpeg Stream Copy',
      category: 'engine',
      licenseSpdx: 'LGPL-2.1-or-later',
      commercialOk: true,
      attributionRequired: true,
      sourceUrl: 'https://ffmpeg.org/legal.html',
      notes: 'Replaces LosslessCut (GPL-2.0) on server side for lossless cuts.',
    },
  ];

  try {
    for (const row of rows) {
      await db
        .insert(licenseRegister)
        .values(row)
        .onConflictDoNothing({ target: licenseRegister.assetName });
    }
  } catch (error) {
    wrapDbError('seedInitialLicenseRegister', error);
  }
}

export async function getWorkspaceRetentionDays(workspaceId: string): Promise<number> {
  try {
    const [latest] = await db
      .select({ metadataJson: auditLogs.metadataJson })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.workspaceId, workspaceId),
          eq(auditLogs.action, 'workspace.retention_updated'),
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);
    const val = latest?.metadataJson?.retentionDays;
    if (typeof val === 'number' && [0, 7, 30, 90, 365].includes(val)) {
      return val;
    }
    return 90;
  } catch (error) {
    wrapDbError('getWorkspaceRetentionDays', error);
  }
}

export async function setWorkspaceRetentionDays(
  workspaceId: string,
  actorUserId: string,
  retentionDays: number,
): Promise<number> {
  try {
    return await db.transaction(async (tx) => {
      const retentionUntil =
        retentionDays > 0 ? new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000) : null;

      await tx
        .update(projects)
        .set({ retentionUntil, updatedAt: new Date() })
        .where(eq(projects.workspaceId, workspaceId));

      await tx.insert(auditLogs).values({
        workspaceId,
        actorUserId,
        action: 'workspace.retention_updated',
        resource: `workspaces/${workspaceId}`,
        metadataJson: { retentionDays },
      });

      return retentionDays;
    });
  } catch (error) {
    wrapDbError('setWorkspaceRetentionDays', error);
  }
}

export async function exportWorkspaceData(workspaceId: string) {
  try {
    const [ws] = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        planTier: workspaces.planTier,
        monthlyRenderSecondsQuota: workspaces.monthlyRenderSecondsQuota,
        createdAt: workspaces.createdAt,
      })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    if (!ws) return null;

    const [membersRows, projectRows, assetRows, jobRows, consentRows, retentionDays] =
      await Promise.all([
        db
          .select({
            email: users.email,
            displayName: users.displayName,
            role: workspaceMembers.role,
            joinedAt: workspaceMembers.createdAt,
          })
          .from(workspaceMembers)
          .innerJoin(users, eq(workspaceMembers.userId, users.id))
          .where(eq(workspaceMembers.workspaceId, workspaceId)),
        db
          .select({
            id: projects.id,
            title: projects.title,
            engineType: projects.engineType,
            status: projects.status,
            specJson: projects.specJson,
            retentionUntil: projects.retentionUntil,
            createdAt: projects.createdAt,
            updatedAt: projects.updatedAt,
          })
          .from(projects)
          .where(eq(projects.workspaceId, workspaceId))
          .orderBy(desc(projects.createdAt)),
        db
          .select({
            id: assets.id,
            originalFilename: assets.originalFilename,
            mimeType: assets.mimeType,
            kind: assets.kind,
            sizeBytes: assets.sizeBytes,
            scanStatus: assets.scanStatus,
            createdAt: assets.createdAt,
          })
          .from(assets)
          .where(eq(assets.workspaceId, workspaceId))
          .orderBy(desc(assets.createdAt)),
        db
          .select({
            id: renderJobs.id,
            projectId: renderJobs.projectId,
            engineType: renderJobs.engineType,
            status: renderJobs.status,
            durationSeconds: renderJobs.durationSeconds,
            createdAt: renderJobs.createdAt,
            finishedAt: renderJobs.finishedAt,
          })
          .from(renderJobs)
          .where(eq(renderJobs.workspaceId, workspaceId))
          .orderBy(desc(renderJobs.createdAt)),
        db
          .select({
            id: voiceConsents.id,
            subjectName: voiceConsents.subjectName,
            consentTextVersion: voiceConsents.consentTextVersion,
            recordedAt: voiceConsents.recordedAt,
            revokedAt: voiceConsents.revokedAt,
          })
          .from(voiceConsents)
          .where(eq(voiceConsents.workspaceId, workspaceId)),
        getWorkspaceRetentionDays(workspaceId),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      workspace: { ...ws, uploadRetentionDays: retentionDays },
      members: membersRows,
      projects: projectRows,
      assets: assetRows,
      renderJobs: jobRows,
      voiceConsents: consentRows,
    };
  } catch (error) {
    wrapDbError('exportWorkspaceData', error);
  }
}

export async function findAccessibleProjectById(userId: string, projectId: string) {
  try {
    const [row] = await db
      .select({
        id: projects.id,
        workspaceId: projects.workspaceId,
        title: projects.title,
        engineType: projects.engineType,
        specJson: projects.specJson,
        status: projects.status,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, projects.workspaceId))
      .where(and(eq(projects.id, projectId), eq(workspaceMembers.userId, userId)))
      .limit(1);
    return row ?? null;
  } catch (error) {
    wrapDbError('findAccessibleProjectById', error);
  }
}

export async function deleteUserAccount(userId: string): Promise<{
  deletedWorkspaceIds: string[];
  deletedStorageObjects: Array<{ workspaceId: string; storageKey: string }>;
}> {
  try {
    return await db.transaction(async (tx) => {
      const memberships = await tx
        .select({
          workspaceId: workspaceMembers.workspaceId,
          role: workspaceMembers.role,
        })
        .from(workspaceMembers)
        .where(eq(workspaceMembers.userId, userId));

      const deletedWorkspaceIds: string[] = [];
      const deletedStorageObjects: Array<{ workspaceId: string; storageKey: string }> = [];

      for (const m of memberships) {
        const wsOwners = await tx
          .select({ userId: workspaceMembers.userId })
          .from(workspaceMembers)
          .where(
            and(
              eq(workspaceMembers.workspaceId, m.workspaceId),
              eq(workspaceMembers.role, 'owner'),
            ),
          );

        const otherOwner = wsOwners.find((o) => o.userId !== userId);
        if (!otherOwner && m.role === 'owner') {
          const wsAssets = await tx
            .select({ storageKey: assets.storageKey })
            .from(assets)
            .where(eq(assets.workspaceId, m.workspaceId));
          for (const a of wsAssets) {
            deletedStorageObjects.push({ workspaceId: m.workspaceId, storageKey: a.storageKey });
          }
          await tx.delete(workspaces).where(eq(workspaces.id, m.workspaceId));
          deletedWorkspaceIds.push(m.workspaceId);
        } else if (otherOwner) {
          await tx
            .update(projects)
            .set({ createdByUserId: otherOwner.userId })
            .where(
              and(
                eq(projects.workspaceId, m.workspaceId),
                eq(projects.createdByUserId, userId),
              ),
            );
          await tx
            .update(voiceConsents)
            .set({ verifierUserId: otherOwner.userId })
            .where(
              and(
                eq(voiceConsents.workspaceId, m.workspaceId),
                eq(voiceConsents.verifierUserId, userId),
              ),
            );
          await tx
            .delete(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, m.workspaceId),
                eq(workspaceMembers.userId, userId),
              ),
            );
        } else {
          await tx
            .delete(workspaceMembers)
            .where(
              and(
                eq(workspaceMembers.workspaceId, m.workspaceId),
                eq(workspaceMembers.userId, userId),
              ),
            );
        }
      }

      // Remove any remaining restricted references before scrubbing PII
      await tx
        .update(users)
        .set({
          uid: `deleted-${userId}`,
          email: `deleted-${userId}@redacted.local`,
          displayName: null,
          emailVerified: false,
          deletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      return { deletedWorkspaceIds, deletedStorageObjects };
    });
  } catch (error) {
    wrapDbError('deleteUserAccount', error);
  }
}

export interface ProjectCommentRecord {
  id: string;
  projectId: string;
  authorUserId: string;
  authorName: string;
  timestampSeconds: number;
  body: string;
  createdAt: string;
}

export async function listProjectComments(
  workspaceId: string,
  projectId: string,
): Promise<ProjectCommentRecord[]> {
  try {
    const resource = `projects/${projectId}`;
    const [commentRows, deletedRows] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          actorUserId: auditLogs.actorUserId,
          metadataJson: auditLogs.metadataJson,
          createdAt: auditLogs.createdAt,
          displayName: users.displayName,
          email: users.email,
        })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.actorUserId, users.id))
        .where(
          and(
            eq(auditLogs.workspaceId, workspaceId),
            eq(auditLogs.resource, resource),
            eq(auditLogs.action, 'project.comment_added'),
          ),
        )
        .orderBy(auditLogs.createdAt),
      db
        .select({ metadataJson: auditLogs.metadataJson })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.workspaceId, workspaceId),
            eq(auditLogs.resource, resource),
            eq(auditLogs.action, 'project.comment_deleted'),
          ),
        ),
    ]);

    const deletedIds = new Set(
      deletedRows
        .map((r) => (typeof r.metadataJson?.commentId === 'string' ? r.metadataJson.commentId : ''))
        .filter(Boolean),
    );

    return commentRows
      .filter((row) => !deletedIds.has(row.id))
      .map((row) => ({
        id: row.id,
        projectId,
        authorUserId: row.actorUserId ?? '',
        authorName: row.displayName || (row.email ? row.email.split('@')[0] || 'Member' : 'Member'),
        timestampSeconds:
          typeof row.metadataJson?.timestampSeconds === 'number'
            ? row.metadataJson.timestampSeconds
            : 0,
        body: typeof row.metadataJson?.body === 'string' ? row.metadataJson.body : '',
        createdAt: row.createdAt.toISOString(),
      }))
      .sort((a, b) => a.timestampSeconds - b.timestampSeconds || a.createdAt.localeCompare(b.createdAt));
  } catch (error) {
    wrapDbError('listProjectComments', error);
  }
}

export async function addProjectComment(input: {
  workspaceId: string;
  projectId: string;
  actorUserId: string;
  timestampSeconds: number;
  body: string;
}): Promise<ProjectCommentRecord> {
  try {
    const [row] = await db
      .insert(auditLogs)
      .values({
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'project.comment_added',
        resource: `projects/${input.projectId}`,
        metadataJson: {
          timestampSeconds: Math.max(0, Math.round(input.timestampSeconds * 10) / 10),
          body: input.body.trim().slice(0, 600),
        },
      })
      .returning({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
      });

    const [author] = await db
      .select({ displayName: users.displayName, email: users.email })
      .from(users)
      .where(eq(users.id, input.actorUserId))
      .limit(1);

    return {
      id: row!.id,
      projectId: input.projectId,
      authorUserId: input.actorUserId,
      authorName: author?.displayName || (author?.email ? author.email.split('@')[0] || 'Member' : 'Member'),
      timestampSeconds: Math.max(0, Math.round(input.timestampSeconds * 10) / 10),
      body: input.body.trim().slice(0, 600),
      createdAt: row!.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('addProjectComment', error);
  }
}

export async function deleteProjectComment(input: {
  workspaceId: string;
  projectId: string;
  commentId: string;
  actorUserId: string;
  isOwner: boolean;
}): Promise<'deleted' | 'not_found' | 'forbidden'> {
  try {
    const resource = `projects/${input.projectId}`;
    const [existing] = await db
      .select({ id: auditLogs.id, actorUserId: auditLogs.actorUserId })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.id, input.commentId),
          eq(auditLogs.workspaceId, input.workspaceId),
          eq(auditLogs.resource, resource),
          eq(auditLogs.action, 'project.comment_added'),
        ),
      )
      .limit(1);
    if (!existing) return 'not_found';
    if (!input.isOwner && existing.actorUserId !== input.actorUserId) {
      return 'forbidden';
    }
    await db.insert(auditLogs).values({
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId,
      action: 'project.comment_deleted',
      resource,
      metadataJson: { commentId: input.commentId },
    });
    return 'deleted';
  } catch (error) {
    wrapDbError('deleteProjectComment', error);
  }
}

export async function getProjectShareStatus(
  workspaceId: string,
  projectId: string,
): Promise<{ enabled: boolean; createdAt: string | null }> {
  try {
    const resource = `projects/${projectId}`;
    const [latest] = await db
      .select({ action: auditLogs.action, createdAt: auditLogs.createdAt })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.workspaceId, workspaceId),
          eq(auditLogs.resource, resource),
          sql`${auditLogs.action} IN ('project.share_enabled', 'project.share_revoked')`,
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);
    if (!latest || latest.action !== 'project.share_enabled') {
      return { enabled: false, createdAt: null };
    }
    return { enabled: true, createdAt: latest.createdAt.toISOString() };
  } catch (error) {
    wrapDbError('getProjectShareStatus', error);
  }
}

export async function createProjectShareLink(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
): Promise<{ token: string; createdAt: string }> {
  try {
    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = hashInviteToken(rawToken);
    const [row] = await db
      .insert(auditLogs)
      .values({
        workspaceId,
        actorUserId,
        action: 'project.share_enabled',
        resource: `projects/${projectId}`,
        metadataJson: { tokenHash },
      })
      .returning({ createdAt: auditLogs.createdAt });
    return { token: rawToken, createdAt: row!.createdAt.toISOString() };
  } catch (error) {
    wrapDbError('createProjectShareLink', error);
  }
}

export async function revokeProjectShareLinks(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      workspaceId,
      actorUserId,
      action: 'project.share_revoked',
      resource: `projects/${projectId}`,
      metadataJson: { revokedAt: new Date().toISOString() },
    });
  } catch (error) {
    wrapDbError('revokeProjectShareLinks', error);
  }
}

export async function findPublicSharedProjectByToken(rawToken: string) {
  try {
    const tokenHash = hashInviteToken(rawToken);
    const [shareEvent] = await db
      .select({
        workspaceId: auditLogs.workspaceId,
        resource: auditLogs.resource,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, 'project.share_enabled'),
          sql`${auditLogs.metadataJson}->>'tokenHash' = ${tokenHash}`,
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);

    if (!shareEvent?.workspaceId || !shareEvent.resource.startsWith('projects/')) {
      return null;
    }

    // Ensure no newer share_enabled or share_revoked event superseded this token
    const [latest] = await db
      .select({ action: auditLogs.action, metadataJson: auditLogs.metadataJson })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.workspaceId, shareEvent.workspaceId),
          eq(auditLogs.resource, shareEvent.resource),
          sql`${auditLogs.action} IN ('project.share_enabled', 'project.share_revoked')`,
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);

    if (
      !latest ||
      latest.action !== 'project.share_enabled' ||
      latest.metadataJson?.tokenHash !== tokenHash
    ) {
      return null;
    }

    const projectId = shareEvent.resource.slice('projects/'.length);
    const [project] = await db
      .select({
        id: projects.id,
        title: projects.title,
        engineType: projects.engineType,
        specJson: projects.specJson,
      })
      .from(projects)
      .where(and(eq(projects.workspaceId, shareEvent.workspaceId), eq(projects.id, projectId)))
      .limit(1);
    if (!project) return null;

    // Strip all private workspace asset IDs & internal references from public response
    const rawSpec = (project.specJson ?? {}) as Record<string, unknown>;
    const rawScenes = Array.isArray(rawSpec.scenes) ? rawSpec.scenes : [];
    const safeScenes = rawScenes.map((scene) => {
      if (!scene || typeof scene !== 'object') return scene;
      const { referenceAssetId: _ref, ...rest } = scene as Record<string, unknown>;
      return rest;
    });
    const publicSpec: Record<string, unknown> = {
      visualStyle: rawSpec.visualStyle,
      subStyle: rawSpec.subStyle,
      colorMode: rawSpec.colorMode,
      coreEngineMode: rawSpec.coreEngineMode,
      aspectRatio: rawSpec.aspectRatio,
      targetDurationSeconds: rawSpec.targetDurationSeconds,
      voiceLanguage: rawSpec.voiceLanguage,
      voiceGender: rawSpec.voiceGender,
      voiceId: rawSpec.voiceId,
      dualVoiceConversational: rawSpec.dualVoiceConversational,
      narratorTone: rawSpec.narratorTone,
      pacing: rawSpec.pacing,
      penInHand: rawSpec.penInHand,
      audioOnly: rawSpec.audioOnly,
      backgroundMusic: rawSpec.backgroundMusic,
      brandOverlay: rawSpec.brandOverlay,
      outroHandle: rawSpec.outroHandle,
      scenes: safeScenes,
    };

    return {
      id: project.id,
      title: project.title,
      engineType: project.engineType,
      specJson: publicSpec,
    };
  } catch (error) {
    wrapDbError('findPublicSharedProjectByToken', error);
  }
}

export interface StoredWorkspaceTemplate {
  id: string;
  name: string;
  engineType: VideoEngineType;
  specJson: Record<string, unknown>;
  createdAt: string;
}

export async function listWorkspaceTemplates(
  workspaceId: string,
): Promise<StoredWorkspaceTemplate[]> {
  try {
    const [createdRows, deletedRows] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          metadataJson: auditLogs.metadataJson,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.workspaceId, workspaceId),
            eq(auditLogs.action, 'workspace.template_created'),
          ),
        )
        .orderBy(desc(auditLogs.createdAt)),
      db
        .select({ metadataJson: auditLogs.metadataJson })
        .from(auditLogs)
        .where(
          and(
            eq(auditLogs.workspaceId, workspaceId),
            eq(auditLogs.action, 'workspace.template_deleted'),
          ),
        ),
    ]);

    const deletedIds = new Set(
      deletedRows
        .map((r) => (typeof r.metadataJson?.templateId === 'string' ? r.metadataJson.templateId : ''))
        .filter(Boolean),
    );

    return createdRows
      .filter((row) => !deletedIds.has(row.id))
      .map((row) => {
        const meta = row.metadataJson ?? {};
        const engine =
          meta.engineType === 'topic' ||
          meta.engineType === 'whiteboard' ||
          meta.engineType === 'manim' ||
          meta.engineType === 'trim'
            ? meta.engineType
            : 'whiteboard';
        return {
          id: row.id,
          name: typeof meta.name === 'string' ? meta.name : 'Saved Template',
          engineType: engine,
          specJson:
            meta.specJson && typeof meta.specJson === 'object'
              ? (meta.specJson as Record<string, unknown>)
              : {},
          createdAt: row.createdAt.toISOString(),
        };
      });
  } catch (error) {
    wrapDbError('listWorkspaceTemplates', error);
  }
}

export async function saveWorkspaceTemplate(input: {
  workspaceId: string;
  actorUserId: string;
  name: string;
  engineType: VideoEngineType;
  specJson: Record<string, unknown>;
}): Promise<StoredWorkspaceTemplate> {
  try {
    const [row] = await db
      .insert(auditLogs)
      .values({
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'workspace.template_created',
        resource: `workspaces/${input.workspaceId}`,
        metadataJson: {
          name: input.name.trim().slice(0, 60),
          engineType: input.engineType,
          specJson: input.specJson,
        },
      })
      .returning({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
      });
    return {
      id: row!.id,
      name: input.name.trim().slice(0, 60),
      engineType: input.engineType,
      specJson: input.specJson,
      createdAt: row!.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('saveWorkspaceTemplate', error);
  }
}

export async function deleteWorkspaceTemplate(
  workspaceId: string,
  templateId: string,
  actorUserId: string,
): Promise<boolean> {
  try {
    const [existing] = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.id, templateId),
          eq(auditLogs.workspaceId, workspaceId),
          eq(auditLogs.action, 'workspace.template_created'),
        ),
      )
      .limit(1);
    if (!existing) return false;
    await db.insert(auditLogs).values({
      workspaceId,
      actorUserId,
      action: 'workspace.template_deleted',
      resource: `workspaces/${workspaceId}`,
      metadataJson: { templateId },
    });
    return true;
  } catch (error) {
    wrapDbError('deleteWorkspaceTemplate', error);
  }
}

export interface StoredWorkspaceBrandKit {
  brandName: string;
  primaryColor: string;
  accentColor: string;
  introTagline: string;
  outroCta: string;
  outroHandle: string;
  logoAssetId: string | null;
}

const FALLBACK_BRAND_KIT: StoredWorkspaceBrandKit = {
  brandName: 'Brilliant P',
  primaryColor: '#7c3aed',
  accentColor: '#facc15',
  introTagline: 'Discover. Learn. Build. Grow.',
  outroCta: 'Save & Share!',
  outroHandle: '',
  logoAssetId: null,
};

function normalizeHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw.trim())
    ? raw.trim().toLowerCase()
    : fallback;
}

export async function getWorkspaceBrandKit(workspaceId: string): Promise<StoredWorkspaceBrandKit> {
  try {
    const [row] = await db
      .select({ metadataJson: auditLogs.metadataJson })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.workspaceId, workspaceId),
          eq(auditLogs.action, 'workspace.brand_kit_updated'),
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);
    if (!row || !row.metadataJson || typeof row.metadataJson !== 'object') {
      return { ...FALLBACK_BRAND_KIT };
    }
    const m = row.metadataJson as Record<string, unknown>;
    return {
      brandName: typeof m.brandName === 'string' && m.brandName.trim() ? m.brandName.trim().slice(0, 40) : FALLBACK_BRAND_KIT.brandName,
      primaryColor: normalizeHex(m.primaryColor, FALLBACK_BRAND_KIT.primaryColor),
      accentColor: normalizeHex(m.accentColor, FALLBACK_BRAND_KIT.accentColor),
      introTagline: typeof m.introTagline === 'string' ? m.introTagline.trim().slice(0, 80) : FALLBACK_BRAND_KIT.introTagline,
      outroCta: typeof m.outroCta === 'string' && m.outroCta.trim() ? m.outroCta.trim().slice(0, 40) : FALLBACK_BRAND_KIT.outroCta,
      outroHandle: typeof m.outroHandle === 'string' ? m.outroHandle.trim().slice(0, 64) : '',
      logoAssetId:
        typeof m.logoAssetId === 'string' && /^[0-9a-f-]{36}$/i.test(m.logoAssetId)
          ? m.logoAssetId
          : null,
    };
  } catch (error) {
    wrapDbError('getWorkspaceBrandKit', error);
  }
}

export async function saveWorkspaceBrandKit(input: {
  workspaceId: string;
  actorUserId: string;
  brandKit: Partial<StoredWorkspaceBrandKit>;
}): Promise<StoredWorkspaceBrandKit> {
  const sanitized: StoredWorkspaceBrandKit = {
    brandName:
      typeof input.brandKit.brandName === 'string' && input.brandKit.brandName.trim()
        ? input.brandKit.brandName.trim().slice(0, 40)
        : FALLBACK_BRAND_KIT.brandName,
    primaryColor: normalizeHex(input.brandKit.primaryColor, FALLBACK_BRAND_KIT.primaryColor),
    accentColor: normalizeHex(input.brandKit.accentColor, FALLBACK_BRAND_KIT.accentColor),
    introTagline:
      typeof input.brandKit.introTagline === 'string'
        ? input.brandKit.introTagline.trim().slice(0, 80)
        : FALLBACK_BRAND_KIT.introTagline,
    outroCta:
      typeof input.brandKit.outroCta === 'string' && input.brandKit.outroCta.trim()
        ? input.brandKit.outroCta.trim().slice(0, 40)
        : FALLBACK_BRAND_KIT.outroCta,
    outroHandle:
      typeof input.brandKit.outroHandle === 'string'
        ? input.brandKit.outroHandle.trim().slice(0, 64)
        : '',
    logoAssetId:
      typeof input.brandKit.logoAssetId === 'string' && /^[0-9a-f-]{36}$/i.test(input.brandKit.logoAssetId)
        ? input.brandKit.logoAssetId
        : null,
  };

  try {
    await db.insert(auditLogs).values({
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId,
      action: 'workspace.brand_kit_updated',
      resource: `workspaces/${input.workspaceId}`,
      metadataJson: sanitized as unknown as Record<string, unknown>,
    });
    return sanitized;
  } catch (error) {
    wrapDbError('saveWorkspaceBrandKit', error);
  }
}
