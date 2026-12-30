import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import { hashInviteToken } from '../src/db/queries.ts';
import {
  canChangeMemberRole,
  canRemoveMember,
  hasWorkspacePermission,
} from '../src/lib/rbac.ts';
import {
  assertStorageKeyBelongsToWorkspace,
  buildWorkspaceStorageKey,
} from '../src/lib/storage.ts';
import {
  createSignedSessionToken,
  revokeSignedSessionToken,
  verifySignedSessionToken,
} from '../src/lib/session-cookie.ts';
import { csrfProtection } from '../src/middleware/csrf.ts';

const WORKSPACE_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const WORKSPACE_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('M2 Workspace RBAC & last-owner safety', () => {
  it('grants owners full permissions, editors content permissions, viewers read-only', () => {
    assert.equal(hasWorkspacePermission('owner', 'members:manage'), true);
    assert.equal(hasWorkspacePermission('owner', 'workspace:delete'), true);

    assert.equal(hasWorkspacePermission('editor', 'projects:write'), true);
    assert.equal(hasWorkspacePermission('editor', 'assets:upload'), true);
    assert.equal(hasWorkspacePermission('editor', 'members:manage'), false);
    assert.equal(hasWorkspacePermission('editor', 'workspace:delete'), false);

    assert.equal(hasWorkspacePermission('viewer', 'projects:read'), true);
    assert.equal(hasWorkspacePermission('viewer', 'assets:read'), true);
    assert.equal(hasWorkspacePermission('viewer', 'projects:write'), false);
    assert.equal(hasWorkspacePermission('viewer', 'assets:upload'), false);
    assert.equal(hasWorkspacePermission('viewer', 'assets:delete'), false);

    assert.equal(hasWorkspacePermission(null, 'workspace:read'), false);
  });

  it('prevents demoting or removing the last workspace owner', () => {
    assert.equal(
      canChangeMemberRole({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        targetNextRole: 'editor',
        ownerCount: 1,
      }).allowed,
      false,
    );
    assert.equal(
      canChangeMemberRole({
        actorRole: 'owner',
        targetCurrentRole: 'owner',
        targetNextRole: 'editor',
        ownerCount: 2,
      }).allowed,
      true,
    );
    assert.equal(
      canChangeMemberRole({
        actorRole: 'editor',
        targetCurrentRole: 'viewer',
        targetNextRole: 'editor',
        ownerCount: 1,
      }).allowed,
      false,
    );
    assert.equal(
      canRemoveMember({
        actorRole: 'owner',
        actorUserId: 'u1',
        targetUserId: 'u1',
        targetCurrentRole: 'owner',
        ownerCount: 1,
      }).allowed,
      false,
    );
    assert.equal(
      canRemoveMember({
        actorRole: 'viewer',
        actorUserId: 'u2',
        targetUserId: 'u3',
        targetCurrentRole: 'viewer',
        ownerCount: 1,
      }).allowed,
      false,
    );
    assert.equal(
      canRemoveMember({
        actorRole: 'viewer',
        actorUserId: 'u2',
        targetUserId: 'u2',
        targetCurrentRole: 'viewer',
        ownerCount: 1,
      }).allowed,
      true,
    );
  });
});

describe('M2 Invite token hashing', () => {
  it('hashes invite tokens with SHA-256 and never stores plaintext', () => {
    const raw = 'invite-secret-token-12345';
    const hash = hashInviteToken(raw);
    assert.notEqual(hash, raw);
    assert.equal(hash.length, 64);
    assert.equal(hash, hashInviteToken(raw));
  });
});

describe('M2 CSRF protection middleware', () => {
  it('blocks cross-origin cookie-authenticated mutations and allows same-origin or Bearer calls', async () => {
    const app = express();
    app.use(csrfProtection(['https://studio.example.com']));
    app.post('/mutate', (_req, res) => res.json({ ok: true }));

    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const port = (server.address() as { port: number }).port;
    const url = `http://127.0.0.1:${port}/mutate`;

    try {
      const evilCookie = await fetch(url, {
        method: 'POST',
        headers: {
          Cookie: 'bp_session=abc',
          Origin: 'https://evil.example.com',
        },
      });
      assert.equal(evilCookie.status, 403);

      const noOriginCookie = await fetch(url, {
        method: 'POST',
        headers: { Cookie: 'bp_session=abc' },
      });
      assert.equal(noOriginCookie.status, 403);

      const sameOriginCookie = await fetch(url, {
        method: 'POST',
        headers: {
          Cookie: 'bp_session=abc',
          Origin: 'https://studio.example.com',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      assert.equal(sameOriginCookie.status, 200);

      const bearerCrossOrigin = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer test-token',
          Origin: 'https://studio.example.com',
        },
      });
      assert.equal(bearerCrossOrigin.status, 200);
    } finally {
      server.close();
    }
  });
});

describe('M2 Cross-tenant isolation checks', () => {
  it('blocks cross-tenant access across storage keys and API guards', async () => {
    const keyA = buildWorkspaceStorageKey(WORKSPACE_A, 'uploads', 'private.mp4', 'asset-1');
    assert.throws(() => assertStorageKeyBelongsToWorkspace(keyA, WORKSPACE_B), /Access denied/);

    // Simulate tenant-isolated API handler checking membership map
    const memberships = new Map<string, 'owner' | 'editor' | 'viewer'>([
      [`userA:${WORKSPACE_A}`, 'owner'],
      [`userB:${WORKSPACE_B}`, 'owner'],
    ]);

    const app = express();
    app.get('/workspaces/:workspaceId/projects', (req, res) => {
      const userId = String(req.headers['x-test-user'] ?? '');
      const role = memberships.get(`${userId}:${req.params.workspaceId}`);
      if (!hasWorkspacePermission(role, 'projects:read')) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      res.json({ workspaceId: req.params.workspaceId });
    });

    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const port = (server.address() as { port: number }).port;

    try {
      const own = await fetch(`http://127.0.0.1:${port}/workspaces/${WORKSPACE_A}/projects`, {
        headers: { 'x-test-user': 'userA' },
      });
      assert.equal(own.status, 200);

      const crossTenant = await fetch(
        `http://127.0.0.1:${port}/workspaces/${WORKSPACE_B}/projects`,
        { headers: { 'x-test-user': 'userA' } },
      );
      assert.equal(crossTenant.status, 403);
    } finally {
      server.close();
    }
  });
});

describe('M2 Signed session cookie', () => {
  it('verifies valid tokens, rejects tampering/wrong project, and enforces logout revocation', () => {
    const mockDecoded = {
      uid: 'uid-test-123',
      sub: 'uid-test-123',
      aud: 'indigo-strand-ftpdm',
      iss: 'https://securetoken.google.com/indigo-strand-ftpdm',
      email: 'creator@example.com',
      name: 'Creator',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      firebase: { identities: {}, sign_in_provider: 'google.com' },
    };

    const token = createSignedSessionToken(mockDecoded, 60_000, 'indigo-strand-ftpdm');
    const verified = verifySignedSessionToken(token, 'indigo-strand-ftpdm');
    assert.equal(verified.uid, 'uid-test-123');
    assert.equal(verified.email, 'creator@example.com');
    assert.equal(verified.email_verified, true);

    assert.throws(() => verifySignedSessionToken(`${token}x`, 'indigo-strand-ftpdm'));
    assert.throws(() => verifySignedSessionToken(token, 'other-project'));

    revokeSignedSessionToken(token, 'indigo-strand-ftpdm');
    assert.throws(() => verifySignedSessionToken(token, 'indigo-strand-ftpdm'), /revoked/);
  });
});
