import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { AppConfig } from '../config/env.ts';

export const ALLOWED_UPLOAD_MIME_TYPES = new Set<string>([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/pdf',
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), '.storage');

// Ephemeral in-memory signing secret fallback so zero extra env vars are needed on the free tier.
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32);

function getLocalSigningKey(): Buffer {
  const configured = process.env['STORAGE_SIGNING_SECRET'];
  if (configured && configured.trim().length >= 16) {
    return crypto.createHash('sha256').update(configured.trim()).digest();
  }
  return EPHEMERAL_SIGNING_SECRET;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super('Object storage is not configured in this environment.');
    this.name = 'StorageNotConfiguredError';
  }
}

export function sanitizeFilename(rawName: string): string {
  const base = rawName.replaceAll('\\', '/').split('/').pop() ?? 'upload.bin';
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, 96);
  return cleaned.length > 0 ? cleaned : 'upload.bin';
}

export function buildWorkspaceStorageKey(
  workspaceId: string,
  kind: 'uploads' | 'outputs' | 'consents',
  filename: string,
  objectId: string = crypto.randomUUID(),
): string {
  if (!UUID_PATTERN.test(workspaceId)) {
    throw new Error('Invalid workspace identifier for storage key.');
  }
  const safeName = sanitizeFilename(filename);
  const key = `workspaces/${workspaceId}/${kind}/${objectId}-${safeName}`;
  if (key.includes('..') || key.includes('//')) {
    throw new Error('Unsafe storage key rejected.');
  }
  return key;
}

export function assertStorageKeyBelongsToWorkspace(storageKey: string, workspaceId: string): void {
  if (!UUID_PATTERN.test(workspaceId)) {
    throw new Error('Invalid workspace identifier.');
  }
  const requiredPrefix = `workspaces/${workspaceId}/`;
  if (
    !storageKey.startsWith(requiredPrefix) ||
    storageKey.includes('..') ||
    storageKey.includes('\\')
  ) {
    throw new Error('Access denied: object key does not belong to workspace.');
  }
}

export function resolveLocalStoragePath(storageKey: string, workspaceId: string): string {
  assertStorageKeyBelongsToWorkspace(storageKey, workspaceId);
  const resolved = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
  if (!resolved.startsWith(LOCAL_STORAGE_ROOT + path.sep)) {
    throw new Error('Unsafe local storage path rejected.');
  }
  return resolved;
}

export interface LocalStorageTokenPayload {
  op: 'put' | 'get';
  workspaceId: string;
  storageKey: string;
  mimeType: string;
  maxBytes?: number;
  filename?: string;
  exp: number;
}

export function signLocalStorageToken(payload: LocalStorageTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getLocalSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyLocalStorageToken(
  token: string,
  expectedOp: 'put' | 'get',
): LocalStorageTokenPayload {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new Error('Invalid storage token.');
  }
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) {
    throw new Error('Invalid storage token.');
  }

  const expectedSig = crypto
    .createHmac('sha256', getLocalSigningKey())
    .update(encoded)
    .digest();
  const actualSig = Buffer.from(providedSig, 'base64url');
  if (
    expectedSig.length !== actualSig.length ||
    !crypto.timingSafeEqual(expectedSig, actualSig)
  ) {
    throw new Error('Invalid storage token signature.');
  }

  const payload = JSON.parse(
    Buffer.from(encoded, 'base64url').toString('utf8'),
  ) as LocalStorageTokenPayload;

  if (payload.op !== expectedOp) {
    throw new Error('Storage token operation mismatch.');
  }
  if (!Number.isFinite(payload.exp) || Date.now() > payload.exp) {
    throw new Error('Storage token has expired.');
  }
  assertStorageKeyBelongsToWorkspace(payload.storageKey, payload.workspaceId);
  return payload;
}

export async function writeLocalStorageObject(
  workspaceId: string,
  storageKey: string,
  data: Buffer,
): Promise<void> {
  const targetPath = resolveLocalStoragePath(storageKey, workspaceId);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, data);
  await fs.rename(tempPath, targetPath);
}

export async function readLocalStorageObject(
  workspaceId: string,
  storageKey: string,
): Promise<Buffer> {
  const targetPath = resolveLocalStoragePath(storageKey, workspaceId);
  return fs.readFile(targetPath);
}

