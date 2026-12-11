import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { supabase, isSupabaseConfigured, OPENED_FROM_RECOVERY_LINK } from '../lib/supabase';
import { AuthContext } from './authContextDef';
import { CONSENT_VERSION } from '../legal/config';
import { PRIVATE_LAUNCH_MODE } from '../config/launchMode';
import { claimLocalDataOwner, clearUserScopedData, GUEST_USER_ID } from '../utils/userDataReset';
import { isRepeatedSignupResponse } from '../utils/vipPass.js';
import { OFFLINE_AUTH_WAIT_MS, readStoredSession, resolveInitialSession } from '../utils/offlineSession.js';
import { readRoleCache, writeRoleCache } from '../utils/roleCache.js';

import { publicOrigin, isNativeApp } from '../platform/native.js';
import SocialConsentGate, { needsSocialConsentCheck } from '../components/legal/SocialConsentGate';
import { appleCredential, nativeWebAuth, NATIVE_REDIRECT_URL } from '../platform/socialAuth.js';
import { tr, currentLocale, onLocaleChange } from '../i18n/tr.js';
const GUEST_STORAGE_KEY = 'ab_fitness_guest_mode_v1';
const GUEST_USER = Object.freeze({
  id: GUEST_USER_ID,
  email: 'atleta@abfitness.app',
  user_metadata: {
    // Nome no idioma da app, lido na hora
    get full_name() {
      return tr('common:guestName');
    }
  }
});
const hasStoredGuestFlag = () => {
  try {
    return !PRIVATE_LAUNCH_MODE && localStorage.getItem(GUEST_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};
const PasswordRecoverySheet = lazy(() => import('../components/PasswordRecoverySheet.jsx'));

export function AuthProvider({ children }) {
  const [isGuest, setIsGuest] = useState(hasStoredGuestFlag);
  const [user, setUser] = useState(() => (hasStoredGuestFlag() ? GUEST_USER : null));
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const configured = isSupabaseConfigured();

  // Papel lido do servidor (public.profiles.role). Nunca de user_metadata, que o próprio utilizador pode editar.
  const [roleState, setRoleState] = useState({ userId: null, role: null });
  // Incrementar força nova leitura do perfil (ex.: depois de vincular a um PT, que ativa o trial)
  const [profileVersion, setProfileVersion] = useState(0);
  const [passwordRecovery, setPasswordRecovery] = useState(OPENED_FROM_RECOVERY_LINK);
  const refreshProfile = useCallback(() => setProfileVersion((v) => v + 1), []);
  const userId = user?.id;
  useEffect(() => {
    let active = true;
    if (!configured || !supabase || !userId || userId === 'guest-local-user') return undefined;
    // select('*'): colunas novas (trial_ends_at, timezone) podem ainda não existir se a migration não correu
    Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.rpc('get_my_trainer')
    ]).then(([{ data, error }, trainerRes]) => {
      if (!active) return;
      if (error) console.warn('Não foi possível ler o papel do utilizador:', error.message);
      // Sem rede: mantém o estatuto da última leitura (quem paga o PRO não passa a grátis offline)
      const cached = error && !data ? readRoleCache(userId) : null;
      if (cached) {
        setRoleState(cached);
        return;
      }
      const next = {
        userId,
        role: data?.role || null,
        isPro: Boolean(data?.is_pro || data?.is_premium),
        // Cliente Stripe associado: mostra "Gerir subscrição" (portal) em vez de um novo checkout
        hasSubscription: Boolean(data?.stripe_customer_id),
        trainerSubscriptionActive: Boolean(data?.trainer_subscription_active),
        trialEndsAt: data?.trial_ends_at || null,
        isTrialActive: Boolean(data?.trial_ends_at && new Date(data.trial_ends_at).getTime() > Date.now()),
        trialDaysLeft: data?.trial_ends_at ? Math.ceil((new Date(data.trial_ends_at).getTime() - Date.now()) / 86400000) : null,
        hasActiveTrainer: Boolean(!trainerRes?.error && Array.isArray(trainerRes?.data) && trainerRes.data.length > 0),
        suspendedAt: data?.suspended_at || null,
        suspendedReason: data?.suspended_reason || null
      };
      setRoleState(next);
      if (!error) writeRoleCache(next);
      // Fuso do aparelho no perfil: o servidor agrupa streak e estatísticas por dia local
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (data && 'timezone' in data && tz && data.timezone !== tz) {
        supabase.from('profiles').update({ timezone: tz }).eq('id', userId).then(() => {});
      }
    }).catch(() => {
      if (active) setRoleState(readRoleCache(userId) || { userId, role: null });
    });
    return () => {
      active = false;
    };
  }, [configured, userId, profileVersion]);

  useEffect(() => {
    let mounted = true;

    async function initSession() {
      if (!configured || !supabase) {
        setLoading(false);
        return;
      }

      const applySession = (initialSession) => {
        setSession(initialSession);
        if (initialSession?.user) {
          setUser(initialSession.user);
          setIsGuest(false);
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } else if (hasStoredGuestFlag()) {
          setUser(GUEST_USER);
          setIsGuest(true);
        } else {
          setUser(null);
        }
      };

      // Sem rede, a renovação da sessão demora ~30 s: ao fim de 4 s abre já com a sessão guardada (utils/offlineSession.js)
      const waitTimer = readStoredSession(supabase.storageKey)
        ? setTimeout(() => {
            const stored = readStoredSession(supabase.storageKey);
            if (mounted && stored) {
              applySession(stored);
              setLoading(false);
            }
          }, OFFLINE_AUTH_WAIT_MS)
        : null;

      try {
        const { data: { session: initialSession }, error } = await supabase.auth.getSession();
        if (error) {
          console.warn('Erro ao obter sessão do Supabase:', error.message);
        }
        if (mounted) {
          // Lida depois do getSession: se a sessão foi revogada, o Supabase já a apagou e não há sessão guardada
          applySession(resolveInitialSession({ session: initialSession, error, stored: readStoredSession(supabase.storageKey) }).session);
        }
      } catch (err) {
        console.error('Falha na inicialização da autenticação:', err);
      } finally {
        if (waitTimer) clearTimeout(waitTimer);
        if (mounted) setLoading(false);
      }
    }

    initSession();

    // Ouvir alterações de estado de autenticação (LOGIN, LOGOUT, TOKEN_REFRESHED)
    let authListener = null;
    if (configured && supabase) {
      const { data } = supabase.auth.onAuthStateChange((event, currentSession) => {
        // A sessão inicial é decidida no initSession (que mantém a sessão guardada quando falta a rede)
        if (!mounted || event === 'INITIAL_SESSION') return;
        if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
        setSession(currentSession);
        if (currentSession?.user) {
          setUser(currentSession.user);
          setIsGuest(false);
          localStorage.removeItem(GUEST_STORAGE_KEY);
        } else if (event !== 'SIGNED_OUT' && hasStoredGuestFlag()) {
          setUser(GUEST_USER);
          setIsGuest(true);
        } else {
          setUser(null);
        }
      });
      authListener = data.subscription;
    }

    return () => {
      mounted = false;
      if (authListener) authListener.unsubscribe();
    };
  }, [configured]);

  // Idioma da app guardado na conta (user_metadata.locale): os e-mails (resumo semanal, confirmação, recuperação) saem nele.
  // Vale para qualquer login (e-mail, Apple, Google) e volta a gravar quando o idioma muda nas Definições.
  // Fora do onAuthStateChange: chamar o Supabase dentro desse callback pode bloquear o cliente.
  const sessionUserId = session?.user?.id;
  const storedLocale = session?.user?.user_metadata?.locale;
  useEffect(() => {
    if (!configured || !supabase || !sessionUserId) return undefined;
    const syncLocale = () => {
      const locale = currentLocale();
      if (storedLocale === locale) return;
      supabase.auth.updateUser({ data: { locale } }).catch(() => {});
    };
    syncLocale();
    return onLocaleChange(syncLocale);
  }, [configured, sessionUserId, storedLocale]);

  // Login com Email e Senha
  const signInWithEmail = async (email, password) => {
    if (!configured || !supabase) {
      throw new Error('Supabase não configurado. Por favor, adicione as chaves no ambiente.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    setUser(data.user);
    setSession(data.session);
    setIsGuest(false);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    return data;
  };

  // Cadastro de Novo Usuário
  const signUpWithEmail = async (email, password, fullName, consent = null) => {
    if (!configured || !supabase) {
      throw new Error('Supabase não configurado. Por favor, adicione as chaves no ambiente.');
    }

    // Redirecionamento explícito para o AB Fitness após confirmação de e-mail
    const redirectUrl = typeof window !== 'undefined' && window.location.origin
      ? `${publicOrigin()}/`
      : 'https://www.abfitness.app/';

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName || email.split('@')[0],
          locale: currentLocale(),
          // Registo do consentimento (copiado para public.user_consents por trigger no servidor)
          ...(consent?.terms && consent?.health
            ? { consent_terms_at: new Date().toISOString(), consent_health_at: new Date().toISOString(), consent_version: CONSENT_VERSION }
            : {}),
        },
      },
    });
    if (error) throw error;
    if (isRepeatedSignupResponse(data)) {
      const repeatedErr = new Error('User already registered');
      repeatedErr.code = 'user_already_exists';
      throw repeatedErr;
    }
    if (data.session) {
      setUser(data.user);
      setSession(data.session);
      setIsGuest(false);
      localStorage.removeItem(GUEST_STORAGE_KEY);
    }
    return data;
  };

  const adoptSession = (data) => {
    setUser(data.user);
    setSession(data.session);
    setIsGuest(false);
    localStorage.removeItem(GUEST_STORAGE_KEY);
    return data;
  };

  // Entrar com a Apple (só na app iOS): folha nativa, token validado pelo Supabase com o nonce original
  const signInWithApple = async () => {
    if (!configured || !supabase) throw new Error('Supabase não configurado.');
    const { token, nonce, fullName } = await appleCredential();
    if (!token) throw new Error('A Apple não devolveu o token.');
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce });
    if (error) throw error;
    // A Apple só envia o nome na primeira autorização: guarda-o se a conta ainda não tem nome
    if (fullName && !data.user?.user_metadata?.full_name) {
      const { data: updated } = await supabase.auth.updateUser({ data: { full_name: fullName } });
      if (updated?.user) data.user = updated.user;
    }
    return adoptSession(data);
  };

  // Entrar com o Google: no site redireciona; na app abre a folha segura do iOS e volta com a sessão
  const signInWithGoogle = async () => {
    if (!configured || !supabase) throw new Error('Supabase não configurado.');
    if (!isNativeApp()) {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${publicOrigin()}/` } });
      if (error) throw error;
      return null;
    }
    const { data: oauth, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: NATIVE_REDIRECT_URL, skipBrowserRedirect: true }
    });
    if (error) throw error;
    const back = await nativeWebAuth(oauth.url);
    if (back.error) throw new Error(back.error);
    const result = back.code
      ? await supabase.auth.exchangeCodeForSession(back.code)
      : await supabase.auth.setSession({ access_token: back.accessToken, refresh_token: back.refreshToken });
    if (result.error) throw result.error;
    return adoptSession(result.data);
  };

  // Repor palavra-passe: envia o link por e-mail (abre no site; a nova palavra-passe serve também na app)
  const requestPasswordReset = async (emailToReset) => {
    if (!configured || !supabase) {
      throw new Error('Supabase não configurado. Por favor, adicione as chaves no ambiente.');
    }
    const targetEmail = (emailToReset || '').trim();
    if (!targetEmail) {
      throw new Error('Escreve primeiro o teu e-mail.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, { redirectTo: `${publicOrigin()}/` });
    if (error) throw error;
  };

  // Define a nova palavra-passe depois de abrir o link de recuperação
  const updatePassword = async (newPassword) => {
    if (!configured || !supabase) throw new Error('Supabase não configurado.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setPasswordRecovery(false);
  };

  const cancelPasswordRecovery = () => setPasswordRecovery(false);

  // Reenviar e-mail de confirmação
  const resendConfirmationEmail = async (emailToResend) => {
    if (!configured || !supabase) {
      throw new Error('Supabase não configurado. Por favor, adicione as chaves no ambiente.');
    }
    const targetEmail = (emailToResend || '').trim();
    if (!targetEmail) {
      throw new Error('Indique o e-mail para o qual pretende reenviar a confirmação.');
    }
    const redirectUrl = typeof window !== 'undefined' && window.location.origin
      ? `${publicOrigin()}/`
      : 'https://www.abfitness.app/';

    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: targetEmail,
      options: {
        emailRedirectTo: redirectUrl,
      },
    });
    if (error) throw error;
    return data;
  };

  // Confirmar o registo com o código de 8 dígitos do e-mail (alternativa ao link)
  const verifySignupCode = async (targetEmail, code) => {
    if (!configured || !supabase) throw new Error('Supabase não configurado.');
    const token = String(code || '').replace(/\D/g, '');
    const { data, error } = await supabase.auth.verifyOtp({ email: (targetEmail || '').trim(), token, type: 'signup' });
    if (error) throw error;
    if (data.session) {
      setUser(data.user);
      setSession(data.session);
      setIsGuest(false);
      localStorage.removeItem(GUEST_STORAGE_KEY);
    }
    return data;
  };

  // Dados locais pertencem a uma conta: se entrar outra conta neste aparelho, limpa antes de misturar históricos
  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    claimLocalDataOwner(userId).then((cleared) => {
      if (cleared && !cancelled) window.location.reload();
    }).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  /**
   * Logout. Numa conta real tenta enviar o que está por sincronizar (até 5 s), apaga do aparelho os dados
   * da conta (histórico, corridas, perfil, fotos, wearables...) e recarrega a app sem estado em memória.
   * `accountDeleted: true` apaga também as filas por sincronizar (a conta já não existe).
   * O modo convidado mantém os dados locais, que são a única cópia.
   */
  const signOut = async ({ accountDeleted = false } = {}) => {
    const previousUserId = user?.id;
    const isRealAccount = Boolean(previousUserId && previousUserId !== GUEST_USER_ID);

    if (isRealAccount && !accountDeleted && configured && supabase) {
      try {
        const [{ flushWorkoutSyncQueue, flushPlanSyncQueue }, { flushRunsSyncQueue }, { flushPostWorkoutCheckinQueue }] = await Promise.all([
          import('../services/workoutService'),
          import('../services/runningSyncService'),
          import('../services/trainerService')
        ]);
        await Promise.race([
          Promise.allSettled([
            flushWorkoutSyncQueue(previousUserId).then(() => flushPostWorkoutCheckinQueue(previousUserId)),
            flushRunsSyncQueue(previousUserId),
            flushPlanSyncQueue(previousUserId)
          ]),
          new Promise((resolve) => setTimeout(resolve, 5000))
        ]);
      } catch {
        // Sem rede: as filas ficam no aparelho e são enviadas no próximo login desta conta
      }
    }

    // Limpa a flag de convidado antes de terminar sessão para não restaurar o utilizador local no evento SIGNED_OUT
    setIsGuest(false);
    localStorage.removeItem(GUEST_STORAGE_KEY);

    try {
      if (configured && supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      setUser(null);
      setSession(null);
      setIsGuest(false);
      localStorage.removeItem(GUEST_STORAGE_KEY);
      localStorage.removeItem('ab_wearable_connections_v1');
      localStorage.removeItem('ab_wearable_biometrics_v1');
      if (isRealAccount) {
        await clearUserScopedData({ keepPendingSync: !accountDeleted });
        window.location.replace('/');
      }
    }
  };

  // Acesso Convidado / Modo Offline (bloqueado durante o lançamento privado)
  const continueAsGuest = () => {
    if (PRIVATE_LAUNCH_MODE) return;
    setIsGuest(true);
    localStorage.setItem(GUEST_STORAGE_KEY, 'true');
    setUser(GUEST_USER);
  };

  // Só para mostrar/ocultar a UI de admin/trainer: o acesso real aos dados é garantido pelas políticas RLS.
  // Role protegido na base de dados por trigger (prevent_profile_role_change) — "coach" é o papel de PT.
  // O papel 'ceo' possui acesso supremo a todo o ecossistema (Admin + PT + Pro). Lido só da base, nunca por e-mail.
  // Enquanto a leitura não chega (ou sem rede), vale o estatuto guardado no aparelho (utils/roleCache.js)
  const cachedRole = useMemo(() => readRoleCache(userId), [userId]);
  const profileRole = (roleState.userId === userId ? roleState.role : cachedRole?.role) || null;
  const isCeo = profileRole === 'ceo';
  const isAdmin = isCeo || Boolean(profileRole === 'admin');
  const isTrainer = isCeo || Boolean(profileRole === 'coach');
  const ownState = roleState.userId === userId ? roleState : cachedRole || {};
  const trialEndsAt = ownState.trialEndsAt || null;
  const isTrialActive = Boolean(ownState.isTrialActive);
  const trialDaysLeft = ownState.trialDaysLeft ?? null;
  const isPro = isCeo || Boolean(ownState.isPro);
  // PRO pago ou teste ativo (aluno de PT): é o que abre as funcionalidades PRO (proFeatures.js)
  const hasProAccess = isPro || isTrialActive;
  const hasActiveTrainer = Boolean(ownState.hasActiveTrainer);
  const hasSubscription = Boolean(ownState.hasSubscription);
  const trainerSubscriptionActive = Boolean(ownState.trainerSubscriptionActive);
  const isSuspended = Boolean(ownState.suspendedAt);
  const suspendedReason = ownState.suspendedReason || null;

  const value = {
    user,
    session,
    loading,
    isGuest,
    isCeo,
    isAdmin,
    isTrainer,
    isPro,
    hasProAccess,
    isTrialActive,
    trialEndsAt,
    trialDaysLeft,
    hasActiveTrainer,
    hasSubscription,
    trainerSubscriptionActive,
    isSuspended,
    suspendedReason,
    refreshProfile,
    isConfigured: configured,
    signInWithEmail,
    signInWithApple,
    signInWithGoogle,
    signUpWithEmail,
    resendConfirmationEmail,
    verifySignupCode,
    requestPasswordReset,
    updatePassword,
    passwordRecovery,
    cancelPasswordRecovery,
    signOut,
    continueAsGuest,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {isSuspended && user && !isGuest && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 p-6 text-center"
        >
          <div className="max-w-sm space-y-4 rounded-2xl border border-white/10 bg-zinc-950 p-6">
            <h2 className="text-lg font-bold text-white">{tr('system:suspended.title')}</h2>
            <p className="text-sm text-zinc-400">
              {tr('system:suspended.text')}
            </p>
            {suspendedReason && (
              <p className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-200">
                {tr('system:suspended.reason', { a: suspendedReason })}
              </p>
            )}
            <button
              type="button"
              onClick={() => signOut()}
              className="w-full min-h-[44px] rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black cursor-pointer"
            >
              {tr('system:suspended.out')}
            </button>
          </div>
        </div>
      )}
      {user && !isGuest && !isSuspended && needsSocialConsentCheck(user) && (
        <SocialConsentGate key={user.id} user={user} onSignOut={() => signOut()} />
      )}
      {passwordRecovery && user && (
        <Suspense fallback={null}>
          <PasswordRecoverySheet />
        </Suspense>
      )}
    </AuthContext.Provider>
  );
}
