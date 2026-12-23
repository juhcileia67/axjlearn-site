'use strict';
/* AXJLearn — service worker: casca do app e conteúdos já abertos ficam
   disponíveis offline. Nunca guarda resposta de login nem dado pessoal de
   API privada; só arquivos do site e leitura de conteúdo do catálogo. */
const CACHE = 'axjlearn-shell-20261223-23';
const SHELL = [
  '/', '/styles.css', '/app.js', '/catalog.js', '/imagens.js', '/mae.js',
  '/estudos.js', '/expansao.js', '/parte2.js', '/modalidades.js', '/fontes.js',
  '/experiencia.js', '/arquivos.js', '/conexoes.js', '/registros.js', '/offline.js', '/axj-visual.js', '/expansao2.js',
  '/registros.css', '/mae.css', '/imagens.css', '/experiencia.css', '/arquivos.css', '/axj-visual.css', '/expansao2.css',
  '/assets/logo-axjlearn.jpg', '/manifest.webmanifest',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(SHELL.map(u => new Request(u, { credentials: 'same-origin' }))))
    .then(() => self.skipWaiting())
    .catch(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isContentRead = url.pathname.startsWith('/api/content/') ||
    url.pathname === '/api/offline/manifest';
  if (url.pathname.startsWith('/api/') && !isContentRead) return; // dado pessoal: nunca em cache
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('/')));
    return;
  }
  event.respondWith(caches.match(req).then(cached => {
    const network = fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => cached);
    return cached || network;
  }));
});
