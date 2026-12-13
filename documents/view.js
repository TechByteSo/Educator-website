(function () {
    const params = new URLSearchParams(window.location.search);
    const catalog = window.MATERIAL_CATALOG || {};
    const materialId = params.get('id');
    const item = Object.prototype.hasOwnProperty.call(catalog, materialId) ? catalog[materialId] : null;
    const title = document.getElementById('viewerTitle');
    const format = document.getElementById('viewerFormat');
    const frame = document.getElementById('viewerFrame');
    const pdf = document.getElementById('viewerPdf');
    const pdfDownload = document.getElementById('viewerPdfDownload');
    const download = document.getElementById('viewerDownload');
    const hint = document.getElementById('viewerHint');
    const missing = document.getElementById('viewerMissing');
    const fallback = document.getElementById('viewerFallback');

    if (!item) {
        missing.hidden = false;
        fallback.hidden = true;
        return;
    }

    function fileSize(bytes) {
        const megabytes = bytes >= 1024 * 1024;
        const value = bytes / (megabytes ? 1024 * 1024 : 1024);
        return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value)
            + '\u00a0' + (megabytes ? 'МБ' : 'КБ');
    }

    const extension = item.download.split('.').pop().toUpperCase();
    const pdfName = item.download.replace(/\.[^.]+$/, '.pdf');
    document.title = item.title + ' — Волкова Анна Викторовна';
    title.textContent = item.title;
    format.textContent = item.format === 'Word' ? 'Документ Word' : 'Презентация PowerPoint';

    pdf.href = item.pdf;
    pdf.hidden = false;
    pdfDownload.href = item.pdf;
    pdfDownload.setAttribute('download', pdfName);
    pdfDownload.textContent = 'Скачать PDF (' + fileSize(item.pdfBytes) + ')';
    pdfDownload.hidden = false;
    download.href = item.original;
    download.setAttribute('download', item.download);
    download.textContent = 'Скачать ' + extension + ' (' + fileSize(item.originalBytes) + ')';
    download.hidden = false;
    hint.hidden = false;
    frame.src = item.pdf;
    frame.title = item.title;
    frame.hidden = false;
    fallback.hidden = true;
})();
