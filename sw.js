// Guarda la app en el iPhone para que abra sin internet. Tus archivos no pasan por aquí.
const VERSION = 'baul-259166eee3e1';
const ARCHIVOS = ["./", "almacen-movil.js", "almacen.js", "app.js", "estilo.css", "icono-180.png", "icono-512.png", "icono.svg", "index.html", "lector.js", "manifest.webmanifest", "motor.js", "pdf.mjs", "pdf.worker.mjs", "texto.woff2", "titulo.woff2", "zip.js", "zonas.json"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('./index.html') : null)).then(x => x || fetch(r)));
});
