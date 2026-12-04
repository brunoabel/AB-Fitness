import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { saveCheckin } from '../../utils/sessionCheckin';
import { triggerHaptic } from '../../utils/audio';

const EASE_OUT = [0.23, 1, 0.32, 1];
const SPRING_TAP = { type: 'spring', duration: 0.28, bounce: 0 };

const EFFORT = [
  { id: 1, label: 'Muito leve' },
  { id: 2, label: 'Leve' },
  { id: 3, label: 'No ponto' },
  { id: 4, label: 'Pesado' },
  { id: 5, label: 'Demais' }
];
const PAIN = ['Ombro', 'Lombar', 'Joelho', 'Punho / cotovelo', 'Quadril'];
const CHANGES = ['Mais carga', 'Menos volume', 'Treino mais curto', 'Trocar exercícios', 'Mais foco num músculo', 'Mais descanso'];

function Chip({ selected, onClick, reducedMotion, children }) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      whileTap={reducedMotion ? undefined : { scale: 0.96 }}
      transition={SPRING_TAP}
      onClick={() => {
        triggerHaptic(8);
        onClick();
      }}
      className={`min-h-[44px] px-3.5 rounded-xl border text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-150 ${
        selected
          ? 'bg-white border-white text-black'
          : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.07]'
      }`}
    >
      {selected && <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />}
      {children}
    </motion.button>
  );
}

/** Resposta do coach a partir das respostas (honesta: regista e orienta, não altera o plano sozinha). */
function coachReply({ effort, pain, changes }) {
  if (pain.length) return `Anotei o desconforto em ${pain.join(', ').toLowerCase()}. Abre o AB Coach e pede alternativas: ele já sabe disto e evita exercícios que carreguem essa zona.`;
  if (effort <= 2 || changes.includes('Mais carga')) return 'Estás a ficar mais forte. Na próxima sessão sobe 2,5 a 5% nos exercícios principais e mantém a técnica.';
  if (effort >= 5) return 'Puxaste demais. Na próxima sessão tira uma série nos exercícios mais pesados e garante o descanso entre treinos.';
  if (effort === 4) return 'Treino exigente, bom sinal. Mantém as cargas na próxima sessão e foca em fechar todas as reps com técnica limpa.';
  if (changes.length) return 'Registado. Quando pedires um treino ao AB Coach, ele vai ter isto em conta.';
  return 'Treino no ponto. É exatamente aqui que se evolui: continua assim.';
}

const Q = ({ children }) => <h2 className="font-heading text-section font-semibold text-white mb-3">{children}</h2>;

/**
 * Check-in do AB Coach a cada 3 sessões: carga percebida, desconforto, o que mudar e nota livre.
 * Layout editorial Apple Studio OLED com entrada escalonada suave.
 */
