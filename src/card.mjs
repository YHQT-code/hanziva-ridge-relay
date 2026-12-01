const width = 1200;
const height = 630;
const publicPuzzle = 'https://yhqt-code.github.io/hanziva-ridge-relay/';
const utcDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
});

function cardDate(dateLabel, href) {
  const prefix = `${publicPuzzle}?day=`;
  const id = typeof href === 'string' && href.startsWith(prefix) ? href.slice(prefix.length) : '';
  if (id === 'practice') return 'Practice map';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(id) || id.length !== 10) {
    throw new Error('Use a public Ridge Relay puzzle link for the result image.');
  }
  const date = new Date(`${id}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== id) {
    throw new Error('Use a valid UTC puzzle date for the result image.');
  }
  // Derive the label from the public date unless the caller supplied that exact ISO label.
  return dateLabel === `${id} UTC` ? dateLabel : `${utcDate.format(date)} UTC`;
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

  context.fillStyle = '#253c32';
  context.beginPath();
  context.arc(942, 267, 100, 0, 2 * Math.PI);
  context.fill();
  context.strokeStyle = '#e5cfa6';
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = '#edcba1';
  context.beginPath();
  context.moveTo(866, 304);
  context.lineTo(925, 226);
  context.lineTo(947, 255);
  context.lineTo(966, 231);
  context.lineTo(1021, 304);
  context.lineTo(1000, 304);
  context.lineTo(967, 260);
  context.lineTo(947, 285);
  context.lineTo(925, 254);
  context.lineTo(887, 304);
  context.closePath();
  context.fill();
  context.fillStyle = '#eb9c70';
  context.beginPath();
  context.arc(966, 204, 9, 0, 2 * Math.PI);
  context.fill();
  context.restore();
}

function drawCard(context, label, checks, href) {
  context.fillStyle = '#f4efe3';
  context.fillRect(0, 0, width, height);
  drawContours(context);

  context.fillStyle = '#a33723';
  context.font = '700 18px ui-monospace, monospace';
  context.letterSpacing = '2px';
  context.fillText(label === 'Practice map' ? 'PRACTICE PUZZLE' : 'DAILY ROUTE PUZZLE', 67, 90);
  context.letterSpacing = '0px';
  context.fillStyle = '#1e2c25';
  context.font = '86px Georgia, Times New Roman, serif';
  context.fillText('Ridge Relay', 64, 184);

  context.fillStyle = '#35533b';
  context.font = '700 34px system-ui, sans-serif';
  context.fillText('Signal delivered', 69, 243);
  context.fillStyle = '#d1c7b3';
  context.fillRect(69, 290, 608, 1);
  context.fillRect(478, 329, 1, 116);

  context.fillStyle = '#53594e';
  context.font = '700 17px ui-monospace, monospace';
  context.letterSpacing = '1.5px';
  context.fillText('PUZZLE', 69, 357);
  context.fillText('CHECKS', 510, 357);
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
  context.fillText('PLAY THIS MAP', 69, 565);
  context.letterSpacing = '0px';
  context.fillStyle = '#fffaf0';
  context.font = '23px ui-monospace, monospace';
  context.fillText(href, 69, 600, 1063);
}

export async function createResultCard({ dateLabel, checkCount, playUrl }) {
  const href = typeof playUrl === 'string' ? playUrl : playUrl?.href;
  const label = cardDate(dateLabel, href);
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
  drawCard(context, label, checkCount, href);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/png') resolve(blob);
      else reject(new Error('The result could not be saved as a PNG image.'));
    }, 'image/png');
  });
}
