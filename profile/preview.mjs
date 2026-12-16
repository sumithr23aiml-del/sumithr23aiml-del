import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT ?? 4173);

const config = JSON.parse(await readFile(path.join(__dirname, 'config.json'), 'utf8'));

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function renderReadmeSection(mode) {
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const fg = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';

  const img = (base, width, alt) =>
    `<img src="/profile/cards/${base}-${mode}.svg" width="${width}" alt="${alt}" style="vertical-align:top;">`;

  const projectRows = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects.slice(i, i + 2).map((p) =>
      `<a href="${p.url}" target="_blank" rel="noreferrer">${img(`project-${slugify(p.name)}`, '49%', p.name)}</a>`
    );
    projectRows.push(`<div class="row pair">${pair.join(' ')}</div>`);
  }

  const linksRow = config.links
    .map((l) => `<a href="${l.url}" target="_blank" rel="noreferrer">${img(`link-${slugify(l.name)}`, '23%', l.name)}</a>`)
    .join(' ');

  return `
    <section class="gh-frame" style="background:${bg};color:${fg};border:1px solid ${border};">
      <div class="gh-label">${mode.toUpperCase()} MODE (GitHub README width: 896px)</div>
      <div class="gh-readme">
        <div class="row">${img('header', '100%', 'Header')}</div>
        <div class="row">${img('about', '100%', 'About')}</div>
        <div class="row">${img('stack', '100%', 'Tech Stack')}</div>
        <div class="row pair">
          ${img('stats', '49%', 'GitHub Stats')}
          ${img('languages', '49%', 'Languages')}
        </div>
        <div class="row">${img('streak', '100%', 'Streak')}</div>
        <div class="row">${img('projects-heading', '100%', 'Projects')}</div>
        ${projectRows.join('\n')}
        <div class="row links">${linksRow}</div>
        <div class="row">${img('footer', '100%', 'Footer')}</div>
      </div>
    </section>
  `;
}

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${config.name} — GitHub Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: #1a1617;
      color: #f4ece8;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 32px;
    }
    .gh-frame {
      width: 100%;
      max-width: 960px;
      border-radius: 10px;
      padding: 20px 32px 32px;
    }
    .gh-label {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      opacity: 0.7;
      margin-bottom: 16px;
    }
    .gh-readme {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .row {
      width: 100%;
      text-align: center;
    }
    .row.pair, .row.links {
      display: flex;
      justify-content: center;
      gap: 1.5%;
      flex-wrap: nowrap;
    }
    .row.pair a {
      width: 49%;
      display: inline-block;
    }
    .row.pair a img {
      width: 100%;
    }
    .row.links a {
      width: 23%;
      display: inline-block;
    }
    .row.links a img {
      width: 100%;
    }
    img {
      display: inline-block;
      height: auto;
    }
  </style>
</head>
<body>
  ${renderReadmeSection('light')}
  ${renderReadmeSection('dark')}
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url ?? '/').split('?')[0];
  if (urlPath === '/' || urlPath === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (urlPath.startsWith('/profile/cards/') && urlPath.endsWith('.svg')) {
    const filePath = path.join(ROOT, urlPath.slice(1));
    try {
      const svg = await readFile(filePath, 'utf8');
      res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
      res.end(svg);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
