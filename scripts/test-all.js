import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npmCli = process.env.npm_execpath;
const steps = ['test:unit', 'test:api', 'build', 'test:e2e'];

for (const step of steps) {
  const result = await new Promise((resolve, reject) => {
    const child = spawn(
      npmCli ? process.execPath : npm,
      npmCli ? [npmCli, 'run', step] : ['run', step],
      { stdio: 'inherit', env: process.env, shell: process.platform === 'win32' && !npmCli },
    );
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });
  if (result.code !== 0) {
    process.exitCode = result.code ?? 1;
    console.error(`Test step '${step}' failed${result.signal ? ` (${result.signal})` : ''}.`);
    break;
  }
}
