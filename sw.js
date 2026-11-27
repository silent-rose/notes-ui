'use strict';
/* Offline-Cache. Lädt nie etwas von fremden Servern. Kein skipWaiting: eine neue Version gilt erst nach dem Schließen. */
const VERSION = '3.3.0';
const CACHE = 'labor-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'vault.js', 'filevault.js', 'rose.js', 'heroes.js', 'art.js', 'term.js', 'kdf-worker.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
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
