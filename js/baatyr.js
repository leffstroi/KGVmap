import { state, on } from './state.js';
import { save } from './store.js';
import { FETCH_RADIUS, RADII } from './config.js';
import { dist, where } from './geo.js';
import { PROFILES, assess, summary, plural, titleOf } from './rules.js';
import { flyToItem } from './map.js';
import { el, $ } from './ui.js';

const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;

let rec = null, wakeMode = false, speaking = false, gestured = false, pending = null, announced = false;
const ui = {};

/* ---------- вспомогательное ---------- */
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/[.,!?;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();
const fromPos = () => state.user || state.anchor;
const metres = (m) => `${m} ${plural(m, ['метр', 'метра', 'метров'])}`;

const WORDS = { пятьдесят: 50, сто: 100, двести: 200, триста: 300, четыреста: 400, пятьсот: 500, шестьсот: 600 };
function parseRadius(n) {
  const d = n.match(/(\d{2,4})\s*(м|метр)/) || n.match(/(?:радиус\w*|в)\s*(\d{2,4})\b/);
  if (d) return Math.min(1000, Math.max(20, +d[1]));
  for (const [w, v] of Object.entries(WORDS)) if (new RegExp(`(^| )${w}( |$)`).test(n)) return v;
  return null;
}

function typeFilter(n) {
  if (/лестниц|ступен|уступ|отступ/.test(n)) return ['steps', 'kerb'];
  if (/бордюр/.test(n)) return ['kerb'];
  if (/пандус/.test(n)) return ['ramp', 'brokenramp', 'noramp'];
  if (/переход|светофор|плитк/.test(n)) return ['crossing'];
  if (/лифт/.test(n)) return ['lift'];
  return null;
}

function listItems(items, from, max = 3) {
  const head = items.slice(0, max).map((i) => {
    const m = Math.round(dist(from, i));
    return `${titleOf(i)}, ${metres(m)} на ${where(from, i)}`;
  }).join('; ');
  return items.length > max ? `${head}; и ещё ${items.length - max}` : head;
}

function detectProfile(n) {
  if (!/(^| )я (на|с|не|плохо|слеп|глух|незряч)|мне трудно|профил|переключ/.test(n)) return null;
  if (/детск|с коляск/.test(n)) return 'walk';
  if (/коляск/.test(n)) return 'wheelchair';
  if (/слеп|незряч|не вижу|плохо вижу|слабовид/.test(n)) return 'blind';
  if (/глух|плохо слышу|слабослыш|не слышу/.test(n)) return 'deaf';
  if (/трудно ход|костыл|трост/.test(n)) return 'walk';
  return null;
}

/* ---------- ответы ---------- */
function notLoaded() {
  return state.loaded ? null : 'Данные карты ещё загружаются, подождите несколько секунд.';
}

function noPosNote() {
  return state.user ? '' : 'Я не знаю, где вы, поэтому считаю от центра карты. ';
}

function barrierAnswer(r, filter) {
  const wait = notLoaded();
  if (wait) return wait;
  const from = fromPos();
  const rr = Math.min(r, FETCH_RADIUS);
  const cap = r > FETCH_RADIUS ? ` Дальше ${FETCH_RADIUS} метров данных у меня нет.` : '';
  const s = summary(state.profile, state.items, from, rr);
  const who = PROFILES[state.profile].short;

  if (filter) {
    const f = s.near.filter((i) => filter.includes(i.type));
    if (!f.length) return `${noPosNote()}В радиусе ${rr} м таких мест в открытых данных нет. Данные неполные, поэтому смотрите по сторонам.${cap}`;
    const v = assess(state.profile, f[0]);
    const tail = v === 'block' ? ' Для вас это препятствие.' : v === 'warn' ? ' Для вас это сложное место.' : '';
    return `${noPosNote()}В радиусе ${rr} м нашёл: ${f.length}. ${listItems(f, from)}.${tail}${cap}`;
  }

  if (!s.block.length && !s.warn.length) {
    return `${noPosNote()}В радиусе ${rr} м в открытых данных нет препятствий для человека ${who}. Данные неполные, смотрите по сторонам.${cap}`;
  }
  let t = noPosNote();
  if (s.block.length) t += `Не пройти: ${s.block.length}. ${listItems(s.block, from)}. `;
  if (s.warn.length) t += `Сложных мест: ${s.warn.length}. ${listItems(s.warn, from, 2)}.`;
  return t + cap;
}

function passAnswer(r) {
  const wait = notLoaded();
  if (wait) return wait;
  const from = fromPos();
  const rr = Math.min(r, FETCH_RADIUS);
  const s = summary(state.profile, state.items, from, rr);
  const who = PROFILES[state.profile].short;
  if (s.block.length) return `${noPosNote()}Осторожно. В радиусе ${rr} м есть то, что не пройти человеку ${who}: ${listItems(s.block, from)}.`;
  if (s.warn.length) return `${noPosNote()}Пройти можно, но есть сложные места: ${listItems(s.warn, from)}.`;
  return `${noPosNote()}В радиусе ${rr} м в открытых данных препятствий для человека ${who} нет, можно идти. Данные неполные, смотрите по сторонам.`;
}

function nearestAnswer(filter) {
  const wait = notLoaded();
  if (wait) return wait;
  const from = fromPos();
  let pool = state.items;
  pool = filter ? pool.filter((i) => filter.includes(i.type))
    : pool.filter((i) => ['block', 'warn'].includes(assess(state.profile, i)));
  pool = pool.slice().sort((a, b) => dist(from, a) - dist(from, b));
  if (!pool.length) return 'Ближайших таких мест в загруженных данных нет.';
  const i = pool[0];
  window.Jol.setView('map');
  flyToItem(i);
  return `${noPosNote()}Ближайшее: ${listItems([i], from, 1)}. Показал на карте.`;
}

const HELP = 'Я умею рассказывать, что рядом («есть ли ступени в ста метрах»), говорить, можно ли пройти («могу ли я пройти»), искать ближайший барьер («где ближайший бордюр»), менять ваш тип ограничения («я на коляске»), задавать радиус («радиус триста метров») и открывать жалобу («хочу сообщить о барьере»). На сложные вопросы отвечает ИИ-чат во вкладке «Родителям».';

function answer(n) {
  const changed = detectProfile(n);
  if (changed) { window.Jol.setProfile(changed); }

  if (/^(стоп|тихо|замолчи|хватит)/.test(n)) { stopSpeech(); return ''; }
  if (/(выключи|отключи) (голос|озвучку)/.test(n)) { setVoice(false); return 'Голос выключен. Теперь я отвечаю только текстом.'; }
  if (/что (ты )?умеешь|помощь|помоги мне|как пользоваться/.test(n)) return HELP;

  if (/открой|покажи|перейди|вернись/.test(n)) {
    if (/родител/.test(n)) { window.Jol.setView('parents'); return 'Открыл раздел для родителей.'; }
    if (/раздел|видео/.test(n)) { window.Jol.setView('guide'); return 'Открыл разделы.'; }
    if (/\bкарту\b/.test(n)) { window.Jol.setView('map'); return 'Вернулся к карте.'; }
  }

  if (/жалоб|сообщить|пожаловаться|сообщи о/.test(n)) {
    window.Jol.setView('map');
    $('#btn-report').click();
    return 'Открыл форму. Выберите, что случилось, и отправьте.';
  }

  if (/где я|мое местоположение|мои координаты/.test(n)) {
    return state.user
      ? `Геолокация работает, точность около ${Math.round(state.user.acc || 0)} метров. Отметок рядом на карте: ${state.items.length}.`
      : 'Геолокация не включена. Разрешите доступ в настройках браузера и нажмите кнопку «◎» на карте.';
  }

  if (/радиус/.test(n)) {
    const r = parseRadius(n);
    if (!r) return 'Назовите радиус: 100, 300 или 500 метров.';
    const best = RADII.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
    window.Jol.setRadius(best);
    return `Радиус поиска ${metres(best)}.`;
  }

  const r = parseRadius(n) || state.radius;

  if (/ближайш/.test(n)) return nearestAnswer(typeFilter(n));
  if (/пройд|проед|пройти|проехать|можно ли|могу ли|смогу ли/.test(n)) return passAnswer(r);
  if (/есть ли|что рядом|что вокруг|барьер|препятств|лестниц|ступен|уступ|отступ|бордюр|пандус|переход|лифт|рядом|вблизи|около|поблизости/.test(n)) {
    return barrierAnswer(r, typeFilter(n));
  }
  if (/привет|здравств|салам|добрый/.test(n)) return 'Здравствуйте! Спросите, что рядом, или скажите «помощь».';
  if (changed) return `Хорошо, учитываю: ${PROFILES[changed].label.toLowerCase()}.`;
  return null;
}

/* ---------- чат ---------- */
function log(who, text) {
  if (!text) return;
  ui.log.append(el('div', { class: `msg ${who}` }, el('span', { text })));
  ui.log.scrollTop = ui.log.scrollHeight;
}

function say(text, { silent = false } = {}) {
  if (!text) return;
  log('bot', text);
  if (!silent) speak(text);
}

async function handle(raw) {
  const t = raw.trim();
  if (!t) return;
  log('me', t);
  openPanel(true);
  const a = answer(norm(t));
  if (a != null) { say(a); return; }
  if (window.Jol && typeof window.Jol.askAI === 'function') {
    setStatus('думаю…');
    try { say(await window.Jol.askAI(t, context())); }
    catch { say('Не получилось спросить ИИ. Попробуйте ещё раз или скажите «помощь».'); }
    setStatus();
    return;
  }
  say('Пока я отвечаю на вопросы о барьерах рядом. Скажите «помощь», чтобы узнать, что я умею.');
}

function context() {
  const from = fromPos();
  const s = summary(state.profile, state.items, from, Math.min(state.radius, FETCH_RADIUS));
  return { profile: state.profile, radius: state.radius, nearby: listItems(s.near, from, 5) };
}

/* ---------- голос ---------- */
function speak(text) {
  if (!state.voice || !synth) return;
  if (!gestured) { pending = text; return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ru-RU';
  u.rate = 0.95;
  const v = synth.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('ru'));
  if (v) u.voice = v;
  u.onstart = () => { speaking = true; pauseRec(); };
  u.onend = u.onerror = () => { speaking = false; resumeRec(); };
  synth.speak(u);
}

function stopSpeech() { if (synth) synth.cancel(); speaking = false; resumeRec(); }

function stopRec() {
  if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} }
}
function pauseRec() { if (rec && wakeMode) stopRec(); }
function resumeRec() { if (wakeMode && !rec && !speaking) setTimeout(() => { if (wakeMode && !rec && !speaking) startWake(); }, 400); }

