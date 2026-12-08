import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useOverlay } from '../hooks/useOverlay';
import { AnimatePresence, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { useSwipeBack } from '../hooks/useGestures';
import {
  X,
  UserRound,
  Target,
  PauseCircle,
  BookOpen,
  Volume2,
  VolumeX,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Scale,
  Trash2,
  Dumbbell,
  Link2,
  Crown,
  Watch,
  Flame,
  Users,
  ArrowDownUp,
  Mail,
  BadgeCheck,
  BrainCircuit
} from 'lucide-react';
import CoachAvatar from './coach/CoachAvatar';
import VerifiedBadge from './ui/VerifiedBadge';
import { useAthleteIdentity } from '../hooks/useAthleteIdentity';
import { triggerHaptic } from '../utils/audio';
import { useAuth } from '../context';
import { getWeeklyRecapOptIn, setWeeklyRecapOptIn } from '../services/recapService';
import { friendlyError } from './ui/friendlyError';
import { hasAiConsent, setAiConsent } from '../utils/aiConsent';

const DeleteAccountSheet = lazy(() => import('./legal/DeleteAccountSheet'));
const LinkTrainerSheet = lazy(() => import('./trainer/LinkTrainerSheet'));
const WearablesModal = lazy(() => import('./wearables/WearablesModal'));
import { useProPaywall } from '../hooks/useProPaywall';
const ProUpgradeSheet = lazy(() => import('./pro/ProUpgradeSheet'));
const PlanPauseSheet = lazy(() => import('./plan/PlanPauseSheet'));
const DataPortabilityCard = lazy(() => import('./profile/DataPortabilityCard'));
const Sheet = lazy(() => import('./social/ui').then((m) => ({ default: m.Sheet })));

const SPRING = { type: 'spring', stiffness: 400, damping: 38 };

function SectionLabel({ children }) {
  return (
    <p className="px-5 pt-6 pb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-400">
      {children}
    </p>
  );
}

function DrawerRow({ icon: Icon, label, hint, onClick, trailing, danger = false, isLast = false, role, ariaChecked }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={ariaChecked}
      onClick={onClick}
      className={`group w-full min-h-[52px] px-5 py-3 flex items-center gap-3.5 text-left cursor-pointer touch-manipulation hover:bg-white/[0.03] active:bg-white/[0.05] transition-colors ${
        isLast ? '' : 'border-b border-white/[0.04]'
      }`}
    >
      <Icon
        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
          danger ? 'text-rose-400/90 group-hover:text-rose-300' : 'text-zinc-400 group-hover:text-white'
        }`}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="flex-1 min-w-0">
        <span className={`block text-[15px] font-medium leading-snug ${danger ? 'text-rose-400' : 'text-white'}`}>
          {label}
        </span>
        {hint && (
          <span className="block text-[12px] text-zinc-400 truncate mt-0.5">
            {hint}
          </span>
        )}
      </span>
      {trailing !== undefined ? (
        trailing
      ) : (
        <ChevronRight
          className="w-4 h-4 text-zinc-400 group-hover:text-zinc-200 transition-colors shrink-0"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
    </button>
  );
}

/**
 * Athlete Passport Drawer: folha editorial contínua em OLED Dark Luxury.
 * Substitui pilhas de caixas fechadas por fluxo tipográfico limpo, ícones livres,
 * identidade atlética em destaque e alvos táteis >= 52px.
 */
export default function SidebarDrawer({
  isOpen,
  onClose,
  onNavigateTab,
  onOpenCustomize,
  onOpenGuide,
  onOpenAICoach,
  onOpenAdmin,
  onOpenTrainerHub,
  soundEnabled,
  onToggleSound,
  completedDays = null,
  schedule = []
}) {
  const reducedMotion = useReducedMotion();
  const [deleting, setDeleting] = useState(false);
  // Arrastar para a esquerda fecha a gaveta, a seguir o dedo
  const asideRef = useRef(null);
  const drawerX = useMotionValue(0);
  useSwipeBack(asideRef, drawerX, onClose, { enabled: isOpen && !reducedMotion, direction: -1 });
  const [linkingTrainer, setLinkingTrainer] = useState(false);
  const [pausingPlan, setPausingPlan] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [wearablesOpen, setWearablesOpen] = useState(false);
  const [trainerPlanOpen, setTrainerPlanOpen] = useState(false);
  const [proPlanOpen, setProPlanOpen] = useState(false);
  const { openExperience } = useProPaywall();
  const [dataOpen, setDataOpen] = useState(false);
  const { user, refreshProfile, isTrialActive, trialDaysLeft } = useAuth();
  const [recapOptIn, setRecapOptIn] = useState(null); // null = desconhecido (convidado/offline)
  // Consentimento do AB Coach (IA): pode ser retirado aqui a qualquer momento (App Store 5.1.1(ii), RGPD art. 7.3)
  const [aiConsent, setAiConsentOn] = useState(() => hasAiConsent());
  useEffect(() => {
    if (isOpen) setAiConsentOn(hasAiConsent());
  }, [isOpen]);
  const [recapError, setRecapError] = useState('');

  useEffect(() => {
    if (!isOpen || !user?.id) return undefined;
    let alive = true;
    getWeeklyRecapOptIn(user.id).then((v) => alive && setRecapOptIn(v));
    return () => {
      alive = false;
    };
  }, [isOpen, user?.id]);

  const toggleRecap = async () => {
    if (recapOptIn === null) return;
    const next = !recapOptIn;
    triggerHaptic(8);
    setRecapOptIn(next);
    setRecapError('');
    const { error } = await setWeeklyRecapOptIn(user?.id, next);
    if (error) {
      setRecapOptIn(!next);
      setRecapError(friendlyError(error, 'Não foi possível atualizar esta preferência.'));
    }
  };

  const {
    isGuest,
    isAdmin,
    isTrainer,
    signOut,
    avatar,
    fullName,
    username,
    initials,
    ceo,
    pro,
    verified,
    synced,
    streak,
    rank,
    wearablesStatus,
    refreshWearables
  } = useAthleteIdentity({ refreshKey: isOpen, completedDays, schedule });

  useOverlay(onClose, { enabled: Boolean(isOpen) });
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setConfirmingLogout(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const handleClose = () => {
    setConfirmingLogout(false);
    triggerHaptic(8);
    onClose?.();
  };

  const run = (fn) => () => {
    setConfirmingLogout(false);
    triggerHaptic(10);
    onClose?.();
    fn?.();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Menu do atleta" data-own-back>
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            onClick={handleClose}
          />

          <motion.aside
            ref={asideRef}
            style={{ x: drawerX }}
            className="relative h-full w-[88%] max-w-[368px] overflow-y-auto overscroll-contain bg-app/95 backdrop-blur-2xl backdrop-saturate-[180%] border-r border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),16px)] pb-[max(env(safe-area-inset-bottom,0px),20px)] will-change-transform select-none"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={reducedMotion ? { duration: 0 } : SPRING}
          >
            {/* Gradiente Midnight Navy sutil no topo do passaporte */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-44 bg-gradient-to-b from-accent/25 via-accent/[0.04] to-transparent"
            />

            {/* Hero: Cabeçalho de Dossiê Atlético */}
            <div className="relative flex items-start gap-3.5 px-5 pb-5">
              <span className="relative w-14 h-14 rounded-full overflow-hidden bg-zinc-900 ring-2 ring-white/[0.16] flex items-center justify-center text-[18px] font-semibold text-white shrink-0">
                {avatar ? (
                  <img src={avatar} alt="" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                  initials
                )}
              </span>

              <div className="flex-1 min-w-0 pt-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="font-heading text-[20px] font-bold tracking-tight text-white truncate">
                    {fullName}
                  </p>
                  {verified && <VerifiedBadge size={15} variant={ceo ? 'gold' : 'pro'} />}
                </div>

                <div className="flex items-center gap-2 flex-wrap mt-1">
                  {username && (
                    <span className="text-[12px] text-zinc-400 truncate">@{username}</span>
                  )}
                  {ceo && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover text-[10px] font-bold uppercase tracking-wider">
                      <Crown className="w-2.5 h-2.5 text-white" aria-hidden="true" />
                      CEO
                    </span>
                  )}
                  {!ceo && pro && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/[0.09] text-white border border-white/[0.15] text-[10px] font-bold uppercase tracking-wider">
                      PRO
                    </span>
                  )}
                  {streak > 0 && (
                    <span className="inline-flex items-center gap-1 font-display tabular-nums text-[12px] font-bold text-white">
                      <Flame className="w-3.5 h-3.5 text-white fill-white" strokeWidth={1.75} aria-hidden="true" />
                      {streak}d
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-[12px] text-zinc-400">
                  {rank.label}
                </p>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Fechar menu"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1.5 shrink-0 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer touch-manipulation transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {/* Faixa Conversacional: AB Coach */}
            <div className="px-5 pb-1">
              <motion.button
                type="button"
                whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                onClick={run(onOpenAICoach)}
                className="group relative w-full min-h-[56px] px-4 py-3 rounded-2xl overflow-hidden bg-gradient-to-r from-accent/45 to-surface-2 hover:from-accent/60 border border-accent-hover flex items-center gap-3 text-left cursor-pointer touch-manipulation transition-colors"
              >
                <span className="shrink-0 rounded-full p-0.5 ring-1 ring-white/[0.18]">
                  <CoachAvatar size={36} alt="" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-semibold text-white">
                    AB Coach · Treinador IA
                  </span>
                  <span className="block text-[12px] text-zinc-300 truncate">
                    Treinos, técnica e estratégia à medida
                  </span>
                </span>
                <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0 transition-colors" strokeWidth={1.75} aria-hidden="true" />
              </motion.button>
            </div>

            {/* Fluxo Editorial Sem Blocos Empilhados */}
            <div className="divide-y divide-white/[0.06]">
              {/* Porta permanente para o PRO: compra, estado do teste e gestão da subscrição (Guideline 2.1) */}
              {!isGuest && (
                <div>
                  <SectionLabel>Plano</SectionLabel>
                  <DrawerRow
                    icon={BadgeCheck}
                    label="AB Fitness PRO"
                    hint={
                      pro
                        ? 'Ativo. Ver o plano e gerir a subscrição'
                        : isTrialActive && trialDaysLeft !== null
                          ? `Teste ativo: ${trialDaysLeft <= 1 ? 'termina hoje' : `${trialDaysLeft} dias restantes`}`
                          : 'Ver planos e preços'
                    }
                    onClick={() => {
                      triggerHaptic(10);
                      // Quem já tem PRO vai direto ao estado do plano e à gestão; os restantes veem a apresentação
                      if (pro) setProPlanOpen(true);
                      else openExperience({ source: 'menu' });
                    }}
                    isLast
                  />
                </div>
              )}

              <div>
                <SectionLabel>Carreira &amp; Treino</SectionLabel>
                <DrawerRow
                  icon={UserRound}
                  label="Perfil de atleta"
                  hint="Foto, bio, @username e privacidade"
                  onClick={run(() => onNavigateTab?.('profile'))}
                />
                <DrawerRow
                  icon={Target}
                  label="Metas e planos"
                  hint="Recalibrar dias, foco e divisão com o AB Coach"
                  onClick={run(onOpenCustomize)}
                />
                <DrawerRow
                  icon={PauseCircle}
                  label="Pausar o plano"
                  hint="Lesão ou doença: o mesociclo espera por ti"
                  onClick={() => {
                    triggerHaptic(10);
                    setPausingPlan(true);
                  }}
                />
                <DrawerRow
                  icon={BookOpen}
                  label="Manuais do atleta"
                  hint="Biomecânica de mais de 500 exercícios, execução e nutrição"
                  onClick={run(onOpenGuide)}
                  isLast
                />
              </div>

              <div>
                <SectionLabel>Sensores &amp; Dispositivos</SectionLabel>
                <DrawerRow
                  icon={Watch}
                  label="Dispositivos &amp; Wearables"
                  hint={wearablesStatus}
                  onClick={() => {
                    triggerHaptic(10);
                    setWearablesOpen(true);
                  }}
                  isLast={isGuest}
                />
                {!isGuest && (
                  isTrainer ? (
                    <DrawerRow
                      icon={Dumbbell}
                      label="Trainer Hub"
                      hint="Os teus atletas e prescrições"
                      onClick={run(onOpenTrainerHub)}
                      isLast
                    />
                  ) : (
                    <>
                      <DrawerRow
                        icon={Link2}
                        label="Vincular Personal Trainer"
                        hint="Insere o código de 6 dígitos do teu PT"
                        onClick={() => {
                          triggerHaptic(10);
                          setLinkingTrainer(true);
                        }}
                      />
                      <DrawerRow
                        icon={Users}
                        label="Sou Personal Trainer"
                        hint="Trainer Hub grátis até 3 alunos"
                        onClick={() => {
                          triggerHaptic(10);
                          setTrainerPlanOpen(true);
                        }}
                        isLast
                      />
                    </>
                  )
                )}
              </div>

              <div>
                <SectionLabel>Preferências &amp; Som</SectionLabel>
                <DrawerRow
                  icon={soundEnabled ? Volume2 : VolumeX}
                  label="Sons do treino"
                  hint={soundEnabled ? 'Efeitos e alertas de descanso ligados' : 'Efeitos e alertas de descanso desligados'}
                  role="switch"
                  ariaChecked={Boolean(soundEnabled)}
                  onClick={() => {
                    triggerHaptic(8);
                    onToggleSound?.(!soundEnabled);
                  }}
                  isLast={recapOptIn === null}
                  trailing={
                    <span
                      className={`relative w-[46px] h-[28px] rounded-full border transition-colors duration-150 shrink-0 ${
                        soundEnabled ? 'bg-accent border-accent-hover' : 'bg-zinc-900 border-white/[0.12]'
                      }`}
                      aria-hidden="true"
                    >
                      <motion.span
                        className="absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white"
                        animate={{ x: soundEnabled ? 18 : 0 }}
                        transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
                      />
                    </span>
                  }
                />
                {recapOptIn !== null && (
                  <DrawerRow
                    icon={Mail}
                    label="Resumo semanal por e-mail"
                    hint={recapError || 'À segunda-feira: treinos, recordes e o próximo treino'}
                    role="switch"
                    ariaChecked={Boolean(recapOptIn)}
                    onClick={toggleRecap}
                    isLast
                    trailing={
                      <span
                        className={`relative w-[46px] h-[28px] rounded-full border transition-colors duration-150 shrink-0 ${
                          recapOptIn ? 'bg-accent border-accent-hover' : 'bg-zinc-900 border-white/[0.12]'
                        }`}
                        aria-hidden="true"
                      >
                        <motion.span
                          className="absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white"
                          animate={{ x: recapOptIn ? 18 : 0 }}
                          transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
                        />
                      </span>
                    }
                  />
                )}
              </div>

              {isAdmin && (
                <div>
                  <SectionLabel>Administração</SectionLabel>
                  <DrawerRow
                    icon={ceo ? Crown : ShieldCheck}
                    label={ceo ? 'Painel Executivo CEO' : 'Painel Admin'}
                    hint={ceo ? 'Waitlist, atletas e métricas de lançamento' : 'Atletas e sessões'}
                    onClick={run(onOpenAdmin)}
                    isLast
                  />
                </div>
              )}

              <div>
                <SectionLabel>Conta &amp; Segurança</SectionLabel>
                <DrawerRow
                  icon={ArrowDownUp}
                  label="Exportar ou importar dados"
                  hint="Backup em JSON ou CSV, importar da Hevy e da Strong"
                  onClick={() => {
                    triggerHaptic(10);
                    setDataOpen(true);
                  }}
                />
                <DrawerRow
                  icon={BrainCircuit}
                  label="AB Coach com IA"
                  hint={
                    aiConsent ? 'Autorizado. Toca para retirar.' : 'Desligado. Nada é enviado à IA.'
                  }
                  role="switch"
                  ariaChecked={aiConsent}
                  onClick={() => {
                    if (!aiConsent) return;
                    triggerHaptic(8);
                    setAiConsent(false);
                    setAiConsentOn(false);
                  }}
                  trailing={
                    <span
                      className={`relative w-[46px] h-[28px] rounded-full border transition-colors duration-150 shrink-0 ${
                        aiConsent ? 'bg-accent border-accent-hover' : 'bg-zinc-900 border-white/[0.12]'
                      }`}
                      aria-hidden="true"
                    >
                      <motion.span
                        className="absolute top-[3px] left-[3px] w-[20px] h-[20px] rounded-full bg-white"
                        animate={{ x: aiConsent ? 18 : 0 }}
                        transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 40 }}
                      />
                    </span>
                  }
                />
                <DrawerRow
                  icon={Scale}
                  label="Termos, privacidade e aviso médico"
                  hint="Documentos legais"
                  onClick={run(() => window.open('/privacidade', '_blank', 'noopener'))}
                />
                {confirmingLogout ? (
                  <div className="px-5 py-3.5 space-y-2.5 border-b border-white/[0.04]">
                    <p className="text-[13px] font-medium text-zinc-200">Terminar sessão agora?</p>
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setConfirmingLogout(false);
                        }}
                        className="flex-1 min-h-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-[13px] font-semibold cursor-pointer touch-manipulation transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={run(signOut)}
                        className="flex-1 min-h-[44px] rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 text-[13px] font-bold cursor-pointer touch-manipulation transition-colors"
                      >
                        Confirmar
                      </button>
                    </div>
                  </div>
                ) : (
                  <DrawerRow
                    icon={LogOut}
                    label={isGuest ? 'Sair do modo convidado' : 'Terminar sessão'}
                    onClick={() => {
                      triggerHaptic(10);
                      setConfirmingLogout(true);
                    }}
                    trailing={null}
                    danger
                    isLast={!synced}
                  />
                )}
                {synced && (
                  <DrawerRow
                    icon={Trash2}
                    label="Eliminar conta"
                    hint="Apaga a conta e todos os dados"
                    onClick={() => {
                      triggerHaptic(10);
                      setDeleting(true);
                    }}
                    trailing={null}
                    danger
                    isLast
                  />
                )}
              </div>

              <div className="px-5 pt-5 pb-2 border-t border-white/[0.06] space-y-2 text-[11px] text-zinc-400">
                <nav aria-label="Documentos legais e apoio ao consumidor" className="flex flex-wrap gap-x-3 gap-y-1">
                  <a href="/termos" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">Termos</a>
                  <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">Privacidade</a>
                  <a href="/aviso-medico" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">Aviso médico</a>
                  <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">Livro de Reclamações</a>
                  <a href="https://www.cicap.pt" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">Litígios (CICAP)</a>
                </nav>
                <p className="text-[11px] text-zinc-400">AB Fitness · Bruno Abel Studio</p>
              </div>
            </div>
          </motion.aside>

          {deleting && (
            <Suspense fallback={null}>
              <DeleteAccountSheet onClose={() => setDeleting(false)} />
            </Suspense>
          )}
          {linkingTrainer && (
            <Suspense fallback={null}>
              <LinkTrainerSheet onClose={() => setLinkingTrainer(false)} onLinked={refreshProfile} />
            </Suspense>
          )}
          {trainerPlanOpen && (
            <Suspense fallback={null}>
              <ProUpgradeSheet plan="trainer" onClose={() => setTrainerPlanOpen(false)} />
            </Suspense>
          )}
          {pausingPlan && (
            <Suspense fallback={null}>
              <PlanPauseSheet onClose={() => setPausingPlan(false)} />
            </Suspense>
          )}
          {proPlanOpen && (
            <Suspense fallback={null}>
              <ProUpgradeSheet reason="default" onClose={() => setProPlanOpen(false)} />
            </Suspense>
          )}
          <AnimatePresence>
            {dataOpen && (
              <Suspense key="data" fallback={null}>
                <Sheet title="Os teus dados" onClose={() => setDataOpen(false)}>
                  <DataPortabilityCard />
                </Sheet>
              </Suspense>
            )}
          </AnimatePresence>
          {wearablesOpen && (
            <Suspense fallback={null}>
              <WearablesModal
                isOpen={wearablesOpen}
                onClose={() => {
                  setWearablesOpen(false);
                  refreshWearables();
                }}
              />
            </Suspense>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
