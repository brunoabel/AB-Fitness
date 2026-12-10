import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { firstUnreadId, isPending, mergeServerMessages, optimisticMessage, prepareOutgoing, quickReplyKeys, upsertMessage, videoHost } from './trainerChat.js';

const PT = 'pt';
const ATL = 'atl';
const m = (id, sender_id, extra = {}) => ({ id, sender_id, body: `msg ${id}`, read_at: null, created_at: '2026-12-10T10:00:00Z', ...extra });

describe('conversa PT-atleta', () => {
  it('respostas rápidas diferentes para PT e atleta', () => {
    assert.notDeepEqual(quickReplyKeys(true), quickReplyKeys(false));
    assert.ok(quickReplyKeys(true).every((k) => k.startsWith('trainer:chat.qr')));
  });

  it('mensagem otimista fica marcada como por enviar', () => {
    const t = optimisticMessage({ trainerId: PT, athleteId: ATL, senderId: PT, body: 'Olá', now: 1 });
    assert.ok(isPending(t));
    assert.equal(t.video_url, null);
    assert.ok(!isPending(m('1', PT)));
  });

  it('a sincronização mantém as mensagens a enviar e não redesenha sem mudanças', () => {
    const prev = [m('1', PT), m('2', ATL)];
    assert.equal(mergeServerMessages(prev, [m('1', PT), m('2', ATL)]), prev);
    const temp = optimisticMessage({ trainerId: PT, athleteId: ATL, senderId: PT, body: 'x', now: 5 });
    const merged = mergeServerMessages([...prev, temp], [...prev, m('3', ATL)]);
    assert.deepEqual(merged.map((x) => x.id), ['1', '2', '3', temp.id]);
    // Uma leitura nova conta como mudança, para o "Visto" aparecer
    const read = mergeServerMessages(prev, [m('1', PT, { read_at: 'x' }), m('2', ATL)]);
    assert.notEqual(read, prev);
  });

  it('o Realtime junta mensagens novas e atualiza leituras sem duplicar', () => {
    const prev = [m('1', PT)];
    assert.equal(upsertMessage(prev, m('1', PT)), prev);
    assert.equal(upsertMessage(prev, m('2', ATL)).length, 2);
    assert.equal(upsertMessage(prev, m('1', PT, { read_at: 'agora' }))[0].read_at, 'agora');
    assert.equal(upsertMessage(prev, null), prev);
  });

  it('a primeira por ler é a mais antiga do outro sem leitura', () => {
    const list = [m('1', ATL, { read_at: 'x' }), m('2', PT), m('3', ATL), m('4', ATL)];
    assert.equal(firstUnreadId(list, PT), '3');
    assert.equal(firstUnreadId(list, ATL), '2');
    assert.equal(firstUnreadId([], PT), null);
  });

  it('o domínio do vídeo aparece sem www e links inválidos ficam vazios', () => {
    assert.equal(videoHost('https://www.youtube.com/watch?v=abc'), 'youtube.com');
    assert.equal(videoHost('javascript:alert(1)'), '');
    assert.equal(videoHost(null), '');
  });

  it('valida o envio: vazio, link inválido e vídeo sem texto', () => {
    assert.deepEqual(prepareOutgoing('  ', '', 'Vídeo'), { error: 'empty' });
    assert.deepEqual(prepareOutgoing('Olá', 'ftp://x', 'Vídeo'), { error: 'video' });
    assert.deepEqual(prepareOutgoing(' Olá ', '', 'Vídeo'), { body: 'Olá', videoUrl: null });
    assert.deepEqual(prepareOutgoing('', 'https://youtu.be/x', 'Vídeo da técnica'), { body: 'Vídeo da técnica', videoUrl: 'https://youtu.be/x' });
    assert.deepEqual(prepareOutgoing('Olha', 'www.youtube.com/watch?v=1', 'V'), { body: 'Olha', videoUrl: 'https://www.youtube.com/watch?v=1' });
    assert.deepEqual(prepareOutgoing('Olha', 'nao e um link', 'V'), { error: 'video' });
    assert.deepEqual(prepareOutgoing('Olha', 'javascript:alert(1)', 'V'), { error: 'video' });
  });
});