function newRec(continuous) {
  const r = new SR();
  r.lang = 'ru-RU';
  r.continuous = continuous;
  r.interimResults = false;
  r.maxAlternatives = 1;
  return r;
}

function onMicError(e) {
  if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
    wakeMode = false;
    say('Нет доступа к микрофону. Разрешите его в настройках браузера или пишите мне в чат.', { silent: true });
    refreshUI();
  } else if (e.error === 'no-speech') {
    say('Я ничего не услышал.', { silent: true });
  }
}

function listenOnce() {
  if (!SR) { say('Этот браузер не умеет слушать голос. Откройте сайт в Chrome или Safari или пишите в чат.', { silent: true }); return; }
  gestured = true;
  if (synth) synth.cancel();
  stopRec();
  const r = newRec(false);
  rec = r;
  r.onresult = (e) => handle(e.results[0][0].transcript);
  r.onerror = onMicError;
  r.onend = () => { if (rec === r) rec = null; setStatus(); resumeRec(); };
  try { r.start(); setStatus('слушаю…'); } catch {}
}

function startWake() {
  if (!SR) return;
  stopRec();
  const r = newRec(true);
  rec = r;
  r.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) fromWake(e.results[i][0].transcript);
    }
  };
  r.onerror = onMicError;
  r.onend = () => { if (rec === r) rec = null; if (wakeMode && !speaking) resumeRec(); };
  try { r.start(); setStatus('жду «Баатыр»'); } catch {}
}

