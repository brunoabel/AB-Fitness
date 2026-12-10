import React, { useMemo } from 'react';
import { currentLocale, tr } from '../../i18n/tr.js';

/**
 * Semana do atleta em 7 células, de segunda a domingo: branco = treinou, quase preto = não treinou, contorno = hoje.
 * `dots` desenha a versão pequena da lista de atletas.
 * Sem tokens de calor: esses são só do mapa de recuperação. O leitor de ecrã recebe o total no aria-label.
 */
export default function WeekStrip({ daysTrainedThisWeek = [], size = 18, dots = false, today = new Date() }) {
  const locale = currentLocale();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const dayLabels = useMemo(() => [1, 2, 3, 4, 5, 6, 0].map((d) => tr(`common:weekdaysShort.${d}`)), [locale]);
  const trained = new Set((daysTrainedThisWeek || []).map(Number));
  const todayIso = today.getDay() || 7;
  return (
    <div className={`flex items-center ${dots ? 'gap-[3px]' : 'gap-1'}`} role="img" aria-label={tr('trainer:week.treinouDe7Dias', { size: trained.size })}>
      {dayLabels.map((label, idx) => {
        const did = trained.has(idx + 1);
        return (
          <span
            key={idx}
            title={did ? tr('trainer:week.treinou', { dia: label }) : label}
            aria-hidden="true"
            style={{ width: size, height: size }}
            className={`${dots ? 'rounded-full' : 'rounded-[4px]'} border shrink-0 ${
              did ? 'bg-white border-white' : dots ? 'bg-white/20 border-transparent' : 'bg-white/[0.06] border-white/[0.06]'
            } ${
              idx + 1 === todayIso ? 'outline outline-1 outline-offset-1 outline-white/50' : ''
            }`}
          />
        );
      })}
    </div>
  );
}
