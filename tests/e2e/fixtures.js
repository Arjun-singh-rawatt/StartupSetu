import { spawn } from 'node:child_process';
import net from 'node:net';
import { once } from 'node:events';
import { test as base } from '@playwright/test';
import { createTempEnv } from '../helpers/tempStore.js';

async function getFreePort() {
  const socket = net.createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve, reject) => socket.close((error) => (error ? reject(error) : resolve())));
  return port;
}

export const test = base.extend({
  baseURL: async ({ e2eServer }, use) => use(e2eServer.baseURL),
  e2eServer: [async ({}, use) => {
    const env = await createTempEnv();
    const port = await getFreePort();
    const baseURL = `http://127.0.0.1:${port}`;
    let child;
    let output = '';
    let exitPromise;
    const hasExited = () => child && (child.exitCode !== null || child.signalCode !== null);

    async function start() {
      output = '';
      child = spawn(process.execPath, ['scripts/e2e-server.js'], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PORT: String(port),
          AI_MODE: 'mock',
          DEMO_MODE: 'true',
          STORE_PATH: env.storePath,
          UPLOADS_DIR: env.uploadsDir,
          SESSION_SECRET: 'phase5-e2e-session-secret',
          ADMIN_DEMO_CODE: 'phase5-e2e-admin-code',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      child.stdout.on('data', (chunk) => { output += chunk.toString(); });
      child.stderr.on('data', (chunk) => { output += chunk.toString(); });
      exitPromise = once(child, 'exit');

      for (let attempt = 0; attempt < 80; attempt += 1) {
        if (hasExited()) throw new Error(`E2E server exited before ready:\n${output}`);
        try {
          const response = await fetch(`${baseURL}/api/health`);
          if (response.ok) return;
        } catch {
          // Wait for the child to bind its port.
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      throw new Error(`E2E server did not become ready:\n${output}`);
    }

    async function stop() {
      if (!child || hasExited()) return;
      child.kill();
      await Promise.race([
        exitPromise,
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
      if (!hasExited()) {
        child.kill('SIGKILL');
        await Promise.race([exitPromise, new Promise((resolve) => setTimeout(resolve, 2000))]);
      }
      if (!hasExited()) throw new Error('E2E server did not stop after SIGTERM/SIGKILL.');
    }

    try {
      await start();
      await use({ baseURL, storePath: env.storePath, uploadsDir: env.uploadsDir, restart: async () => { await stop(); await start(); } });
    } finally {
      try {
        await stop();
      } finally {
        await env.cleanup();
      }
    }
  }, { scope: 'worker' }],
});
