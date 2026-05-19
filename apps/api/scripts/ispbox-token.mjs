/**
 * Só para desenvolvimento: lê apps/api/.env, chama o token OAuth2 da ISPBOX.
 * Uso: `npm run ispbox:token` (em apps/api) ou `npm run api:ispbox-token` (na raiz).
 * Por padrão imprime o JWT **inteiro** (uma linha, fácil copiar no Postman). Preview: `--preview`.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiRoot = path.join(__dirname, '..');

function loadEnv(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) {
    console.error('Arquivo .env não encontrado:', filePath);
    process.exit(1);
  }
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function readDefaultScope() {
  const p = path.join(apiRoot, 'src', 'modules', 'ispbox', 'ispbox.constants.ts');
  const txt = fs.readFileSync(p, 'utf8');
  const m = txt.match(/ISPBOX_DEFAULT_SCOPE\s*=\s*\r?\n?\s*'([^']+)'/s);
  if (m) return m[1];
  throw new Error('Não achei ISPBOX_DEFAULT_SCOPE em ispbox.constants.ts');
}

const env = loadEnv(path.join(apiRoot, '.env'));
const baseUrl = (env.ISPBOX_BASE_URL || '').replace(/\/$/, '');
const clientId = env.ISPBOX_CLIENT_ID || '';
const clientSecret = env.ISPBOX_CLIENT_SECRET || '';
const requestId = (env.ISPBOX_AUTH_TOKEN_REQUEST_ID || 'ispbox').trim() || 'ispbox';
const scope = (env.ISPBOX_SCOPE || '').trim() || readDefaultScope();

if (!baseUrl || !clientId || !clientSecret) {
  console.error(
    'Defina ISPBOX_BASE_URL, ISPBOX_CLIENT_ID e ISPBOX_CLIENT_SECRET no apps/api/.env',
  );
  process.exit(1);
}

const tokenUrl = `${baseUrl}/api/v2/auth/token/${encodeURIComponent(requestId)}`;
const body = new URLSearchParams({
  client_id: clientId,
  client_secret: clientSecret,
  grant_type: 'client_credentials',
  scope,
});

console.log('--- ISPBOX OAuth2 (client_credentials) ---');
console.log('POST', tokenUrl);
console.log('X-Request-ID:', requestId);
console.log('Body (form): client_id, client_secret, grant_type, scope (tamanho scope:', scope.length, 'chars)');
console.log('');

const res = await fetch(tokenUrl, {
  method: 'POST',
  headers: {
    'X-Request-ID': requestId,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: body.toString(),
});

const text = await res.text();
let json;
try {
  json = JSON.parse(text);
} catch {
  console.error('HTTP', res.status, '(resposta não é JSON)');
  console.error(text.slice(0, 500));
  process.exit(1);
}

if (!res.ok || json.status === 'error') {
  console.error('HTTP', res.status);
  console.error(JSON.stringify(json, null, 2));
  process.exit(1);
}

const token = json.access_token;
if (typeof token !== 'string' || !token) {
  console.error('Resposta sem access_token:', JSON.stringify(json, null, 2));
  process.exit(1);
}

const previewMode = process.argv.includes('--preview');
if (process.argv.includes('--full')) {
  console.warn(
    'Aviso: --full não é mais necessário; o token completo já é o padrão. Use --preview para resumo.',
  );
}

const dotCount = (token.match(/\./g) || []).length;
if (dotCount !== 2) {
  console.error('Token inesperado: um JWT deve ter exatamente 2 pontos (.); recebido:', dotCount);
  process.exit(1);
}

console.log('HTTP', res.status, 'OK');
console.log('');
if (previewMode) {
  const n = 28;
  const preview =
    token.length > n * 2
      ? `${token.slice(0, n)}…${token.slice(-n)} (${token.length} chars)`
      : token;
  console.log('>>> preview (não use no Postman; rode sem --preview para o JWT inteiro):');
  console.log(preview);
} else {
  console.log(
    '>>> Copie a PRÓXIMA LINHA inteira (é um JWT: tem exatamente 2 pontos). Não compartilhe.',
  );
  console.log(token);
  console.log('');
  console.log('>>> Postman — Authorization (header manual):');
  console.log('Authorization: Bearer ' + token);
  console.log('');
  console.log(
    '>>> Postman — aba Authorization: tipo Bearer Token; cole só o JWT (sem "Bearer").',
  );
}
console.log('');
if (typeof json.expires_in === 'number') {
  console.log('expires_in (s):', json.expires_in);
}
