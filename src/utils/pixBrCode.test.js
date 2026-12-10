import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPixChargeWhatsAppUrl,
  buildPixPayload,
  crc16,
  formatReferenceMonth,
  normalizeMerchantText,
  normalizePixKey
} from './pixBrCode.js';

test('crc16 usa CRC-16/CCITT-FALSE (valor de verificação 29B1)', () => {
  assert.equal(crc16('123456789'), '29B1');
});

test('payload igual ao exemplo do manual do BR Code do Banco Central', () => {
  const payload = buildPixPayload({
    pixKey: '123e4567-e12b-12d1-a456-426655440000',
    receiverName: 'Fulano de Tal',
    receiverCity: 'BRASILIA'
  });
  assert.equal(
    payload,
    '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D'
  );
});

test('payload com valor e txid inclui os campos 54 e 62-05 e um CRC válido', () => {
  const payload = buildPixPayload({
    pixKey: '+5511987654321',
    receiverName: 'João Conceição da Silva Júnior Neto',
    receiverCity: 'São Paulo',
    amountCents: 15000,
    txid: 'AB-12345'
  });
  assert.match(payload, /5406150\.00/);
  assert.match(payload, /5925Joao Conceicao da Silva J/);
  assert.match(payload, /6009Sao Paulo/);
  assert.match(payload, /62110507AB12345/);
  const body = payload.slice(0, -4);
  assert.equal(payload.slice(-4), crc16(body));
});

test('sem valor, o campo 54 fica de fora', () => {
  const payload = buildPixPayload({ pixKey: 'a@b.co', receiverName: 'Ana', receiverCity: 'Rio' });
  assert.ok(payload.includes('5303986' + '5802BR'));
});

test('falta de nome ou cidade é erro', () => {
  assert.throws(() => buildPixPayload({ pixKey: 'a@b.co', receiverName: '', receiverCity: 'Rio' }));
});

test('normalizePixKey: CPF com dígito verificador', () => {
  assert.deepEqual(normalizePixKey('cpf', '529.982.247-25'), { key: '52998224725' });
  assert.ok(normalizePixKey('cpf', '529.982.247-26').error);
  assert.ok(normalizePixKey('cpf', '111.111.111-11').error);
});

test('normalizePixKey: CNPJ numérico e alfanumérico', () => {
  assert.deepEqual(normalizePixKey('cnpj', '11.222.333/0001-81'), { key: '11222333000181' });
  assert.deepEqual(normalizePixKey('cnpj', '12.ABC.345/01DE-35'), { key: '12ABC34501DE35' });
  assert.ok(normalizePixKey('cnpj', '123').error);
});

test('normalizePixKey: telefone sempre em +55 com DDD', () => {
  assert.deepEqual(normalizePixKey('phone', '(11) 98765-4321'), { key: '+5511987654321' });
  assert.deepEqual(normalizePixKey('phone', '+55 21 3456-7890'), { key: '+552134567890' });
  assert.ok(normalizePixKey('phone', '+351 912 345 678').error);
  assert.ok(normalizePixKey('phone', '987654321').error);
});

test('normalizePixKey: e-mail e chave aleatória', () => {
  assert.deepEqual(normalizePixKey('email', ' Rafa.PT@Gmail.com '), { key: 'rafa.pt@gmail.com' });
  assert.ok(normalizePixKey('email', 'rafa@').error);
  assert.deepEqual(
    normalizePixKey('evp', '123E4567-E12B-12D1-A456-426655440000'),
    { key: '123e4567-e12b-12d1-a456-426655440000' }
  );
  assert.ok(normalizePixKey('evp', '1234').error);
  assert.ok(normalizePixKey('iban', 'x').error);
});

test('normalizeMerchantText tira acentos e símbolos e respeita o limite', () => {
  assert.equal(normalizeMerchantText('  Florianópolis!! ', 15), 'Florianopolis');
  assert.equal(normalizeMerchantText('Rafael Souza Personal Trainer', 25), 'Rafael Souza Personal Tra');
});

test('formatReferenceMonth e mensagem de WhatsApp com o código', () => {
  assert.equal(formatReferenceMonth('2026-12-01'), 'dezembro de 2026');
  assert.equal(formatReferenceMonth('2026-12-01', 'en'), 'December 2026');
  const url = buildPixChargeWhatsAppUrl({
    athleteName: 'Ana Lima',
    amountLabel: 'R$ 150',
    referenceMonth: '2026-12-01',
    payload: '000201XYZ'
  });
  const text = decodeURIComponent(url.split('text=')[1]);
  assert.match(text, /^Oi Ana!/);
  assert.match(text, /mensalidade de dezembro de 2026 \(R\$ 150\)/);
  assert.ok(text.endsWith('000201XYZ'));
});
