import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { describe, it } from 'node:test';
import {
  buildSandboxedFfmpegPlaceholderArgs,
  buildSandboxedFfmpegTrimArgs,
  computeRetryBackoffMs,
  parseDocumentSandboxed,
  resolveJobPath,
  runSandboxedFfmpeg,
  shouldDeadLetter,
  validateManimScriptSafety,
  withJobSandboxDir,
} from '../src/worker/sandbox.ts';

describe('M3 Retry backoff & dead-letter handling', () => {
  it('computes bounded exponential backoff with jitter', () => {
    assert.equal(computeRetryBackoffMs(1, 0), 5_000);
    assert.equal(computeRetryBackoffMs(2, 0), 10_000);
    assert.equal(computeRetryBackoffMs(3, 0), 20_000);
    assert.ok(computeRetryBackoffMs(10, 1) <= 375_000);
  });

  it('sends non-retryable errors and exhausted attempts to dead_letter', () => {
    assert.equal(shouldDeadLetter(1, 3, 'UNSAFE_INPUT'), true);
    assert.equal(shouldDeadLetter(1, 3, 'KILL_SWITCH'), true);
    assert.equal(shouldDeadLetter(1, 3, 'QUOTA_EXCEEDED'), true);
    assert.equal(shouldDeadLetter(1, 3, 'RENDER_FAILED'), false);
    assert.equal(shouldDeadLetter(2, 3, 'RENDER_FAILED'), false);
    assert.equal(shouldDeadLetter(3, 3, 'RENDER_FAILED'), true);
  });
});

describe('M3 Sandboxed document parser', () => {
  it('parses clean scenes and strips control characters', () => {
    const scenes = parseDocumentSandboxed('# Intro\u0007\nWelcome viewers.\n\nSecond scene body.');
    assert.equal(scenes.length, 2);
    assert.equal(scenes[0]?.heading, 'Intro');
    assert.equal(scenes[0]?.body.includes('\u0007'), false);
    assert.ok((scenes[0]?.estimatedSeconds ?? 0) >= 3);
  });

  it('rejects binary null bytes, empty input, and oversized documents', () => {
    assert.throws(() => parseDocumentSandboxed(Buffer.from([0x68, 0x00, 0x69])), /Binary content/);
    assert.throws(() => parseDocumentSandboxed(''), /empty/);
    assert.throws(() => parseDocumentSandboxed('a'.repeat(600 * 1024)), /exceeds/);
  });
});

describe('M3 Manim Python safety guard', () => {
  it('allows safe Manim scene definitions and blocks dangerous imports or builtins', () => {
    const safeCode = 'class Demo(Scene):\n    def construct(self):\n        self.play(Create(Circle()))';
    assert.equal(validateManimScriptSafety(safeCode).safe, true);

    assert.equal(validateManimScriptSafety('import os\nos.system("id")').safe, false);
    assert.equal(validateManimScriptSafety('from subprocess import Popen').safe, false);
    assert.equal(validateManimScriptSafety('eval("1+1")').safe, false);
    assert.equal(validateManimScriptSafety('open("/etc/passwd").read()').safe, false);
    assert.equal(validateManimScriptSafety('import socket').safe, false);
  });
});

describe('M3 Sandboxed FFmpeg execution & path confinement', () => {
  it('blocks path traversal outside job sandbox directory', () => {
    assert.throws(() => resolveJobPath('/tmp/bp-job-test', '../secret.mp4'), /traversal/);
  });

  it('includes -nostdin and -protocol_whitelist file on trim arguments', () => {
    const args = buildSandboxedFfmpegTrimArgs({
      jobDir: '/tmp/bp-job-test',
      inputFilename: 'in.mp4',
      outputFilename: 'out.mp4',
      startSeconds: 2,
      durationSeconds: 4,
    });
    assert.ok(args.includes('-nostdin'));
    assert.ok(args.includes('-protocol_whitelist'));
    assert.ok(args.includes('file'));
    assert.ok(args.includes('copy'));
  });

  it('renders a real MP4 and performs a lossless stream-copy trim inside an isolated temp dir', async () => {
    await assert.rejects(
      () => withJobSandboxDir('not-a-valid-uuid!', async () => {}),
      /Invalid job identifier/,
    );
    await withJobSandboxDir('12345678-1234-4123-8123-1234567890ab', async (jobDir) => {
      const renderArgs = buildSandboxedFfmpegPlaceholderArgs({
        jobDir,
        outputFilename: 'source.mp4',
        durationSeconds: 2,
        hexColor: '#1e1b4b',
      });
      const renderResult = await runSandboxedFfmpeg(renderArgs, jobDir, 15_000);
      assert.ok(renderResult.durationMs >= 0);

      const sourceStats = await fs.stat(resolveJobPath(jobDir, 'source.mp4'));
      assert.ok(sourceStats.size > 1000);

      const trimArgs = buildSandboxedFfmpegTrimArgs({
        jobDir,
        inputFilename: 'source.mp4',
        outputFilename: 'trimmed.mp4',
        startSeconds: 0,
        durationSeconds: 1,
      });
      await runSandboxedFfmpeg(trimArgs, jobDir, 15_000);
      const trimmedStats = await fs.stat(resolveJobPath(jobDir, 'trimmed.mp4'));
      assert.ok(trimmedStats.size > 500);
    });
  });
});
