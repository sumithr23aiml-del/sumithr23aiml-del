import sharp from 'sharp';
import { buildFontCss } from './font.mjs';
import { renderIcon } from './icons.mjs';
import { escapeXml, renderSampleBadge, shortHash, wrapSvg, wrapText } from './theme.mjs';

// 5x7 pixel font for header name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

export async function processAvatarGrid(avatarPath) {
  const size = 40;
  const { data } = await sharp(avatarPath)
    .extract({ left: 230, top: 60, width: 740, height: 740 })
    .resize(size, size, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const lumas = new Float32Array(size * size);
  const isGrayBgCandidate = new Uint8Array(size * size);

  for (let i = 0; i < size * size; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    lumas[i] = luma;
    if (chroma <= 18 && luma >= 120 && luma <= 212) {
      isGrayBgCandidate[i] = 1;
    }
  }

  // Flood-fill from edges to mark only connected plain background as empty
  const isBg = new Uint8Array(size * size);
  const queue = [];
  for (let x = 0; x < size; x++) {
    for (const y of [0, size - 1]) {
      const idx = y * size + x;
      if (isGrayBgCandidate[idx] && !isBg[idx]) {
        isBg[idx] = 1;
        queue.push(idx);
      }
    }
  }
  for (let y = 0; y < size; y++) {
    for (const x of [0, size - 1]) {
      const idx = y * size + x;
      if (isGrayBgCandidate[idx] && !isBg[idx]) {
        isBg[idx] = 1;
        queue.push(idx);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % size;
    const y = Math.floor(idx / size);
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < size - 1 ? idx + 1 : -1,
      y > 0 ? idx - size : -1,
      y < size - 1 ? idx + size : -1,
    ];
    for (const n of neighbors) {
      if (n >= 0 && isGrayBgCandidate[n] && !isBg[n]) {
        isBg[n] = 1;
        queue.push(n);
      }
    }
  }

  let minL = 255;
  let maxL = 0;
  for (let i = 0; i < size * size; i++) {
    if (!isBg[i]) {
      if (lumas[i] < minL) minL = lumas[i];
      if (lumas[i] > maxL) maxL = lumas[i];
    }
  }
  const span = Math.max(1, maxL - minL);

  const grid = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      if (isBg[idx]) {
        row.push(-1); // empty square
      } else {
        const norm = (lumas[idx] - minL) / span; // 0 = darkest, 1 = brightest
        const shade = Math.min(6, Math.max(0, Math.floor(norm * 6.999)));
        row.push(shade); // 0 = darkest, 6 = brightest
      }
    }
    grid.push(row);
  }
  return grid;
}

