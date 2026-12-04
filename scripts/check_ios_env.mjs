// Antes do build iOS: o Vite grava as VITE_* no bundle, por isso uma chave em falta só se descobre
// quando a app já está na App Store (sem RevenueCat o paywall não tem preços e a Apple rejeita por 2.1).
// Uso: node scripts/check_ios_env.mjs. Para builds de simulador sem compras: ALLOW_MISSING_IOS_ENV=1.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
// Mesma ordem do Vite em modo production: o último ganha; process.env ganha a todos.
const files = ['.env', '.env.local', '.env.production', '.env.production.local'];

const env = {};
for (const name of files) {
  const path = resolve(root, name);
  if (!existsSync(path)) continue;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2').trim();
  }
}
for (const [k, v] of Object.entries(process.env)) if (k.startsWith('VITE_')) env[k] = String(v).trim();

const required = [
  ['VITE_SUPABASE_URL', (v) => v.startsWith('https://'), 'tem de começar por https://'],
  ['VITE_SUPABASE_ANON_KEY', (v) => v.length > 20, 'parece vazia'],
  ['VITE_REVENUECAT_IOS_KEY', (v) => v.startsWith('appl_'), 'a chave pública iOS do RevenueCat começa por appl_'],
];

const problems = [];
for (const [key, valid, hint] of required) {
  const value = env[key] || '';
  if (!value) problems.push(`${key} em falta`);
  else if (!valid(value)) problems.push(`${key} inválida (${hint})`);
}

if (problems.length === 0) {
  console.log('check_ios_env: variáveis do build iOS OK.');
} else if (process.env.ALLOW_MISSING_IOS_ENV === '1') {
  console.warn(`check_ios_env: AVISO (ALLOW_MISSING_IOS_ENV=1), build sem compras:\n  - ${problems.join('\n  - ')}`);
} else {
  console.error(
    `check_ios_env: build iOS bloqueado.\n  - ${problems.join('\n  - ')}\n` +
      'Define-as em .env.local (nunca no repositório). Para um build de simulador sem compras: ALLOW_MISSING_IOS_ENV=1 npm run ios:sync',
  );
  process.exit(1);
}
