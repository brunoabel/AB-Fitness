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
import { tr } from '../i18n/tr.js';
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
  trainerName = '',
  onOpenMyTrainer,
  onTrainerLinked,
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
      setRecapError(friendlyError(error, tr('home:drawer.naoFoiPossivelAtualizar')));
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
  // Foto que não carregou (ex.: sem rede e fora da cache): ficam as iniciais
  const [failedAvatar, setFailedAvatar] = useState(null);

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
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={tr('home:drawer.menuDoAtleta')} data-own-back>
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
                {avatar && avatar !== failedAvatar ? (
                  <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} className="absolute inset-0 w-full h-full object-cover" />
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
                      {tr('home:drawer.ceo')}
                    </span>
                  )}
                  {!ceo && pro && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/[0.09] text-white border border-white/[0.15] text-[10px] font-bold uppercase tracking-wider">
                      {tr('home:drawer.pro')}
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
                aria-label={tr('home:drawer.fecharMenu')}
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
                    {tr('home:drawer.abCoachTreinadorIa')}
                  </span>
                  <span className="block text-[12px] text-zinc-300 truncate">
                    {tr('home:drawer.treinosTecnicaEEstrategia')}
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
                  <SectionLabel>{tr('home:drawer.plano')}</SectionLabel>
                  <DrawerRow
                    icon={BadgeCheck}
                    label={tr('home:drawer.abFitnessPro')}
                    hint={
                      pro
                        ? tr('home:drawer.ativoVerOPlano')
                        : isTrialActive && trialDaysLeft !== null
                          ? tr('home:drawer.testeAtivo', { value: trialDaysLeft <= 1 ? tr('system:trial.today') : tr('home:drawer.diasRestantes', { trialDaysLeft: trialDaysLeft }) })
                          : tr('home:drawer.verPlanosEPrecos')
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
                <SectionLabel>{tr('home:drawer.carreiraAmpTreino')}</SectionLabel>
                <DrawerRow
                  icon={UserRound}
                  label={tr('home:drawer.perfilDeAtleta')}
                  hint={tr('home:drawer.fotoBioUsernameE')}
                  onClick={run(() => onNavigateTab?.('profile'))}
                />
                <DrawerRow
                  icon={Target}
                  label={tr('home:drawer.metasEPlanos')}
                  hint={tr('home:drawer.recalibrarDiasFocoE')}
                  onClick={run(onOpenCustomize)}
                />
                <DrawerRow
                  icon={PauseCircle}
                  label={tr('home:drawer.pausarOPlano')}
                  hint={tr('home:drawer.lesaoOuDoencaO')}
                  onClick={() => {
                    triggerHaptic(10);
                    setPausingPlan(true);
                  }}
                />
                <DrawerRow
                  icon={BookOpen}
                  label={tr('home:drawer.manuaisDoAtleta')}
                  hint={tr('home:drawer.biomecanicaDeMaisDe')}
                  onClick={run(onOpenGuide)}
                  isLast
                />
              </div>

              <div>
                <SectionLabel>{tr('home:drawer.sensoresAmpDispositivos')}</SectionLabel>
                <DrawerRow
                  icon={Watch}
                  label={tr('home:drawer.dispositivosAmpWearables')}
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
                      label={tr('home:drawer.trainerHub')}
                      hint={tr('home:drawer.osTeusAtletasE')}
                      onClick={run(onOpenTrainerHub)}
                      isLast
                    />
                  ) : (
                    <>
                      <DrawerRow
                        icon={Link2}
                        label={trainerName ? tr('home:myTrainer.oMeuTreinador') : tr('home:drawer.ligarAUmPt')}
                        hint={trainerName || tr('home:drawer.insereOCodigoDe')}
                        onClick={trainerName ? run(onOpenMyTrainer) : () => {
                          triggerHaptic(10);
                          setLinkingTrainer(true);
                        }}
                      />
                      <DrawerRow
                        icon={Users}
                        label={tr('home:drawer.souPersonalTrainer')}
                        hint={tr('home:drawer.trainerHubGratisAte')}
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
                <SectionLabel>{tr('home:drawer.preferenciasAmpSom')}</SectionLabel>
                <DrawerRow
                  icon={soundEnabled ? Volume2 : VolumeX}
                  label={tr('home:drawer.sonsDoTreino')}
                  hint={soundEnabled ? tr('home:drawer.efeitosEAlertasDe') : tr('home:drawer.efeitosEAlertasDe2')}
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
                    label={tr('home:drawer.resumoSemanalPorE')}
                    hint={recapError || tr('home:drawer.aSegundaFeiraTreinos')}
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
                  <SectionLabel>{tr('home:drawer.administracao')}</SectionLabel>
                  <DrawerRow
                    icon={ceo ? Crown : ShieldCheck}
                    label={ceo ? tr('home:drawer.painelExecutivoCeo') : tr('home:drawer.painelAdmin')}
                    hint={ceo ? tr('home:drawer.waitlistAtletasEMetricas') : tr('home:drawer.atletasESessoes')}
                    onClick={run(onOpenAdmin)}
                    isLast
                  />
                </div>
              )}

              <div>
                <SectionLabel>{tr('home:drawer.contaAmpSeguranca')}</SectionLabel>
                <DrawerRow
                  icon={ArrowDownUp}
                  label={tr('home:drawer.exportarOuImportarDados')}
                  hint={tr('home:drawer.backupEmJsonOu')}
                  onClick={() => {
                    triggerHaptic(10);
                    setDataOpen(true);
                  }}
                />
                <DrawerRow
                  icon={BrainCircuit}
                  label={tr('home:drawer.abCoachComIa')}
                  hint={
                    aiConsent ? tr('home:drawer.autorizadoTocaParaRetirar') : tr('home:drawer.desligadoNadaEEnviado')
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
                  label={tr('home:drawer.termosPrivacidadeEAviso')}
                  hint={tr('home:drawer.documentosLegais')}
                  onClick={run(() => window.open('/privacidade', '_blank', 'noopener'))}
                />
                {confirmingLogout ? (
                  <div className="px-5 py-3.5 space-y-2.5 border-b border-white/[0.04]">
                    <p className="text-[13px] font-medium text-zinc-200">{tr('home:drawer.terminarSessaoAgora')}</p>
                    <div className="flex gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setConfirmingLogout(false);
                        }}
                        className="flex-1 min-h-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-[13px] font-semibold cursor-pointer touch-manipulation transition-colors"
                      >
                        {tr('home:drawer.cancelar')}
                      </button>
                      <button
                        type="button"
                        onClick={run(signOut)}
                        className="flex-1 min-h-[44px] rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-300 text-[13px] font-bold cursor-pointer touch-manipulation transition-colors"
                      >
                        {tr('home:drawer.confirmar')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <DrawerRow
                    icon={LogOut}
                    label={isGuest ? tr('home:drawer.sairDoModoConvidado') : tr('home:drawer.terminarSessao')}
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
                    label={tr('home:drawer.eliminarConta')}
                    hint={tr('home:drawer.apagaAContaE')}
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
                <nav aria-label={tr('home:drawer.documentosLegaisEApoio')} className="flex flex-wrap gap-x-3 gap-y-1">
                  <a href="/termos" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">{tr('home:drawer.termos')}</a>
                  <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">{tr('home:drawer.privacidade')}</a>
                  <a href="/aviso-medico" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">{tr('home:drawer.avisoMedico')}</a>
                  <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">{tr('home:drawer.livroDeReclamacoes')}</a>
                  <a href="https://www.cicap.pt" target="_blank" rel="noopener noreferrer" className="hover:text-zinc-200 transition-colors">{tr('home:drawer.litigiosCicap')}</a>
                </nav>
                <p className="text-[11px] text-zinc-400">{tr('home:drawer.abFitnessBrunoAbel')}</p>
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
              <LinkTrainerSheet onClose={() => setLinkingTrainer(false)} onLinked={() => { refreshProfile(); onTrainerLinked?.(); }} />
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
                <Sheet title={tr('home:drawer.osTeusDados')} onClose={() => setDataOpen(false)}>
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
