'use strict';
/* DOM sem navegador: experiência inicial, memória educacional e Caixa de
   Curiosidades sobre as telas existentes + contrato canônico do servidor. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let falhas = 0;
const check = (nome, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; };
function elementoStub() {
  return {
    children: [], style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '',
    value: '', className: '', scrollTop: 0, scrollHeight: 0, clientWidth: 360, files: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, appendChild() {}, replaceWith() {},
    querySelector: () => elementoStub(), querySelectorAll: () => [],
    closest: () => null, focus() {}, click() {}, requestSubmit() {},
    getBoundingClientRect: () => ({ left: 300, top: 500, width: 80, height: 56 }),
    insertAdjacentHTML() {}, scrollIntoView() {}, setSelectionRange() {},
  };
}
const elementos = new Map();
const documentStub = {
  documentElement: { dataset: { theme: 'claro' }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } },
  body: elementoStub(),
  querySelector: sel => { if (!elementos.has(sel)) elementos.set(sel, elementoStub()); return elementos.get(sel); },
  querySelectorAll: () => [], getElementById: id => documentStub.querySelector('#' + id),
  createElement: () => elementoStub(), head: elementoStub(), addEventListener() {},
};
const storage = new Map();
const localStorageStub = {
  getItem: k => storage.has(k) ? storage.get(k) : null,
  setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k),
};
const respostaJson = (obj, status) => ({ ok: !status || status < 300, status: status || 200, json: async () => obj });
async function fetchMock(url) {
  const u = String(url);
  if (u === '/api/me') return respostaJson({ user: null, axiaLigada: false, googleLigado: false });
  if (u === '/api/experience') return respostaJson({ ok: true, experience: {
    onboarding: { status: 'concluido', reasons: ['curiosidades', 'fazendo'], note: '', updatedAt: 10 },
    home: { sections: [], shortcuts: [], updatedAt: 10 },
    educationalMemory: { enabled: true, useInAxia: false, updatedAt: 10, items: [
      { id: 'mem-1', kind: 'dificuldade', title: 'Frações', detail: 'Trava no denominador', topic: 'Matemática', source: 'manual', evidence: 'Exercício', enabled: true, createdAt: 1, updatedAt: 2 }] },
    curiosities: [
      { id: 'cur-1', kind: 'print', title: 'Print do céu', body: 'Por que muda de cor?', url: '', category: 'Ciência', tags: ['céu'], favorite: true, status: 'nova', attachment: null, transformations: [], relatedAccepted: [], relatedDismissed: [], createdAt: 1, updatedAt: 2 },
      { id: 'cur-2', kind: 'texto', title: 'Cor do céu de tarde', body: 'O céu fica laranja', url: '', category: 'Ciência', tags: ['céu'], favorite: false, status: 'nova', attachment: null, transformations: [], relatedAccepted: [], relatedDismissed: [], createdAt: 1, updatedAt: 2 }],
    deleted: [], updatedAt: 10,
  }, derived: {
    recommendations: [{ id: 'r1', title: 'Explora tua curiosidade', detail: 'Transforma em aula', evidence: 'Favorita guardada', action: { view: 'curiosidades' }, priority: 90 }],
    plan: { title: 'Teu próximo caminho', steps: [{ title: 'Abrir a caixa', detail: 'Escolher uma', evidence: 'Favorita', action: { view: 'curiosidades' } }] },
    shortcuts: [{ id: 'curiosidades', label: 'Caixa de Curiosidades', view: 'curiosidades' }],
    relationSuggestions: [{ fromId: 'cur-1', toId: 'cur-2', titles: ['Print do céu', 'Cor do céu de tarde'], score: 5, reasons: ['mesma etiqueta'], sharedTags: ['céu'], sharedWords: ['céu'] }],
  }, serverTime: 10 });
  return respostaJson({ ok: false, erro: 'sem servidor no teste DOM' }, 404);
}
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub, localStorage: localStorageStub, sessionStorage: localStorageStub,
  navigator: { onLine: true }, location: { search: '', href: 'http://localhost/', pathname: '/' },
  history: { replaceState() {} }, innerWidth: 390, innerHeight: 780, fetch: fetchMock,
  URL, URLSearchParams, FormData: class {}, Image: class {}, FileReader: class {},
  IntersectionObserver: undefined,
  MutationObserver: class { observe() {} disconnect() {} },
  speechSynthesis: { speak() {}, cancel() {}, pause() {}, resume() {} },
  SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
  addEventListener() {}, removeEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: false }),
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const pub = path.join(__dirname, '..', 'public');
for (const arquivo of ['catalog.js', 'imagens.js', 'mae.js', 'app.js', 'estudos.js', 'expansao.js', 'parte2.js', 'modalidades.js', 'fontes.js', 'experiencia.js']) {
  vm.runInContext(fs.readFileSync(path.join(pub, arquivo), 'utf8'), sandbox, { filename: arquivo });
}
(async () => {
  const r = await vm.runInContext(`(async () => {
    await new Promise(res => setTimeout(res, 60));
    user = { id: 'u1', name: 'Teste', email: 'teste@exemplo.com' };
    await window.AXJ_EXPERIENCE.pull();
    const norm = window.AXJ_EXPERIENCE.normalizar({
      educationalMemory: { enabled: true, useInAxia: true, items: [{ id: 'm-x', kind: 'outro', text: 'Aprende praticando', updatedAt: 3 }] },
      curiosities: [{ id: 'c-x', type: 'imagem', title: 'Foto', text: 'O que é?', file: { name: 'a.png', mime: 'image/png', size: 10, dataUrl: 'data:image/png;base64,AAAA' }, updatedAt: 3 }],
    });
    return {
      inicio: views.inicio(), boas: views['boas-vindas'](), caixa: views.curiosidades(),
      memoria: views['memoria-educacional'](), personalizar: views['personalizar-inicio'](),
      estado: window.AXJ_EXPERIENCE.state(), norm,
    };
  })()`, sandbox);
  check('home adaptativa com motivos, atalhos, recomendação fundamentada e plano',
    r.inicio.includes('Adaptado pra você') && r.inicio.includes('Tenho algumas curiosidades') && r.inicio.includes('Caixa de Curiosidades') &&
    r.inicio.includes('Evidência:') && r.inicio.includes('Teu próximo caminho'));
  check('boas-vindas múltipla com textos exatos e pular/alterar',
    r.boas.includes('Quero aprender algo novo') && r.boas.includes('Já estudo e preciso de acompanhamento') &&
    r.boas.includes('Ainda não sei, quero explorar') && /pular|Pular/.test(r.boas));
  check('Caixa de Curiosidades busca/favorito/transformar/relação sugerida',
    r.caixa.includes('Print do céu') && r.caixa.includes('Transformar em') &&
    r.caixa.includes('Cor do céu de tarde') && /favorit/i.test(r.caixa));
  check('memória educacional consentimento e separação pessoal/histórico',
    r.memoria.includes('Frações') && /consentimento|autoriz/i.test(r.memoria) &&
    /histórico|conversas/.test(r.memoria) && /memória pessoal|pessoal/.test(r.memoria));
  check('personalizar início ordem/visibilidade/atalhos',
    r.personalizar.includes('Continuar aprendendo') && /ocultar|Ocultar|mostrar|Mostrar/.test(r.personalizar) &&
    /atalho/i.test(r.personalizar));
  check('contrato canônico memória/curiosidade/anexo pro servidor',
    r.norm.educationalMemory.items[0].kind === 'conhecimento' &&
    r.norm.educationalMemory.items[0].title === 'Aprende praticando' &&
    r.norm.curiosities[0].kind === 'imagem' && r.norm.curiosities[0].body === 'O que é?' &&
    r.norm.curiosities[0].attachment.type === 'image/png');
  const index = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(pub, 'experiencia.css'), 'utf8');
  check('index carrega experiência versionada e CSS mobile sem sobreposição',
    index.includes('/experiencia.js?v=__AXJ_ASSET_VERSION__') &&
    index.includes('/experiencia.css?v=__AXJ_ASSET_VERSION__') &&
    css.includes('@media') && css.includes('min-height:44px') || css.includes('min-height: 44px'));
  console.log(falhas ? `\nExperiência DOM: ${falhas} falha(s)` : '\nExperiência DOM: tudo verde');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
