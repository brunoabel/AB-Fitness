import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, lazy, Suspense } from 'react';
import { Play, X } from 'lucide-react';
import { Skeleton, SkeletonList } from './components/ui/Skeleton';
import { AnimatePresence } from 'motion/react';
import Header from './components/Header';
import WeeklyDashboard from './components/WeeklyDashboard';
import Navigation from './components/Navigation';
import InstallPrompt from './components/InstallPrompt';
import { PRIVATE_LAUNCH_MODE } from './config/launchMode';
import { getLocalFitnessProfile, syncFitnessProfileOnAuth, flushFitnessProfileSync } from './services/fitnessProfileService';
import { isBeginnerProfile } from './components/onboarding/profileSchema';
import BootSequence, { BOOT_SEEN_KEY } from './components/boot/BootSequence';
import TrainModeSwitch from './components/TrainModeSwitch';
import { animate, stagger } from 'motion';
import { AuthProvider, useAuth } from './context';
import { fetchUserSchedule, saveCustomUserPlan, getLocalCustomPlan, flushWorkoutSyncQueue, flushPlanSyncQueue } from './services/workoutService';
import {
  flushPostWorkoutCheckinQueue,
  assignedProgramToWorkout,
  mergeAssignedProgramsIntoSchedule
} from './services/trainerService';
import { flushRunsSyncQueue } from './services/runningSyncService';
import { flushWearableSyncQueue } from './services/wearables/wearableManager';
import { syncAthleteData, applyStreakShields } from './services/athleteSyncService';
import { hydrateWorkoutHistory } from './services/historySyncService';
import { captureAttribution } from './utils/attribution';
import {
  getHydrationPrefs,
  saveHydrationPrefs,
  getHydrationToday,
  computeDailyWaterTargetMl,
  shouldTriggerHydrationReminder,
  sendHydrationNotification
} from './utils/hydration';

// Origem do visitante (utm, ?ref= de indicação) guardada antes de qualquer redirecionamento
captureAttribution();

// Quem já tem conta ou modo convidado: a barra é arrumada no fim da abertura; visitante novo: a barra passa ao ecrã de entrada
const hasReturningSession = () => {
  try {
    return localStorage.getItem('ab_fitness_guest_mode_v1') === 'true' || Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
  } catch {
    return false;
  }
};
import { flushWaitlistSyncQueue } from './services/waitlistService';
import { savePendingInviteUsername, readPendingInviteUsername } from './services/socialService';
import {
  savePendingVipCode,
  readPendingVipCode,
  clearPendingVipCode,
  redeemVipPass,
} from './services/vipPassService';
import { 
  getCompletedDays,
  getWorkoutHistory,
  getRunsHistory as getRunsHistoryForShield,
  getSoundPreference, 
  saveSoundPreference,
  getActiveDraft,
  saveActiveDraft,
  getActiveRunDraft,
  getSavedUserProfile,
  getCustomWorkouts
} from './utils/storage';
import { WEEKLY_SCHEDULE } from './data/workouts';
import { sound } from './utils/audio';
import ABLogo from './components/ABLogo';
import ErrorBoundary from './components/ui/ErrorBoundary';
import MyTrainerRow from './components/trainer/MyTrainerRow';
import { lastDoneByProgram, pickTrainerWorkoutForToday } from './components/trainer/athleteTrainer';
import { useMyTrainer } from './hooks/useMyTrainer';
import { localDateKey } from './utils/dateKey';
import Sidebar from './components/Sidebar';
import { connectWearable } from './services/wearables/wearableManager';
import { exchangeWhoopCodeForToken } from './services/wearables/whoopService';
import { exchangeStravaCodeForToken } from './services/wearables/stravaService';
import { exchangeGarminCodeForToken } from './services/wearables/garminService';

import { isNativeApp, publicOrigin } from './platform/native.js';
import { endRestLiveActivity } from './platform/nativeLiveActivity.js';
import { consumePendingWidgetTarget } from './platform/widgetLinks.js';
import { cancelRestEndNotification } from './platform/nativeNotifications.js';
import { ProPaywallProvider } from './context/ProPaywallProvider';
import ConfirmSheet from './components/ui/ConfirmSheet';
import { useProPaywall } from './hooks/useProPaywall';
import { PRO_ONBOARDING_KEY, hasSeenOnce, markSeenOnce } from './utils/paywallCadence';
import { useEdgeSwipe, useHorizontalPager } from './hooks/useGestures';
import { tr } from './i18n/tr.js';
import { planText } from './i18n/exerciseNames.js';
// Ecrãs secundários em chunks separados: a primeira abertura do app fica mais leve.
// Depois do arranque são pré-carregados em segundo plano, para ficarem em cache (offline).
const lazyImports = {
  history: () => import('./components/HistoryView'), // carregado dentro do Perfil
  running: () => import('./components/RunningHub'),
  custom: () => import('./components/CustomWorkoutsHub'),
  coach: () => import('./components/AICoachModal'),
  admin: () => import('./components/AdminDashboard'),
  trainerHub: () => import('./components/trainer/TrainerHubView'),
  linkTrainer: () => import('./components/trainer/LinkTrainerSheet'),
  myTrainer: () => import('./components/trainer/MyTrainerSheet'),
  manual: () => import('./components/AthleteManualModal'),
  onboarding: () => import('./components/onboarding/OnboardingCoach'),
  social: () => import('./components/social/SocialHub'),
  profile: () => import('./components/profile/ProfileView'),
  workout: () => import('./components/ActiveWorkout'),
  exerciseModal: () => import('./components/ExerciseModal'),
  sidebarDrawer: () => import('./components/SidebarDrawer'),
  authScreen: () => import('./components/AuthScreen'),
  privateLaunch: () => import('./components/PrivateLaunchScreen')
};
const AuthScreen = lazy(lazyImports.authScreen);
const PrivateLaunchScreen = lazy(lazyImports.privateLaunch);
const RunningHub = lazy(lazyImports.running);
const CustomWorkoutsHub = lazy(lazyImports.custom);
const AICoachModal = lazy(lazyImports.coach);
const AdminDashboard = lazy(lazyImports.admin);
const TrainerHubView = lazy(lazyImports.trainerHub);
const LinkTrainerSheet = lazy(lazyImports.linkTrainer);
const MyTrainerSheet = lazy(lazyImports.myTrainer);
const PENDING_TRAINER_CODE_KEY = 'ab_fitness_pending_trainer_code_v1';
const AthleteManualModal = lazy(lazyImports.manual);
const OnboardingCoach = lazy(lazyImports.onboarding);
const SocialHub = lazy(lazyImports.social);
const ProfileView = lazy(lazyImports.profile);
const ActiveWorkout = lazy(lazyImports.workout);
const ExerciseModal = lazy(lazyImports.exerciseModal);
const SidebarDrawer = lazy(lazyImports.sidebarDrawer);
// Ordem dos separadores para os gestos de deslizar e a direção da transição
const TAB_ORDER = ['dashboard', 'running', 'social', 'profile'];

