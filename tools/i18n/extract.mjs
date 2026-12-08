#!/usr/bin/env node
/**
 * Extrator de textos PT-PT para o i18n (src/i18n/locales/pt-PT/<ns>.json).
 * Uso: node tools/i18n/extract.mjs <ns> <prefixo> <ficheiro.jsx> [--dry]
 *
 * Substitui por tr('<ns>:<prefixo>.<chave>') só onde o texto é de certeza visível:
 * - texto JSX simples (um elemento só com texto);
 * - atributos de texto (aria-label, title, placeholder, alt, label, ...);
 * - literais e template strings mostrados num {…} do JSX, em propriedades de texto
 *   (label, title, hint, text, message, ...) e em chamadas de mensagens (setError, toast, friendlyError, ...).
 * Texto JSX misturado com expressões simples ({n} dias) vira um tr com interpolação.
 * Com --all, qualquer outro literal com ar de frase em português também é trocado (rever o diff).
 * O resto vai para o relatório, para tratar à mão.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { parseAst } from 'rolldown/parseAst';
import MagicString from 'magic-string';

const [ns, prefix, file] = process.argv.slice(2);
if (!ns || !prefix || !file) {
  console.error('Uso: node tools/i18n/extract.mjs <ns> <prefixo> <ficheiro> [--dry]');
  process.exit(1);
}
const flags = process.argv.slice(5);
const dry = flags.includes('--dry');
const all = flags.includes('--all') || flags.includes('--any');
// --any: qualquer literal com espaço é texto (ficheiros só de copy, como proCopy.js)
const any = flags.includes('--any');
const root = resolve(dirname(new URL(import.meta.url).pathname), '../..');
const abs = resolve(file);
const src = readFileSync(abs, 'utf8');
const ast = parseAst(src, { lang: abs.endsWith('.js') ? 'js' : 'jsx' });

// Os offsets do parser são UTF-16 (como as strings de JS)? Confirma no primeiro nó com texto.
const TEXT_ATTRS = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label', 'ariaLabel', 'hint', 'sub', 'subtitle', 'description', 'text', 'message', 'cta', 'ctaLabel', 'emptyText', 'confirmLabel', 'cancelLabel', 'heading', 'caption', 'aria-valuetext', 'tooltip', 'badge', 'eyebrow', 'actionLabel']);
const TEXT_PROPS = new Set(['label', 'title', 'hint', 'text', 'message', 'description', 'sub', 'subtitle', 'body', 'cta', 'ctaLabel', 'short', 'long', 'detail', 'reason', 'headline', 'tip', 'caption', 'name', 'unitLabel', 'emptyText', 'eyebrow', 'note', 'summary', 'action', 'actionLabel', 'tooltip', 'badge', 'heading', 'question', 'answer', 'placeholder', 'helper', 'status', 'kicker', 'verdict', 'why', 'insight']);
const MSG_CALL = /^(set[A-Z]\w*(Message|Error|Status|Notice|Text|Toast|Feedback|Hint|Info|Warning|Success|Msg)|toast|notify|showToast|pushToast|alert|confirm|friendlyError|announce|speak)$/;
const HAS_WORD = /[A-Za-zÀ-ÿ]{2,}/;
const LOOKS_PT = /[à-úÀ-Ú]|\b(de|da|do|para|com|sem|não|treino|séries?|dias?|semana|hoje|o teu|a tua|tens|toca|já|ainda|mais|menos|agora|fechar|guardar|cancelar|voltar)\b/i;
const NOT_TEXT = /^[a-z0-9_.\-/:#]+$|^[a-z-]+(\s+[a-z0-9:/[\].\-_%]+)+$/; // ids, rotas, classes tailwind

const s = new MagicString(src);
const jsonPath = resolve(root, `src/i18n/locales/pt-PT/${ns}.json`);
const existing = existsSync(jsonPath) ? prefix.split('.').reduce((o, k) => o?.[k], JSON.parse(readFileSync(jsonPath, 'utf8'))) || {} : {};
const dict = {};
const brDict = {};
const byText = new Map();
const report = [];
const used = new Set(Object.keys(existing));
for (const [k, v] of Object.entries(existing)) if (!byText.has(v)) byText.set(v, k);

// Entidades HTML no texto JSX (&amp;, &nbsp;) passam a caracteres: no JSON não são interpretadas
const decode = (t) => t.replace(/&amp;/g, '&').replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&ldquo;/g, '\u201c').replace(/&rdquo;/g, '\u201d');

function slug(text) {
  const words = text
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/\{\{\w+\}\}/g, ' ')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .trim().split(/\s+/).filter(Boolean).slice(0, 4);
  let k = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('') || 'text';
  if (/^\d/.test(k)) k = `t${k}`;
  return k;
}
function keyFor(text) {
  if (byText.has(text)) return byText.get(text);
  let base = slug(text);
  let k = base;
  let i = 2;
  while (used.has(k)) k = `${base}${i++}`;
  used.add(k);
  byText.set(text, k);
  dict[k] = text;
  return k;
}
const full = (k) => `${ns}:${prefix}.${k}`;

// Nome da variável de interpolação a partir da expressão
function varName(node, taken) {
  let n = 'value';
  if (node.type === 'Identifier') n = node.name;
  else if (node.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier') n = node.property.name;
  else if (node.type === 'CallExpression' && node.callee.type === 'Identifier') n = node.callee.name.replace(/^(format|fmt|get)/, '') || 'value';
  n = n.replace(/^[A-Z]/, (c) => c.toLowerCase()) || 'value';
  let out = n;
  let i = 2;
  while (taken.has(out)) out = `${n}${i++}`;
  taken.add(out);
  return out;
}

function trCall(node) {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return `tr('${full(keyFor(node.value))}')`;
  }
  // TemplateLiteral
  const taken = new Set();
  let text = '';
  const vars = [];
  node.quasis.forEach((q, i) => {
    text += q.value.cooked;
    if (i < node.expressions.length) {
      const e = node.expressions[i];
      const name = varName(e, taken);
      vars.push(`${name}: ${s.slice(e.start, e.end)}`);
      text += `{{${name}}}`;
    }
  });
  return `tr('${full(keyFor(text))}'${vars.length ? `, { ${vars.join(', ')} }` : ''})`;
}

const isTextLit = (n) =>
  (n?.type === 'Literal' && typeof n.value === 'string' && HAS_WORD.test(n.value) && !NOT_TEXT.test(n.value.trim())) ||
  (n?.type === 'TemplateLiteral' && HAS_WORD.test(n.quasis.map((q) => q.value.cooked).join('')) && !NOT_TEXT.test(n.quasis.map((q) => q.value.cooked).join('').trim()));

const done = new Set();
// Intervalos já reescritos por inteiro: nada lá dentro volta a ser tocado
const covered = [];
const inCovered = (n) => covered.some(([a, b]) => n.start >= a && n.end <= b);
function replaceLit(n, wrapBraces = false) {
  if (done.has(n.start) || inCovered(n)) return;
  done.add(n.start);
  // Primeiro o que está dentro (ternários com texto nas expressões), depois o todo
  if (n.type === 'TemplateLiteral') n.expressions.forEach((e) => {
    replaceBranches(e);
    walk(e, n);
  });
  covered.push([n.start, n.end]);
  // Preserva espaços à volta num literal (' de ') para não colar palavras
  const call = trCall(n);
  s.overwrite(n.start, n.end, wrapBraces ? `{${call}}` : call);
}

// Ramos de texto dentro de ?: e ||/&&
function replaceBranches(n) {
  if (!n) return;
  if (isTextLit(n)) return replaceLit(n);
  if (n.type === 'ConditionalExpression') {
    // Plural/variante de uma palavra ('dia' : 'dias', 'semana' : 'semanas'): texto, apesar de parecer um id
    const word = (x) => x?.type === 'Literal' && typeof x.value === 'string' && /^[a-zà-ú]+( [a-zà-ú]+)*$/i.test(x.value);
    if (word(n.consequent) && word(n.alternate)) {
      replaceLit(n.consequent);
      replaceLit(n.alternate);
      return;
    }
    replaceBranches(n.consequent);
    replaceBranches(n.alternate);
  } else if (n.type === 'LogicalExpression') {
    replaceBranches(n.right);
    if (n.operator !== '&&') replaceBranches(n.left);
  }
}

function hasJsx(n) {
  if (!n || typeof n !== 'object') return false;
  if (Array.isArray(n)) return n.some(hasJsx);
  if (n.type === 'JSXElement' || n.type === 'JSXFragment') return true;
  for (const k in n) if (k !== 'parent' && n[k] && typeof n[k] === 'object' && hasJsx(n[k])) return true;
  return false;
}

// <p>Faltam {n} dias para {x}</p>  ->  <p>{tr('k', { n, x })}</p> (só com expressões simples, sem JSX dentro)
function mixedToTr(node, kids) {
  const parts = kids.filter((c) => !(c.type === 'JSXText' && !c.value.trim() && c.value.includes('\n')));
  if (!parts.every((c) => c.type === 'JSXText' || (c.type === 'JSXExpressionContainer' && c.expression.type !== 'JSXEmptyExpression' && !hasJsx(c.expression)))) return false;
  for (const c of parts) if (c.type === 'JSXExpressionContainer') {
    replaceBranches(c.expression);
    walk(c.expression, c);
  }
  const taken = new Set();
  let text = '';
  const vars = [];
  for (const c of parts) {
    if (c.type === 'JSXText') text += decode(c.value.replace(/\s+/g, ' '));
    else {
      const e = c.expression;
      if (e.type === 'Literal' && typeof e.value === 'string') {
        text += e.value;
        continue;
      }
      const name = varName(e, taken);
      const code = s.slice(e.start, e.end);
      vars.push(name === code ? name : `${name}: ${code}`);
      text += `{{${name}}}`;
    }
  }
  text = text.trim();
  if (!HAS_WORD.test(text.replace(/\{\{\w+\}\}/g, ''))) return false;
  const first = parts[0];
  const last = parts[parts.length - 1];
  const lead = first.type === 'JSXText' ? first.value.match(/^\s*/)[0] : '';
  const trail = last.type === 'JSXText' ? last.value.match(/\s*$/)[0] : '';
  s.overwrite(first.start, last.end, `${lead}{tr('${full(keyFor(text))}'${vars.length ? `, { ${vars.join(', ')} }` : ''})}${trail}`);
  covered.push([first.start, last.end]);
  return true;
}

