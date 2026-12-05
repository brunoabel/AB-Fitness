/**
 * Cache local de tiles de mapa em IndexedDB para corridas sem internet (iOS WKWebView e Web).
 * Guarda automaticamente cada tile carregado e permite pré-carregar a zona à volta do corredor
 * enquanto existe Wi-Fi ou dados móveis.
 */

const DB_NAME = 'ab_fitness_map_tiles_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tiles';
const PREFETCH_META_KEY = 'ab_fitness_map_prefetch_v1';
const MAX_CACHED_TILES = 450;
const PRUNE_INTERVAL = 25;
const PREFETCH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EARTH_CIRCUMFERENCE_KM = 40075.016686;

let dbPromise = null;
let writesSincePrune = 0;

function openTileDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'url' });
          store.createIndex('by_ts', 'ts', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

export async function getCachedTileBlob(url) {
  const db = await openTileDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(url);
      req.onsuccess = () => resolve(req.result?.blob || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function pruneOldTiles(db) {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const countReq = store.count();
      countReq.onsuccess = () => {
        const excess = (countReq.result || 0) - MAX_CACHED_TILES;
        if (excess <= 0) {
          resolve();
          return;
        }
        let removed = 0;
        const idx = store.index('by_ts');
        const cursorReq = idx.openCursor();
        cursorReq.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor || removed >= excess) {
            resolve();
            return;
          }
          cursor.delete();
          removed += 1;
          cursor.continue();
        };
        cursorReq.onerror = () => resolve();
      };
      countReq.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putCachedTileBlob(url, blob) {
  const db = await openTileDb();
  if (!db || !blob) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ url, blob, ts: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  writesSincePrune += 1;
  if (writesSincePrune >= PRUNE_INTERVAL) {
    writesSincePrune = 0;
    pruneOldTiles(db).catch(() => {});
  }
}

/** Converte latitude/longitude em coordenadas de tile Web Mercator (Slippy Map). */
export function latLngToTileXY(lat, lng, zoom) {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return {
    x: ((x % n) + n) % n,
    y: Math.max(0, Math.min(n - 1, y))
  };
}

/** Gera a lista de URLs de tiles para cobrir a zona em torno de (lat, lng). */
export function buildAreaTileUrls({ lat, lng, urlTemplate, maxZoom = 18 }) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !urlTemplate) return [];

  // Raio equilibrado por zoom (~100-140 tiles no total, ~2 a 4 MB)
  const specs = [
    { zoom: 14, radiusKm: 3.0 },
    { zoom: 15, radiusKm: 2.2 },
    { zoom: 16, radiusKm: 1.6 },
    { zoom: 17, radiusKm: 0.9 }
  ].filter((s) => s.zoom <= maxZoom);

  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const urls = [];

  for (const { zoom, radiusKm } of specs) {
    const n = 2 ** zoom;
    const kmPerTile = (EARTH_CIRCUMFERENCE_KM * cosLat) / n;
    const delta = Math.max(1, Math.min(4, Math.ceil(radiusKm / kmPerTile)));
    const center = latLngToTileXY(lat, lng, zoom);

    for (let dx = -delta; dx <= delta; dx++) {
      for (let dy = -delta; dy <= delta; dy++) {
        const tx = ((center.x + dx) % n + n) % n;
        const ty = center.y + dy;
        if (ty < 0 || ty >= n) continue;
        urls.push(
          urlTemplate
            .replace('{z}', String(zoom))
            .replace('{x}', String(tx))
            .replace('{y}', String(ty))
        );
      }
    }
  }

  return urls;
}

function approxKm(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * 111.32;
  const dLng = (lng2 - lng1) * 111.32 * Math.cos(((lat1 + lat2) * Math.PI) / 360);
  return Math.hypot(dLat, dLng);
}

export function hasRecentAreaPrefetch(layerId, lat, lng) {
  try {
    const raw = localStorage.getItem(PREFETCH_META_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw);
    const entry = map?.[layerId];
    if (!entry) return false;
    if (Date.now() - Number(entry.ts || 0) > PREFETCH_TTL_MS) return false;
    return approxKm(entry.lat, entry.lng, lat, lng) < 0.8;
  } catch {
    return false;
  }
}

