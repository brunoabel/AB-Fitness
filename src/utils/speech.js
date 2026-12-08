/**
 * AB Fitness — Serviço de Locução e Feedback de Voz (Web Speech API)
 * Transmite avisos auditivos nos fones de ouvido durante a corrida (splits, pausas e metas).
 */

import { isNativeApp, nativeSpeak, nativeStopSpeech } from '../platform/native.js';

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
  if (nativeSpeak(text, { lang: 'pt-PT' })) return;
  if (!isSpeechSupported()) return;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-PT';
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const voices = synth.getVoices ? synth.getVoices() : [];
    if (voices && voices.length > 0) {
      const ptVoice = voices.find((v) => v.lang && (v.lang.startsWith('pt') || v.lang.includes('Portuguese')));
      if (ptVoice) utterance.voice = ptVoice;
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
  if (s === 10) speakRaw('Dez segundos.');
  else if (s > 0) speakRaw(`${s} segundos.`);
};

/** spokenLine vem de utils/liftingVoice (por extenso); nextSetInfo é o texto do ecrã, só como recurso. */
export const announceRestComplete = (nextSetInfo, spokenLine = '') => {
  if (!getRestVoiceCuesPreference()) return;
  if (spokenLine) return speakRaw(spokenLine);
  speakRaw(nextSetInfo ? `Descanso concluído. ${nextSetInfo}.` : 'Descanso concluído. Próxima série.');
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
    timeText = `${splitMinutes} ${splitMinutes === 1 ? 'minuto' : 'minutos'} e ${splitSeconds} segundos`;
  } else if (splitMinutes > 0) {
    timeText = `${splitMinutes} ${splitMinutes === 1 ? 'minuto' : 'minutos'}`;
  } else {
    timeText = `${splitSeconds} segundos`;
  }

  // Converter pace (ex: "5'12\"" ou "5:12") para pronúncia limpa
  let paceText = '';
  if (paceStr) {
    const match = paceStr.match(/(\d+)[':](\d+)/);
    if (match) {
      paceText = `Ritmo: ${match[1]} e ${match[2]} por quilômetro.`;
    }
  }

  // Feedback adaptativo de performance do Audio-Coach
  let coachTip = '';
  if (previousDurationSeconds && previousDurationSeconds > 0) {
    const diff = Math.round(previousDurationSeconds - durationSeconds);
    if (diff >= 5) {
      coachTip = `Excelente aceleração! Estás ${diff} segundos mais rápido que o quilómetro anterior.`;
    } else if (diff <= -6) {
      coachTip = `Ritmo baixou ${Math.abs(diff)} segundos. Ajusta a respiração e foca na técnica de passada.`;
    } else {
      coachTip = 'Ritmo consistente e estável. Excelente controle de esforço!';
    }
  } else if (km === 1) {
    coachTip = 'Primeiro quilômetro concluído. Aquece o corpo e encontra o teu ritmo ideal.';
  }

  const message = `Quilômetro ${km} concluído. Parcial: ${timeText}. ${paceText} ${coachTip}`.trim();
  speakText(message);
};

export const announceStart = () => {
  speakText('Corrida iniciada. Bom treino, atleta!');
};

export const announcePause = () => {
  speakText('Corrida pausada.');
};

export const announceResume = () => {
  speakText('Corrida retomada.');
};

export const announceFinish = (distanceKm, durationSeconds, extra = '') => {
  const kmFormatted = Number(distanceKm || 0).toFixed(1);
  const mins = Math.floor((durationSeconds || 0) / 60);
  // speakRaw cancela a fala anterior: o recorde vai na mesma frase para não ser cortado
  speakText(`Treino de corrida concluído! Distância total de ${kmFormatted} quilômetros em ${mins} minutos. Parabéns!${extra ? ` ${extra}` : ''}`);
};
