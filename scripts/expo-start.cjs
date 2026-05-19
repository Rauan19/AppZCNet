/**
 * Expo fora do workspace npm — node_modules só do mobile (sem Nest/Prisma na raiz).
 */
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const mobileDir = path.join(__dirname, '..', 'apps', 'mobile');
const extraArgs = process.argv.slice(2);
const heap = '--max-old-space-size=8192';

function expoCliPath() {
  const local = path.join(mobileDir, 'node_modules', 'expo', 'bin', 'cli');
  if (fs.existsSync(local)) return local;
  console.error(
    'Expo não instalado em apps/mobile. Rode: npm run mobile:install',
  );
  process.exit(1);
}

const env = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, heap].filter(Boolean).join(' '),
};

const child = spawn(
  process.execPath,
  [heap, expoCliPath(), 'start', ...extraArgs],
  { cwd: mobileDir, stdio: 'inherit', env },
);

child.on('exit', (code) => process.exit(code ?? 0));
