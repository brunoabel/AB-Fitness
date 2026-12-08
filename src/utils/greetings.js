/**
 * Saudações contextuais do header (estilo "abrir o app e ele já te conhece").
 * Escolhe uma frase pelo contexto (hora, dia, treino de hoje, streak, semana) e mantém-na estável
 * durante a sessão: a semente é o dia + a sessão do browser, por isso não muda a cada render.
 */
import { tr } from '../i18n/tr.js';

const SEED_KEY = 'ab_greeting_seed_v1';

function sessionSeed() {
  try {
    let s = sessionStorage.getItem(SEED_KEY);
    if (!s) {
      s = String(Math.floor(Math.random() * 1e9));
      sessionStorage.setItem(SEED_KEY, s);
    }
    return Number(s);
  } catch {
    return 7;
  }
}

const pick = (list, seed) => list[seed % list.length];
// Frases em src/i18n/locales/<idioma>/home.json (greetings), listas com {n} para o nome
const G = (key, values) => tr(`home:greetings.${key}`, { returnObjects: true, ...values });
const withName = (text, name) => text.replaceAll('{n}', name ? `, ${name}` : '').replaceAll('{N}', name || tr('home:greetings.athlete'));

/**
 * @param {{ name?: string, streak: number, done: number, target: number, todayWorkout?: object, trainedToday: boolean, now?: Date }} ctx
 */
export function buildGreeting({ name = '', streak = 0, done = 0, target = 4, todayWorkout, trainedToday = false, now = new Date() }) {
  const h = now.getHours();
  const dow = now.getDay(); // 0 = domingo
  const seed = sessionSeed() + now.getDate();
  const isRest = Boolean(todayWorkout?.isRestDay) || !todayWorkout?.exercises?.length;
  const workoutName = todayWorkout?.title ? todayWorkout.title.split(/[&:·-]/)[0].trim() : '';

  // Ordem de prioridade: o que é mais relevante agora ganha
  if (trainedToday) {
    return withName(pick(G('trained'), seed), name);
  }
  if (done >= target && target > 0) {
    return withName(pick(G('weekDone'), seed), name);
  }
  if (h >= 0 && h < 5) {
    return withName(pick(G('lateNight'), seed), name);
  }
  if (isRest) {
    return withName(pick(G('rest'), seed), name);
  }
  if (streak >= 7) {
    return withName(pick(G('streak', { streak }), seed), name);
  }
  if (streak === 0 && done === 0 && dow !== 1) {
    return withName(pick(G('restart'), seed), name);
  }
  if (dow === 1 && h < 14) {
    return withName(pick(G('monday'), seed), name);
  }
  if (dow === 5) {
    return withName(pick(G('friday'), seed), name);
  }
  if (workoutName && seed % 3 === 0) {
    return withName(pick(G('workout', { workout: workoutName }), seed), name);
  }
  if (h < 12) return withName(pick(G('morning'), seed), name);
  if (h < 19) return withName(pick(G('afternoon'), seed), name);
  return withName(pick(G('evening'), seed), name);
}
