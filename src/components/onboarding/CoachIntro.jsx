import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, Upload, X } from 'lucide-react';
import { CALIBRATION_STEPS } from './calibrationSteps';
import { parseCompetitorWorkoutsCsv } from '../../utils/dataPortability';
import { addWorkoutToHistory, getWorkoutHistory } from '../../utils/storage';
import { evaluateAndUnlockBadges } from '../../utils/badgeService';
import { triggerHaptic } from '../../utils/audio';

const EASE = [0.22, 1, 0.36, 1];
const TOPIC_LABEL = {
  level: 'Experiência',
  goal: 'Objetivo',
  body: 'Corpo',
  frequency: 'Dias',
  sport: 'Outro desporto',
  minutes: 'Tempo',
  location: 'Local',
  restrictions: 'Zonas a proteger'
};
const TOPICS = CALIBRATION_STEPS.map((s) => ({ id: s.id, label: TOPIC_LABEL[s.id] || s.title }));
const N = TOPICS.length;
const COUNT_WORD = { 6: 'Seis', 7: 'Sete', 8: 'Oito', 9: 'Nove', 10: 'Dez' };

/**
 * Abertura da avaliação: o que vai ser perguntado, por ordem, e um único botão.
 * A lista entra uma vez, de cima para baixo; com movimento reduzido aparece parada.
 */
export default function CoachIntro({ userName, onStart, onClose }) {
  const reduce = useReducedMotion();
  const fileInputRef = useRef(null);
  const [importStatus, setImportStatus] = useState(null);
  const firstName = String(userName || '').trim().split(/\s+/)[0] || '';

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

  const appear = (delay) => (reduce ? { initial: false } : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, ease: EASE, delay } });

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
      <div className="max-w-md mx-auto w-full flex-1 flex flex-col px-6 pt-[calc(env(safe-area-inset-top,0px)+10px)]">
        <div className="flex justify-end h-11">
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Fechar" className="w-11 h-11 -mr-2.5 rounded-xl flex items-center justify-center text-zinc-500 hover:text-zinc-100 cursor-pointer">
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="mt-[min(6vh,48px)]">
          <motion.p {...appear(0)} className="text-[15px] text-zinc-400">
            {firstName ? `Olá, ${firstName}. Sou o AB Coach.` : 'Olá. Sou o AB Coach.'}
          </motion.p>
          <motion.h1 {...appear(0.06)} className="mt-3 font-heading text-[34px] leading-[1.08] font-bold tracking-tight text-white text-balance">
            {COUNT_WORD[N] || N} perguntas. Depois, o teu plano.
          </motion.h1>
          <motion.p {...appear(0.12)} className="mt-3 text-body text-zinc-400 leading-relaxed text-pretty">
            Carga, volume, dias e descanso saem das tuas respostas.
          </motion.p>
        </div>

        <ol className="mt-8 grid grid-cols-2 gap-x-5 border-t border-white/[0.08]" aria-label="O que vou perguntar">
          {TOPICS.map((t, i) => (
            <motion.li
              key={t.id}
              {...(reduce ? { initial: false } : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, ease: EASE, delay: 0.25 + i * 0.05 } })}
              className="flex items-baseline gap-3 py-2.5 border-b border-white/[0.08] min-w-0"
            >
              <span className="w-4 text-[13px] tabular-nums text-zinc-500">{i + 1}</span>
              <span className="text-[14px] text-zinc-200 truncate">{t.label}</span>
            </motion.li>
          ))}
        </ol>

        <div className="mt-auto pt-8 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-2">
          {importStatus && (
            <p className={`text-xs flex items-center gap-2 leading-relaxed ${importStatus.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`} role="status">
              {importStatus.type === 'ok'
                ? <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                : <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
              <span>{importStatus.text}</span>
            </p>
          )}
          <motion.button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onStart();
            }}
            whileTap={{ scale: 0.98 }}
            className="w-full min-h-[56px] rounded-full bg-primary text-app font-bold text-body cursor-pointer"
          >
            Começar
          </motion.button>
          <input ref={fileInputRef} type="file" accept=".csv,text/csv" onChange={handleImportCsv} className="sr-only" />
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              fileInputRef.current?.click();
            }}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-[13px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer touch-manipulation"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Importar histórico do Hevy ou Strong</span>
          </button>
        </div>
      </div>
    </div>
  );
}
