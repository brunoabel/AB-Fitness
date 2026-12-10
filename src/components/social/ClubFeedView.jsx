import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, Camera, Crown, HandMetal, MessageCircle, MoreHorizontal, Trash2 } from 'lucide-react';
import { Avatar, SPRING, exerciseLabel, fmtDuration, fmtKg, timeAgo } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { SkeletonList } from '../ui/Skeleton';
import { isAthleteCeo, isAthleteVerified } from '../../utils/userVerification';
import { triggerHaptic } from '../../utils/audio';
import { formatDuration, formatPace } from '../../utils/runningService';
import { buildRoutePath } from '../../utils/routePreview';
import { tr } from '../../i18n/tr.js';

function RespectActionBar({ count, respected, athleteName, onRespect, reducedMotion }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <span className="text-[12px] text-zinc-400 tabular-nums">
        {count > 0
          ? `${count} ${count === 1 ? 'respect' : 'respects'}`
          : tr('social:feed.seOPrimeiroA')}
      </span>

      <motion.button
        type="button"
        whileTap={reducedMotion ? undefined : { scale: 0.92 }}
        transition={SPRING}
        aria-pressed={respected}
        aria-label={tr('social:feed.darRespectA', { athleteName: athleteName })}
        onClick={onRespect}
        className={`min-h-[44px] px-4 rounded-full inline-flex items-center gap-2 text-[13px] font-bold tabular-nums cursor-pointer touch-manipulation transition-colors border ${
          respected
            ? 'bg-gradient-to-b from-pro-cta to-pro-strong border-white/15 text-white shadow-[0_8px_22px_-10px_var(--color-pro-glow)]'
            : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white border-white/[0.08]'
        }`}
      >
        <motion.span
          key={respected ? 'on' : 'off'}
          initial={respected && !reducedMotion ? { scale: 0.4, rotate: -25 } : false}
          animate={{ scale: 1, rotate: respected ? 14 : 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 14 }}
          className="inline-flex"
        >
          <HandMetal className="w-4 h-4" strokeWidth={respected ? 2.1 : 1.75} aria-hidden="true" />
        </motion.span>
        <span>{tr('social:feed.respect')}</span>
        {count > 0 && <span className="font-display text-[15px] leading-none">{count}</span>}
      </motion.button>
    </div>
  );
}

function FeedPhotoEntry({ item, onRespect, onOpenChat, onModerate, onDelete, reducedMotion }) {
  const name = item.full_name || (item.username ? `@${item.username}` : tr('social:common.atleta'));
  const ceo = isAthleteCeo(item);
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <article className="py-6 first:pt-4">
      <header className="flex items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar url={item.avatar_url} name={name} size={40} />
          <div className="flex-1 min-w-0">
            <p className="text-[14px] text-white truncate flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold truncate">{name}</span>
              {isAthleteVerified(item) && <VerifiedBadge size={14} profile={item} />}
              {ceo && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover text-[9px] font-bold uppercase tracking-wider">
                  <Crown className="w-2.5 h-2.5 text-white" aria-hidden="true" />
                  {tr('social:feed.ceo')}
                </span>
              )}
            </p>
            <p className="text-[12px] text-zinc-400 mt-0.5">{timeAgo(item.created_at)}</p>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              aria-label={tr('social:feed.conversarCom', { name: name })}
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer touch-manipulation transition-colors shrink-0"
            >
              <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {onModerate && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onModerate();
              }}
              aria-label={tr('social:feed.denunciarOuBloquear', { name: name })}
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-zinc-500 hover:text-white cursor-pointer touch-manipulation transition-colors shrink-0"
            >
              <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {onDelete && (
            confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="min-h-[44px] px-3 rounded-full border border-white/[0.12] text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  {tr('social:feed.cancelar')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    setConfirmDelete(false);
                    onDelete();
                  }}
                  className="min-h-[44px] px-3.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-bold cursor-pointer"
                >
                  {tr('social:feed.apagarPublicacao')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setConfirmDelete(true);
                }}
                aria-label={tr('social:feed.apagarPublicacao')}
                title={tr('social:feed.apagarPublicacao')}
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-rose-500/15 flex items-center justify-center text-zinc-500 hover:text-rose-300 cursor-pointer touch-manipulation transition-colors shrink-0"
              >
                <Trash2 className="w-[17px] h-[17px]" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )
          )}
        </div>
      </header>

      {item.image_url && (
        <div className="relative aspect-[4/5] sm:aspect-[4/3] max-h-[540px] w-full rounded-2xl overflow-hidden bg-zinc-950">
          <img
            src={item.image_url}
            alt={item.caption || tr('social:feed.fotoDoAtleta')}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {item.caption && (
        <p className="mt-3.5 text-[14px] text-zinc-200 leading-relaxed">
          <span className="font-semibold text-white mr-1.5">{name}</span>
          {item.caption}
        </p>
      )}

      <RespectActionBar
        count={item.respect_count || 0}
        respected={Boolean(item.respected_by_me)}
        athleteName={name}
        onRespect={onRespect}
        reducedMotion={reducedMotion}
      />
    </article>
  );
}

