import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Crown,
  Dumbbell,
  Flame,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '../context';
import { triggerHaptic } from '../utils/audio';
import ABLogo from './ABLogo';
import ConsentCheckboxes from './legal/ConsentCheckboxes';
import { flushWaitlistSyncQueue, joinWaitlist } from '../services/waitlistService';
import {
  previewVipPass,
  redeemVipPass,
  savePendingVipCode,
} from '../services/vipPassService';
import { getAttribution } from '../utils/attribution';
import { detectWaitlistLocale, waitlistCopy } from '../utils/waitlistLocale';
import { isValidVipCodeFormat, normalizeVipCode } from '../utils/vipPass';
import { isNativeApp, publicOrigin } from '../platform/native.js';
import { startFreeTrainer } from '../services/trainerService';
import { L } from '../utils/hubLocale';
import SignupCodeForm from './SignupCodeForm';
import { friendlyError } from './ui/friendlyError';

const AuthScreen = lazy(() => import('./AuthScreen'));
const DeleteAccountSheet = lazy(() => import('./legal/DeleteAccountSheet'));
const FREE_TRAINER_FLAG = 'ab_pending_free_trainer_v1';

const GOALS = [
  { id: 'hipertrofia', label: 'Hipertrofia Muscular', icon: Dumbbell },
  { id: 'hibrido', label: 'Atleta Híbrido & Desportos', icon: Activity },
  { id: 'forca', label: 'Força & Powerlifting', icon: Flame },
  { id: 'corrida', label: 'Corrida & Resistência GPS', icon: Sparkles },
];

