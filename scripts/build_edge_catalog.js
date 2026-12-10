import fs from 'fs';
import path from 'path';
import { EXERCISE_CATALOG } from '../src/services/abCoach/catalog.js';

const outDir = path.resolve('supabase', 'functions', 'ab-coach');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const rawTuples = EXERCISE_CATALOG.map((e) => [
  e.id,
  e.numericId,
  e.nome,
  e.grupo,
  e.porcao,
  e.equipamento,
  e.tipo
]);

const tuplesJson = JSON.stringify(rawTuples);

const tsContent = `/**
 * catalog.ts — Catálogo Compacto Pré-compilado para o Supabase Edge Function (Deno)
 */

export interface CatalogExercise {
  id: string;
  numericId: number;
  nome: string;
  grupo: string;
  porcao: string;
  equipamento: string;
  tipo: 'composto' | 'isolador';
}

const RAW_TUPLES: [string, number, string, string, string, string, 'composto' | 'isolador'][] = ${tuplesJson};

export const EXERCISE_CATALOG: CatalogExercise[] = RAW_TUPLES.map((t) => ({
  id: t[0],
  numericId: t[1],
  nome: t[2],
  grupo: t[3],
  porcao: t[4],
  equipamento: t[5],
  tipo: t[6]
}));

export const CATALOG_BY_ID = new Map<string, CatalogExercise>();
export const CATALOG_BY_NAME_LOWER = new Map<string, CatalogExercise>();

EXERCISE_CATALOG.forEach((ex) => {
  CATALOG_BY_ID.set(ex.id, ex);
  if (ex.numericId) {
    CATALOG_BY_ID.set(String(ex.numericId), ex);
  }
  CATALOG_BY_NAME_LOWER.set(ex.nome.toLowerCase().trim(), ex);
});

export function findExerciseInCatalog(identifier: string | number): CatalogExercise | null {
  if (!identifier) return null;
  const str = String(identifier).trim();
  if (CATALOG_BY_ID.has(str)) return CATALOG_BY_ID.get(str)!;
  const lower = str.toLowerCase();
  if (CATALOG_BY_NAME_LOWER.has(lower)) return CATALOG_BY_NAME_LOWER.get(lower)!;
  return null;
}

const normalizeText = (s = '') =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLowerCase()
    .trim();

const GROUP_MATCHERS: [string, RegExp][] = [
  ['Peito', /\\b(peito|peitoral|clavicular|esternocostal|costal|supino|crucifixo|crossover|voador|peck[\\s-]*deck|flexao de braco)\\b/],
  ['Costas', /\\b(costas|dorsal|dorsais|latissimo|romboide|lombar|remada|puxada|pulldown|barra fixa|pullover)\\b/],
  ['Ombros', /\\b(ombro|ombros|deltoide|manguito|desenvolvimento|elevacao lateral|elevacao frontal|face[\\s-]*pull)\\b/],
  ['Trapézio', /\\b(trapezio|encolhimento)\\b/],
  ['Bíceps', /\\b(biceps|braquial|rosca)\\b/],
  ['Tríceps', /\\b(triceps|testa|frances|pulley|coice|mergulho|paralelas)\\b/],
  ['Antebraços', /\\b(antebraco|antebracos|punho|grip|fazendeiro)\\b/],
  ['Quadríceps', /\\b(quadriceps|perna|pernas|membros inferiores|inferior|coxa|vasto|reto femoral|agachamento|leg[\\s-]*press|extensora|afundo|passada|bulgaro|hack|sissy)\\b/],
  ['Posteriores', /\\b(posterior|posteriores|isquiotib|stiff|rdl|flexora|terra romeno|good morning|nordic)\\b/],
  ['Glúteos', /\\b(gluteo|gluteos|hip[\\s-]*thrust|elevacao pelvica|ponte de gluteos|abdutora|coice no cabo)\\b/],
  ['Adutores', /\\b(adutor|adutores|aducao|copenhagen)\\b/],
  ['Panturrilhas', /\\b(panturrilha|panturrilhas|gemeo|gemeos|soleo|gastrocnemio|tibial)\\b/],
  ['Abdômen', /\\b(abdomen|abdominal|abdominais|core|obliquo|prancha|crunch|roda abdominal|deadbug)\\b/],
  ['Funcional & Cardio', /\\b(cardio|funcional|hiit|condicionamento|kettlebell|burpee|metabolic|corda naval|assault|remo seco)\\b/],
  ['Mobilidade', /\\b(mobilidade|alongamento|flexibilidade|miofascial|foam roller)\\b/]
];

const PORTION_CUES = [
  'clavicular',
  'costal',
  'esternocostal',
  'quadriceps',
  'posteriores',
  'gluteos',
  'deltoide lateral',
  'deltoide posterior',
  'deltoide anterior',
  'latissimo',
  'lombar'
];

export function findNearestExercise(grupo = '', porcao = '', excludeIds = new Set<string>(), hint = ''): CatalogExercise | null {
  const g = normalizeText(grupo);
  const p = normalizeText(porcao);

  if (g && p) {
    const matchBoth = EXERCISE_CATALOG.find(
      (e) => !excludeIds.has(e.id) && normalizeText(e.grupo) === g && normalizeText(e.porcao) === p
    );
    if (matchBoth) return matchBoth;
  }

  if (g) {
    const matchGroup = EXERCISE_CATALOG.find(
      (e) => !excludeIds.has(e.id) && normalizeText(e.grupo) === g
    );
    if (matchGroup) return matchGroup;
  }

  const hintText = normalizeText(hint);
  const focusText = normalizeText((grupo || '') + ' ' + (porcao || ''));
  const candidates = new Set<string>();
  for (const [canon, re] of GROUP_MATCHERS) {
    if (hintText && re.test(hintText)) candidates.add(canon);
  }
  if (candidates.size === 0 && focusText) {
    for (const [canon, re] of GROUP_MATCHERS) {
      if (re.test(focusText)) candidates.add(canon);
    }
  }
  if (candidates.size === 0) return null;

  const combined = (hintText + ' ' + focusText).trim();
  const desiredPortion = p || PORTION_CUES.find((cue) => combined.includes(cue)) || '';

  if (desiredPortion) {
    const matchInferredBoth = EXERCISE_CATALOG.find(
      (e) => !excludeIds.has(e.id) && candidates.has(e.grupo) && normalizeText(e.porcao) === desiredPortion
    );
    if (matchInferredBoth) return matchInferredBoth;
  }

  return EXERCISE_CATALOG.find((e) => !excludeIds.has(e.id) && candidates.has(e.grupo)) || null;
}

/** Catálogo em texto para o prompt. Com \`allowedIds\` envia só os exercícios que o motor permite (menos tokens e custo). */
export function formatCatalogForPrompt(allowedIds?: string[] | null): string {
  const allowed = Array.isArray(allowedIds) && allowedIds.length ? new Set(allowedIds) : null;
  const list = allowed ? EXERCISE_CATALOG.filter((e) => allowed.has(e.id)) : EXERCISE_CATALOG;
  return list.map(
    (e) => \`\${e.id}|\${e.nome}|\${e.grupo}|\${e.porcao}|\${e.equipamento}|\${e.tipo}\`
  ).join('\\n');
}
`;

fs.writeFileSync(path.join(outDir, 'catalog.ts'), tsContent, 'utf8');
console.log('✅ supabase/functions/ab-coach/catalog.ts otimizado e gerado com sucesso!');
