import path from 'node:path';

export function getConfig() {
  const cwd = process.cwd();
  return {
    port: Number(process.env.PORT || 5000),
    storePath: path.resolve(cwd, process.env.STORE_PATH || 'server/data/store.json'),
    uploadsDir: path.resolve(cwd, process.env.UPLOADS_DIR || 'server/data/uploads'),
    seedPath: path.resolve(cwd, 'server/data/.seed.json'),
    seedUploadsDir: path.resolve(cwd, 'server/data/seed-uploads'),
    sessionSecret: process.env.SESSION_SECRET || 'dev-startupsetu-secret-change-me',
    aiMode: process.env.AI_MODE || 'mock',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    demoMode: (process.env.DEMO_MODE ?? 'true') === 'true',
  };
}
