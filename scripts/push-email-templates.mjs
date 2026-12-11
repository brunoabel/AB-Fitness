#!/usr/bin/env node
/**
 * Envia para o Supabase só os modelos de e-mail de confirmação e de recuperação (assunto e HTML),
 * a partir de supabase/config.toml e supabase/templates/. Não mexe em mais nenhuma definição de Auth:
 * `supabase config push` levaria também os endereços de retorno do config.toml, sem app.abfitness://login-callback.
 *
 *   SUPABASE_ACCESS_TOKEN=... node scripts/push-email-templates.mjs           # só mostra o que muda
 *   SUPABASE_ACCESS_TOKEN=... node scripts/push-email-templates.mjs --apply   # grava e confirma
 *   SUPABASE_ACCESS_TOKEN=... node scripts/push-email-templates.mjs --restore <cópia.json>
 *
 * Antes de gravar guarda uma cópia dos modelos atuais em supabase/.temp/ para poder voltar atrás.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REF = 'tegdtjmglvrvgerrtivx';
const API = `https://api.supabase.com/v1/projects/${REF}/config/auth`;
const KINDS = ['confirmation', 'recovery'];
const FIELDS = KINDS.flatMap((k) => [`mailer_subjects_${k}`, `mailer_templates_${k}_content`]);

const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) {
  console.error('Falta SUPABASE_ACCESS_TOKEN. Cria um em https://supabase.com/dashboard/account/tokens e corre de novo.');
  process.exit(1);
}
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

/** Assunto e caminho do HTML de cada modelo, lidos do config.toml (strings literais entre plicas). */
function localTemplates() {
  const toml = readFileSync(join(ROOT, 'supabase/config.toml'), 'utf8');
  const out = {};
  for (const kind of KINDS) {
    const section = toml.split(`[auth.email.template.${kind}]`)[1]?.split(/\n\[/)[0];
    const subject = section?.match(/^subject\s*=\s*'([^']*)'\s*$/m)?.[1];
    const path = section?.match(/^content_path\s*=\s*"([^"]+)"\s*$/m)?.[1];
    if (!subject || !path) throw new Error(`config.toml sem assunto ou content_path em [auth.email.template.${kind}]`);
    out[`mailer_subjects_${kind}`] = subject;
    out[`mailer_templates_${kind}_content`] = readFileSync(join(ROOT, path.replace(/^\.\/supabase\//, 'supabase/')), 'utf8');
  }
  return out;
}

async function remoteTemplates() {
  const res = await fetch(API, { headers });
  if (!res.ok) throw new Error(`GET ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const all = await res.json();
  return Object.fromEntries(FIELDS.map((f) => [f, all[f] ?? null]));
}

const short = (v) => (v == null ? '(vazio)' : `${v.length} caracteres, ${createHash('sha256').update(v).digest('hex').slice(0, 10)}`);

function report(remote, local) {
  let changes = 0;
  for (const f of FIELDS) {
    const same = remote[f] === local[f];
    if (!same) changes += 1;
    console.log(`${same ? '  igual ' : '  muda  '} ${f}`);
    if (!same) {
      if (f.startsWith('mailer_subjects')) console.log(`           atual: ${remote[f] ?? '(vazio)'}\n           novo:  ${local[f]}`);
      else console.log(`           atual: ${short(remote[f])}\n           novo:  ${short(local[f])}`);
    }
  }
  return changes;
}

async function patch(body) {
  const res = await fetch(API, { method: 'PATCH', headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`PATCH ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

const args = process.argv.slice(2);
try {
  const remote = await remoteTemplates();
  if (args[0] === '--restore') {
    const backup = JSON.parse(readFileSync(args[1], 'utf8'));
    const body = Object.fromEntries(FIELDS.filter((f) => backup[f] != null).map((f) => [f, backup[f]]));
    await patch(body);
    console.log(`Modelos repostos a partir de ${args[1]}.`);
    process.exit(0);
  }

  const local = localTemplates();
  const changes = report(remote, local);
  if (!changes) {
    console.log('\nNada a enviar: o Supabase já tem estes modelos.');
    process.exit(0);
  }
  if (args[0] !== '--apply') {
    console.log('\nNada foi gravado. Para enviar, corre de novo com --apply.');
    process.exit(0);
  }

  mkdirSync(join(ROOT, 'supabase/.temp'), { recursive: true });
  const backupPath = join(ROOT, 'supabase/.temp', `email-templates-backup-${Date.now()}.json`);
  writeFileSync(backupPath, JSON.stringify(remote, null, 2));
  console.log(`\nCópia dos modelos atuais: ${backupPath}`);

  await patch(local);
  const after = await remoteTemplates();
  const ok = FIELDS.every((f) => after[f] === local[f]);
  console.log(ok ? 'Enviado e confirmado: o Supabase tem os 4 campos iguais aos ficheiros.' : 'Enviado, mas a releitura não bate certo. Vê no painel do Supabase.');
  console.log(`Para voltar atrás: node scripts/push-email-templates.mjs --restore ${backupPath}`);
  process.exit(ok ? 0 : 1);
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}
