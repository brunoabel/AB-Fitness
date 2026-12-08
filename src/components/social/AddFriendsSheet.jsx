import React, { useEffect, useState } from 'react';
import { Trans } from 'react-i18next';
import { motion } from 'motion/react';
import { Check, Clock3, Loader2, Search, Share2, Ticket, UserPlus, X } from 'lucide-react';
import { Avatar, Sheet } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { SkeletonList } from '../ui/Skeleton';
import { isAthleteVerified } from '../../utils/userVerification';
import { searchAthletes } from '../../services/socialService';
import { joinPrivateChallenge } from '../../services/privateChallengeService';
import { withoutBlocked } from '../../services/moderationService';
import { triggerHaptic } from '../../utils/audio';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';

function ResultRow({ r, onAdd, onAccept }) {
  let action;
  if (r.friendship_status === 'accepted') {
    action = (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-zinc-400">
        <Check className="w-4 h-4 text-emerald-400" strokeWidth={2} aria-hidden="true" />
        {tr('social:friends.amigos')}
      </span>
    );
  } else if (r.friendship_status === 'pending' && r.i_requested) {
    action = (
      <span className="inline-flex items-center gap-1 text-[13px] text-zinc-400">
        <Clock3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        {tr('social:friends.enviado')}
      </span>
    );
  } else {
    const accept = r.friendship_status === 'pending';
    action = (
      <motion.button
        type="button"
        whileTap={{ scale: 0.95 }}
        onClick={accept ? onAccept : onAdd}
        className="min-h-[40px] px-4 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
      >
        {!accept && <UserPlus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />}
        {accept ? tr('social:friends.aceitar') : tr('social:friends.adicionar')}
      </motion.button>
    );
  }
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar url={r.avatar_url} name={r.full_name || r.username} size={44} />
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-semibold text-white truncate flex items-center gap-1.5">
          <span className="truncate">{r.full_name || `@${r.username}`}</span>
          {isAthleteVerified(r) && <VerifiedBadge size={14} profile={r} />}
        </p>
        <p className="text-[12px] text-zinc-400 truncate mt-0.5">
          {r.username ? `@${r.username}` : tr('social:friends.semUsername')}
          {r.athlete_tag ? ` · ${r.athlete_tag}` : ''}
        </p>
      </div>
      {action}
    </li>
  );
}

/**
 * Tudo o que traz gente para o teu círculo, num só sítio (padrão Strava/Instagram): partilhar o convite,
 * procurar por @username e entrar num desafio privado com código.
 */
