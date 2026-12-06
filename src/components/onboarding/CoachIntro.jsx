import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle, ArrowRight, CalendarDays, Check, ClipboardCheck, Crosshair, Hourglass, MapPin, Ruler, Target, Timer,
  TrendingUp, Trophy, Upload, UserRound, Weight, X
} from 'lucide-react';
import { CALIBRATION_STEPS } from './calibrationSteps';
import CalibrationBackdrop from './stages/CalibrationBackdrop';
import AnimatedCount from './stages/AnimatedCount';
import { parseCompetitorWorkoutsCsv } from '../../utils/dataPortability';
import { addWorkoutToHistory, getWorkoutHistory } from '../../utils/storage';
import { evaluateAndUnlockBadges } from '../../utils/badgeService';
import { triggerHaptic } from '../../utils/audio';

const EASE = [0.22, 1, 0.36, 1];
const SPRING = { type: 'spring', stiffness: 320, damping: 32 };
const TOPIC = {
  goal: ['Objetivo', Target],
  level: ['Experiência', TrendingUp],
  gender: ['Género', UserRound],
  age: ['Idade', Hourglass],
  weight: ['Peso', Weight],
  height: ['Altura', Ruler],
  frequency: ['Dias', CalendarDays],
  sport: ['Desporto', Trophy],
  minutes: ['Tempo', Timer],
  location: ['Local', MapPin],
  restrictions: ['Foco', Crosshair],
  review: ['Revisão', ClipboardCheck]
};
const TOPICS = CALIBRATION_STEPS.map((s) => ({ id: s.id, label: TOPIC[s.id]?.[0] || s.title, Icon: TOPIC[s.id]?.[1] || Target }));
const N = TOPICS.length;

