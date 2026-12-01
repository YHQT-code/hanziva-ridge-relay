import { SIZE, checkRoute, createPuzzle, dayKey, parsePuzzleId } from './puzzle.mjs';
import { createResultCard } from './card.mjs';
import { chineseLabels, localeCopy, spanishLabels } from './locale.mjs';

const rowNames = 'ABCDEF';
const publicPuzzle = 'https://yhqt-code.github.io/hanziva-ridge-relay/';
const completionPrefix = 'ridge-relay:v1:completed:';
const archiveDays = 14;
const byId = id => document.getElementById(id);
const terrain = byId('terrain');
const challengeShare = byId('challenge-share');
const resultShare = byId('signal-panel');
const nativeChallengeButton = byId('native-challenge');
const nativeResultButton = byId('native-result');
const shareAttempts = new WeakMap();
const embedded = new URL(window.location.href).searchParams.get('embed') === '1';
const staticText = [...document.querySelectorAll('[data-copy]')].map(node => [node, node.textContent]);
const staticLabels = [...document.querySelectorAll('[data-label]')].map(node => [node, node.getAttribute('aria-label')]);
const translatedLabels = { zh: chineseLabels, es: spanishLabels };
const languageLinks = ['language-link', 'alternate-language-link'].map(byId).filter(Boolean);

if (embedded) {
  document.documentElement.setAttribute('data-embed', '');
  byId('challenge').hidden = true;
  challengeShare.hidden = true;
  byId('rule-details').open = false;
  byId('rule-details').parentElement.setAttribute('aria-labelledby', 'rules-summary');
}

let puzzle;
let fixed;
let tiles;
let route;
let checks;
let solved;
let cursor;
let language;
let copy = localeCopy.en;
let dateLabel;

function setLanguage(nextLanguage) {
  if (nextLanguage === language) return false;
  language = nextLanguage;
  copy = localeCopy[language];
  const labels = translatedLabels[language];
  document.documentElement.lang = copy.tag;
  dateLabel = new Intl.DateTimeFormat(copy.dateTag, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  for (const [node, english] of staticText) {
    node.textContent = labels?.[node.dataset.copy] ?? english;
  }
  for (const [node, english] of staticLabels) {
    const label = labels?.[node.dataset.label] ?? english;
    node.setAttribute('aria-label', label);
    if (node.hasAttribute('title')) node.title = label;
  }
  return true;
}

function element(tag, classes, text) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (text) node.textContent = text;
  return node;
}

function progressKey(id) {
  return `ridge-relay:v1:${id}`;
}

function markCompleted(id) {
  if (id === 'practice') return;
  try {
    localStorage.setItem(completionPrefix + id, '1');
  } catch {
    // Completion history is optional when browser storage is unavailable.
  }
}

function wasCompleted(id) {
  if (puzzle.id === id && solved) return true;
  try {
    if (localStorage.getItem(completionPrefix + id) === '1') return true;
    const saved = JSON.parse(localStorage.getItem(progressKey(id)));
    return saved?.solved === true && Number.isSafeInteger(saved.checks) && saved.checks > 0 &&
      Array.isArray(saved.route) && checkRoute(createPuzzle(id), saved.route).valid;
  } catch {
    return false;
  }
}

function newRoute() {
  return Array.from({ length: SIZE }, (_, col) => fixed.get(col) ?? null);
}

function restore() {
  route = newRoute();
  checks = 0;
  solved = false;
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey(puzzle.id)));
    if (!Array.isArray(saved?.route) || saved.route.length !== SIZE) return;
    if (!saved.route.every((row, col) => {
      if (fixed.has(col)) return row === fixed.get(col);
      return row === null || (Number.isInteger(row) && row >= 0 && row < SIZE && !puzzle.blocked[row][col]);
    })) return;
    route = saved.route;
    checks = Number.isSafeInteger(saved.checks) && saved.checks >= 0 ? saved.checks : 0;
    solved = checks > 0 && saved.solved === true && checkRoute(puzzle, route).valid;
    if (solved) markCompleted(puzzle.id);
  } catch {
    // Play can continue without browser storage.
  }
}