function fromWake(text) {
  const n = norm(text);
  if (!/ба+[тд][ыи]р/.test(n)) return;
  const cmd = n.replace(/(эй|привет|слушай|ну)?\s*ба+[тд][ыи]р/, '').trim();
  if (!cmd) { openPanel(true); say('Слушаю вас.'); return; }
  handle(cmd);
}

function setWake(v) {
  if (v && !SR) { say('Этот браузер не умеет слушать голос. Откройте сайт в Chrome или Safari.', { silent: true }); return; }
  wakeMode = v;
  gestured = true;
  if (v) startWake(); else { stopRec(); setStatus(); }
  refreshUI();
}

function setVoice(v) {
  state.voice = v;
  save('voice', v);
  if (!v) { stopSpeech(); wakeMode = false; stopRec(); }
  refreshUI();
}

/* ---------- интерфейс ---------- */
function setStatus(t) { ui.status.textContent = t || 'готов'; }

function refreshUI() {
  ui.voiceBtn.textContent = state.voice ? 'Выключить голос' : 'Включить голос';
  ui.voiceBtn.setAttribute('aria-pressed', String(state.voice));
  ui.mic.hidden = !state.voice;
  ui.wakeBtn.hidden = !state.voice;
  ui.wakeBtn.textContent = wakeMode ? 'Не слушать «Эй, Баатыр»' : 'Слушать «Эй, Баатыр»';
  ui.hint.textContent = state.voice ? '' : 'Голос выключен: общаемся текстом.';
}

