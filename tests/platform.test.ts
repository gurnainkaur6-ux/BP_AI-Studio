import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadAppConfig } from '../src/config/env.ts';
import { EnvSecretProvider, redactSecret } from '../src/lib/secrets.ts';
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  assertStorageKeyBelongsToWorkspace,
  buildWorkspaceStorageKey,
  createSignedDownloadUrl,
  createSignedUploadUrl,
  sanitizeFilename,
  signLocalStorageToken,
  StorageNotConfiguredError,
  verifyLocalStorageToken,
} from '../src/lib/storage.ts';

const WORKSPACE_A = '11111111-1111-4111-8111-111111111111';
const WORKSPACE_B = '22222222-2222-4222-8222-222222222222';

describe('M1 Environment & HTTPS configuration', () => {
  it('loads development defaults cleanly even when secret fields are empty strings', () => {
    const cfg = loadAppConfig({
      APP_ENV: '',
      ALLOWED_ORIGINS: '*, http://localhost:3000, https://studio.example.com',
      APP_URL: 'http://localhost:3000',
      S3_BUCKET: '',
      S3_ACCESS_KEY_ID: '',
      S3_SECRET_ACCESS_KEY: '',
    });
    assert.equal(cfg.appEnv, 'development');
    assert.equal(cfg.requireHttps, false);
    assert.equal(cfg.storage.driver, 'local');
    assert.equal(cfg.storage.configured, true);
    assert.deepEqual(cfg.allowedOrigins, ['http://localhost:3000', 'https://studio.example.com']);
  });

  it('rejects non-HTTPS APP_URL in staging and production', () => {
    assert.throws(
      () =>
        loadAppConfig({
          APP_ENV: 'staging',
          APP_URL: 'http://staging.example.com',
        }),
      /must use https:\/\//,
    );
    assert.throws(
      () =>
        loadAppConfig({
          APP_ENV: 'production',
          APP_URL: 'http://app.example.com',
        }),
      /must use https:\/\//,
    );
  });

  it('enforces HTTPS and stricter quotas in production', () => {
    const cfg = loadAppConfig({
      APP_ENV: 'production',
      APP_URL: 'https://app.example.com',
      ALLOWED_ORIGINS: 'https://app.example.com',
    });
    assert.equal(cfg.requireHttps, true);
    assert.equal(cfg.quotas.defaultMonthlyAiUsdCap, 25);
  });
});

describe('M1 Secret Manager provider', () => {
  it('reads valid uppercase secret keys and rejects malformed keys', async () => {
    const provider = new EnvSecretProvider({ MY_TEST_SECRET: 'super-secret-value' });
    assert.equal(await provider.getSecret('MY_TEST_SECRET'), 'super-secret-value');
    assert.equal(await provider.getSecret('MISSING_SECRET'), undefined);
    await assert.rejects(() => provider.getSecret('bad-key;drop'), /Invalid secret key format/);
  });

  it('redacts secret values safely', () => {
    assert.equal(redactSecret(undefined), '[unset]');
    assert.equal(redactSecret('short'), '***');
    assert.equal(redactSecret('abcdefghijkl'), 'ab***kl');
  });
});

describe('M1 Storage & tenant isolation (Free local signed + optional S3)', () => {
  it('sanitizes unsafe filenames and blocks directory traversal', () => {
    assert.equal(sanitizeFilename('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeFilename('My Demo (Final)!.mp4'), 'My-Demo-Final-.mp4');
    const key = buildWorkspaceStorageKey(WORKSPACE_A, 'uploads', '..\\evil clip.mp4', 'obj-1');
    assert.equal(key, `workspaces/${WORKSPACE_A}/uploads/obj-1-evil-clip.mp4`);
  });

  it('blocks cross-tenant object key access', () => {
    const keyA = buildWorkspaceStorageKey(WORKSPACE_A, 'outputs', 'render.mp4', 'obj-2');
    assert.doesNotThrow(() => assertStorageKeyBelongsToWorkspace(keyA, WORKSPACE_A));
    assert.throws(() => assertStorageKeyBelongsToWorkspace(keyA, WORKSPACE_B), /Access denied/);
    assert.throws(
      () =>
        assertStorageKeyBelongsToWorkspace(
          `workspaces/${WORKSPACE_A}/../${WORKSPACE_B}/x.mp4`,
          WORKSPACE_A,
        ),
      /Access denied/,
    );
  });

  it('issues free local signed upload & download URLs with zero S3 keys', async () => {
    const localStorage = loadAppConfig({ APP_ENV: 'development' }).storage;
    assert.equal(localStorage.driver, 'local');

    const upload = await createSignedUploadUrl(localStorage, {
      workspaceId: WORKSPACE_A,
      filename: 'intro.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 2048,
      maxUploadBytes: 1024 * 1024,
    });
    assert.match(upload.uploadUrl, /^\/api\/storage\/upload\//);

    const download = await createSignedDownloadUrl(localStorage, WORKSPACE_A, upload.storageKey, {
      mimeType: 'video/mp4',
      filename: 'intro.mp4',
    });
    assert.match(download.downloadUrl, /^\/api\/storage\/download\//);
  });

  it('rejects tampered, expired, and mismatched-operation local storage tokens', () => {
    const keyA = buildWorkspaceStorageKey(WORKSPACE_A, 'uploads', 'clip.mp4', 'obj-3');
    const putToken = signLocalStorageToken({
      op: 'put',
      workspaceId: WORKSPACE_A,
      storageKey: keyA,
      mimeType: 'video/mp4',
      maxBytes: 1024,
      exp: Date.now() + 60_000,
    });
    assert.doesNotThrow(() => verifyLocalStorageToken(putToken, 'put'));
    assert.throws(() => verifyLocalStorageToken(putToken, 'get'), /operation mismatch/);
    assert.throws(() => verifyLocalStorageToken(`${putToken}tamper`, 'put'), /signature/);

    const expiredToken = signLocalStorageToken({
      op: 'get',
      workspaceId: WORKSPACE_A,
      storageKey: keyA,
      mimeType: 'video/mp4',
      exp: Date.now() - 1000,
    });
    assert.throws(() => verifyLocalStorageToken(expiredToken, 'get'), /expired/);
  });

  it('validates MIME types and fails cleanly if STORAGE_DRIVER=s3 lacks credentials', async () => {
    assert.equal(ALLOWED_UPLOAD_MIME_TYPES.has('video/mp4'), true);
    assert.equal(ALLOWED_UPLOAD_MIME_TYPES.has('image/svg+xml'), false);
    assert.equal(ALLOWED_UPLOAD_MIME_TYPES.has('application/x-msdownload'), false);

    const s3Unconfigured = loadAppConfig({ APP_ENV: 'development', STORAGE_DRIVER: 's3' }).storage;
    assert.equal(s3Unconfigured.driver, 's3');
    assert.equal(s3Unconfigured.configured, false);

    await assert.rejects(
      () =>
        createSignedUploadUrl(s3Unconfigured, {
          workspaceId: WORKSPACE_A,
          filename: 'vector.svg',
          mimeType: 'image/svg+xml',
          sizeBytes: 1024,
          maxUploadBytes: 1024 * 1024,
        }),
      /Unsupported file type/,
    );

    await assert.rejects(
      () =>
        createSignedUploadUrl(s3Unconfigured, {
          workspaceId: WORKSPACE_A,
          filename: 'clip.mp4',
          mimeType: 'video/mp4',
          sizeBytes: 2048,
          maxUploadBytes: 1024 * 1024,
        }),
      StorageNotConfiguredError,
    );
  });
});
