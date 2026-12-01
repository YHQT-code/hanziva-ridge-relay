# Ridge Relay

Plot one route across a six-column mountain ridge. Each step can stay level, rise one row, or drop one row. Reach the far gate, visit the signal tower, stay off rock tiles, and match the six row totals. One route fits each board.

每天一张 6×6 山脊谜题。每列选一格，相邻两列高度最多差一格，绕开岩石、经过信号塔，并满足每行的格数线索。

Elige una casilla por columna, pasa por la torre de señales y cruza la cresta sin pisar las rocas.

[Play today's puzzle](https://yhqt-code.github.io/hanziva-ridge-relay/) · [直接玩中文版](https://yhqt-code.github.io/hanziva-ridge-relay/?lang=zh) · [中文玩法](https://yhqt-code.github.io/hanziva-ridge-relay/zh/) · [Jugar en español](https://yhqt-code.github.io/hanziva-ridge-relay/?lang=es) · [Reglas en español](https://yhqt-code.github.io/hanziva-ridge-relay/es/)

## Play

- The daily board changes at midnight UTC. The recent archive shows the last 14 days. A `?day=YYYY-MM-DD` link opens that board once its date has arrived.
- Tap or select a tile in each column. The gates and tower are fixed. Check the row totals while adjusting your route.
- Use **Copy challenge link** to send the open board before or after solving. The link opens the same puzzle in the selected language and shares none of your progress.
- Try the practice board to learn the rules. After solving, copy a result or download a PNG that shows the date and check count. Both sharing options keep the route hidden.
- Choose English, Simplified Chinese, or Spanish in the game. The game, puzzle history, and text share use the selected language. The PNG card uses English.

Completed days and the streak stay in the current browser. A daily solve adds that UTC date to the streak. Practice boards do not count.

Ridge Relay runs in the browser and uses no game server or accounts. The release page provides a single HTML file that can be opened offline.

## Play a weekly challenge

The weekly page groups seven daily boards on a Monday-to-Sunday UTC schedule. A dated week link opens the same challenge for friends, in English, Simplified Chinese, or Spanish. Board completion is read from the current browser. [Open the weekly challenge](https://yhqt-code.github.io/hanziva-ridge-relay/weekly/) · [每周挑战](https://yhqt-code.github.io/hanziva-ridge-relay/weekly/?lang=zh) · [Reto semanal](https://yhqt-code.github.io/hanziva-ridge-relay/weekly/?lang=es)

## Install the browser game

Open the hosted game once while connected. In a browser that supports web app installation, choose **Install** or **Add to Home Screen** in the browser menu. After the browser has cached the game, it can open today’s board, an older date, or practice mode offline. The standalone HTML download can be opened offline on its first launch. [Open Ridge Relay](https://yhqt-code.github.io/hanziva-ridge-relay/)

## Embed the puzzle on your site

Use the embed builder to preview the compact board and copy an iframe snippet. Show the current UTC puzzle or keep your article linked to a specific published day. Choose the language before copying the iframe. Your site must support HTML iframes. [Ridge Relay embed builder](https://yhqt-code.github.io/hanziva-ridge-relay/embed/)

## Run from source

Run `python3 -m http.server 8000 --bind 127.0.0.1` from this directory, then open `http://127.0.0.1:8000/`. No package installation is required.

Use a recent Node.js release for local verification and packaging.

```sh
node --test tests/*.test.mjs
node scripts/package.mjs
```

The packaging command writes `dist/ridge-relay.html` with the CSS and JavaScript embedded. The daily generator is deterministic and validates uniqueness with a bounded route search. The same date should open the same board after release.

When changing the web app HTML or any asset listed in `sw.js`, bump that file’s cache version so offline browsers can switch to a coherent new copy.

[Try the keyboard reproduction task](https://yhqt-code.github.io/hanziva-labs/contribute/#ridge-relay) · [Report a reproducible problem](https://github.com/YHQT-code/hanziva-ridge-relay/issues/new?template=repro.yml)

Code and game assets are distributed under the [MIT License](LICENSE).
