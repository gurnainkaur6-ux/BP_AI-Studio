export type WorkspaceRole = 'owner' | 'editor' | 'viewer';

export type WorkspacePermission =
  | 'workspace:read'
  | 'workspace:manage'
  | 'workspace:delete'
  | 'members:read'
  | 'members:manage'
  | 'projects:read'
  | 'projects:write'
  | 'projects:delete'
  | 'assets:read'
  | 'assets:upload'
  | 'assets:delete'
  | 'audit:read';

const ROLE_PERMISSIONS: Record<WorkspaceRole, ReadonlySet<WorkspacePermission>> = {
  owner: new Set<WorkspacePermission>([
    'workspace:read',
    'workspace:manage',
    'workspace:delete',
    'members:read',
    'members:manage',
    'projects:read',
    'projects:write',
    'projects:delete',
    'assets:read',
    'assets:upload',
    'assets:delete',
    'audit:read',
  ]),
  editor: new Set<WorkspacePermission>([
    'workspace:read',
    'members:read',
    'projects:read',
    'projects:write',
    'projects:delete',
    'assets:read',
    'assets:upload',
    'assets:delete',
  ]),
  viewer: new Set<WorkspacePermission>([
    'workspace:read',
    'members:read',
    'projects:read',
    'assets:read',
  ]),
};

export function isWorkspaceRole(value: string): value is WorkspaceRole {
  return value === 'owner' || value === 'editor' || value === 'viewer';
}

export function hasWorkspacePermission(
  role: WorkspaceRole | null | undefined,
  permission: WorkspacePermission,
): boolean {
  if (!role || !isWorkspaceRole(role)) {
    return false;
  }
  return ROLE_PERMISSIONS[role].has(permission);
}

/**
 * Prevents a workspace from becoming orphaned with zero owners.
 */
export function canChangeMemberRole(input: {
  actorRole: WorkspaceRole;
  targetCurrentRole: WorkspaceRole;
  targetNextRole: WorkspaceRole;
  ownerCount: number;
}): { allowed: boolean; reason?: string } {
  if (!hasWorkspacePermission(input.actorRole, 'members:manage')) {
    return { allowed: false, reason: 'Only workspace owners can change member roles.' };
  }
  if (
    input.targetCurrentRole === 'owner' &&
    input.targetNextRole !== 'owner' &&
    input.ownerCount <= 1
  ) {
    return { allowed: false, reason: 'A workspace must keep at least one owner.' };
  }
  return { allowed: true };
}

export function canRemoveMember(input: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  targetUserId: string;
  targetCurrentRole: WorkspaceRole;
  ownerCount: number;
}): { allowed: boolean; reason?: string } {
  const isSelf = input.actorUserId === input.targetUserId;
  if (!isSelf && !hasWorkspacePermission(input.actorRole, 'members:manage')) {
    return { allowed: false, reason: 'Only workspace owners can remove other members.' };
  }
  if (input.targetCurrentRole === 'owner' && input.ownerCount <= 1) {
    return { allowed: false, reason: 'Cannot remove the last owner of a workspace.' };
  }
  return { allowed: true };
}