export default function PrivateLaunchScreen({ initialVipCode = '', onVipRedeemed }) {
  const {
    user,
    signInWithEmail,
    signUpWithEmail,
    resendConfirmationEmail,
    requestPasswordReset,
    signOut,
    isAdmin,
    isCeo,
    refreshProfile,
  } = useAuth();

  const locale = useMemo(
    () =>
      detectWaitlistLocale({
        attribution: getAttribution(),
        languages: typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [],
      }),
    [],
  );
  const t = waitlistCopy(locale);

  // Na app iOS um código não pode desbloquear funcionalidades pagas (App Store 3.1.1): o passe VIP é só na web
  const vipAllowed = !isNativeApp();
  const normalizedInitialCode = useMemo(
    () => (vipAllowed ? normalizeVipCode(initialVipCode) : ''),
    [initialVipCode, vipAllowed]
  );
  const [activeTab, setActiveTab] = useState(() => (normalizedInitialCode ? 'vip' : 'waitlist'));
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Estado da Lista VIP (Waitlist)
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedGoal, setSelectedGoal] = useState('hipertrofia');
  const [submitting, setSubmitting] = useState(false);
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const [waitlistCloudSaved, setWaitlistCloudSaved] = useState(true);
  const [waitlistError, setWaitlistError] = useState('');
  const [queueInfo, setQueueInfo] = useState(null);
  const [shareStatus, setShareStatus] = useState('');

  // Estado de Entrar (Membros / Admin)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginResetting, setLoginResetting] = useState(false);
  const [loginMessage, setLoginMessage] = useState('');
  const [loginError, setLoginError] = useState('');

  // Estado do Passe VIP
  const [vipCode, setVipCode] = useState(() => normalizedInitialCode);
  const [vipPreview, setVipPreview] = useState(null);
  const [vipChecking, setVipChecking] = useState(() => Boolean(normalizedInitialCode));
  const [vipError, setVipError] = useState('');
  const [vipAuthMode, setVipAuthMode] = useState('register'); // 'register' | 'login'
  const [vipName, setVipName] = useState('');
  const [vipEmail, setVipEmail] = useState('');
  const [vipPassword, setVipPassword] = useState('');
  const [vipConsent, setVipConsent] = useState({ terms: false, health: false });
  const [vipConsentTried, setVipConsentTried] = useState(false);
  const [vipAuthLoading, setVipAuthLoading] = useState(false);
  const [vipConfirmPendingEmail, setVipConfirmPendingEmail] = useState('');
  const [vipResending, setVipResending] = useState(false);
  const [vipResetting, setVipResetting] = useState(false);
  const [vipInfo, setVipInfo] = useState('');

  // Estado para conta ja autenticada sem passe ativo
  const [signedInCode, setSignedInCode] = useState(() => normalizedInitialCode);
  const [signedInRedeeming, setSignedInRedeeming] = useState(false);
  const [signedInError, setSignedInError] = useState('');

  // Personal Trainer no plano grátis (até 3 alunos) a partir do ecrã privado
  const [trainerSignup, setTrainerSignup] = useState(false);
  const [pendingFreeTrainer, setPendingFreeTrainerState] = useState(() => {
    try {
      return localStorage.getItem(FREE_TRAINER_FLAG) === '1';
    } catch {
      return false;
    }
  });
  const [freeTrainerLoading, setFreeTrainerLoading] = useState(false);
  const [freeTrainerError, setFreeTrainerError] = useState('');

  const isUserLoggedInNonAdmin = Boolean(user && !isAdmin && !isCeo);

  useEffect(() => {
    const retryWaitlist = () => {
      flushWaitlistSyncQueue()
        .then((sent) => {
          if (sent > 0) setWaitlistCloudSaved(true);
        })
        .catch(() => {});
    };
    retryWaitlist();
    window.addEventListener('online', retryWaitlist);
    return () => window.removeEventListener('online', retryWaitlist);
  }, []);

  useEffect(() => {
    if (!normalizedInitialCode) return undefined;
    let alive = true;
    const validateInitial = async () => {
      const { data } = await previewVipPass(normalizedInitialCode);
      if (!alive) return;
      setVipChecking(false);
      if (data?.valid) {
        setVipPreview(data);
        setVipError('');
      } else {
        setVipPreview(null);
        setVipError('Este código VIP expirou, atingiu o limite ou é inválido.');
      }
    };
    validateInitial();
    return () => {
      alive = false;
    };
  }, [normalizedInitialCode]);

  const handleWaitlistSubmit = async (e) => {
    e.preventDefault();
    setWaitlistError('');
    triggerHaptic(12);

    if (!email || !email.includes('@')) {
      setWaitlistError(t.invalidEmail);
      return;
    }

    setSubmitting(true);
    try {
      const res = await joinWaitlist({ name, email, goal: selectedGoal });
      if (res.error) {
        setWaitlistError(res.error.includes('e-mail') ? t.invalidEmail : res.error);
      } else {
        triggerHaptic([12, 40, 12]);
        setWaitlistCloudSaved(Boolean(res.cloudSaved));
        if (res.referralCode) {
          setQueueInfo({
            position: res.position,
            referralCode: res.referralCode,
            referralCount: res.referralCount || 0,
          });
        }
        setWaitlistSuccess(true);
      }
    } catch {
      setWaitlistError(t.genericError);
    } finally {
      setSubmitting(false);
    }
  };

  const referralLink = queueInfo?.referralCode ? `${publicOrigin()}/?ref=${queueInfo.referralCode}` : '';

  const handleShareReferral = async () => {
    if (!referralLink) return;
    triggerHaptic(10);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'AB Fitness', text: t.shareText, url: referralLink });
        return;
      }
      await navigator.clipboard.writeText(referralLink);
      setShareStatus('Link copiado');
    } catch {
      setShareStatus('');
    }
  };

  const handleMemberLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginMessage('');
    triggerHaptic(12);

    if (!loginEmail || !loginPassword) {
      setLoginError('Preenche o teu e-mail e palavra-passe.');
      return;
    }

    setLoginLoading(true);
    try {
      await signInWithEmail(loginEmail, loginPassword);
      triggerHaptic([12, 30, 12]);
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('Invalid login credentials')) {
        setLoginError('Credenciais inválidas. Verifica o e-mail e a palavra-passe.');
      } else {
        setLoginError(friendlyError(err, 'Não foi possível iniciar sessão. Tenta de novo.'));
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setLoginError('');
    setLoginMessage('');
    if (!loginEmail.trim()) {
      setLoginError('Indica o teu e-mail acima para receberes o link de recuperação.');
      return;
    }
    triggerHaptic(8);
    setLoginResetting(true);
    try {
      await requestPasswordReset(loginEmail.trim());
      setLoginMessage(`Enviámos um link para repor a palavra-passe para ${loginEmail.trim()}.`);
    } catch (err) {
      setLoginError(friendlyError(err, 'Não foi possível enviar o e-mail de recuperação.'));
    } finally {
      setLoginResetting(false);
    }
  };

  const handleValidateVip = async (e) => {
    e?.preventDefault();
    setVipError('');
    const clean = normalizeVipCode(vipCode);
    setVipCode(clean);
    if (!isValidVipCodeFormat(clean)) {
      setVipError('Introduz um código VIP válido (ex: AB-7K9P-Q2M4).');
      return;
    }
    triggerHaptic(10);
    setVipChecking(true);
    const { data, error } = await previewVipPass(clean);
    setVipChecking(false);
    if (error) {
      setVipError(error);
      return;
    }
    if (!data?.valid) {
      setVipPreview(null);
      setVipError('Código VIP inválido, expirado ou já esgotado.');
      return;
    }
    triggerHaptic([12, 30, 12]);
    savePendingVipCode(clean);
    setVipPreview(data);
  };

  const handleVipAuthSubmit = async (e) => {
    e.preventDefault();
    setVipError('');
    setVipInfo('');
    triggerHaptic(12);
    const cleanCode = normalizeVipCode(vipCode);

    if (!vipEmail.trim() || !vipPassword) {
      setVipError('Preenche o teu e-mail e palavra-passe.');
      return;
    }
    if (vipAuthMode === 'register') {
      if (vipPassword.length < 8) {
        setVipError('A palavra-passe precisa de pelo menos 8 caracteres.');
        return;
      }
      if (!(vipConsent.terms && vipConsent.health)) {
        setVipConsentTried(true);
        setVipError('Aceita os termos e o consentimento para dados de saúde.');
        return;
      }
    }

    setVipAuthLoading(true);
    savePendingVipCode(cleanCode);
    try {
      if (vipAuthMode === 'login') {
        await signInWithEmail(vipEmail.trim(), vipPassword);
        const { error: redeemErr } = await redeemVipPass(cleanCode);
        if (redeemErr) {
          setVipError(redeemErr);
          return;
        }
        triggerHaptic([15, 35, 15]);
        onVipRedeemed?.();
      } else {
        const res = await signUpWithEmail(vipEmail.trim(), vipPassword, vipName.trim(), vipConsent);
        if (res?.session) {
          const { error: redeemErr } = await redeemVipPass(cleanCode);
          if (redeemErr) {
            setVipError(redeemErr);
            return;
          }
          triggerHaptic([15, 35, 15]);
          onVipRedeemed?.();
        } else {
          setVipConfirmPendingEmail(vipEmail.trim());
        }
      }
    } catch (err) {
      const msg = err?.message || '';
      if (msg.includes('Invalid login credentials')) {
        setVipError('E-mail ou palavra-passe incorretos.');
      } else if (err?.code === 'user_already_exists' || msg.includes('User already registered')) {
        setVipAuthMode('login');
        setVipError('Este e-mail já tem conta no AB Fitness. Entra com a tua palavra-passe antiga ou toca em "Esqueci a palavra-passe" abaixo para definir uma nova.');
      } else if (msg.toLowerCase().includes('email not confirmed')) {
        setVipConfirmPendingEmail(vipEmail.trim());
      } else {
        setVipError(friendlyError(err, 'Não foi possível concluir o acesso VIP.'));
      }
    } finally {
      setVipAuthLoading(false);
    }
  };

  const handleVipForgotPassword = async () => {
    setVipError('');
    setVipInfo('');
    if (!vipEmail.trim()) {
      setVipError('Escreve o teu e-mail acima para receberes o link de recuperação.');
      return;
    }
    triggerHaptic(8);
    setVipResetting(true);
    savePendingVipCode(vipCode);
    try {
      await requestPasswordReset(vipEmail.trim());
      setVipInfo(`Enviámos um link para definir uma nova palavra-passe para ${vipEmail.trim()}. Depois de abrires o link, o passe VIP PRO ativa automaticamente.`);
    } catch (err) {
      setVipError(friendlyError(err, 'Não foi possível enviar o e-mail de recuperação.'));
    } finally {
      setVipResetting(false);
    }
  };

  const handleSignedInRedeem = async (e) => {
    e.preventDefault();
    setSignedInError('');
    const clean = normalizeVipCode(signedInCode);
    if (!isValidVipCodeFormat(clean)) {
      setSignedInError('Introduz um código VIP válido.');
      return;
    }
    triggerHaptic(12);
    setSignedInRedeeming(true);
    const { data, error } = await redeemVipPass(clean);
    setSignedInRedeeming(false);
    if (error || !data?.ok) {
      setSignedInError(error || 'Não foi possível ativar este passe VIP.');
      return;
    }
    triggerHaptic([15, 35, 15]);
    onVipRedeemed?.();
  };

  const handleResendConfirmation = async () => {
    if (!vipConfirmPendingEmail || vipResending) return;
    setVipResending(true);
    try {
      await resendConfirmationEmail(vipConfirmPendingEmail);
    } catch {
      // Silencioso para evitar enumeracao
    } finally {
      setVipResending(false);
    }
  };

  // Conta confirmada pelo código: a sessão já existe, por isso ativa o passe como no login
  const handleVipCodeVerified = async () => {
    const cleanCode = normalizeVipCode(vipCode);
    const { error: redeemErr } = await redeemVipPass(cleanCode);
    setVipConfirmPendingEmail('');
    if (redeemErr) {
      setSignedInCode(cleanCode);
      setSignedInError(redeemErr);
      return;
    }
    onVipRedeemed?.();
  };

  const tierLabel = vipPreview?.grants_coach ? 'Personal Trainer PRO' : 'Acesso PRO';

  const setPendingFreeTrainer = (on) => {
    setPendingFreeTrainerState(on);
    try {
      if (on) localStorage.setItem(FREE_TRAINER_FLAG, '1');
      else localStorage.removeItem(FREE_TRAINER_FLAG);
    } catch {
      // Sem storage: o botão continua disponível depois de entrar
    }
  };

  const handleStartFreeTrainer = async () => {
    if (freeTrainerLoading) return;
    triggerHaptic(12);
    setFreeTrainerLoading(true);
    setFreeTrainerError('');
    const { error } = await startFreeTrainer();
    setFreeTrainerLoading(false);
    if (error) {
      setFreeTrainerError(error);
      return;
    }
    setPendingFreeTrainer(false);
    triggerHaptic([15, 35, 15]);
    refreshProfile?.();
  };

  // Personal sem conta: registo ou login primeiro; depois o painel de sessão mostra "Começar grátis" em destaque.
  if (trainerSignup && !user) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-app" />}>
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setPendingFreeTrainer(false);
              setTrainerSignup(false);
            }}
            className="glass-btn absolute z-10 left-4 top-[max(env(safe-area-inset-top,0px),12px)] min-h-[44px] px-3.5 rounded-full text-[12px] font-semibold text-white cursor-pointer"
          >
            Voltar
          </button>
          <AuthScreen hideGuest />
        </div>
      </Suspense>
    );
  }

  return (
    <div lang={locale} className="min-h-dvh bg-app text-zinc-100 flex flex-col justify-between selection:bg-white selection:text-black antialiased">
      <header className="w-full border-b border-white/[0.06] bg-black/80 backdrop-blur-2xl sticky top-0 z-40 pt-[max(env(safe-area-inset-top,0px),12px)] pb-3 px-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-1.5 w-1.5 rounded-full bg-white shrink-0" />
            <span className="text-[11px] font-semibold tracking-[0.16em] text-zinc-300 uppercase truncate">
              AB Fitness · Acesso Privado
            </span>
          </div>

          {!isUserLoggedInNonAdmin && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setActiveTab((prev) => (prev === 'login' ? (normalizedInitialCode ? 'vip' : 'waitlist') : 'login'));
              }}
              className="glass-btn min-h-[44px] px-3.5 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {activeTab === 'login' ? (
                <span>Voltar</span>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-zinc-200" />
                  <span>Entrar</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-md mx-auto space-y-7">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <ABLogo size={76} showText={false} />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-300">
              <Crown className="w-3 h-3 text-white" />
              <span>Edição Privada</span>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.08]">
                Treino, biomecânica e precisão absoluta.
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-sm mx-auto">
                {t.heroText}
              </p>
            </div>
          </div>

          {isUserLoggedInNonAdmin ? (
            <div className="rounded-3xl bg-surface border border-white/[0.08] p-6 space-y-5">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  Sessão iniciada
                </p>
                <p className="text-[14px] font-semibold text-white truncate">{user.email}</p>
                <p className="text-[12px] text-zinc-400 leading-relaxed">
                  {t.restrictedBefore}
                  <strong className="text-zinc-200">{user.email}</strong>
                  {t.restrictedAfter}
                </p>
              </div>

              {vipAllowed && (
              <form onSubmit={handleSignedInRedeem} className="space-y-3 pt-2 border-t border-white/[0.08]">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Ativar com código VIP
                </label>
                {signedInError && (
                  <p className="text-[12px] text-rose-400">{signedInError}</p>
                )}
                <input
                  type="text"
                  value={signedInCode}
                  onChange={(e) => setSignedInCode(normalizeVipCode(e.target.value))}
                  maxLength={32}
                  placeholder="AB-XXXX-XXXX"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-black border border-white/[0.1] text-center font-display text-base tracking-[0.2em] uppercase text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                />
                <button
                  type="submit"
                  disabled={signedInRedeeming}
                  className="glass-btn-primary bg-primary text-app w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {signedInRedeeming ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Ticket className="w-4 h-4" />
                  )}
                  <span>{signedInRedeeming ? 'A ativar...' : 'Ativar acesso PRO'}</span>
                </button>
              </form>
              )}

              <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {L('Sou personal trainer', 'Sou personal trainer')}
                </p>
                {freeTrainerError && <p className="text-[12px] text-rose-400">{freeTrainerError}</p>}
                <button
                  type="button"
                  onClick={handleStartFreeTrainer}
                  disabled={freeTrainerLoading}
                  className={`w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${
                    pendingFreeTrainer ? 'glass-btn-primary bg-primary text-app' : 'glass-btn text-white'
                  }`}
                >
                  {freeTrainerLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{L('Começar grátis com até 3 alunos', 'Começar grátis com até 3 alunos')}</span>
                </button>
                <p className="text-[11px] text-zinc-400 text-center">
                  {L('Sem cartão. Entras já no Trainer Hub.', 'Sem cartão. Você entra direto no Trainer Hub.')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => signOut()}
                className="glass-btn w-full min-h-[44px] rounded-full text-[13px] font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{t.signOut}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setDeletingAccount(true);
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold text-zinc-400 hover:text-red-300 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Eliminar conta</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Opções de acesso"
                className={`glass-dock relative grid ${vipAllowed ? 'grid-cols-3' : 'grid-cols-2'} rounded-full p-1`}
              >
                {[
                  ...(vipAllowed ? [{ id: 'vip', label: 'Convite VIP' }] : []),
                  { id: 'waitlist', label: 'Lista VIP' },
                  { id: 'login', label: 'Entrar' },
                ].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        triggerHaptic(8);
                        setActiveTab(tab.id);
                      }}
                      className={`relative min-h-[44px] rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {active && <span aria-hidden className="glass-lens absolute inset-0 rounded-full" />}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeTab === 'vip' && (
                <div className="rounded-3xl bg-surface border border-white/[0.08] p-6 space-y-5">
                  {vipConfirmPendingEmail ? (
                    <div className="py-4 text-center space-y-4">
                      <div className="w-12 h-12 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-[16px] font-bold text-white">Conta criada</h2>
                        <p className="text-[13px] text-zinc-300 leading-relaxed">
                          Escreve o código de 8 dígitos enviado para <strong className="text-white">{vipConfirmPendingEmail}</strong> para entrar com o acesso PRO liberado.
                        </p>
                      </div>
                      <SignupCodeForm email={vipConfirmPendingEmail} onVerified={handleVipCodeVerified} />
                      <button
                        type="button"
                        onClick={handleResendConfirmation}
                        disabled={vipResending}
                        className="glass-btn min-h-[42px] px-4 rounded-full text-[12px] font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        {vipResending ? 'A reenviar...' : 'Reenviar e-mail de confirmação'}
                      </button>
                    </div>
                  ) : !vipPreview ? (
                    <form onSubmit={handleValidateVip} className="space-y-4">
                      <div className="space-y-1">
                        <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
                          <Ticket className="w-4 h-4 text-white" />
                          <span>Entrar com código de convite</span>
                        </h2>
                        <p className="text-[12px] text-zinc-400">
                          Introduz o código que recebeste para liberar a tua conta PRO gratuita.
                        </p>
                      </div>

                      {vipError && (
                        <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-[12px] flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{vipError}</span>
                        </div>
                      )}

                      {vipInfo && (
                        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-[12px] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{vipInfo}</span>
                        </div>
                      )}

                      <input
                        type="text"
                        value={vipCode}
                        onChange={(e) => setVipCode(normalizeVipCode(e.target.value))}
                        maxLength={32}
                        placeholder="AB-XXXX-XXXX"
                        className="w-full min-h-[50px] px-4 rounded-2xl bg-black border border-white/[0.12] text-center font-display text-[17px] font-bold tracking-[0.2em] uppercase text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40"
                      />

                      <button
                        type="submit"
                        disabled={vipChecking}
                        className="glass-btn-primary bg-primary text-app w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {vipChecking ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ArrowRight className="w-4 h-4" />
                        )}
                        <span>{vipChecking ? 'A validar código...' : 'Validar convite'}</span>
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVipAuthSubmit} className="space-y-4">
                      <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.12] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[12px] font-bold text-white truncate">
                            Passe VIP confirmado · {tierLabel}
                          </p>
                          <p className="text-[11px] text-zinc-400 truncate tabular-nums">
                            Código {vipCode}
                            {vipPreview.label ? ` · ${vipPreview.label}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVipPreview(null);
                            setVipError('');
                          }}
                          className="glass-btn min-h-[44px] px-3 rounded-full text-[11px] font-semibold text-white shrink-0 cursor-pointer"
                        >
                          Trocar
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: 'register', label: 'Criar conta' },
                          { id: 'login', label: 'Já tenho conta' },
                        ].map((modeOpt) => {
                          const active = vipAuthMode === modeOpt.id;
                          return (
                            <button
                              key={modeOpt.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic(6);
                                setVipError('');
                                setVipAuthMode(modeOpt.id);
                              }}
                              className={`min-h-[44px] rounded-xl border text-[12px] font-semibold cursor-pointer transition-colors ${
                                active
                                  ? 'bg-white border-white text-black'
                                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
                              }`}
                            >
                              {modeOpt.label}
                            </button>
                          );
                        })}
                      </div>

                      {vipError && (
                        <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-[12px] flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{vipError}</span>
                        </div>
                      )}

                      {vipInfo && (
                        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-[12px] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>{vipInfo}</span>
                        </div>
                      )}

                      {vipAuthMode === 'register' && (
                        <div>
                          <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                            Nome completo
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={vipName}
                              onChange={(e) => setVipName(e.target.value)}
                              placeholder="O teu nome"
                              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                          E-mail
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            type="email"
                            required
                            value={vipEmail}
                            onChange={(e) => setVipEmail(e.target.value)}
                            placeholder="nome@email.com"
                            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[12px] font-medium text-zinc-400">
                            Palavra-passe
                          </label>
                          {vipAuthMode === 'login' && (
                            <button
                              type="button"
                              onClick={handleVipForgotPassword}
                              disabled={vipResetting}
                              className="text-[11px] font-medium text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer"
                            >
                              {vipResetting ? 'A enviar...' : 'Esqueci a palavra-passe'}
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            type="password"
                            required
                            value={vipPassword}
                            onChange={(e) => setVipPassword(e.target.value)}
                            placeholder={vipAuthMode === 'register' ? 'Mínimo 8 caracteres' : '••••••••'}
                            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                          />
                        </div>
                      </div>

                      {vipAuthMode === 'register' && (
                        <ConsentCheckboxes
                          value={vipConsent}
                          onChange={setVipConsent}
                          showErrors={vipConsentTried}
                        />
                      )}

                      <button
                        type="submit"
                        disabled={vipAuthLoading}
                        className="glass-btn-primary bg-primary text-app w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {vipAuthLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>
                          {vipAuthLoading
                            ? 'A ativar conta...'
                            : vipAuthMode === 'register'
                              ? 'Criar conta e ativar PRO'
                              : 'Entrar e ativar PRO'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {activeTab === 'waitlist' && (
                <div className="rounded-3xl bg-surface border border-white/[0.08] p-6 space-y-5">
                  {waitlistSuccess ? (
                    <div className="text-center py-4 space-y-4">
                      <div className="w-12 h-12 rounded-full bg-white/[0.06] border border-white/[0.12] flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-bold text-white">
                          {waitlistCloudSaved ? t.successTitle : t.pendingTitle}
                        </h2>
                        <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                          {waitlistCloudSaved ? t.successText : t.pendingText}
                        </p>
                      </div>
                      {waitlistCloudSaved && queueInfo && (
                        <div className="space-y-3 pt-1">
                          {queueInfo.position ? (
                            <p className="font-display text-4xl font-black text-white tabular-nums">
                              #{queueInfo.position}
                            </p>
                          ) : null}
                          <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                            {t.referralText}
                            {queueInfo.referralCount > 0 ? t.referralCount(queueInfo.referralCount) : ''}
                          </p>
                          <button
                            type="button"
                            onClick={handleShareReferral}
                            className="glass-btn-primary bg-primary text-app inline-flex items-center justify-center gap-2 w-full max-w-xs mx-auto font-semibold text-sm rounded-full px-4 py-3 cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" />
                            <span>{t.shareButton}</span>
                          </button>
                          <p className="text-[11px] text-zinc-500 break-all">{shareStatus || referralLink}</p>
                        </div>
                      )}
                      <div className="pt-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-zinc-300">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{waitlistCloudSaved ? 'Prioridade Fundador Garantida' : t.pendingBadge}</span>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                      <div className="space-y-1">
                        <h2 className="text-[15px] font-bold text-white">Garantir Acesso Antecipado</h2>
                        <p className="text-xs text-zinc-400">{t.formSubtitle}</p>
                      </div>

                      {waitlistError && (
                        <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{waitlistError}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                          {t.nameLabel}
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex: Carlos Atleta"
                            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                          E-mail para convite
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={t.emailPlaceholder}
                            className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="block text-[12px] font-medium text-zinc-400 mb-1.5">
                          {t.goalLabel}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {GOALS.map((g) => {
                            const Icon = g.icon;
                            const selected = selectedGoal === g.id;
                            return (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => {
                                  setSelectedGoal(g.id);
                                  triggerHaptic(8);
                                }}
                                className={`min-h-[44px] p-2.5 rounded-xl border text-left flex items-center gap-2 transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-white border-white text-black'
                                    : 'bg-black/40 border-white/[0.08] text-zinc-400 hover:border-white/25'
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-black' : 'text-zinc-500'}`} />
                                <span className="text-[11px] font-semibold leading-tight truncate">
                                  {g.id === 'hibrido' ? t.goalHybrid : g.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="glass-btn-primary bg-primary text-app w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <span>{submitting ? t.submitting : 'Garantir vaga na Lista VIP'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      {vipAllowed && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(8);
                          setActiveTab('vip');
                        }}
                        className="glass-btn w-full min-h-[44px] rounded-full text-[12px] font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>Tenho um código de convite</span>
                      </button>
                      )}
                    </form>
                  )}
                </div>
              )}

              {activeTab === 'login' && (
                <div className="rounded-3xl bg-surface border border-white/[0.08] p-6 space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-[15px] font-bold text-white flex items-center gap-2">
                      <Crown className="w-4 h-4 text-white" />
                      <span>Acesso Membros</span>
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Entra com a tua conta de atleta PRO, Personal Trainer ou administrador.
                    </p>
                  </div>

                  {loginError && (
                    <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{loginError}</span>
                    </div>
                  )}

                  {loginMessage && (
                    <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{loginMessage}</span>
                    </div>
                  )}

                  <form onSubmit={handleMemberLogin} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-medium text-zinc-400 mb-1">
                        E-mail
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input
                          type="email"
                          required
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="nome@email.com"
                          className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[12px] font-medium text-zinc-400">
                          Palavra-passe
                        </label>
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          disabled={loginResetting}
                          className="text-[11px] font-medium text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer"
                        >
                          {loginResetting ? 'A enviar...' : 'Esqueci a palavra-passe'}
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input
                          type="password"
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-black border border-white/[0.1] text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/35"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loginLoading}
                      className="glass-btn-primary bg-primary text-app w-full min-h-[48px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <span>{loginLoading ? 'A validar...' : 'Entrar'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setPendingFreeTrainer(true);
                  setTrainerSignup(true);
                }}
                className="w-full min-h-[44px] rounded-full text-[13px] font-semibold text-zinc-300 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{L('És personal trainer? Começa grátis com até 3 alunos', 'É personal trainer? Comece grátis com até 3 alunos')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-white/[0.06] py-6 pb-[max(env(safe-area-inset-bottom,0px),24px)] text-center text-[11px] text-zinc-400 space-y-2">
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <a href="/termos" className="underline underline-offset-2 hover:text-zinc-300">Termos</a>
          <a href="/privacidade" className="underline underline-offset-2 hover:text-zinc-300">Privacidade</a>
          <a href="/aviso-medico" className="underline underline-offset-2 hover:text-zinc-300">Aviso médico</a>
          <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-zinc-300">Livro de Reclamações</a>
        </p>
        <p>Desenvolvido por <strong className="text-zinc-300 font-bold">Bruno Abel Studio</strong></p>
      </footer>

      {deletingAccount && (
        <Suspense fallback={null}>
          <DeleteAccountSheet onClose={() => setDeletingAccount(false)} />
        </Suspense>
      )}
    </div>
  );
}