// 1. HEADER CARD (1280 x 420)
export async function renderHeaderCard(config, avatarGrid, theme) {
  const width = 1280;
  const height = 420;
  const fontCss = await buildFontCss({
    regularText: config.location,
    boldText: config.role,
  });

  // Left: 40x40 portrait grid
  const portraitRects = [];
  const pX0 = 40;
  const pY0 = 40;
  const pPitch = 8.5;
  const pSize = 7.2;

  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shade = avatarGrid[y][x];
      let fill;
      if (shade === -1) {
        fill = theme.squares[0];
      } else {
        // Light mode: darker pixels (shade 0) -> darkest shade (index 6); bright skin (shade 6) -> index 0
        // Dark mode: darker pixels (shade 0) -> darkest shade (index 0); bright skin (shade 6) -> index 6
        const idx = theme.name === 'light' ? 6 - shade : shade;
        fill = theme.portrait[idx];
      }
      const delay = ((x + y) * 0.022).toFixed(3);
      portraitRects.push(
        `<rect class="sq-pop" style="animation-delay:${delay}s" x="${(pX0 + x * pPitch).toFixed(1)}" y="${(pY0 + y * pPitch).toFixed(1)}" width="${pSize}" height="${pSize}" rx="1.6" fill="${fill}"/>`
      );
    }
  }

  // Right: 5x7 pixel name on contribution grid
  const nameUpper = config.name.toUpperCase();
  const letters = [...nameUpper].map((ch) => PIXEL_FONT[ch] ?? PIXEL_FONT[' ']);
  const textCols = letters.length * 5 + Math.max(0, letters.length - 1);
  const padX = 4;
  const padY = 3;
  const cols = Math.max(43, textCols + padX * 2);
  const rows = 13;
  const startCol = Math.floor((cols - textCols) / 2);

  const nameMask = Array.from({ length: rows }, () => Array(cols).fill(false));
  letters.forEach((glyph, li) => {
    const colOffset = startCol + li * 6;
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] === '1') {
          nameMask[padY + r][colOffset + c] = true;
        }
      }
    }
  });

  const gX0 = 426;
  const gY0 = 42;
  const gPitch = 18;
  const gSize = 15;
  const nameRects = [];
  const nameCssRules = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pseudo = (r * 31 + c * 17 + r * c * 7) % 13;
      const baseLevel = pseudo < 7 ? 0 : pseudo < 11 ? 1 : 2;
      const baseFill = theme.squares[baseLevel];
      const rx = gX0 + c * gPitch;
      const ry = gY0 + r * gPitch;

      if (nameMask[r][c]) {
        const litFill = (r + c) % 4 === 0 ? theme.squares[4] : theme.squares[3];
        const cls = `nm-c${c}`;
        if (!nameCssRules[c]) {
          // Light up left-to-right, sweep soft highlight, hold, then reset to random base
          const tOn = (4 + c * 0.35).toFixed(2);
          const tOnEnd = (7 + c * 0.35).toFixed(2);
          const tSweep = (22 + c * 0.3).toFixed(2);
          const tSweepPeak = (25 + c * 0.3).toFixed(2);
          const tSweepEnd = (29 + c * 0.3).toFixed(2);
          nameCssRules[c] = `
            @keyframes nameLit_${c} {
              0%, ${tOn}% { fill: ${baseFill}; }
              ${tOnEnd}%, ${tSweep}% { fill: ${litFill}; }
              ${tSweepPeak}% { fill: ${theme.sweep}; }
              ${tSweepEnd}%, 84% { fill: ${litFill}; }
              90%, 100% { fill: ${baseFill}; }
            }
            .${cls} {
              fill: ${litFill};
              animation: nameLit_${c} 12s ease-in-out infinite;
            }
          `;
        }
        nameRects.push(
          `<rect class="${cls}" x="${rx}" y="${ry}" width="${gSize}" height="${gSize}" rx="3"/>`
        );
      } else {
        const delay = ((c * 0.015) + (r * 0.02)).toFixed(3);
        nameRects.push(
          `<rect class="sq-pop" style="animation-delay:${delay}s" x="${rx}" y="${ry}" width="${gSize}" height="${gSize}" rx="3" fill="${baseFill}"/>`
        );
      }
    }
  }

  const extraCss = nameCssRules.filter(Boolean).join('\n');

  const body = `
    <g id="portrait-grid">
      ${portraitRects.join('\n      ')}
    </g>
    <g id="name-grid">
      ${nameRects.join('\n      ')}
    </g>
    <g class="fade-in" style="animation-delay:0.8s">
      <text x="426" y="324" font-size="24" font-weight="700" fill="${theme.text}">${escapeXml(config.role)}</text>
      <rect x="426" y="346" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
      <rect x="429.5" y="349.5" width="5" height="5" rx="1" fill="${theme.bg}"/>
      <text x="446" y="357" font-size="15" font-weight="400" fill="${theme.muted}">${escapeXml(config.location)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    theme,
    title: `${config.name} - ${config.role}`,
  });
}

// 2. ABOUT CARD (1280 x 260)
export async function renderAboutCard(config, theme) {
  const width = 1280;
  const height = 260;
  const headerCmd = '$ git log --graph --oneline -n 4';
  const commits = config.about.map((msg, i) => ({
    hash: shortHash(msg),
    msg,
    isHead: i === 0,
  }));

  const boldChars = headerCmd + commits.map((c) => c.hash + (c.isHead ? ' (HEAD -> main)' : '')).join('');
  const regChars = commits.map((c) => c.msg).join('');
  const fontCss = await buildFontCss({ regularText: regChars, boldText: boldChars });

  const lineTop = 78;
  const rowStep = 44;
  const lineBottom = lineTop + (commits.length - 1) * rowStep;
  const lineLen = lineBottom - lineTop;

  const extraCss = `
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0.2; }
      18% { stroke-dashoffset: 0; opacity: 1; }
      82% { stroke-dashoffset: 0; opacity: 1; }
      88% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 12s ease-out infinite both;
    }
  `;

  const rowsSvg = commits.map((c, i) => {
    const y = lineTop + i * rowStep;
    const delay = (0.15 + i * 0.22).toFixed(2);
    const headTag = c.isHead
      ? `<tspan fill="${theme.highlight}" font-weight="700"> (HEAD -&gt; main)</tspan>`
      : '';
    return `
      <rect class="sq-pop" style="animation-delay:${delay}s" x="45" y="${y - 6}" width="12" height="12" rx="2.5" fill="${c.isHead ? theme.squares[4] : theme.squares[3]}"/>
      <g class="fade-in" style="animation-delay:${delay}s">
        <text x="74" y="${y + 4}" font-size="13.5" fill="${theme.text}">
          <tspan fill="${theme.highlight}" font-weight="700">${c.hash}</tspan>${headTag}
          <tspan fill="${theme.text}"> ${escapeXml(c.msg)}</tspan>
        </text>
      </g>
    `;
  });

  const body = `
    <g>
      <rect x="36" y="24" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
      <text x="58" y="35" font-size="14" font-weight="700" fill="${theme.muted}">${escapeXml(headerCmd)}</text>
    </g>
    <line class="branch-line" x1="51" y1="${lineTop}" x2="51" y2="${lineBottom}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round"/>
    ${rowsSvg.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss,
    body,
    theme,
    title: 'About - Git Log',
  });
}

