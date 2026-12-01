import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const destination = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('dist/ridge-relay.html', root));

const [markup, css, app, engine, card, locale, qr, license, notices] = await Promise.all(
  ['index.html', 'styles.css', 'src/app.mjs', 'src/puzzle.mjs', 'src/card.mjs', 'src/locale.mjs', 'src/qr.mjs', 'LICENSE', 'THIRD-PARTY-NOTICES.md']
    .map((name) => readFile(new URL(name, root), 'utf8')),
);

function replaceOne(source, pattern, replacement) {
  if ([...source.matchAll(pattern)].length !== 1) {
    throw new Error(`Expected one reference matching ${pattern}`);
  }
  return source.replace(pattern, replacement);
}

function asModuleUrl(code) {
  return JSON.stringify(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const withEngine = replaceOne(app, /(['"])\.\/puzzle\.mjs\1/g, () => asModuleUrl(engine));
const cardWithEngine = replaceOne(card, /(['"])\.\/puzzle\.mjs\1/g, () => asModuleUrl(engine));
const inlinedCard = replaceOne(cardWithEngine, /(['"])\.\/qr\.mjs\1/g, () => asModuleUrl(qr));
const withCard = replaceOne(withEngine, /(['"])\.\/card\.mjs\1/g, () => asModuleUrl(inlinedCard));
const inlinedApp = replaceOne(withCard, /(['"])\.\/locale\.mjs\1/g, () => asModuleUrl(locale));
const safeScript = inlinedApp.replace(/<\/script/gi, '<\\/script');
const webInstallTags = [
  /^  <link rel="manifest" href="\.\/manifest\.webmanifest">\r?\n/gm,
  /^  <link rel="apple-touch-icon" href="\.\/assets\/icon-192\.png">\r?\n/gm,
  /^  <link rel="icon" type="image\/png" href="\.\/assets\/icon-192\.png">\r?\n/gm,
  /^  <script defer src="\.\/pwa\.js"><\/script>\r?\n/gm,
];
const portableMarkup = webInstallTags.reduce((source, tag) => replaceOne(source, tag, ''), markup);
const withStyle = replaceOne(portableMarkup, /<link\b[^>]*\bhref=['"](?:\.\/)?styles\.css['"][^>]*>/gi,
  () => `<style>\n${css}\n</style>`);
const html = replaceOne(withStyle, /<script\b[^>]*\bsrc=['"](?:\.\/)?src\/app\.mjs['"][^>]*>\s*<\/script>/gi,
  () => `<script type="module">\n${safeScript}\n</script>`);

await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, `${html.trimEnd()}\n<!--\n${license.trim()}\n\n${notices.trim()}\n-->\n`);
console.log(destination);
