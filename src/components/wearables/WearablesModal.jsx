import React, { useEffect, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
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
import { buildWhoopAuthUrl, exchangeWhoopCodeForToken, getWhoopClientId, readWhoopNativeCallback } from '../../services/wearables/whoopService';
import { buildStravaAuthUrl, getStravaClientId } from '../../services/wearables/stravaService';
import { buildGarminAuthUrl, getGarminClientId } from '../../services/wearables/garminService';
import { WhoopMark, StravaMark, GarminMark, AppleHealthMark } from './WearableLogos';

import { publicOrigin, isNativeApp } from '../../platform/native.js';
import { isAuthCanceled, nativeWebAuthUrl } from '../../platform/socialAuth.js';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';
const SPRING = { type: 'spring', stiffness: 400, damping: 36 };

function formatProviderName(providerUsed) {
  if (providerUsed === 'composite') return tr('profile:wearables.fusaoMultiSensor');
  if (providerUsed === 'apple_health') return 'Apple Health';
  if (providerUsed === 'whoop') return 'WHOOP';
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

  useOverlay(onClose, { enabled: Boolean(isOpen) });
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  // App iOS: login da WHOOP na folha segura do sistema; o site devolve o código à app (api/whoop-token.js)
  const connectWhoopNative = async () => {
    setSyncError('');
    setNativeOauthNotice('');
    setSyncingProvider('whoop');
    try {
      const redirectUri = `${publicOrigin()}/auth/callback/wearable`;
      const url = buildWhoopAuthUrl(redirectUri, { native: true });
      if (!url) return;
      const expectedState = new URL(url).searchParams.get('state');
      const callbackUrl = await nativeWebAuthUrl(url);
      const code = readWhoopNativeCallback(callbackUrl, expectedState);
      if (!code) return;
      const tokens = await exchangeWhoopCodeForToken(code, redirectUri);
      await connectWearable(userId, 'whoop', 'connected', {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null
      });
      await loadData();
      window.dispatchEvent(new Event('storage'));
    } catch (err) {
      if (!isAuthCanceled(err)) setSyncError(tr('profile:wearables.naoFoiPossivelLigarWhoop'));
    } finally {
      sessionStorage.removeItem('whoop_oauth_state');
      setSyncingProvider(null);
    }
  };

  const handleConnectOfficial = (provider) => {
    triggerHaptic(10);
    if (provider === 'whoop' && isNativeApp()) {
      connectWhoopNative();
      return;
    }
    // Strava e Garmin: na app iOS o login do fornecedor abre no Safari e o regresso não volta à app (o estado do OAuth fica na
    // webview). A ligação é guardada na conta, por isso faz-se no site e aparece aqui.
    if (isNativeApp()) {
      const names = { strava: 'Strava', garmin: 'Garmin' };
      setNativeOauthNotice(
        tr('profile:wearables.paraLigarEntraEm', { value: names[provider] || tr('system:ui.thisDevice') })
      );
      return;
    }
    const redirectUri = `${publicOrigin()}/auth/callback/wearable`;
    const builders = {
      whoop: buildWhoopAuthUrl,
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
      setSyncError(friendlyError(err, tr('profile:wearables.naoFoiPossivelDesconectar')));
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
      setSyncError(friendlyError(err, tr('profile:wearables.naoFoiPossivelSincronizar')));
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
      setAppleHealthError(auth.error || tr('profile:wearables.autorizacaoDoAppleHealth'));
      setSyncingProvider(null);
      return;
    }
    await connectWearable(userId, 'apple_health', 'connected');
    const bios = await loadData();
    if (!hasAnyAppleHealthReading(bios?.apple_health)) {
      setAppleHealthError(
        tr('profile:wearables.naoFoiPossivelLer')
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
  const stravaConn = connections.strava;
  const garminConn = connections.garmin;
  const appleBio = biometrics.apple_health;
  const whoopBio = biometrics.whoop;
  const stravaBio = biometrics.strava;
  const garminBio = biometrics.garmin;

  const readiness = computeReadinessIndex({
    apple_health: appleConn ? appleBio : null,
    whoop: whoopConn ? whoopBio : null,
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
          aria-label={tr('profile:wearables.dispositivosWearables')}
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
                  <AppleHealthMark size={26} className="rounded-lg" />
                </div>
                <div>
                  <h2 className="font-heading text-section font-semibold text-white tracking-tight">
                    {tr('profile:wearables.dispositivosWearables')}
                  </h2>
                  <p className="text-[12px] text-zinc-400">
                    {tr('profile:wearables.sincronizacaoBiometricaViaApis')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  onClose();
                }}
                aria-label={tr('profile:wearables.fecharModal')}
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
                          ? tr('profile:wearables.leituraIndisponivel', { providerName: formatProviderName(readiness.providerUsed) })
                          : tr('profile:wearables.indiceBiomecanicoDoDia', { providerName: formatProviderName(readiness.providerUsed) })}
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
                    <span className="font-semibold text-white">{tr('profile:wearables.parecerAbCoach')}</span> {readiness.advice}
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
                          <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">{tr('profile:wearables.appleHealth')}</h3>
                          {appleConn ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              {tr('profile:wearables.conectado')}
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-400 font-medium">{tr('profile:wearables.desconectado')}</span>
                          )}
                        </div>
                        <p className="text-[12px] text-zinc-400">
                          {tr('profile:wearables.sonoHrvFcEm')}
                        </p>
                      </div>
                    </div>

                    {appleConn && (
                      <button
                        type="button"
                        onClick={() => handleSync('apple_health')}
                        disabled={syncingProvider === 'apple_health'}
                        aria-label={tr('profile:wearables.sincronizarAppleHealth')}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                        title={tr('profile:wearables.sincronizarAgora')}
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
                        {tr('profile:wearables.semLeiturasRecentesNo')}
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                        <MetricBadge
                          icon={Activity}
                          label={tr('profile:wearables.recuperacao')}
                          value={appleBio.recovery_score != null ? `${appleBio.recovery_score}%` : '--'}
                        />
                        <MetricBadge
                          icon={HeartPulse}
                          label={tr('profile:wearables.hrv')}
                          value={appleBio.hrv_ms ?? '--'}
                          sub={appleBio.hrv_ms != null ? 'ms' : undefined}
                        />
                        <MetricBadge
                          icon={Flame}
                          label={tr('profile:wearables.fcRepouso')}
                          value={appleBio.resting_hr_bpm ?? '--'}
                          sub={appleBio.resting_hr_bpm != null ? 'bpm' : undefined}
                        />
                        <MetricBadge
                          icon={Moon}
                          label={appleBio.sleep_duration_seconds != null ? tr('profile:wearables.sono') : tr('profile:wearables.passos')}
                          value={
                            appleBio.sleep_duration_seconds != null
                              ? `${Math.floor(appleBio.sleep_duration_seconds / 3600)}h ${Math.floor((appleBio.sleep_duration_seconds % 3600) / 60)}m`
                              : (appleBio.steps != null ? appleBio.steps.toLocaleString(tr('common:localeTag')) : '--')
                          }
                        />
                      </div>
                    )
                  )}

                  {appleConn && (
                    <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-white">{tr('profile:wearables.partilharComOAb')}</p>
                        <p className="text-[11px] text-zinc-400 leading-relaxed mt-0.5">
                          {tr('profile:wearables.opcionalAutorizaIncluirProntidao')}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={appleHealthAiConsent}
                        aria-label={tr('profile:wearables.autorizarPartilhaDoApple')}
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
                        {syncingProvider === 'apple_health' ? tr('profile:wearables.aLigarAppleHealth') : tr('profile:wearables.conectarAppleHealth')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDisconnect('apple_health')}
                        className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        {tr('profile:wearables.desconectarAppleHealth')}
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
                        <h3 className="font-heading text-[15px] font-semibold text-white tracking-tight">{tr('profile:wearables.whoop40')}</h3>
                        {whoopConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {whoopConn.status === 'simulated' ? tr('profile:wearables.simulado') : tr('profile:wearables.conectado')}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">{tr('profile:wearables.desconectado')}</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        {tr('profile:wearables.recuperacaoFisiologicaHrvE')}
                      </p>
                    </div>
                  </div>

                  {whoopConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('whoop')}
                      disabled={syncingProvider === 'whoop'}
                      aria-label={tr('profile:wearables.sincronizarWhoop')}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title={tr('profile:wearables.sincronizarAgora')}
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
                      {tr('profile:wearables.semDadosRecentesDa')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label={tr('profile:wearables.recuperacao')}
                        value={`${whoopBio.recovery_score}%`}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label={tr('profile:wearables.hrv')}
                        value={whoopBio.hrv_ms ?? '--'}
                        sub={whoopBio.hrv_ms != null ? 'ms' : undefined}
                      />
                      <MetricBadge
                        icon={Flame}
                        label={tr('profile:wearables.dayStrain')}
                        value={whoopBio.day_strain ?? '--'}
                      />
                      <MetricBadge
                        icon={Moon}
                        label={tr('profile:wearables.sono')}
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
                        disabled={!getWhoopClientId() || syncingProvider === 'whoop'}
                        className="w-full min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-semibold hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-default"
                        title={getWhoopClientId() ? undefined : tr('profile:wearables.requerClientIdWhoop')}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        {tr('profile:wearables.conectarComWhoop')}
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getWhoopClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          {tr('profile:wearables.ligacaoIndisponivelNesteMomento')}
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('whoop')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      {tr('profile:wearables.desconectarWhoop')}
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
                          {tr('profile:wearables.garminConnect')}
                        </h3>
                        {garminConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {garminConn.status === 'simulated' ? tr('profile:wearables.simulado') : tr('profile:wearables.conectado')}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">{tr('profile:wearables.desconectado')}</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        {tr('profile:wearables.bodyBatteryHrvNoturno')}
                      </p>
                    </div>
                  </div>

                  {garminConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('garmin')}
                      disabled={syncingProvider === 'garmin'}
                      aria-label={tr('profile:wearables.sincronizarGarmin')}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title={tr('profile:wearables.sincronizarAgora')}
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
                      {tr('profile:wearables.semDadosRecentesDa2')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label={tr('profile:wearables.bodyBattery')}
                        value={garminBio.recovery_score != null ? `${garminBio.recovery_score}%` : '--'}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label={tr('profile:wearables.hrv')}
                        value={garminBio.hrv_ms ?? '--'}
                        sub={garminBio.hrv_ms != null ? 'ms' : undefined}
                      />
                      <MetricBadge
                        icon={Moon}
                        label={tr('profile:wearables.scoreSono')}
                        value={garminBio.sleep_score != null ? `${garminBio.sleep_score}/100` : '--'}
                      />
                      <MetricBadge
                        icon={Flame}
                        label={tr('profile:wearables.calorias')}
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
                        title={getGarminClientId() ? undefined : tr('profile:wearables.requerClientIdGarmin')}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        {tr('profile:wearables.conectarComGarmin')}
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getGarminClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          {tr('profile:wearables.ligacaoIndisponivelNesteMomento')}
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('garmin')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      {tr('profile:wearables.desconectarGarmin')}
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
                          {tr('profile:wearables.strava')}
                        </h3>
                        {stravaConn ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {stravaConn.status === 'simulated' ? tr('profile:wearables.simulado') : tr('profile:wearables.conectado')}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 font-medium">{tr('profile:wearables.desconectado')}</span>
                        )}
                      </div>
                      <p className="text-[12px] text-zinc-400">
                        {tr('profile:wearables.cargaCardiovascularRelativaSuffer')}
                      </p>
                    </div>
                  </div>

                  {stravaConn && (
                    <button
                      type="button"
                      onClick={() => handleSync('strava')}
                      disabled={syncingProvider === 'strava'}
                      aria-label={tr('profile:wearables.sincronizarStrava')}
                      className="min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-colors"
                      title={tr('profile:wearables.sincronizarAgora')}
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
                      {tr('profile:wearables.semDadosRecentesDa3')}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 mt-4 pt-3.5 border-t border-white/[0.06]">
                      <MetricBadge
                        icon={Activity}
                        label={tr('profile:wearables.prontidao')}
                        value={`${stravaBio.recovery_score}%`}
                      />
                      <MetricBadge
                        icon={Flame}
                        label={tr('profile:wearables.cargaRelativa')}
                        value={stravaBio.day_strain ?? '--'}
                      />
                      <MetricBadge
                        icon={HeartPulse}
                        label={tr('profile:wearables.calorias')}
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
                        title={getStravaClientId() ? undefined : tr('profile:wearables.requerClientIdStrava')}
                      >
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                        {tr('profile:wearables.conectarComStrava')}
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      {!getStravaClientId() && (
                        <p className="text-[11px] text-zinc-400">
                          {tr('profile:wearables.ligacaoIndisponivelNesteMomento')}
                        </p>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDisconnect('strava')}
                      className="w-full min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-red-500/10 border border-white/[0.06] hover:border-red-500/20 text-zinc-400 hover:text-red-400 text-[12px] font-medium transition-colors cursor-pointer"
                    >
                      {tr('profile:wearables.desconectarStrava')}
                    </button>
                  )}
                </div>
              </div>
              )}
            </div>

            {/* Nota de Privacidade & Atribuição de Marcas */}
            <div className="mt-5 space-y-1.5 text-center">
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {tr('profile:wearables.oAbFitnessLe')}
              </p>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                {tr('profile:wearables.conexaoDiretaViaApis')}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

