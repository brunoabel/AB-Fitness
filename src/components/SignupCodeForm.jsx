import { useState } from 'react';
import { useAuth } from '../context';
import { triggerHaptic } from '../utils/audio';
import { friendlyError } from './ui/friendlyError';

const CODE_LENGTH = 8;

function codeErrorMessage(err) {
  const msg = (err?.message || '').toLowerCase();
  if (err?.status === 429 || msg.includes('rate limit')) {
    return 'Demasiadas tentativas. Espera um minuto e tenta de novo.';
  }
  if (err?.code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid')) {
    return 'Código inválido ou expirado. Usa os 8 dígitos do e-mail mais recente ou pede um novo.';
  }
  return friendlyError(err, 'Não foi possível confirmar o código.');
}

// Confirmação do registo pelo código de 8 dígitos do e-mail: não depende do link, que no iPhone abre no Safari e não na app
export default function SignupCodeForm({ email, onVerified }) {
  const { verifySignupCode } = useAuth();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const submit = async (value) => {
    if (value.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    setError('');
    triggerHaptic(12);
    try {
      const data = await verifySignupCode(email, value);
      triggerHaptic([15, 35, 15]);
      await onVerified?.(data);
    } catch (err) {
      setError(codeErrorMessage(err));
      triggerHaptic([30, 40, 30]);
    } finally {
      setVerifying(false);
    }
  };

  const handleChange = (e) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(clean);
    setError('');
    if (clean.length === CODE_LENGTH) submit(clean);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(code);
      }}
      className="space-y-2.5 text-left"
    >
      <label htmlFor="signup-code" className="block text-[11px] font-semibold text-zinc-400">
        Código de 8 dígitos do e-mail
      </label>
      <input
        id="signup-code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={code}
        onChange={handleChange}
        placeholder="00000000"
        disabled={verifying}
        aria-invalid={Boolean(error)}
        className="w-full min-h-[52px] px-4 rounded-2xl bg-black border border-white/[0.1] text-center font-display text-[22px] tracking-[0.3em] tabular-nums text-white placeholder:text-zinc-700 focus:outline-none focus:border-white/35 disabled:opacity-60"
      />
      {error && (
        <p role="alert" className="text-[12px] text-rose-300 leading-relaxed">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={code.length !== CODE_LENGTH || verifying}
        className="glass-btn-primary bg-primary text-app w-full min-h-[46px] rounded-full text-[13px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {verifying ? 'A confirmar...' : 'Confirmar e entrar'}
      </button>
    </form>
  );
}
