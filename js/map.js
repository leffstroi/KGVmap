import { BISHKEK, TYPES } from './config.js';
import { assess } from './rules.js';

let map, layer, meMarker, meCircle, baseLayer, fallbackStarted = false;

export function initMap(id, { onMoveEnd }) {
  const bounds = L.latLngBounds(BISHKEK.bounds).pad(0.3);
  map = L.map(id, { zoomControl: false, minZoom: 11, maxBounds: bounds })
    .setView([BISHKEK.lat, BISHKEK.lon], 13);
  L.control.zoom({ position: 'topleft' }).addTo(map);
  baseLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© участники <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  // Если основной сервер тайлов недоступен, автоматически переключаемся на резервный.
  baseLayer.on('tileerror', () => {
    if (fallbackStarted) return;
    fallbackStarted = true;
    map.removeLayer(baseLayer);
    baseLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors · © <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);
  });
  layer = L.layerGroup().addTo(map);
  map.on('moveend', () => onMoveEnd && onMoveEnd(map.getCenter()));
  return map;
}

export function drawItems(items, profile, onSelect) {
  layer.clearLayers();
  for (const item of items) {
    const tone = assess(profile, item);
    const icon = L.divIcon({
      className: '',
      html: `<span class="pin pin-${tone}${item.src === 'user' ? ' user' : ''}">${TYPES[item.type].glyph}</span>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });
    L.marker([item.lat, item.lon], {
      icon,
      title: TYPES[item.type].label,
      alt: TYPES[item.type].label,
      keyboard: true,
    }).on('click', () => onSelect(item)).addTo(layer);
  }
}

export function setUser(pos) {
  const ll = [pos.lat, pos.lon];
  if (!meMarker) {
    meCircle = L.circle(ll, { radius: pos.acc || 20, weight: 1, color: '#2b5a78', fillOpacity: 0.12 }).addTo(map);
    meMarker = L.marker(ll, {
      icon: L.divIcon({ className: '', html: '<div class="me"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }),
      interactive: false,
      zIndexOffset: 1000,
    }).addTo(map);
  } else {
    meMarker.setLatLng(ll);
    meCircle.setLatLng(ll).setRadius(pos.acc || 20);
  }
}

export const centerOn = (p, zoom = 17) => map.flyTo([p.lat, p.lon], zoom);
export const flyToItem = (i) => map.flyTo([i.lat, i.lon], 18);
export const getCenter = () => {
  const c = map.getCenter();
  return { lat: c.lat, lon: c.lng };
};

let pickHandler = null;

/* временный режим выбора точки: нажатие по карте возвращает точные координаты */
export function setPickMode(onSelect) {
  if (pickHandler) map.off('click', pickHandler);
  pickHandler = null;
  if (typeof onSelect === 'function') {
    pickHandler = (event) => onSelect({ lat: event.latlng.lat, lon: event.latlng.lng });
    map.on('click', pickHandler);
  }
}
export const invalidate = () => map && map.invalidateSize();
