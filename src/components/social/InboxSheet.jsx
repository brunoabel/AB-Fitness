import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import { Avatar, Sheet } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { isAthleteVerified } from '../../utils/userVerification';
import { inboxTime } from '../../utils/chatThread';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/**
 * Caixa de entrada das conversas diretas (padrão Instagram/WhatsApp): amigos para começar uma conversa em cima,
 * conversas por ordem da mais recente, por ler a negrito com contador safira.
 * `conversations`: buildConversations(). `friends`: amizades aceites.
 */
export default function InboxSheet({ conversations, friends, onOpenChat, onClose, onAddFriends }) {
  const talkedTo = useMemo(() => new Set(conversations.map((c) => c.friend.friend_id)), [conversations]);
  const starters = useMemo(() => friends.filter((f) => !talkedTo.has(f.friend_id)), [friends, talkedTo]);
  const open = (friend) => {
    triggerHaptic(8);
    onOpenChat(friend);
  };

  return (
    <Sheet title={tr('social:inbox.mensagens')} onClose={onClose}>
      {friends.length === 0 ? (
        <div className="py-12 text-center">
          <span className="mx-auto w-14 h-14 rounded-full bg-pro/15 flex items-center justify-center text-pro">
            <MessageCircle className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p className="mt-4 font-heading text-[18px] font-bold text-white">{tr('social:inbox.aindaSemAmigosPara')}</p>
          <p className="mt-1 text-[13px] text-zinc-400">{tr('social:inbox.adicionaOTeuParceiro')}</p>
          <button type="button" onClick={onAddFriends} className="mt-5 min-h-[46px] px-5 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong text-white text-[14px] font-bold cursor-pointer">
            {tr('social:inbox.adicionarAmigos')}
          </button>
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          {starters.length > 0 && (
            <section aria-label={tr('social:inbox.comecarUmaConversa')}>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{tr('social:inbox.comecaUmaConversa')}</h3>
              <div className="mt-2 -mx-5 px-5 flex gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {starters.map((f) => {
                  const name = (f.full_name || f.username || tr('social:common.atleta')).trim().split(/\s+/)[0];
                  return (
                    <motion.button key={f.friend_id} type="button" whileTap={{ scale: 0.94 }} onClick={() => open(f)} className="shrink-0 w-[60px] flex flex-col items-center gap-1.5 cursor-pointer">
                      <Avatar url={f.avatar_url} name={f.full_name || f.username} size={52} />
                      <span className="text-[11px] font-medium text-zinc-300 truncate max-w-full">{name}</span>
                    </motion.button>
                  );
                })}
              </div>
            </section>
          )}

          {conversations.length > 0 ? (
            <ul aria-label={tr('social:inbox.conversas')} className="-mx-2">
              {conversations.map(({ friend, last, mine, unread }) => {
                const name = friend.full_name || (friend.username ? `@${friend.username}` : tr('social:common.atleta'));
                return (
                  <li key={friend.friend_id}>
                    <button type="button" onClick={() => open(friend)} className="w-full min-h-[64px] px-2 py-2 rounded-2xl flex items-center gap-3 text-left hover:bg-white/[0.04] active:bg-white/[0.06] cursor-pointer">
                      <Avatar url={friend.avatar_url} name={name} size={50} />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span className={`truncate text-[15px] ${unread ? 'font-bold text-white' : 'font-semibold text-zinc-100'}`}>{name}</span>
                          {isAthleteVerified(friend) && <VerifiedBadge size={13} profile={friend} />}
                        </span>
                        <span className={`block truncate text-[13px] mt-0.5 ${unread ? 'text-white font-medium' : 'text-zinc-400'}`}>
                          {mine ? tr('social:inbox.tu') : ''}
                          {last.content}
                        </span>
                      </span>
                      <span className="shrink-0 flex flex-col items-end gap-1.5">
                        <span className={`text-[11px] tabular-nums ${unread ? 'text-pro font-semibold' : 'text-zinc-500'}`}>{inboxTime(last.created_at)}</span>
                        {unread > 0 ? (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-pro text-white text-[11px] font-bold tabular-nums inline-flex items-center justify-center">
                            {unread > 9 ? '9+' : unread}
                          </span>
                        ) : (
                          <span className="h-5" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-6 text-center text-[13px] text-zinc-400">{tr('social:inbox.aindaNaoTensConversas')}</p>
          )}
        </div>
      )}
    </Sheet>
  );
}
