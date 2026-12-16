/* Проверки проекта: без сети, установки пакетов и изменения файлов. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const CleanCSS = require('clean-css');
const terser = require('terser');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pages = ['index.html', '404.html', 'documents/view.html'];
const errors = [];
let references = 0;
let inlineScripts = 0;

function exactFile(file) {
    if (!file.startsWith(root + path.sep)) return false;
    let current = root;
    for (const segment of path.relative(root, file).split(path.sep)) {
        if (!fs.existsSync(current) || !fs.statSync(current).isDirectory()) return false;
        if (!fs.readdirSync(current).includes(segment)) return false;
        current = path.join(current, segment);
    }
    return fs.statSync(current).isFile();
}

function checkReference(file, value) {
    if (!value || /^(https?:|\/\/|data:|mailto:|tel:)/i.test(value)) return;
    assert.ok(!value.startsWith('/'), file + ': путь от корня ломает открытие через file://: ' + value);
    references++;
    const [urlPath, hash] = value.split('#');
    const cleanPath = decodeURIComponent(urlPath.split('?')[0]);
    const target = urlPath ? (cleanPath.startsWith('/') ? path.resolve(root, '.' + cleanPath) : path.resolve(root, path.dirname(file), cleanPath)) : path.join(root, file);
    if (!exactFile(target)) {
        errors.push(`${file}: отсутствует ресурс или не совпадает регистр: ${value}`);
        return;
    }
    if (hash && target.endsWith('.html')) {
        const ids = [...fs.readFileSync(target, 'utf8').matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
        if (!ids.includes(decodeURIComponent(hash))) errors.push(`${file}: отсутствует якорь ${value}`);
    }
}

for (const file of pages) {
    const source = read(file);
    const html = source.replace(/<!--[\s\S]*?-->/g, '');
    const tags = html.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1</script>');
    const ids = [...tags.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${file}: повторяющиеся id`);
    for (const match of tags.matchAll(/\b(?:src|href|data-full)=["']([^"']+)["']/g)) checkReference(file, match[1]);
    for (const match of tags.matchAll(/\baria-(?:controls|labelledby|describedby)=["']([^"']+)["']/g)) {
        for (const id of match[1].split(/\s+/)) if (!ids.includes(id)) errors.push(`${file}: ARIA ссылается на отсутствующий ${id}`);
    }
    for (const match of source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        if (/\bsrc=/.test(match[1])) continue;
        if (/application\/ld\+json/.test(match[1])) JSON.parse(match[2]);
        else {
            new vm.Script(match[2], { filename: file });
            inlineScripts++;
        }
    }
}

const catalog = JSON.parse(read('documents/catalog.js').replace(/^\s*window\.MATERIAL_CATALOG\s*=\s*/, '').replace(/;\s*$/, ''));
for (const item of Object.values(catalog)) {
    checkReference('documents/view.html', item.pdf);
    checkReference('documents/view.html', item.original);
    assert.equal(item.pdfBytes, fs.statSync(path.resolve(root, 'documents', item.pdf)).size, 'Размер PDF не совпадает с каталогом');
    assert.equal(item.originalBytes, fs.statSync(path.resolve(root, 'documents', item.original)).size, 'Размер оригинала не совпадает с каталогом');
}
const materialLinks = [...read('index.html').matchAll(/href="([^"]+)" data-material-id="([^"]+)"/g)];
assert.equal(materialLinks.length, Object.keys(catalog).length, 'Не все материалы представлены на главной');
for (const [, href, id] of materialLinks) {
    assert.ok(Object.hasOwn(catalog, id), `Неизвестный материал: ${id}`);
    assert.equal(href, 'documents/' + catalog[id].pdf, 'Без JavaScript ссылка должна вести прямо на PDF');
}
const noScriptViewer = read('documents/view.html').match(/<div class="viewer__fallback" id="viewerFallback">([\s\S]*?)<\/div>/)[1];
for (const item of Object.values(catalog)) assert.ok(noScriptViewer.includes('href="' + item.pdf + '"'), 'В запасном списке отсутствует PDF');
assert.equal((read('index.html').match(/<details class="materials__cat"/g) || []).length, 4);
assert.equal((read('index.html').match(/<details class="faq__item"/g) || []).length, 5);
for (const tag of read('index.html').matchAll(/<div\b[^>]*class="(?:materials__panel|faq__answer)"[^>]*>/g)) {
    assert.ok(!/\binert\b|\baria-hidden=/.test(tag[0]), 'Нативный аккордеон не должен блокировать содержимое без JS');
}

