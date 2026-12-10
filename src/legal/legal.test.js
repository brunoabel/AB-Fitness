import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGAL_DOCS, loadLegalDocs } from './index.js';

// Mesma estrutura nos três idiomas: secções, parágrafos, itens de lista e células de tabela
const shape = (docs) =>
  Object.entries(docs).map(([path, d]) => [
    path, d.slug, d.updated,
    d.sections.map((s) => [s.id, s.blocks.map((b) => (typeof b === 'string' ? 'p' : b.ul ? b.ul.length : b.note ? 'note' : [b.table.head.length, ...b.table.rows.map((r) => r.length)]))])
  ]);

for (const locale of ['pt-BR', 'en']) {
  test(`documentos legais em ${locale} têm a mesma estrutura do original`, async () => {
    const docs = await loadLegalDocs(locale);
    assert.notEqual(docs, LEGAL_DOCS);
    assert.deepEqual(shape(docs), shape(LEGAL_DOCS));
  });
}
