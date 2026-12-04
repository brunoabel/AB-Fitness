import { useState, useEffect, useRef, useCallback } from 'react';
import {
  DEFAULT_TRACKING_CONFIG,
  validateAndFilterGpsPoint,
  generateSimulatedStep,
  haversineDistanceMeters
} from '../utils/runningService';
import { triggerHaptic } from '../utils/audio';
import {
  isNativeBackgroundLocationAvailable,
  getNativeLocationPermission,
  getNativeCurrentPosition,
  startNativeRunLocationWatch,
  stopNativeRunLocationWatch,
  getNativeBufferedLocations
} from '../platform/nativeLocation.js';

/** Gere permissões GPS, watcher de geolocalização e modo simulação de passadeira. */
export default function useRunGpsWatch({
  sessionStatus,
  isSimulation,
  simulationMode,
  lastCoordRef,
  coordinatesRef,
  kalmanFilterRef,
  setCoordinates,
  setCoordsVersion,
  setSpeedKmh,
  onAcceptedPoint
}) {
  const nativeBgGps = isNativeBackgroundLocationAvailable();
  const [permissionState, setPermissionState] = useState(() => {
    if (nativeBgGps) return 'prompt';
    return typeof navigator === 'undefined' || !('geolocation' in navigator) ? 'unsupported' : 'prompt';
  });
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [gpsError, setGpsError] = useState(null);
  const [gpsErrorCode, setGpsErrorCode] = useState(null);
  const [currentFix, setCurrentFix] = useState(null);
  const [isGpsWarmedUp, setIsGpsWarmedUp] = useState(false);

  const watchIdRef = useRef(null);
  const nativeStopRef = useRef(null);
  const simIntervalRef = useRef(null);
  const simStepRef = useRef(0);
  const consecutiveRejectionsRef = useRef(0);
  const lastEmittedFixRef = useRef(null);
  const currentFixRef = useRef(null);
  // Último ponto nativo entregue (ms): os pontos recuperados do buffer e os que chegam em atraso não se repetem
  const lastNativeTsRef = useRef(0);

  useEffect(() => {
    currentFixRef.current = currentFix;
  }, [currentFix]);

  const stopSensors = useCallback(() => {
    if (simIntervalRef.current) {
      clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    if (nativeStopRef.current) {
      nativeStopRef.current();
      nativeStopRef.current = null;
    } else if (nativeBgGps) {
      stopNativeRunLocationWatch();
    }
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, [nativeBgGps]);

  const resetCounters = useCallback((step = 0) => {
    consecutiveRejectionsRef.current = 0;
    simStepRef.current = step;
    lastEmittedFixRef.current = null;
    lastNativeTsRef.current = 0;
  }, []);

  // Consultar estado da permissão (CoreLocation nativo no iOS ou Permissions API na web)
  useEffect(() => {
    if (nativeBgGps) {
      let alive = true;
      getNativeLocationPermission().then((perm) => {
        if (!alive) return;
        setPermissionState(perm.state);
        if (perm.state === 'granted') {
          if (perm.accurate === false) {
            setGpsErrorCode('COARSE');
            setGpsError('A localização está em modo aproximado. Ativa a Localização Precisa para medir a corrida com exatidão.');
          } else {
            setGpsError(null);
            setGpsErrorCode(null);
          }
        }
      });
      return () => {
        alive = false;
      };
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return undefined;
    if (!('permissions' in navigator) || typeof navigator.permissions.query !== 'function') {
      return undefined;
    }

    let permStatus = null;
    const handlePermChange = () => {
      if (permStatus) {
        setPermissionState(permStatus.state);
        if (permStatus.state === 'granted') {
          setGpsError(null);
          setGpsErrorCode(null);
        }
      }
    };

    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        permStatus = status;
        setPermissionState(status.state);
        status.addEventListener?.('change', handlePermChange);
      })
      .catch(() => {});

    return () => {
      permStatus?.removeEventListener?.('change', handlePermChange);
    };
  }, [nativeBgGps]);

  // Estado e callback lidos por ref: o watch de GPS não reinicia ao passar de contagem para corrida nem ao mudar a
  // auto-pausa. Antes, cada reinício fazia stop/start no CLLocationManager e um stop atrasado podia desligar o GPS
  // da corrida já iniciada (corrida a 0,00 km).
  const sessionStatusRef = useRef(sessionStatus);
  sessionStatusRef.current = sessionStatus;
  const onAcceptedPointRef = useRef(onAcceptedPoint);
  onAcceptedPointRef.current = onAcceptedPoint;

  // meta.quiet: ponto recuperado em atraso (sem voz nem vibração); meta.gapPause: uma falha de pontos parado conta
  // como auto-pausa (com o ecrã bloqueado o temporizador do JS não corre e não a deteta)
  const handleIncomingPosition = useCallback(
    (position, meta = null) => {
      const late = Boolean(meta?.quiet);
      const { latitude, longitude, accuracy, altitude, speed } = position.coords;
      const roundedAcc = Math.round(accuracy || 0);
      setGpsAccuracy(roundedAcc);
      setPermissionState('granted');

      const incomingPoint = {
        lat: latitude,
        lng: longitude,
        timestamp: position.timestamp || Date.now(),
        accuracy: accuracy || 10,
        altitude: altitude || 0,
        speed: speed ?? null
      };

      // Throttling de currentFix quando parado para evitar re-renders por ruído GNSS no RunLiveHud/Mapa
      const prevFix = lastEmittedFixRef.current;
      const movedMeters = prevFix
        ? haversineDistanceMeters(prevFix.lat, prevFix.lng, incomingPoint.lat, incomingPoint.lng)
        : Infinity;
      if (!prevFix || movedMeters >= 3 || (incomingPoint.timestamp - prevFix.timestamp >= 4000 && movedMeters >= 1)) {
        lastEmittedFixRef.current = incomingPoint;
        setCurrentFix(incomingPoint);
      }

      if (accuracy >= DEFAULT_TRACKING_CONFIG.coarseLocationThresholdMeters) {
        if (late) return;
        setIsGpsWarmedUp(false);
        setGpsErrorCode('COARSE');
        setGpsError(
          `Localização aproximada detetada (±${roundedAcc}m). Ative a "Localização Precisa" nas definições para medir a corrida.`
        );
        return;
      }

      if (!late) {
        setGpsError(null);
        setGpsErrorCode(null);
        if (accuracy <= DEFAULT_TRACKING_CONFIG.warmupAccuracyMeters) {
          setIsGpsWarmedUp(true);
        }
      }

      if (sessionStatusRef.current === 'countdown') {
        if (accuracy <= DEFAULT_TRACKING_CONFIG.warmupAccuracyMeters) {
          lastCoordRef.current = kalmanFilterRef.current.process(incomingPoint);
        }
        return;
      }

      const validation = validateAndFilterGpsPoint(
        incomingPoint,
        lastCoordRef.current,
        DEFAULT_TRACKING_CONFIG
      );

      if (validation.accepted) {
        consecutiveRejectionsRef.current = 0;
        onAcceptedPointRef.current(incomingPoint, speed, meta);
      } else {
        if (validation.reason === 'jitter_stationary' && (speed === null || speed < 0.5)) {
          setSpeedKmh(0);
        }

        if (validation.reason === 'speed_jump' && accuracy <= 18) {
          consecutiveRejectionsRef.current += 1;
          if (consecutiveRejectionsRef.current >= 3) {
            consecutiveRejectionsRef.current = 0;
            kalmanFilterRef.current.Reset();
            lastCoordRef.current = kalmanFilterRef.current.process(incomingPoint);
          }
        }
      }
    },
    [lastCoordRef, kalmanFilterRef, setSpeedKmh]
  );

  const feedNativePosition = useCallback(
    (position, meta = null) => {
      const ts = Number(position?.timestamp) || 0;
      if (ts && ts <= lastNativeTsRef.current) return;
      if (ts) lastNativeTsRef.current = ts;
      handleIncomingPosition(position, meta);
    },
    [handleIncomingPosition]
  );

  const handleLiveNativePosition = useCallback(
    (position) => {
      const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      feedNativePosition(position, hidden ? { gapPause: true } : null);
    },
    [feedNativePosition]
  );

  /**
   * Entrega, por ordem, os pontos que o plugin nativo gravou e que o JS ainda não recebeu (webview suspensa ou
   * recarregada). `beforeFeed(points)` corre antes do primeiro ponto e pode devolver false para cancelar.
   * Devolve quantos pontos foram entregues.
   */
  const drainNativeGpsBacklog = useCallback(
    async ({ since = 0, meta = { quiet: true, gapPause: true }, beforeFeed } = {}) => {
      if (!nativeBgGps) return 0;
      const floor = Math.max(Number(since) || 0, lastNativeTsRef.current, lastCoordRef.current?.timestamp || 0);
      const points = await getNativeBufferedLocations(floor);
      if (!points.length) return 0;
      if (beforeFeed && beforeFeed(points) === false) return 0;
      let fed = 0;
      for (const point of points) {
        if (point.timestamp <= lastNativeTsRef.current) continue;
        feedNativePosition(point, meta);
        fed += 1;
      }
      return fed;
    },
    [nativeBgGps, feedNativePosition, lastCoordRef]
  );

  const handlePositionError = useCallback((err) => {
    console.warn('Erro de GPS:', err?.code, err?.message);
    if (err?.code === 1) {
      setPermissionState('denied');
      setGpsErrorCode('DENIED');
      setGpsError(
        'Permissão de localização negada. Abra as definições do dispositivo e autorize o acesso à Localização Precisa.'
      );
    } else if (err?.code === 2) {
      setGpsErrorCode('UNAVAILABLE');
      setGpsError(
        'Sinal de GPS indisponível. Verifique se os Serviços de Localização (GPS) estão ligados no dispositivo e se está ao ar livre.'
      );
    } else if (err?.code === 3) {
      setGpsErrorCode('TIMEOUT');
      setGpsError('A procurar satélites GPS. Fica num local aberto.');
    } else {
      setGpsError('Sinal de GPS fraco ou permissão pendente.');
    }
  }, []);

  // Rastreamento GPS real em contagem regressiva e corrida ativa
  const shouldWatchGps = (sessionStatus === 'countdown' || sessionStatus === 'running') && !isSimulation;
  useEffect(() => {

    if (!shouldWatchGps) {
      if (nativeStopRef.current) {
        nativeStopRef.current();
        nativeStopRef.current = null;
      }
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return undefined;
    }

    if (nativeBgGps) {
      let alive = true;
      if (nativeStopRef.current) {
        nativeStopRef.current();
        nativeStopRef.current = null;
      }
      startNativeRunLocationWatch({
        // Corrida nova: o buffer em disco recomeça; ao retomar uma pausa continua o mesmo
        resetBuffer: sessionStatusRef.current === 'countdown',
        onPosition: handleLiveNativePosition,
        onError: handlePositionError,
        onPermission: (perm) => {
          if (!alive || !perm) return;
          setPermissionState(perm.state);
          if (perm.state === 'granted' && perm.accurate === false) {
            setGpsErrorCode('COARSE');
            setGpsError('A localização está em modo aproximado. Ativa a Localização Precisa para medir a corrida com exatidão.');
          } else if (perm.state === 'granted') {
            setGpsError(null);
            setGpsErrorCode(null);
          }
        }
      }).then((stopFn) => {
        if (!alive) {
          stopFn?.();
          return;
        }
        nativeStopRef.current = stopFn;
      });
      return () => {
        alive = false;
        if (nativeStopRef.current) {
          nativeStopRef.current();
          nativeStopRef.current = null;
        }
      };
    }

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      queueMicrotask(() => {
        setGpsError('Geolocalização não suportada neste navegador/dispositivo.');
        setGpsErrorCode('UNAVAILABLE');
      });
      return undefined;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      handleIncomingPosition,
      handlePositionError,
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 1000 }
    );

    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [shouldWatchGps, nativeBgGps, handleIncomingPosition, handleLiveNativePosition, handlePositionError]);

  // Simulação realista (testes em casa ou corrida em passadeira)
  useEffect(() => {
    if (sessionStatus !== 'running' || !isSimulation) {
      if (simIntervalRef.current) {
        clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      return undefined;
    }

    if (!lastCoordRef.current) {
      const startCoord = generateSimulatedStep(0, null, currentFixRef.current, simulationMode);
      const smoothedStart = kalmanFilterRef.current.process(startCoord);
      lastCoordRef.current = smoothedStart;
      coordinatesRef.current = [smoothedStart];
      setCoordinates([smoothedStart]);
      setCoordsVersion?.((v) => v + 1);
      setCurrentFix(smoothedStart);
      currentFixRef.current = smoothedStart;
      setGpsAccuracy(4);
    }

    simIntervalRef.current = setInterval(() => {
      simStepRef.current += 1;
      const simulatedRaw = generateSimulatedStep(
        simStepRef.current,
        lastCoordRef.current,
        null,
        simulationMode
      );

      setGpsAccuracy(simulatedRaw.accuracy);
      const check = validateAndFilterGpsPoint(simulatedRaw, lastCoordRef.current, DEFAULT_TRACKING_CONFIG);
      if (check.accepted) {
        onAcceptedPoint(simulatedRaw, simulatedRaw.speed);
      }
    }, 1000);

    return () => {
      if (simIntervalRef.current) {
        clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
    };
  }, [sessionStatus, isSimulation, simulationMode, onAcceptedPoint, lastCoordRef, coordinatesRef, kalmanFilterRef, setCoordinates, setCoordsVersion]);

  const applyPrewarmPosition = useCallback((pos) => {
    const acc = Math.round(pos.coords.accuracy || 0);
    setGpsAccuracy(acc);
    setPermissionState('granted');
    const pt = {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      timestamp: pos.timestamp || Date.now(),
      accuracy: acc,
      altitude: pos.coords.altitude || 0
    };
    setCurrentFix(pt);
    if (acc < DEFAULT_TRACKING_CONFIG.coarseLocationThresholdMeters) {
      setIsGpsWarmedUp(acc <= DEFAULT_TRACKING_CONFIG.warmupAccuracyMeters);
      setGpsError(null);
      setGpsErrorCode(null);
    } else {
      setGpsErrorCode('COARSE');
      setGpsError(`Localização aproximada ativa (±${acc}m). Ative a Localização Precisa.`);
    }
  }, []);

  const applyPrewarmError = useCallback((err) => {
    if (err?.code === 1) {
      setPermissionState('denied');
      setGpsErrorCode('DENIED');
      setGpsError('Permissão negada. Autorize a localização nas definições.');
    } else {
      setGpsError('Não foi possível obter o sinal GPS. Verifique se a localização está ligada.');
    }
  }, []);

  const handlePrewarmGps = useCallback(() => {
    triggerHaptic(10);
    if (nativeBgGps) {
      getNativeCurrentPosition().then(applyPrewarmPosition).catch(applyPrewarmError);
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsError('Geolocalização não suportada neste dispositivo.');
      return;
    }
    navigator.geolocation.getCurrentPosition(applyPrewarmPosition, applyPrewarmError, {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 0
    });
  }, [nativeBgGps, applyPrewarmPosition, applyPrewarmError]);

  return {
    permissionState,
    gpsAccuracy,
    gpsError,
    gpsErrorCode,
    currentFix,
    setCurrentFix,
    isGpsWarmedUp,
    handlePrewarmGps,
    stopSensors,
    resetCounters,
    drainNativeGpsBacklog
  };
}
