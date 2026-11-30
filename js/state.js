import { load } from './store.js';
import { DEFAULT_RADIUS } from './config.js';

export const state = {
  user: null,        // {lat, lon, acc}, если геолокация разрешена
  anchor: null,      // откуда считаем расстояния: вы или выбранное место
  profile: load('profile', 'wheelchair'),
  radius: load('radius', DEFAULT_RADIUS),
  osm: [],           // данные OpenStreetMap
  items: [],         // osm + ваши жалобы
  view: 'map',
  voice: load('voice', true),
};

const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => bus.addEventListener(name, (e) => fn(e.detail));