// 3. STACK CARD (1280 x 436)
export async function renderStackCard(config, theme) {
  const width = 1280;
  const cols = 8;
  const rows = Math.ceil(config.stack.length / cols);
  const tileW = 134;
  const tileH = 104;
  const gapX = 18;
  const gapY = 16;
  const startX = 41;
  const startY = 66;
  const height = startY + rows * tileH + Math.max(0, rows - 1) * gapY + 26;

  const titleText = 'TECH STACK';
  const fontCss = await buildFontCss({
    regularText: '',
    boldText: titleText + config.stack.join(''),
  });

  const tiles = config.stack.map((name, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = startX + c * (tileW + gapX);
    const y = startY + r * (tileH + gapY);
    const delay = (idx * 0.08).toFixed(2);
    const iconSvg = renderIcon(name, theme.text, 34);
    return `
      <g class="flip-in" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="${x + 8}" y="${y + 8}" width="6" height="6" rx="1.5" fill="${theme.squares[2]}"/>
        <g transform="translate(${x + (tileW - 34) / 2}, ${y + 20})">
          ${iconSvg}
        </g>
        <text x="${x + tileW / 2}" y="${y + 84}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.text}">${escapeXml(name)}</text>
      </g>
    `;
  });

  const body = `
    <rect x="41" y="24" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
    <text x="62" y="35" font-size="14" font-weight="700" fill="${theme.muted}">${titleText}</text>
    ${tiles.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: 'Tech Stack',
  });
}

// 4. STATS CARD (630 x 360)
export async function renderStatsCard(data, theme) {
  const width = 630;
  const height = 360;
  const titleText = 'GITHUB STATS';
  const metrics = [
    { label: 'Commits', value: data.commits ?? 0 },
    { label: 'PRs', value: data.pullRequests ?? 0 },
    { label: 'Issues', value: data.issues ?? 0 },
    { label: 'Stars', value: data.stars ?? 0 },
    { label: 'Repos', value: data.repos ?? 0 },
  ];

  const boldChars =
    titleText +
    metrics.map((m) => String(m.value)).join('') +
    (data.isSample ? 'Sample data' : '');
  const regChars = metrics.map((m) => m.label).join('');
  const fontCss = await buildFontCss({ regularText: regChars, boldText: boldChars });

  const baseLineY = 294;
  const blockW = 62;
  const blockH = 17;
  const blockGap = 4;
  const maxBlocks = 10;
  const colPitch = 112;
  const startX = 60;

  const towers = metrics.map((m, mi) => {
    const blocks =
      m.value <= 0
        ? 1
        : Math.min(maxBlocks, Math.max(2, Math.round(Math.log10(m.value + 1) * 3.1)));
    const x = startX + mi * colPitch;
    const blockEls = [];

    for (let b = 0; b < blocks; b++) {
      const y = baseLineY - (b + 1) * blockH - b * blockGap;
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.9));
      const delay = (mi * 0.14 + b * 0.08).toFixed(2);
      blockEls.push(
        `<rect class="drop-in" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[shadeIdx]}"/>`
      );
    }

    const topY = baseLineY - blocks * (blockH + blockGap) - 8;
    const numDelay = (mi * 0.14 + blocks * 0.08 + 0.06).toFixed(2);

    return `
      ${blockEls.join('\n      ')}
      <text class="fade-in" style="animation-delay:${numDelay}s" x="${x + blockW / 2}" y="${topY}" text-anchor="middle" font-size="15" font-weight="700" fill="${theme.text}">${m.value}</text>
      <text x="${x + blockW / 2}" y="324" text-anchor="middle" font-size="12" font-weight="400" fill="${theme.muted}">${m.label}</text>
    `;
  });

  const body = `
    <rect x="30" y="24" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
    <text x="50" y="35" font-size="14" font-weight="700" fill="${theme.muted}">${titleText}</text>
    ${data.isSample ? renderSampleBadge(theme, 512, 18) : ''}
    <line x1="36" y1="${baseLineY + 6}" x2="594" y2="${baseLineY + 6}" stroke="${theme.border}" stroke-width="1"/>
    ${towers.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: 'GitHub Stats',
  });
}

// 5. LANGUAGES CARD (630 x 360)
export async function renderLanguagesCard(data, theme) {
  const width = 630;
  const height = 360;
  const titleText = 'LANGUAGES';

  const rawLangs = (data.languages ?? []).filter((l) => l.size > 0);
  const totalSize = rawLangs.reduce((s, l) => s + l.size, 0) || 1;
  const top = rawLangs.slice(0, 5);
  const restSize = rawLangs.slice(5).reduce((s, l) => s + l.size, 0);
  if (restSize > 0) {
    top.push({ name: 'Other', size: restSize });
  }

  // Largest-remainder rounding to sum to 100
  const exact = top.map((l) => ({
    name: l.name,
    raw: (l.size / totalSize) * 100,
  }));
  const floored = exact.map((e) => ({
    name: e.name,
    pct: Math.floor(e.raw),
    rem: e.raw - Math.floor(e.raw),
  }));
  let diff = 100 - floored.reduce((s, e) => s + e.pct, 0);
  const byRem = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < diff && i < byRem.length; i++) {
    byRem[i].pct += 1;
  }
  const slices = floored.filter((s) => s.pct > 0);

  const boldChars =
    titleText +
    slices.map((s) => `${s.name}${s.pct}%`).join('') +
    (data.isSample ? 'Sample data' : '');
  const fontCss = await buildFontCss({ regularText: '', boldText: boldChars });

  const squareColors = [];
  slices.forEach((s, idx) => {
    const color = theme.langPalette[idx % theme.langPalette.length];
    for (let k = 0; k < s.pct; k++) {
      squareColors.push(color);
    }
  });
  while (squareColors.length < 100) {
    squareColors.push(theme.squares[0]);
  }

  const gridX0 = 38;
  const gridY0 = 76;
  const sqSize = 21;
  const sqGap = 3;
  const gridEls = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX0 + c * (sqSize + sqGap);
    const y = gridY0 + r * (sqSize + sqGap);
    const delay = (i * 0.018).toFixed(3);
    gridEls.push(
      `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${squareColors[i]}"/>`
    );
  }

  const legendEls = slices.map((s, idx) => {
    const color = theme.langPalette[idx % theme.langPalette.length];
    const y = 92 + idx * 38;
    const delay = (0.3 + idx * 0.12).toFixed(2);
    return `
      <g class="fade-in" style="animation-delay:${delay}s">
        <rect x="326" y="${y}" width="16" height="16" rx="3" fill="${color}"/>
        <text x="354" y="${y + 13}" font-size="13.5" font-weight="700" fill="${theme.text}">${escapeXml(s.name)}</text>
        <text x="588" y="${y + 13}" text-anchor="end" font-size="13.5" font-weight="700" fill="${theme.muted}">${s.pct}%</text>
      </g>
    `;
  });

  const body = `
    <rect x="30" y="24" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
    <text x="50" y="35" font-size="14" font-weight="700" fill="${theme.muted}">${titleText}</text>
    ${data.isSample ? renderSampleBadge(theme, 512, 18) : ''}
    ${gridEls.join('\n    ')}
    ${legendEls.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: 'Top Languages',
  });
}

// 6. STREAK & CALENDAR CARD (1280 x 260)
function computeStreaks(weeks) {
  const days = [];
  for (const w of weeks ?? []) {
    for (const d of w.contributionDays ?? []) {
      days.push(d);
    }
  }
  if (days.length === 0) {
    return {
      days: [],
      total: 0,
      longest: { count: 0, start: '', end: '', indices: new Set() },
      current: { count: 0, start: '', end: '' },
    };
  }

  let bestCount = 0;
  let bestStart = 0;
  let bestEnd = -1;

  let runCount = 0;
  let runStart = 0;
  let total = 0;

  for (let i = 0; i < days.length; i++) {
    const c = days[i].contributionCount ?? 0;
    total += c;
    if (c > 0) {
      if (runCount === 0) runStart = i;
      runCount++;
      if (runCount >= bestCount) {
        bestCount = runCount;
        bestStart = runStart;
        bestEnd = i;
      }
    } else {
      runCount = 0;
    }
  }

  const longestIndices = new Map();
  for (let i = bestStart; i <= bestEnd; i++) {
    longestIndices.set(days[i].date, i - bestStart);
  }

  // Current streak (walk backwards from last day; allow today=0 if yesterday>0)
  let curEnd = days.length - 1;
  if (curEnd > 0 && (days[curEnd].contributionCount ?? 0) === 0) {
    curEnd--;
  }
  let curCount = 0;
  let curStart = curEnd;
  while (curStart >= 0 && (days[curStart].contributionCount ?? 0) > 0) {
    curCount++;
    curStart--;
  }
  curStart++;

  return {
    days,
    total,
    longest: {
      count: bestCount,
      start: bestCount > 0 ? days[bestStart].date : '',
      end: bestCount > 0 ? days[bestEnd].date : '',
      indices: longestIndices,
    },
    current: {
      count: curCount,
      start: curCount > 0 ? days[curStart].date : '',
      end: curCount > 0 ? days[curEnd].date : '',
    },
  };
}

function levelIndex(level) {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    default:
      return 0;
  }
}

export async function renderStreakCard(data, theme) {
  const width = 1280;
  const height = 260;
  const titleText = 'CONTRIBUTIONS & STREAK';
  const weeks = data.calendar?.weeks ?? [];
  const stats = computeStreaks(weeks);
  const total = data.calendar?.totalContributions ?? stats.total;

  const firstDate = stats.days[0]?.date ?? '';
  const lastDate = stats.days[stats.days.length - 1]?.date ?? '';
  const totalRange = firstDate && lastDate ? `${firstDate} to ${lastDate}` : 'Past 12 months';
  const curRange = stats.current.count > 0 ? `${stats.current.start} to ${stats.current.end}` : 'No active streak';
  const longRange = stats.longest.count > 0 ? `${stats.longest.start} to ${stats.longest.end}` : 'No streak';

  const statBlocks = [
    { label: 'Total Contributions', value: `${total}`, sub: totalRange },
    { label: 'Current Streak', value: `${stats.current.count} days`, sub: curRange },
    { label: 'Longest Streak', value: `${stats.longest.count} days`, sub: longRange },
  ];

  const boldChars =
    titleText +
    statBlocks.map((b) => b.value + b.label).join('') +
    (data.isSample ? 'Sample data' : '');
  const regChars = statBlocks.map((b) => b.sub).join('');
  const fontCss = await buildFontCss({ regularText: regChars, boldText: boldChars });

  const calX0 = 36;
  const calY0 = 80;
  const sqSize = 12;
  const sqGap = 3;
  const calRects = [];
  const streakCss = [];

  weeks.slice(-53).forEach((w, wi) => {
    (w.contributionDays ?? []).forEach((d, di) => {
      const x = calX0 + wi * (sqSize + sqGap);
      const y = calY0 + di * (sqSize + sqGap);
      const lvl = levelIndex(d.contributionLevel);
      const baseFill = theme.squares[lvl];
      const streakStep = stats.longest.indices.get(d.date);

      if (streakStep !== undefined) {
        const cls = `st-${streakStep}`;
        const tStart = (14 + streakStep * 0.45).toFixed(2);
        const tPeak = (17 + streakStep * 0.45).toFixed(2);
        streakCss.push(`
          @keyframes streakLit_${streakStep} {
            0%, 2% { opacity: 0; transform: scale(0.3); fill: ${baseFill}; }
            6%, ${tStart}% { opacity: 1; transform: scale(1); fill: ${baseFill}; }
            ${tPeak}%, 82% { opacity: 1; transform: scale(1.12); fill: ${theme.squares[4]}; stroke: ${theme.text}; stroke-width: 1.2; }
            88%, 100% { opacity: 0; transform: scale(0.3); fill: ${baseFill}; stroke: none; }
          }
          .${cls} {
            transform-box: fill-box;
            transform-origin: center;
            fill: ${theme.squares[4]};
            stroke: ${theme.text};
            stroke-width: 1.2;
            animation: streakLit_${streakStep} 12s ease-out infinite both;
          }
        `);
        calRects.push(
          `<rect class="${cls}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5"/>`
        );
      } else {
        const delay = (wi * 0.02 + di * 0.015).toFixed(3);
        calRects.push(
          `<rect class="sq-pop" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.5" fill="${baseFill}"/>`
        );
      }
    });
  });

  const statSvg = statBlocks.map((b, i) => {
    const y = 62 + i * 60;
    const delay = (0.4 + i * 0.16).toFixed(2);
    return `
      <g class="fade-in" style="animation-delay:${delay}s">
        <rect x="866" y="${y}" width="378" height="50" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <rect x="878" y="${y + 19}" width="10" height="10" rx="2" fill="${i === 2 ? theme.squares[4] : theme.squares[3]}"/>
        <text x="898" y="${y + 22}" font-size="11.5" font-weight="700" fill="${theme.muted}">${escapeXml(b.label)}</text>
        <text x="898" y="${y + 39}" font-size="11" font-weight="400" fill="${theme.muted}">${escapeXml(b.sub)}</text>
        <text x="1228" y="${y + 31}" text-anchor="end" font-size="17" font-weight="700" fill="${theme.text}">${escapeXml(b.value)}</text>
      </g>
    `;
  });

  const body = `
    <rect x="36" y="24" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
    <text x="56" y="35" font-size="14" font-weight="700" fill="${theme.muted}">${escapeXml(titleText)}</text>
    ${data.isSample ? renderSampleBadge(theme, 1150, 18) : ''}
    ${calRects.join('\n    ')}
    ${statSvg.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    extraCss: streakCss.join('\n'),
    body,
    theme,
    title: 'Contributions and Streak',
  });
}

// 7A. PROJECTS HEADING (1280 x 72)
export async function renderProjectsHeading(theme) {
  const width = 1280;
  const height = 72;
  const titleText = 'PROJECTS';
  const fontCss = await buildFontCss({ regularText: '', boldText: titleText });

  const squares = Array.from({ length: 12 }, (_, i) => {
    const shade = theme.squares[1 + (i % 4)];
    const delay = (i * 0.06).toFixed(2);
    return `<rect class="sq-pop" style="animation-delay:${delay}s" x="${1020 + i * 18}" y="30" width="12" height="12" rx="2.5" fill="${shade}"/>`;
  });

  const body = `
    <rect x="36" y="30" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
    <text x="58" y="41" font-size="16" font-weight="700" fill="${theme.text}">${titleText}</text>
    ${squares.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: 'Projects',
  });
}

