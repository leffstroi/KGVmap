import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const H = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
const REST = `${SUPABASE_URL}/rest/v1`;
const timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };

export async function fetchReports() {
  const r = await fetch(`${REST}/jol_reports?select=id,type,text,lat,lon,created_at&order=created_at.desc&limit=500`, { headers: H, signal: timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return (await r.json()).map((x) => ({
    id: x.id, src: 'user', shared: true, type: x.type, text: x.text, name: '',
    lat: x.lat, lon: x.lon, t: Date.parse(x.created_at),
  }));
}

export async function sendReport(rep) {
  const r = await fetch(`${REST}/jol_reports`, {
    method: 'POST',
    headers: { ...H, Prefer: 'return=representation' },
    body: JSON.stringify({ type: rep.type, text: rep.text, lat: rep.lat, lon: rep.lon }),
    signal: timeout(15000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const rows = await r.json();
  return rows[0].id;
}

export async function fetchComments(target) {
  const r = await fetch(`${REST}/jol_comments?target=eq.${encodeURIComponent(target)}&select=id,text,created_at&order=created_at.asc&limit=50`, { headers: H, signal: timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

export async function sendComment(target, text) {
  const r = await fetch(`${REST}/jol_comments`, {
    method: 'POST', headers: H, body: JSON.stringify({ target, text }), signal: timeout(15000),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
}
