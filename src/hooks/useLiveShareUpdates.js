import { useEffect, useRef } from 'react';
import { LIVE_UPDATE_MS, readLiveShare, stopLiveShare, updateLiveShare } from '../services/liveShareService';

/**
 * Envia a última posição da corrida para o link ao vivo a cada 30 s enquanto corre, e fecha o link quando a
 * corrida termina. Sem link ativo não faz nada.
 */
export default function useLiveShareUpdates({ sessionStatus, coordinates, distanceKm, elapsedSeconds }) {
  const latest = useRef({ coordinates, distanceKm, elapsedSeconds });
  useEffect(() => {
    latest.current = { coordinates, distanceKm, elapsedSeconds };
  }, [coordinates, distanceKm, elapsedSeconds]);

  const active = sessionStatus === 'running' || sessionStatus === 'paused';
  const wasActive = useRef(active);

  useEffect(() => {
    if (!active) {
      if (wasActive.current && readLiveShare()) stopLiveShare();
      wasActive.current = false;
      return undefined;
    }
    wasActive.current = true;
    const send = () => {
      const share = readLiveShare();
      const coords = latest.current.coordinates;
      const last = Array.isArray(coords) && coords.length ? coords[coords.length - 1] : null;
      const lat = Number(last?.lat ?? last?.latitude ?? (Array.isArray(last) ? last[0] : NaN));
      const lng = Number(last?.lng ?? last?.lon ?? last?.longitude ?? (Array.isArray(last) ? last[1] : NaN));
      if (!share?.token || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      updateLiveShare(share.token, { lat, lng, km: Math.round((Number(latest.current.distanceKm) || 0) * 100) / 100, elapsed: Math.round(Number(latest.current.elapsedSeconds) || 0) });
    };
    send();
    const id = setInterval(send, LIVE_UPDATE_MS);
    return () => clearInterval(id);
  }, [active]);
}
