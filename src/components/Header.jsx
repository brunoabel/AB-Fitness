import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { Flame, Menu, ChevronRight, ShieldCheck } from 'lucide-react';
import CoachAvatar from './coach/CoachAvatar';
import { triggerHaptic } from '../utils/audio';
import { useAuth } from '../context';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { computeStreak, streakTodayState, weekProgress } from '../utils/streak';
import { applyWeekReschedule, readWeekReschedule } from '../utils/weekReschedule';
import { useToday } from '../hooks/useToday';
import { getShieldedDays, shieldStatus } from '../utils/streakShield';
import { localDateKey } from '../utils/dateKey.js';
import { getRunsHistory } from '../utils/storage';
import { avatarForDisplay, readProfileCache } from '../utils/profileCache';
import { buildGreeting } from '../utils/greetings';
import { tr } from '../i18n/tr.js';

const TAB_TITLES = {
  get running() { return tr('home:nav.corrida'); },
  get social() { return tr('home:nav.amigos'); },
  get profile() { return tr('home:nav.perfil'); },
  admin: 'Admin'
};


/** Foto e nome do perfil (public.profiles); cai para os metadados da conta. */
function useProfileIdentity(user) {
  const [remote, setRemote] = useState({ id: null, avatar: null, name: null });
  const id = user?.id;
  useEffect(() => {
    if (!id || id === 'guest-local-user' || !isSupabaseConfigured() || !supabase) return undefined;
    let alive = true;
    supabase
      .from('profiles')
      .select('avatar_url, full_name')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data) setRemote({ id, avatar: data.avatar_url, name: data.full_name });
      });
    return () => {
      alive = false;
    };
  }, [id]);
  // Sem rede (ou enquanto carrega): foto e nome do último perfil guardado no aparelho (utils/profileCache.js)
  const cached = useMemo(() => readProfileCache(id)?.profile || null, [id]);
  const own = remote.id === id ? remote : { avatar: cached?.avatar_url || null, name: cached?.full_name || null };
  const fullName = own.name || user?.user_metadata?.full_name || '';
  const rawAvatar = own.avatar || user?.user_metadata?.avatar_url || null;
  const avatar = useMemo(() => avatarForDisplay(id, rawAvatar), [id, rawAvatar]);
  return {
    avatar,
    fullName,
    firstName: fullName.trim().split(/\s+/)[0] || ''
  };
}

function Avatar({ url, name, size = 36 }) {
  // Foto que não carregou (ex.: sem rede e fora da cache): ficam as iniciais
  const [failedUrl, setFailedUrl] = useState(null);
  const shownUrl = url && url !== failedUrl ? url : null;
  const initials = (name || 'A').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <span
      style={{ width: size, height: size }}
      className="relative rounded-full overflow-hidden bg-surface-3 border border-white/[0.1] flex items-center justify-center text-[11px] font-semibold text-white shrink-0"
    >
      {shownUrl ? <img src={shownUrl} alt="" onError={() => setFailedUrl(shownUrl)} className="absolute inset-0 w-full h-full object-cover" /> : initials}
    </span>
  );
}

/**
 * Header com título grande que encolhe no scroll (padrão nativo):
 * no topo, saudação + progresso da semana; ao descer, barra fina translúcida com o título do separador.
 * À direita: streak real (dias seguidos, respeita descansos) e a foto do atleta; ambos abrem o Perfil.
 */
