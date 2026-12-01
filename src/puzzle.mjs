export const SIZE = 6;

const MIN_PATHS = 6;
const MAX_PATHS = 20;
const GENERATION_LIMIT = 96;

export function dayKey(date = new Date()) {
  const key = date.toISOString().split('T')[0];
  if (!parsePuzzleId(key)) throw new RangeError('The day must use a four-digit UTC year.');
  return key;
}

export function parsePuzzleId(value) {
  if (value === 'practice') return value;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? value : null;
}

function randomFor(id) {
  // Keep the seed and draw order stable so a date URL keeps its puzzle.
  let state = 2166136261;
  for (const character of `ridge-relay/v1:${id}`) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  }
  if (state === 0) state = 1;
  return limit => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % limit;
  };
}

function grid(value) {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(value));
}

function countRows(route) {
  const counts = Array(SIZE).fill(0);
  for (const row of route) counts[row] += 1;
  return counts;
}

function quotaBlindPaths(puzzle) {
  const fixed = new Map([[0, puzzle.start], [SIZE - 1, puzzle.finish]]);
  for (const { col, row } of puzzle.towers) fixed.set(col, row);
  const paths = [];
  const route = [];

  function extend(column) {
    if (column === SIZE) {
      paths.push([...route]);
      return;
    }
    const previous = route[column - 1];
    const lower = column === 0 ? 0 : Math.max(0, previous - 1);
    const upper = column === 0 ? SIZE - 1 : Math.min(SIZE - 1, previous + 1);
    for (let row = lower; row <= upper; row += 1) {
      if (fixed.has(column) && fixed.get(column) !== row) continue;
      if (puzzle.blocked[row][column]) continue;
      route.push(row);
      extend(column + 1);
      route.pop();
    }
  }

  extend(0);
  return paths;
}

function countSolutions(paths, quotas) {
  let count = 0;
  for (const route of paths) {
    if (!countRows(route).every((amount, row) => amount === quotas[row])) continue;
    count += 1;
    if (count === 2) break;
  }
  return count;
}

function randomPath(draw) {
  const path = [draw(SIZE)];
  while (path.length < SIZE) {
    const previous = path.at(-1);
    const lower = Math.max(0, previous - 1);
    const upper = Math.min(SIZE - 1, previous + 1);
    path.push(lower + draw(upper - lower + 1));
  }
  return path;
}

function addRock(puzzle, paths, protectedPath, draw) {
  const uses = grid(0);
  for (const path of paths) {
    for (let col = 1; col < SIZE - 1; col += 1) {
      const row = path[col];
      if (row !== protectedPath[col]) uses[row][col] += 1;
    }
  }
  const candidates = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 1; col < SIZE - 1; col += 1) {
      const affected = uses[row][col];
      if (affected > 0 && paths.length - affected >= MIN_PATHS) candidates.push({ col, row });
    }
  }
  if (candidates.length === 0) return paths;
  const { col, row } = candidates[draw(candidates.length)];
  puzzle.blocked[row][col] = true;
  return paths.filter(path => path[col] !== row);
}

function addUnreachableRocks(puzzle, paths, draw, count = 2) {
  const reachable = grid(false);
  for (const path of paths) {
    path.forEach((row, col) => { reachable[row][col] = true; });
  }
  const emptyCells = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 1; col < SIZE - 1; col += 1) {
      if (!reachable[row][col] && !puzzle.blocked[row][col]) emptyCells.push({ row, col });
    }
  }
  for (let index = 0; index < count && emptyCells.length; index += 1) {
    const [{ row, col }] = emptyCells.splice(draw(emptyCells.length), 1);
    puzzle.blocked[row][col] = true;
  }
  return puzzle;
}

function candidate(id, draw) {
  const known = randomPath(draw);
  const quotas = countRows(known);
  if (quotas.filter(amount => amount > 0).length < 3) return null;

  const towerColumn = 1 + draw(SIZE - 2);
  const puzzle = {
    id,
    size: SIZE,
    start: known[0],
    finish: known[SIZE - 1],
    towers: [{ col: towerColumn, row: known[towerColumn] }],
    blocked: grid(false),
    quotas,
  };
  let paths = quotaBlindPaths(puzzle);
  const rockCount = 2 + draw(2);
  for (let count = 0; count < rockCount; count += 1) {
    const remaining = addRock(puzzle, paths, known, draw);
    if (remaining === paths) return null;
    paths = remaining;
  }
  if (paths.length > MAX_PATHS || countSolutions(paths, quotas) !== 1) return null;

  // Make row counts matter even after excluding every row with a zero quota.
  const pathsUsingActiveRows = paths.filter(path => path.every(row => quotas[row] > 0));
  if (pathsUsingActiveRows.length < 3) return null;
  const counts = paths.map(countRows);
  const oneClueIsDecisive = quotas.some((quota, row) => {
    return counts.filter(pathCounts => pathCounts[row] === quota).length === 1;
  });
  return oneClueIsDecisive ? null : addUnreachableRocks(puzzle, paths, draw);
}

