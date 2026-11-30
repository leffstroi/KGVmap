import { TYPES } from './config.js';
import { dist, where, distToSegment } from './geo.js';

export const PROFILES = {
  wheelchair: { label: 'Я на коляске',            hint: 'Лестницы и высокие бордюры не пройти', short: 'на коляске' },
  walk:       { label: 'Мне трудно ходить',       hint: 'Трость, костыли, детская коляска',     short: 'с трудностями при ходьбе' },
  blind:      { label: 'Я плохо вижу или не вижу', hint: 'Важны переходы и тактильная плитка',   short: 'с нарушением зрения' },
  deaf:       { label: 'Я плохо слышу',           hint: 'Важны сигналы и общение',              short: 'с нарушением слуха' },
};

const T = {
  wheelchair: { steps:'block', kerb:'block', noaccess:'block', limited:'warn', steep:'warn', brokenramp:'block', noramp:'block', lift:'block', parking:'warn', crossing:'info', ramp:'ok', ok:'ok', other:'warn' },
  walk:       { steps:'block', kerb:'warn',  noaccess:'warn',  limited:'warn', steep:'warn', brokenramp:'warn',  noramp:'warn',  lift:'block', parking:'info', crossing:'info', ramp:'ok', ok:'ok', other:'warn' },
  blind:      { steps:'warn',  kerb:'info',  noaccess:'info',  limited:'info', steep:'info', brokenramp:'info',  noramp:'info',  lift:'info',  parking:'info', crossing:'block', ramp:'info', ok:'ok', other:'warn' },
  deaf:       { steps:'info',  kerb:'info',  noaccess:'info',  limited:'info', steep:'info', brokenramp:'info',  noramp:'info',  lift:'info',  parking:'info', crossing:'info', ramp:'info', ok:'ok', other:'warn' },
};

export const assess = (profile, item) => (T[profile] && T[profile][item.type]) || 'info';

export const VERDICT_WORD = { block: 'не пройти', warn: 'сложно', ok: 'можно', info: 'для информации' };

export function plural(n, forms) {
  const m = Math.abs(n) % 100, d = m % 10;
  if (m > 10 && m < 20) return forms[2];
  if (d > 1 && d < 5) return forms[1];
  if (d === 1) return forms[0];
  return forms[2];
}

export const titleOf = (item) => item.name || TYPES[item.type].label;

export function describe(item, from) {
  const m = Math.round(dist(from, item));
  return `${titleOf(item)}, ${m} м на ${where(from, item)}`;
}

export function summary(profile, items, from, radius) {
  const near = items
    .filter((i) => dist(from, i) <= radius)
    .sort((a, b) => dist(from, a) - dist(from, b));
  return {
    near,
    block: near.filter((i) => assess(profile, i) === 'block'),
    warn: near.filter((i) => assess(profile, i) === 'warn'),
    ok: near.filter((i) => assess(profile, i) === 'ok'),
  };
}

/* проверка прямого пути от a до b: какие известные барьеры лежат в пределах 20 м от линии */
export function checkPath(profile, a, b, items) {
  const len = Math.round(dist(a, b));
  const found = items
    .map((i) => ({ i, s: distToSegment(i, a, b) }))
    .filter((x) => x.s.d <= 20)
    .sort((x, y) => x.s.t - y.s.t)
    .map((x) => x.i);
  const block = found.filter((i) => assess(profile, i) === 'block');
  const warn = found.filter((i) => assess(profile, i) === 'warn');
  const level = block.length ? 'block' : warn.length ? 'warn' : 'ok';
  return { len, found, block, warn, level };
}
