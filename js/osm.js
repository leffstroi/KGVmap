import { OVERPASS, FETCH_RADIUS } from './config.js';
import { cacheGet, cacheSet } from './store.js';

function incline(v) {
  if (!v) return 0;
  const m = String(v).match(/(-?\d+(?:[.,]\d+)?)\s*(%|°)?/);
  if (!m) return 0;
  let n = parseFloat(m[1].replace(',', '.'));
  if (m[2] === '°') n = Math.tan((n * Math.PI) / 180) * 100;
  return Math.abs(n);
}

function classify(t) {
  if (t.highway === 'steps') return 'steps';
  if (t.wheelchair === 'no') return 'noaccess';
  if (t.wheelchair === 'limited') return 'limited';
  if (t.kerb === 'raised') return 'kerb';
  if (t.highway === 'crossing' && t.tactile_paving === 'no') return 'crossing';
  if (t.highway && incline(t.incline) >= 8) return 'steep';
  if (t.ramp === 'yes' || t['ramp:wheelchair'] === 'yes') return 'ramp';
  if (t.wheelchair === 'yes' && (t.name || t.amenity || t.shop)) return 'ok';
  return null;
}

function query(lat, lon, r) {
  const a = `(around:${r},${lat},${lon})`;
  return `[out:json][timeout:25];(
    way${a}["highway"="steps"];
    node${a}["kerb"="raised"];
    node${a}["highway"="crossing"]["tactile_paving"="no"];
    nwr${a}["wheelchair"];
    nwr${a}["ramp"="yes"];
    way${a}["highway"]["incline"];
  );out center 250;`;
}

export async function fetchBarriers(lat, lon, r = FETCH_RADIUS) {
  const key = `osm:${lat.toFixed(3)}:${lon.toFixed(3)}:${r}`;
  const hit = cacheGet(key, 30 * 60 * 1000);
  if (hit) return hit;

  let lastErr;
  for (const url of OVERPASS) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query(lat, lon, r)),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        signal: ctl.signal,
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const items = [];
      for (const e of json.elements || []) {
        const t = e.tags || {};
        const type = classify(t);
        const c = e.type === 'node' ? { lat: e.lat, lon: e.lon } : e.center;
        if (!type || !c) continue;
        items.push({
          id: `osm-${e.type}-${e.id}`,
          src: 'osm',
          osm: `${e.type}/${e.id}`,
          type,
          name: t.name || t['name:ru'] || '',
          note: t.step_count ? `Ступеней: ${t.step_count}` : '',
          lat: c.lat,
          lon: c.lon,
        });
      }
      cacheSet(key, items);
      return items;
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr || new Error('нет ответа');
}
