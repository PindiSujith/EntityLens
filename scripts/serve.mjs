import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

// Local development only. Explicit files; no directory listing or arbitrary paths.
const root = new URL('../', import.meta.url);
const routes = new Map([
  ['/','index.html'], ['/index.html','index.html'], ['/styles.css','styles.css'],
  ['/data/companies.csv','data/companies.csv'], ['/src/web/app.mjs','src/web/app.mjs'],
  ['/src/directory.mjs','src/directory.mjs'],
  ['/src/search.mjs','src/search.mjs'], ['/src/registry.mjs','src/registry.mjs'],
  ['/src/similarity.mjs','src/similarity.mjs'], ['/src/identity.mjs','src/identity.mjs'],
  ['/data/evaluation.json','data/evaluation.json']
]);
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript', csv: 'text/csv', json: 'application/json' };
const port = Number(process.env.PORT || 4173);
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  const file = routes.get(path);
  if (!file) { res.writeHead(404).end('Not found'); return; }
  try {
    const bytes = await readFile(new URL(file, root));
    res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? '' : bytes);
  } catch { res.writeHead(500).end('Unable to load file'); }
});
server.listen(port, '127.0.0.1', () => console.log('EntityLens: http://localhost:' + port));