// 7B. PROJECT CARD (630 x 250)
export async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 250;
  const descLines = wrapText(project.description, 62).slice(0, 3);
  if (wrapText(project.description, 62).length > 3) {
    descLines[2] = descLines[2].slice(0, Math.max(0, descLines[2].length - 3)) + '...';
  }

  const boldChars = project.name + project.tags.join('');
  const regChars = descLines.join('') + project.language;
  const fontCss = await buildFontCss({ regularText: regChars, boldText: boldChars });

  const cornerSquares = [0, 1, 2, 3].map((i) => {
    const delay = (0.05 * i + index * 0.04).toFixed(2);
    return `<rect class="sq-pop" style="animation-delay:${delay}s" x="${546 + i * 14}" y="26" width="10" height="10" rx="2" fill="${theme.squares[i + 1]}"/>`;
  });

  const descSvg = descLines.map(
    (line, li) =>
      `<text x="30" y="${84 + li * 22}" font-size="13" font-weight="400" fill="${theme.muted}">${escapeXml(line)}</text>`
  );

  let tagX = 30;
  const tagsSvg = project.tags.map((tag, ti) => {
    const tagW = tag.length * 7.2 + 20;
    const x = tagX;
    tagX += tagW + 8;
    const delay = (0.25 + ti * 0.08).toFixed(2);
    return `
      <g class="fade-in" style="animation-delay:${delay}s">
        <rect x="${x}" y="192" width="${tagW.toFixed(1)}" height="24" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${(x + tagW / 2).toFixed(1)}" y="208" text-anchor="middle" font-size="11" font-weight="700" fill="${theme.text}">${escapeXml(tag)}</text>
      </g>
    `;
  });

  const body = `
    <g class="fade-in" style="animation-delay:0.08s">
      <rect x="30" y="26" width="16" height="16" rx="3" fill="${theme.highlight}"/>
      <rect x="35" y="31" width="6" height="6" rx="1" fill="${theme.bg}"/>
      <text x="56" y="40" font-size="17" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
    </g>
    ${cornerSquares.join('\n    ')}
    <g class="fade-in" style="animation-delay:0.16s">
      ${descSvg.join('\n      ')}
    </g>
    <g class="fade-in" style="animation-delay:0.22s">
      <rect x="30" y="162" width="10" height="10" rx="2" fill="${theme.squares[3]}"/>
      <text x="46" y="171" font-size="12" font-weight="400" fill="${theme.text}">${escapeXml(project.language)}</text>
    </g>
    ${tagsSvg.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: project.name,
  });
}

// 8. LINK BUTTON CARD (296 x 96)
export async function renderLinkCard(link, index, theme) {
  const width = 296;
  const height = 96;
  const fontCss = await buildFontCss({
    regularText: link.handle,
    boldText: link.name,
  });

  const iconSvg = renderIcon(link.name, theme.text, 24);
  const squares = [0, 1, 2].map((i) => {
    const delay = (index * 0.1 + i * 0.08).toFixed(2);
    return `<rect class="sq-pop" style="animation-delay:${delay}s" x="${246 + i * 12}" y="18" width="8" height="8" rx="1.5" fill="${theme.squares[i + 2]}"/>`;
  });

  const body = `
    <g class="flip-in" style="animation-delay:${(index * 0.1).toFixed(2)}s">
      <rect x="20" y="22" width="52" height="52" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <g transform="translate(34, 36)">
        ${iconSvg}
      </g>
    </g>
    <g class="fade-in" style="animation-delay:${(index * 0.1 + 0.1).toFixed(2)}s">
      <text x="86" y="44" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.name)}</text>
      <text x="86" y="64" font-size="11.5" font-weight="400" fill="${theme.muted}">${escapeXml(link.handle)}</text>
    </g>
    ${squares.join('\n    ')}
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: `${link.name} - ${link.handle}`,
  });
}

