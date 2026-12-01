import { parsePuzzleId } from './puzzle.mjs';
import { encodeChallengeQR } from './qr.mjs';

const width = 1200;
const height = 630;
const publicPuzzle = 'https://yhqt-code.github.io/hanziva-ridge-relay/?day=';
const cardCopy = {
  en: {
    tag: 'en-GB',
    title: 'Ridge Relay',
    daily: 'DAILY ROUTE PUZZLE',
    practice: 'PRACTICE PUZZLE',
    practiceDate: 'Practice map',
    solved: 'Signal delivered',
    puzzle: 'PUZZLE',
    checks: 'CHECKS',
    scan: 'SCAN TO PLAY',
    link: 'PLAY THIS MAP',
  },
  zh: {
    tag: 'zh-CN',
    title: '山脊接力',
    daily: '每日路线谜题',
    practice: '练习路线',
    practiceDate: '练习地图',
    solved: '信号已送达',
    puzzle: '关卡',
    checks: '检查次数',
    scan: '扫码打开同一题',
    link: '打开地图',
  },
  es: {
    tag: 'es',
    title: 'Ridge Relay',
    daily: 'RETO DIARIO DE RUTAS',
    practice: 'RUTA DE PRÁCTICA',
    practiceDate: 'Mapa de práctica',
    solved: 'Señal entregada',
    puzzle: 'RETO',
    checks: 'COMPROBACIONES',
    scan: 'ESCANEA PARA JUGAR',
    link: 'JUEGA ESTE MAPA',
  },
};

function cardPuzzleId(href, language) {
  const query = typeof href === 'string' && href.startsWith(publicPuzzle) ? href.slice(publicPuzzle.length) : '';
  const id = parsePuzzleId(query.split('&', 1)[0]);
  const languageQuery = language === 'en' ? '' : `&lang=${language}`;
  if (id && query === `${id}${languageQuery}`) return id;
  throw new Error('Use a public Ridge Relay puzzle link in the result image language.');
}

function cardDate(id, dateLabel, copy) {
  if (id === 'practice') return copy.practiceDate;
  if (copy.tag === 'en-GB' && dateLabel === `${id} UTC`) return dateLabel;
  const date = new Date(`${id}T00:00:00Z`);
  const utcDate = new Intl.DateTimeFormat(copy.tag, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(date);
  return copy.tag === 'zh-CN' ? `${utcDate}（UTC）` : `${utcDate} UTC`;
}

function drawContours(context) {
  context.save();
  context.beginPath();
  context.roundRect(749, 51, 385, 432, 11);
  context.clip();

  const terrain = context.createLinearGradient(748, 50, 1134, 485);
  terrain.addColorStop(0, '#253e31');
  terrain.addColorStop(1, '#192b24');
  context.fillStyle = terrain;
  context.fillRect(749, 51, 385, 432);

  for (let ring = 0; ring < 19; ring += 1) {
    context.beginPath();
    for (let point = 0; point <= 120; point += 1) {
      const angle = point * Math.PI / 60;
      const radius = (37 + ring * 16) * (1 + .18 * Math.sin(3 * angle + .46) + .08 * Math.cos(5 * angle));
      const x = 991 + radius * Math.cos(angle) + radius * .22 * Math.sin(angle);
      const y = 235 + radius * .93 * Math.sin(angle);
      if (point === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.strokeStyle = ring % 4 === 0 ? '#c0b88f80' : '#9b987253';
    context.lineWidth = ring % 4 === 0 ? 1.4 : 1;
    context.stroke();
  }

  context.restore();
}

function drawQR(context, href, instruction) {
  const qr = encodeChallengeQR(href);
  const quietZone = 4;
  const totalModules = qr.size + quietZone * 2;
  const moduleSize = Math.floor(294 / totalModules);
  const side = totalModules * moduleSize;
  const left = Math.floor(942 - side / 2);
  const top = Math.floor(246 - side / 2);

  context.fillStyle = '#ffffff';
  context.fillRect(left, top, side, side);
  context.fillStyle = '#101611';
  for (let row = 0; row < qr.size; row += 1) {
    for (let col = 0; col < qr.size; col += 1) {
      if (qr.getModule(col, row)) {
        context.fillRect(
          left + (col + quietZone) * moduleSize,
          top + (row + quietZone) * moduleSize,
          moduleSize,
          moduleSize,
        );
      }
    }
  }

  context.save();
  context.textAlign = 'center';
  context.fillStyle = '#fffaf0';
  context.font = '700 18px ui-monospace, monospace';
  context.letterSpacing = '1.2px';
  context.fillText(instruction, 942, 437, 319);
  context.restore();
}

function drawCard(context, copy, practice, label, checks, href) {
  context.fillStyle = '#f4efe3';
  context.fillRect(0, 0, width, height);
  drawContours(context);
  drawQR(context, href, copy.scan);

  context.fillStyle = '#a33723';
  context.font = '700 18px ui-monospace, monospace';
  context.letterSpacing = '2px';
  context.fillText(practice ? copy.practice : copy.daily, 67, 90);
  context.letterSpacing = '0px';
  context.fillStyle = '#1e2c25';
  context.font = '86px Georgia, Times New Roman, serif';
  context.fillText(copy.title, 64, 184, 609);

  context.fillStyle = '#35533b';
  context.font = '700 34px system-ui, sans-serif';
  context.fillText(copy.solved, 69, 243);
  context.fillStyle = '#d1c7b3';
  context.fillRect(69, 290, 608, 1);
  context.fillRect(478, 329, 1, 116);

  context.fillStyle = '#53594e';
  context.font = '700 17px ui-monospace, monospace';
  context.letterSpacing = '1.5px';
  context.fillText(copy.puzzle, 69, 357);
  context.fillText(copy.checks, 510, 357, 166);
  context.letterSpacing = '0px';
  context.fillStyle = '#1e2c25';
  context.font = '34px Georgia, Times New Roman, serif';
  context.fillText(label, 69, 421, 383);
  context.font = '49px Georgia, Times New Roman, serif';
  context.fillText(String(checks), 510, 423, 166);

  context.fillStyle = '#263b30';
  context.fillRect(0, 529, width, 101);
  context.fillStyle = '#e0b791';
  context.font = '700 15px ui-monospace, monospace';
  context.letterSpacing = '1.4px';
  context.fillText(copy.link, 69, 565);
  context.letterSpacing = '0px';
  context.fillStyle = '#fffaf0';
  context.font = '23px ui-monospace, monospace';
  context.fillText(href, 69, 600, 1063);
}

export async function createResultCard({ dateLabel, checkCount, playUrl, language = 'en' }) {
  const href = typeof playUrl === 'string' ? playUrl : playUrl?.href;
  if (!Object.hasOwn(cardCopy, language)) throw new Error('Use a supported language for the result image.');
  const copy = cardCopy[language];
  const id = cardPuzzleId(href, language);
  const label = cardDate(id, dateLabel, copy);
  if (!Number.isSafeInteger(checkCount) || checkCount < 1) {
    throw new Error('A positive check count is required to make a result image.');
  }

  const canvas = globalThis.document?.createElement('canvas');
  if (!canvas) throw new Error('This browser cannot draw a result image.');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context || typeof canvas.toBlob !== 'function') {
    throw new Error('This browser cannot create a PNG result image.');
  }
  drawCard(context, copy, id === 'practice', label, checkCount, href);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/png') resolve(blob);
      else reject(new Error('The result could not be saved as a PNG image.'));
    }, 'image/png');
  });
}
