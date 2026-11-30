/**
 * Ponte de plataforma: o mesmo código corre na web (Vercel) e dentro da app iOS (Capacitor).
 * Tudo o que depende do sítio onde a app corre passa por aqui, para o resto do código não ter de saber.
 *
 * - isNativeApp(): true dentro da app iOS/Android.
 * - apiUrl(path): na web os caminhos relativos funcionam; na app a origem é capacitor://localhost,
 *   por isso as APIs da Vercel são chamadas pelo domínio público.
 * - publicUrl(path): links que saem da app (e-mails, OAuth) apontam sempre para o domínio público;
 *   na app, os Universal Links trazem o utilizador de volta (ver public/.well-known/apple-app-site-association).
 * - canSellOnWeb(): pagamentos Stripe só na web. Dentro da app iOS a subscrição é vendida pela Apple
 *   (App Store Review Guideline 3.1.1), por isso os botões de checkout ficam escondidos.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

export const PUBLIC_ORIGIN = 'https://www.abfitness.app';

export function isNativeApp() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** 'ios' | 'android' | 'web' */
export function platformName() {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

export function apiUrl(path) {
  const p = path.startsWith('/') ? path : `/${path}`;
  return isNativeApp() ? `${PUBLIC_ORIGIN}${p}` : p;
}

/** Origem para links externos: na web a do próprio site (inclui previews e localhost); na app o domínio público. */
export function publicOrigin() {
  if (isNativeApp()) return PUBLIC_ORIGIN;
  return typeof window !== 'undefined' ? window.location.origin : PUBLIC_ORIGIN;
}

export function publicUrl(path = '/') {
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${publicOrigin()}${p}`;
}

export function canSellOnWeb() {
  return !isNativeApp();
}

let hapticsModule = null;
/**
 * Háptico nativo (UIImpactFeedbackGenerator no iOS). `pattern`: duração em ms (como navigator.vibrate) ou
 * um padrão [vibra, pausa, vibra]. Durações curtas = toque leve; padrões = confirmação de sucesso.
 * Devolve false fora da app nativa, para o chamador usar navigator.vibrate.
 */
export function nativeHaptic(pattern) {
  if (!isNativeApp()) return false;
  const load = hapticsModule || (hapticsModule = import('@capacitor/haptics'));
  load
    .then(({ Haptics, ImpactStyle, NotificationType }) => {
      if (Array.isArray(pattern)) return Haptics.notification({ type: NotificationType.Success });
      const ms = Number(pattern) || 15;
      const style = ms >= 40 ? ImpactStyle.Heavy : ms >= 14 ? ImpactStyle.Medium : ImpactStyle.Light;
      return Haptics.impact({ style });
    })
    .catch(() => {});
  return true;
}

let coachSpeechPlugin = null;
function getCoachSpeech() {
  return coachSpeechPlugin || (coachSpeechPlugin = registerPlugin('CoachSpeech'));
}

/**
 * Síntese de voz nativa (AVSpeechSynthesizer com AVAudioSession .duckOthers no iOS).
 * Baixa o volume da música em vez de a pausar. Devolve false fora da app nativa.
 */
export function nativeSpeak(text, { lang = 'pt-PT', rate, pitch = 1.0, volume = 1.0 } = {}) {
  if (!isNativeApp() || !text) return false;
  try {
    const payload = { text, lang, pitch, volume };
    if (Number.isFinite(rate)) payload.rate = rate;
    getCoachSpeech().speak(payload).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function nativeStopSpeech() {
  if (!isNativeApp()) return false;
  try {
    getCoachSpeech().stop().catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/**
 * Na app nativa, `<a download href="blob:...">` não faz nada (o Capacitor entrega o blob: ao iOS, que não o abre).
 * Partilha o ficheiro pela folha do sistema (Guardar em Ficheiros, Mail, AirDrop). Chamar dentro do toque do
 * utilizador e sem await antes (a Web Share exige gesto). Devolve false fora da app ou sem suporte.
 */
export function shareFileOnNative(blob, filename) {
  if (!isNativeApp() || typeof navigator === 'undefined' || typeof navigator.share !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    let file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      file = new File([blob], filename, { type: 'text/plain' });
      if (!navigator.canShare({ files: [file] })) return false;
    }
    navigator.share({ files: [file], title: filename }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

let screenAwakePlugin = null;
let keepAwakeHolders = 0;
/**
 * Mantém o ecrã ligado na app nativa (UIApplication.isIdleTimerDisabled). Contado por quem o pede:
 * treino e corrida podem estar ativos ao mesmo tempo. Devolve false fora da app nativa.
 */
export function setNativeKeepAwake(enabled) {
  if (!isNativeApp()) return false;
  keepAwakeHolders = Math.max(0, keepAwakeHolders + (enabled ? 1 : -1));
  try {
    const plugin = screenAwakePlugin || (screenAwakePlugin = registerPlugin('ScreenAwake'));
    plugin.setKeepAwake({ enabled: keepAwakeHolders > 0 }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
