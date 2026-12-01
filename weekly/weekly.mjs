import { checkRoute, createPuzzle, dayKey, parsePuzzleId } from '../src/puzzle.mjs';

const byId = id => document.getElementById(id);
const params = new URLSearchParams(window.location.search);
const requestedWeek = params.get('week');
const publicWeekly = document.querySelector('link[rel=canonical]').href;
const completionPrefix = 'ridge-relay:v1:completed:';
const locales = {
  en: {
    tag: 'en', dateTag: 'en-GB', name: 'English',
    play: 'Play puzzle', today: 'Play today', locked: 'Opens at 00:00 UTC', solved: 'Solved · replay',
    invalid: 'That week is unavailable. This week is shown instead.', copied: 'Week link copied.',
    progress: count => `${count} of 7 solved in this browser`,
  },
  zh: {
    tag: 'zh-CN', dateTag: 'zh-CN', name: '中文', pageTitle: '山脊接力 · 每周挑战',
    skip: '跳到每周挑战', brand: '山脊接力', daily: '每日谜题', title: '每周挑战',
    intro: '挑战同一周的七道路线谜题。每道题在当天协调世界时（UTC）零点开放。',
    languageNav: '游戏和语言', weekNav: '选择一周', previous: '上一周', next: '下一周',
    copy: '复制本周链接', current: '回到本周', manual: '选择并复制每周链接', source: 'GitHub 源码',
    play: '开始挑战', today: '挑战今日谜题', locked: '当天 UTC 零点开放', solved: '已通关 · 重玩',
    invalid: '无法打开所选周，已显示本周谜题。', copied: '已复制每周挑战链接。',
    progress: count => `此浏览器已完成 ${count}／7 题`,
  },
  es: {
    tag: 'es', dateTag: 'es', name: 'Español', pageTitle: 'Ridge Relay · Reto semanal',
    skip: 'Ir al reto semanal', brand: 'RIDGE RELAY', daily: 'Juego diario', title: 'Reto semanal',
    intro: 'Resuelve siete retos de rutas de la misma semana. Cada día se abre un tablero a las 00:00 UTC.',
    languageNav: 'Juego e idioma', weekNav: 'Elige una semana', previous: 'Semana anterior', next: 'Semana siguiente',
    copy: 'Copiar enlace de la semana', current: 'Esta semana', manual: 'Selecciona y copia el enlace de la semana',
    source: 'Código fuente en GitHub', play: 'Jugar el reto', today: 'Jugar el reto de hoy',
    locked: 'Se abre a las 00:00 UTC', solved: 'Resuelto · Volver a jugar',
    invalid: 'Esa semana no está disponible. Se muestra la semana actual.', copied: 'Enlace de la semana copiado.',
    progress: count => `Has resuelto ${count} de 7 retos en este navegador`,
  },
};
const requestedLanguage = params.get('lang');
const language = Object.hasOwn(locales, requestedLanguage) ? requestedLanguage : 'en';
const copy = locales[language];
const languageTargets = Object.keys(locales).filter(locale => locale !== language);
const languageLinks = ['language-link', 'alternate-language-link'];
const fullDate = new Intl.DateTimeFormat(copy.dateTag, { dateStyle: 'long', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat(copy.dateTag, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekDay = new Intl.DateTimeFormat(copy.dateTag, { weekday: 'short', timeZone: 'UTC' });

function dateFor(day) {
  return new Date(`${day}T00:00:00Z`);
}

function shiftDay(day, delta) {
  const date = dateFor(day);
  date.setUTCDate(date.getUTCDate() + delta);
  return parsePuzzleId(date.toISOString().split('T')[0]);
}

function isWeekStart(day) {
  return day !== 'practice' && Boolean(parsePuzzleId(day)) && dateFor(day).getUTCDay() === 1;
}

function buildUrl(base, locale, key, value) {
  const url = new URL(base, window.location.href);
  url.search = '';
  url.hash = '';
  if (value) url.searchParams.set(key, value);
  if (locale !== 'en') url.searchParams.set('lang', locale);
  return url.href;
}

function isSolved(day) {
  try {
    if (localStorage.getItem(completionPrefix + day) === '1') return true;
    const saved = JSON.parse(localStorage.getItem('ridge-relay:v1:' + day));
    return saved?.solved === true && Number.isSafeInteger(saved.checks) && saved.checks > 0
      && Array.isArray(saved.route) && checkRoute(createPuzzle(day), saved.route).valid;
  } catch {
    return false;
  }
}

function textElement(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function buildDay(day, today, solved) {
  const ready = day <= today;
  const date = dateFor(day);
  const row = document.createElement('li');
  row.className = 'week-day';
  const item = document.createElement(ready ? 'a' : 'div');
  if (ready) item.href = buildUrl('../', language, 'day', day);
  if (day === today) item.setAttribute('aria-current', 'date');
  const time = textElement('time', '', shortDate.format(date));
  time.dateTime = day;
  const state = solved ? copy.solved : ready ? (day === today ? copy.today : copy.play) : copy.locked;
  item.append(textElement('span', 'week-weekday', weekDay.format(date)), time,
    textElement('span', solved ? 'week-state solved' : 'week-state', state));
  row.append(item);
  return row;
}

function setWeekLink(id, week, locale = language) {
  const link = byId(id);
  link.hidden = !week;
  if (week) link.href = buildUrl('./', locale, 'week', week);
  else link.removeAttribute('href');
}

let activeWeek;
let refresh;
function render() {
  const today = dayKey();
  const currentWeek = shiftDay(today, -((dateFor(today).getUTCDay() + 6) % 7));
  const validRequest = isWeekStart(requestedWeek) && requestedWeek <= currentWeek;
  const week = validRequest ? requestedWeek : currentWeek;
  const days = Array.from({ length: 7 }, (_, offset) => shiftDay(week, offset));
  const solved = days.map(day => day <= today && isSolved(day));
  if (activeWeek !== week) {
    byId('share-status').textContent = '';
    byId('share-fallback').hidden = true;
    activeWeek = week;
  }
  const notice = byId('notice');
  notice.hidden = requestedWeek === null || validRequest;
  notice.textContent = notice.hidden ? '' : copy.invalid;
  byId('week-title').textContent = `${fullDate.format(dateFor(week))} – ${fullDate.format(dateFor(days[6]))} UTC`;
  byId('week-progress').textContent = copy.progress(solved.filter(Boolean).length);
  byId('week-days').replaceChildren(...days.map((day, index) => buildDay(day, today, solved[index])));
  setWeekLink('previous-week', shiftDay(week, -7));
  setWeekLink('next-week', week < currentWeek ? shiftDay(week, 7) : null);
  for (const [index, id] of languageLinks.entries()) setWeekLink(id, week, languageTargets[index]);
  const currentLink = byId('current-week');
  currentLink.hidden = week === currentWeek;
  currentLink.href = buildUrl('./', language);
  byId('week-panel').hidden = false;

  window.clearTimeout(refresh);
  const nextDay = dateFor(shiftDay(today, 1));
  if (Number.isFinite(nextDay.getTime())) refresh = window.setTimeout(render, Math.max(1, nextDay - Date.now()));
}

if (language !== 'en') {
  document.documentElement.lang = copy.tag;
  document.title = copy.pageTitle;
  byId('chinese-intro').hidden = true;
  for (const node of document.querySelectorAll('[data-copy]')) node.textContent = copy[node.dataset.copy];
  for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', copy[node.dataset.label]);
  for (const id of ['home-link', 'daily-link']) byId(id).href = buildUrl('../', language);
}
for (const [index, id] of languageLinks.entries()) {
  const switcher = byId(id);
  const target = locales[languageTargets[index]];
  switcher.textContent = target.name;
  switcher.lang = target.tag;
  switcher.hreflang = target.tag;
}

byId('copy-week').addEventListener('click', async () => {
  const week = activeWeek;
  const url = buildUrl(publicWeekly, language, 'week', week);
  const status = byId('share-status');
  const fallback = byId('share-fallback');
  status.textContent = '';
  fallback.hidden = true;
  try {
    await navigator.clipboard.writeText(url);
    if (week === activeWeek) status.textContent = copy.copied;
  } catch {
    if (week !== activeWeek) return;
    const input = byId('share-text');
    input.value = url;
    fallback.hidden = false;
    input.focus();
    input.select();
  }
});

window.addEventListener('pageshow', event => { if (event.persisted) render(); });
window.addEventListener('storage', event => {
  if (event.key === null || event.key.startsWith(completionPrefix)) render();
});
render();