// <p>Olá <strong>{nome}</strong>, tens {n} treinos</p>  ->  <Trans i18nKey values components />
// Só com elementos filhos simples (texto e expressões sem JSX lá dentro).
let needsTrans = false;
function mixedToTrans(node, kids) {
  const parts = kids.filter((c) => !(c.type === 'JSXText' && !c.value.trim() && c.value.includes('\n')));
  const simpleExpr = (c) => c.type === 'JSXExpressionContainer' && c.expression.type !== 'JSXEmptyExpression' && !hasJsx(c.expression);
  const simpleEl = (c) =>
    c.type === 'JSXElement' &&
    (c.openingElement.selfClosing || c.children.every((k) => k.type === 'JSXText' || simpleExpr(k)));
  if (!parts.every((c) => c.type === 'JSXText' || simpleExpr(c) || simpleEl(c))) return false;
  for (const c of parts) {
    const exprs = c.type === 'JSXExpressionContainer' ? [c] : c.type === 'JSXElement' ? c.children.filter(simpleExpr) : [];
    for (const e of exprs) {
      replaceBranches(e.expression);
      walk(e.expression, e);
    }
  }
  const taken = new Set();
  const vars = [];
  const comps = [];
  const exprText = (e) => {
    if (e.type === 'Literal' && typeof e.value === 'string') return e.value;
    const name = varName(e, taken);
    const code = s.slice(e.start, e.end);
    vars.push(name === code ? name : `${name}: ${code}`);
    return `{{${name}}}`;
  };
  let text = '';
  for (const c of parts) {
    if (c.type === 'JSXText') text += decode(c.value.replace(/\s+/g, ' '));
    else if (c.type === 'JSXExpressionContainer') text += exprText(c.expression);
    else {
      const tag = `c${comps.length}`;
      const open = s.slice(c.openingElement.start, c.openingElement.end);
      comps.push(`${tag}: ${c.openingElement.selfClosing ? open : open.replace(/\s*>$/, ' />')}`);
      if (c.openingElement.selfClosing) text += `<${tag}/>`;
      else {
        let inner = '';
        for (const k of c.children) inner += k.type === 'JSXText' ? decode(k.value.replace(/\s+/g, ' ')) : exprText(k.expression);
        text += `<${tag}>${inner}</${tag}>`;
      }
    }
  }
  text = text.trim();
  if (!HAS_WORD.test(text.replace(/\{\{\w+\}\}|<\/?c\d+\/?>/g, ''))) return false;
  const first = parts[0];
  const last = parts[parts.length - 1];
  const lead = first.type === 'JSXText' ? first.value.match(/^\s*/)[0] : '';
  const trail = last.type === 'JSXText' ? last.value.match(/\s*$/)[0] : '';
  const attrs = [`i18nKey="${full(keyFor(text))}"`];
  if (vars.length) attrs.push(`values={{ ${vars.join(', ')} }}`);
  if (comps.length) attrs.push(`components={{ ${comps.join(', ')} }}`);
  s.overwrite(first.start, last.end, `${lead}<Trans ${attrs.join(' ')} />${trail}`);
  covered.push([first.start, last.end]);
  needsTrans = true;
  return true;
}

