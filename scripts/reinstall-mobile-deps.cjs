/**
 * Instala dependências do mobile em apps/mobile (fora do workspace da API).
 */
const { execSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const mobileDir = path.join(root, 'apps', 'mobile');

console.log('Instalando dependências do mobile em apps/mobile…');
execSync('npm install', { cwd: mobileDir, stdio: 'inherit' });

console.log('Corrigindo versões compatíveis com Expo SDK 54…');
execSync('npx expo install --fix', { cwd: mobileDir, stdio: 'inherit' });

console.log('Pronto. Rode: npm run mobile');
