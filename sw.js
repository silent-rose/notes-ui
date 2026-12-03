'use strict';
/* Offline-Cache. Lädt nie etwas von fremden Servern. Eine neue Version gilt erst nach dem Schließen –
   oder sofort, wenn du im Labor „Ja, das war ich – jetzt neu starten“ tippst. */
const VERSION = '3.4.0';
const CACHE = 'labor-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'vault.js', 'filevault.js', 'rose.js', 'heroes.js', 'art.js', 'prayer.js', 'compass.js', 'term.js', 'kdf-worker.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : fetch(e.request))));
});
self.addEventListener('message', e => { if (e.data && e.data.t === 'skip' && e.source && new URL(e.source.url).origin === location.origin) self.skipWaiting(); });
