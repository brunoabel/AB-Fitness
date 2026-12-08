import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  Navigation2, 
  Maximize2, 
  Minimize2, 
  Check,
  Satellite,
  Moon,
  Map as MapIcon,
  Mountain,
  Activity,
  Download,
  WifiOff
} from 'lucide-react';
import { triggerHaptic } from '../utils/audio';
import { getCoordinatesWithFallback, haversineDistanceMeters } from '../utils/runningService';
import {
  createCachedTileLayer,
  hasRecentAreaPrefetch,
  prefetchAreaTiles
} from './running/mapTileCache';
import { tr } from '../i18n/tr.js';

// Provedores Globais de Mapas Ultrarrápidos, 100% Livres de Watermark e Chaves de API
const MAP_LAYERS = {
  'satellite': {
    id: 'satellite',
    name: tr('running:map.sateliteHd'),
    badge: tr('running:map.aereoReal'),
    icon: Satellite,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    subdomains: [],
    maxZoom: 19,
    attribution: '© ESRI World Imagery'
  },
  'strava-dark': {
    id: 'strava-dark',
    name: tr('running:map.mapaEscuro'),
    badge: tr('running:map.noturno'),
    icon: Moon,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    subdomains: [],
    maxZoom: 19,
    attribution: '© ESRI Dark Canvas'
  },
  'outdoor': {
    id: 'outdoor',
    name: tr('running:map.ruasParques'),
    badge: tr('running:map.outdoor'),
    icon: MapIcon,
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: [],
    maxZoom: 19,
    allowOffline: false, // A política de tiles da OSM proíbe pré-carregar ou guardar zonas para uso offline
    attribution: '© OpenStreetMap'
  },
  'topography': {
    id: 'topography',
    name: tr('running:map.topografia'),
    badge: tr('running:map.altimetria'),
    icon: Mountain,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    subdomains: [],
    maxZoom: 18,
    attribution: '© ESRI World Topo'
  }
};

// Última posição conhecida: centra o mapa onde o corredor costuma estar enquanto o GPS ainda não tem fix.
const LAST_FIX_KEY = 'ab_fitness_last_fix_v1';
function readLastFix() {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_FIX_KEY) || 'null');
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lng) ? [v.lat, v.lng] : null;
  } catch {
    return null;
  }
}
function saveLastFix(lat, lng) {
  try {
    localStorage.setItem(LAST_FIX_KEY, JSON.stringify({ lat, lng, at: Date.now() }));
  } catch {}
}

/** Calcula cor do segmento no Mapa de Ritmo (Pace Heatmap editorial) */
function getSegmentPaceColor(p1, p2) {
  if (!p1 || !p2) return '#f59e0b';
  const distM = haversineDistanceMeters(p1.lat, p1.lng, p2.lat, p2.lng);
  const dtSec = Math.max(0.1, (Number(p2.timestamp || 0) - Number(p1.timestamp || 0)) / 1000);
  const speedMs = p2.speed || (distM / dtSec);
  if (!speedMs || speedMs <= 0.35) return '#f43f5e'; // Parado / Caminhada lenta

  const paceSecKm = 1000 / speedMs;
  if (paceSecKm < 280) return '#10b981'; // < 4'40"/km (Rápido - Esmeralda)
  if (paceSecKm < 340) return '#2b4a7a'; // 4'40" a 5'40"/km (Firme - Navy, acento da marca)
  if (paceSecKm < 420) return '#f59e0b'; // 5'40" a 7'00"/km (Moderado - Âmbar)
  return '#f43f5e';                      // > 7'00"/km (Lento/Subida - Coral)
}

function sanitizeHexColor(raw, fallback = '#ffffff') {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.trim()) ? raw.trim() : fallback;
}

