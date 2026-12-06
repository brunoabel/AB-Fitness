/**
 * Fitbit deixou de ser suportado na app (pedido do dono em 2026-12-06): sem OAuth nem leitura da API.
 * Fica só o gerador de dados simulados, usado nos testes do índice de prontidão composto.
 */

import { localDateKey } from '../../utils/dateKey.js';

export function generateSimulatedFitbitData(dateIso = localDateKey()) {
  const seed = dateIso.split('-').reduce((acc, part) => acc + Number(part), 0);
  const restingHr = 51 + (seed % 5);
  const sleepEfficiency = 84 + (seed % 10);
  const sleepMins = 450 + (seed % 50); // ~7.5 a 8.3 horas
  const steps = 9500 + (seed % 4000);
  const calories = 2450 + (seed % 350);

  return {
    provider: 'fitbit',
    date: dateIso,
    resting_hr_bpm: restingHr,
    sleep_score: Math.min(100, sleepEfficiency),
    sleep_duration_seconds: sleepMins * 60,
    calories_burned: calories,
    steps,
    is_simulated: true,
    last_synced_at: new Date().toISOString()
  };
}

