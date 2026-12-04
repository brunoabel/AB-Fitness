import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { submitPostWorkoutCheckin } from '../../services/trainerService';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { isBeginnerProfile } from '../onboarding/profileSchema';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { L } from '../../utils/hubLocale';

const EASE_OUT = [0.23, 1, 0.32, 1];

const describeEffort = (rpe) => {
  if (rpe <= 3.5) return 'Muito leve';
  if (rpe <= 5.5) return 'Leve a moderado';
  if (rpe <= 7.5) return 'No ponto';
  if (rpe <= 8.5) return 'Exigente';
  return 'No limite';
};

/** Check-in rápido (10s) de uma sessão prescrita pelo PT: esforço percebido, dor e nota opcional. */
export default function PostWorkoutCheckin({ sessionId, onDone }) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const isSimple = isBeginnerProfile(getLocalFitnessProfile());
  const [rpe, setRpe] = useState(7);
  const [pain, setPain] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async () => {
    setSending(true);
    triggerHaptic([12, 40, 12]);
    try {
      await submitPostWorkoutCheckin(sessionId, {
        actualRpe: rpe,
        painFlag: pain,
        athleteFeedback: feedback.trim() || null,
        userId: user?.id || null
      });
    } catch {
      // Não bloqueia o atleta se houver falha temporária de rede
    } finally {
      setSending(false);
      onDone();
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] bg-app flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={L('Check-in para o teu PT', 'Check-in para o seu PT')}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      transition={reducedMotion ? { duration: 0.16 } : { duration: 0.28, ease: EASE_OUT }}
    >
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-md mx-auto w-full px-5 pt-[calc(env(safe-area-inset-top,0px)+28px)] pb-6 space-y-7">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 block">
              Check-in do treinador
            </span>
            <h1 className="font-heading text-[28px] font-bold tracking-[-0.03em] text-white mt-1.5">Como foi a sessão?</h1>
            <p className="mt-1.5 text-[14px] text-zinc-400">
              {L('O teu PT vê isto no painel dele para ajustar o próximo treino.', 'Seu PT vê isso no painel dele para ajustar o próximo treino.')}
            </p>
          </div>

          <section>
            <div className="flex items-baseline justify-between mb-2">
              <div>
                <h2 className="font-heading text-section font-semibold text-white">Esforço percebido</h2>
                <p className="text-[12px] text-zinc-400 mt-0.5">
                  {describeEffort(rpe)}
                  {!isSimple ? ` · RPE ${rpe}` : ''}
                </p>
              </div>
              <span className="font-display font-bold text-[28px] leading-none tabular-nums text-white">
                {rpe}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              step="0.5"
              value={rpe}
              onChange={(e) => setRpe(Number(e.target.value))}
              className="w-full accent-white cursor-pointer"
              aria-label="Esforço percebido, de 1 a 10"
            />
            <div className="flex justify-between text-[11px] text-zinc-500 mt-1 tabular-nums">
              <span>1 · Muito leve</span>
              <span>10 · Máximo</span>
            </div>
          </section>

          <section>
            <h2 className="font-heading text-section font-semibold text-white mb-3">Sentiste dor ou desconforto?</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPain(false)}
                className={`flex-1 min-h-[48px] rounded-xl border text-[14px] font-semibold cursor-pointer transition-colors ${
                  !pain
                    ? 'bg-white border-white text-black'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                Não
              </button>
              <button
                type="button"
                onClick={() => setPain(true)}
                className={`flex-1 min-h-[48px] rounded-xl border text-[14px] font-semibold cursor-pointer transition-colors ${
                  pain
                    ? 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                Sim
              </button>
            </div>
          </section>

          <section>
            <label htmlFor="pt-checkin-note" className="block font-heading text-section font-semibold text-white mb-3">
              {L('Queres dizer mais alguma coisa ao teu PT?', 'Quer dizer mais alguma coisa ao seu PT?')}
            </label>
            <textarea
              id="pt-checkin-note"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value.slice(0, 280))}
              rows={3}
              placeholder="Opcional"
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-base text-white placeholder:text-zinc-400 resize-none focus:outline-none focus:border-white/35 transition-colors"
            />
          </section>
        </div>
      </div>

      <div className="shrink-0 max-w-md mx-auto w-full px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] border-t border-white/[0.06] flex gap-2.5">
        <button
          type="button"
          onClick={onDone}
          className="min-h-[52px] px-4 rounded-full text-[14px] font-medium text-zinc-400 hover:text-white cursor-pointer transition-colors"
        >
          Agora não
        </button>
        <motion.button
          type="button"
          whileTap={reducedMotion ? undefined : { scale: 0.98 }}
          onClick={submit}
          disabled={sending}
          className="flex-1 min-h-[52px] rounded-full bg-primary hover:bg-primary-hover text-app font-semibold text-[15px] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          {sending ? 'A enviar...' : 'Enviar ao PT'}
        </motion.button>
      </div>
    </motion.div>
  );
}
