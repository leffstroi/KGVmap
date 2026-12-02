import { TYPES, REPORT_TYPES, RADII } from './config.js';
import { PROFILES, assess, VERDICT_WORD, plural, titleOf } from './rules.js';
import { dist, where } from './geo.js';

export const $ = (s, r = document) => r.querySelector(s);

/* всё, что пришло из внешних данных, вставляем только как текст, без innerHTML */
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'on') for (const [e, f] of Object.entries(v)) n.addEventListener(e, f);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return n;
}

let tt;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(tt);
  tt = setTimeout(() => t.classList.remove('show'), 4500);
}

export const setStatus = (m) => { $('#status').textContent = m || ''; };
export const setProfileLabel = (p) => { $('#profile-label').textContent = PROFILES[p].label.replace(/^Я /, ''); };

export function profileButtons(box, current, onPick) {
  box.replaceChildren(...Object.entries(PROFILES).map(([id, p]) =>
    el('button', { class: 'choice' + (id === current ? ' on' : ''), type: 'button', 'aria-pressed': String(id === current), on: { click: () => onPick(id) } },
      el('b', { text: p.label }), el('small', { text: p.hint }))));
}

export function renderRadii(current, onPick) {
  $('#radii').replaceChildren(...RADII.map((r) =>
    el('button', { type: 'button', 'aria-pressed': String(r === current), on: { click: () => onPick(r) } }, `${r} м`)));
}

export function renderList(list, ctx, onSelect) {
  const { profile, anchor, radius } = ctx;
  const bad = list.filter((i) => assess(profile, i) === 'block').length;
  const warn = list.filter((i) => assess(profile, i) === 'warn').length;
  $('#sheet-title').textContent = bad
    ? `Рядом ${bad} ${plural(bad, ['препятствие', 'препятствия', 'препятствий'])} для вас`
    : warn ? `Рядом есть сложные места: ${warn}` : 'Рядом нет известных барьеров';

  const ul = $('#list');
  if (!list.length) {
    ul.replaceChildren(el('li', { class: 'empty' },
      `В радиусе ${radius} м в открытых данных барьеров нет. Это не значит, что их нет совсем. Увидели проблему — нажмите «＋» и сообщите.`));
    return;
  }
  ul.replaceChildren(...list.map((item) => {
    const tone = assess(profile, item);
    return el('li', { class: 'item' },
      el('span', { class: `pin pin-${tone}${item.src === 'user' ? ' user' : ''}`, 'aria-hidden': 'true' }, TYPES[item.type].glyph),
      el('div', {},
        el('b', { text: titleOf(item) }),
        el('small', { text: `${Math.round(dist(anchor, item))} м на ${where(anchor, item)} · ` }),
        el('span', { class: `tag ${tone}`, text: VERDICT_WORD[tone] })),
      el('button', { class: 'btn', type: 'button', 'aria-label': `Подробнее: ${titleOf(item)}`, on: { click: () => onSelect(item) } }, 'Открыть'));
  }));
}

/* карточка барьера */
export function openDetail(item, ctx, { onFly, onPath, onDelete }) {
  const tone = assess(ctx.profile, item);
  const body = $('#detail-body');
  const pathBox = el('div', { class: 'verdict', hidden: true });
  body.replaceChildren(
    el('h2', { text: titleOf(item) }),
    el('p', {}, el('span', { class: `tag ${tone}`, text: VERDICT_WORD[tone] }), ` — для человека ${PROFILES[ctx.profile].short}`),
    el('p', { text: TYPES[item.type].desc }),
    item.note ? el('p', { text: item.note }) : null,
    item.src === 'user' && item.text ? el('p', {}, el('b', { text: 'Ваша заметка: ' }), item.text) : null,
    item.photo ? el('img', { class: 'detail-photo', src: item.photo, alt: 'Ваше фото барьера' }) : null,
    item.src === 'osm'
      ? el('p', {}, 'Источник: ', el('a', { href: `https://www.openstreetmap.org/${item.osm}`, target: '_blank', rel: 'noopener noreferrer', text: 'OpenStreetMap' }))
      : el('p', { text: `Ваша жалоба от ${new Date(item.t).toLocaleDateString('ru-RU')}. Она хранится только на этом телефоне.` }),
    pathBox);

  const dlg = $('#dlg-detail');
  const acts = [
    el('button', { class: 'btn primary', type: 'button', on: { click: () => {
      const r = onPath(item);
      pathBox.hidden = false;
      pathBox.replaceChildren(el('b', { text: r.text }));
    } } }, 'Можно ли туда дойти?'),
    el('button', { class: 'btn', type: 'button', on: { click: () => { dlg.close(); onFly(item); } } }, 'Показать на карте'),
  ];
  if (item.src === 'user') acts.push(el('button', { class: 'btn', type: 'button', on: { click: () => { onDelete(item); dlg.close(); } } }, 'Удалить жалобу'));
  acts.push(el('button', { class: 'btn', type: 'button', on: { click: () => dlg.close() } }, 'Закрыть'));
  $('#detail-actions').replaceChildren(...acts);
  dlg.showModal();
}

/* жалоба */
let draft = { type: 'steps', text: '', photo: null, loc: null, label: '' };

export function initReport({ onPick, onMe, onSubmit }) {
  const types = $('#report-types');
  const paint = () => types.replaceChildren(...REPORT_TYPES.map((id) =>
    el('button', { class: 'choice', type: 'button', 'aria-pressed': String(draft.type === id), on: { click: () => { draft.type = id; paint(); } } },
      el('b', { text: TYPES[id].label }))));
  paint();
  $('#report-text').addEventListener('input', (e) => { draft.text = e.target.value; });
  $('#report-photo').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    draft.photo = f ? await shrink(f) : null;
    if (f && !draft.photo) toast('Не получилось подготовить фото. Отправим без него.');
  });
  $('#report-me').addEventListener('click', () => onMe(draft));
  $('#report-pick').addEventListener('click', () => { $('#dlg-report').close(); onPick(draft); });
  $('#report-cancel').addEventListener('click', () => $('#dlg-report').close());
  $('#report-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (onSubmit(draft)) {
      $('#dlg-report').close();
      draft = { type: 'steps', text: '', photo: null, loc: null, label: '' };
      $('#report-text').value = '';
      $('#report-photo').value = '';
      paint();
    }
  });
  return {
    open(loc, label) {
      if (arguments.length) { draft.loc = loc || null; draft.label = loc ? label : ''; }
      $('#report-loc-label').textContent = draft.loc ? `Место: ${draft.label}` : 'Место не выбрано. Нажмите «Моя позиция» или «Выбрать на карте».';
      const d = $('#dlg-report');
      if (!d.open) d.showModal();
    },
  };
}

/* уменьшаем фото до 640 px, оно хранится только на телефоне */
async function shrink(file) {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 640 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const data = c.toDataURL('image/jpeg', 0.6);
    return data.length < 180000 ? data : null;
  } catch { return null; }
}
