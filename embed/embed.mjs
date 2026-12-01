import { dayKey, parsePuzzleId } from '../src/puzzle.mjs';

const publicGame = 'https://yhqt-code.github.io/hanziva-ridge-relay/';
const localGame = new URL('../', import.meta.url);

const dateField = document.querySelector('#date-field');
const dateInput = document.querySelector('#puzzle-date');
const dateError = document.querySelector('#date-error');
const snippet = document.querySelector('#embed-code');
const copyButton = document.querySelector('#copy-code');
const copyStatus = document.querySelector('#copy-status');
const preview = document.querySelector('#puzzle-preview');
const emptyPreview = document.querySelector('#preview-empty');
const openPuzzle = document.querySelector('#open-puzzle');
const modes = document.querySelectorAll('input[name="puzzle-mode"]');

function puzzleUrl(base, date, embedded = false) {
  const url = new URL(base);
  if (embedded) url.searchParams.set('embed', '1');
  if (date) url.searchParams.set('day', date);
  return url.href;
}

function puzzleDate(value, today) {
  const date = parsePuzzleId(value);
  return date && date !== 'practice' && date >= dateInput.min && date <= today ? date : null;
}

function update() {
  const today = dayKey();
  dateInput.max = today;
  const pinned = document.querySelector('input[name="puzzle-mode"]:checked').value === 'pinned';
  const date = pinned ? puzzleDate(dateInput.value, today) : null;
  const invalid = pinned && !date;

  dateField.hidden = dateInput.disabled = !pinned;
  dateInput.setAttribute('aria-invalid', String(invalid));
  dateError.hidden = !invalid;
  dateError.textContent = invalid ? 'Choose today or an earlier UTC date.' : '';
  copyStatus.textContent = '';
  copyButton.disabled = invalid;
  preview.hidden = openPuzzle.hidden = invalid;
  emptyPreview.hidden = !invalid;
  if (invalid) {
    snippet.value = '';
    return;
  }

  const title = date ? `Ridge Relay puzzle for ${date}` : 'Ridge Relay daily puzzle';
  const src = puzzleUrl(publicGame, date, true).replaceAll('&', '&amp;');
  snippet.value = [
    `<iframe src="${src}"`,
    `  title="${title}"`,
    '  width="700" height="760" loading="lazy"',
    '  referrerpolicy="no-referrer"',
    '  style="display:block;width:100%;max-width:700px;border:0">',
    '</iframe>',
  ].join('\n');

  openPuzzle.href = puzzleUrl(localGame, date);
  preview.title = `${title} preview`;
  const previewUrl = puzzleUrl(localGame, date, true);
  if (preview.src !== previewUrl) preview.src = previewUrl;
}

async function copyEmbed() {
  const value = snippet.value;
  try {
    await navigator.clipboard.writeText(value);
    if (snippet.value === value) copyStatus.textContent = 'Embed HTML copied.';
  } catch {
    if (snippet.value !== value) return;
    snippet.focus();
    snippet.select();
    copyStatus.textContent = 'Embed HTML selected. Use your device’s copy command.';
  }
}

const today = dayKey();
const initialDate = puzzleDate(new URL(window.location.href).searchParams.get('day'), today);
dateInput.value = initialDate ?? today;
if (initialDate) document.querySelector('input[value="pinned"]').checked = true;
for (const mode of modes) mode.addEventListener('change', update);
dateInput.addEventListener('input', update);
copyButton.addEventListener('click', copyEmbed);
update();
document.querySelector('#embed-workbench').hidden = false;
