import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { BARBELL_VIEWBOX, BAR_FILL, PLATES, SHAFT, SLEEVE, STOP, mirrorX } from './boot/barbell';
import { useAuth } from '../context';
import { triggerHaptic } from '../utils/audio';
import ConsentCheckboxes from './legal/ConsentCheckboxes';
import SignupCodeForm from './SignupCodeForm';
import { friendlyError } from './ui/friendlyError';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { enabledSocialProviders, isAuthCanceled } from '../platform/socialAuth';

const AppleLogo = () => (
  <svg viewBox="0 0 17 20" className="w-[17px] h-[20px] -mt-0.5" aria-hidden="true" fill="currentColor">
    <path d="M14.2 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.7 4.7 2 5.8 1.1 7.4c-1.9 3.3-.5 8.1 1.3 10.7.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.9-1.1-2.9-4.4zM11.6 3c.7-.9 1.2-2.1 1.1-3.3-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.2 1.1.1 2.3-.6 3-1.5z" />
  </svg>
);

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" className="w-[18px] h-[18px]" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** Subida partilhada pela barra e pelo conteúdo quando vêm da abertura */
const RISE = { type: 'spring', stiffness: 170, damping: 26, mass: 1 };

/**
 * Barra olímpica de perfil (direção B do login), a mesma da abertura (boot/barbell.js).
 * Aberta diretamente: recebe as anilhas de dentro para fora. Vinda da abertura (introFrom):
 * já está carregada e sobe do sítio onde a abertura a deixou até ao seu lugar (FLIP).
 * Branco e cinzento: a safira fica para o PRO.
 */
function BarbellMark({ introFrom }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const fromIntro = Boolean(introFrom);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !introFrom || reduce) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const dx = introFrom.left + introFrom.width / 2 - (r.left + r.width / 2);
    const dy = introFrom.top + introFrom.height / 2 - (r.top + r.height / 2);
    const s = introFrom.width / r.width;
    const ctrl = animate(el, { x: [dx, 0], y: [dy, 0], scale: [s, 1] }, RISE);
    return () => ctrl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <svg ref={ref} viewBox={BARBELL_VIEWBOX} className="w-full h-auto will-change-transform" aria-hidden="true">
      <rect x={SHAFT[0]} y={SHAFT[1]} width={SHAFT[2]} height={SHAFT[3]} rx="1" fill={BAR_FILL} />
      {[SLEEVE[0], mirrorX(SLEEVE[0], SLEEVE[2])].map((x) => (
        <rect key={x} x={x} y={SLEEVE[1]} width={SLEEVE[2]} height={SLEEVE[3]} rx="1.5" fill={BAR_FILL} />
      ))}
      {[STOP[0], mirrorX(STOP[0], STOP[2])].map((x) => (
        <rect key={x} x={x} y={STOP[1]} width={STOP[2]} height={STOP[3]} rx="1.5" fill={STOP[4]} />
      ))}
      {PLATES.map(([x, y, w, h, fill], i) => (
        <React.Fragment key={i}>
          {[['l', x], ['r', mirrorX(x, w)]].map(([side, px]) => (
            <motion.g
              key={side}
              initial={reduce || fromIntro ? false : { opacity: 0, x: side === 'l' ? -36 : 36 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 + i * 0.07, type: 'spring', stiffness: 420, damping: 34 }}
            >
              <rect x={px} y={y} width={w} height={h} rx={w > 12 ? 3 : 2} fill={fill} />
            </motion.g>
          ))}
        </React.Fragment>
      ))}
    </svg>
  );
}

