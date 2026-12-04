import React, { useEffect, useState } from 'react';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/scrollLock';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  X,
  Activity,
  HeartPulse,
  Moon,
  Flame,
  Link2,
  RefreshCw,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { useAuth } from '../../context';
import {
  getConnectedWearables,
  getLocalBiometrics,
  connectWearable,
  disconnectWearable,
  syncWearableData,
  computeReadinessIndex
} from '../../services/wearables/wearableManager';
import {
  isAppleHealthAvailable,
  isAppleHealthPlatform,
  requestAppleHealthAuthorization,
  getAppleHealthCoachConsent,
  setAppleHealthCoachConsent
} from '../../services/wearables/appleHealthService';
import { buildWhoopAuthUrl, getWhoopClientId } from '../../services/wearables/whoopService';
import { buildFitbitAuthUrl, getFitbitClientId } from '../../services/wearables/fitbitService';
import { buildStravaAuthUrl, getStravaClientId } from '../../services/wearables/stravaService';
import { buildGarminAuthUrl, getGarminClientId } from '../../services/wearables/garminService';
import { WhoopMark, FitbitMark, StravaMark, GarminMark, AppleHealthMark } from './WearableLogos';

import { publicOrigin, isNativeApp } from '../../platform/native.js';
import { friendlyError } from '../ui/friendlyError';
const SPRING = { type: 'spring', stiffness: 400, damping: 36 };

function formatProviderName(providerUsed) {
  if (providerUsed === 'composite') return 'Fusão Multi-Sensor';
  if (providerUsed === 'apple_health') return 'Apple Health';
  if (providerUsed === 'whoop') return 'WHOOP';
  if (providerUsed === 'fitbit') return 'Fitbit';
  if (providerUsed === 'strava') return 'Strava';
  if (providerUsed === 'garmin') return 'Garmin';
  return providerUsed;
}

function MetricBadge({ icon: Icon, label, value, sub }) {
  return (
    <div className="flex flex-col justify-between min-w-0">
      <div className="flex items-center gap-1.5 text-zinc-400">
        <Icon className="w-3.5 h-3.5 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="text-[11px] font-medium truncate">{label}</span>
      </div>
      <div className="mt-1">
        <span className="font-display text-[18px] font-semibold text-white tracking-[-0.02em] tabular-nums">
          {value}
        </span>
        {sub && <span className="ml-1 text-[11px] font-normal text-zinc-400">{sub}</span>}
      </div>
    </div>
  );
}

