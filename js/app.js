import './baatyr.js';
import { BISHKEK, RADII, FETCH_RADIUS } from './config.js';
import { save, getReports, addReport, removeReport, canReport, noteReport } from './store.js';
import { state, emit } from './state.js';
import { watch, dist } from './geo.js';
import { fetchBarriers } from './osm.js';
import { PROFILES, checkPath, summary, titleOf, plural, VERDICT_WORD } from './rules.js';
import * as M from './map.js';
import * as UI from './ui.js';
import { $ } from './ui.js';

state.anchor = { lat: BISHKEK.lat, lon: BISHKEK.lon };
let lastFetch = null, fetching = false, followMe = true, stopWatch = null, firstFix = true, report;

/* ---------- данные ---------- */
const reportItems = () => getReports().map((r) => ({ ...r, src: 'user', name: '' }));
const visible = () => state.items
  .filter((i) => dist(state.anchor, i) <= state.radius)
  .sort((a, b) => dist(state.anchor, a) - dist(state.anchor, b));

function render() {
  state.items = [...state.osm, ...reportItems()];
  M.drawItems(state.items, state.profile, select);
  UI.renderList(visible(), state, select);
  UI.setProfileLabel(state.profile);
  UI.renderRadii(state.radius, setRadius);
  emit('items');
}

async function loadAround(center, force = false) {
  if (fetching) return;
  if (!force && lastFetch && dist(lastFetch, center) < 80) return;
  fetching = true;
  UI.setStatus('Ищу барьеры вокруг…');
  try {
    state.osm = await fetchBarriers(center.lat, center.lon, FETCH_RADIUS);
    lastFetch = { ...center };
    UI.setStatus(`Данные OpenStreetMap: ${state.osm.length}. Ваши жалобы: ${getReports().length}.`);
  } catch {
    UI.setStatus('Не получилось загрузить OpenStreetMap. Показаны только ваши жалобы.');
    UI.toast('Нет связи с OpenStreetMap. Попробуйте позже.');
  } finally {
    fetching = false;
    state.loaded = true;
    render();
  }
}

/* ---------- действия ---------- */
function setRadius(r) {
  state.radius = r;
  save('radius', r);
  render();
  emit('radius');
}

function setProfile(p) {
  state.profile = p;
  save('profile', p);
  render();
  emit('profile');
}

function select(item) {
  UI.openDetail(item, state, {
    onFly: (i) => { setView('map'); M.flyToItem(i); },
    onPath: (i) => {
      const from = state.user || state.anchor;
      const r = checkPath(state.profile, from, i, state.items);
      const ppl = PROFILES[state.profile].short;
      let text = `До места ${r.len} м по прямой. `;
      if (r.level === 'block') text += `По дороге есть то, что мешает человеку ${ppl}: ${r.block.map(titleOf).join(', ')}.`;
      else if (r.level === 'warn') text += `Пройти можно, но есть сложные места: ${r.warn.map(titleOf).join(', ')}.`;
      else text += 'В открытых данных на прямом пути препятствий нет. Всё равно смотрите по сторонам: данные неполные.';
      return { ...r, text };
    },
    onDelete: (i) => { removeReport(i.id); render(); UI.toast('Жалоба удалена.'); },
  });
}

function setView(v) {
  state.view = v;
  for (const id of ['map', 'guide', 'parents']) {
    $(`#view-${id}`).hidden = id !== v;
    $(`#tab-${id}`).setAttribute('aria-selected', String(id === v));
  }
  if (v === 'map') M.invalidate();
  emit('view', v);
}

/* ---------- геолокация ---------- */
function startLocating() {
  if (stopWatch) stopWatch();
  stopWatch = watch(
    (pos) => {
      state.user = pos;
      M.setUser(pos);
      emit('position', pos);
      if (firstFix) { firstFix = false; M.centerOn(pos); }
      if (followMe) {
        if (dist(state.anchor, pos) > 30 || !lastFetch) state.anchor = { lat: pos.lat, lon: pos.lon };
        loadAround(state.anchor);
        render();
      }
    },
    (err) => {
      UI.toast(err.code === 1
        ? 'Доступ к геолокации закрыт. Показываю центр Бишкека. Разрешите доступ в настройках браузера.'
        : 'Не удалось определить местоположение. Показываю центр Бишкека.');
      loadAround(state.anchor);
    }
  );
}

