import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import express from 'express';
import {
  checkAiSpendAndKillSwitch,
  isVoiceCloningAllowed,
  moderateTextContent,
} from '../src/lib/safety.ts';
import { scanUploadedBuffer } from '../src/lib/upload-scanner.ts';
import { createRateLimiter } from '../src/middleware/rate-limit.ts';

const WS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const WS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('M4 Upload magic-byte & malware scanning', () => {
  it('accepts genuine PNG, PDF, MP4, and plain text files', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    assert.equal(scanUploadedBuffer(png, 'image/png').safe, true);

    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n', 'ascii');
    assert.equal(scanUploadedBuffer(pdf, 'application/pdf').safe, true);

    const mp4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    assert.equal(scanUploadedBuffer(mp4, 'video/mp4').safe, true);

    const txt = Buffer.from('Scene 1: Introduction to Pythagoras theorem.', 'utf8');
    assert.equal(scanUploadedBuffer(txt, 'text/plain').safe, true);
  });

  it('quarantines EICAR test string, executables, archives, HTML-in-text, and MIME spoofing', () => {
    const eicar = Buffer.from(
      'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*',
      'ascii',
    );
    assert.equal(scanUploadedBuffer(eicar, 'text/plain').scanStatus, 'quarantined');

    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    assert.equal(scanUploadedBuffer(exe, 'image/png').safe, false);

    const elf = Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]);
    assert.equal(scanUploadedBuffer(elf, 'video/mp4').safe, false);

    const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    assert.equal(scanUploadedBuffer(zip, 'application/pdf').safe, false);

    const xssTxt = Buffer.from('<script>alert(1)</script>', 'utf8');
    assert.equal(scanUploadedBuffer(xssTxt, 'text/plain').safe, false);

    const fakePng = Buffer.from('not really a png', 'utf8');
    assert.equal(scanUploadedBuffer(fakePng, 'image/png').safe, false);
  });
});

describe('M4 Content moderation, AI spend caps & kill switch', () => {
  it('allows educational prompts and blocks prohibited content', () => {
    assert.equal(moderateTextContent('Explain binary search with Manim').decision, 'allow');
    assert.equal(
      moderateTextContent('clone voice without consent for a prank').decision,
      'block',
    );
    assert.equal(moderateTextContent('how to make a bomb at home').decision, 'block');
    assert.equal(moderateTextContent('Draft a political endorsement video').decision, 'review');
  });

  it('enforces global kill switch, workspace kill switch, and monthly AI spend cap', () => {
    assert.equal(
      checkAiSpendAndKillSwitch({
        globalKillSwitch: true,
        workspaceKillSwitch: false,
        monthlyAiUsdCap: 25,
        usedAiMicrousd: 0,
        estimatedCostMicrousd: 1000,
      }).code,
      'KILL_SWITCH',
    );
    assert.equal(
      checkAiSpendAndKillSwitch({
        globalKillSwitch: false,
        workspaceKillSwitch: true,
        monthlyAiUsdCap: 25,
        usedAiMicrousd: 0,
        estimatedCostMicrousd: 1000,
      }).code,
      'KILL_SWITCH',
    );
    assert.equal(
      checkAiSpendAndKillSwitch({
        globalKillSwitch: false,
        workspaceKillSwitch: false,
        monthlyAiUsdCap: 10,
        usedAiMicrousd: 9_900_000,
        estimatedCostMicrousd: 200_000,
      }).code,
      'AI_CAP_EXCEEDED',
    );
    assert.equal(
      checkAiSpendAndKillSwitch({
        globalKillSwitch: false,
        workspaceKillSwitch: false,
        monthlyAiUsdCap: 10,
        usedAiMicrousd: 1_000_000,
        estimatedCostMicrousd: 50_000,
      }).allowed,
      true,
    );
  });
});

describe('M4 Voice cloning consent gate', () => {
  it('blocks voice cloning when consent is missing, cross-workspace, or revoked', () => {
    assert.equal(isVoiceCloningAllowed(null).allowed, false);
    assert.equal(
      isVoiceCloningAllowed({
        workspaceId: WS_A,
        targetWorkspaceId: WS_B,
        revokedAt: null,
      }).allowed,
      false,
    );
    assert.equal(
      isVoiceCloningAllowed({
        workspaceId: WS_A,
        targetWorkspaceId: WS_A,
        revokedAt: new Date(),
      }).allowed,
      false,
    );
    assert.equal(
      isVoiceCloningAllowed({
        workspaceId: WS_A,
        targetWorkspaceId: WS_A,
        revokedAt: null,
      }).allowed,
      true,
    );
  });
});

describe('M4 Rate limiting middleware', () => {
  it('enforces max requests per window and returns 429 with Retry-After', async () => {
    const app = express();
    app.use(createRateLimiter({ windowMs: 10_000, maxRequests: 2, keyPrefix: 'test' }));
    app.get('/ping', (_req, res) => res.json({ ok: true }));

    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const port = (server.address() as { port: number }).port;
    const url = `http://127.0.0.1:${port}/ping`;

    try {
      const r1 = await fetch(url);
      const r2 = await fetch(url);
      const r3 = await fetch(url);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.ok(Number(r3.headers.get('retry-after')) >= 1);
      assert.equal(r3.headers.get('x-ratelimit-limit'), '2');
    } finally {
      server.close();
    }
  });
});
