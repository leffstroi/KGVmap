export const BISHKEK = {
  lat: 42.8746,
  lon: 74.5698,
  bounds: [[42.77, 74.40], [42.97, 74.78]],
};

export const RADII = [100, 300, 500];
export const DEFAULT_RADIUS = 300;
export const FETCH_RADIUS = 600;

export const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

// не чаще одной жалобы в минуту и не больше 10 в сутки
export const REPORT_COOLDOWN_MS = 60 * 1000;
export const REPORT_DAILY_LIMIT = 10;

// tone нужен только для описания, цвет берётся из правил для конкретного человека
export const TYPES = {
  steps:      { label: 'Лестница',                    glyph: '≡', desc: 'Ступени без пандуса рядом.' },
  kerb:       { label: 'Высокий бордюр',              glyph: '▁', desc: 'Бордюр поднят, съезда может не быть.' },
  noaccess:   { label: 'Вход недоступен',             glyph: '✕', desc: 'По данным карты, в это место не попасть на коляске.' },
  limited:    { label: 'Вход частично доступен',      glyph: '◐', desc: 'Попасть можно, но есть сложности.' },
  crossing:   { label: 'Переход без тактильной плитки', glyph: '‖', desc: 'Незрячему трудно найти начало перехода.' },
  steep:      { label: 'Крутой подъём',               glyph: '↗', desc: 'Уклон 8% и больше: тяжело на коляске или с коляской.' },
  ramp:       { label: 'Пандус',                      glyph: '◢', desc: 'Есть пандус.' },
  ok:         { label: 'Доступный вход',              glyph: '✓', desc: 'Отмечен как доступный для коляски.' },
  brokenramp: { label: 'Сломанный пандус',            glyph: '⚠', desc: 'Пандус есть, но им нельзя пользоваться.' },
  noramp:     { label: 'Нет пандуса',                 glyph: '⌀', desc: 'Пандуса нет там, где он нужен.' },
  lift:       { label: 'Не работает лифт',            glyph: '⇅', desc: 'Лифт или подъёмник не работает.' },
  parking:    { label: 'Занято место для инвалидов',  glyph: 'P', desc: 'Парковочное место занято.' },
  other:      { label: 'Другое',                      glyph: '!', desc: 'Другая проблема.' },
};

// что можно выбрать при жалобе
export const REPORT_TYPES = ['steps', 'kerb', 'noramp', 'brokenramp', 'crossing', 'lift', 'parking', 'other'];