function lineOf(pos) {
  return src.slice(0, pos).split('\n').length;
}

function walk(node, parent) {
  if (!node || typeof node !== 'object') return;
  if (!Array.isArray(node) && node.type && inCovered(node)) return;
  if (Array.isArray(node)) return node.forEach((c) => walk(c, parent));

  switch (node.type) {
    case 'ImportDeclaration':
    case 'ExportAllDeclaration':
      return;
    case 'CallExpression': {
      const callee = node.callee;
      const name = callee.type === 'Identifier' ? callee.name : callee.type === 'MemberExpression' && !callee.computed ? callee.property.name : '';
      const obj = callee.type === 'MemberExpression' && callee.object.type === 'Identifier' ? callee.object.name : '';
      // L('PT-PT', 'PT-BR') do hubLocale: vira chave, e a variante BR já vem feita
      if (name === 'L' && callee.type === 'Identifier' && node.arguments.length === 2 && node.arguments.every((a) => a.type === 'Literal' && typeof a.value === 'string')) {
        if (!inCovered(node) && !done.has(node.start)) {
          done.add(node.start);
          const k = keyFor(node.arguments[0].value);
          brDict[k] = node.arguments[1].value;
          s.overwrite(node.start, node.end, `tr('${full(k)}')`);
        }
        return;
      }
      if (obj === 'console' || name === 'tr' || name === 't' || name === 'L' || name === 'require') return;
      if (MSG_CALL.test(name)) node.arguments.forEach((a) => replaceBranches(a));
      break;
    }
    case 'JSXAttribute': {
      const an = node.name.type === 'JSXIdentifier' ? node.name.name : '';
      const v = node.value;
      if (TEXT_ATTRS.has(an)) {
        if (v?.type === 'Literal' && isTextLit(v)) {
          if (!done.has(v.start)) {
            done.add(v.start);
            s.overwrite(v.start, v.end, `{tr('${full(keyFor(v.value.trim()))}')}`);
          }
          return;
        }
        if (v?.type === 'JSXExpressionContainer') replaceBranches(v.expression);
      }
      if (an === 'className' || an === 'key' || an === 'id' || an === 'href' || an === 'type' || an === 'role') return;
      break;
    }
    case 'Property': {
      const kn = node.key?.type === 'Identifier' ? node.key.name : node.key?.type === 'Literal' ? String(node.key.value) : '';
      if (TEXT_PROPS.has(kn) && !node.computed) replaceBranches(node.value);
      break;
    }
    case 'JSXExpressionContainer': {
      if (parent && (parent.type === 'JSXElement' || parent.type === 'JSXFragment')) replaceBranches(node.expression);
      break;
    }
    case 'JSXElement':
    case 'JSXFragment': {
      const kids = node.children || [];
      const texts = kids.filter((c) => c.type === 'JSXText' && HAS_WORD.test(c.value));
      if (texts.length) {
        const others = kids.filter((c) => !(c.type === 'JSXText' && !c.value.trim()));
        // Ícones ao lado do texto (<Check /> Concluído) não contam como mistura
        const icon = (c) => c.type === 'JSXElement' && c.openingElement.selfClosing;
        const mixed = others.filter((c) => !icon(c)).length > texts.length;
        if (!mixed && texts.length === 1) {
          const t = texts[0];
          const raw = t.value;
          const lead = raw.match(/^\s*/)[0];
          const trail = raw.match(/\s*$/)[0];
          const text = decode(raw.trim().replace(/\s+/g, ' '));
          s.overwrite(t.start, t.end, `${lead}{tr('${full(keyFor(text))}')}${trail}`);
        } else if (mixedToTr(node, kids) || mixedToTrans(node, kids)) {
          return;
        } else {
          report.push(`${lineOf(node.start)}: texto misturado com expressões: ${texts.map((t) => JSON.stringify(t.value.trim().replace(/\s+/g, ' '))).join(' … ')}`);
          for (const c of kids) if (c.type !== 'JSXText') walk(c, node);
          return;
        }
      }
      break;
    }
    case 'Literal': {
      if (typeof node.value === 'string' && !done.has(node.start) && (any || LOOKS_PT.test(node.value)) && /\s/.test(node.value.trim()) && !NOT_TEXT.test(node.value.trim())) {
        if (all && !(parent?.type === 'JSXAttribute')) return replaceLit(node);
        report.push(`${lineOf(node.start)}: literal por tratar: ${JSON.stringify(node.value)}`);
      }
      return;
    }
    case 'TemplateLiteral': {
      const raw = node.quasis.map((q) => q.value.cooked).join('{}');
      if (!done.has(node.start) && (any || LOOKS_PT.test(raw)) && /\s/.test(raw.trim()) && !NOT_TEXT.test(raw.trim())) {
        if (all && !node.expressions.some(hasJsx)) return replaceLit(node);
        report.push(`${lineOf(node.start)}: template por tratar: \`${raw}\``);
      }
      break;
    }
    default:
  }
  for (const k in node) {
    if (k === 'parent' || k === 'start' || k === 'end' || k === 'type' || k === 'range' || k === 'loc') continue;
    const v = node[k];
    if (v && typeof v === 'object') walk(v, node);
  }
}