function persist() {
  try {
    localStorage.setItem(progressKey(puzzle.id), JSON.stringify({ route, checks, solved }));
  } catch {
    // An unavailable browser store should not interrupt a game.
  }
}

function tileKind(row, col) {
  if (puzzle.blocked[row][col]) return 'rock';
  if (fixed.get(col) !== row) return null;
  if (col === 0) return 'base';
  if (col === SIZE - 1) return 'finish';
  return 'tower';
}

function createTile(row, col) {
  const kind = tileKind(row, col);
  const tile = element('button', 'tile');
  tile.type = 'button';
  tile.dataset.row = row;
  tile.dataset.col = col;
  tile.dataset.coordinate = `${rowNames[row]}${col + 1}`;
  tile.disabled = fixed.has(col) || kind === 'rock';
  tile.tabIndex = -1;
  if (kind) tile.classList.add(kind === 'rock' ? 'rock' : 'fixed');
  if (!tile.disabled) tile.setAttribute('aria-pressed', 'false');

  const mark = element('span', 'tile-mark');
  mark.setAttribute('aria-hidden', 'true');
  tile.append(mark);
  return { tile, mark, kind, row, col };
}

function renderBoard() {
  tiles = [];
  const fragment = document.createDocumentFragment();
  for (let row = 0; row < SIZE; row += 1) {
    const thisRow = [];
    for (let col = 0; col < SIZE; col += 1) {
      const entry = createTile(row, col);
      fragment.append(entry.tile);
      thisRow.push(entry);
    }
    tiles.push(thisRow);
  }
  terrain.replaceChildren(fragment);
  cursor = tiles.flat().find(entry => !entry.tile.disabled);
  if (cursor) cursor.tile.tabIndex = 0;

  byId('columns').replaceChildren(...Array.from({ length: SIZE }, (_, col) => element('span', 'column-label', String(col + 1))));
  byId('rows').replaceChildren(...Array.from(rowNames, row => element('span', 'row-label', row)));
  byId('quotas').replaceChildren(...Array.from({ length: SIZE }, () => element('span', 'quota')));
}

function renderRoute() {
  const { rowCounts } = checkRoute(puzzle, route);
  let placed = 0;
  const invalidColumns = new Set();
  const segments = [];
  for (let col = 0; col < SIZE; col += 1) {
    const row = route[col];
    const next = route[col + 1];
    if (row === null) continue;
    placed += 1;
    if (next === null || next === undefined) continue;
    const rise = next - row;
    const segment = element('span', 'route-line');
    segment.style.left = `${(col + 0.5) * 100 / SIZE}%`;
    segment.style.top = `${(row + 0.5) * 100 / SIZE}%`;
    segment.style.width = `${Math.hypot(1, rise) * 100 / SIZE}%`;
    segment.style.setProperty('--angle', `${Math.atan2(rise, 1) * 180 / Math.PI}deg`);
    if (Math.abs(rise) > 1) {
      segment.classList.add('is-broken');
      invalidColumns.add(col);
      invalidColumns.add(col + 1);
    }
    segments.push(segment);
  }
  byId('route-lines').replaceChildren(...segments);
  byId('board-progress').textContent = copy.progress(placed, SIZE);

  const quotas = byId('quotas').children;
  for (const [row, entries] of tiles.entries()) {
    const current = rowCounts[row];
    const target = puzzle.quotas[row];
    const quota = quotas[row];
    quota.textContent = `${current}/${target}`;
    quota.setAttribute('aria-label', copy.rowLabel(rowNames[row], current, target));
    quota.classList.toggle('is-met', current === target);
    quota.classList.toggle('is-over', current > target);

    for (const { tile, mark, kind, col } of entries) {
      const selected = route[col] === row;
      tile.classList.toggle('selected', selected);
      tile.classList.toggle('invalid', selected && invalidColumns.has(col));
      if (!tile.disabled) tile.setAttribute('aria-pressed', String(selected));
      const name = copy.landmarks[kind] ?? (tile.disabled ? copy.locked : copy.choose);
      tile.setAttribute('aria-label', copy.tileLabel(tile.dataset.coordinate, name, current, target));
      mark.className = 'tile-mark';
      if (kind || selected) mark.classList.add(`mark-${kind ?? 'selected'}`);
      mark.hidden = !(kind || selected);
    }
  }
}