export default function WearablesModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const userId = user?.id;

  const [connections, setConnections] = useState({});
  const [biometrics, setBiometrics] = useState({});
  const [syncingProvider, setSyncingProvider] = useState(null);
  const [appleHealthAiConsent, setAppleHealthAiConsent] = useState(() => getAppleHealthCoachConsent().granted);
  const [appleHealthError, setAppleHealthError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [nativeOauthNotice, setNativeOauthNotice] = useState('');
  const [appleHealthOnIos, setAppleHealthOnIos] = useState(false);
  const nativeApp = isNativeApp();

  const hasAnyAppleHealthReading = (bio) =>
    Boolean(
      bio &&
        (bio.hrv_ms != null ||
          bio.resting_hr_bpm != null ||
          bio.sleep_duration_seconds != null ||
          bio.weight_kg != null ||
          bio.steps != null)
    );

  const loadData = async () => {
    const conns = await getConnectedWearables(userId);
    const bios = getLocalBiometrics();
    setConnections(conns);
    setBiometrics(bios);
    return bios;
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    let alive = true;
    (async () => {
      const [conns, available] = await Promise.all([
        getConnectedWearables(userId),
        isAppleHealthPlatform() ? isAppleHealthAvailable() : Promise.resolve(false)
      ]);
      const bios = getLocalBiometrics();
      if (alive) {
        setConnections(conns);
        setBiometrics(bios);
        setAppleHealthOnIos(available);
      }
    })();
    return () => {
      alive = false;
    };
  }, [isOpen, userId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    lockBodyScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlockBodyScroll();
    };
  }, [isOpen, onClose]);

  const handleConnectOfficial = (provider) => {
    triggerHaptic(10);
    // Na app iOS o login do fornecedor abre no Safari e o regresso não volta à app (o estado do OAuth fica na
    // webview). A ligação é guardada na conta, por isso faz-se no site e aparece aqui.
    if (isNativeApp()) {
      const names = { whoop: 'WHOOP', fitbit: 'Fitbit', strava: 'Strava', garmin: 'Garmin' };
      setNativeOauthNotice(
        `Para ligar ${names[provider] || 'este dispositivo'}, entra em www.abfitness.app com esta conta e liga-o em Wearables. A ligação aparece aqui automaticamente.`
      );
      return;
    }
    const redirectUri = `${publicOrigin()}/auth/callback/wearable`;
    const builders = {
      whoop: buildWhoopAuthUrl,
      fitbit: buildFitbitAuthUrl,
      strava: buildStravaAuthUrl,
      garmin: buildGarminAuthUrl
    };
    const buildFn = builders[provider];
    const url = buildFn ? buildFn(redirectUri) : null;
    if (url) window.location.href = url;
  };

  const handleDisconnect = async (provider) => {
    triggerHaptic(10);
    setSyncError('');
    setSyncingProvider(provider);
    try {
      await disconnectWearable(userId, provider);
      await loadData();
    } catch (err) {
      setSyncError(friendlyError(err, 'Não foi possível desconectar este dispositivo. Tenta de novo.'));
    } finally {
      setSyncingProvider(null);
    }
  };

  const handleSync = async (provider) => {
    triggerHaptic(8);
    setSyncError('');
    setSyncingProvider(provider);
    try {
      await syncWearableData(userId, provider);
      await loadData();
    } catch (err) {
      setSyncError(friendlyError(err, 'Não foi possível sincronizar este dispositivo. Tenta de novo.'));
    } finally {
      setSyncingProvider(null);
    }
  };

  const handleConnectAppleHealth = async () => {
    triggerHaptic(10);
    setAppleHealthError('');
    setSyncingProvider('apple_health');
    const auth = await requestAppleHealthAuthorization();
    if (!auth.authorized) {
      setAppleHealthError(auth.error || 'Autorização do Apple Health recusada. Ativa em Definições > Saúde.');
      setSyncingProvider(null);
      return;
    }
    await connectWearable(userId, 'apple_health', 'connected');
    const bios = await loadData();
    if (!hasAnyAppleHealthReading(bios?.apple_health)) {
      setAppleHealthError(
        'Não foi possível ler dados do Apple Health. Se recusaste alguma categoria, abre a app Saúde, toca em Perfil, depois em Aplicações, escolhe AB Fitness e ativa a leitura das métricas.'
      );
    }
    setSyncingProvider(null);
  };

  const handleToggleAppleHealthConsent = () => {
    triggerHaptic(8);
    const next = setAppleHealthCoachConsent(!appleHealthAiConsent);
    setAppleHealthAiConsent(next.granted);
  };

  const appleConn = connections.apple_health;
  const whoopConn = connections.whoop;
  const fitbitConn = connections.fitbit;
  const stravaConn = connections.strava;
  const garminConn = connections.garmin;
  const appleBio = biometrics.apple_health;
  const whoopBio = biometrics.whoop;
  const fitbitBio = biometrics.fitbit;
  const stravaBio = biometrics.strava;
  const garminBio = biometrics.garmin;

  const readiness = computeReadinessIndex({
    apple_health: appleConn ? appleBio : null,
    whoop: whoopConn ? whoopBio : null,
    fitbit: fitbitConn ? fitbitBio : null,
    strava: stravaConn ? stravaBio : null,
    garmin: garminConn ? garminBio : null
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Dispositivos & Wearables"
        >
          {/* Overlay Escuro com Blur */}
          <motion.div
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              triggerHaptic(8);
              onClose();
            }}
          />

          {/* Modal Container */}
          <motion.div
            className="relative w-full max-w-lg max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto overscroll-contain bg-app border border-white/[0.08] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] will-change-transform text-white"
            initial={{ y: '100%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={reducedMotion ? { duration: 0 } : SPRING}
          >
            {/* Grab handle mobile */}
            <span className="sm:hidden block mx-auto -mt-1 mb-3 w-10 h-1 rounded-full bg-white/20" aria-hidden />

            {/* Cabeçalho */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1 shrink-0">
                  <WhoopMark size={26} className="rounded-lg" />
                  <FitbitMark size={26} className="rounded-lg" />
                </div>
                <div>
                  <h2 className="font-heading text-section font-semibold text-white tracking-tight">
                    Dispositivos &amp; Wearables
                  </h2>
                  <p className="text-[12px] text-zinc-400">
                    Sincronização biométrica via APIs oficiais
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onClose();
                }}
                aria-label="Fechar modal"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer hover:bg-white/[0.06] transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {/* Painel de Prontidão (visível se pelo menos 1 wearable estiver ligado) */}
            {readiness && (
              <div className="mt-4 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.09] relative overflow-hidden">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-full border-2 flex items-center justify-center font-display text-[17px] font-semibold tabular-nums tracking-[-0.02em] shrink-0"
                      style={{
                        borderColor: readiness.color,
                        color: readiness.color
                      }}
                    >
                      {readiness.isStale || readiness.score == null ? '--' : `${readiness.score}%`}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: readiness.color }}
                        />
                        <span className="text-[13px] font-semibold text-white uppercase tracking-wider">
                          {readiness.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {readiness.isStale
                          ? `Leitura indisponível (${formatProviderName(readiness.providerUsed)})`
                          : `Índice Biomecânico do Dia (${formatProviderName(readiness.providerUsed)})`}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-white/[0.06] flex items-start gap-2.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: readiness.color }}
                    aria-hidden="true"
                  />
                  <p className="text-[12px] text-zinc-300 leading-relaxed">
                    <span className="font-semibold text-white">Parecer AB Coach:</span> {readiness.advice}
                  </p>
                </div>
              </div>
            )}

            {/* Lista de Dispositivos */}
            <div className="mt-5 space-y-4">
              {appleHealthOnIos && (
                <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 transition-all">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <AppleHealthMark size={40} />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">Apple Health</h3>
                          {appleConn ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Conectado
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-400 font-medium">Desconectado</span>
                          )}
                        </div>
                        <p className="text-[12px] text-zinc-400">
                          Sono, HRV, FC em repouso, peso, passos e registo de treinos
                        </p>
                      </div>
                    </div>

                    {appleConn && (
                      <button
                        type="button"
                        onClick={() => handleSync('apple_health')}
                        disabled={syncingProvider === 'apple_health'}
                        aria-label="Sincronizar Apple Health"
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                        title="Sincronizar agora"
                      >
                        <RefreshCw
                          className={`w-4 h-4 ${syncingProvider === 'apple_health' ? 'animate-spin text-white' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  {appleConn && appleBio && (
                    appleBio.is_stale && appleBio.steps == null ? (
                      <p className="mt-4 pt-3.5 border-t border-white/[0.06] text-[12px] text-zinc-400">
                        Sem leituras recentes no Apple Health. Toca em sincronizar ou verifica as permissões na app Saúde (Perfil, Aplicações, AB Fitness).
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                        <MetricBadge
                          icon={Activity}
                          label="Recuperação"
                          value={appleBio.recovery_score != null ? `${appleBio.recovery_score}%` : '--'}
                        />
                        <MetricBadge
                          icon={HeartPulse}
                          label="HRV"
                          value={appleBio.hrv_ms ?? '--'}
                          sub={appleBio.hrv_ms != null ? 'ms' : undefined}
                        />
                        <MetricBadge
                          icon={Flame}
                          label="FC Repouso"
                          value={appleBio.resting_hr_bpm ?? '--'}
                          sub={appleBio.resting_hr_bpm != null ? 'bpm' : undefined}
                        />
                        <MetricBadge
                          icon={Moon}
                          label={appleBio.sleep_duration_seconds != null ? 'Sono' : 'Passos'}
                          value={
                            appleBio.sleep_duration_seconds != null
                              ? `${Math.floor(appleBio.sleep_duration_seconds / 3600)}h ${Math.floor((appleBio.sleep_duration_seconds % 3600) / 60)}m`
                              : (appleBio.steps != null ? appleBio.steps.toLocaleString('pt-PT') : '--')
                          }
                        />
                      </div>
                    )
                  )}

                  {appleConn && (
                    <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-white">Partilhar com o AB Coach (IA)</p>
                        <p className="text-[11px] text-zinc-400 leading-relaxed mt-0.5">
                          Opcional: autoriza incluir prontidão, sono e HRV do Apple Health nos pedidos ao AB Coach (Google Gemini). Nunca usado para publicidade.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={appleHealthAiConsent}
                        aria-label="Autorizar partilha do Apple Health com o AB Coach"
                        onClick={handleToggleAppleHealthConsent}
                        className={`tap-44 relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 mt-0.5 ${
                          appleHealthAiConsent ? 'bg-accent' : 'bg-white/[0.12]'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                            appleHealthAiConsent ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  )}

                  {appleHealthError && (
                    <p className="mt-3 text-[11px] text-amber-300 leading-relaxed">{appleHealthError}</p>
                  )}

                  <div className="mt-4 space-y-2">
                    {!appleConn ? (
                      <button
                        type="button"
                        onClick={handleConnectAppleHealth}
                        disabled={syncingProvider === 'apple_health'}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        {syncingProvider === 'apple_health' ? 'A ligar Apple Health...' : 'Conectar Apple Health'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDisconnect('apple_health')}
                        className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        Desconectar Apple Health
                      </button>
                    )}
                  </div>
                </div>
              )}

              {syncError && (
                <p role="alert" className="text-[12px] text-rose-300 bg-rose-500/10 border-l-2 border-rose-400 rounded-r-lg px-3 py-2.5 leading-relaxed">
                  {syncError}
                </p>
              )}

              {nativeOauthNotice && (
                <p role="status" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2.5 leading-relaxed">
                  {nativeOauthNotice}
                </p>
              )}

              {/* Card WHOOP */}
              {(!nativeApp || Boolean(whoopConn || getWhoopClientId())) && (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 transition-all">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <WhoopMark size={40} />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">WHOOP 4.0</h3>
                        {whoopConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {whoopConn.status === 'simulated' ? 'Simulado' : 'Conectado'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">Desconectado</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        Recuperação fisiológica, HRV e Strain diário
                      </p>
                    </div>
                  </div>

                  {whoopConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('whoop')}
                      disabled={syncingProvider === 'whoop'}
                      aria-label="Sincronizar WHOOP"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title="Sincronizar agora"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${syncingProvider === 'whoop' ? 'animate-spin text-white' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                {/* Métricas Whoop */}
                {whoopConn && whoopBio && (
                  whoopBio.is_stale || whoopBio.recovery_score == null ? (
                    <p className="mt-4 pt-3.5 border-t border-white/[0.06] text-[12px] text-zinc-400">
                      Sem dados recentes da WHOOP. Toca em sincronizar para tentar de novo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label="Recuperação"
                        value={`${whoopBio.recovery_score}%`}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label="HRV"
                        value={whoopBio.hrv_ms ?? '--'}
                        sub={whoopBio.hrv_ms != null ? 'ms' : undefined}
                      />
                      <MetricBadge
                        icon={Flame}
                        label="Day Strain"
                        value={whoopBio.day_strain ?? '--'}
                      />
                      <MetricBadge
                        icon={Moon}
                        label="Sono"
                        value={
                          whoopBio.sleep_duration_seconds != null
                            ? `${Math.floor(whoopBio.sleep_duration_seconds / 3600)}h ${Math.floor((whoopBio.sleep_duration_seconds % 3600) / 60)}m`
                            : '--'
                        }
                      />
                    </div>
                  )
                )}

                {/* Ações Whoop */}
                <div className="mt-4 space-y-2">
                  {!whoopConn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConnectOfficial('whoop')}
                        disabled={!getWhoopClientId()}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                        title={getWhoopClientId() ? undefined : 'Requer Client ID WHOOP'}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        Conectar com WHOOP
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getWhoopClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          Ligação indisponível neste momento.
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('whoop')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      Desconectar WHOOP
                    </button>
                  )}
                </div>
              </div>
              )}

              {/* Card FITBIT */}
              {(!nativeApp || Boolean(fitbitConn || getFitbitClientId())) && (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 transition-all">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <FitbitMark size={40} />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">
                          Fitbit
                          <span className="text-[12px] font-normal text-zinc-400 ml-1">by Google</span>
                        </h3>
                        {fitbitConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {fitbitConn.status === 'simulated' ? 'Simulado' : 'Conectado'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">Desconectado</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        FC em repouso, sono, passos e queima calórica
                      </p>
                    </div>
                  </div>

                  {fitbitConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('fitbit')}
                      disabled={syncingProvider === 'fitbit'}
                      aria-label="Sincronizar Fitbit"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title="Sincronizar agora"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${syncingProvider === 'fitbit' ? 'animate-spin text-white' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                {/* Métricas Fitbit */}
                {fitbitConn && fitbitBio && (
                  fitbitBio.is_stale || (fitbitBio.resting_hr_bpm == null && fitbitBio.sleep_score == null) ? (
                    <p className="mt-4 pt-3.5 border-t border-white/[0.06] text-[12px] text-zinc-400">
                      Sem dados recentes da Fitbit. Toca em sincronizar para tentar de novo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={HeartPulse}
                        label="FC Repouso"
                        value={fitbitBio.resting_hr_bpm ?? '--'}
                        sub={fitbitBio.resting_hr_bpm != null ? 'bpm' : undefined}
                      />
                      <MetricBadge
                        icon={Moon}
                        label="Score Sono"
                        value={fitbitBio.sleep_score != null ? `${fitbitBio.sleep_score}/100` : '--'}
                      />
                      <MetricBadge
                        icon={Flame}
                        label="Calorias"
                        value={fitbitBio.calories_burned ?? '--'}
                        sub={fitbitBio.calories_burned != null ? 'kcal' : undefined}
                      />
                      <MetricBadge
                        icon={Activity}
                        label="Passos"
                        value={fitbitBio.steps != null ? fitbitBio.steps.toLocaleString('pt-PT') : '--'}
                      />
                    </div>
                  )
                )}

                {/* Ações Fitbit */}
                <div className="mt-4 space-y-2">
                  {!fitbitConn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConnectOfficial('fitbit')}
                        disabled={!getFitbitClientId()}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                        title={getFitbitClientId() ? undefined : 'Requer Client ID Fitbit'}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        Conectar com Fitbit
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getFitbitClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          Ligação indisponível neste momento.
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('fitbit')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      Desconectar Fitbit
                    </button>
                  )}
                </div>
              </div>
              )}

              {/* Card GARMIN CONNECT */}
              {(!nativeApp || Boolean(garminConn || getGarminClientId())) && (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 transition-all">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <GarminMark size={40} />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">
                          Garmin Connect
                        </h3>
                        {garminConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {garminConn.status === 'simulated' ? 'Simulado' : 'Conectado'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">Desconectado</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        Body Battery, HRV noturno, FC em repouso e sono
                      </p>
                    </div>
                  </div>

                  {garminConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('garmin')}
                      disabled={syncingProvider === 'garmin'}
                      aria-label="Sincronizar Garmin"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title="Sincronizar agora"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${syncingProvider === 'garmin' ? 'animate-spin text-white' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                {garminConn && garminBio && (
                  garminBio.is_stale || (garminBio.recovery_score == null && garminBio.sleep_score == null) ? (
                    <p className="mt-4 pt-3.5 border-t border-white/[0.06] text-[12px] text-zinc-400">
                      Sem dados recentes da Garmin. Toca em sincronizar para tentar de novo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label="Body Battery"
                        value={garminBio.recovery_score != null ? `${garminBio.recovery_score}%` : '--'}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label="HRV"
                        value={garminBio.hrv_ms ?? '--'}
                        sub={garminBio.hrv_ms != null ? 'ms' : undefined}
                      />
                      <MetricBadge
                        icon={Moon}
                        label="Score Sono"
                        value={garminBio.sleep_score != null ? `${garminBio.sleep_score}/100` : '--'}
                      />
                      <MetricBadge
                        icon={Flame}
                        label="Calorias"
                        value={garminBio.calories_burned ?? '--'}
                        sub={garminBio.calories_burned != null ? 'kcal' : undefined}
                      />
                    </div>
                  )
                )}

                <div className="mt-4 space-y-2">
                  {!garminConn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConnectOfficial('garmin')}
                        disabled={!getGarminClientId()}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                        title={getGarminClientId() ? undefined : 'Requer Client ID Garmin'}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        Conectar com Garmin
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getGarminClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          Ligação indisponível neste momento.
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('garmin')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      Desconectar Garmin
                    </button>
                  )}
                </div>
              </div>
              )}

              {/* Card STRAVA */}
              {(!nativeApp || Boolean(stravaConn || getStravaClientId())) && (
              <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 transition-all">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <StravaMark size={40} />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">
                          Strava
                        </h3>
                        {stravaConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {stravaConn.status === 'simulated' ? 'Simulado' : 'Conectado'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">Desconectado</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        Carga cardiovascular relativa (Suffer Score) e atividades
                      </p>
                    </div>
                  </div>

                  {stravaConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('strava')}
                      disabled={syncingProvider === 'strava'}
                      aria-label="Sincronizar Strava"
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title="Sincronizar agora"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${syncingProvider === 'strava' ? 'animate-spin text-white' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>

                {stravaConn && stravaBio && (
                  stravaBio.is_stale || stravaBio.recovery_score == null ? (
                    <p className="mt-4 pt-3.5 border-t border-white/[0.06] text-[12px] text-zinc-400">
                      Sem dados recentes da Strava. Toca em sincronizar para tentar de novo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label="Prontidão"
                        value={`${stravaBio.recovery_score}%`}
                      />
                      <MetricBadge
                        icon={Flame}
                        label="Carga Relativa"
                        value={stravaBio.day_strain ?? '--'}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label="Calorias"
                        value={stravaBio.calories_burned ?? '--'}
                        sub={stravaBio.calories_burned != null ? 'kcal' : undefined}
                      />
                    </div>
                  )
                )}

                <div className="mt-4 space-y-2">
                  {!stravaConn ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleConnectOfficial('strava')}
                        disabled={!getStravaClientId()}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                        title={getStravaClientId() ? undefined : 'Requer Client ID Strava'}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        Conectar com Strava
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getStravaClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          Ligação indisponível neste momento.
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('strava')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      Desconectar Strava
                    </button>
                  )}
                </div>
              </div>
              )}
            </div>

            {/* Nota de Privacidade & Atribuição de Marcas */}
            <div className="mt-5 space-y-1.5 text-center">
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                O AB Fitness lê apenas dados fisiológicos necessários para calibrar a recuperação muscular. Nenhuma informação médica pessoal é partilhada com terceiros.
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Conexão direta via APIs oficiais OAuth 2.0. WHOOP®, Fitbit®, Garmin® e Strava® são marcas registadas dos respetivos proprietários.
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

