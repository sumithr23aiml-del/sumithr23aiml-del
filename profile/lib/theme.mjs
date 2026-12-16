import { createHash } from 'node:crypto';

export const THEMES = {
  light: {
    name: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    // 7 shades for avatar portrait: light skin -> dark hair/shadows
    portrait: ['#FAD8D3', '#F5B5AD', '#EE8B82', '#E5514C', '#D81920', '#AE0D13', '#7A060B'],
    // Distinct colors for languages 10x10 grid & legend
    langPalette: ['#9A0B10', '#E1141A', '#F08A80', '#C44D46', '#7A5E5A', '#F7C6BF'],
    highlight: '#E1141A',
    sweep: '#FFF4F2',
  },
  dark: {
    name: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    // Flipped 7 shades for avatar portrait: dark hair/shadows -> bright skin highlights
    portrait: ['#3E090D', '#610E13', '#8A1118', '#B8131B', '#E1141A', '#F13B40', '#FF6E72'],
    // Distinct colors for languages 10x10 grid & legend
    langPalette: ['#FF5A5E', '#E1141A', '#9A1218', '#F08A80', '#A98F8B', '#5A0D12'],
    highlight: '#FF5A5E',
    sweep: '#FFD6D7',
  },
};

export function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function shortHash(text) {
  return createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

export function wrapText(text, maxChars) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderSampleBadge(theme, x, y) {
  return `
    <g class="sample-badge" transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="94" height="22" rx="4" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="7" y="7" width="8" height="8" rx="1.5" fill="${theme.squares[2]}"/>
      <text x="20" y="15" font-size="10" font-weight="700" fill="${theme.muted}">Sample data</text>
    </g>
  `;
}

export function wrapSvg({ width, height, fontCss, extraCss, body, theme, title }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
${fontCss}
    svg {
      font-family: 'JetBrains Mono', monospace;
    }
    text {
      font-family: 'JetBrains Mono', monospace;
    }
    @keyframes popIn {
      0% { opacity: 0; transform: scale(0.25); }
      4% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      88% { opacity: 0; transform: scale(0.25); }
      100% { opacity: 0; transform: scale(0.25); }
    }
    @keyframes fadeSlide {
      0% { opacity: 0; transform: translateY(6px); }
      5% { opacity: 1; transform: translateY(0); }
      82% { opacity: 1; transform: translateY(0); }
      88% { opacity: 0; transform: translateY(-4px); }
      100% { opacity: 0; transform: translateY(-4px); }
    }
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-16px); }
      5% { opacity: 1; transform: translateY(0); }
      82% { opacity: 1; transform: translateY(0); }
      88% { opacity: 0; transform: translateY(6px); }
      100% { opacity: 0; transform: translateY(6px); }
    }
    @keyframes flipTile {
      0% { opacity: 0; transform: scaleX(0.05); }
      5% { opacity: 1; transform: scaleX(1); }
      82% { opacity: 1; transform: scaleX(1); }
      88% { opacity: 0; transform: scaleX(0.05); }
      100% { opacity: 0; transform: scaleX(0.05); }
    }
    .sq-pop {
      transform-box: fill-box;
      transform-origin: center;
      animation: popIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .fade-in {
      animation: fadeSlide 12s ease-out infinite both;
    }
    .drop-in {
      animation: dropBlock 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .flip-in {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipTile 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
${extraCss ?? ''}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>
${body}
</svg>
`;
}