function feedback(message, tone = '', issues = []) {
  const panel = byId('feedback');
  panel.hidden = !message;
  panel.className = `feedback${tone ? ` is-${tone}` : ''}`;
  panel.replaceChildren();
  if (!message) return;
  panel.append(element('p', '', message));
  if (issues.length) {
    const list = element('ul');
    list.append(...issues.map(issue => element('li', '', issue)));
    panel.append(list);
  }
}

function renderResult() {
  resultShare.hidden = !solved;
  clearShare(resultShare);
  nativeResultButton.hidden = !solved || !canShareNative(shareData(copy.result(checks)));
  if (solved) {
    byId('result-summary').textContent = copy.result(checks);
    feedback(copy.victory, 'success');
  }
}

function selectTile(tile) {
  if (tile.disabled) return;
  const row = Number(tile.dataset.row);
  const col = Number(tile.dataset.col);
  route[col] = route[col] === row ? null : row;
  solved = false;
  feedback('');
  renderRoute();
  renderResult();
  persist();
}

function focusTile(entry) {
  if (cursor) cursor.tile.tabIndex = -1;
  cursor = entry;
  cursor.tile.tabIndex = 0;
  cursor.tile.focus();
}

function arrowTarget(row, col, key) {
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const step = key === 'ArrowUp' ? -1 : 1;
    for (let candidate = row + step; candidate >= 0 && candidate < SIZE; candidate += step) {
      if (!tiles[candidate][col].tile.disabled) return tiles[candidate][col];
    }
  } else {
    const step = key === 'ArrowLeft' ? -1 : 1;
    for (let candidate = col + step; candidate >= 0 && candidate < SIZE; candidate += step) {
      const options = tiles.map(entries => entries[candidate]).filter(entry => !entry.tile.disabled);
      if (options.length) {
        options.sort((first, second) => Math.abs(first.row - row) - Math.abs(second.row - row));
        return options[0];
      }
    }
  }
  return null;
}

function urlFor(id, source, targetLanguage = language) {
  const url = new URL(source ?? window.location.href);
  url.search = '';
  url.hash = '';
  if (source === undefined && embedded) url.searchParams.set('embed', '1');
  if (id) url.searchParams.set('day', id);
  if (targetLanguage !== 'en') url.searchParams.set('lang', targetLanguage);
  return url;
}

function dateFor(id) {
  return new Date(`${id}T00:00:00Z`);
}

function shiftDay(id, offset) {
  const date = dateFor(id);
  date.setUTCDate(date.getUTCDate() + offset);
  return parsePuzzleId(date.toISOString().slice(0, 10));
}

function renderDayNavigation(id, today) {
  const practice = id === 'practice';
  const previous = practice ? null : shiftDay(id, -1);
  const next = !practice && id < today ? shiftDay(id, 1) : null;
  byId('date-controls').toggleAttribute('data-practice', practice);
  for (const [controlId, day] of [['previous-day', previous], ['next-day', next]]) {
    const link = byId(controlId);
    link.hidden = !day;
    if (day) link.href = urlFor(day).href;
    else link.removeAttribute('href');
  }
}

function renderArchive(today) {
  const days = [];
  const completed = new Map();
  const isComplete = id => {
    if (!completed.has(id)) completed.set(id, wasCompleted(id));
    return completed.get(id);
  };
  for (let index = 0, id = today; index < archiveDays && id; index += 1, id = shiftDay(id, -1)) {
    const item = element('li');
    const link = element('a');
    const time = element('time', '', dateLabel.format(dateFor(id)));
    time.dateTime = id;
    link.href = urlFor(id).href;
    if (id === puzzle.id) link.setAttribute('aria-current', 'date');
    link.append(time);
    item.append(link);
    if (isComplete(id)) item.append(element('span', 'day-solved', copy.solved));
    days.push(item);
  }
  byId('archive-days').replaceChildren(...days);

  let streak = 0;
  for (let id = isComplete(today) ? today : shiftDay(today, -1); id && isComplete(id); id = shiftDay(id, -1)) {
    streak += 1;
  }
  const counter = byId('archive-streak');
  counter.hidden = streak === 0;
  counter.textContent = streak > 0 ? copy.streak(streak) : '';
}

