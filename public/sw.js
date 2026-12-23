'use strict';
/* AXJLearn — service worker: só a casca estática versionada fica offline.
   NUNCA guarda API, certificado, portfólio nem dado pessoal: /api/*,
   /verificar/* e /portfolio/* passam direto pra rede, sem cache. */
const VERSION = '20261223-24';
const CACHE = 'axjlearn-shell-' + VERSION;
const ASSETS = [
  'styles.css', 'expansao.css', 'parte2.css', 'modalidades.css', 'mae.css',
  'imagens.css', 'axj-visual.css', 'experiencia.css', 'arquivos.css',
  'registros.css', 'expansao2.css',
  'catalog.js', 'axj-visual.js', 'imagens.js', 'mae.js', 'app.js',
  'estudos.js', 'expansao.js', 'parte2.js', 'modalidades.js', 'fontes.js',
  'experiencia.js', 'arquivos.js', 'conexoes.js', 'offline.js',
  'registros.js', 'expansao2.js',
];
const SHELL = ['/', '/assets/logo-axjlearn.jpg', '/manifest.webmanifest',
  ...ASSETS.map(a => '/' + a + '?v=' + VERSION)];
const STATIC_RE = /\.(?:js|css|jpg|png|svg|ico|webmanifest)$/;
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
self.addEventListener('message', event => {
  // Logout: apaga a casca em cache pra próxima pessoa no aparelho.
  if (event.data && event.data.type === 'axjlearn-limpar-cache') {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k)))));
  }
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/verificar/') ||
      url.pathname.startsWith('/portfolio/')) return; // pessoal: nunca em cache
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match('/')));
    return;
  }
  if (!STATIC_RE.test(url.pathname)) return;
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