// Запускаем только проверенный скрипт выбора материала в изолированной модели DOM.
// Модуль PDF.js здесь не исполняется; документы и сеть не открываются.
const viewerHtml = read('documents/view.html');
const viewerScript = read('documents/view.js');
function checkViewer(id, protocol = 'http:', moduleError = false) {
    const nodes = {};
    for (const match of viewerHtml.matchAll(/<[^>]+\bid="([^"]+)"[^>]*>/g)) {
        nodes[match[1]] = { hidden: /\bhidden\b/.test(match[0]), setAttribute(name, value) { this[name] = value; } };
    }
    const scripts = [];
    const document = { getElementById: (name) => nodes[name],
        createElement: () => ({ addEventListener(name, callback) { this[name] = callback; } }),
        body: { appendChild(script) { scripts.push(script); if (moduleError) script.error(); } } };
    const search = id === null ? '' : '?id=' + encodeURIComponent(id);
    vm.runInNewContext(viewerScript, { window: { location: { search, protocol }, MATERIAL_CATALOG: catalog }, document, URLSearchParams }, { timeout: 1000 });
    const valid = Object.hasOwn(catalog, id);
    assert.equal(nodes.viewerMissing.hidden, valid, `Ошибка состояния: id=${id}`);
    assert.equal(nodes.pdfReader.hidden, !valid || protocol === 'file:' || moduleError, `Ошибка PDF.js: id=${id}`);
    assert.equal(nodes.pdfReaderError.hidden, !(valid && moduleError));
    assert.equal(nodes.viewerFrame.hidden, !(valid && protocol === 'file:'));
    assert.equal(scripts.length, valid && protocol !== 'file:' ? 1 : 0);
    assert.equal(nodes.viewerDownload.hidden, !valid, `Ошибка скачивания: id=${id}`);
    assert.equal(nodes.viewerFallback.hidden, true, 'Запасной список скрывается после успешного запуска скрипта');
    for (const node of ['viewerPdf', 'viewerPdfDownload', 'viewerHint']) assert.equal(nodes[node].hidden, !valid, `Ошибка запасного просмотра: id=${id}`);
    if (valid) {
        if (protocol === 'file:') {
            assert.equal(nodes.viewerFrame.src, catalog[id].pdf);
            assert.equal(nodes.viewerFrame.title, catalog[id].title);
        } else assert.equal(nodes.viewerFrame.src, undefined, 'HTTP должен использовать PDF.js');
        if (protocol !== 'file:') {
            assert.equal(nodes.pdfReader['data-pdf'], catalog[id].pdf);
            assert.equal(scripts[0].src, 'pdf-reader.mjs');
            assert.equal(scripts[0].type, 'module');
        }
        assert.equal(nodes.viewerDownload.href, catalog[id].original);
        assert.equal(nodes.viewerPdf.href, catalog[id].pdf);
        assert.equal(nodes.viewerPdfDownload.href, catalog[id].pdf);
        assert.equal(nodes.viewerTitle.textContent, catalog[id].title);
    } else assert.equal(nodes.pdfReader['data-pdf'], undefined, 'Неизвестный id не должен загружать документ');
}

const notFoundScript = [...read('404.html').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)][0][1];
async function checkNotFound(pathname, base, offline = false, protocol = 'http:') {
    const nodes = { notFoundHome: { href: 'index.html' }, notFoundIcon: {} };
    const calls = [];
    const href = protocol === 'file:' ? 'file://' + pathname : 'http://localhost' + pathname;
    const result = vm.runInNewContext(notFoundScript, {
        window: { location: { pathname, protocol, href } },
        URL,
        document: { getElementById: (id) => nodes[id] },
        fetch: async (url) => {
            calls.push(url);
            if (offline) throw new Error('Offline');
            return { ok: url === base + 'index.html', text: async () => '<html data-site="educator">' };
        }
    }, { timeout: 1000 });
    if (offline) {
        assert.equal(nodes.notFoundHome.href, base + 'index.html', 'До завершения fetch ссылка должна вести на главную сайта');
    }
    await result;
    assert.equal(nodes.notFoundHome.href, protocol === 'file:' ? new URL('index.html', href).href : base + 'index.html');
    if (offline) {
        assert.ok(calls.length > 0, 'Сценарий отказа сети должен вызывать fetch');
        assert.equal(nodes.notFoundIcon.href, base + 'favicon.svg', 'При отказе fetch иконка должна оставаться внутри сайта');
    }
    if (protocol === 'file:') assert.equal(calls.length, 0, 'Локальная 404 не должна обращаться к fetch');
    assert.ok(calls.length <= pathname.split('/').length, 'Поиск главной должен завершаться');
}

