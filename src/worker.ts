import dotenv from 'dotenv';
dotenv.config();

import { loadAppConfig } from './config/env.ts';
import { QUEUE_LIMITS } from './db/render-jobs.ts';
import { processNextRenderJob, stopEmbeddedWorker } from './worker/runner.ts';

const POLL_INTERVAL_MS = 2500;
const config = loadAppConfig();
let stopping = false;

process.on('SIGINT', () => {
  stopping = true;
  stopEmbeddedWorker();
});
process.on('SIGTERM', () => {
  stopping = true;
  stopEmbeddedWorker();
});

async function main() {
  console.log(
    `[standalone-worker] Brilliant P render worker started (env=${config.appEnv}, concurrency=${QUEUE_LIMITS.maxWorkerConcurrency})`,
  );
  while (!stopping) {
    try {
      const worked = await processNextRenderJob();
      if (!worked) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      }
    } catch (error) {
      console.error('[standalone-worker] Loop error:', error);
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS * 2));
    }
  }
  console.log('[standalone-worker] Shutting down gracefully.');
}

void main();
