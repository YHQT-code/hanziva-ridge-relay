import { SIZE, checkRoute, createPuzzle, dayKey, parsePuzzleId } from './puzzle.mjs';
import { createResultCard } from './card.mjs';

const rowNames = 'ABCDEF';
const publicPuzzle = 'https://yhqt-code.github.io/hanziva-ridge-relay/';
const completionPrefix = 'ridge-relay:v1:completed:';
const archiveDays = 14;
const dateLabel = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const byId = id => document.getElementById(id);
const terrain = byId('terrain');
const embedded = new URL(window.location.href).searchParams.get('embed') === '1';

if (embedded) {
  document.documentElement.setAttribute('data-embed', '');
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

const landmarks = { base: 'Base', tower: 'Signal tower', finish: 'Summit', rock: 'Rock' };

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
  byId('board-progress').textContent = `${placed} / ${SIZE} tiles`;

  const quotas = byId('quotas').children;
  for (const [row, entries] of tiles.entries()) {
    const current = rowCounts[row];
    const target = puzzle.quotas[row];
    const quota = quotas[row];
    quota.textContent = `${current}/${target}`;
    quota.setAttribute('aria-label', `Row ${rowNames[row]} has ${current} of ${target} route tiles`);
    quota.classList.toggle('is-met', current === target);
    quota.classList.toggle('is-over', current > target);

    for (const { tile, mark, kind, col } of entries) {
      const selected = route[col] === row;
      tile.classList.toggle('selected', selected);
      tile.classList.toggle('invalid', selected && invalidColumns.has(col));
      if (!tile.disabled) tile.setAttribute('aria-pressed', String(selected));
      const name = landmarks[kind] ?? (tile.disabled ? 'Column locked' : 'Choose tile');
      tile.setAttribute('aria-label', `${rowNames[row]}${col + 1} · ${name} · row ${current} of ${target}`);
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
  byId('signal-panel').hidden = !solved;
  byId('share-status').textContent = '';
  byId('copy-fallback').hidden = true;
  if (solved) {
    const result = `Solved in ${checks} ${checks === 1 ? 'check' : 'checks'}.`;
    byId('result-summary').textContent = result;
    feedback('You carried the signal to the summit.', 'success');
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

function urlFor(id, source) {
  const url = new URL(source ?? window.location.href);
  url.search = '';
  url.hash = '';
  if (source === undefined && embedded) url.searchParams.set('embed', '1');
  if (id) url.searchParams.set('day', id);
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
    if (isComplete(id)) item.append(element('span', 'day-solved', 'Solved'));
    days.push(item);
  }
  byId('archive-days').replaceChildren(...days);

  let streak = 0;
  for (let id = isComplete(today) ? today : shiftDay(today, -1); id && isComplete(id); id = shiftDay(id, -1)) {
    streak += 1;
  }
  const counter = byId('archive-streak');
  counter.hidden = streak === 0;
  counter.textContent = streak > 0 ? `${streak}-day streak` : '';
}

function loadPuzzle(id, today, invalidDate = false) {
  puzzle = createPuzzle(id);
  fixed = new Map([[0, puzzle.start], [SIZE - 1, puzzle.finish]]);
  for (const { col, row } of puzzle.towers) fixed.set(col, row);
  restore();
  renderBoard();
  renderRoute();
  const practice = id === 'practice';
  const date = practice ? 'Practice map' : `${dateLabel.format(dateFor(id))} UTC`;
  byId('puzzle-label').textContent = practice ? 'PRACTICE ROUTE' : 'DAILY ROUTE PUZZLE';
  byId('date-stamp').textContent = date;
  byId('daily-link').toggleAttribute('aria-current', !practice);
  byId('practice-link').toggleAttribute('aria-current', practice);
  byId(practice ? 'practice-link' : 'daily-link').setAttribute('aria-current', 'page');
  byId('home-link').href = urlFor(null).href;
  byId('daily-link').href = urlFor(null).href;
  byId('practice-link').href = urlFor('practice').href;
  if (embedded) {
    const fullGame = byId('full-game-link');
    fullGame.href = urlFor(id, window.location.href).href;
    fullGame.hidden = false;
  }
  renderDayNavigation(id, today);
  renderArchive(today);
  byId('workbench').hidden = false;
  byId('initial-error').hidden = true;
  feedback(invalidDate ? 'That puzzle date is unavailable. Today’s puzzle is open.' : '');
  renderResult();
}

function readLocation() {
  const day = new URL(window.location.href).searchParams.get('day');
  const today = dayKey();
  const id = parsePuzzleId(day);
  const available = id === 'practice' || (id && id <= today);
  loadPuzzle(available ? id : today, today, day !== null && !available);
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
  byId('board-title').focus();
}

function resultText() {
  const title = puzzle.id === 'practice' ? 'Ridge Relay · Practice' : `Ridge Relay · ${puzzle.id} UTC`;
  return `${title}\nSolved in ${checks} ${checks === 1 ? 'check' : 'checks'}.\n${urlFor(puzzle.id, publicPuzzle).href}`;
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
  const result = checkRoute(puzzle, route);
  if (!result.complete) {
    feedback('Choose one route tile in every column.', '', result.issues);
    return;
  }
  checks += 1;
  solved = result.valid;
  if (!solved) feedback('These parts of the route need a change.', 'error', result.issues);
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
  feedback('Route reset. The fixed stops are still in place.');
  renderRoute();
  renderResult();
  persist();
});

byId('share').addEventListener('click', async () => {
  if (!solved) return;
  const text = resultText();
  const current = puzzle.id;
  try {
    await navigator.clipboard.writeText(text);
    if (puzzle.id === current && solved) byId('share-status').textContent = 'Result copied.';
  } catch {
    if (puzzle.id !== current || !solved) return;
    const field = byId('share-text');
    byId('copy-fallback').hidden = false;
    field.value = text;
    field.focus();
    field.select();
  }
});

byId('share-image').addEventListener('click', async event => {
  if (!solved) return;
  const button = event.currentTarget;
  const id = puzzle.id;
  const checkCount = checks;
  button.disabled = true;
  try {
    const card = await createResultCard({
      dateLabel: byId('date-stamp').textContent,
      checkCount,
      playUrl: urlFor(id, publicPuzzle).href,
    });
    if (puzzle.id !== id || !solved || checks !== checkCount) return;
    const imageUrl = URL.createObjectURL(card);
    const link = element('a');
    link.href = imageUrl;
    link.download = `ridge-relay-${id}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(imageUrl), 10000);
    byId('share-status').textContent = 'Result image downloaded.';
  } catch {
    if (puzzle.id === id && solved) byId('share-status').textContent = 'Could not make the image. Copy the text result instead.';
  } finally {
    button.disabled = false;
  }
});

for (const id of ['home-link', 'daily-link', 'practice-link', 'previous-day', 'next-day']) {
  byId(id).addEventListener('click', switchPuzzle);
}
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
  byId('initial-error').textContent = 'The puzzle could not open. Reload this page to try again.';
  byId('initial-error').hidden = false;
  console.error(error);
}
