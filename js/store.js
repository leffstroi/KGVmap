import { REPORT_COOLDOWN_MS, REPORT_DAILY_LIMIT } from './config.js';

const P = 'jol:';

export function load(key, fallback) {
  try {
    const v = localStorage.getItem(P + key);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem(P + key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function drop(key) {
  try { localStorage.removeItem(P + key); } catch {}
}

/* жалобы живут только на этом устройстве */
export function getReports() {
  const list = load('reports', []);
  return Array.isArray(list) ? list : [];
}

export function addReport(r) {
  const list = getReports();
  list.push(r);
  if (!save('reports', list)) {
    // место закончилось: сохраняем без фото
    list[list.length - 1] = { ...r, photo: null };
    save('reports', list);
  }
}

export function removeReport(id) {
  save('reports', getReports().filter((r) => r.id !== id));
}

/* ограничение частоты: нельзя спамить жалобами */
export function canReport() {
  const now = Date.now();
  const last = load('lastReport', 0);
  if (now - last < REPORT_COOLDOWN_MS) {
    return { ok: false, wait: Math.ceil((REPORT_COOLDOWN_MS - (now - last)) / 1000) };
  }
  const day = new Date().toISOString().slice(0, 10);
  const d = load('daily', { day, n: 0 });
  if (d.day === day && d.n >= REPORT_DAILY_LIMIT) {
    return { ok: false, wait: 0, daily: true };
  }
  return { ok: true };
}

export function noteReport() {
  const day = new Date().toISOString().slice(0, 10);
  const d = load('daily', { day, n: 0 });
  save('daily', { day, n: d.day === day ? d.n + 1 : 1 });
  save('lastReport', Date.now());
}

/* маленький кэш ответов OpenStreetMap */
export function cacheGet(key, ttl) {
  const c = load('c:' + key, null);
  return c && Date.now() - c.t < ttl ? c.v : null;
}

export function cacheSet(key, v) {
  const keys = load('ckeys', []).filter((k) => k !== key);
  keys.push(key);
  while (keys.length > 6) drop('c:' + keys.shift());
  save('ckeys', keys);
  save('c:' + key, { t: Date.now(), v });
}