// 9. FOOTER CARD (1280 x 110)
export async function renderFooterCard(theme) {
  const width = 1280;
  const height = 110;
  const cmdText = '$ git push origin main';
  const doneText = 'Everything up-to-date';
  const fontCss = await buildFontCss({
    regularText: doneText,
    boldText: cmdText,
  });

  const barCount = 34;
  const barX0 = 36;
  const barY = 62;
  const sqSize = 18;
  const sqGap = 5;
  const barSquares = Array.from({ length: barCount }, (_, i) => {
    const delay = (0.25 + i * 0.045).toFixed(3);
    const shade = theme.squares[1 + Math.floor((i / (barCount - 1)) * 3.99)];
    return `<rect class="sq-pop" style="animation-delay:${delay}s" x="${barX0 + i * (sqSize + sqGap)}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${shade}"/>`;
  });

  const body = `
    <g class="fade-in" style="animation-delay:0.05s">
      <rect x="36" y="26" width="12" height="12" rx="2.5" fill="${theme.highlight}"/>
      <text x="58" y="37" font-size="14" font-weight="700" fill="${theme.text}">${cmdText}</text>
    </g>
    ${barSquares.join('\n    ')}
    <g class="fade-in" style="animation-delay:1.9s">
      <rect x="836" y="64" width="14" height="14" rx="3" fill="${theme.squares[4]}"/>
      <text x="860" y="76" font-size="14" font-weight="400" fill="${theme.muted}">${doneText}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    fontCss,
    body,
    theme,
    title: 'git push origin main - Everything up-to-date',
  });
}