export default function AddFriendsSheet({ profile, onShare, onAdd, onAccept, onJoinedChallenge, onGoToProfile, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ q: '', items: [], error: '' });
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const { data, error } = await searchAthletes(q);
        if (!alive) return;
        setResults(error ? { q, items: [], error: friendlyError(error, tr('social:friends.naoFoiPossivelPesquisar')) } : { q, items: withoutBlocked(data || [], (a) => a.id), error: '' });
      } catch (err) {
        if (alive) setResults({ q, items: [], error: friendlyError(err, tr('social:friends.naoFoiPossivelPesquisar')) });
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  const markRow = (id, patch) => setResults((s) => ({ ...s, items: s.items.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  const join = async () => {
    triggerHaptic(10);
    setJoining(true);
    setJoinError('');
    const res = await joinPrivateChallenge(code.trim());
    setJoining(false);
    if (res.error) {
      setJoinError(friendlyError(res.error, tr('social:friends.codigoInvalidoOuDesafio')));
      return;
    }
    triggerHaptic([10, 30, 10]);
    onJoinedChallenge?.();
  };

  return (
    <Sheet title={tr('social:friends.adicionarAmigos')} onClose={onClose}>
      <div className="space-y-7 pt-1">
        {/* 1. Convite: o caminho mais rápido, por isso em cima e em safira */}
        <section aria-label={tr('social:friends.convidar')}>
          {profile?.username ? (
            <>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={onShare}
                className="w-full min-h-[54px] rounded-full bg-gradient-to-b from-pro-cta to-pro-strong text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 shadow-[0_14px_36px_-14px_var(--color-pro-glow)] cursor-pointer"
              >
                <Share2 className="w-[18px] h-[18px]" strokeWidth={2.2} aria-hidden="true" />
                {tr('social:friends.partilharOMeuConvite')}
              </motion.button>
              <p className="mt-2 text-center text-[12px] text-zinc-400">
                <Trans i18nKey="social:friends.quemAbrirOLink" values={{ username: profile.username }} components={{ c0: <span className="text-zinc-300" /> }} />
              </p>
            </>
          ) : (
            <div className="rounded-2xl border border-pro/30 bg-pro/[0.08] px-4 py-3.5">
              <p className="text-[14px] font-semibold text-white">{tr('social:friends.criaOTeuUsername')}</p>
              <p className="mt-0.5 text-[12px] text-zinc-400">{tr('social:friends.eOTeuLink')}</p>
              <button type="button" onClick={onGoToProfile} className="mt-2 min-h-[40px] text-[13px] font-bold text-pro cursor-pointer">
                {tr('social:friends.definirNoPerfil')}
              </button>
            </div>
          )}
        </section>

        {/* 2. Procurar */}
        <section aria-label={tr('social:friends.procurarAtletas')}>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{tr('social:friends.procurar')}</h3>
          <div className="mt-2 relative flex items-center rounded-full bg-white/[0.05] border border-white/[0.08] focus-within:border-pro/50 transition-colors">
            <Search className="ml-4 w-[17px] h-[17px] text-zinc-400 shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <label htmlFor="add-search" className="sr-only">{tr('social:friends.procurarAtletas')}</label>
            <input
              id="add-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr('social:friends.usernameOuNome')}
              autoCapitalize="none"
              autoCorrect="off"
              className="w-full min-h-[48px] pl-3 pr-10 bg-transparent text-base text-white placeholder:text-zinc-500 focus:outline-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label={tr('social:friends.limparPesquisa')} className="absolute right-1.5 w-10 h-10 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {q.length >= 2 && (
            <div className="mt-1">
              {results.q !== q ? (
                <SkeletonList rows={2} className="py-2" label={tr('social:friends.aProcurarAtletas')} />
              ) : results.error ? (
                <p role="alert" className="py-3 text-[13px] text-rose-300">{results.error}</p>
              ) : results.items.length === 0 ? (
                <p className="py-3 text-[13px] text-zinc-400">{tr('social:friends.ninguemComEsseNome')}</p>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {results.items.map((r) => (
                    <ResultRow
                      key={r.id}
                      r={r}
                      onAdd={async () => {
                        markRow(r.id, { friendship_status: 'pending', i_requested: true });
                        await onAdd(r);
                      }}
                      onAccept={async () => {
                        markRow(r.id, { friendship_status: 'accepted' });
                        await onAccept(r);
                      }}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* 3. Código de desafio privado */}
        <section aria-label={tr('social:friends.entrarNumDesafio')}>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{tr('social:friends.recebesteUmCodigo')}</h3>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 relative flex items-center rounded-full bg-white/[0.05] border border-white/[0.08] focus-within:border-pro/50 transition-colors">
              <Ticket className="ml-4 w-[17px] h-[17px] text-zinc-400 shrink-0" strokeWidth={1.9} aria-hidden="true" />
              <label htmlFor="add-code" className="sr-only">{tr('social:friends.codigoDoDesafio')}</label>
              <input
                id="add-code"
                value={code}
                maxLength={8}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                autoCapitalize="characters"
                autoCorrect="off"
                placeholder={tr('social:friends.codigoDoDesafio')}
                className="w-full min-h-[48px] pl-3 pr-4 bg-transparent text-base text-white tracking-[0.18em] placeholder:tracking-normal placeholder:text-zinc-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={join}
              disabled={code.trim().length < 6 || joining}
              className="shrink-0 min-h-[48px] px-5 rounded-full bg-white/[0.08] border border-white/[0.10] text-white text-[14px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {joining && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {tr('social:friends.entrar')}
            </button>
          </div>
          {joinError && <p role="alert" className="mt-2 text-[13px] text-rose-300">{joinError}</p>}
        </section>
      </div>
    </Sheet>
  );
}
