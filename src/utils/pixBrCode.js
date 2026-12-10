/**
 * Pix "copia e cola" e QR (BR Code estático do Banco Central, formato EMV-MPM).
 * O dinheiro vai direto do banco do aluno para a chave do PT: a AB Fitness não intermedeia.
 */

import { currentLocale } from '../i18n/tr.js';

export const PIX_KEY_TYPES = ['cpf', 'cnpj', 'phone', 'email', 'evp'];

const onlyDigits = (s) => String(s || '').replace(/\D/g, '');

function cpfIsValid(digits) {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const calc = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(digits[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
}

/**
 * Normaliza a chave Pix para o formato do DICT. Devolve { key } ou { error }.
 * CNPJ aceita o formato alfanumérico (12 caracteres + 2 dígitos verificadores).
 */
export function normalizePixKey(type, raw) {
  const value = String(raw || '').trim();
  if (!value) return { error: 'Informe a chave Pix.' };
  switch (type) {
    case 'cpf': {
      const d = onlyDigits(value);
      return cpfIsValid(d) ? { key: d } : { error: 'CPF inválido.' };
    }
    case 'cnpj': {
      const c = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      return /^[A-Z0-9]{12}\d{2}$/.test(c) && !/^(\d)\1{13}$/.test(c) ? { key: c } : { error: 'CNPJ inválido.' };
    }
    case 'phone': {
      let d = onlyDigits(value);
      if (d.length === 12 || d.length === 13) {
        if (!d.startsWith('55')) return { error: 'Telefone precisa ser do Brasil (+55).' };
        d = d.slice(2);
      }
      return /^[1-9]{2}9?\d{8}$/.test(d) ? { key: `+55${d}` } : { error: 'Telefone inválido. Use DDD + número.' };
    }
    case 'email': {
      const e = value.toLowerCase();
      return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e) && e.length <= 77
        ? { key: e }
        : { error: 'E-mail inválido.' };
    }
    case 'evp': {
      const k = value.toLowerCase();
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k)
        ? { key: k }
        : { error: 'Chave aleatória inválida.' };
    }
    default:
      return { error: 'Tipo de chave inválido.' };
  }
}

/** Nome e cidade do recebedor: sem acentos, só letras, números e espaço, no limite do BR Code. */
export function normalizeMerchantText(raw, max) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/** CRC16-CCITT (polinómio 0x1021, início 0xFFFF), em 4 dígitos hexadecimais maiúsculos. */
export function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

/**
 * Monta o código Pix copia e cola. A chave tem de vir já normalizada (normalizePixKey).
 * Sem valor (amountCents vazio), o aluno digita o valor no banco.
 */
export function buildPixPayload({ pixKey, receiverName, receiverCity, amountCents = null, txid = '' }) {
  const name = normalizeMerchantText(receiverName, 25);
  const city = normalizeMerchantText(receiverCity, 15);
  if (!pixKey || !name || !city) throw new Error('Chave, nome e cidade do recebedor são obrigatórios.');
  const cleanTxid = String(txid || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';

  let payload =
    tlv('00', '01') +
    tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', pixKey)) +
    tlv('52', '0000') +
    tlv('53', '986');
  const cents = Number(amountCents);
  if (Number.isFinite(cents) && cents > 0) payload += tlv('54', (Math.round(cents) / 100).toFixed(2));
  payload += tlv('58', 'BR') + tlv('59', name) + tlv('60', city) + tlv('62', tlv('05', cleanTxid)) + '6304';
  return payload + crc16(payload);
}

const MONTHS_BR = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "dezembro de 2026" (ou "December 2026" em inglês) a partir de uma data `YYYY-MM-DD`. */
export function formatReferenceMonth(isoDate, locale = currentLocale()) {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})/);
  if (!m) return '';
  if (locale === 'en') {
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  return `${MONTHS_BR[Number(m[2]) - 1]} de ${m[1]}`;
}

/** Mensagem de WhatsApp do PT com o Pix copia e cola (Pix só existe em BRL, por isso o texto é PT-BR). */
export function buildPixChargeWhatsAppUrl({ athleteName = '', amountLabel = '', referenceMonth = '', payload = '' } = {}) {
  const firstName = String(athleteName || '').trim().split(/\s+/)[0] || '';
  const greeting = firstName ? `Oi ${firstName}!` : 'Oi!';
  const month = formatReferenceMonth(referenceMonth, 'pt-BR');
  const what = `a mensalidade${month ? ` de ${month}` : ''}${amountLabel ? ` (${amountLabel})` : ''}`;
  const msg = `${greeting} Segue o Pix para ${what}. É só copiar o código abaixo e colar no app do seu banco, em Pix copia e cola. Ele também está no AB Fitness.\n\n${payload}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