// Verifica offsets UTF-16 com o primeiro literal acentuado
walk(ast, null);

if (/\btr\b/.test(src.replace(/import \{[^}]*\btr\b[^}]*\} from '[^']*i18n\/tr\.js';/, '')) && !src.includes("i18n/tr.js'")) {
  report.unshift('AVISO: o ficheiro já usa um identificador "tr"; confirma conflitos.');
}

const count = Object.keys(dict).length;
if (needsTrans && !/import \{[^}]*\bTrans\b[^}]*\} from 'react-i18next'/.test(src)) {
  const firstImport = ast.body.find((n) => n.type === 'ImportDeclaration');
  s.appendLeft(firstImport ? firstImport.end : 0, "\nimport { Trans } from 'react-i18next';");
}
if (count && !src.includes("i18n/tr.js'")) {
  const rel = relative(dirname(abs), resolve(root, 'src/i18n/tr.js')).replace(/^(?!\.)/, './');
  const lastImport = [...ast.body].filter((n) => n.type === 'ImportDeclaration').pop();
  const at = lastImport ? lastImport.end : 0;
  s.appendLeft(at, `${lastImport ? '\n' : ''}import { tr } from '${rel}';${lastImport ? '' : '\n'}`);
}

if (!dry && count) {
  writeFileSync(abs, s.toString());
  mkdirSync(dirname(jsonPath), { recursive: true });
  const data = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')) : {};
  let node = data;
  for (const part of prefix.split('.')) node = node[part] ||= {};
  Object.assign(node, dict);
  writeFileSync(jsonPath, `${JSON.stringify(data, null, 2)}\n`);
  if (Object.keys(brDict).length) {
    const brPath = resolve(root, `src/i18n/locales/pt-BR/${ns}.json`);
    const br = existsSync(brPath) ? JSON.parse(readFileSync(brPath, 'utf8')) : {};
    let b = br;
    for (const part of prefix.split('.')) b = b[part] ||= {};
    Object.assign(b, brDict);
    writeFileSync(brPath, `${JSON.stringify(br, null, 2)}\n`);
  }
}

console.log(`${relative(root, abs)}: ${count} textos -> ${ns}:${prefix}${dry ? ' (dry)' : ''}`);
for (const r of report) console.log(`  ${r}`);
