# Ridge Relay

Plot one route across a six-column mountain ridge. Each step can stay level, rise one row, or drop one row. Reach the far gate, visit the signal tower, stay off rock tiles, and match the six row totals. One route fits each board.

每天一张 6×6 山脊谜题。每列选一格，相邻两列高度最多差一格，绕开岩石、经过信号塔，并满足每行的格数线索。

[Play today's puzzle](https://yhqt-code.github.io/hanziva-ridge-relay/)

## Play

- The daily board changes at midnight UTC. A `?day=YYYY-MM-DD` link opens that specific board.
- Tap or select a tile in each column. The gates and tower are fixed. Check the row totals while adjusting your route.
- Try the practice board to learn the rules. After solving, copy a result that shares the date and board link while keeping the route hidden.

Ridge Relay runs in the browser and uses no game server or accounts. The release page provides a single HTML file that can be opened offline.

## Run from source

Run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory, then open `http://127.0.0.1:8000/`. No package installation is required.

Use a recent Node.js release for local verification and packaging.

```sh
node --test tests/*.test.mjs
node scripts/package.mjs
```

The packaging command writes `dist/ridge-relay.html` with the CSS and JavaScript embedded. The daily generator is deterministic and validates uniqueness with a bounded route search. The same date should open the same board after release.

Code and game assets are distributed under the [MIT License](LICENSE).