// hideGuest: no convite de PT o vínculo exige conta, por isso o modo convidado não aparece
export default function AuthScreen({ hideGuest = false, introFrom = null }) {
  const reduceMotion = useReducedMotion();
  // Vindo da abertura, o texto e os botões sobem com a barra, um pouco atrás dela
  const rise = (delay) =>
    introFrom && !reduceMotion
      ? { initial: { opacity: 0, y: 48 }, animate: { opacity: 1, y: 0 }, transition: { ...RISE, delay } }
      : {};
  const { signInWithEmail, signInWithApple, signInWithGoogle, signUpWithEmail, resendConfirmationEmail, requestPasswordReset, continueAsGuest } = useAuth();
  const [providers, setProviders] = useState({ apple: false, google: false });
  const [socialBusy, setSocialBusy] = useState(null); // 'apple' | 'google' | null
  const [socialError, setSocialError] = useState('');

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [consent, setConsent] = useState({ terms: false, health: false });
  const [consentTried, setConsentTried] = useState(false);

  const [resetting, setResetting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Sem ligação: o email não funciona, a entrada sem conta sim
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    enabledSocialProviders().then((p) => alive && setProviders(p));
    return () => {
      alive = false;
    };
  }, []);

  const handleSocial = async (which) => {
    if (socialBusy) return;
    setSocialError('');
    triggerHaptic(12);
    setSocialBusy(which);
    try {
      await (which === 'apple' ? signInWithApple() : signInWithGoogle());
    } catch (err) {
      if (!isAuthCanceled(err)) {
        setSocialError(friendlyError(err, `Não foi possível entrar com ${which === 'apple' ? 'a Apple' : 'o Google'}. Tenta de novo.`));
      }
    } finally {
      setSocialBusy(null);
    }
  };
  const hasSocial = providers.apple || providers.google;
  const darkBtn = 'w-full min-h-[54px] rounded-full bg-surface-2 border border-white/[0.12] text-white font-semibold text-[16px] cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-50 inline-flex items-center justify-center gap-2.5';

  const handleForgotPassword = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    triggerHaptic(10);
    if (!email.trim()) {
      setErrorMessage('Escreve o teu email para receberes o link.');
      return;
    }
    setResetting(true);
    try {
      await requestPasswordReset(email);
      setSuccessMessage(`Enviámos um link para repor a palavra-passe para ${email.trim()}. Abre-o neste aparelho.`);
    } catch (err) {
      setErrorMessage(friendlyError(err, 'Não foi possível enviar o link. Tenta de novo.'));
    } finally {
      setResetting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Fecha o teclado já: no iOS, se o ecrã seguinte monta com ele aberto, os ecrãs fixos ficam deslocados
    document.activeElement?.blur?.();
    setErrorMessage('');
    setSuccessMessage('');
    setResendSuccess('');
    triggerHaptic(15);

    if (!email || !password) {
      setErrorMessage('Escreve o email e a palavra-passe.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      setErrorMessage('A palavra-passe precisa de ter no mínimo 8 caracteres.');
      return;
    }

    if (mode === 'register' && !(consent.terms && consent.health)) {
      setConsentTried(true);
      setErrorMessage('Para criar conta, aceita os termos e o consentimento para dados de saúde.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        const res = await signUpWithEmail(email, password, fullName, consent);
        if (res?.session) {
          setSuccessMessage('Conta criada. A entrar...');
        } else {
          setPendingConfirmationEmail(email.trim());
          setSuccessMessage('Conta criada. Enviámos um código de 8 dígitos para o teu email.');
        }
      }
    } catch (err) {
      console.error(err);
      const msg = err.message || '';
      if (msg.includes('Invalid login credentials')) {
        setErrorMessage('Email ou palavra-passe incorretos.');
      } else if (msg.includes('User already registered')) {
        setErrorMessage('Este email já tem conta. Toca em Entrar.');
      } else if (msg.toLowerCase().includes('email not confirmed') || err.code === 'email_not_confirmed') {
        setPendingConfirmationEmail(email.trim());
        setErrorMessage('O teu email ainda não foi confirmado. Usa o código que enviámos ou reenvia-o.');
      } else {
        setErrorMessage(friendlyError(err, 'Não foi possível autenticar. Tenta de novo.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const targetEmail = (pendingConfirmationEmail || email).trim();
    if (!targetEmail) {
      setErrorMessage('Indique o e-mail para o qual pretende reenviar a confirmação.');
      return;
    }
    setResending(true);
    setResendSuccess('');
    setErrorMessage('');
    triggerHaptic(15);
    try {
      await resendConfirmationEmail(targetEmail);
      setResendSuccess(`E-mail de confirmação reenviado para ${targetEmail}. Verifique a caixa de entrada (e a pasta de spam).`);
    } catch (err) {
      console.error(err);
      const msg = err.message || '';
      if (msg.toLowerCase().includes('rate limit') || err.status === 429) {
        setErrorMessage('Aguarde cerca de 60 segundos antes de pedir um novo envio.');
      } else {
        setErrorMessage(friendlyError(err, 'Não foi possível reenviar o e-mail de confirmação.'));
      }
    } finally {
      setResending(false);
    }
  };

  const handleGuestAccess = () => {
    triggerHaptic(20);
    continueAsGuest();
  };

  const switchMode = (next) => {
    setMode(next);
    setErrorMessage('');
    setSuccessMessage('');
    setResendSuccess('');
    setPendingConfirmationEmail('');
    triggerHaptic(10);
  };

  const openEmail = () => {
    triggerHaptic(10);
    setSheetOpen(true);
  };

  // Erro e confirmações junto à ação que os causou (formulário ou código de confirmação)
  const messages = (
    <>
      {errorMessage && (
        <p role="alert" className="text-[13px] leading-relaxed text-rose-300 border-l-2 border-rose-400/70 pl-3">{errorMessage}</p>
      )}
      {successMessage && (
        <p role="status" className="text-[13px] leading-relaxed text-emerald-300 border-l-2 border-emerald-400/70 pl-3">{successMessage}</p>
      )}
      {resendSuccess && (
        <p role="status" className="text-[13px] leading-relaxed text-emerald-300 border-l-2 border-emerald-400/70 pl-3">{resendSuccess}</p>
      )}
    </>
  );

  const field = 'w-full h-[54px] px-4 bg-app text-white text-base rounded-2xl border border-white/[0.12] focus:outline-none focus:border-white/50 transition-colors placeholder:text-zinc-500';

  return (
    <div className="relative min-h-dvh bg-app text-white flex flex-col safe-top safe-bottom overflow-hidden">
      <motion.div className="px-6 pt-5" {...rise(0.18)}>
        <img src="/ab-logo.png" alt="AB Fitness" width="34" height="34" className="w-[34px] h-[34px] object-contain" />
      </motion.div>

      {/* O elemento memorável: a barra carrega-se ao abrir */}
      <div className="flex-1 flex flex-col justify-center gap-6 min-h-[230px]">
        <BarbellMark introFrom={introFrom} />
        <motion.h1 {...rise(0.06)} className="px-6 font-heading text-[34px] leading-[1.1] font-bold tracking-[-0.025em] max-w-[420px]">
          Treina com um plano que se ajusta a ti.
        </motion.h1>
      </div>

      {/* Zona do polegar: um botão principal, a entrada sem conta e a linha legal */}
      <motion.div {...rise(0.12)} className="px-6 pb-6 w-full max-w-md mx-auto flex flex-col gap-2.5">
        {socialError && (
          <p role="alert" className="text-[13px] leading-snug text-rose-400 text-center">{socialError}</p>
        )}
        {hasSocial && !online && (
          <p role="status" className="text-[13px] leading-snug text-zinc-400 text-center">Sem ligação. Para entrar com uma conta precisas de internet.</p>
        )}
        {/* Apple primeiro (guideline 4.8), com o mesmo peso do Google */}
        {providers.apple && (
          <button
            type="button"
            onClick={() => handleSocial('apple')}
            disabled={Boolean(socialBusy) || !online}
            aria-busy={socialBusy === 'apple'}
            className="w-full min-h-[54px] rounded-full bg-white text-black font-semibold text-[16px] cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-50 inline-flex items-center justify-center gap-2.5"
          >
            <AppleLogo />
            {socialBusy === 'apple' ? 'A entrar' : 'Continuar com a Apple'}
          </button>
        )}
        {providers.google && (
          <button
            type="button"
            onClick={() => handleSocial('google')}
            disabled={Boolean(socialBusy) || !online}
            aria-busy={socialBusy === 'google'}
            className={providers.apple ? darkBtn : darkBtn.replace('bg-surface-2 border border-white/[0.12] text-white', 'bg-white text-black')}
          >
            <GoogleLogo />
            {socialBusy === 'google' ? 'A entrar' : 'Continuar com o Google'}
          </button>
        )}
        <button
          type="button"
          onClick={openEmail}
          disabled={Boolean(socialBusy)}
          className={hasSocial ? darkBtn : 'w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-[16px] glass-btn-primary cursor-pointer active:scale-[0.98] transition-transform'}
        >
          Continuar com email
        </button>
        {!hideGuest && (
          <button
            type="button"
            onClick={handleGuestAccess}
            className="w-full min-h-[44px] text-[15px] font-medium text-zinc-300 hover:text-white cursor-pointer"
          >
            Entrar sem conta
          </button>
        )}
        <p className="mt-1 text-center text-[12px] leading-relaxed text-zinc-500">
          Ao continuar aceitas os{' '}
          <a href="/termos" className="text-zinc-400 underline underline-offset-2 decoration-white/25">Termos</a> e a{' '}
          <a href="/privacidade" className="text-zinc-400 underline underline-offset-2 decoration-white/25">Política de Privacidade</a>.
        </p>
      </motion.div>

      <AnimatePresence>
        {sheetOpen && (
          <ModalBackdrop key="email-sheet" className="fixed inset-0 z-[80] bg-black/60 flex items-end justify-center" onClick={() => setSheetOpen(false)}>
            <ModalPanel
              onClose={() => setSheetOpen(false)}
              ariaLabel={mode === 'login' ? 'Entrar com email' : 'Criar conta'}
              className="w-full sm:max-w-md bg-surface border-t border-white/[0.08] rounded-t-[28px] px-6 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto overscroll-contain"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-5 h-[5px] w-9 rounded-full bg-white/20" aria-hidden="true" />

              <div role="tablist" aria-label="Conta" className="grid grid-cols-2 p-[3px] rounded-full bg-app border border-white/[0.08] mb-5">
                {[['login', 'Entrar'], ['register', 'Criar conta']].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={mode === id}
                    onClick={() => switchMode(id)}
                    className={`min-h-[40px] rounded-full text-[14px] font-semibold cursor-pointer transition-colors ${
                      mode === id ? 'bg-accent text-white border border-accent-hover' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {!online && (
                <p role="status" className="mb-4 text-[13px] leading-relaxed text-zinc-300 border-l-2 border-white/30 pl-3">
                  Sem ligação. Para entrar com email precisas de internet{hideGuest ? '.' : '; podes entrar sem conta e ligar a conta depois.'}
                </p>
              )}
              {pendingConfirmationEmail ? (
                <div className="space-y-3">
                  {messages}
                  <p className="text-[14px] leading-relaxed text-zinc-300">
                    Enviámos um código para <strong className="text-white font-semibold">{pendingConfirmationEmail}</strong>. Escreve-o abaixo ou abre a ligação do email.
                  </p>
                  <SignupCodeForm
                    email={pendingConfirmationEmail}
                    onVerified={() => {
                      setPendingConfirmationEmail('');
                      setErrorMessage('');
                      setResendSuccess('');
                      setSuccessMessage('Email confirmado. A entrar...');
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="w-full min-h-[44px] text-[14px] font-medium text-zinc-300 hover:text-white cursor-pointer disabled:opacity-60"
                  >
                    {resending ? 'A reenviar...' : 'Reenviar o email'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-2.5" noValidate>
                  {mode === 'register' && (
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nome"
                      aria-label="Nome"
                      autoComplete="name"
                      className={field}
                    />
                  )}
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    aria-label="Email"
                    autoComplete="email"
                    inputMode="email"
                    enterKeyHint="next"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={field}
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Palavra-passe (mínimo 8 caracteres)' : 'Palavra-passe'}
                    aria-label="Palavra-passe"
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    minLength={mode === 'register' ? 8 : undefined}
                    enterKeyHint="go"
                    className={field}
                  />

                  {mode === 'register' && (
                    <div className="pt-1.5">
                      <ConsentCheckboxes value={consent} onChange={setConsent} showErrors={consentTried} />
                    </div>
                  )}

                  {/* Mensagens junto ao botão: ficam à vista mesmo com a folha rolada */}
                  {messages}
                  <button
                    type="submit"
                    disabled={loading || !online}
                    className="w-full min-h-[54px] mt-1.5 rounded-full bg-primary text-app font-semibold text-[16px] inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-60"
                  >
                    {loading && <span className="w-4 h-4 border-2 border-zinc-400 border-t-app rounded-full animate-spin" aria-hidden="true" />}
                    {loading ? (mode === 'login' ? 'A entrar...' : 'A criar conta...') : mode === 'login' ? 'Entrar' : 'Criar conta'}
                  </button>

                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={resetting || !online}
                      className="min-h-[44px] text-[14px] font-medium text-zinc-300 hover:text-white cursor-pointer disabled:opacity-60"
                    >
                      {resetting ? 'A enviar...' : 'Esqueci-me da palavra-passe'}
                    </button>
                  )}
                </form>
              )}

              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-zinc-500">
                <a href="/aviso-medico" className="min-h-[32px] inline-flex items-center underline underline-offset-2 decoration-white/20">Aviso médico</a>
                <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="min-h-[32px] inline-flex items-center underline underline-offset-2 decoration-white/20">Livro de Reclamações</a>
              </p>
            </ModalPanel>
          </ModalBackdrop>
        )}
      </AnimatePresence>
    </div>
  );
}