function loadPuzzle(id, today, invalidDate, preserveProgress) {
  if (!preserveProgress) {
    puzzle = createPuzzle(id);
    fixed = new Map([[0, puzzle.start], [SIZE - 1, puzzle.finish]]);
    for (const { col, row } of puzzle.towers) fixed.set(col, row);
    restore();
  }
  renderBoard();
  renderRoute();
  const practice = id === 'practice';
  const date = practice ? copy.practiceMap : copy.schedule(dateLabel.format(dateFor(id)));
  byId('puzzle-label').textContent = practice ? copy.practiceLabel : copy.dailyLabel;
  byId('date-stamp').textContent = date;
  byId('daily-link').toggleAttribute('aria-current', !practice);
  byId('practice-link').toggleAttribute('aria-current', practice);
  byId(practice ? 'practice-link' : 'daily-link').setAttribute('aria-current', 'page');
  byId('home-link').href = urlFor(null).href;
  byId('daily-link').href = urlFor(null).href;
  byId('practice-link').href = urlFor('practice').href;
  const base = window.location.protocol === 'file:' ? publicPuzzle : window.location.href;
  const pinnedDay = new URL(window.location.href).searchParams.has('day') ? id : null;
  const weeklyLink = byId('weekly-link');
  if (weeklyLink) weeklyLink.href = urlFor(null, new URL('weekly/', base)).href;
  const embedLink = byId('embed-link');
  if (embedLink) embedLink.href = urlFor(practice ? null : pinnedDay, new URL('embed/', base)).href;

  const otherLanguages = Object.keys(localeCopy).filter(code => code !== language);
  for (const [index, link] of languageLinks.entries()) {
    const target = otherLanguages[index];
    const targetCopy = localeCopy[target];
    link.href = urlFor(pinnedDay, undefined, target).href;
    link.lang = targetCopy.tag;
    link.hreflang = targetCopy.tag;
    link.textContent = targetCopy.languageName;
  }
  if (embedded) {
    const fullGame = byId('full-game-link');
    fullGame.href = urlFor(id, window.location.href).href;
    fullGame.hidden = false;
  }
  renderDayNavigation(id, today);
  renderArchive(today);
  byId('workbench').hidden = false;
  byId('initial-error').hidden = true;
  clearShare(challengeShare);
  nativeChallengeButton.hidden = !canShareNative(shareData(copy.shareInvite));
  feedback(invalidDate ? copy.invalidDate : '');
  renderResult();
}

function readLocation() {
  const params = new URL(window.location.href).searchParams;
  const requestedLanguage = params.get('lang');
  const languageChanged = setLanguage(Object.hasOwn(localeCopy, requestedLanguage) ? requestedLanguage : 'en');
  const day = params.get('day');
  const today = dayKey();
  const id = parsePuzzleId(day);
  const available = id === 'practice' || (id && id <= today);
  const activeDay = available ? id : today;
  loadPuzzle(activeDay, today, day !== null && !available, languageChanged && puzzle?.id === activeDay);
}

