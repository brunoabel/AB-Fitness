/**
 * AB Fitness — Serviço de Locução e Feedback de Voz (Web Speech API)
 * Transmite avisos auditivos nos fones de ouvido durante a corrida (splits, pausas e metas).
 */

import { isNativeApp, nativeSpeak, nativeStopSpeech } from '../platform/native.js';
import { tr } from '../i18n/tr.js';

const STORAGE_VOICE_KEY = 'ab_fitness_voice_cues_enabled_v1';
const STORAGE_REST_VOICE_KEY = 'ab_fitness_rest_voice_cues_v1';

export const isSpeechSupported = () => {
  if (isNativeApp()) return true;
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
};

export const getVoiceCuesPreference = () => {
  try {
    const saved = localStorage.getItem(STORAGE_VOICE_KEY);
    return saved !== null ? saved === 'true' : true; // Ativo por padrão
  } catch {
    return true;
  }
};

export const saveVoiceCuesPreference = (enabled) => {
  try {
    localStorage.setItem(STORAGE_VOICE_KEY, String(Boolean(enabled)));
  } catch {}
};

export const getRestVoiceCuesPreference = () => {
  try {
    return localStorage.getItem(STORAGE_REST_VOICE_KEY) === 'true'; // Opt-in por padrão
  } catch {
    return false;
  }
};

export const saveRestVoiceCuesPreference = (enabled) => {
  try {
    localStorage.setItem(STORAGE_REST_VOICE_KEY, String(Boolean(enabled)));
  } catch {}
};

/**
 * Desbloqueia o sintetizador de voz no iOS Safari (deve ser invocado em resposta a um gesto do utilizador)
 */
export const unlockSpeechIOS = () => {
  if (isNativeApp() || !isSpeechSupported()) return;
  try {
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(' ');
    utterance.volume = 0.01;
    synth.speak(utterance);
  } catch {}
};

export const stopSpeaking = () => {
  if (nativeStopSpeech()) return;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
};

function speakRaw(text) {
  if (!text) return;
  const lang = tr('voice:lang');
  if (nativeSpeak(text, { lang })) return;
  if (!isSpeechSupported()) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = synth.getVoices ? synth.getVoices() : [];
    if (voices && voices.length > 0) {
      // Primeiro a variante exata (pt-BR, en-US), depois qualquer voz da mesma língua
      const norm = (l) => String(l || '').replace('_', '-').toLowerCase();
      const base = lang.split('-')[0].toLowerCase();
      const voice = voices.find((v) => norm(v.lang) === lang.toLowerCase()) || voices.find((v) => norm(v.lang).startsWith(base));
      if (voice) utterance.voice = voice;
    }

    synth.speak(utterance);
  } catch (err) {
    console.warn('Falha no sintetizador de voz:', err);
  }
}

/**
 * Fala uma mensagem de texto usando a melhor voz em Português disponível no dispositivo
 */
export const speakText = (text) => {
  if (!getVoiceCuesPreference()) return;
  speakRaw(text);
};

export const announceRestCountdown = (seconds) => {
  if (!getRestVoiceCuesPreference()) return;
  const s = Number(seconds);
  if (s === 10) speakRaw(tr('voice:tenSeconds'));
  else if (s > 0) speakRaw(tr('voice:secondsDot', { count: s }));
};

/** spokenLine vem de utils/liftingVoice (por extenso); nextSetInfo é o texto do ecrã, só como recurso. */
export const announceRestComplete = (nextSetInfo, spokenLine = '') => {
  if (!getRestVoiceCuesPreference()) return;
  if (spokenLine) return speakRaw(spokenLine);
  speakRaw(nextSetInfo ? tr('voice:restDoneInfo', { info: nextSetInfo }) : tr('voice:restDoneNext'));
};

export const announceRestStart = (spokenLine) => {
  if (!getRestVoiceCuesPreference() || !spokenLine) return;
  speakRaw(spokenLine);
};

/**
 * Anúncio de KM Concluído (Split) com Audio-Coach Inteligente
 */
export const announceSplit = (km, durationSeconds, paceStr, previousDurationSeconds = null) => {
  if (!durationSeconds || durationSeconds <= 0) return;

  const splitMinutes = Math.floor(durationSeconds / 60);
  const splitSeconds = durationSeconds % 60;
  
  let timeText = '';
  if (splitMinutes > 0 && splitSeconds > 0) {
    timeText = tr('voice:minutesAndSeconds', { min: tr('voice:minutes', { count: splitMinutes }), sec: tr('voice:seconds', { count: splitSeconds }) });
  } else if (splitMinutes > 0) {
    timeText = tr('voice:minutes', { count: splitMinutes });
  } else {
    timeText = tr('voice:seconds', { count: splitSeconds });
  }

  // Converter pace (ex: "5'12\"" ou "5:12") para pronúncia limpa
  let paceText = '';
  if (paceStr) {
    const match = paceStr.match(/(\d+)[':](\d+)/);
    if (match) {
      paceText = tr('voice:pace', { min: match[1], sec: match[2] });
    }
  }

  // Feedback adaptativo de performance do Audio-Coach
  let coachTip = '';
  if (previousDurationSeconds && previousDurationSeconds > 0) {
    const diff = Math.round(previousDurationSeconds - durationSeconds);
    if (diff >= 5) {
      coachTip = tr('voice:faster', { count: diff });
    } else if (diff <= -6) {
      coachTip = tr('voice:slower', { count: Math.abs(diff) });
    } else {
      coachTip = tr('voice:steady');
    }
  } else if (km === 1) {
    coachTip = tr('voice:firstKm');
  }

  const message = `${tr('voice:split', { km, time: timeText })} ${paceText} ${coachTip}`.trim();
  speakText(message);
};

export const announceStart = () => {
  speakText(tr('voice:runStart'));
};

export const announcePause = () => {
  speakText(tr('voice:runPaused'));
};

export const announceResume = () => {
  speakText(tr('voice:runResumed'));
};

export const announceFinish = (distanceKm, durationSeconds, extra = '') => {
  const kmFormatted = Number(distanceKm || 0).toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const mins = Math.floor((durationSeconds || 0) / 60);
  // speakRaw cancela a fala anterior: o recorde vai na mesma frase para não ser cortado
  speakText(`${tr('voice:runFinish', { km: kmFormatted, mins })}${extra ? ` ${extra}` : ''}`);
};
