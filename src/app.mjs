import { SIZE, checkRoute, createPuzzle, dayKey, parsePuzzleId } from './puzzle.mjs';

const rowNames = 'ABCDEF';
const publicPuzzle = 'https://yhqt-code.github.io/hanziva-ridge-relay/';
const dateLabel = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});
const byId = id => document.getElementById(id);
const terrain = byId('terrain');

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

function storageKey() {
  return `ridge-relay:v1:${puzzle.id}`;
}

function newRoute() {
  return Array.from({ length: SIZE }, (_, col) => fixed.get(col) ?? null);
}

function restore() {
  route = newRoute();
  checks = 0;
  solved = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()));
    if (!Array.isArray(saved?.route) || saved.route.length !== SIZE) return;
    if (!saved.route.every((row, col) => {
      if (fixed.has(col)) return row === fixed.get(col);
      return row === null || (Number.isInteger(row) && row >= 0 && row < SIZE && !puzzle.blocked[row][col]);
    })) return;
    route = saved.route;
    checks = Number.isSafeInteger(saved.checks) && saved.checks >= 0 ? saved.checks : 0;
    solved = checks > 0 && saved.solved === true && checkRoute(puzzle, route).valid;
  } catch {
    // Play can continue without browser storage.
  }
}

function persist() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify({ route, checks, solved }));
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

function urlFor(id, source = window.location.href) {
  const url = new URL(source);
  url.search = '';
  url.hash = '';
  if (id) url.searchParams.set('day', id);
  return url;
}

function loadPuzzle(id, invalidDate = false) {
  puzzle = createPuzzle(id);
  fixed = new Map([[0, puzzle.start], [SIZE - 1, puzzle.finish]]);
  for (const { col, row } of puzzle.towers) fixed.set(col, row);
  restore();
  renderBoard();
  renderRoute();
  const practice = id === 'practice';
  const date = practice ? 'Practice map' : `${dateLabel.format(new Date(`${id}T00:00:00Z`))} UTC`;
  byId('puzzle-label').textContent = practice ? 'PRACTICE ROUTE' : 'DAILY ROUTE PUZZLE';
  byId('date-stamp').textContent = date;
  byId('daily-link').toggleAttribute('aria-current', !practice);
  byId('practice-link').toggleAttribute('aria-current', practice);
  byId(practice ? 'practice-link' : 'daily-link').setAttribute('aria-current', 'page');
  byId('home-link').href = urlFor(null).href;
  byId('daily-link').href = urlFor(null).href;
  byId('practice-link').href = urlFor('practice').href;
  byId('workbench').hidden = false;
  byId('initial-error').hidden = true;
  feedback(invalidDate ? 'That puzzle date is unavailable. Today’s puzzle is open.' : '');
  renderResult();
}

function readLocation() {
  const day = new URL(window.location.href).searchParams.get('day');
  const id = parsePuzzleId(day);
  loadPuzzle(id ?? dayKey(), day !== null && id === null);
}

function switchPuzzle(event) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  try {
    history.pushState({}, '', event.currentTarget.href);
  } catch {
    return;
  }
  event.preventDefault();
  readLocation();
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

for (const id of ['home-link', 'daily-link', 'practice-link']) {
  byId(id).addEventListener('click', switchPuzzle);
}
window.addEventListener('popstate', readLocation);

try {
  readLocation();
} catch (error) {
  byId('initial-error').textContent = 'The puzzle could not open. Reload this page to try again.';
  byId('initial-error').hidden = false;
  console.error(error);
}
