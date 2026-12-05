import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildThread, buildConversations, dayLabel, lastSeenMineId, inboxTime } from './chatThread.js';

const ME = 'me';
const ANA = 'ana';
const now = new Date('2026-12-05T18:00:00');
const at = (s) => new Date(s).toISOString();

describe('conversas diretas', () => {
  it('rótulos de dia', () => {
    assert.equal(dayLabel(at('2026-12-05T09:00:00'), now), 'Hoje');
    assert.equal(dayLabel(at('2026-12-04T23:00:00'), now), 'Ontem');
    assert.match(dayLabel(at('2026-11-20T10:00:00'), now), /20 de novembro/);
  });

  it('agrupa bolhas seguidas do mesmo remetente e separa por dia', () => {
    const msgs = [
      { id: 1, sender_id: ANA, created_at: at('2026-12-04T10:00:00') },
      { id: 2, sender_id: ME, created_at: at('2026-12-05T10:00:00') },
      { id: 3, sender_id: ME, created_at: at('2026-12-05T10:02:00') },
      { id: 4, sender_id: ME, created_at: at('2026-12-05T10:30:00') },
      { id: 5, sender_id: ANA, created_at: at('2026-12-05T10:31:00') }
    ];
    const t = buildThread(msgs, ME, now);
    assert.deepEqual(t.filter((x) => x.type === 'day').map((x) => x.label), ['Ontem', 'Hoje']);
    const m = Object.fromEntries(t.filter((x) => x.type === 'msg').map((x) => [x.msg.id, x]));
    assert.equal(m[2].first && !m[2].last, true);
    assert.equal(!m[3].first && m[3].last, true);
    assert.equal(m[4].first && m[4].last, true);
    assert.equal(m[5].mine, false);
  });

  it('"Visto" só na última minha lida, e só se o amigo não respondeu depois', () => {
    const msgs = [
      { id: 1, sender_id: ME, read_at: 'x', created_at: at('2026-12-05T10:00:00') },
      { id: 2, sender_id: ME, read_at: null, created_at: at('2026-12-05T10:01:00') }
    ];
    assert.equal(lastSeenMineId(msgs, ME), 1);
    assert.equal(lastSeenMineId([...msgs, { id: 3, sender_id: ANA, created_at: at('2026-12-05T10:05:00') }], ME), null);
  });

  it('caixa de entrada: uma linha por amigo, por ler e ordem', () => {
    const friends = [{ friend_id: ANA, full_name: 'Ana' }, { friend_id: 'rui', full_name: 'Rui' }];
    const msgs = [
      { id: 1, sender_id: ANA, receiver_id: ME, read_at: null, created_at: at('2026-12-05T10:00:00') },
      { id: 2, sender_id: ANA, receiver_id: ME, read_at: null, created_at: at('2026-12-05T09:00:00') },
      { id: 3, sender_id: ME, receiver_id: 'rui', created_at: at('2026-12-05T11:00:00') },
      { id: 4, sender_id: 'estranho', receiver_id: ME, created_at: at('2026-12-05T12:00:00') }
    ];
    const rows = buildConversations(msgs, ME, friends);
    assert.deepEqual(rows.map((r) => r.friend.full_name), ['Rui', 'Ana']);
    assert.equal(rows[1].unread, 2);
    assert.equal(rows[0].mine, true);
    assert.equal(inboxTime(at('2026-12-04T10:00:00'), now), 'Ontem');
  });
});
