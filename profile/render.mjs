import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEMES, escapeXml } from './lib/theme.mjs';
import { getSampleGithubData } from './lib/sample-data.mjs';
import {
  processAvatarGrid,
  renderHeaderCard,
  renderAboutCard,
  renderStackCard,
  renderStatsCard,
  renderLanguagesCard,
  renderStreakCard,
  renderProjectsHeading,
  renderProjectCard,
  renderLinkCard,
  renderFooterCard,
} from './lib/cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');
const README_PATH = path.join(ROOT, 'README.md');

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function pictureTag(baseName, alt, widthAttr) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg"><img alt="${escapeXml(alt)}" src="profile/cards/${baseName}-light.svg" width="${widthAttr}"></picture>`;
}

const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));

let githubData;
if (existsSync(DATA_PATH)) {
  githubData = JSON.parse(await readFile(DATA_PATH, 'utf8'));
  githubData.isSample = false;
} else {
  githubData = getSampleGithubData(config.username);
}

const avatarPath = path.resolve(ROOT, config.avatar);
const avatarGrid = await processAvatarGrid(avatarPath);

await mkdir(CARDS_DIR, { recursive: true });

async function writeCardPair(baseName, renderFn) {
  const [lightSvg, darkSvg] = await Promise.all([
    renderFn(THEMES.light),
    renderFn(THEMES.dark),
  ]);
  await Promise.all([
    writeFile(path.join(CARDS_DIR, `${baseName}-light.svg`), lightSvg, 'utf8'),
    writeFile(path.join(CARDS_DIR, `${baseName}-dark.svg`), darkSvg, 'utf8'),
  ]);
}

await Promise.all([
  writeCardPair('header', (t) => renderHeaderCard(config, avatarGrid, t)),
  writeCardPair('about', (t) => renderAboutCard(config, t)),
  writeCardPair('stack', (t) => renderStackCard(config, t)),
  writeCardPair('stats', (t) => renderStatsCard(githubData, t)),
  writeCardPair('languages', (t) => renderLanguagesCard(githubData, t)),
  writeCardPair('streak', (t) => renderStreakCard(githubData, t)),
  writeCardPair('projects-heading', (t) => renderProjectsHeading(t)),
  writeCardPair('footer', (t) => renderFooterCard(t)),
  ...config.projects.map((proj, i) =>
    writeCardPair(`project-${slugify(proj.name)}`, (t) => renderProjectCard(proj, i, t))
  ),
  ...config.links.map((link, i) =>
    writeCardPair(`link-${slugify(link.name)}`, (t) => renderLinkCard(link, i, t))
  ),
]);

// Build README.md
const projectPairs = [];
for (let i = 0; i < config.projects.length; i += 2) {
  const pair = config.projects.slice(i, i + 2).map((proj) => {
    const base = `project-${slugify(proj.name)}`;
    return `<a href="${escapeXml(proj.url)}">${pictureTag(base, `${proj.name} - ${proj.description}`, '49%')}</a>`;
  });
  projectPairs.push(`<p align="center">\n  ${pair.join('\n  ')}\n</p>`);
}

const linkButtons = config.links.map((link) => {
  const base = `link-${slugify(link.name)}`;
  return `<a href="${escapeXml(link.url)}">${pictureTag(base, `${link.name} (${link.handle})`, '23%')}</a>`;
});

const readme = `<p align="center">
  ${pictureTag('header', `${config.name} - ${config.role} in ${config.location}`, '100%')}
</p>

<p align="center">
  ${pictureTag('about', 'About - Git log timeline', '100%')}
</p>

<p align="center">
  ${pictureTag('stack', `Tech Stack: ${config.stack.join(', ')}`, '100%')}
</p>

<p align="center">
  ${pictureTag('stats', 'GitHub Stats: commits, PRs, issues, stars, and repos', '49%')}
  ${pictureTag('languages', 'Top Languages distribution', '49%')}
</p>

<p align="center">
  ${pictureTag('streak', 'GitHub contribution calendar and streak stats', '100%')}
</p>

<p align="center">
  ${pictureTag('projects-heading', 'Projects', '100%')}
</p>

${projectPairs.join('\n\n')}

<p align="center">
  ${linkButtons.join('\n  ')}
</p>

<p align="center">
  ${pictureTag('footer', 'git push origin main - Everything up-to-date', '100%')}
</p>
`;

await writeFile(README_PATH, readme, 'utf8');
console.log(`Rendered SVG cards to profile/cards/ and updated README.md (${githubData.isSample ? 'sample data' : 'live GitHub data'}).`);
