import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, Upload, X } from 'lucide-react';
import { CALIBRATION_STEPS } from './calibrationSteps';
import { parseCompetitorWorkoutsCsv } from '../../utils/dataPortability';
import { addWorkoutToHistory, getWorkoutHistory } from '../../utils/storage';
import { evaluateAndUnlockBadges } from '../../utils/badgeService';
import { triggerHaptic } from '../../utils/audio';

const EASE = [0.22, 1, 0.36, 1];
const rise = (delay) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, ease: EASE, delay } });

/** O AB Coach apresenta-se antes da calibração (primeiro contacto depois de criar conta). */
export default function CoachIntro({ userName, onStart, onClose }) {
  const fileInputRef = useRef(null);
  const reduce = useReducedMotion();
  const [importStatus, setImportStatus] = useState(null);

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

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain">
      <div className="relative w-full max-w-md mx-auto aspect-[4/3] shrink-0 overflow-hidden">
        <motion.img
          src="/coach/ab-coach-hello.jpg"
          alt="AB Coach a acenar"
          width={800}
          height={447}
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[45%_20%]"
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: EASE }}
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-app to-transparent" />
        {/* Uma passagem de leitura sobre a foto: o Coach começa a calibrar */}
        {!reduce && <motion.div
          aria-hidden
          className="absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-pro/25 to-transparent border-b border-pro/60 pointer-events-none"
          initial={{ top: '-15%', opacity: 0 }}
          animate={{ top: '100%', opacity: [0, 1, 1, 0] }}
          transition={{ duration: 1.6, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
        />}
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Fechar" className="absolute right-3 top-[calc(env(safe-area-inset-top,0px)+10px)] w-11 h-11 rounded-xl flex items-center justify-center text-zinc-300 hover:text-white bg-black/40 cursor-pointer">
            <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="max-w-md mx-auto w-full px-5 pt-2 flex-1 flex flex-col">
        <motion.h1 {...rise(0.15)} className="font-heading text-title-xl font-bold tracking-tight text-white">
          {userName ? `Olá, ${userName}! Eu sou o AB Coach.` : 'Olá! Eu sou o AB Coach.'}
        </motion.h1>
        <motion.p {...rise(0.25)} className="mt-3 text-body text-zinc-300 leading-relaxed">
          Vou ser o teu treinador aqui dentro. Antes do primeiro treino preciso de te conhecer: objetivo, experiência, biometria e a tua rotina.
        </motion.p>
        <motion.p {...rise(0.33)} className="mt-2 text-body text-zinc-400">
          São {CALIBRATION_STEPS.length} perguntas rápidas, cerca de 2 minutos. No fim monto um protocolo feito para ti.
        </motion.p>
        <div className="mt-auto pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-3">
          {importStatus && (
            <p
              className={`text-xs flex items-center gap-2 leading-relaxed ${
                importStatus.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {importStatus.type === 'ok'
                ? <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                : <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
              <span>{importStatus.text}</span>
            </p>
          )}
          <motion.button
            {...rise(0.42)}
            type="button"
            onClick={onStart}
            whileTap={{ scale: 0.98 }}
            autoFocus
            className="w-full min-h-[56px] rounded-full glass-btn-pro font-bold text-body cursor-pointer"
          >
            Vamos começar
          </motion.button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="sr-only"
          />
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
