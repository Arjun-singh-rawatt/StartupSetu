import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../server/config.js';
import { createApp } from '../server/index.js';
import { loadStore } from '../server/store/store.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = getConfig();
await loadStore(config);

const app = createApp();
app.use(express.static(path.join(root, 'dist'), { index: false }));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  return res.sendFile(path.join(root, 'dist', 'index.html'), (error) => {
    if (error) next(error);
  });
});

const server = app.listen(config.port, '127.0.0.1', () => {
  console.log(`E2E server listening on ${config.port}`);
});

function shutdown() {
  server.closeAllConnections();
  server.close(() => process.exit(0));
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