// Geometria do palco (unidades do viewBox 360 x 360)
const V = 360;
const C = V / 2;
const RING_R = 80;
const ORBIT_R = 146;
const NODE = 38;
const rad = (deg) => (deg * Math.PI) / 180;
const angleOf = (i) => -90 + (i * 360) / N;
const pt = (deg, r) => [C + Math.cos(rad(deg)) * r, C + Math.sin(rad(deg)) * r];
const pc = (n) => `${(n / V) * 100}%`;
function arc(fromDeg, toDeg, r) {
  const [x1, y1] = pt(fromDeg, r);
  const [x2, y2] = pt(toDeg, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
}

const START_MS = 450;
const TICK_MS = 80;
const ORBIT_S = 90;

/**
 * Abertura da calibração em motion graphics: o AB Coach aparece numa revelação circular, as 12 perguntas saem
 * dele como nós em órbita e acendem uma a uma (o anel à volta conta-as), e o título anuncia a avaliação inicial.
 * Acaba em repouso: a órbita roda devagar e o halo respira. Com movimento reduzido fica tudo montado e parado.
 */
export default function CoachIntro({ userName, onStart, onClose }) {
  const reduce = useReducedMotion();
  const fileInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null);
  const [lit, setLit] = useState(reduce ? N : 0);
  const firstName = String(userName || '').trim().split(/\s+/)[0] || '';
  const ready = lit >= N;

  // Contagem das perguntas: cada tique acende um segmento do anel, um raio e um nó da órbita
  useEffect(() => {
    if (reduce) return undefined;
    let timer = 0;
    const start = setTimeout(() => {
      timer = setInterval(() => {
        setLit((n) => {
          if (n + 1 >= N) clearInterval(timer);
          return Math.min(N, n + 1);
        });
      }, TICK_MS);
    }, START_MS);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [reduce]);

  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseCompetitorWorkoutsCsv(text, getWorkoutHistory());
      if (result.error) {
        setImportStatus({ type: 'error', text: result.error });
        return;
      }
      if (result.workouts.length === 0) {
        setImportStatus({
          type: result.skippedInvalid > 0 && !result.skippedDuplicates ? 'error' : 'ok',
          text: result.skippedDuplicates > 0
            ? `Os ${result.skippedDuplicates} treinos deste ficheiro já estavam guardados.`
            : 'Nenhum treino novo encontrado no ficheiro.'
        });
        return;
      }
      const sorted = [...result.workouts].sort((a, b) => a.timestamp - b.timestamp);
      sorted.forEach((w) => addWorkoutToHistory(w));
      evaluateAndUnlockBadges('workout');
      triggerHaptic([15, 40, 15]);
      const src = result.format === 'hevy' ? 'Hevy' : result.format === 'strong' ? 'Strong' : 'AB Fitness';
      setImportStatus({
        type: 'ok',
        text: `${result.workouts.length} treinos (${result.setsImported} séries) importados da ${src}. Já vamos usar as tuas cargas.`
      });
    } catch {
      setImportStatus({ type: 'error', text: 'Não foi possível ler o ficheiro CSV selecionado.' });
    }
  };

  const appear = (delay, y = 14) => (reduce ? { initial: false } : { initial: { opacity: 0, y }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, ease: EASE, delay } });
  const words = ['Vou', 'fazer-te', 'uma'];
  const ticker = ready ? `${N} perguntas prontas` : `A preparar · ${TOPICS[lit]?.label || ''}`;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
      <CalibrationBackdrop step={0} numeral="" />

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute z-20 right-3 top-[calc(env(safe-area-inset-top,0px)+10px)] w-11 h-11 rounded-full flex items-center justify-center text-zinc-300 hover:text-white bg-white/[0.06] border border-white/[0.08] cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
        </button>
      )}

      <div className="relative z-10 max-w-md mx-auto w-full px-5 pt-[calc(env(safe-area-inset-top,0px)+40px)] flex-1 flex flex-col">
        {/* Palco: o Coach no centro, o anel que conta as perguntas e a órbita dos 12 temas */}
        <div className="relative mx-auto w-full max-w-[316px] aspect-square" role="img" aria-label={`O AB Coach com as ${N} perguntas da calibração à volta`}>
          {ready && !reduce && (
            <motion.span
              aria-hidden="true"
              className="absolute rounded-full border border-pro/50"
              style={{ left: pc(C - RING_R), top: pc(C - RING_R), width: pc(2 * RING_R), height: pc(2 * RING_R) }}
              animate={{ scale: [1, 1.32], opacity: [0.6, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
            />
          )}

          {/* Órbita (roda devagar) com os raios e os nós */}
          <motion.div
            className="absolute inset-0"
            animate={reduce ? undefined : { rotate: 360 }}
            transition={reduce ? undefined : { duration: ORBIT_S, repeat: Infinity, ease: 'linear' }}
          >
            <svg viewBox={`0 0 ${V} ${V}`} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
              <circle cx={C} cy={C} r={ORBIT_R} fill="none" className="stroke-white/[0.06]" strokeWidth="1" strokeDasharray="2 6" />
              {TOPICS.map((t, i) => {
                const [x1, y1] = pt(angleOf(i), RING_R + 10);
                const [x2, y2] = pt(angleOf(i), ORBIT_R - NODE / 2 - 4);
                const on = i < lit;
                return (
                  <motion.line
                    key={t.id}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    strokeWidth="1"
                    className={on ? 'stroke-pro/60' : 'stroke-white/[0.05]'}
                    initial={false}
                    animate={{ pathLength: on || reduce ? 1 : 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  />
                );
              })}
            </svg>
            {TOPICS.map((t, i) => {
              const [x, y] = pt(angleOf(i), ORBIT_R);
              const on = i < lit;
              const Icon = t.Icon;
              return (
                <motion.div
                  key={t.id}
                  className="absolute"
                  style={{ left: pc(x - NODE / 2), top: pc(y - NODE / 2), width: pc(NODE), height: pc(NODE) }}
                  animate={reduce ? undefined : { rotate: -360 }}
                  transition={reduce ? undefined : { duration: ORBIT_S, repeat: Infinity, ease: 'linear' }}
                >
                  <motion.span
                    className={`w-full h-full rounded-full flex items-center justify-center border transition-colors duration-300 ${
                      on ? 'bg-gradient-to-b from-pro-cta to-pro-strong border-white/20 text-white shadow-[0_0_18px_var(--color-pro-glow)]' : 'bg-surface-2 border-white/[0.08] text-zinc-600'
                    }`}
                    initial={reduce ? false : { scale: 0, opacity: 0 }}
                    animate={{ scale: on || reduce ? 1 : 0.55, opacity: on || reduce ? 1 : 0.35 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  >
                    <Icon className="w-[45%] h-[45%]" strokeWidth={2} aria-hidden="true" />
                  </motion.span>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Anel de 12 segmentos: um por pergunta */}
          <svg viewBox={`0 0 ${V} ${V}`} className="absolute inset-0 w-full h-full" aria-hidden="true">
            {TOPICS.map((t, i) => {
              const a = angleOf(i);
              const on = i < lit;
              return (
                <path
                  key={t.id}
                  d={arc(a - 360 / N / 2 + 3.5, a + 360 / N / 2 - 3.5, RING_R)}
                  fill="none"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className={`transition-colors duration-300 ${on ? 'stroke-pro' : 'stroke-white/[0.08]'}`}
                  style={on ? { filter: 'drop-shadow(0 0 6px var(--color-pro-glow))' } : undefined}
                />
              );
            })}
          </svg>

          {/* O Coach: revelação circular */}
          <motion.div
            className="absolute rounded-full overflow-hidden border-2 border-white/10 bg-surface-2"
            style={{ left: pc(C - 64), top: pc(C - 64), width: pc(128), height: pc(128) }}
            initial={reduce ? false : { clipPath: 'circle(0% at 50% 50%)', scale: 0.86 }}
            animate={{ clipPath: 'circle(50% at 50% 50%)', scale: 1 }}
            transition={{ clipPath: { duration: 0.8, ease: EASE, delay: 0.15 }, scale: { ...SPRING, delay: 0.15 } }}
          >
            <img src="/coach/ab-coach-512.jpg" alt="" width={256} height={256} decoding="async" draggable={false} className="w-full h-full object-cover" />
          </motion.div>
        </div>

        {/* Contador ao vivo das perguntas */}
        <div className="mt-1 flex justify-center" aria-live="polite">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider tabular-nums transition-colors duration-300 ${
              ready ? 'border-pro/50 bg-pro/10 text-white' : 'border-white/[0.08] bg-white/[0.03] text-zinc-400'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${ready ? 'bg-pro' : 'bg-zinc-500 animate-pulse'}`} />
            {ticker}
          </span>
        </div>

        {/* Anúncio */}
        <div className="mt-5 text-center">
          <motion.p {...appear(0.9, 8)} className="text-[14px] text-zinc-400">
            {firstName ? `Olá, ${firstName}. Sou o AB Coach.` : 'Olá. Sou o AB Coach.'}
          </motion.p>
          <h1 className="mt-2 font-heading text-[34px] leading-[1.05] font-bold tracking-tight text-white">
            {words.map((w, i) => (
              <span key={w} className="inline-block overflow-hidden align-bottom pb-1 mr-[0.25em]">
                <motion.span className="inline-block" initial={reduce ? false : { y: '110%' }} animate={{ y: 0 }} transition={{ ...SPRING, delay: 1.1 + i * 0.08 }}>
                  {w}
                </motion.span>
              </span>
            ))}
            <br />
            <span className="inline-block overflow-hidden align-bottom pb-1">
              <motion.span
                className="inline-block bg-gradient-to-r from-pro to-white bg-clip-text text-transparent"
                initial={reduce ? false : { y: '110%' }}
                animate={{ y: 0 }}
                transition={{ ...SPRING, delay: 1.1 + words.length * 0.08 }}
              >
                avaliação inicial.
              </motion.span>
            </span>
          </h1>
          <motion.p {...appear(1.65)} className="mt-3 text-body text-zinc-300 leading-relaxed text-balance">
            Com as tuas respostas monto o teu plano de treino ideal e personalizado: carga, volume, dias e descanso.
          </motion.p>
        </div>

        <motion.div {...appear(1.85)} className="mt-5 grid grid-cols-3 divide-x divide-white/[0.08] rounded-2xl border border-white/[0.07] bg-surface-2/60 py-3">
          {[
            { n: N, label: 'perguntas' },
            { n: 2, label: 'minutos' },
            { n: 1, label: 'plano ideal' }
          ].map((st, i) => (
            <div key={st.label} className="text-center">
              <AnimatedCount value={st.n} from={reduce ? st.n : 0} duration={0.8 + i * 0.1} className="block font-display text-[28px] font-bold leading-none text-white" />
              <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{st.label}</span>
            </div>
          ))}
        </motion.div>

        <div className="mt-auto pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-2">
          {importStatus && (
            <p className={`text-xs flex items-center gap-2 leading-relaxed ${importStatus.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {importStatus.type === 'ok'
                ? <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                : <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
              <span>{importStatus.text}</span>
            </p>
          )}
          <motion.button
            {...appear(2.05)}
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onStart();
            }}
            whileTap={{ scale: 0.98 }}
            className="relative overflow-hidden w-full min-h-[58px] rounded-full glass-btn-pro font-bold text-[17px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {!reduce && (
              <motion.span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1/4 -skew-x-12 pointer-events-none bg-gradient-to-r from-transparent via-white/30 to-transparent"
                initial={{ x: '-150%' }}
                animate={{ x: '550%' }}
                transition={{ duration: 1.2, delay: 2.6, repeat: Infinity, repeatDelay: 3.4, ease: EASE }}
              />
            )}
            <span className="relative">Começar a avaliação inicial</span>
            <ArrowRight className="relative w-5 h-5" strokeWidth={2.2} aria-hidden="true" />
          </motion.button>
          <input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="sr-only" />
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              fileInputRef.current?.click();
            }}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Já treinas no Hevy ou Strong? Importar histórico (CSV)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