function RunningMapComponent({ 
  coordinates = [], 
  coordsVersion = 0,
  splits = [],
  currentPosition = null,
  isLive = true, 
  _isDark = true,
  height = '240px',
  routeColor = '#ffffff' // Branco: cor de ativo/progresso da marca AB Fitness
}) {
  const safeRouteColor = sanitizeHexColor(routeColor);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const casingPolylineRef = useRef(null);
  const corePolylineRef = useRef(null);
  const userMarkerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const startMarkerRef = useRef(null);
  const splitMarkersRef = useRef([]);
  const finishMarkerRef = useRef(null);
  const paceSegmentsRef = useRef([]);
  const renderedCoordsCountRef = useRef(0);
  const renderedHeatmapCountRef = useRef(0);
  const renderedHeatmapModeRef = useRef(false);
  const renderedSplitsCountRef = useRef(-1);
  const hasCenteredOnUserRef = useRef(false);
  const animFrameRef = useRef(null);
  const lastFixSavedAtRef = useRef(0);
  const prefetchAbortRef = useRef(null);
  const autoPrefetchedKeyRef = useRef('');

  const [isExpanded, setIsExpanded] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [paceHeatmapMode, setPaceHeatmapMode] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const [offlineTilesMissing, setOfflineTilesMissing] = useState(false);
  const [prefetchState, setPrefetchState] = useState({ status: 'idle', pct: 0 });
  const [currentLayerId, setCurrentLayerId] = useState(() => {
    try {
      return localStorage.getItem('ab_fitness_map_layer') || 'satellite';
    } catch {
      return 'satellite';
    }
  });

  const activeLayer = MAP_LAYERS[currentLayerId] || MAP_LAYERS['satellite'];

  // Monitorizar estado de rede para recarregar tiles quando a ligação regressar
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setOfflineTilesMissing(false);
      tileLayerRef.current?.redraw();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Cancelar pré-carregamento em curso ao desmontar
  useEffect(() => () => {
    prefetchAbortRef.current?.abort();
  }, []);

  // Quando não estiver ao vivo (corrida finalizada ou histórico) e coordenadas forem insuficientes, usa circuito realista
  const effectiveCoordinates = (!isLive && (!coordinates || coordinates.length < 2))
    ? getCoordinatesWithFallback(coordinates)
    : coordinates;

  // Inicializar o Mapa Leaflet com proteção absoluta de ciclo de vida
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    // Prevenir erro crítico do Leaflet: "Map container is already initialized."
    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.remove();
      } catch {}
      mapInstanceRef.current = null;
    }
    if (container._leaflet_id) {
      container._leaflet_id = null;
    }

    // Coordenada inicial: última posição da rota, fix atual do GPS (warm-up), última posição guardada, ou Lisboa
    let initialPos = readLastFix() || [38.7285, -9.1530];
    if (effectiveCoordinates.length > 0) {
      const last = effectiveCoordinates[effectiveCoordinates.length - 1];
      initialPos = [last.lat, last.lng];
      hasCenteredOnUserRef.current = true;
    } else if (currentPosition && typeof currentPosition.lat === 'number') {
      initialPos = [currentPosition.lat, currentPosition.lng];
      hasCenteredOnUserRef.current = true;
    }

    let map = null;
    try {
      map = L.map(container, {
        center: initialPos,
        zoom: 16,
        zoomControl: false,
        attributionControl: false
      });
      mapInstanceRef.current = map;
    } catch (e) {
      console.warn('Erro ao instanciar Leaflet map:', e);
      return;
    }

    // TileLayer com cache local em IndexedDB (funciona offline na zona guardada)
    const tileLayer = createCachedTileLayer(L, activeLayer, {
      onTileOfflineMiss: () => setOfflineTilesMissing(true)
    }).addTo(map);
    tileLayerRef.current = tileLayer;

    // 1. Linha Casing (Contorno escuro para garantir 100% contraste sobre qualquer mapa)
    const casingPolyline = L.polyline([], {
      color: '#000000',
      weight: 8,
      opacity: 0.75,
      lineJoin: 'round',
      lineCap: 'round'
    }).addTo(map);
    casingPolylineRef.current = casingPolyline;

    // 2. Linha Principal (laranja de sinal)
    const corePolyline = L.polyline([], {
      color: safeRouteColor,
      weight: 5,
      opacity: 0.98,
      lineJoin: 'round',
      lineCap: 'round'
    }).addTo(map);
    corePolylineRef.current = corePolyline;

    // Evento de arrasto manual do utilizador pausa auto-follow
    map.on('dragstart', () => {
      if (hasCenteredOnUserRef.current) {
        setAutoFollow(false);
      }
    });

    // Invalidate size para garantir que os tiles cobrem 100% da área do container
    const timer1 = setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 150);
    const timer2 = setTimeout(() => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    }, 500);

    const handleResize = () => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    };
    window.addEventListener('resize', handleResize);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const m = mapInstanceRef.current;
          if (entry.contentRect.width > 0 && entry.contentRect.height > 0 && m) {
            // Mapa criado escondido (botão Mapa no telemóvel): o Leaflet guardou tamanho 0 e, sem fix GPS
            // para chamar setView, os azulejos ficavam presos ao canto. Recentra no centro pretendido.
            const size = m.getSize();
            const wasHidden = size.x === 0 || size.y === 0;
            const center = wasHidden ? m.getCenter() : null;
            requestAnimationFrame(() => {
              const mm = mapInstanceRef.current;
              if (!mm) return;
              mm.invalidateSize({ pan: false });
              if (center) mm.setView(center, mm.getZoom(), { animate: false });
            });
          }
        }
      });
      resizeObserver.observe(container);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && mapInstanceRef.current) {
        requestAnimationFrame(() => {
          mapInstanceRef.current?.invalidateSize({ pan: false });
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (resizeObserver) resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {}
        mapInstanceRef.current = null;
      }
      if (container) {
        container._leaflet_id = null;
      }
      if (paceSegmentsRef.current.length > 0) {
        paceSegmentsRef.current.forEach((m) => {
          try { m.remove(); } catch {}
        });
        paceSegmentsRef.current = [];
      }
      renderedCoordsCountRef.current = 0;
      renderedHeatmapCountRef.current = 0;
      renderedHeatmapModeRef.current = false;
      renderedSplitsCountRef.current = -1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pré-carregar silenciosamente a zona atual para uso offline assim que há fix GPS e rede
  const anchorLat = effectiveCoordinates.length > 0
    ? effectiveCoordinates[effectiveCoordinates.length - 1]?.lat
    : currentPosition?.lat;
  const anchorLng = effectiveCoordinates.length > 0
    ? effectiveCoordinates[effectiveCoordinates.length - 1]?.lng
    : currentPosition?.lng;

  // A posição muda a cada fix: lê-a de uma ref para o temporizador não ser cancelado a cada segundo
  const anchorRef = useRef(null);
  anchorRef.current = Number.isFinite(anchorLat) && Number.isFinite(anchorLng) ? { lat: anchorLat, lng: anchorLng } : null;
  const hasAnchor = anchorRef.current !== null;

  useEffect(() => {
    if (!isLive || !isOnline || !hasAnchor || activeLayer.allowOffline === false) return undefined;
    // Uma vez por camada em cada corrida: à medida que corre, os tiles vistos já ficam em cache
    const key = currentLayerId;
    if (autoPrefetchedKeyRef.current === key) return undefined;

    const timer = setTimeout(() => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      autoPrefetchedKeyRef.current = key;
      if (hasRecentAreaPrefetch(currentLayerId, anchor.lat, anchor.lng)) return;
      const { lat: anchorLat, lng: anchorLng } = anchor;
      prefetchAbortRef.current?.abort();
      const ctrl = new AbortController();
      prefetchAbortRef.current = ctrl;
      prefetchAreaTiles({
        layerId: currentLayerId,
        urlTemplate: activeLayer.url,
        maxZoom: activeLayer.maxZoom,
        lat: anchorLat,
        lng: anchorLng,
        signal: ctrl.signal
      }).then((res) => {
        if (!ctrl.signal.aborted && res.total > 0 && res.cached + res.fetched > 0) {
          setPrefetchState({ status: 'ready', pct: 100 });
        }
      }).catch(() => {});
    }, 1200);

    return () => clearTimeout(timer);
  }, [isLive, isOnline, hasAnchor, currentLayerId, activeLayer.url, activeLayer.maxZoom, activeLayer.allowOffline]);

  const handleManualPrefetch = async () => {
    if (!isOnline || prefetchState.status === 'downloading' || activeLayer.allowOffline === false) return;
    const center = mapInstanceRef.current?.getCenter();
    const lat = Number.isFinite(anchorLat) ? anchorLat : center?.lat;
    const lng = Number.isFinite(anchorLng) ? anchorLng : center?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    triggerHaptic(10);
    prefetchAbortRef.current?.abort();
    const ctrl = new AbortController();
    prefetchAbortRef.current = ctrl;
    setPrefetchState({ status: 'downloading', pct: 0 });

    const res = await prefetchAreaTiles({
      layerId: currentLayerId,
      urlTemplate: activeLayer.url,
      maxZoom: activeLayer.maxZoom,
      lat,
      lng,
      signal: ctrl.signal,
      onProgress: ({ done, total }) => {
        if (!ctrl.signal.aborted && total > 0) {
          setPrefetchState({ status: 'downloading', pct: Math.round((done / total) * 100) });
        }
      }
    });

    if (ctrl.signal.aborted) return;
    if (res.cached + res.fetched > 0) {
      setPrefetchState({ status: 'ready', pct: 100 });
      setOfflineTilesMissing(false);
    } else {
      setPrefetchState({ status: 'error', pct: 0 });
    }
  };

  // Alternar Camada de Mapa
  const handleSelectLayer = (layerId) => {
    setCurrentLayerId(layerId);
    setShowLayerMenu(false);
    setOfflineTilesMissing(false);
    setPrefetchState({ status: 'idle', pct: 0 });
    triggerHaptic(10);
    try {
      localStorage.setItem('ab_fitness_map_layer', layerId);
    } catch {}

    const map = mapInstanceRef.current;
    if (map && tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      const newLayer = MAP_LAYERS[layerId] || MAP_LAYERS['satellite'];
      const newTileLayer = createCachedTileLayer(L, newLayer, {
        onTileOfflineMiss: () => setOfflineTilesMissing(true)
      }).addTo(map);
      tileLayerRef.current = newTileLayer;
    }
  };

  // Função auxiliar para animar suavemente a transição do marcador do corredor
  const animateMarkerTo = (marker, targetLatLng, durationMs = 350) => {
    if (!marker) return;
    const startLatLng = marker.getLatLng();
    if (!startLatLng) {
      marker.setLatLng(targetLatLng);
      return;
    }

    const dLat = targetLatLng[0] - startLatLng.lat;
    const dLng = targetLatLng[1] - startLatLng.lng;
    // Se a distância for muito grande (> 200m) ou zero, posiciona diretamente sem interpolação
    if (Math.abs(dLat) + Math.abs(dLng) > 0.002 || (dLat === 0 && dLng === 0)) {
      marker.setLatLng(targetLatLng);
      return;
    }

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const ease = 1 - Math.pow(1 - progress, 2); // easeOutQuad
      marker.setLatLng([
        startLatLng.lat + dLat * ease,
        startLatLng.lng + dLng * ease
      ]);
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  };

  // Atualizar Traçado e Marcador do Corredor (incremental e otimizado)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Caso ainda não haja pontos na rota mas exista currentPosition do pré-aquecimento GPS
    if (effectiveCoordinates.length === 0) {
      if (renderedCoordsCountRef.current > 0) {
        casingPolylineRef.current?.setLatLngs([]);
        corePolylineRef.current?.setLatLngs([]);
        renderedCoordsCountRef.current = 0;
      }
      if (isLive && currentPosition && typeof currentPosition.lat === 'number') {
        const pos = [currentPosition.lat, currentPosition.lng];
        if (!userMarkerRef.current) {
          const runnerIcon = L.divIcon({
            className: 'custom-runner-marker',
            html: `
              <div style="position: relative; width: 22px; height: 22px;">
                <div style="
                  position: absolute;
                  inset: -8px;
                  background-color: ${safeRouteColor};
                  opacity: 0.35;
                  border-radius: 50%;
                  animation: ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
                "></div>
                <div style="
                  position: relative;
                  width: 22px;
                  height: 22px;
                  background-color: ${safeRouteColor};
                  border: 3px solid #ffffff;
                  border-radius: 50%;
                  box-shadow: 0 0 16px ${safeRouteColor};
                "></div>
              </div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11]
          });
          userMarkerRef.current = L.marker(pos, { icon: runnerIcon }).addTo(map);
        } else {
          animateMarkerTo(userMarkerRef.current, pos);
        }

        if (!hasCenteredOnUserRef.current || autoFollow) {
          map.setView(pos, Math.max(map.getZoom(), 16), { animate: hasCenteredOnUserRef.current });
          hasCenteredOnUserRef.current = true;
        }
      }
      return;
    }

    const latest = effectiveCoordinates[effectiveCoordinates.length - 1];
    const latestPos = [latest.lat, latest.lng];

    // Atualização incremental da Polyline em modo Live (evita recriar todo o array a cada ponto)
    if (
      isLive &&
      renderedCoordsCountRef.current > 0 &&
      effectiveCoordinates.length > renderedCoordsCountRef.current
    ) {
      for (let i = renderedCoordsCountRef.current; i < effectiveCoordinates.length; i++) {
        const pt = effectiveCoordinates[i];
        const pos = [pt.lat, pt.lng];
        casingPolylineRef.current?.addLatLng(pos);
        corePolylineRef.current?.addLatLng(pos);
      }
    } else if (
      !isLive ||
      effectiveCoordinates.length !== renderedCoordsCountRef.current
    ) {
      const latLngs = effectiveCoordinates.map((c) => [c.lat, c.lng]);
      casingPolylineRef.current?.setLatLngs(latLngs);
      if (corePolylineRef.current) {
        corePolylineRef.current.setLatLngs(latLngs);
        corePolylineRef.current.setStyle({ color: safeRouteColor });
      }
    }
    renderedCoordsCountRef.current = effectiveCoordinates.length;

    // Marcador de Início (START Verde)
    if (effectiveCoordinates.length >= 1) {
      const startPos = [effectiveCoordinates[0].lat, effectiveCoordinates[0].lng];
      if (!startMarkerRef.current) {
        const startIcon = L.divIcon({
          className: 'custom-start-marker',
          html: `
            <div style="
              display: flex;
              align-items: center;
              justify-content: center;
              width: 24px; 
              height: 24px; 
              background: #10b981; 
              border: 3px solid #ffffff; 
              border-radius: 50%;
              box-shadow: 0 0 14px rgba(16, 185, 129, 0.9);
              color: #ffffff;
              font-size: 10px;
              font-weight: 900;
            ">
              S
            </div>
          `,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        startMarkerRef.current = L.marker(startPos, { icon: startIcon }).addTo(map);
      } else {
        startMarkerRef.current.setLatLng(startPos);
      }
    }

    // Marcador do Corredor (Pulso Fluorescente + Halo de Precisão GPS) ou Chegada
    if (isLive) {
      if (!userMarkerRef.current) {
        const runnerIcon = L.divIcon({
          className: 'custom-runner-marker',
          html: `
            <div style="position: relative; width: 22px; height: 22px;">
              <div style="
                position: absolute;
                inset: -8px;
                background-color: ${safeRouteColor};
                opacity: 0.35;
                border-radius: 50%;
                animation: ping 1.4s cubic-bezier(0, 0, 0.2, 1) infinite;
              "></div>
              <div style="
                position: relative;
                width: 22px;
                height: 22px;
                background-color: ${safeRouteColor};
                border: 3px solid #ffffff;
                border-radius: 50%;
                box-shadow: 0 0 16px ${safeRouteColor};
              "></div>
            </div>
          `,
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });
        userMarkerRef.current = L.marker(latestPos, { icon: runnerIcon }).addTo(map);
      } else {
        animateMarkerTo(userMarkerRef.current, latestPos);
      }

      // Halo de precisão (accuracy) discreto
      const accRadius = latest.accuracy || currentPosition?.accuracy || 0;
      if (accRadius > 3 && accRadius < 80) {
        if (!accuracyCircleRef.current) {
          accuracyCircleRef.current = L.circle(latestPos, {
            radius: accRadius,
            color: safeRouteColor,
            weight: 1,
            opacity: 0.35,
            fillColor: safeRouteColor,
            fillOpacity: 0.1
          }).addTo(map);
        } else {
          accuracyCircleRef.current.setLatLng(latestPos);
          accuracyCircleRef.current.setRadius(accRadius);
        }
      }

      // No primeiro ponto real recebido, faz setView direto para sair do fallback de Lisboa
      if (!hasCenteredOnUserRef.current) {
        map.setView(latestPos, 17, { animate: false });
        hasCenteredOnUserRef.current = true;
      } else if (autoFollow) {
        map.panTo(latestPos, { animate: true, duration: 0.45 });
      }
    } else {
      // Modo estático / finalizado: remove marcador ao vivo e halo
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      // Marcador de Fim / Chegada
      if (effectiveCoordinates.length > 1) {
        const finishPos = [latest.lat, latest.lng];
        if (!finishMarkerRef.current) {
          const finishIcon = L.divIcon({
            className: 'custom-finish-marker',
            html: `
              <div style="
                display: flex;
                align-items: center;
                justify-content: center;
                width: 26px; 
                height: 26px; 
                background: #e11d48; 
                border: 3px solid #ffffff; 
                border-radius: 50%;
              ">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/></svg>
              </div>
            `,
            iconSize: [26, 26],
            iconAnchor: [13, 13]
          });
          finishMarkerRef.current = L.marker(finishPos, { icon: finishIcon }).addTo(map);
        } else {
          finishMarkerRef.current.setLatLng(finishPos);
        }
      }

      if (effectiveCoordinates.length > 1 && corePolylineRef.current) {
        try {
          const bounds = corePolylineRef.current.getBounds();
          if (bounds && typeof bounds.isValid === 'function' && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [35, 35], maxZoom: 17 });
          }
        } catch {}
      }
    }

    // Renderização do Mapa de Ritmo (Pace Heatmap editorial) tanto ao vivo como finalizado
    const clearPaceHeatmap = () => {
      if (paceSegmentsRef.current.length > 0) {
        paceSegmentsRef.current.forEach((layer) => {
          try { map.removeLayer(layer); } catch {}
        });
        paceSegmentsRef.current = [];
      }
      renderedHeatmapCountRef.current = 0;
    };

    if (paceHeatmapMode && effectiveCoordinates.length >= 2) {
      if (corePolylineRef.current) {
        corePolylineRef.current.setStyle({ opacity: 0 });
      }
      if (!renderedHeatmapModeRef.current || effectiveCoordinates.length < renderedHeatmapCountRef.current || !isLive) {
        clearPaceHeatmap();
      }
      const startSegIdx = Math.max(0, renderedHeatmapCountRef.current - 1);
      for (let i = startSegIdx; i < effectiveCoordinates.length - 1; i++) {
        const p1 = effectiveCoordinates[i];
        const p2 = effectiveCoordinates[i + 1];
        if (p2.segmentBreak) continue;
        const color = getSegmentPaceColor(p1, p2);
        const seg = L.polyline([[p1.lat, p1.lng], [p2.lat, p2.lng]], {
          color,
          weight: 6,
          opacity: 0.98,
          lineJoin: 'round',
          lineCap: 'round'
        }).addTo(map);
        paceSegmentsRef.current.push(seg);
      }
      renderedHeatmapCountRef.current = effectiveCoordinates.length;
      renderedHeatmapModeRef.current = true;
    } else {
      clearPaceHeatmap();
      renderedHeatmapModeRef.current = false;
      if (corePolylineRef.current) {
        corePolylineRef.current.setStyle({ opacity: 0.98, color: safeRouteColor });
      }
    }
  }, [effectiveCoordinates, coordsVersion, currentPosition, autoFollow, isLive, safeRouteColor, paceHeatmapMode]);

  // Guarda a última posição real (no máximo a cada 30 s) para o próximo arranque sem sinal
  useEffect(() => {
    if (!isLive) return;
    const latest = coordinates && coordinates.length > 0 ? coordinates[coordinates.length - 1] : currentPosition;
    if (!latest || !Number.isFinite(latest.lat) || !Number.isFinite(latest.lng)) return;
    const now = Date.now();
    if (now - lastFixSavedAtRef.current < 30000) return;
    lastFixSavedAtRef.current = now;
    saveLastFix(latest.lat, latest.lng);
  }, [coordinates, coordsVersion, currentPosition, isLive]);

  // Atualizar Marcadores de KM (Splits) apenas quando a lista de splits muda
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!splits || splits.length === 0) {
      if (splitMarkersRef.current.length > 0) {
        splitMarkersRef.current.forEach((m) => m.remove());
        splitMarkersRef.current = [];
      }
      renderedSplitsCountRef.current = 0;
      return;
    }

    if (isLive && splits.length === renderedSplitsCountRef.current) {
      return;
    }

    splitMarkersRef.current.forEach((m) => m.remove());
    splitMarkersRef.current = [];

    splits.forEach((s) => {
      // Usa coordenada interpolada exata do split (se disponível) ou fallback proporcional
      let splitLat = s.lat;
      let splitLng = s.lng;

      if ((typeof splitLat !== 'number' || typeof splitLng !== 'number') && effectiveCoordinates.length > 0) {
        const targetIndex = Math.min(
          effectiveCoordinates.length - 1,
          Math.floor((s.km / (splits[splits.length - 1]?.km || 1)) * (effectiveCoordinates.length - 1))
        );
        const fallbackCoord = effectiveCoordinates[targetIndex];
        if (fallbackCoord) {
          splitLat = fallbackCoord.lat;
          splitLng = fallbackCoord.lng;
        }
      }

      if (typeof splitLat === 'number' && typeof splitLng === 'number') {
        const kmNum = Number(s.km);
        const kmLabel = Number.isFinite(kmNum) ? String(Math.max(0, Math.floor(kmNum))) : '';
        const paceLabel = String(s.pace || s.paceStr || '').slice(0, 24);
        const splitIcon = L.divIcon({
          className: 'custom-split-marker',
          html: `
            <div style="
              display: flex;
              align-items: center;
              justify-content: center;
              width: 22px;
              height: 22px;
              background-color: #000000;
              color: #ffffff;
              border: 2px solid ${safeRouteColor};
              border-radius: 50%;
              font-family: ui-monospace, monospace;
              font-size: 11px;
              font-weight: 900;
              box-shadow: 0 2px 8px rgba(0,0,0,0.8);
            ">
              ${kmLabel}
            </div>
          `,
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        });

        const tooltipEl = document.createElement('span');
        tooltipEl.textContent = paceLabel ? `KM ${kmLabel} • ${paceLabel}` : `KM ${kmLabel}`;
        const m = L.marker([splitLat, splitLng], { icon: splitIcon })
          .bindTooltip(tooltipEl, { direction: 'top', offset: [0, -10] })
          .addTo(map);
        splitMarkersRef.current.push(m);
      }
    });

    renderedSplitsCountRef.current = splits.length;
  }, [splits, effectiveCoordinates, isLive, safeRouteColor]);

  const hasFix = effectiveCoordinates.length > 0 || (currentPosition && typeof currentPosition.lat === 'number');

  // Recentralizar na posição atual
  const handleRecenter = () => {
    setAutoFollow(true);
    triggerHaptic(12);
    const map = mapInstanceRef.current;
    if (!map) return;

    if (effectiveCoordinates.length > 0) {
      const latest = effectiveCoordinates[effectiveCoordinates.length - 1];
      map.setView([latest.lat, latest.lng], 17, { animate: true });
      hasCenteredOnUserRef.current = true;
    } else if (currentPosition && typeof currentPosition.lat === 'number') {
      map.setView([currentPosition.lat, currentPosition.lng], 17, { animate: true });
      hasCenteredOnUserRef.current = true;
    }
  };

  // Alternar ecrã inteiro
  const toggleExpand = () => {
    setIsExpanded((prev) => !prev);
    triggerHaptic(15);
    setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 250);
  };

  const showOfflineBadge = !isOnline || offlineTilesMissing;
  const isAreaSaved =
    prefetchState.status === 'ready' ||
    (Number.isFinite(anchorLat) && Number.isFinite(anchorLng) && hasRecentAreaPrefetch(currentLayerId, anchorLat, anchorLng));

  return (
    <div 
      className={`relative rounded-3xl overflow-hidden border border-white/10 shadow-xl transition-all duration-300 ${
        isExpanded
          ? 'fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+12px)] bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] z-50 h-auto'
          : ''
      }`}
      style={isExpanded ? undefined : { height }}
    >
      {/* Container Leaflet com grelha tática discreta quando os tiles estão offline */}
      <div
        ref={mapContainerRef}
        className="w-full h-full z-0 bg-app"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '32px 32px'
        }}
      />

      {/* Badges Flutuantes do HUD (Topo Esquerdo) */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-black/80 backdrop-blur-md px-2.5 py-1.5 rounded-full border border-white/15 text-white text-[11px] font-bold shadow-md">
          {showOfflineBadge ? (
            <>
              <WifiOff className="w-3 h-3 text-zinc-300 shrink-0" aria-hidden="true" />
              <span>{tr('running:map.semRede')}</span>
            </>
          ) : (
            <>
              <span className={`w-2 h-2 rounded-full ${!isLive ? 'bg-zinc-500' : hasFix ? 'bg-emerald-400' : 'bg-white animate-pulse'}`} aria-hidden="true" />
              <span>{!isLive ? tr('running:map.percurso') : hasFix ? tr('running:map.gpsAoVivo') : tr('running:map.aLocalizar')}</span>
            </>
          )}
        </div>

        {/* Seletor de Camadas */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowLayerMenu((prev) => !prev);
              triggerHaptic(8);
            }}
            aria-label={tr('running:map.alternarEstiloDoMapa')}
            aria-expanded={showLayerMenu}
            className="min-h-[36px] flex items-center gap-1.5 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15 text-white text-[11px] font-bold shadow-md hover:bg-black/90 active:scale-95 transition-all cursor-pointer"
            title={tr('running:map.alternarEstiloDoMapa2')}
          >
            <activeLayer.icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-[11px] hidden sm:inline">{activeLayer.name}</span>
          </button>

          {showLayerMenu && (
            <div className="absolute top-full left-0 mt-1.5 w-52 max-h-[244px] overflow-y-auto overscroll-contain bg-surface/95 backdrop-blur-xl border border-white/[0.12] rounded-2xl p-1.5 shadow-2xl z-50 animate-fadeIn space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 border-b border-white/[0.08]">
                {tr('running:map.camadaDoMapa')}
              </div>
              {Object.values(MAP_LAYERS).map((layer) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => handleSelectLayer(layer.id)}
                  className={`w-full min-h-[40px] flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    currentLayerId === layer.id
                      ? 'bg-accent/70 text-white border border-accent-hover'
                      : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <layer.icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{layer.name}</span>
                  </div>
                  {currentLayerId === layer.id && <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />}
                </button>
              ))}

              {activeLayer.allowOffline !== false && (
              <div className="pt-1 mt-1 border-t border-white/[0.08]">
                <button
                  type="button"
                  disabled={!isOnline || prefetchState.status === 'downloading'}
                  onClick={handleManualPrefetch}
                  className="w-full min-h-[40px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span className="truncate">
                      {!isOnline
                        ? tr('running:map.semLigacao')
                        : prefetchState.status === 'downloading'
                          ? tr('running:map.aGuardar', { pct: prefetchState.pct })
                          : isAreaSaved
                            ? tr('running:map.zonaGuardada')
                            : tr('running:map.guardarZonaOffline')}
                    </span>
                  </span>
                  {isAreaSaved && prefetchState.status !== 'downloading' && (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>
              )}
            </div>
          )}
        </div>

        {/* Alternador de Mapa de Ritmo (Pace Heatmap editorial) */}
        {effectiveCoordinates.length >= 2 && (
          <button
            type="button"
            aria-pressed={paceHeatmapMode}
            aria-label={tr('running:map.alternarMapaDeCalor')}
            onClick={() => {
              setPaceHeatmapMode((prev) => !prev);
              triggerHaptic(10);
            }}
            className={`min-h-[36px] flex items-center gap-1.5 backdrop-blur-md px-3 py-1.5 rounded-full border text-[11px] font-bold shadow-md active:scale-95 transition-all cursor-pointer ${
              paceHeatmapMode
                ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-300'
                : 'bg-black/80 border-white/15 text-zinc-300 hover:text-white'
            }`}
            title={tr('running:map.alternarMapaDeCalor2')}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2} aria-hidden="true" />
            <span className="text-[11px] hidden sm:inline">{paceHeatmapMode ? tr('running:map.ritmoOn') : tr('running:map.ritmo')}</span>
          </button>
        )}
      </div>

      {/* Botões Flutuantes de Ação (Recentralizar e Expandir) */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={handleRecenter}
          aria-label={tr('running:map.recentrarMapaNoCorredor')}
          className={`min-h-[44px] min-w-[44px] px-2.5 rounded-full flex items-center justify-center gap-1.5 backdrop-blur-md border shadow-lg transition-transform active:scale-90 cursor-pointer ${
            autoFollow
              ? 'px-0 bg-primary text-app border-primary'
              : 'bg-black/85 text-white border-white/25'
          }`}
          title={tr('running:map.recentralizarNoCorredor')}
        >
          <Navigation2 className="w-4 h-4 fill-current rotate-45 shrink-0" aria-hidden="true" />
          {!autoFollow && <span className="text-[11px] font-bold pr-1">{tr('running:map.recentrar')}</span>}
        </button>

        <button
          type="button"
          onClick={toggleExpand}
          aria-label={isExpanded ? tr('running:map.minimizarMapa') : tr('running:map.expandirMapa')}
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-black/80 text-zinc-300 hover:text-white backdrop-blur-md border border-white/15 shadow-lg transition-transform active:scale-90 cursor-pointer"
          title={isExpanded ? tr('running:map.minimizar') : tr('running:map.expandirMapa2')}
        >
          {isExpanded ? <Minimize2 className="w-4 h-4" aria-hidden="true" /> : <Maximize2 className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>

      {/* Legenda de Ritmo ou Motor GPS Proprietário */}
      {paceHeatmapMode && effectiveCoordinates.length >= 2 ? (
        <div className="absolute bottom-2 left-3 z-10 flex items-center gap-2 bg-black/85 backdrop-blur-md px-2.5 py-1 rounded-md border border-white/10 text-[10px] font-display tabular-nums text-zinc-300 pointer-events-none">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> {tr('running:map.t4Apos40')}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-accent-hover" /> {tr('running:map.t5Apos20')}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> {tr('running:map.t6Apos20')}</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> {tr('running:map.t7Apos00')}</span>
        </div>
      ) : (
        <div className="absolute bottom-2 left-3 z-10 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          <span className="font-semibold text-white">{tr('running:map.abGpsEngine')}</span>
          <span className="text-zinc-400">{tr('running:map.kalman2d')}</span>
        </div>
      )}
    </div>
  );
}

const RunningMap = React.memo(RunningMapComponent);
export default RunningMap;