export async function deleteLocalStorageObject(
  workspaceId: string,
  storageKey: string,
): Promise<void> {
  const targetPath = resolveLocalStoragePath(storageKey, workspaceId);
  await fs.rm(targetPath, { force: true });
}

export interface SignedUploadInput {
  workspaceId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  maxUploadBytes: number;
}

export interface SignedUploadResult {
  uploadUrl: string;
  storageKey: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
}

export interface SignedDownloadResult {
  downloadUrl: string;
  expiresInSeconds: number;
}

export function createS3Client(storage: AppConfig['storage']): S3Client {
  if (!storage.bucket || !storage.accessKeyId || !storage.secretAccessKey) {
    throw new StorageNotConfiguredError();
  }
  return new S3Client({
    region: storage.region,
    endpoint: storage.endpoint,
    forcePathStyle: Boolean(storage.endpoint && !storage.endpoint.includes('amazonaws.com')),
    credentials: {
      accessKeyId: storage.accessKeyId,
      secretAccessKey: storage.secretAccessKey,
    },
  });
}

export async function createSignedUploadUrl(
  storage: AppConfig['storage'],
  input: SignedUploadInput,
): Promise<SignedUploadResult> {
  if (!ALLOWED_UPLOAD_MIME_TYPES.has(input.mimeType)) {
    throw new Error(`Unsupported file type: ${input.mimeType}`);
  }
  if (
    !Number.isFinite(input.sizeBytes) ||
    input.sizeBytes <= 0 ||
    input.sizeBytes > input.maxUploadBytes
  ) {
    throw new Error(`File size must be between 1 byte and ${input.maxUploadBytes} bytes.`);
  }

  const storageKey = buildWorkspaceStorageKey(input.workspaceId, 'uploads', input.filename);

  if (storage.driver === 'local') {
    const token = signLocalStorageToken({
      op: 'put',
      workspaceId: input.workspaceId,
      storageKey,
      mimeType: input.mimeType,
      maxBytes: input.sizeBytes,
      filename: sanitizeFilename(input.filename),
      exp: Date.now() + storage.signedUrlTtlSeconds * 1000,
    });
    return {
      uploadUrl: `/api/storage/upload/${encodeURIComponent(token)}`,
      storageKey,
      expiresInSeconds: storage.signedUrlTtlSeconds,
      requiredHeaders: {
        'Content-Type': input.mimeType,
      },
    };
  }

  const client = createS3Client(storage);
  const command = new PutObjectCommand({
    Bucket: storage.bucket,
    Key: storageKey,
    ContentType: input.mimeType,
    ContentLength: input.sizeBytes,
    Metadata: {
      'workspace-id': input.workspaceId,
      'scan-status': 'pending',
    },
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: storage.signedUrlTtlSeconds,
  });

  return {
    uploadUrl,
    storageKey,
    expiresInSeconds: storage.signedUrlTtlSeconds,
    requiredHeaders: {
      'Content-Type': input.mimeType,
    },
  };
}

export async function createSignedDownloadUrl(
  storage: AppConfig['storage'],
  workspaceId: string,
  storageKey: string,
  options?: { mimeType?: string; filename?: string },
): Promise<SignedDownloadResult> {
  assertStorageKeyBelongsToWorkspace(storageKey, workspaceId);

  if (storage.driver === 'local') {
    const token = signLocalStorageToken({
      op: 'get',
      workspaceId,
      storageKey,
      mimeType: options?.mimeType || 'application/octet-stream',
      filename: sanitizeFilename(options?.filename || 'download.bin'),
      exp: Date.now() + storage.signedUrlTtlSeconds * 1000,
    });
    return {
      downloadUrl: `/api/storage/download/${encodeURIComponent(token)}`,
      expiresInSeconds: storage.signedUrlTtlSeconds,
    };
  }

  const client = createS3Client(storage);
  const command = new GetObjectCommand({
    Bucket: storage.bucket,
    Key: storageKey,
  });

  const downloadUrl = await getSignedUrl(client, command, {
    expiresIn: storage.signedUrlTtlSeconds,
  });

  return {
    downloadUrl,
    expiresInSeconds: storage.signedUrlTtlSeconds,
  };
}
