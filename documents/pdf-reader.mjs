// PDF.js renders CSS-sized pages; devicePixelRatio affects only canvas resolution.
const reader = document.getElementById('pdfReader');
const byId = (id) => document.getElementById(id);
const viewport = byId('pdfViewport');
const pageHost = byId('pdfCanvasPage');
const status = byId('pdfStatus');
const input = byId('pdfPage');
const prev = byId('pdfPrev');
const next = byId('pdfNext');
const smaller = byId('pdfZoomOut');
const larger = byId('pdfZoomIn');
const fit = byId('pdfFit');
let documentPdf;
let pageNumber = 1;
let zoom = 1;
let generation = 0;
let renderTask;
let textTask;
let timer;

function showError() {
    reader.hidden = true;
    byId('pdfReaderError').hidden = false;
}

function updateControls() {
    input.disabled = false;
    input.value = pageNumber;
    prev.disabled = pageNumber === 1;
    next.disabled = pageNumber === documentPdf.numPages;
    smaller.disabled = zoom <= 0.5;
    larger.disabled = zoom >= 3;
    fit.disabled = false;
}

async function renderPage() {
    const current = ++generation;
    renderTask?.cancel();
    textTask?.cancel();
    status.textContent = 'Загрузка страницы ' + pageNumber + '…';
    viewport.setAttribute('aria-busy', 'true');
    try {
        const page = await documentPdf.getPage(pageNumber);
        if (current !== generation) return;
        const base = page.getViewport({ scale: 1 });
        const available = Math.max(100, viewport.clientWidth - 24);
        const view = page.getViewport({ scale: available / base.width * zoom });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2,
            Math.sqrt(8000000 / (view.width * view.height)));
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(view.width * outputScale);
        canvas.height = Math.ceil(view.height * outputScale);
        canvas.style.width = view.width + 'px';
        canvas.style.height = view.height + 'px';
        canvas.setAttribute('aria-hidden', 'true');
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        const wrapper = document.createElement('div');
        wrapper.className = 'pdf-reader__sheet';
        wrapper.style.width = view.width + 'px';
        wrapper.style.height = view.height + 'px';
        wrapper.style.setProperty('--total-scale-factor', view.scale * view.userUnit);
        wrapper.style.setProperty('--scale-round-x', '1px');
        wrapper.style.setProperty('--scale-round-y', '1px');
        wrapper.append(canvas, layer);
        renderTask = page.render({ canvasContext: canvas.getContext('2d'), viewport: view,
            transform: [outputScale, 0, 0, outputScale, 0, 0] });
        await renderTask.promise;
        if (current !== generation) return;
        // Text selection and screen-reader content follow the same viewport as canvas.
        const content = await page.getTextContent();
        if (current !== generation) return;
        textTask = new pdfjs.TextLayer({ textContentSource: content, container: layer, viewport: view });
        await textTask.render();
        if (current !== generation) return;
        pageHost.replaceChildren(wrapper);
        viewport.scrollTo(0, 0);
        status.textContent = 'Страница ' + pageNumber + ' из ' + documentPdf.numPages;
        viewport.setAttribute('aria-busy', 'false');
        updateControls();
    } catch (error) {
        if (current !== generation || error.name === 'RenderingCancelledException' || error.name === 'AbortException') return;
        showError();
    }
}

let pdfjs;
try {
    const vendor = new URL('../vendor/pdfjs/', import.meta.url);
    pdfjs = await import(new URL('pdf.mjs', vendor).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.mjs', vendor).href;
    documentPdf = await pdfjs.getDocument({
        url: new URL(reader.dataset.pdf, window.location.href).href,
        cMapUrl: new URL('cmaps/', vendor).href, cMapPacked: true,
        standardFontDataUrl: new URL('standard_fonts/', vendor).href,
        wasmUrl: new URL('wasm/', vendor).href,
        iccUrl: new URL('iccs/', vendor).href,
        isEvalSupported: false
    }).promise;
    input.max = documentPdf.numPages;
    byId('pdfCount').textContent = 'из ' + documentPdf.numPages;
    const changePage = (number) => {
        pageNumber = Math.max(1, Math.min(documentPdf.numPages, number));
        updateControls();
        void renderPage();
    };
    prev.addEventListener('click', () => changePage(pageNumber - 1));
    next.addEventListener('click', () => changePage(pageNumber + 1));
    input.addEventListener('change', () => {
        const value = Number(input.value);
        changePage(Number.isInteger(value) && value > 0 ? value : pageNumber);
    });
    smaller.addEventListener('click', () => { zoom = Math.max(0.5, zoom - 0.25); updateControls(); void renderPage(); });
    larger.addEventListener('click', () => { zoom = Math.min(3, zoom + 0.25); updateControls(); void renderPage(); });
    fit.addEventListener('click', () => { zoom = 1; updateControls(); void renderPage(); });
    let width = viewport.clientWidth;
    const observer = new ResizeObserver(() => {
        if (viewport.clientWidth === width) return;
        width = viewport.clientWidth;
        clearTimeout(timer);
        timer = setTimeout(() => { void renderPage(); }, 120);
    });
    observer.observe(viewport);
    window.addEventListener('pagehide', (event) => {
        // A page kept in the back/forward cache must retain its live PDF worker.
        if (event.persisted) return;
        ++generation;
        clearTimeout(timer);
        observer.disconnect();
        renderTask?.cancel();
        textTask?.cancel();
        void documentPdf.destroy().catch(() => {});
    });
    await renderPage();
} catch {
    showError();
}