const exerciseIdsKey = (w) => (Array.isArray(w?.exercises) ? w.exercises.map((e) => e?.id).join('|') : '');

/**
 * Treino a retomar a partir do rascunho. O `workoutSnapshot` (sempre gravado) ganha quando o dia do plano
 * deixou de existir ou foi regenerado com outros exercícios: o rascunho nunca é aplicado a exercícios novos.
 */
function resolveDraftWorkout(draft, currentSchedule) {
  if (!draft || draft.workoutDayId === undefined) return null;
  const snapshot = draft.workoutSnapshot && Array.isArray(draft.workoutSnapshot.exercises) ? draft.workoutSnapshot : null;
  const planWorkout = (currentSchedule || WEEKLY_SCHEDULE).find((w) => w.dayId === draft.workoutDayId);
  const candidate = planWorkout
    || getCustomWorkouts().find((w) => w.id === draft.workoutDayId || w.dayId === draft.workoutDayId)
    || null;
  if (!candidate) return snapshot;
  if (snapshot && exerciseIdsKey(snapshot) !== exerciseIdsKey(candidate)) return snapshot;
  return candidate;
}

function formatDraftElapsed(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function TabFallback() {
  return (
    <div className="max-w-md mx-auto w-full px-4 pt-6 space-y-4">
      <Skeleton className="h-28 rounded-2xl" />
      <SkeletonList rows={3} />
    </div>
  );
}


function AppContent() {
  const { user, session, isGuest, loading, isTrainer, isAdmin, isCeo, isPro, hasProAccess, hasActiveTrainer, refreshProfile } = useAuth();
  const { celebrate, openExperience } = useProPaywall();
  const celebratedRef = useRef(false);
  const checkoutPollRef = useRef(null);
  // Regresso do Stripe Checkout (?pro_success / ?pro_cancel definidos em api/stripe-checkout.js)
  const [checkoutNotice, setCheckoutNotice] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('pro_success')) return 'success';
    if (params.get('pro_cancel')) return 'cancel';
    // Regresso do portal da Stripe (api/stripe-portal.js): o plano pode ter mudado ou sido cancelado
    if (params.get('billing_return')) return 'billing';
    return null;
  });
  useEffect(() => {
    if (!checkoutNotice) return undefined;
    window.history.replaceState({}, document.title, window.location.pathname);
    if (checkoutNotice === 'cancel') return undefined;
    refreshProfile();
    // O webhook do Stripe pode chegar depois do redirect: relê a cada 3 s durante 30 s
    // (no checkout concluído, para assim que o PRO ficar ativo; ver efeito seguinte)
    let ticks = 0;
    const timer = setInterval(() => {
      ticks += 1;
      refreshProfile();
      if (ticks >= 10) clearInterval(timer);
    }, 3000);
    checkoutPollRef.current = timer;
    return () => clearInterval(timer);
  }, [checkoutNotice, refreshProfile]);
  useEffect(() => {
    if (checkoutNotice === 'success' && isPro && checkoutPollRef.current) {
      clearInterval(checkoutPollRef.current);
      checkoutPollRef.current = null;
    }
    // Regresso do Stripe com o PRO ativo: celebração (uma vez)
    if (checkoutNotice === 'success' && isPro && !isTrainer && !celebratedRef.current) {
      celebratedRef.current = true;
      celebrate(user?.user_metadata?.full_name);
    }
  }, [checkoutNotice, isPro, isTrainer, celebrate, user]);
  // Abertura cinematográfica só na primeira abertura da sessão
  const [showSplash, setShowSplash] = useState(() => {
    try {
      return !sessionStorage.getItem(BOOT_SEEN_KEY);
    } catch {
      return true;
    }
  });
  const [bootJustEnded, setBootJustEnded] = useState(false);
  // Sem sessão a abertura passa a barra ao ecrã de entrada: um só movimento contínuo
  const [bootHandoff] = useState(() => !hasReturningSession());
  const [authIntroFrom, setAuthIntroFrom] = useState(null);

  // Fim da abertura: os cards do painel sobem em cascata com mola real (stiffness 300, damping 28)
  useLayoutEffect(() => {
    if (!bootJustEnded) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const cards = document.querySelectorAll('[data-boot-stagger] > *');
    if (!cards.length) return;
    animate(cards, { opacity: [0, 1], y: [24, 0] }, { type: 'spring', stiffness: 300, damping: 28, delay: stagger(0.06) });
  }, [bootJustEnded]);

  const [schedule, setSchedule] = useState(() => getLocalCustomPlan() || WEEKLY_SCHEDULE);
  const accessToken = session?.user?.id === user?.id ? session?.access_token : null;
  const mine = useMyTrainer({ userId: isGuest ? null : user?.id, accessToken, linkKey: hasActiveTrainer });
  const [myTrainerOpen, setMyTrainerOpen] = useState(false);
  const [completedDays, setCompletedDays] = useState(() => getCompletedDays());

  // Semana do atleta com os treinos do PT. Um treino sem dias marcados é o treino de hoje até ser feito uma vez.
  const { programs: trainerPrograms, sessions: trainerSessions, trainer: myTrainer, reply: trainerReply } = mine;
  const mergedSchedule = useMemo(() => {
    const now = new Date();
    const todayDone = completedDays.some((c) => c?.dayId === now.getDay() && c?.date === localDateKey(now));
    const doneOn = lastDoneByProgram(getWorkoutHistory(), trainerSessions);
    return mergeAssignedProgramsIntoSchedule(schedule, trainerPrograms, myTrainer?.full_name, {
      isBeginner: isBeginnerProfile(getLocalFitnessProfile()),
      latestCoachReply: trainerReply,
      today: { dayId: now.getDay(), program: pickTrainerWorkoutForToday(trainerPrograms, { doneOn, todayDone, now }) }
    }).schedule;
  }, [schedule, trainerPrograms, trainerSessions, myTrainer, trainerReply, completedDays]);

  const [currentView, setCurrentView] = useState('dashboard'); // 'dashboard' | 'active-workout'
  // Link de atleta partilhado (?u=username ou ?add=username) persiste no browser e abre Amigos
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const invited = (params.get('u') || params.get('add') || '').replace(/^@/, '').trim();
      if (invited) {
        savePendingInviteUsername(invited);
        return 'social';
      }
      if (readPendingInviteUsername()) return 'social';
      // A app nativa reabriu a meio de uma corrida (o iOS matou a webview): volta direto à corrida, que recupera
      // o percurso gravado pelo GPS nativo entretanto
      if (isNativeApp() && getActiveRunDraft()?.sessionStatus === 'running') return 'running';
      return 'dashboard';
    } catch {
      return 'dashboard';
    }
  }); // 'dashboard' | 'custom-workouts' | 'running' | 'history'
  // Ao concluir autenticação após visitar link ?u=username, encaminha para Amigos
  useEffect(() => {
    if (user && !isGuest && readPendingInviteUsername()) {
      queueMicrotask(() => setActiveTab('social'));
    }
  }, [user, isGuest]);
  // Link de convite do PT (?trainer=CODE) abre a folha de vínculo já com o código preenchido
  // O código fica guardado para sobreviver ao registo e à confirmação de e-mail (o gate privado deixa-o passar)
  const [trainerCodeFromUrl, setTrainerCodeFromUrl] = useState(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('trainer') || '';
      if (fromUrl) localStorage.setItem(PENDING_TRAINER_CODE_KEY, fromUrl);
      return fromUrl || localStorage.getItem(PENDING_TRAINER_CODE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [showLinkTrainer, setShowLinkTrainer] = useState(() => Boolean(trainerCodeFromUrl));
  const clearPendingTrainerCode = () => {
    try {
      localStorage.removeItem(PENDING_TRAINER_CODE_KEY);
    } catch {}
    setTrainerCodeFromUrl('');
  };
  useEffect(() => {
    if (hasActiveTrainer && trainerCodeFromUrl) queueMicrotask(clearPendingTrainerCode);
  }, [hasActiveTrainer, trainerCodeFromUrl]);

  // Passe VIP (?vip=CODE): persiste no armazenamento local para sobreviver ao registo e confirmação de e-mail.
  const [vipCodeFromUrl, setVipCodeFromUrl] = useState(() => {
    try {
      const url = new URL(window.location.href);
      const fromUrl = url.searchParams.get('vip') || '';
      if (fromUrl) {
        const saved = savePendingVipCode(fromUrl);
        url.searchParams.delete('vip');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        return saved;
      }
      return readPendingVipCode();
    } catch {
      return '';
    }
  });
  const vipRedeemTriedRef = useRef(new Set());
  useEffect(() => {
    // Na app iOS um código não desbloqueia PRO (App Store 3.1.1): o passe VIP só se resgata na web
    if (isNativeApp() || !user?.id || isGuest || !vipCodeFromUrl || isPro || isTrainer || isAdmin || isCeo || hasActiveTrainer) {
      return undefined;
    }
    const redeemKey = `${user.id}:${vipCodeFromUrl}`;
    if (vipRedeemTriedRef.current.has(redeemKey)) return undefined;
    vipRedeemTriedRef.current.add(redeemKey);
    let alive = true;
    redeemVipPass(vipCodeFromUrl).then(({ data }) => {
      if (!alive) return;
      if (data?.ok) {
        clearPendingVipCode();
        setVipCodeFromUrl('');
        refreshProfile();
      } else {
        clearPendingVipCode();
      }
    });
    return () => {
      alive = false;
    };
  }, [user?.id, isGuest, vipCodeFromUrl, isPro, isTrainer, isAdmin, isCeo, hasActiveTrainer, refreshProfile]);
  const [resumableDraft, setResumableDraft] = useState(() => getActiveDraft());
  const [runInProgress, setRunInProgress] = useState(false);
  const [activeWorkout, setActiveWorkout] = useState(() => resolveDraftWorkout(getActiveDraft(), getLocalCustomPlan() || WEEKLY_SCHEDULE));
  const resumableWorkout = resumableDraft ? resolveDraftWorkout(resumableDraft, mergedSchedule) : null;
  // Escudo de sequência (PRO): protege a falha recente desta semana; o Header recalcula com o dia protegido
  // Dias já tentados nesta sessão: se o aparelho não conseguir gravar o escudo (sem espaço), o efeito voltava a
  // planeá-lo, a re-renderizar e a enviar para o servidor em ciclo.
  const shieldTriedRef = useRef(new Set());
  useEffect(() => {
    if (!isPro) return;
    const protectedNow = applyStreakShields(user?.id, {
      canShield: true,
      completedDays,
      schedule,
      runsHistory: getRunsHistoryForShield()
    });
    const fresh = protectedNow.filter((d) => !shieldTriedRef.current.has(d));
    if (fresh.length) {
      fresh.forEach((d) => shieldTriedRef.current.add(d));
      setCompletedDays([...getCompletedDays()]);
    }
  }, [isPro, user?.id, completedDays, schedule]);
  const [selectedExerciseForModal, setSelectedExerciseForModal] = useState(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [showAICoachModal, setShowAICoachModal] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // O modal do Coach só é montado na primeira abertura e depois mantém-se (preserva a conversa)
  const [coachMounted, setCoachMounted] = useState(false);
  if (showAICoachModal && !coachMounted) setCoachMounted(true);

  // Pré-carrega apenas as vistas principais quando o browser estiver ocioso
  useEffect(() => {
    const primaryViews = [
      lazyImports.workout,
      lazyImports.running,
      lazyImports.social,
      lazyImports.profile,
    ];
    const prefetch = () => primaryViews.forEach((load) => load().catch(() => {}));
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(prefetch, 2500);
    return () => clearTimeout(t);
  }, []);

  // Agendador leve de lembretes de hidratação e sequência (na app nativa sincroniza no arranque e ao voltar ao primeiro plano)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const fullName = user?.user_metadata?.full_name || '';
    if (isNativeApp()) {
      let cancelled = false;
      let appHandle = null;

      const syncNativeReminders = async () => {
        if (cancelled) return;
        try {
          const [{ syncAppHydrationReminders, syncAppStreakState, syncAppDailyReminders }, widgets] = await Promise.all([
            import('./platform/nativeReminders.js'),
            import('./platform/nativeWidgets.js')
          ]);
          // Copos de água e lembretes tocados no widget entram antes dos lembretes, que dependem do total de hoje
          await widgets.applyWidgetPending();
          await Promise.all([
            syncAppHydrationReminders({ fullName }),
            syncAppStreakState({ isPro }),
            syncAppDailyReminders({ hasPro: hasProAccess }),
            widgets.syncHomeWidgets({ hasPro: hasProAccess })
          ]);
        } catch {}
      };

      // Ao sair da app os widgets recebem o estado final da sessão (treino, corrida ou água registados)
      const syncWidgetsOnly = () => {
        import('./platform/nativeWidgets.js')
          .then(async (m) => {
            await m.applyWidgetPending();
            await m.syncHomeWidgets({ hasPro: hasProAccess });
          })
          .catch(() => {});
      };

      syncNativeReminders();

      const onVis = () => {
        if (document.visibilityState === 'visible') syncNativeReminders();
        else syncWidgetsOnly();
      };
      document.addEventListener('visibilitychange', onVis);

      import('@capacitor/app')
        .then(async ({ App }) => {
          if (cancelled) return;
          const handle = await App.addListener('appStateChange', ({ isActive }) => {
            if (isActive) syncNativeReminders();
            else syncWidgetsOnly();
          });
          if (cancelled) {
            handle?.remove?.().catch?.(() => {});
            return;
          }
          appHandle = handle;
        })
        .catch(() => {});

      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', onVis);
        appHandle?.remove?.().catch?.(() => {});
      };
    }
    let alive = true;
    const checkHydration = async () => {
      if (!alive || document.visibilityState !== 'visible') return;
      try {
        const prefs = getHydrationPrefs();
        if (!prefs.enabled) return;
        const profile = getLocalFitnessProfile();
        const targetMl = Number.isFinite(prefs.customTargetMl) && prefs.customTargetMl >= 1000
          ? prefs.customTargetMl
          : computeDailyWaterTargetMl(profile?.weightKg, profile?.primaryGoal);
        const todayLog = getHydrationToday();
        const now = new Date();
        if (shouldTriggerHydrationReminder({ now, prefs, consumedMl: todayLog.consumedMl, targetMl })) {
          const sent = await sendHydrationNotification({
            remainingMl: Math.max(0, targetMl - todayLog.consumedMl),
            consumedMl: todayLog.consumedMl,
            targetMl,
            fullName
          });
          if (sent) saveHydrationPrefs({ lastNotifiedAt: now.toISOString() });
        }
      } catch {}
    };
    const intervalId = window.setInterval(checkHydration, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkHydration();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isPro, hasProAccess, user?.user_metadata?.full_name]);

  const wearableCallbackHandledRef = useRef(false);

  // Trata o retorno do fluxo OAuth de wearables (Whoop, Strava ou Garmin)
  useEffect(() => {
    if (typeof window === 'undefined' || loading || wearableCallbackHandledRef.current) return;
    const path = window.location.pathname;
    if (path.includes('/auth/callback/wearable')) {
      wearableCallbackHandledRef.current = true;
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      const returnedState = params.get('state');
      const expectedWhoopState = sessionStorage.getItem('whoop_oauth_state');
      const expectedStravaState = sessionStorage.getItem('strava_oauth_state');
      const expectedGarminState = sessionStorage.getItem('garmin_oauth_state');
      sessionStorage.removeItem('whoop_oauth_state');
      sessionStorage.removeItem('strava_oauth_state');
      sessionStorage.removeItem('garmin_oauth_state');
      const redirectUri = `${publicOrigin()}/auth/callback/wearable`;

      const callbackMap = [
        { provider: 'whoop', state: expectedWhoopState, exchange: exchangeWhoopCodeForToken },
        { provider: 'strava', state: expectedStravaState, exchange: exchangeStravaCodeForToken },
        { provider: 'garmin', state: expectedGarminState, exchange: exchangeGarminCodeForToken }
      ];
      const matched = code ? callbackMap.find((item) => item.state && returnedState === item.state) : null;

      if (!matched) {
        if (code) {
          console.warn('Estado OAuth do wearable não corresponde ao esperado; a ignorar o código recebido.');
        }
        window.history.replaceState({}, document.title, '/');
      } else {
        matched.exchange(code, redirectUri)
          .then(async (tokenData) => {
            const expiresAt = tokenData.expires_in
              ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
              : null;
            await connectWearable(user?.id, matched.provider, 'connected', {
              accessToken: tokenData.access_token,
              refreshToken: tokenData.refresh_token,
              expiresAt
            });
            sound.playLevelUp?.();
          })
          .catch((err) => {
            console.warn(`Erro no exchange de token ${matched.provider}:`, err);
          })
          .finally(() => {
            window.history.replaceState({}, document.title, '/');
            window.dispatchEvent(new Event('storage'));
          });
      }
    }
  }, [loading, user?.id]);
  const [soundEnabled, setSoundEnabled] = useState(() => getSoundPreference());
  // App exclusivamente escuro (design system AB Fitness): a classe .dark é fixa no <html>
  const isDark = true;

  // Inicializar o soundService com a preferência persistida
  useEffect(() => {
    sound.toggleSound(soundEnabled);
  }, [soundEnabled]);

  // Reenvia treinos, biometria de wearables e leads da waitlist que ficaram por sincronizar
  // no arranque e quando a ligação volta
  useEffect(() => {
    const flushWaitlist = () => {
      flushWaitlistSyncQueue().catch(() => {});
    };
    flushWaitlist();
    window.addEventListener('online', flushWaitlist);

    if (!user?.id || user.id === 'guest-local-user') {
      return () => window.removeEventListener('online', flushWaitlist);
    }

    const flushUserQueues = () => {
      // Primeiro envia o que está pendente, depois traz da nuvem o que falta neste aparelho
      flushWorkoutSyncQueue(user.id)
        .catch(() => {})
        .then(() => flushPostWorkoutCheckinQueue(user.id))
        .catch(() => {})
        .then(() => hydrateWorkoutHistory(user.id))
        .then((added) => {
          if (added > 0) setCompletedDays(getCompletedDays());
        })
        .catch(() => {});
      flushWearableSyncQueue(user.id).catch(() => {});
      flushRunsSyncQueue(user.id).catch(() => {});
      flushPlanSyncQueue(user.id).catch(() => {});
      flushFitnessProfileSync(user.id).catch(() => {});
      syncAthleteData(user.id).catch(() => {});
    };
    flushUserQueues();
    window.addEventListener('online', flushUserQueues);
    return () => {
      window.removeEventListener('online', flushWaitlist);
      window.removeEventListener('online', flushUserQueues);
    };
  }, [user?.id]);

  // Carregar plano do usuário no Supabase ao autenticar
  useEffect(() => {
    let active = true;
    if (user && user.id && user.id !== 'guest-local-user') {
      fetchUserSchedule(user.id)
        .then((userPlan) => {
          if (active && userPlan && userPlan.length > 0) {
            const hasExercises = userPlan.some((d) => Array.isArray(d.exercises) && d.exercises.length > 0);
            if (hasExercises) {
              setSchedule(userPlan);
            }
          }
        })
        .catch((err) => {
          console.warn('Erro ao carregar plano customizado:', err);
        });
    }

    // Sincroniza sempre as métricas biométricas e nível do atleta ao autenticar;
    // só abre o onboarding se não existir perfil nem na nuvem nem localmente para esta conta.
    if (user && user.id && user.id !== 'guest-local-user') {
      syncFitnessProfileOnAuth(user.id)
        .then((profile) => {
          if (active && !profile) setShowOnboardingModal(true);
        })
        .catch(() => {
          if (active && !getLocalFitnessProfile() && !getSavedUserProfile()) {
            setShowOnboardingModal(true);
          }
        });
    } else if (isGuest && !getSavedUserProfile() && !getLocalFitnessProfile()) {
      setShowOnboardingModal(true);
    }

    return () => {
      active = false;
    };
  }, [user, isGuest]);

  // Treino à espera de confirmação para descartar o que está em curso (folha de app, não window.confirm)
  const [pendingStart, setPendingStart] = useState(null);
  const handleStartWorkout = (workout, opts) => {
    const discardConfirmed = opts?.discardConfirmed === true;
    // Há um treino de outro dia por acabar: abrir este escrevia por cima do rascunho sem aviso
    const pending = getActiveDraft();
    const targetDayId = workout?.dayId ?? workout?.id;
    const pendingHasSets = Object.values(pending?.exercisesData || {}).some(
      (sets) => Array.isArray(sets) && sets.some((st) => st?.completed || st?.done)
    );
    if (pending && pending.workoutDayId !== targetDayId && pendingHasSets) {
      if (!discardConfirmed) {
        setPendingStart(workout);
        return;
      }
      saveActiveDraft(null);
      setResumableDraft(null);
      cancelRestEndNotification();
      endRestLiveActivity({ immediate: true });
    }
    setActiveWorkout(workout);
    setCurrentView('active-workout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
    setActiveWorkout(null);
    setResumableDraft(getActiveDraft());
    setCompletedDays(getCompletedDays());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleSound = (val) => {
    setSoundEnabled(val);
    saveSoundPreference(val);
  };

  // Modo do separador Treino: plano da semana ou treinos personalizados
  const [trainMode, setTrainMode] = useState('plan');

  const handleTabChange = (tab) => {
    // Destinos antigos: Criar vive agora dentro de Treino e o Histórico dentro do Perfil
    if (tab === 'custom-workouts') {
      setTrainMode('custom');
      tab = 'dashboard';
    } else if (tab === 'history') {
      tab = 'profile';
    }
    if (tab === 'guide') {
      setShowGuideModal(true);
    } else if (tab === 'admin') {
      setCurrentView('admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (currentView === 'admin') {
        setCurrentView('dashboard');
      }
      setActiveTab(tab);
    }
  };

  // Pedidos de navegação de fora da árvore (ex.: celebração PRO > "Ver o meu mesociclo"): abre Treino e desce até à âncora
  useEffect(() => {
    const onNavigate = (e) => {
      if (currentView !== 'dashboard' && currentView !== 'admin') return;
      const { tab = 'dashboard', anchor } = e.detail || {};
      if (currentView === 'admin') setCurrentView('dashboard');
      consumePendingWidgetTarget();
      setActiveTab(tab);
      if (anchor) {
        // Secções carregadas à parte (ex.: lembretes vindos de um widget) podem ainda não estar no DOM
        let tries = 0;
        const scrollToAnchor = () => {
          const el = document.getElementById(anchor);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          else if (++tries < 8) setTimeout(scrollToAnchor, 300);
        };
        setTimeout(scrollToAnchor, 450);
      }
    };
    window.addEventListener('ab:navigate', onNavigate);
    // Toque num widget com a app fechada: o pedido chegou antes de a árvore montar
    if (currentView === 'dashboard') {
      const pending = consumePendingWidgetTarget();
      if (pending) queueMicrotask(() => onNavigate({ detail: pending }));
    }
    return () => window.removeEventListener('ab:navigate', onNavigate);
  }, [currentView]);

  // Treinos abertos de fora do separador Treino (ex.: força para corredores na Corrida)
  const startWorkoutRef = useRef(handleStartWorkout);
  useEffect(() => {
    startWorkoutRef.current = handleStartWorkout;
  });
  useEffect(() => {
    const onStart = (e) => {
      const workout = e.detail?.workout;
      if (workout) startWorkoutRef.current(workout);
    };
    window.addEventListener('ab:start-workout', onStart);
    return () => window.removeEventListener('ab:start-workout', onStart);
  }, []);

  // Deslizar entre separadores (Treino, Corrida, Amigos, Perfil) como no Instagram. Parado com corrida em curso
  // no separador Corrida e fora do painel principal; mapas, carrosséis e folhas abertas ficam com o gesto.
  const tabPagerRef = useRef(null);
  useHorizontalPager(
    tabPagerRef,
    (dir) => {
      const next = TAB_ORDER[TAB_ORDER.indexOf(activeTab) + dir];
      if (!next) {
        // Antes do primeiro separador fica o menu lateral (como no Instagram)
        if (dir < 0) {
          setIsSidebarOpen(true);
          return true;
        }
        return false;
      }
      handleTabChange(next);
      return true;
    },
    { enabled: currentView === 'dashboard' && !(runInProgress && activeTab === 'running') }
  );

  // Borda esquerda abre o menu lateral em qualquer separador
  useEdgeSwipe(() => setIsSidebarOpen(true), { enabled: currentView === 'dashboard' && !isSidebarOpen && !(runInProgress && activeTab === 'running') });

  // Troca de separador com entrada do lado certo (Web Animations: só transform e opacity)
  const prevTabRef = useRef(activeTab);
  useEffect(() => {
    const prev = prevTabRef.current;
    prevTabRef.current = activeTab;
    const el = tabPagerRef.current;
    if (!el || prev === activeTab || typeof el.animate !== 'function') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dir = TAB_ORDER.indexOf(activeTab) > TAB_ORDER.indexOf(prev) ? 1 : -1;
    el.animate(
      [
        { transform: `translate3d(${dir * 28}px,0,0)`, opacity: 0.4 },
        { transform: 'translate3d(0,0,0)', opacity: 1 }
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }, [activeTab]);

  // Callback ao finalizar questionário de personalização de treinos
  const handleOnboardingComplete = (customizedPlan) => {
    setSchedule(customizedPlan);
    // Guarda sempre localmente (também em modo convidado); sincroniza com o Supabase só com sessão
    saveCustomUserPlan(user?.id, customizedPlan).catch((err) => {
      console.warn('Erro ao salvar plano no Supabase:', err);
    });
  };

  // Callback para aplicar treino do AB Coach em um dia específico da semana
  const handleAssignToSchedule = async (dayNumber, workout) => {
    const updated = schedule.map((d) => {
      const match = d.dayId === dayNumber || d.dayNumber === dayNumber;
      if (match) {
        return {
          ...d,
          title: workout.title,
          focus: workout.focus,
          duration: workout.duration,
          intensity: workout.intensity,
          badge: workout.badge,
          isRestDay: false,
          exercises: workout.exercises
        };
      }
      return d;
    });
    setSchedule(updated);
    if (user?.id && user.id !== 'guest-local-user') {
      try {
        await saveCustomUserPlan(user.id, updated);
      } catch (err) {
        console.warn('Erro ao salvar plano customizado no Supabase:', err);
      }
    }
  };

  // 1. Tela de Apresentação & Carregamento com Animação do Logo e Boas-Vindas
  if (showSplash) {
    return (
      <>
      {/* Resolve o ecrã de entrada durante a abertura, para a passagem não ter um frame vazio */}
      {bootHandoff && (
        <Suspense fallback={null}>
          <div hidden aria-hidden="true">
            <AuthScreen />
          </div>
        </Suspense>
      )}
      <BootSequence
        handoff={bootHandoff}
        onFinish={(rect) => {
          if (bootHandoff) setAuthIntroFrom(rect || null);
          setShowSplash(false);
          setBootJustEnded(true);
        }}
      />
      </>
    );
  }

  // 2. Aguarda autenticação caso a splash finalize antes do Supabase
  if (loading) {
    // A meio da passagem para o ecrã de entrada, sem logótipo pelo meio
    if (authIntroFrom) return <div className="min-h-dvh bg-app" />;
    return (
      <div className="min-h-dvh bg-app flex flex-col items-center justify-center p-6 safe-top safe-bottom text-center select-none">
        <ABLogo size={76} showText={true} />
      </div>
    );
  }

  // 3. Modo Fechado para Marketing / Lançamento Privado
  // Entram: admin/CEO, personal trainers (role coach), alunos com vínculo ativo a um PT e contas PRO liberadas.
  // Quem chega com convite de PT (?trainer=CODE) só vê o registo e a folha de vínculo até concluir.
  // Todos os restantes visitantes vêem o ecrã de Acesso Privado VIP.
  const isGateMember = Boolean(isAdmin || isCeo || isTrainer || hasActiveTrainer || isPro);
  // Só em `vite dev`: tools/marketing/capture-ui.mjs liga esta flag para capturar telas internas reais.
  const isMarketingCapture = import.meta.env.DEV && localStorage.getItem('ab_fitness_marketing_capture_v1') === 'true';

  if (PRIVATE_LAUNCH_MODE && !isGateMember && !isMarketingCapture) {
    if (trainerCodeFromUrl && !isGuest) {
      return (
        <Suspense fallback={<div className="min-h-dvh bg-app flex items-center justify-center"><ABLogo size={76} showText={true} /></div>}>
          {user ? (
            <div className="min-h-dvh bg-app">
              <LinkTrainerSheet initialCode={trainerCodeFromUrl} onClose={clearPendingTrainerCode} onLinked={refreshProfile} />
            </div>
          ) : (
            <AuthScreen hideGuest />
          )}
        </Suspense>
      );
    }
    return (
      <Suspense fallback={<div className="min-h-dvh bg-app flex items-center justify-center"><ABLogo size={76} showText={true} /></div>}>
        <PrivateLaunchScreen
          initialVipCode={vipCodeFromUrl}
          onVipRedeemed={() => {
            clearPendingVipCode();
            setVipCodeFromUrl('');
            refreshProfile();
          }}
        />
      </Suspense>
    );
  }

  // 4. Proteção de Rota normal (quando o lançamento privado for desativado)
  if (!user && !isGuest) {
    return (
      <Suspense fallback={authIntroFrom ? <div className="min-h-dvh bg-app" /> : <div className="min-h-dvh bg-app flex items-center justify-center"><ABLogo size={76} showText={true} /></div>}>
        <AuthScreen introFrom={authIntroFrom} />
      </Suspense>
    );
  }

  // 3. Aplicação com Sessão Ativa (Dashboard & Treinos)
  // Admin/Trainer Hub/Treino Ativo desenham o próprio layout de largura (max-w-5xl/6xl internos) —
  // em desktop não ficam presos ao contentor max-w-5xl do painel principal, só o painel comum fica.
  const isFullScreenView = currentView === 'active-workout' || currentView === 'admin' || currentView === 'trainer-hub';
  return (
    <div className="dark min-h-dvh bg-app text-zinc-100 font-sans selection:bg-zinc-200 selection:text-black antialiased flex flex-col justify-between transition-colors duration-200 lg:flex-row lg:justify-start">
      <Sidebar
        activeTab={activeTab}
        currentView={currentView}
        onTabChange={handleTabChange}
        onOpenTrainerHub={() => {
          setCurrentView('trainer-hub');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAdmin={() => {
          setCurrentView('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAICoach={() => setShowAICoachModal(true)}
        onOpenAccountDrawer={() => setIsSidebarOpen(true)}
        completedDays={completedDays}
        schedule={schedule}
      />
      {/* Contentor Principal Adaptativo (Mobile até Desktop) */}
      <div className={`w-full min-h-dvh bg-app relative flex flex-col justify-between transition-colors duration-200 lg:flex-1 lg:min-w-0 ${isFullScreenView ? '' : 'max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto sm:border-x border-white/[0.06]'}`}>

        {/* Visualização de Treino Ativo */}
        {currentView === 'active-workout' && activeWorkout ? (
          <ErrorBoundary scope="active-workout" onReset={handleBackToDashboard}>
            <Suspense fallback={<TabFallback />}>
              <ActiveWorkout
                workout={activeWorkout}
                onBackToDashboard={handleBackToDashboard}
              />
            </Suspense>
          </ErrorBoundary>
        ) : currentView === 'admin' ? (
          <ErrorBoundary scope="admin" onReset={() => setCurrentView('dashboard')}>
            <Suspense fallback={<TabFallback />}>
              <AdminDashboard
                onBackToWorkout={() => {
                  setCurrentView('dashboard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </Suspense>
          </ErrorBoundary>
        ) : currentView === 'trainer-hub' ? (
          <ErrorBoundary scope="trainer-hub" onReset={() => setCurrentView('dashboard')}>
            <Suspense fallback={<TabFallback />}>
              <TrainerHubView
                onBack={() => {
                  setCurrentView('dashboard');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          /* Visualização do Painel Principal */
          <>
            <div ref={tabPagerRef} className="pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] sm:pb-32 flex-1">
              <Header
                activeTab={activeTab}
                currentView={currentView}
                onNavigateTab={handleTabChange}
                completedDays={completedDays}
                schedule={schedule}
                onOpenSidebar={() => setIsSidebarOpen(true)}
                onOpenAICoach={() => {
                  sound.playTick();
                  setShowAICoachModal(true);
                }}
              />

              {!isNativeApp() && <InstallPrompt />}

              {checkoutNotice && (
                <div role="status" className="max-w-5xl mx-auto w-full px-4 mt-3">
                  <div className="flex items-center justify-between gap-3 bg-surface-2 border-l-2 border-accent-hover rounded-r-xl px-3.5 py-2.5">
                    <p className="text-[13px] text-white">
                      {checkoutNotice === 'cancel'
                        ? tr('home:app.pagamentoCanceladoNadaFoi')
                        : checkoutNotice === 'billing'
                          ? tr('home:app.subscricaoAtualizadaAsAlteracoes')
                          : isTrainer && isPro
                            ? tr('home:app.planoAtivoOTrainer')
                            : isPro
                              ? tr('home:app.proAtivoObrigadoPela')
                              : tr('home:app.pagamentoRecebidoOPlano')}
                    </p>
                    <button type="button" onClick={() => setCheckoutNotice(null)} className="shrink-0 text-xs font-medium text-zinc-400 hover:text-white">
                      {tr('home:app.fechar')}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'dashboard' && resumableWorkout && (
                <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto w-full px-4 sm:px-6 mt-3">
                  <div className="bg-surface border border-accent-hover rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        {tr('home:app.treinoEmCurso', { draftElapsed: formatDraftElapsed(resumableDraft?.elapsedSeconds) })}
                      </p>
                      <p className="text-sm font-semibold text-white truncate">
                        {planText(resumableWorkout.title || resumableWorkout.name)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartWorkout(resumableWorkout)}
                        className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold hover:bg-zinc-200 active:scale-[0.97] transition-[background-color,transform] duration-150 ease-out inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{tr('home:app.retomar')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          saveActiveDraft(null);
                          setResumableDraft(null);
                          cancelRestEndNotification();
                          endRestLiveActivity({ immediate: true });
                        }}
                        aria-label={tr('home:app.descartarTreinoEmCurso')}
                        title={tr('home:app.descartar')}
                        className="min-h-[44px] px-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{tr('home:app.descartar')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'dashboard' && user && !isGuest && (
                <MyTrainerRow mine={mine} onOpen={() => setMyTrainerOpen(true)} />
              )}

              {activeTab === 'dashboard' && <TrainModeSwitch mode={trainMode} onChange={setTrainMode} />}

              {activeTab === 'dashboard' && trainMode === 'plan' && (
                <WeeklyDashboard
                  completedDays={completedDays}
                  onStartWorkout={handleStartWorkout}
                  onViewExercise={(ex) => setSelectedExerciseForModal(ex)}
                  onApplyPlan={handleOnboardingComplete}
                  schedule={mergedSchedule}
                  basePlan={schedule}
                  hasTrainer={Boolean(mine.trainer)}
                />
              )}

              <ErrorBoundary key={activeTab} scope={`tab-${activeTab}`} compact>
                <Suspense fallback={<TabFallback />}>
                  {activeTab === 'dashboard' && trainMode === 'custom' && (
                    <CustomWorkoutsHub
                      onStartWorkout={handleStartWorkout}
                      onViewExercise={(ex) => setSelectedExerciseForModal(ex)}
                    />
                  )}

                  {activeTab === 'profile' && <ProfileView />}

                  {activeTab === 'social' && <SocialHub onNavigateTab={handleTabChange} />}
                </Suspense>
              </ErrorBoundary>

              {/* Corrida fora da boundary dos separadores: com corrida em curso fica montada (escondida) noutros
                  separadores, para o GPS e o cronómetro continuarem */}
              {(activeTab === 'running' || runInProgress) && (
                <div hidden={activeTab !== 'running'}>
                  <ErrorBoundary scope="tab-running" compact>
                    <Suspense fallback={<TabFallback />}>
                      <RunningHub isDark={isDark} onActiveChange={setRunInProgress} />
                    </Suspense>
                  </ErrorBoundary>
                </div>
              )}
            </div>

            {/* Barra de Navegação Inferior Ergonómica */}
            <Navigation
              activeTab={activeTab}
              onTabChange={handleTabChange}
            />
          </>
        )}

        <AnimatePresence>
          {pendingStart && (
            <ConfirmSheet
              key="confirm-discard-workout"
              title={tr('home:app.tensUmTreinoPor')}
              message={tr('home:app.seAbriresEsteO')}
              confirmLabel={tr('home:app.descartarEAbrir')}
              onCancel={() => setPendingStart(null)}
              onConfirm={() => {
                const next = pendingStart;
                setPendingStart(null);
                handleStartWorkout(next, { discardConfirmed: true });
              }}
            />
          )}
        </AnimatePresence>
        {/* Modal de Demonstração Biomecânica de Exercício */}
        <AnimatePresence>
          {selectedExerciseForModal && (
            <Suspense key="exercise-modal" fallback={null}>
              <ExerciseModal
                exercise={selectedExerciseForModal}
                onClose={() => setSelectedExerciseForModal(null)}
              />
            </Suspense>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {myTrainerOpen && mine.trainer && (
            <Suspense key="my-trainer" fallback={null}>
              <MyTrainerSheet
                userId={user?.id}
                mine={mine}
                onClose={() => setMyTrainerOpen(false)}
                onStartProgram={(program) => {
                  setMyTrainerOpen(false);
                  // O treino que já é o de hoje arranca a partir do dia, para o dia ficar feito
                  handleStartWorkout(
                    mergedSchedule.find((d) => d.dayId === new Date().getDay() && d.assignedProgramId === program.id) ||
                      assignedProgramToWorkout(program, mine.trainer?.full_name, { isBeginner: isBeginnerProfile(getLocalFitnessProfile()), latestCoachReply: mine.reply })
                  );
                }}
                onUseOtherCode={() => {
                  setMyTrainerOpen(false);
                  setShowLinkTrainer(true);
                }}
                onUnlinked={() => {
                  setMyTrainerOpen(false);
                  mine.reload();
                  refreshProfile();
                }}
              />
            </Suspense>
          )}
        </AnimatePresence>

        {/* Folha de vínculo ao PT a partir de um link de convite (?trainer=CODE) */}
        {showLinkTrainer && !isTrainer && (
          <Suspense fallback={null}>
            <LinkTrainerSheet initialCode={trainerCodeFromUrl} onClose={() => setShowLinkTrainer(false)} onLinked={() => { refreshProfile(); mine.reload(); }} />
          </Suspense>
        )}

        {/* Modal de Manuais do Atleta & Performance Especializados */}
        {showGuideModal && (
          <Suspense fallback={null}>
            <AthleteManualModal
              onClose={() => setShowGuideModal(false)}
            />
          </Suspense>
        )}

        {/* Modal de Onboarding & Personalização de Metas */}
        {showOnboardingModal && (
          <Suspense fallback={<div className="fixed inset-0 z-[70] bg-app" />}>
          <OnboardingCoach
            userId={user?.id}
            userName={(user?.user_metadata?.full_name || '').split(' ')[0] || ''}
            onClose={() => setShowOnboardingModal(false)}
            onPlanReady={handleOnboardingComplete}
            onComplete={() => {
              setShowOnboardingModal(false);
              setCurrentView('dashboard');
              setActiveTab('dashboard');
              window.scrollTo({ top: 0 });
              // Com o plano pessoal no ecrã, a apresentação do PRO uma única vez (82% dos testes começam no dia da instalação).
              // Quem disser "Continuar grátis" volta a ver o convite no fim do 1.º treino (CelebrationModal, PRO_INTRO_KEY)
              if (user && !isGuest && !hasProAccess && !hasSeenOnce(PRO_ONBOARDING_KEY)) {
                markSeenOnce(PRO_ONBOARDING_KEY);
                setTimeout(() => openExperience({ source: 'onboarding' }), 450);
              }
            }}
          />
          </Suspense>
        )}

        {/* Modal do AB Coach IA — Treinador Biomecânico */}
        {coachMounted && (
          <Suspense fallback={null}>
            <AICoachModal
              isOpen={showAICoachModal}
              onClose={() => setShowAICoachModal(false)}
              onStartWorkout={handleStartWorkout}
              onViewExercise={(ex) => setSelectedExerciseForModal(ex)}
              onSaveToSchedule={handleAssignToSchedule}
              onOpenAuth={() => {
                // Se o usuário estiver em modo convidado e quiser autenticar
                try {
                  localStorage.removeItem('ab_fitness_guest_mode_v1');
                  localStorage.removeItem('ab_fitness_guest_mode');
                  window.location.reload();
                } catch {}
              }}
            />
          </Suspense>
        )}

        {/* Gaveta lateral: gestão do atleta, acessível a partir do Header em qualquer ecrã.
            Em Suspense (fallback null) para sair do bundle principal sem mudar quando monta. */}
        <Suspense fallback={null}>
          <SidebarDrawer
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onNavigateTab={handleTabChange}
            onOpenCustomize={() => setShowOnboardingModal(true)}
            onOpenGuide={() => setShowGuideModal(true)}
            onOpenAICoach={() => setShowAICoachModal(true)}
            onOpenAdmin={() => {
              setCurrentView('admin');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenTrainerHub={() => {
              setCurrentView('trainer-hub');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            trainerName={mine.trainer ? mine.trainer.full_name || tr('home:myTrainer.oTeuTreinador') : ''}
            onOpenMyTrainer={() => setMyTrainerOpen(true)}
            onTrainerLinked={mine.reload}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            completedDays={completedDays}
            schedule={schedule}
          />
        </Suspense>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary scope="root">
      <AuthProvider>
        <ProPaywallProvider>
          <AppContent />
        </ProPaywallProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
