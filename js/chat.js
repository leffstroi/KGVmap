import { SUPABASE_URL, FETCH_RADIUS } from './config.js';
import { state } from './state.js';
import { summary, titleOf } from './rules.js';
import { dist } from './geo.js';
import { el, toast, shrinkImage } from './ui.js';

const FN = `${SUPABASE_URL}/functions/v1/baatyr-chat`;
const ERR = {
  rate_limited: 'Слишком много вопросов подряд. Подождите минуту и спросите снова.',
  unavailable: 'ИИ сейчас не отвечает. Попробуйте через минуту.',
  not_configured: 'ИИ ещё не настроен на сервере.',
  bad_file: 'Файл не подошёл. Нужны фото (JPG, PNG), PDF до 3 МБ или текстовый файл.',
  bad_question: 'Вопрос пустой или слишком длинный.',
};

async function call(payload) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 50000);
  try {
    const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
    const d = await r.json().catch(() => ({ error: 'unavailable' }));
    if (!r.ok || d.error) throw new Error(d.error || 'unavailable');
    return d;
  } finally { clearTimeout(timer); }
}

function nearbyText() {
  const from = state.user || state.anchor;
  if (!from || !state.items) return '';
  const s = summary(state.profile, state.items, from, Math.min(state.radius, FETCH_RADIUS));
  return s.near.slice(0, 4).map((i) => `${titleOf(i)} ${Math.round(dist(from, i))} м`).join(', ');
}

function b64(buf) {
  let s = '';
  const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
}

async function readFile(f) {
  if (f.type.startsWith('image/')) {
    const d = await shrinkImage(f, 1280, 0.72);
    if (!d) throw new Error('bad_file');
    return { file: { mime: 'image/jpeg', data: d.split(',')[1] } };
  }
  if (f.type === 'application/pdf') {
    if (f.size > 3000000) throw new Error('bad_file');
    return { file: { mime: 'application/pdf', data: b64(await f.arrayBuffer()) } };
  }
  if (f.type.startsWith('text/') || /\.(txt|md|csv)$/i.test(f.name)) {
    return { docText: (await f.text()).slice(0, 12000) };
  }
  throw new Error('bad_file');
}

/* ссылки и телефоны в ответе делаем нажимаемыми, остальное остаётся текстом */
const RX = /(https?:\/\/[^\s)<>]+|\+996[\d\s()-]{8,14}\d|\b0[\d\s()-]{8,12}\d\b)/g;
function linkify(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(RX)) {
    const v = m[0].replace(/[.,;:]+$/, '');
    out.push(text.slice(last, m.index));
    out.push(v.startsWith('http')
      ? el('a', { href: v, target: '_blank', rel: 'noopener noreferrer', text: v })
      : el('a', { href: 'tel:' + v.replace(/[^\d+]/g, ''), text: v }));
    last = m.index + v.length;
  }
  out.push(text.slice(last));
  return out;
}

export function createChat(box, { topic = 'general', intro = '', suggestions = [], placeholder = 'Напишите вопрос…', files = false } = {}) {
  const history = [];
  let pending = false, attach = null;

  const log = el('div', { class: 'chat-log', role: 'log', 'aria-live': 'polite' });
  const chips = el('div', { class: 'chips' }, ...suggestions.map((q) => el('button', { class: 'chip', type: 'button', on: { click: () => send(q) } }, q)));
  const attachBox = el('div', { hidden: true });
  const input = el('textarea', { rows: '2', maxlength: '1500', placeholder, 'aria-label': 'Вопрос ИИ' });
  const sendBtn = el('button', { class: 'btn primary', type: 'submit' }, 'Спросить');
  const fileInput = files ? el('input', { type: 'file', accept: 'image/*,application/pdf,.txt,.md,.csv', hidden: true, on: { change: onFile } }) : null;
  const fileBtn = files ? el('button', { class: 'btn', type: 'button', on: { click: () => fileInput.click() } }, 'Файл') : null;
  const form = el('form', { class: 'chat-form', on: { submit: (e) => { e.preventDefault(); const t = input.value; input.value = ''; send(t); } } },
    fileBtn, input, sendBtn);
  box.replaceChildren(el('div', { class: 'chat' }, log, chips, attachBox, form, fileInput));

  function add(who, text, sources) {
    const bubble = el('span', {}, ...linkify(text));
    const good = (sources || []).filter((s) => String(s.url).startsWith('https://'));
    if (good.length) bubble.append(el('small', { class: 'src' }, 'Источники: ',
      ...good.flatMap((s, i) => [i ? ', ' : '', el('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.title })])));
    log.append(el('div', { class: `msg ${who}` }, bubble));
    log.scrollTop = log.scrollHeight;
    return bubble;
  }

  function showAttach() {
    attachBox.hidden = !attach;
    attachBox.replaceChildren(...(attach ? [el('div', { class: 'attach-chip' }, el('span', { text: `Прикреплено: ${attach.name}` }),
      el('button', { class: 'btn small', type: 'button', on: { click: () => { attach = null; showAttach(); } } }, '✕'))] : []));
  }

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { attach = { name: f.name, data: await readFile(f) }; showAttach(); }
    catch (err) { toast(ERR[err.message] || ERR.bad_file); }
  }

  async function send(text) {
    text = (text || '').trim();
    if ((!text && !attach) || pending) return;
    if (!text) text = 'Объясните простыми словами, что в этом документе и что мне делать дальше.';
    pending = true; sendBtn.disabled = true;
    add('me', attach ? `${text}\n[вложение: ${attach.name}]` : text);
    const wait = add('bot', 'Думаю…');
    const payload = { q: text, history: history.slice(-8), topic, profile: state.profile, nearby: nearbyText(), ...(attach ? attach.data : {}) };
    attach = null; showAttach();
    try {
      const d = await call(payload);
      wait.parentElement.remove();
      add('bot', d.answer, d.sources);
      history.push({ role: 'user', text }, { role: 'model', text: d.answer });
    } catch (err) {
      wait.textContent = ERR[err.message] || ERR.unavailable;
    }
    pending = false; sendBtn.disabled = false;
  }

  if (intro) add('bot', intro);
  return { send };
}

/* для голосового Баатыра: короткий вопрос без интерфейса */
const bHistory = [];
export async function askAI(text, ctx = {}) {
  const d = await call({ q: text, history: bHistory.slice(-8), topic: 'general', profile: ctx.profile, nearby: ctx.nearby || '' });
  bHistory.push({ role: 'user', text }, { role: 'model', text: d.answer });
  return d.answer;
}
