import * as si from 'simple-icons';

const SLUG_MAP = {
  python: 'siPython',
  pytorch: 'siPytorch',
  langgraph: 'siLanggraph',
  'gemini api': 'siGooglegemini',
  streamlit: 'siStreamlit',
  fastapi: 'siFastapi',
  react: 'siReact',
  'next.js': 'siNextdotjs',
  typescript: 'siTypescript',
  'node.js': 'siNodedotjs',
  sqlite: 'siSqlite',
  mysql: 'siMysql',
  postgresql: 'siPostgresql',
  docker: 'siDocker',
  git: 'siGit',
  'tailwind css': 'siTailwindcss',
  linux: 'siLinux',
  instagram: 'siInstagram',
  github: 'siGithub',
  email: 'siGmail',
};

// Simple line icons (24x24 viewBox) when simple-icons does not include a brand
const LINE_ICONS = {
  linkedin: (color) => `
    <rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>
    <line x1="7.5" y1="10.5" x2="7.5" y2="17" stroke="${color}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="7.5" cy="7.2" r="1.1" fill="${color}"/>
    <path d="M11.5 17v-6.5M11.5 13c0-1.6 1.2-2.7 2.7-2.7s2.3 1 2.3 2.7V17" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  fallback: (color) => `
    <rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>
    <rect x="8" y="8" width="8" height="8" rx="1.5" fill="none" stroke="${color}" stroke-width="1.8"/>
  `,
};

export function renderIcon(name, color, size = 24) {
  const key = String(name).trim().toLowerCase();
  const siKey = SLUG_MAP[key];
  if (siKey && si[siKey]) {
    const icon = si[siKey];
    const scale = size / 24;
    return `<g transform="scale(${scale.toFixed(4)})"><path d="${icon.path}" fill="${color}"/></g>`;
  }
  const lineFn = LINE_ICONS[key] ?? LINE_ICONS.fallback;
  const scale = size / 24;
  return `<g transform="scale(${scale.toFixed(4)})">${lineFn(color)}</g>`;
}
