/* Локальный read-only preview. Служебные файлы и резервные копии не выдаются. */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 4173);
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'documents/catalog.js'), 'utf8')
    .replace(/^\s*window\.MATERIAL_CATALOG\s*=\s*/, '').replace(/;\s*$/, ''));
const materials = new Set(Object.values(catalog).flatMap((item) => [item.pdf, item.original])
    .map((file) => path.relative(root, path.resolve(root, 'documents', file)).split(path.sep).join('/')));
const types = {
    '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.ttf': 'font/ttf',
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.pptm': 'application/vnd.ms-powerpoint.presentation.macroEnabled.12'
};
function sendNotFound(request, response) {
    const page = fs.readFileSync(path.join(root, '404.html'));
    response.writeHead(404, { 'Content-Type': types['.html'], 'Content-Length': page.length, 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : page);
}
http.createServer((request, response) => {
    try {
        if (!['GET', 'HEAD'].includes(request.method)) {
            response.writeHead(405, { Allow: 'GET, HEAD' });
            response.end();
            return;
        }
        const url = new URL(request.url, `http://127.0.0.1:${port}`);
        const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
        const file = path.resolve(root, relative);
        const allowed = ['index.html', '404.html', 'favicon.svg', 'robots.txt', 'sitemap.xml', 'documents/view.html', 'documents/view.css', 'documents/view.js', 'documents/catalog.js'].includes(relative)
            || /^(styles|scripts)\/[a-zA-Z0-9._-]+\.(css|js)$/.test(relative)
            || /^images\/webp\/(awards|gallery|hero)\/[^/]+\.webp$/.test(relative)
            || /^images\/social\/[a-zA-Z0-9._-]+\.jpg$/.test(relative)
            || relative === 'documents/pdf-reader.mjs'
            || /^vendor\/pdfjs\/(pdf(?:\.worker)?\.mjs|text-layer\.css)$/.test(relative)
            || /^vendor\/pdfjs\/(cmaps|standard_fonts|wasm|iccs)\/[a-zA-Z0-9._-]+\.(bcmap|pfb|ttf|wasm|js|icc)$/.test(relative)
            || materials.has(relative);
        const privateFile = relative.split('/').some((part) => part.startsWith('.'))
            || /^(tools|node_modules)\//.test(relative) || /\.(md|lnk|json|cjs)$/i.test(relative);
        if (!file.startsWith(root + path.sep) || privateFile) {
            response.writeHead(403);
            response.end('Этот файл не входит в локальное превью сайта.');
            return;
        }
        if (!allowed) return sendNotFound(request, response);
        const stat = fs.statSync(file);
        if (!stat.isFile()) throw new Error('Not a file');
        response.writeHead(200, {
            'Content-Type': types[path.extname(file)] || 'application/octet-stream',
            'Content-Length': stat.size, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
            'X-Content-Type-Options': 'nosniff'
        });
        if (request.method === 'HEAD') response.end();
        else fs.createReadStream(file).on('error', () => response.destroy()).pipe(response);
    } catch (error) {
        sendNotFound(request, response);
    }
}).on('error', (error) => { console.error(error.message); process.exitCode = 1; })
    .listen(port, '127.0.0.1', () => console.log(`Educator: http://127.0.0.1:${port} (остановка: Ctrl+C)`));
