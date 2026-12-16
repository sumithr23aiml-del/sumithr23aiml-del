import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, '../fonts');

let regularBuf = null;
let boldBuf = null;

async function loadFonts() {
  if (!regularBuf) {
    regularBuf = await readFile(path.join(FONTS_DIR, 'JetBrainsMono-Regular.ttf'));
  }
  if (!boldBuf) {
    boldBuf = await readFile(path.join(FONTS_DIR, 'JetBrainsMono-Bold.ttf'));
  }
}

function uniqueChars(text) {
  return [...new Set([...String(text)])].join('');
}

export async function buildFontCss({ regularText = '', boldText = '' }) {
  await loadFonts();
  const rules = [];

  const regChars = uniqueChars(regularText);
  if (regChars.length > 0) {
    const sub = await subsetFont(regularBuf, regChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(sub).toString('base64');
    rules.push(`    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 400;
      src: url('data:font/woff2;base64,${b64}') format('woff2');
    }`);
  }

  const boldChars = uniqueChars(boldText);
  if (boldChars.length > 0) {
    const sub = await subsetFont(boldBuf, boldChars, { targetFormat: 'woff2' });
    const b64 = Buffer.from(sub).toString('base64');
    rules.push(`    @font-face {
      font-family: 'JetBrains Mono';
      font-style: normal;
      font-weight: 700;
      src: url('data:font/woff2;base64,${b64}') format('woff2');
    }`);
  }

  return rules.join('\n');
}
