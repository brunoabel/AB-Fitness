#!/usr/bin/env node
/**
 * Gera links rastreáveis para a lista de acesso antecipado.
 * O app grava a primeira origem (utm_*) por aparelho e envia-a com o lead (src/utils/attribution.js),
 * e o AdminDashboard mostra "origem: utm_source / utm_campaign" em cada lead.
 *
 * Uso:
 *   node tools/marketing/utm-link.mjs <campanha> [conteudo] [--mercado br|pt] [--fonte instagram] [--meio social]
 * Exemplos:
 *   node tools/marketing/utm-link.mjs bio
 *   node tools/marketing/utm-link.mjs story reel-musculo-supino --mercado br
 *   node tools/marketing/utm-link.mjs pt-outreach --mercado pt --meio dm
 *
 * Convenção (minúsculas, hífen, sem acento):
 *   utm_source   instagram | tiktok | whatsapp ...
 *   utm_medium   social (bio, story, post) | dm (mensagem direta) | collab (post em colaboração)
 *   utm_campaign bio | story | dm-lista | pt-outreach | collab-<perfil>
 *   utm_content  identificador da peça (ex.: reel-musculo-supino, carrossel-erro-supino)
 *   utm_term     br | pt (mercado)
 */
const ORIGIN = 'https://www.abfitness.app/';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};

const market = flag('mercado', null);
const source = flag('fonte', 'instagram');
const medium = flag('meio', 'social');
const [campaign, content] = args;

const slug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

if (!campaign) {
  console.error('Uso: node tools/marketing/utm-link.mjs <campanha> [conteudo] [--mercado br|pt] [--fonte instagram] [--meio social]');
  process.exit(1);
}
if (market && !['br', 'pt'].includes(market)) {
  console.error('--mercado tem de ser br ou pt');
  process.exit(1);
}

const url = new URL(ORIGIN);
url.searchParams.set('utm_source', slug(source));
url.searchParams.set('utm_medium', slug(medium));
url.searchParams.set('utm_campaign', slug(campaign));
if (content) url.searchParams.set('utm_content', slug(content));
if (market) url.searchParams.set('utm_term', market);

console.log(url.toString());
