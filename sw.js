// Guarda la app en el iPhone para que abra sin internet. Tus archivos no pasan por aquí.
const VERSION = 'notas-f94e13a8d40f';
const ARCHIVOS = ["./", "LICENCIAS.txt", "almacen-movil.js", "almacen.js", "app.js", "argon.js", "argon2.umd.min.js", "boveda.js", "estilo.css", "icono-notas.svg", "icono.svg", "imagen.js", "index.html", "jsQR.js", "lector.js", "motor.js", "notas-180.png", "notas-512.png", "notas.css", "notas.js", "notas.webmanifest", "ocr.js", "pdf.mjs", "pdf.worker.mjs", "qrcode.mjs", "spa.traineddata.gz", "tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract.esm.min.js", "texto.woff2", "titulo.woff2", "worker.min.js", "zip.js", "zonas.json"];
self.addEventListener('install', e => {
  // cache: 'reload' evita que se guarden copias viejas que el navegador tenga de una versión anterior.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== VERSION && k.split('-')[0] === VERSION.split('-')[0]).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./index.html') : null)).then(x => x || fetch(r)));
});