export default function SessionCheckin({ workout, onDone }) {
  const reducedMotion = useReducedMotion();
  const [effort, setEffort] = useState(null);
  const [pain, setPain] = useState([]);
  const [changes, setChanges] = useState([]);
  const [note, setNote] = useState('');
  const [reply, setReply] = useState('');

  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const submit = () => {
    if (!effort) return;
    saveCheckin({
      workoutTitle: workout?.title || workout?.name || 'Treino',
      effort,
      effortLabel: EFFORT.find((e) => e.id === effort)?.label,
      pain,
      changes,
      note: note.trim() || null
    });
    triggerHaptic([12, 40, 12]);
    setReply(coachReply({ effort, pain, changes }));
  };

  const stagger = (idx) => (
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 8 },
          animate: { opacity: 1, y: 0 },
          transition: { delay: idx * 0.035, duration: 0.28, ease: EASE_OUT }
        }
  );

  return (
    <motion.div
      className="fixed inset-0 z-[60] bg-app flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Como foi o treino"
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
      transition={{ duration: 0.26, ease: EASE_OUT }}
    >
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-md mx-auto w-full px-5 pt-[calc(env(safe-area-inset-top,0px)+28px)] pb-8">
          <AnimatePresence mode="wait" initial={false}>
            {reply ? (
              <motion.div
                key="reply"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: EASE_OUT }}
                className="pt-6 space-y-5"
              >
                <div className="w-12 h-12 rounded-full bg-white/[0.04] border border-white/[0.10] flex items-center justify-center">
                  <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden>
                    <motion.path
                      d="M6.5 14.5 L11.5 19.5 L21.5 9"
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={reducedMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: reducedMotion ? 0 : 0.36, ease: EASE_OUT }}
                    />
                  </svg>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 block">
                    AB Coach · Registado
                  </span>
                  <h1 className="font-heading text-[28px] font-bold tracking-[-0.03em] text-white mt-1.5">
                    Obrigado, anotei tudo.
                  </h1>
                  <p className="mt-3 text-[15px] text-zinc-300 leading-relaxed">{reply}</p>
                </div>
              </motion.div>
            ) : (
              <motion.div key="form" exit={reducedMotion ? undefined : { opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: EASE_OUT }} className="space-y-7">
                <motion.div {...stagger(0)}>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400 block">
                    AB Coach · Check-in rápido
                  </span>
                  <h1 className="font-heading text-[28px] font-bold tracking-[-0.03em] text-white mt-1.5">
                    Como foi o treino?
                  </h1>
                  <p className="mt-1.5 text-[14px] text-zinc-400 leading-relaxed">
                    A cada 3 sessões faço este check-in rápido para afinar o teu plano.
                  </p>
                </motion.div>

                <motion.section {...stagger(1)}>
                  <Q>Como sentiste a carga?</Q>
                  <div role="radiogroup" aria-label="Carga percebida" className="grid grid-cols-5 gap-1.5">
                    {EFFORT.map((e) => (
                      <motion.button
                        key={e.id}
                        type="button"
                        role="radio"
                        aria-checked={effort === e.id}
                        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                        transition={SPRING_TAP}
                        onClick={() => {
                          triggerHaptic(8);
                          setEffort(e.id);
                        }}
                        className={`min-h-[64px] rounded-xl border flex flex-col items-center justify-center gap-1 px-1 cursor-pointer transition-colors duration-150 ${
                          effort === e.id
                            ? 'bg-white border-white text-black'
                            : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        <span className="font-display font-bold text-[22px] leading-none tabular-nums">{e.id}</span>
                        <span className="text-[11px] leading-tight text-center">{e.label}</span>
                      </motion.button>
                    ))}
                  </div>
                </motion.section>

                <motion.section {...stagger(2)}>
                  <Q>Sentiste algum desconforto?</Q>
                  <div className="flex flex-wrap gap-2">
                    <Chip selected={pain.length === 0} onClick={() => setPain([])} reducedMotion={reducedMotion}>Nenhum</Chip>
                    {PAIN.map((p) => (
                      <Chip key={p} selected={pain.includes(p)} onClick={() => toggle(pain, setPain, p)} reducedMotion={reducedMotion}>{p}</Chip>
                    ))}
                  </div>
                </motion.section>

                <motion.section {...stagger(3)}>
                  <Q>O que mudarias no treino?</Q>
                  <div className="flex flex-wrap gap-2">
                    {CHANGES.map((c) => (
                      <Chip key={c} selected={changes.includes(c)} onClick={() => toggle(changes, setChanges, c)} reducedMotion={reducedMotion}>{c}</Chip>
                    ))}
                  </div>
                </motion.section>

                <motion.section {...stagger(4)}>
                  <label htmlFor="checkin-note" className="block font-heading text-section font-semibold text-white mb-3">Queres dizer mais alguma coisa?</label>
                  <textarea
                    id="checkin-note"
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 280))}
                    rows={3}
                    placeholder="Opcional"
                    className="w-full px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-base text-white placeholder:text-zinc-400 resize-none focus:outline-none focus:border-white/35 transition-colors"
                  />
                </motion.section>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="shrink-0 max-w-md mx-auto w-full px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] border-t border-white/[0.06] flex gap-2.5">
        {reply ? (
          <motion.button
            type="button"
            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
            transition={SPRING_TAP}
            onClick={onDone}
            autoFocus
            className="flex-1 min-h-[52px] rounded-full bg-primary hover:bg-primary-hover text-app font-semibold text-[15px] cursor-pointer transition-colors"
          >
            Voltar ao painel
          </motion.button>
        ) : (
          <>
            <button
              type="button"
              onClick={onDone}
              className="min-h-[52px] px-4 rounded-full text-[14px] font-medium text-zinc-400 hover:text-white cursor-pointer transition-colors"
            >
              Agora não
            </button>
            <motion.button
              type="button"
              whileTap={effort && !reducedMotion ? { scale: 0.98 } : undefined}
              transition={SPRING_TAP}
              onClick={submit}
              disabled={!effort}
              className="flex-1 min-h-[52px] rounded-full bg-primary hover:bg-primary-hover text-app font-semibold text-[15px] cursor-pointer disabled:bg-white/[0.06] disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
            >
              {effort ? 'Enviar ao coach' : 'Escolhe a carga'}
            </motion.button>
          </>
        )}
      </div>
    </motion.div>
  );
}
