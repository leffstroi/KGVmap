const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

export function dist(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const s = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function bearing(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

const WHERE = ['севере', 'северо-востоке', 'востоке', 'юго-востоке', 'юге', 'юго-западе', 'западе', 'северо-западе'];
export const where = (a, b) => WHERE[Math.round(bearing(a, b) / 45) % 8];

/* расстояние от точки до отрезка a-b в метрах и положение вдоль отрезка (0..1) */
export function distToSegment(p, a, b) {
  const mx = 111320 * Math.cos(rad(a.lat)), my = 110540;
  const px = (p.lon - a.lon) * mx, py = (p.lat - a.lat) * my;
  const bx = (b.lon - a.lon) * mx, by = (b.lat - a.lat) * my;
  const l2 = bx * bx + by * by;
  let t = l2 ? (px * bx + py * by) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(px - t * bx, py - t * by), t };
}

export function watch(onPos, onErr) {
  if (!navigator.geolocation) {
    onErr({ code: 0, message: 'Геолокация не поддерживается' });
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    (p) => onPos({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }),
    onErr,
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
  );
  return () => navigator.geolocation.clearWatch(id);
}
