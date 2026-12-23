'use strict';
/* AXJLearn — biblioteca local offline + fila de sincronização posterior.
   Cursos baixados ficam no IndexedDB deste aparelho; ações feitas offline
   (aula vista, modalidade, exercícios, prática, anotação) entram numa fila
   com clientId e sobem quando a internet voltar — o servidor corrige os
   exercícios e nada vira domínio/certificado sem essa correção.
   Modo leve pra aparelho fraco: detecta memória/núcleos/economia de dados
   e reduz animação e peso visual sem tirar conteúdo. */
(function () {
  if (window.__AXJ_OFFLINE__) return;
  window.__AXJ_OFFLINE__ = true;

  const DB_NAME = 'axjlearn-offline-v1';
  const QUEUE_KEY = 'axjlearn-offline-queue-v1';
  const LITE_KEY = 'axjlearn-lite-mode';

  function liteDetectado() {
    try {
      const salvo = localStorage.getItem(LITE_KEY);
      if (salvo === '1') return true;
      if (salvo === '0') return false;
    } catch {}
    const mem = navigator.deviceMemory || 0;
    const cores = navigator.hardwareConcurrency || 0;
    const saveData = Boolean(navigator.connection && navigator.connection.saveData);
    return saveData || (mem && mem <= 2) || (cores && cores <= 2);
  }
  function aplicarLite() {
    document.documentElement.classList.toggle('axj-lite', liteDetectado());
  }
  aplicarLite();

  function abrirDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('Este navegador não guarda cursos offline aqui.'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('packages')) db.createObjectStore('packages', { keyPath: 'courseId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Não consegui abrir a biblioteca local.'));
    });
  }
  function tx(db, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = db.transaction('packages', mode);
      const store = t.objectStore('packages');
      const out = fn(store);
      t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      t.onerror = () => reject(t.error);
    });
  }
  async function guardarPacote(pkg) {
    const db = await abrirDb();
    const record = { courseId: pkg.course.id, title: pkg.course.title, etapa: pkg.course.etapa,
      lessons: pkg.lessons.length, bytes: JSON.stringify(pkg).length,
      downloadedAt: Date.now(), pkg };
    await tx(db, 'readwrite', store => store.put(record));
    db.close();
    return record;
  }
  async function listarPacotes() {
    try {
      const db = await abrirDb();
      const all = await tx(db, 'readonly', store => store.getAll());
      db.close();
      return (all || []).map(({ pkg, ...rest }) => rest)
        .sort((a, b) => (b.downloadedAt || 0) - (a.downloadedAt || 0));
    } catch { return []; }
  }
  async function lerPacote(courseId) {
    const db = await abrirDb();
    const record = await tx(db, 'readonly', store => store.get(courseId));
    db.close();
    return record ? record.pkg : null;
  }
  async function apagarPacote(courseId) {
    const db = await abrirDb();
    await tx(db, 'readwrite', store => store.delete(courseId));
    db.close();
  }
  async function baixarCurso(courseId) {
    const r = await fetch('/api/offline/courses/' + encodeURIComponent(courseId) + '/package',
      { credentials: 'same-origin' });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.package) throw new Error(data.erro || 'Não consegui baixar este curso.');
    return guardarPacote(data.package);
  }
  async function espaco() {
    let estimate = null;
    try { if (navigator.storage && navigator.storage.estimate) estimate = await navigator.storage.estimate(); } catch {}
    const pacotes = await listarPacotes();
    return { pacotes, bytesPacotes: pacotes.reduce((n, p) => n + (p.bytes || 0), 0),
      usage: estimate ? estimate.usage : null, quota: estimate ? estimate.quota : null };
  }

  /* ---------- fila de sincronização posterior ---------- */
  function lerFila() {
    try { const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); return Array.isArray(q) ? q : []; }
    catch { return []; }
  }
  function gravarFila(q) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-300))); } catch {}
  }
  function enfileirar(action) {
    const fila = lerFila();
    const item = { clientId: 'off-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
      at: Date.now(), ...action };
    fila.push(item);
    gravarFila(fila);
    if (navigator.onLine !== false) sincronizarFila().catch(() => {});
    return item;
  }
  let sincronizando = false;
  async function sincronizarFila() {
    if (sincronizando || navigator.onLine === false) return null;
    const fila = lerFila();
    if (!fila.length) return { applied: [], duplicates: [], rejected: [] };
    sincronizando = true;
    try {
      const r = await fetch('/api/offline/sync-queue', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actions: fila }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.erro || 'Sincronização recusada.');
      const resolvidos = new Set([...(data.applied || []), ...(data.duplicates || []),
        ...(data.rejected || []).map(x => x.clientId)]);
      gravarFila(lerFila().filter(a => !resolvidos.has(a.clientId)));
      window.dispatchEvent(new CustomEvent('axj-offline-sync', { detail: data }));
      return data;
    } finally { sincronizando = false; }
  }
  window.addEventListener('online', () => { sincronizarFila().catch(() => {}); });

  /* ---------- service worker: casca do app disponível offline ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* sem SW, biblioteca local segue valendo */ });
    });
  }

  window.AXJOffline = {
    baixarCurso, listarPacotes, lerPacote, apagarPacote, espaco,
    enfileirar, lerFila, sincronizarFila,
    lite: liteDetectado,
    definirLite: valor => {
      try { localStorage.setItem(LITE_KEY, valor ? '1' : '0'); } catch {}
      aplicarLite();
      return liteDetectado();
    },
  };
})();
