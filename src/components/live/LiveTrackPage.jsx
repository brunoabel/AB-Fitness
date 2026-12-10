import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { fetchLiveShare } from '../../services/liveShareService';
import { tr } from '../../i18n/tr.js';

const POLL_MS = 15000;

function formatElapsed(s) {
  const t = Math.max(0, Math.round(Number(s) || 0));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}

function agoText(iso) {
  if (!iso) return tr('running:liveTrack.aEsperaDaPrimeira');
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return min < 1 ? tr('system:live.now') : tr('running:liveTrack.atualizadoHaMin', { min: min });
}

/** Página pública /ao-vivo?t=TOKEN: última posição de uma corrida partilhada por segurança (sem conta). */
export default function LiveTrackPage() {
  const token = new URLSearchParams(window.location.search).get('t') || '';
  const [data, setData] = useState(null);
  const [state, setState] = useState(token ? 'loading' : 'invalid');
  const mapEl = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    const load = () =>
      fetchLiveShare(token)
        .then((row) => {
          if (!alive) return;
          setData(row);
          setState(row ? 'ok' : 'invalid');
        })
        .catch(() => alive && setState((s) => (s === 'ok' ? 'ok' : 'error')));
    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [token]);

  useEffect(() => {
    if (!mapEl.current || !data?.active || !Number.isFinite(data.lat)) return;
    const pos = [data.lat, data.lng];
    if (!map.current) {
      map.current = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView(pos, 15);
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '© ESRI' }).addTo(map.current);
      marker.current = L.circleMarker(pos, { radius: 9, color: '#ffffff', weight: 3, fillColor: '#1D3557', fillOpacity: 1 }).addTo(map.current);
    } else {
      marker.current.setLatLng(pos);
      map.current.panTo(pos);
    }
  }, [data]);

  const name = data?.display_name || tr('system:live.athlete');
  return (
    <main className="min-h-[100dvh] bg-app text-white flex flex-col">
      <header className="px-5 pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-4 space-y-1">
        <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('running:liveTrack.abFitnessAoVivo')}</p>
        <h1 className="font-heading text-title-xl font-bold tracking-tight">
          {state === 'invalid' ? tr('running:liveTrack.linkInvalidoOuExpirado') : state === 'error' ? tr('running:liveTrack.semLigacao') : data && !data.active ? tr('system:live.finished', { a: name }) : tr('running:liveTrack.estaACorrer', { name: name })}
        </h1>
        {data?.active && <p className="text-[13px] text-zinc-400">{agoText(data.updated_at)}</p>}
      </header>
      {data && (
        <dl className="px-5 pb-4 grid grid-cols-2 divide-x divide-white/[0.08]">
          <div className="pr-4">
            <dd className="font-display text-[34px] font-semibold tabular-nums leading-none">{tr('running:liveTrack.km', { value: Number(data.distance_km || 0).toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 2 }) })}</dd>
            <dt className="mt-1.5 text-[11px] text-zinc-400">{tr('running:liveTrack.distancia')}</dt>
          </div>
          <div className="pl-4">
            <dd className="font-display text-[34px] font-semibold tabular-nums leading-none">{formatElapsed(data.elapsed_s)}</dd>
            <dt className="mt-1.5 text-[11px] text-zinc-400">{tr('running:liveTrack.tempo')}</dt>
          </div>
        </dl>
      )}
      <div ref={mapEl} className={`flex-1 min-h-[50vh] ${data?.active && Number.isFinite(data?.lat) ? '' : 'hidden'}`} role="img" aria-label={tr('running:liveTrack.mapaComAUltima')} />
      <p className="px-5 py-4 text-[12px] text-zinc-500 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
        {tr('running:liveTrack.aPosicaoAtualizaSe')}
      </p>
    </main>
  );
}