async function main() {
    for (const id of [...Object.keys(catalog), null, 'missing-material', 'toString', '__proto__', 'constructor']) checkViewer(id);
    for (const id of [...Object.keys(catalog), 'missing-material']) checkViewer(id, 'file:');
    checkViewer(Object.keys(catalog)[0], 'http:', true);
    require('node:child_process').execFileSync(process.execPath, ['--check', path.join(root, 'documents/pdf-reader.mjs')]);
    const manifest = JSON.parse(read('vendor/pdfjs/manifest.json'));
    assert.equal(manifest.version, '6.5.438');
    for (const [file, hash] of Object.entries(manifest.files)) {
        assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, 'vendor/pdfjs', file))).digest('hex'), hash, 'Повреждён ресурс PDF.js: ' + file);
    }
    for (const file of ['pdf-reader.mjs', '../vendor/pdfjs/pdf.mjs', '../vendor/pdfjs/pdf.worker.mjs']) checkReference('documents/view.html', file);
    for (const [pathname, base] of [['/404.html', '/'], ['/missing/deep/page', '/'], ['/educator/missing/deep/page', '/educator/'], ['/educator/missing/', '/educator/']]) await checkNotFound(pathname, base);
    await checkNotFound('/Educator-website/missing/deep/page', '/Educator-website/', true);
    await checkNotFound('/missing/deep/page', '/', true);
    await checkNotFound('/C:/Programmer/Orders/Educator%20website/404.html', '', false, 'file:');
    await checkNotFound('/C:/Users/Test%20Folder/site/404.html', '', false, 'file:');
    for (const file of [...fs.readdirSync(path.join(root, 'scripts')).filter(name => name.endsWith('.js')).map(name => 'scripts/' + name), 'documents/catalog.js', 'documents/view.js']) new vm.Script(read(file), { filename: file });
    for (const file of ['styles/style.css', 'styles/slider.css', 'documents/view.css']) {
        for (const match of read(file).matchAll(/url\(\s*["']?([^\s\)"']+)["']?\s*\)/g)) checkReference(file, match[1]);
    }
    for (const name of ['script', 'accordions', 'awards']) {
        const js = await terser.minify(read('scripts/' + name + '.js'), { compress: true, mangle: true });
        assert.equal(read('scripts/' + name + '.min.js').trim(), js.code.trim(), 'JS минификация устарела: ' + name);
    }
    for (const name of ['style', 'slider']) {
        const min = new CleanCSS().minify(read(`styles/${name}.css`));
        assert.deepEqual(min.errors, []);
        assert.equal(read(`styles/${name}.min.css`).trim(), min.styles.trim(), 'CSS минификация устарела: npm run minify');
    }
    const pkg = JSON.parse(read('package.json'));
    const lock = JSON.parse(read('package-lock.json'));
    assert.equal(pkg.name, lock.name);
    assert.equal(pkg.name, lock.packages[''].name);
    assert.deepEqual(errors, [], errors.join('\n'));
    console.log(`OK: ${pages.length} HTML-страницы, ${references} локальных ссылок, ${inlineScripts} встроенных JS-скрипта.`);
    console.log(`OK: ${Object.keys(catalog).length} материалов, ${Object.keys(catalog).length * 2 + 7} сценариев PDF-просмотрщика, целостность локального PDF.js, актуальные JS/CSS минификации.`);
    console.log('OK: 8 сценариев страницы 404 (HTTP и file://), включая отказ fetch в /Educator-website/, прямые PDF-ссылки без JS и размеры файлов каталога.');
    console.log('Результат не заменяет проверку в браузере, на телефоне и со скринридером.');
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