/* ---------- жалобы ---------- */
function startPick() {
  setView('map');
  $('#view-map').classList.add('pick-mode');
  $('#pickbar').hidden = false;
  const sheet = $('#sheet');
  const wasCollapsed = sheet.classList.contains('collapsed');
  sheet.classList.add('collapsed');

  const finish = () => {
    M.setPickMode(null);
    $('#view-map').classList.remove('pick-mode');
    $('#pickbar').hidden = true;
    sheet.classList.toggle('collapsed', wasCollapsed);
  };

  M.setPickMode((point) => {
    finish();
    report.open(point, 'точка, выбранная на карте');
  });

  $('#pick-cancel').onclick = () => {
    finish();
    report.open();
  };
}

function submitReport(d) {
  if (!d.loc) { UI.toast('Сначала выберите место.'); return false; }
  const lim = canReport();
  if (!lim.ok) {
    UI.toast(lim.daily ? 'На сегодня достаточно жалоб, возвращайтесь завтра.' : `Подождите ${lim.wait} с перед следующей жалобой.`);
    return false;
  }
  addReport({
    id: 'rep-' + Date.now(),
    type: d.type,
    text: d.text.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 300),
    photo: d.photo,
    lat: d.loc.lat, lon: d.loc.lon,
    t: Date.now(),
  });
  noteReport();
  render();
  UI.toast('Спасибо! Жалоба сохранена на вашем телефоне.');
  return true;
}

/* ---------- запуск ---------- */
function boot() {
  M.initMap('map', {
    onMoveEnd: (c) => {
      const far = lastFetch && dist(lastFetch, { lat: c.lat, lon: c.lng }) > 500;
      $('#btn-here').hidden = !far;
    },
  });

  report = UI.initReport({
    onPick: startPick,
    onMe: (d) => {
      if (!state.user) { UI.toast('Ваше местоположение пока неизвестно.'); return; }
      report.open({ lat: state.user.lat, lon: state.user.lon }, 'ваша позиция');
    },
    onSubmit: submitReport,
  });

  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $('#sheet-handle').addEventListener('click', () => {
    const s = $('#sheet'); s.classList.toggle('collapsed');
    $('#sheet-handle').setAttribute('aria-expanded', String(!s.classList.contains('collapsed')));
  });
  $('#btn-locate').addEventListener('click', () => {
    followMe = true;
    if (state.user) { M.centerOn(state.user); state.anchor = { lat: state.user.lat, lon: state.user.lon }; render(); }
    else { UI.toast('Ищу вас…'); startLocating(); }
  });
  $('#btn-here').addEventListener('click', () => {
    followMe = false;
    state.anchor = M.getCenter();
    $('#btn-here').hidden = true;
    loadAround(state.anchor, true);
  });
  $('#btn-report').addEventListener('click', () => {
    const loc = state.user ? { lat: state.user.lat, lon: state.user.lon } : null;
    report.open(loc, 'ваша позиция');
  });
  $('#btn-profile').addEventListener('click', () => {
    UI.profileButtons($('#profile-choices'), state.profile, (p) => { setProfile(p); $('#dlg-profile').close(); });
    $('#dlg-profile').showModal();
  });
  $('#profile-close').addEventListener('click', () => $('#dlg-profile').close());

  render();

  const welcome = $('#dlg-welcome');
  const done = (voice) => {
    state.voice = voice; save('voice', voice); save('welcomed', true);
    welcome.close();
    startLocating();
    emit('welcome', { voice });
  };
  if (localStorage.getItem('jol:welcomed')) {
    startLocating();
    emit('welcome', { voice: state.voice });
  } else {
    const pick = (p) => { setProfile(p); UI.profileButtons($('#welcome-profiles'), p, pick); };
    UI.profileButtons($('#welcome-profiles'), state.profile, pick);
    welcome.addEventListener('cancel', (e) => e.preventDefault());
    $('#welcome-voice').addEventListener('click', () => done(true));
    $('#welcome-silent').addEventListener('click', () => done(false));
    welcome.showModal();
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

window.Jol = { state, setView, setProfile, setRadius, select, summary, checkPath };
boot();
