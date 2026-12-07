import express from 'express';
import cors from 'cors';
import { pathToFileURL } from 'node:url';
import { getConfig } from './config.js';
import { loadStore } from './store/store.js';
import { demoAuth } from './middleware/demoAuth.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { createDemoRouter } from './routes/demo.js';
import { createAuditRouter } from './routes/audit.js';
import { createChallengesRouter } from './routes/challenges.js';
import { createStartupsRouter } from './routes/startups.js';
import { createProposalsRouter } from './routes/proposals.js';
import { createPilotsRouter } from './routes/pilots.js';
import { createEvidenceRouter } from './routes/evidence.js';
import { createCatalogRouter } from './routes/catalog.js';
import { createAdminRouter } from './routes/admin.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'startupsetu' });
  });

  app.use('/api/demo', createDemoRouter());
  app.use('/api/admin', demoAuth, createAdminRouter());
  app.use('/api/audit', demoAuth, createAuditRouter());
  app.use('/api/challenges', demoAuth, createChallengesRouter());
  app.use('/api/startups', demoAuth, createStartupsRouter());
  app.use('/api/proposals', demoAuth, createProposalsRouter());
  app.use('/api/pilots', demoAuth, createPilotsRouter());
  app.use('/api/evidence', demoAuth, createEvidenceRouter());
  app.use('/api/catalog', demoAuth, createCatalogRouter());

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const cfg = getConfig();
  await loadStore(cfg);
  const app = createApp();
  app.listen(cfg.port, () => {
    console.log(`StartupSetu API listening on http://localhost:${cfg.port}`);
  });
}