function switchPuzzle(event, link = event.currentTarget) {
  if (!link?.href || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  try {
    history.pushState({}, '', link.href);
  } catch {
    return;
  }
  event.preventDefault();
  readLocation();
  (languageLinks.includes(link) ? link : byId('board-title')).focus();
}

function shareData(text) {
  return {
    title: copy.shareTitle(puzzle.id),
    text,
    url: urlFor(puzzle.id, publicPuzzle).href,
  };
}

function resultText() {
  const { title, text, url } = shareData(copy.result(checks));
  return `${title}\n${text}\n${url}`;
}

function canShareNative(data) {
  if (embedded || typeof navigator.share !== 'function') return false;
  try {
    return typeof navigator.canShare !== 'function' || navigator.canShare(data);
  } catch {
    return false;
  }
}

function clearShare(surface) {
  const attempt = {};
  shareAttempts.set(surface, attempt);
  surface.querySelector('.share-status').textContent = '';
  surface.querySelector('.copy-fallback').hidden = true;
  return () => shareAttempts.get(surface) === attempt;
}

async function copyShare(surface, text, message) {
  const isCurrent = clearShare(surface);
  try {
    await navigator.clipboard.writeText(text);
    if (isCurrent()) surface.querySelector('.share-status').textContent = message;
  } catch {
    if (!isCurrent()) return;
    const fallback = surface.querySelector('.copy-fallback');
    const field = fallback.querySelector('textarea');
    field.value = text;
    fallback.hidden = false;
    field.focus();
    field.select();
  }
}

async function nativeShare(surface, data, failureMessage) {
  const isCurrent = clearShare(surface);
  try {
    await navigator.share(data);
  } catch (error) {
    if (isCurrent() && error?.name !== 'AbortError') {
      surface.querySelector('.share-status').textContent = failureMessage;
    }
  }
}

terrain.addEventListener('click', event => {
  const tile = event.target.closest('.tile');
  if (!tile) return;
  const entry = tiles[Number(tile.dataset.row)][Number(tile.dataset.col)];
  if (!tile.disabled) focusTile(entry);
  selectTile(tile);
});

terrain.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  const tile = event.target.closest('.tile');
  if (!tile) return;
  event.preventDefault();
  const target = arrowTarget(Number(tile.dataset.row), Number(tile.dataset.col), event.key);
  if (target) focusTile(target);
});

byId('check').addEventListener('click', () => {
  if (solved) return;
  const result = checkRoute(puzzle, route, copy.routeIssue);
  if (!result.complete) {
    feedback(copy.incomplete, '', result.issues);
    return;
  }
  checks += 1;
  solved = result.valid;
  if (!solved) feedback(copy.needsChange, 'error', result.issues);
  else {
    markCompleted(puzzle.id);
    renderArchive(dayKey());
  }
  renderResult();
  persist();
});

byId('reset').addEventListener('click', () => {
  route = newRoute();
  checks = 0;
  solved = false;
  feedback(copy.reset);
  renderRoute();
  renderResult();
  persist();
});

nativeChallengeButton.addEventListener('click', () => {
  if (nativeChallengeButton.hidden) return;
  nativeShare(challengeShare, shareData(copy.shareInvite), copy.nativeChallengeError);
});

byId('challenge').addEventListener('click', () => {
  copyShare(challengeShare, urlFor(puzzle.id, publicPuzzle).href, copy.challengeCopied);
});

nativeResultButton.addEventListener('click', () => {
  if (!solved || nativeResultButton.hidden) return;
  nativeShare(resultShare, shareData(copy.result(checks)), copy.nativeResultError);
});

byId('share').addEventListener('click', () => {
  if (!solved) return;
  copyShare(resultShare, resultText(), copy.copied);
});

byId('share-image').addEventListener('click', async event => {
  if (!solved) return;
  const button = event.currentTarget;
  const id = puzzle.id;
  const checkCount = checks;
  const currentLanguage = language;
  const isCurrent = clearShare(resultShare);
  button.disabled = true;
  try {
    const card = await createResultCard({
      dateLabel: byId('date-stamp').textContent,
      checkCount,
      playUrl: urlFor(id, publicPuzzle, currentLanguage).href,
      language: currentLanguage,
    });
    if (!isCurrent()) return;
    const imageUrl = URL.createObjectURL(card);
    const link = element('a');
    link.href = imageUrl;
    link.download = `ridge-relay-${id}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(imageUrl), 10000);
    byId('share-status').textContent = copy.imageSaved;
  } catch {
    if (isCurrent()) byId('share-status').textContent = copy.imageError;
  } finally {
    button.disabled = false;
  }
});

for (const id of ['home-link', 'daily-link', 'practice-link', 'previous-day', 'next-day']) {
  byId(id).addEventListener('click', switchPuzzle);
}
for (const link of languageLinks) link.addEventListener('click', switchPuzzle);
byId('archive-days').addEventListener('click', event => {
  switchPuzzle(event, event.target.closest('a'));
});
window.addEventListener('popstate', readLocation);
window.addEventListener('storage', event => {
  if (puzzle && (event.key === null || event.key.startsWith(completionPrefix))) renderArchive(dayKey());
});

try {
  readLocation();
} catch (error) {
  byId('initial-error').textContent = copy.loadError;
  byId('initial-error').hidden = false;
  console.error(error);
}