function saveAreaPrefetchMeta(layerId, lat, lng) {
  try {
    const raw = localStorage.getItem(PREFETCH_META_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[layerId] = { lat, lng, ts: Date.now() };
    localStorage.setItem(PREFETCH_META_KEY, JSON.stringify(map));
  } catch {}
}

/**
 * Pré-carrega os tiles da zona atual para IndexedDB com concorrência limitada.
 * Salta automaticamente tiles já existentes na cache.
 */
export async function prefetchAreaTiles({
  layerId,
  urlTemplate,
  maxZoom = 18,
  lat,
  lng,
  signal,
  onProgress
}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { total: 0, cached: 0, fetched: 0, failed: 0 };
  }

  const urls = buildAreaTileUrls({ lat, lng, urlTemplate, maxZoom });
  const total = urls.length;
  if (total === 0) return { total: 0, cached: 0, fetched: 0, failed: 0 };

  let doneCount = 0;
  let cached = 0;
  let fetched = 0;
  let failed = 0;
  let cursor = 0;
  const concurrency = 4;

  const worker = async () => {
    while (cursor < total) {
      if (signal?.aborted) return;
      const url = urls[cursor++];
      try {
        const existing = await getCachedTileBlob(url);
        if (existing) {
          cached += 1;
        } else {
          const res = await fetch(url, { mode: 'cors', signal });
          if (res.ok) {
            const blob = await res.blob();
            await putCachedTileBlob(url, blob);
            fetched += 1;
          } else {
            failed += 1;
          }
        }
      } catch {
        if (signal?.aborted) return;
        failed += 1;
      }
      doneCount += 1;
      onProgress?.({ done: doneCount, total, cached, fetched, failed });
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  if (!signal?.aborted && cached + fetched > 0 && failed < total * 0.5) {
    saveAreaPrefetchMeta(layerId, lat, lng);
  }

  return { total, cached, fetched, failed };
}

/**
 * Cria um TileLayer Leaflet que lê primeiro da cache local IndexedDB e guarda
 * automaticamente todos os tiles descarregados para uso offline futuro.
 */
export function createCachedTileLayer(L, layerDef, { onTileOfflineMiss, onTileReady } = {}) {
  const opts = {
    maxZoom: layerDef.maxZoom || 19,
    crossOrigin: true
  };
  if (layerDef.subdomains && layerDef.subdomains.length > 0) {
    opts.subdomains = layerDef.subdomains;
  }

  // Sem IndexedDB, ou fornecedor que não permite uso offline (OSM): camada normal com a cache HTTP do browser
  if (typeof indexedDB === 'undefined' || layerDef.allowOffline === false) {
    return L.tileLayer(layerDef.url, opts);
  }

  const CachedLayer = L.TileLayer.extend({
    createTile(coords, done) {
      const tile = document.createElement('img');
      tile.alt = '';
      tile.setAttribute('role', 'presentation');
      tile.className = 'leaflet-tile';

      const url = this.getTileUrl(coords);
      let cancelled = false;

      const finishEmpty = () => {
        if (cancelled) return;
        tile.src = L.Util.emptyImageUrl;
        done(null, tile);
      };

      // Se o fetch falhar com rede (ex.: CORS no WKWebView), carrega a imagem direto como um tile normal
      const loadDirect = () => {
        if (cancelled) return;
        tile.onload = () => {
          onTileReady?.();
          done(null, tile);
        };
        tile.onerror = () => {
          onTileOfflineMiss?.();
          finishEmpty();
        };
        tile.src = url;
      };

      const renderBlob = (blob) => {
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(blob);
        tile.onload = () => {
          URL.revokeObjectURL(objectUrl);
          onTileReady?.();
          done(null, tile);
        };
        tile.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          finishEmpty();
        };
        tile.src = objectUrl;
      };

      getCachedTileBlob(url)
        .then(async (cachedBlob) => {
          if (cancelled) return;
          if (cachedBlob) {
            renderBlob(cachedBlob);
            return;
          }

          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            onTileOfflineMiss?.();
            finishEmpty();
            return;
          }

          const res = await fetch(url, { mode: 'cors' });
          if (!res.ok) {
            loadDirect();
            return;
          }
          const blob = await res.blob();
          putCachedTileBlob(url, blob).catch(() => {});
          renderBlob(blob);
        })
        .catch(() => {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            onTileOfflineMiss?.();
            finishEmpty();
          } else {
            loadDirect();
          }
        });

      tile._cancelTileLoad = () => {
        cancelled = true;
      };

      return tile;
    },

    _removeTile(key) {
      const tile = this._tiles?.[key];
      if (tile?.el?._cancelTileLoad) {
        tile.el._cancelTileLoad();
      }
      L.TileLayer.prototype._removeTile.call(this, key);
    }
  });

  return new CachedLayer(layerDef.url, opts);
}
