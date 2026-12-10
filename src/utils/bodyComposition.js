/**
 * Composição corporal por dobras cutâneas (avaliação física do Trainer Hub).
 *
 * Equações de densidade corporal (dobras em mm, idade em anos):
 * - Jackson & Pollock 7 dobras (homens 1978; mulheres Jackson, Pollock & Ward 1980)
 * - Jackson & Pollock 3 dobras (mesmas publicações)
 * - Guedes 1985, 3 dobras, universitários brasileiros (forma reproduzida na RBCDH)
 * - Petroski 1995, 4 dobras, só homens: a equação feminina aparece com coeficientes diferentes
 *   entre fontes secundárias, por isso fica de fora até ser conferida no artigo original.
 * Conversão em % de gordura: Siri (1961), %G = 495 / D - 450.
 * Protocolo "manual": % de gordura vindo de bioimpedância ou de outro método.
 */
import { localizedMap, tr } from '../i18n/tr.js';


export const SKINFOLD_SITES = localizedMap('system:skinfold', {
  peitoral: 'Peitoral',
  axilar_media: 'Axilar média',
  triceps: 'Tríceps',
  subescapular: 'Subescapular',
  abdominal: 'Abdominal',
  suprailiaca: 'Suprailíaca',
  coxa: 'Coxa',
  panturrilha: 'Panturrilha medial'
});

export const CIRCUMFERENCE_SITES = localizedMap('system:girth', {
  pescoco: 'Pescoço',
  ombros: 'Ombros',
  torax: 'Tórax',
  cintura: 'Cintura',
  abdomen: 'Abdómen',
  quadril: 'Quadril',
  braco_d: 'Braço direito',
  braco_e: 'Braço esquerdo',
  antebraco_d: 'Antebraço direito',
  antebraco_e: 'Antebraço esquerdo',
  coxa_d: 'Coxa direita',
  coxa_e: 'Coxa esquerda',
  panturrilha_d: 'Panturrilha direita',
  panturrilha_e: 'Panturrilha esquerda'
});

const JP7_SITES = ['peitoral', 'axilar_media', 'triceps', 'subescapular', 'abdominal', 'suprailiaca', 'coxa'];

export const PROTOCOLS = {
  pollock7: {
    label: tr('system:body.pollock7'),
    needsAge: true,
    sites: { male: JP7_SITES, female: JP7_SITES },
    density: (sum, age, sex) =>
      sex === 'male'
        ? 1.112 - 0.00043499 * sum + 0.00000055 * sum ** 2 - 0.00028826 * age
        : 1.097 - 0.00046971 * sum + 0.00000056 * sum ** 2 - 0.00012828 * age
  },
  pollock3: {
    label: tr('system:body.pollock3'),
    needsAge: true,
    sites: { male: ['peitoral', 'abdominal', 'coxa'], female: ['triceps', 'suprailiaca', 'coxa'] },
    density: (sum, age, sex) =>
      sex === 'male'
        ? 1.10938 - 0.0008267 * sum + 0.0000016 * sum ** 2 - 0.0002574 * age
        : 1.0994921 - 0.0009929 * sum + 0.0000023 * sum ** 2 - 0.0001392 * age
  },
  guedes3: {
    label: tr('system:body.guedes'),
    needsAge: false,
    sites: { male: ['triceps', 'suprailiaca', 'abdominal'], female: ['coxa', 'suprailiaca', 'subescapular'] },
    density: (sum, _age, sex) =>
      sex === 'male' ? 1.17136 - 0.06706 * Math.log10(sum) : 1.1665 - 0.0706 * Math.log10(sum)
  },
  petroski4: {
    label: tr('system:body.petroski'),
    needsAge: true,
    sites: { male: ['subescapular', 'triceps', 'suprailiaca', 'panturrilha'] },
    density: (sum, age) => 1.10726863 - 0.00081201 * sum + 0.00000212 * sum ** 2 - 0.00041761 * age
  },
  manual: {
    label: tr('system:body.manual'),
    needsAge: false,
    sites: { male: [], female: [] },
    density: null
  }
};

/** Protocolos disponíveis para o sexo usado nas equações (Petroski só tem versão masculina conferida). */
export function protocolsForSex(sex) {
  return Object.entries(PROTOCOLS)
    .filter(([, p]) => Array.isArray(p.sites[sex]))
    .map(([id, p]) => ({ id, label: p.label }));
}

const round1 = (n) => Math.round(n * 10) / 10;
const positive = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const siriBodyFat = (density) => 495 / density - 450;

/**
 * Calcula a composição corporal. Devolve sempre um objeto; quando faltam dados, bodyFatPct fica null
 * e `missing` diz o que falta (dobras, idade, peso ou sexo).
 */
export function computeComposition({ protocol, sex, age, weightKg, skinfolds = {}, manualBodyFatPct } = {}) {
  const def = PROTOCOLS[protocol];
  const weight = positive(weightKg);
  const out = { protocol, sum: null, density: null, bodyFatPct: null, fatMassKg: null, leanMassKg: null, missing: [] };
  if (!def) {
    out.missing.push('protocolo');
    return out;
  }
  if (protocol === 'manual') {
    const pct = positive(manualBodyFatPct);
    if (pct == null || pct >= 75) out.missing.push('percentual');
    else out.bodyFatPct = round1(pct);
  } else {
    const sites = def.sites[sex];
    if (!sites) {
      out.missing.push('sexo');
      return out;
    }
    const values = sites.map((s) => positive(skinfolds[s]));
    sites.forEach((s, i) => { if (values[i] == null) out.missing.push(s); });
    const ageN = positive(age);
    if (def.needsAge && ageN == null) out.missing.push('idade');
    if (out.missing.length === 0) {
      const sum = values.reduce((a, b) => a + b, 0);
      const density = def.density(sum, ageN, sex);
      const pct = siriBodyFat(density);
      out.sum = round1(sum);
      out.density = Math.round(density * 10000) / 10000;
      // Fora de 2-60% a equação foi aplicada fora do intervalo em que foi validada: não mostrar número enganador
      if (Number.isFinite(pct) && pct >= 2 && pct <= 60) out.bodyFatPct = round1(pct);
      else out.missing.push('fora_do_intervalo');
    }
  }
  if (out.bodyFatPct != null && weight != null) {
    out.fatMassKg = round1((weight * out.bodyFatPct) / 100);
    out.leanMassKg = round1(weight - out.fatMassKg);
  }
  return out;
}

/** IMC (kg/m²) com uma casa decimal. */
export function bodyMassIndex(weightKg, heightCm) {
  const w = positive(weightKg);
  const h = positive(heightCm);
  if (w == null || h == null) return null;
  return round1(w / (h / 100) ** 2);
}

/** Relação cintura/quadril com duas casas decimais. */
export function waistHipRatio(circumferences = {}) {
  const waist = positive(circumferences.cintura);
  const hip = positive(circumferences.quadril);
  if (waist == null || hip == null) return null;
  return Math.round((waist / hip) * 100) / 100;
}

/** Sexo a usar nas equações: o do perfil quando é masculino/feminino; caso contrário o PT escolhe. */
export function equationSexFromProfile(gender) {
  return gender === 'male' || gender === 'female' ? gender : null;
}
