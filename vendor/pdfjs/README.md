# PDF.js 6.5.438

Local runtime from Mozilla's official `pdfjs-dist` npm package (legacy build).
Upstream: https://github.com/mozilla/pdf.js
Package: https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-6.5.438.tgz

Apache-2.0: see LICENSE. Resource directories include their upstream licenses.
The original npm archive's SHA-512 integrity and individual shipped files' SHA-256
hashes are recorded in manifest.json and verified by `npm run check`.

Included: pdf.mjs, pdf.worker.mjs, character maps, standard fonts, WASM decoders,
and ICC profiles. No CDN is required by the PDF reader.

Changes from upstream: removed trailing sourceMappingURL comments (source maps
are not shipped); text-layer.css contains the upstream `.textLayer` block from
web/pdf_viewer.css with its license header. The rest of the upstream viewer UI,
editors, scripting sandbox (QuickJS), examples, source maps and build tools are
not included. QuickJS files and their two dedicated licenses were omitted
because this reader does not load pdf.sandbox.mjs or execute PDF scripts.

To update, replace the runtime and resources together from one official package,
retain licenses, regenerate manifest hashes, and test all materials and fallback
states. The custom UI lives in documents/pdf-reader.mjs and documents/view.css.