function FeedActivityHeader({ item, name, verb, onOpenChat, onModerate }) {
  return (
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar url={item.avatar_url} name={name} size={40} />
          <div className="flex-1 min-w-0">
            <p className="text-[14px] text-white truncate flex items-center gap-1.5">
              <span className="font-semibold truncate">{name}</span>
              {isAthleteVerified(item) && <VerifiedBadge size={14} profile={item} />}
              <span className="text-zinc-400 shrink-0">{verb}</span>
            </p>
            <p className="text-[12px] text-zinc-400 mt-0.5">{timeAgo(item.completed_at)}</p>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              aria-label={tr('social:feed.conversarCom', { name: name })}
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer touch-manipulation transition-colors shrink-0"
            >
              <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {onModerate && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                onModerate();
              }}
              aria-label={tr('social:feed.denunciarOuBloquear', { name: name })}
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-full hover:bg-white/[0.06] flex items-center justify-center text-zinc-500 hover:text-white cursor-pointer touch-manipulation transition-colors shrink-0"
            >
              <MoreHorizontal className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
  );
}

/** Percurso do amigo desenhado em linha branca, sem mapa base: só a forma, já sem as pontas (privacidade). */
function RouteSketch({ route }) {
  const d = useMemo(() => buildRoutePath(route, 100, 56, 4), [route]);
  if (!d) return null;
  return (
    <div className="mt-4 rounded-2xl bg-surface-2 border border-white/[0.06] overflow-hidden">
      <svg viewBox="0 0 100 56" className="w-full h-auto block" role="img" aria-label={tr('social:feed.formaDoPercurso')}>
        <path d={d} fill="none" stroke="currentColor" className="text-white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function FeedRunEntry({ item, onRespect, onOpenChat, onModerate, reducedMotion }) {
  const name = item.full_name || (item.username ? `@${item.username}` : tr('social:common.atleta'));
  const km = Number(item.distance_km) || 0;

  return (
    <article className="py-6 first:pt-4">
      <FeedActivityHeader item={item} name={name} verb={tr('system:feed.ran')} onOpenChat={onOpenChat} onModerate={onModerate} />

      <div className="mt-3.5 flex items-baseline gap-1.5">
        <span className="font-display text-[44px] leading-none font-bold tracking-[-0.03em] text-white tabular-nums">
          {km.toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
        <span className="text-[15px] font-medium text-zinc-400">{tr('social:feed.km')}</span>
      </div>

      <dl className="mt-3.5 flex items-center gap-6">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">{tr('social:feed.ritmo')}</dt>
          <dd className="mt-1 font-display text-[19px] leading-none font-semibold tracking-[-0.02em] text-white tabular-nums">
            {formatPace(Number(item.avg_pace_seconds) || (km > 0 ? item.duration_seconds / km : 0))}
          </dd>
        </div>
        <div className="w-px h-8 bg-white/[0.08]" aria-hidden="true" />
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">{tr('social:feed.tempo')}</dt>
          <dd className="mt-1 font-display text-[19px] leading-none font-semibold tracking-[-0.02em] text-white tabular-nums">
            {formatDuration(item.duration_seconds)}
          </dd>
        </div>
        {Number(item.elevation_gain_m) > 0 && (
          <>
            <div className="w-px h-8 bg-white/[0.08]" aria-hidden="true" />
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">{tr('social:feed.subida')}</dt>
              <dd className="mt-1 font-display text-[19px] leading-none font-semibold tracking-[-0.02em] text-white tabular-nums">
                {Math.round(item.elevation_gain_m)} m
              </dd>
            </div>
          </>
        )}
      </dl>

      <RouteSketch route={item.route} />

      <RespectActionBar
        count={item.respect_count || 0}
        respected={Boolean(item.respected_by_me)}
        athleteName={name}
        onRespect={onRespect}
        reducedMotion={reducedMotion}
      />
    </article>
  );
}

function FeedWorkoutEntry({ item, onRespect, onOpenChat, onModerate, reducedMotion }) {
  const name = item.full_name || (item.username ? `@${item.username}` : tr('social:common.atleta'));

  return (
    <article className="py-6 first:pt-4">
      <FeedActivityHeader item={item} name={name} verb={tr('system:feed.trained')} onOpenChat={onOpenChat} onModerate={onModerate} />

      <h3 className="mt-3.5 font-heading text-[21px] font-bold tracking-tight text-white">
        {item.workout_title || tr('social:feed.sessaoDeTreino')}
      </h3>

      <dl className="mt-3.5 flex items-center gap-6">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            {tr('social:feed.duracao')}
          </dt>
          <dd className="mt-1 font-display text-[23px] leading-none font-semibold tracking-[-0.02em] text-white tabular-nums">
            {fmtDuration(item.duration_seconds)}
          </dd>
        </div>

        <div className="w-px h-8 bg-white/[0.08]" aria-hidden="true" />

        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-400">
            {tr('social:feed.volume')}
          </dt>
          <dd className="mt-1 font-display text-[23px] leading-none font-semibold tracking-[-0.02em] text-white tabular-nums">
            {fmtKg(item.volume_kg)}
          </dd>
        </div>
      </dl>

      {item.top_exercises?.length > 0 && (
        <p className="mt-3 text-[13px] text-zinc-400 leading-relaxed">
          {item.top_exercises.map(exerciseLabel).join(' · ')}
        </p>
      )}

      <RespectActionBar
        count={item.respect_count || 0}
        respected={Boolean(item.respected_by_me)}
        athleteName={name}
        onRespect={onRespect}
        reducedMotion={reducedMotion}
      />
    </article>
  );
}

/** Feed editorial do Clube: fotos cinematográficas e sessões em diário aberto sem caixas. */
export default function ClubFeedView({
  loaded,
  feed,
  currentUserId,
  onNewPost,
  onRespect,
  onOpenChat,
  onModerate,
  onDeletePost
}) {
  const reducedMotion = useReducedMotion();

  return (
    <div>
      {!loaded ? (
        <div className="pt-2">
          <SkeletonList rows={3} label={tr('social:feed.aCarregarAtividadeDo')} />
        </div>
      ) : feed.length === 0 ? (
        <div className="py-14 px-4 text-center">
          <span className="mx-auto w-12 h-12 rounded-full bg-white/[0.05] flex items-center justify-center text-zinc-400">
            <Activity className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-heading text-[18px] font-bold text-white">
            {tr('social:feed.oFeedDoClube')}
          </h3>
          <p className="mt-1.5 text-[14px] text-zinc-400 max-w-xs mx-auto">
            {tr('social:feed.concluiUmTreinoPartilha')}
          </p>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              onNewPost();
            }}
            className="mt-5 min-h-[44px] px-5 rounded-full bg-white text-black text-[13px] font-bold inline-flex items-center gap-2 hover:bg-zinc-200 transition-colors cursor-pointer touch-manipulation"
          >
            <Camera className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            {tr('social:feed.publicarPrimeiraFoto')}
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.07]">
          {feed.map((item) => {
            const friendId = item._type === 'photo' ? item.user_id : item.friend_id;
            const canChat = Boolean(friendId && friendId !== currentUserId);
            const openChat = canChat
              ? () => {
                  triggerHaptic(10);
                  onOpenChat({
                    friend_id: friendId,
                    full_name: item.full_name,
                    username: item.username,
                    avatar_url: item.avatar_url
                  });
                }
              : null;

            return item._type === 'photo' ? (
              <FeedPhotoEntry
                key={item.id}
                item={item}
                onRespect={() => onRespect(item)}
                onOpenChat={openChat}
                onModerate={canChat && onModerate ? () => onModerate({ item, friendId }) : null}
                onDelete={item.user_id === currentUserId && onDeletePost ? () => onDeletePost(item) : null}
                reducedMotion={reducedMotion}
              />
            ) : item._type === 'run' ? (
              <FeedRunEntry
                key={`run-${item.run_id}`}
                item={item}
                onRespect={() => onRespect(item)}
                onOpenChat={openChat}
                onModerate={canChat && onModerate ? () => onModerate({ item, friendId }) : null}
                reducedMotion={reducedMotion}
              />
            ) : (
              <FeedWorkoutEntry
                key={item.session_id}
                item={item}
                onRespect={() => onRespect(item)}
                onOpenChat={openChat}
                onModerate={canChat && onModerate ? () => onModerate({ item, friendId }) : null}
                reducedMotion={reducedMotion}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
