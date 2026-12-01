import assert from 'node:assert/strict';
import test from 'node:test';

import { SIZE, checkRoute, createPuzzle, dayKey, parsePuzzleId } from '../src/puzzle.mjs';

function routeCandidates(puzzle) {
  const candidates = [];
  const innerColumns = SIZE - 2;
  for (let codes = 0; codes < SIZE ** innerColumns; codes += 1) {
    const inside = Array.from({ length: innerColumns }, (_, index) => (
      Math.floor(codes / SIZE ** index) % SIZE
    ));
    const route = [puzzle.start, ...inside, puzzle.finish];
    if (route.some((row, col) => puzzle.blocked[row][col])) continue;
    if (route.slice(1).some((row, col) => Math.abs(row - route[col]) > 1)) continue;
    if (puzzle.towers.some(({ row, col }) => route[col] !== row)) continue;
    candidates.push(route);
  }
  return candidates;
}

function satisfiesQuotas(route, quotas) {
  return quotas.every((quota, row) => route.filter(selected => selected === row).length === quota);
}

function rockLocations(puzzle) {
  return puzzle.blocked.flatMap((cells, row) => (
    cells.flatMap((isRock, col) => (isRock ? [{ row, col }] : []))
  ));
}

test('daily IDs use UTC dates and reject rolled or malformed date keys', () => {
  assert.equal(dayKey(new Date('2024-02-29T22:00:00-08:00')), '2024-03-01');
  for (const key of ['2024-02-29', '0000-01-01', 'practice']) {
    assert.equal(parsePuzzleId(key), key);
  }
  for (const key of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-2-01', '2026-12-01\n', 'Practice', null]) {
    assert.equal(parsePuzzleId(key), null);
    assert.throws(() => createPuzzle(key), RangeError);
  }
});

test('the v1 launch board is deterministic and contains only its public clues', () => {
  const puzzle = createPuzzle('2026-12-01');
  assert.deepEqual(createPuzzle(puzzle.id), puzzle);
  assert.deepEqual(Object.keys(puzzle).sort(), ['blocked', 'finish', 'id', 'quotas', 'size', 'start', 'towers']);
  assert.deepEqual({ start: puzzle.start, finish: puzzle.finish, towers: puzzle.towers, quotas: puzzle.quotas }, {
    start: 4,
    finish: 3,
    towers: [{ col: 2, row: 4 }],
    quotas: [0, 0, 1, 2, 3, 0],
  });
  assert.deepEqual(rockLocations(puzzle), [{ row: 1, col: 4 }, { row: 2, col: 1 }, { row: 3, col: 1 }, { row: 3, col: 4 }]);
  assert.notDeepEqual(createPuzzle('2026-12-02').blocked, puzzle.blocked);
});

test('daily and practice clues leave exactly one solution in an independent enumeration', () => {
  const keys = Array.from({ length: 31 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`);
  for (const id of [...keys, '2024-02-29', 'practice']) {
    const puzzle = createPuzzle(id);
    assert.equal(puzzle.size, SIZE);
    assert.equal(puzzle.towers.length, 1, id);
    assert.equal(puzzle.quotas.reduce((sum, quota) => sum + quota, 0), SIZE, id);
    const paths = routeCandidates(puzzle);
    assert.ok(paths.length >= 6 && paths.length <= 20, id);
    const solutions = paths.filter(route => satisfiesQuotas(route, puzzle.quotas));
    assert.equal(solutions.length, 1, id);
    assert.deepEqual(checkRoute(puzzle, solutions[0]), {
      complete: true,
      valid: true,
      issues: [],
      rowCounts: puzzle.quotas,
    });
    assert.equal(rockLocations(puzzle).length === 3, id === 'practice', id);
  }
});

test('route feedback detects unset tiles, fixed stations, rocks, jumps and quota misses', () => {
  const puzzle = createPuzzle('practice');
  const incomplete = checkRoute(puzzle, [puzzle.start, null, null, null, null, puzzle.finish]);
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.valid, false);
  assert.equal(incomplete.rowCounts.reduce((sum, count) => sum + count, 0), 2);
  assert.ok(incomplete.issues.includes('Column 2 is empty.'));
  assert.equal(checkRoute(puzzle, [puzzle.start]).complete, false);

  const { col: towerColumn, row: towerRow } = puzzle.towers[0];
  const wrong = Array(SIZE).fill((towerRow + 3) % SIZE);
  const availableRock = rockLocations(puzzle).find(({ col }) => col !== towerColumn);
  wrong[1] = 0;
  wrong[towerColumn] = 5;
  wrong[availableRock.col] = availableRock.row;
  const invalid = checkRoute(puzzle, wrong);
  assert.equal(invalid.complete, true);
  assert.equal(invalid.valid, false);
  for (const problem of ['start station', 'finish station', 'signal tower', 'blocked tile', 'Move at most one row']) {
    assert.ok(invalid.issues.some(issue => issue.includes(problem)), problem);
  }

  const quotaMiss = routeCandidates(puzzle).find(route => !satisfiesQuotas(route, puzzle.quotas));
  const mismatch = checkRoute(puzzle, quotaMiss);
  assert.equal(mismatch.complete, true);
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.issues.every(issue => issue.startsWith('Row ')));
});