function openPanel(open) {
  ui.panel.hidden = !open;
  ui.btn.setAttribute('aria-expanded', String(open));
}

function build() {
  const root = $('#baatyr-root');
  ui.btn = el('button', { class: 'baatyr-btn', type: 'button', 'aria-label': 'Помощник Баатыр', 'aria-expanded': 'false', on: { click: () => openPanel(ui.panel.hidden) } }, 'Б');
  ui.status = el('span', { class: 'tag info', text: 'готов' });
  ui.voiceBtn = el('button', { class: 'btn small', type: 'button', on: { click: () => setVoice(!state.voice) } });
  ui.wakeBtn = el('button', { class: 'btn small', type: 'button', on: { click: () => setWake(!wakeMode) } });
  ui.hint = el('p', { class: 'bt-hint' });
  ui.log = el('div', { class: 'bt-log', role: 'log', 'aria-live': 'polite' });
  ui.input = el('input', { type: 'text', placeholder: 'Напишите вопрос…', 'aria-label': 'Вопрос Баатыру', autocomplete: 'off', maxlength: '200' });
  ui.mic = el('button', { class: 'btn small primary', type: 'button', on: { click: listenOnce } }, 'Говорить');
  const form = el('form', { class: 'bt-form', on: { submit: (e) => { e.preventDefault(); const t = ui.input.value; ui.input.value = ''; handle(t); } } },
    ui.input, el('button', { class: 'btn small', type: 'submit', 'aria-label': 'Отправить' }, '→'), ui.mic);
  const chips = el('div', { class: 'bt-chips' },
    ...['Что рядом?', 'Могу ли я пройти?', 'Где ближайший барьер?'].map((q) =>
      el('button', { class: 'chip', type: 'button', on: { click: () => handle(q) } }, q)));
  ui.panel = el('section', { class: 'baatyr-panel', hidden: true, 'aria-label': 'Помощник Баатыр' },
    el('header', {}, el('b', { text: 'Баатыр' }), ui.status,
      el('button', { class: 'btn small', type: 'button', 'aria-label': 'Закрыть', on: { click: () => openPanel(false) } }, '✕')),
    el('div', { class: 'bt-tools' }, ui.voiceBtn, ui.wakeBtn), ui.hint, chips, ui.log, form);
  root.append(ui.btn, ui.panel);
  refreshUI();
}

/* ---------- запуск ---------- */
const unlock = () => {
  gestured = true;
  if (pending) { const p = pending; pending = null; speak(p); }
};
addEventListener('pointerdown', unlock, { capture: true, once: true });
addEventListener('keydown', unlock, { capture: true, once: true });

build();

on('welcome', () => {
  refreshUI();
  const first = !localStorage.getItem('jol:greeted');
  save('greeted', true);
  if (first) {
    openPanel(true);
    say('Здравствуйте! Я Баатыр, помощник по доступной среде Бишкека. Я смотрю на карту и ваше местоположение и подсказываю, где рядом ступени, бордюры и другие препятствия. Нажмите «Говорить» и спросите, например: есть ли рядом ступени в ста метрах?');
  } else {
    say('С возвращением. Я Баатыр, на связи.');
  }
});

/* один раз сам рассказываю, что рядом, когда определил местоположение и загрузил данные */
on('items', () => {
  if (announced || !state.user || !state.loaded) return;
  announced = true;
  setTimeout(() => say('Я определил, где вы. ' + barrierAnswer(state.radius, null)), 600);
});