function templatePuzzle(id, draw) {
  const mirrorRows = draw(2) === 1;
  const mirrorColumns = draw(2) === 1;
  const row = value => mirrorRows ? SIZE - 1 - value : value;
  const col = value => mirrorColumns ? SIZE - 1 - value : value;
  const quotas = [1, 3, 2, 0, 0, 0];
  const blocked = grid(false);
  blocked[row(2)][col(3)] = true;
  blocked[row(3)][col(4)] = true;
  const puzzle = {
    id,
    size: SIZE,
    start: row(2),
    finish: row(2),
    towers: [{ col: col(2), row: row(1) }],
    blocked,
    quotas: mirrorRows ? quotas.reverse() : quotas,
  };
  return addUnreachableRocks(puzzle, quotaBlindPaths(puzzle), draw, id === 'practice' ? 1 : 2);
}

export function createPuzzle(id) {
  if (!parsePuzzleId(id)) throw new RangeError('Use a UTC date key or practice.');
  const draw = randomFor(id);
  if (id === 'practice') return templatePuzzle(id, draw);
  for (let attempt = 0; attempt < GENERATION_LIMIT; attempt += 1) {
    const puzzle = candidate(id, draw);
    if (puzzle) return puzzle;
  }
  return templatePuzzle(id, draw);
}

function isRow(row) {
  return Number.isInteger(row) && row >= 0 && row < SIZE;
}

export function checkRoute(puzzle, route, formatIssue = (_key, message) => message) {
  if (!Array.isArray(route) || route.length !== SIZE) {
    return {
      complete: false,
      valid: false,
      issues: [formatIssue('routeLength', `Choose one route tile in each of the ${SIZE} columns.`, SIZE)],
      rowCounts: Array(SIZE).fill(0),
    };
  }

  const issues = [];
  const rowCounts = countRows(route.filter(isRow));
  const fixed = new Map([[0, puzzle.start], [SIZE - 1, puzzle.finish]]);
  for (const { col, row } of puzzle.towers) fixed.set(col, row);
  let complete = true;

  for (let col = 0; col < SIZE; col += 1) {
    const row = route[col];
    if (!isRow(row)) {
      complete = false;
      issues.push(row === null
        ? formatIssue('empty', `Column ${col + 1} is empty.`, col + 1)
        : formatIssue('invalidRow', `Column ${col + 1} needs a valid row.`, col + 1));
      continue;
    }
    if (fixed.has(col) && row !== fixed.get(col)) {
      if (col === 0) issues.push(formatIssue('start', 'The route must begin at the start station.'));
      else if (col === SIZE - 1) issues.push(formatIssue('finish', 'The route must end at the finish station.'));
      else issues.push(formatIssue('tower', `The route must pass through the signal tower in column ${col + 1}.`, col + 1));
    }
    if (puzzle.blocked[row][col]) issues.push(formatIssue('blocked', `Column ${col + 1} uses a blocked tile.`, col + 1));
    if (isRow(route[col - 1]) && Math.abs(row - route[col - 1]) > 1) {
      issues.push(formatIssue('jump', `Move at most one row between columns ${col} and ${col + 1}.`, col, col + 1));
    }
  }

  for (let row = 0; row < SIZE; row += 1) {
    const selected = rowCounts[row];
    const target = puzzle.quotas[row];
    if (selected === target || (!complete && selected < target)) continue;
    const tiles = target === 1 ? 'tile' : 'tiles';
    const rowName = 'ABCDEF'[row];
    issues.push(formatIssue('quota', `Row ${rowName} needs ${target} route ${tiles}. You selected ${selected}.`, rowName, target, selected));
  }
  return { complete, valid: complete && issues.length === 0, issues, rowCounts };
}