export default function Header({
  activeTab = 'dashboard',
  currentView = 'dashboard',
  onNavigateTab,
  completedDays = [],
  schedule = [],
  onOpenSidebar,
  onOpenAICoach
}) {
  const { user, isPro } = useAuth();
  const identity = useProfileIdentity(user);

  const now = useToday();
  // Mesmo plano que o painel mostra (com as trocas de dia desta semana), para a chama e o painel concordarem
  const weekSchedule = useMemo(() => applyWeekReschedule(schedule, readWeekReschedule(now).moves), [schedule, now]);
  // Sequência consolidada: musculação (completedDays) + corrida; recalcula quando o dia muda
  const streak = useMemo(() => computeStreak(completedDays, weekSchedule, getRunsHistory(), now), [completedDays, weekSchedule, now]);
  const todayState = useMemo(() => streakTodayState(completedDays, weekSchedule, getRunsHistory(), now), [completedDays, weekSchedule, now]);
  // Chama acesa só com o dia garantido (treinou ou é descanso); por fazer, fica apagada com o número mantido
  const flameLit = streak > 0 && todayState !== 'pending';
  const week = useMemo(() => weekProgress(completedDays, schedule, now), [completedDays, schedule, now]);
  const shield = shieldStatus({ shieldedDays: getShieldedDays(), canShield: Boolean(isPro) });

  const tabKey = currentView === 'admin' ? 'admin' : activeTab;
  const isHome = tabKey === 'dashboard';
  const [showStreakPopover, setShowStreakPopover] = useState(false);

  useEffect(() => {
    if (!showStreakPopover) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowStreakPopover(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showStreakPopover]);

  const greetingText = useMemo(() => {
    const todayIso = localDateKey(now); // formato gravado por markDayCompleted
    return buildGreeting({
      name: identity.firstName,
      streak,
      done: week.done,
      target: week.target,
      todayWorkout: schedule.find((d) => d?.dayId === now.getDay()),
      trainedToday: completedDays.some((c) => c?.date === todayIso),
      now
    });
  }, [identity.firstName, streak, week, schedule, completedDays, now]);
  const largeTitle = isHome ? greetingText : TAB_TITLES[tabKey] || 'AB Fitness';
  // Corrida e Amigos já têm cabeçalho editorial dedicado — evita repetir o título no topo
  const hasOwnHeader = tabKey === 'running' || tabKey === 'social';

  // Só opacity: o fundo translúcido aparece suavemente ao descer, sem repetir títulos no topo
  const { scrollY } = useScroll();
  const barOpacity = useTransform(scrollY, [8, 56], [0, 1]);

  return (
    <>
      <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top,0px)]">
        <motion.div aria-hidden style={{ opacity: barOpacity }} className="absolute inset-0 bg-black/80 backdrop-blur-2xl border-b border-white/[0.06]" />
        <div className="relative max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              triggerHaptic(10);
              onOpenSidebar?.();
            }}
            aria-label={tr('home:header.abrirMenuDoAtleta')}
            className="flex items-center gap-2.5 min-h-[44px] min-w-[44px] pl-1 pr-2.5 -ml-1 rounded-full cursor-pointer touch-manipulation shrink-0"
          >
            <Menu className="w-[22px] h-[22px] text-white" strokeWidth={1.9} aria-hidden="true" />
            <Avatar url={identity.avatar} name={identity.fullName || user?.email} size={28} />
          </motion.button>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenAICoach && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  triggerHaptic(8);
                  onOpenAICoach();
                }}
                aria-label={tr('home:header.abrirAbCoachIa')}
                className="lg:hidden tap-44 min-h-[36px] pl-1 pr-2.5 rounded-full glass-btn inline-flex items-center gap-1.5 text-[12px] font-semibold text-white cursor-pointer shrink-0"
              >
                <CoachAvatar size={24} alt="" />
                <span>{tr('home:header.coach')}</span>
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                triggerHaptic(10);
                setShowStreakPopover((v) => !v);
              }}
              aria-expanded={showStreakPopover}
              aria-label={tr('home:header.tocarParaVerDetalhes', { streak: streak, value: streak === 1 ? tr('home:header.diaEmSequencia') : tr('home:header.diasEmSequencia') })}
              className="tap-44 min-h-[36px] px-3 rounded-full glass-btn inline-flex items-center gap-1.5 text-[14px] font-semibold text-white tabular-nums cursor-pointer shrink-0"
            >
              <Flame
                className={`w-3.5 h-3.5 transition-transform ${
                  flameLit
                    ? 'text-white fill-white'
                    : 'text-zinc-400'
                }`}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              {streak}
            </motion.button>
          </div>
        </div>
      </header>

      {/* Popover nativo da sequência de dias */}
      <AnimatePresence>
        {showStreakPopover && (
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowStreakPopover(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={tr('home:header.sequenciaDeDias')}
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="fixed top-[calc(env(safe-area-inset-top,0px)+60px)] right-4 sm:right-6 w-[280px] rounded-2xl glass-dock p-4 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                    flameLit
                      ? 'bg-white/[0.08] border-white/[0.14]'
                      : 'bg-white/[0.04] border-white/[0.08]'
                  }`}
                >
                  <Flame
                    className={`w-4 h-4 ${
                      flameLit
                        ? 'text-white fill-white'
                        : 'text-zinc-400'
                    }`}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-bold text-white tabular-nums leading-tight">
                    {streak > 0
                      ? `${streak} ${streak === 1 ? tr('home:header.diaEmSequencia') : tr('home:header.diasEmSequencia')}`
                      : tr('home:header.semSequenciaAtiva')}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {flameLit ? tr('home:header.chamaAcesa') : streak > 0 ? tr('home:header.emRiscoTreinaHoje') : tr('home:header.acendeHoje')}
                  </p>
                </div>
              </div>

              <p className="text-[12px] text-zinc-300 leading-relaxed">
                {streak > 0 && todayState === 'pending'
                  ? tr('home:header.hojeEDiaDe')
                  : streak > 0
                  ? tr('home:header.continuaAssimEstasA')
                  : tr('home:header.concluiUmTreinoOu')}
              </p>

              <p className="flex items-start gap-2 text-[12px] text-zinc-400 leading-relaxed">
                <ShieldCheck className="w-3.5 h-3.5 text-white shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
                <span>
                  {!shield.canShield
                    ? tr('home:header.comProUmDia')
                    : shield.availableThisWeek
                      ? tr('home:header.escudoDisponivelSeFalhares')
                      : tr('home:header.escudoDestaSemanaUsado', { value: shield.lastUsed ? ` a ${new Date(`${shield.lastUsed}T12:00:00`).toLocaleDateString(tr('common:localeTag'), { day: 'numeric', month: 'short' }).replace('.', '')}` : '' })}
                </span>
              </p>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setShowStreakPopover(false);
                  onNavigateTab?.('profile');
                }}
                className="w-full min-h-[44px] pt-2 border-t border-white/[0.08] flex items-center justify-between text-[12px] font-semibold text-white hover:text-zinc-300 cursor-pointer"
              >
                <span>{tr('home:header.verCalendarioEHistorico')}</span>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-400" strokeWidth={2} aria-hidden="true" />
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Título grande: omitido quando a própria view já tem cabeçalho editorial dedicado (ex. Corrida, Amigos) */}
      {!hasOwnHeader && (
        <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-4 pb-5">
          <h1 className="font-heading text-[30px] leading-[1.12] font-bold tracking-tight text-white">{largeTitle}</h1>
          {isHome && (
            <p className="mt-1.5 text-body text-zinc-400 tabular-nums">
              {week.done === 0
                ? tr('home:header.estaSemanaMetaDe', { target: week.target })
                : week.done >= week.target
                  ? tr('home:header.metaSemanalCumpridaDe', { done: week.done, target: week.target })
                  : tr('home:header.estaSemanaDeTreinos', { done: week.done, target: week.target })}
            </p>
          )}
        </div>
      )}

    </>
  );
}
