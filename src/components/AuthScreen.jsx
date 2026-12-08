import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  User, 
  ArrowRight, 
  UserCheck, 
  CheckCircle2, 
  AlertCircle,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { useAuth } from '../context';
import { triggerHaptic } from '../utils/audio';
import ABLogo from './ABLogo';
import ConsentCheckboxes from './legal/ConsentCheckboxes';
import SignupCodeForm from './SignupCodeForm';
import { friendlyError } from './ui/friendlyError';

// hideGuest: no convite de PT o vínculo exige conta, por isso o modo convidado não aparece
export default function AuthScreen({ hideGuest = false }) {
  const { signInWithEmail, signUpWithEmail, resendConfirmationEmail, requestPasswordReset, continueAsGuest } = useAuth();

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

  const handleForgotPassword = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    triggerHaptic(10);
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
    setErrorMessage('');
    setSuccessMessage('');
    setResendSuccess('');
    triggerHaptic(15);

    if (!email || !password) {
      setErrorMessage('Preencha o seu e-mail e a palavra-passe para continuar.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      setErrorMessage('A palavra-passe precisa de ter no mínimo 8 caracteres.');
      return;
    }

    if (mode === 'register' && !(consent.terms && consent.health)) {
      setConsentTried(true);
      setErrorMessage('Para criar conta, aceite os termos e o consentimento para dados de saúde.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        const res = await signUpWithEmail(email, password, fullName, consent);
        if (res?.session) {
          setSuccessMessage('Conta criada com sucesso! A ligar ao painel...');
        } else {
          setPendingConfirmationEmail(email.trim());
          setSuccessMessage('Conta criada! Enviámos um e-mail com um código de 8 dígitos para aceder ao AB Fitness.');
        }
      }
    } catch (err) {
      console.error(err);
      const msg = err.message || '';
      if (msg.includes('Invalid login credentials')) {
        setErrorMessage('E-mail ou palavra-passe incorretos.');
      } else if (msg.includes('User already registered')) {
        setErrorMessage('Este e-mail já está registado. Inicie sessão.');
      } else if (msg.toLowerCase().includes('email not confirmed') || err.code === 'email_not_confirmed') {
        setPendingConfirmationEmail(email.trim());
        setErrorMessage('O seu e-mail ainda não foi confirmado. Verifique a caixa de entrada ou reenvie a confirmação abaixo.');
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

  return (
    <div className="min-h-dvh bg-app flex flex-col justify-between items-center px-5 py-8 safe-top safe-bottom text-zinc-100">
      <div className="w-full max-w-sm mx-auto flex-1 flex flex-col justify-center">
        
        {/* Topo / Marca AB Fitness */}
        <div className="text-center mb-8 animate-fadeIn flex flex-col items-center">
          <ABLogo size={110} showText={true} />
          <p className="text-xs text-zinc-400 font-medium mt-3 tracking-wide">
            Força e corrida com um plano que se ajusta a ti
          </p>
        </div>

        {/* Fluxo Aberto de Autenticação em OLED #000000 */}
        <div>

          {/* Alternador de Abas: Iniciar Sessão / Registar */}
          <div role="tablist" aria-label="Autenticação" className="flex items-center justify-center gap-8 border-b border-white/[0.08] mb-6">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMessage('');
                setSuccessMessage('');
                setResendSuccess('');
                setPendingConfirmationEmail('');
                triggerHaptic(10);
              }}
              className={`min-h-[44px] pb-2.5 text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-px ${
                mode === 'login'
                  ? 'text-white border-accent-hover'
                  : 'text-zinc-400 hover:text-zinc-200 border-transparent'
              }`}
            >
              Iniciar Sessão
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setErrorMessage('');
                setSuccessMessage('');
                setResendSuccess('');
                setPendingConfirmationEmail('');
                triggerHaptic(10);
              }}
              className={`min-h-[44px] pb-2.5 text-xs font-bold transition-colors cursor-pointer border-b-2 -mb-px ${
                mode === 'register'
                  ? 'text-white border-accent-hover'
                  : 'text-zinc-400 hover:text-zinc-200 border-transparent'
              }`}
            >
              Registar
            </button>
          </div>

          {/* Feedback de Mensagem de Erro / Sucesso */}
          {errorMessage && (
            <div role="alert" className="mb-4 p-3 rounded-2xl bg-rose-950/40 border border-rose-900/60 text-rose-300 text-xs flex items-center gap-2 animate-shake">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div role="status" className="mb-4 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-900/60 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-500" aria-hidden="true" />
              <span>{successMessage}</span>
            </div>
          )}

          {resendSuccess && (
            <div role="status" className="mb-4 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-900/60 text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-500" aria-hidden="true" />
              <span>{resendSuccess}</span>
            </div>
          )}

          {/* Reenvio de e-mail de confirmação */}
          {pendingConfirmationEmail && (
            <div className="mb-4 p-3.5 rounded-2xl bg-surface-2/80 border border-accent-hover/60 text-xs space-y-2">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Mail className="w-4 h-4 flex-shrink-0 text-zinc-300" />
                <span>Confirmação pendente</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-relaxed">
                Enviámos um código para <strong className="text-white">{pendingConfirmationEmail}</strong>. Escreva-o abaixo ou toque na ligação do e-mail. Verifique também a pasta de spam.
              </p>
              <SignupCodeForm
                email={pendingConfirmationEmail}
                onVerified={() => {
                  setPendingConfirmationEmail('');
                  setErrorMessage('');
                  setResendSuccess('');
                  setSuccessMessage('E-mail confirmado. A entrar...');
                }}
              />
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resending}
                className="w-full min-h-[44px] py-2 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] active:scale-[0.99] border border-white/[0.08] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {resending ? (
                  <div className="w-4 h-4 border-2 border-zinc-400 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Mail className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
                    <span>Reenviar e-mail de confirmação</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Formulário Touch-Friendly */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 ml-1">
                  Nome Completo
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="O seu nome ou alcunha de treino"
                    className="w-full pl-10 pr-4 py-3 bg-surface text-white rounded-2xl border border-white/[0.08] focus:outline-none focus:border-accent-hover text-base sm:text-sm transition-colors placeholder:text-zinc-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 ml-1">
                E-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="exemplo@email.com"
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-3 bg-surface text-white rounded-2xl border border-white/[0.08] focus:outline-none focus:border-accent-hover text-base sm:text-sm transition-colors placeholder:text-zinc-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 ml-1">
                Palavra-passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" aria-hidden="true" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={mode === 'register' ? 8 : undefined}
                  className="w-full pl-10 pr-4 py-3 bg-surface text-white rounded-2xl border border-white/[0.08] focus:outline-none focus:border-accent-hover text-base sm:text-sm transition-colors placeholder:text-zinc-500"
                />
              </div>
              {mode === 'register' && (
                <p className="text-[11px] text-zinc-400 mt-1 ml-1">Mínimo de 8 caracteres.</p>
              )}
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetting}
                  className="mt-1 min-h-[44px] px-1 text-[12px] font-medium text-zinc-400 hover:text-white cursor-pointer disabled:opacity-60"
                >
                  {resetting ? 'A enviar...' : 'Esqueci-me da palavra-passe'}
                </button>
              )}
            </div>

            {mode === 'register' && <ConsentCheckboxes value={consent} onChange={setConsent} showErrors={consentTried} />}

            {/* Botão de Ação Principal */}
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3.5 mt-2 rounded-full bg-primary text-app hover:bg-primary-hover font-bold text-sm active:scale-[0.98] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-zinc-400 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>{mode === 'login' ? 'Iniciar Sessão' : 'Criar Conta'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          {!hideGuest && (<>
          {/* Divisor Visual */}
          <div className="relative my-6 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <span className="relative bg-app px-3 text-xs text-zinc-400 font-medium">
              ou acesso rápido
            </span>
          </div>

          {/* Botão de Modo Convidado / Offline-first */}
          <button
            type="button"
            onClick={handleGuestAccess}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-surface hover:bg-surface-2 border border-white/[0.08] hover:border-accent-hover text-zinc-200 font-semibold text-xs flex items-center justify-between active:scale-[0.98] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-left">
              <UserCheck className="w-4 h-4 text-zinc-300 flex-shrink-0" aria-hidden="true" />
              <div>
                <span className="block font-bold">Entrar como Convidado</span>
                <span className="block text-[11px] text-zinc-400 font-normal">
                  Experimente sem registo imediato
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400" aria-hidden="true" />
          </button>
          </>)}
        </div>

        {/* Badge Informativo de Segurança */}
        <div className="mt-6 text-center">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span>Dados e histórico protegidos com encriptação</span>
          </div>
        </div>

      </div>

      {/* Assinatura no Rodapé */}
      <footer className="w-full text-center pt-6 text-[11px] text-zinc-400 space-y-2">
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <a href="/termos" className="underline underline-offset-2 hover:text-zinc-300">Termos</a>
          <a href="/privacidade" className="underline underline-offset-2 hover:text-zinc-300">Privacidade</a>
          <a href="/aviso-medico" className="underline underline-offset-2 hover:text-zinc-300">Aviso médico</a>
          <a href="https://www.livroreclamacoes.pt" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-zinc-300">Livro de Reclamações</a>
        </p>
        <p>Desenvolvido por <strong className="text-zinc-300 font-bold">Bruno Abel Studio</strong></p>
      </footer>
    </div>
  );
}

