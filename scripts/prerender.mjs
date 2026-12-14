import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const clientDir = path.join(root, 'build');
const serverDir = path.join(root, 'build', 'server');

// Find the SSR bundle entry: the file that imports 'react-dom/server'.
function findServerEntry(dir) {
  const results = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.match(/\.(mjs|js)$/)) results.push(full);
    }
  };
  walk(dir);
  for (const file of results) {
    if (fs.readFileSync(file, 'utf8').includes('react-dom/server')) return file;
  }
  return results[0];
}

const serverEntry = pathToFileURL(findServerEntry(serverDir)).href;
const { default: render } = await import(serverEntry);

const ROUTES = [
  { url: '/', output: 'index.html' },
  { url: '/productos', output: 'productos/index.html' },
  { url: '/como-funciona', output: 'como-funciona/index.html' },
  { url: '/privacidad', output: 'privacidad/index.html' },
  { url: '/terminos-y-condiciones', output: 'terminos-y-condiciones/index.html' },
  { url: '/politica-de-privacidad', output: 'politica-de-privacidad/index.html' },
  { url: '/preguntas-frecuentes', output: 'preguntas-frecuentes/index.html' },
  { url: '/contacto', output: 'contacto/index.html' },
];

const template = fs.readFileSync(path.join(clientDir, 'index.html'), 'utf8');

// react-helmet-async v3 nests the helmet instance under context.helmet.
// Each tag (title/link/meta/script/base/noscript) exposes a working toString().
function helmetToString(helmet) {
  const inst = helmet && helmet.helmet;
  if (!inst) return '';
  const parts = [];
  for (const key of ['title', 'link', 'meta', 'script', 'base', 'noscript']) {
    const val = inst[key];
    if (val && typeof val.toString === 'function') {
      const str = val.toString();
      if (str) parts.push(str);
    }
  }
  return parts.join('\n');
}

// Extrae los tags de assets estáticos del template original (CSS/JS de Vite)
// para preservarlos en las páginas prerenderizadas.
function extractAssetTags(templateHtml) {
  const assetTags = [];
  const assetRegex = /<(link[^>]*rel="stylesheet"[^>]*\/?>|link[^>]*rel="modulepreload"[^>]*\/?>|script[^>]*type="module"[^>]*>)[\s\S]*?<\/script>|<(link[^>]*rel="stylesheet"[^>]*\/?>|link[^>]*rel="modulepreload"[^>]*\/?>)/gi;
  let match;
  while ((match = assetRegex.exec(templateHtml)) !== null) {
    // match[0] es el match completo (con cierre de script si aplica), match[1] es para scripts con cierre, match[2] para links sin cierre
    assetTags.push(match[0]);
  }
  return assetTags.join('\n');
}

const assetTags = extractAssetTags(template);

let ok = 0;
for (const { url, output } of ROUTES) {
  try {
    const { html, helmet } = render(url);

    // Inject the server-rendered app HTML into the root div (keeps the client
    // hydration script intact so the page hydrates normally for visitors).
    let body = template;
    if (body.includes('<div id="root"></div>')) {
      body = body.replace('<div id="root"></div>', `<div id="root">${html}</div>`);
    } else if (body.includes('<div id="root"')) {
      body = body.replace(/(<div id="root")[^>]*>/, `$1>${html}</div>`);
    }

    const head =
      '<meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
      assetTags +
      '\n' +
      helmetToString(helmet);
    const prerendered = body.replace(/<head>[\s\S]*?<\/head>/i, `<head>${head}</head>`);
    const outPath = path.join(clientDir, output);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, prerendered);
    console.log(`OK  ${url} -> ${output}`);
    ok++;
  } catch (err) {
    console.error(`FAIL ${url}:`, err.message);
  }
}
console.log(`Prerendered ${ok}/${ROUTES.length} routes.`);
