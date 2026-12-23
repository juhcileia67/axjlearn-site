'use strict';
/* Registros (DOM/estático): telas ligadas no index, service worker sem
   cache de dado pessoal, manifest, modo leve e textos honestos. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
let falhas = 0;
function check(nome, fn) {
  try { fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}

const index = read('public/index.html');
const registros = read('public/registros.js');
const offline = read('public/offline.js');
const sw = read('public/sw.js');
const css = read('public/registros.css');
const manifest = JSON.parse(read('public/manifest.webmanifest'));

check('index carrega registros, offline, css e manifest', () => {
  for (const trecho of ['/registros.js', '/offline.js', '/registros.css', '/manifest.webmanifest'])
    assert.ok(index.includes(trecho), trecho);
  assert.strictEqual(manifest.short_name, 'AXJLearn');
  assert.strictEqual(manifest.display, 'standalone');
});

check('telas: certificados, portfólio, conquistas, relatório, offline e motor', () => {
  for (const view of ['views.certificados', 'views.portfolio', 'views.conquistas',
    'views.relatorio', 'views.offline', "views['motor-axia']"])
    assert.ok(registros.includes(view), view);
  for (const texto of ['Código:', 'Baixar PDF', 'privado por padrão', 'sem ranking',
    'Estudar sem internet', 'nada é simulado', 'certificado nunca sai offline'])
    assert.ok(registros.toLowerCase().includes(texto.toLowerCase()), texto);
});

check('offline: IndexedDB, fila com clientId, sincronização ao voltar online', () => {
  assert.ok(offline.includes('indexedDB.open'));
  assert.ok(offline.includes('axjlearn-offline-queue-v1'));
  assert.ok(offline.includes("addEventListener('online'"));
  assert.ok(offline.includes('/api/offline/sync-queue'));
  assert.ok(offline.includes('serviceWorker.register'));
});

check('service worker: casca em cache, API pessoal nunca em cache', () => {
  assert.ok(sw.includes("const VERSION = '20261223-24'"));
  assert.ok(sw.includes("url.pathname.startsWith('/api/')"));
  assert.ok(sw.includes("url.pathname.startsWith('/verificar/')"));
  assert.ok(sw.includes("url.pathname.startsWith('/portfolio/')"));
  assert.ok(!sw.includes('isContentRead')); // API nenhuma entra em cache
  assert.ok(sw.includes("req.mode === 'navigate'"));
});

check('modo leve pra aparelho fraco + acessibilidade básica', () => {
  assert.ok(offline.includes('deviceMemory') && offline.includes('saveData'));
  assert.ok(css.includes('html.axj-lite'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(registros.includes('aria-valuenow'));
  assert.ok(registros.includes('QR de verificação'));
});

console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo verde no DOM de registros.');
process.exit(falhas ? 1 : 0);
