'use strict';
/* Teste DOM local (sem navegador): carrega catalog/app/estudos num shim mínimo
   e renderiza Meus Estudos em todas as abas + início, conferindo conteúdo,
   ausência de undefined/[object Object] e marcação mobile/desktop.
   O layout responsivo em si é conferido no CSS (smoke) — aqui é o render. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let falhas = 0;
const check = (nome, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; };

function elementoStub() {
  const el = {
    children: [], style: {}, dataset: {}, hidden: false, innerHTML: '', textContent: '',
    value: '', className: '', scrollTop: 0, scrollHeight: 0, clientWidth: 360,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    addEventListener() {}, removeEventListener() {}, appendChild() {},
    querySelector: () => elementoStub(), querySelectorAll: () => [],
    closest: () => null, focus() {}, click() {}, requestSubmit() {},
    getBoundingClientRect: () => ({ left: 300, top: 500, width: 80, height: 56 }),
    insertAdjacentHTML() {}, scrollIntoView() {}, setSelectionRange() {},
  };
  return el;
}
const elementos = new Map();
const documentStub = {
  documentElement: { dataset: { theme: 'claro' } },
  body: elementoStub(),
  querySelector: sel => {
    if (!elementos.has(sel)) elementos.set(sel, elementoStub());
    return elementos.get(sel);
  },
  querySelectorAll: () => [],
  getElementById: id => documentStub.querySelector('#' + id),
  createElement: () => elementoStub(),
  head: elementoStub(),
  addEventListener() {},
};
const storage = new Map();
const localStorageStub = {
  getItem: k => storage.has(k) ? storage.get(k) : null,
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k),
};
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub, localStorage: localStorageStub, sessionStorage: localStorageStub,
  navigator: { onLine: true }, location: { search: '', href: 'http://localhost/', pathname: '/' },
  history: { replaceState() {} }, innerWidth: 390, innerHeight: 780,
  fetch: async () => ({ ok: true, json: async () => ({ user: null }) }),
  URL, URLSearchParams, FormData: class {}, Image: class {}, FileReader: class {},
  IntersectionObserver: undefined, speechSynthesis: undefined,
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  matchMedia: () => ({ matches: false }),
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const pub = path.join(__dirname, '..', 'public');
for (const arquivo of ['catalog.js', 'app.js', 'estudos.js']) {
  vm.runInContext(fs.readFileSync(path.join(pub, arquivo), 'utf8'), sandbox, { filename: arquivo });
}

/* usuário logado + estudos de exemplo (formações diferentes dos exemplos) */
vm.runInContext(`
  user = { id: 'u1', name: 'Teste', email: 'teste@exemplo.com' };
  estudos = { ...emptyEstudos(),
    formations: [
      { id: 'f1', institution: 'Universidade Exemplo', course: 'Direito', level: 'graduação', period: '3º semestre', goals: ['passar no semestre'] },
      { id: 'f2', institution: 'Escola Técnica', course: 'Técnico de Enfermagem', level: 'técnico', period: 'módulo 2', goals: [] },
    ],
    subjects: [
      { id: 's1', formationId: 'f1', name: 'Direito Civil', teacher: 'Prof. Ana', schedule: [{ weekday: 1, start: '19:00', end: '21:00', room: 'B2' }], grading: { scale: 10, passing: 6 } },
      { id: 's2', formationId: 'f2', name: 'Anatomia', teacher: 'Prof. Diego', schedule: [{ weekday: 4, start: '08:00', end: '10:00', room: 'Lab' }] },
    ],
    events: [{ id: 'e1', formationId: 'f1', subjectId: 's1', type: 'prova', title: 'Prova 1', dueAt: Date.now() + 86400000, status: 'pendente', priority: 'alta' }],
    grades: [{ id: 'g1', subjectId: 's1', title: 'Prova 0', score: 7, maxScore: 10, weight: 1, date: Date.now() }],
    materials: [{ id: 'm1', subjectId: 's1', kind: 'apostila', title: 'Apostila Civil', tags: ['unidade 1'], extractedText: 'Contrato é acordo de vontades.', file: null, url: '' }],
    projects: [{ id: 'p1', subjectId: 's1', type: 'TCC', title: 'TCC Civil', brief: 'Tema livre', status: 'fazendo', structure: [{ title: 'Introdução', done: true }], sources: [] }],
    reviews: [{ id: 'r1', subjectId: 's1', topic: 'contrato', dueAt: Date.now(), intervalDays: 3, status: 'pendente' }],
    mastery: [{ id: 'ma1', subjectId: 's1', topic: 'prescrição', status: 'nao-compreendeu' }],
    goals: [{ id: 'go1', title: '30 min por dia', scope: 'diaria', targetMinutes: 30 }],
    sessions: [{ id: 'se1', subjectId: 's1', title: 'Preparar: Prova 1', startAt: Date.now() + 3600000, minutes: 50, status: 'planejada', auto: true }],
    artifacts: [{ id: 'a1', kind: 'resumo', title: 'Resumo: contrato', provider: 'fallback-local', content: { text: 'Resumo local.', items: [], flashcards: [], questions: [], nodes: [], links: [] }, createdAt: Date.now() }],
    limits: { maxFileBytes: 10485760, note: 'Limite honesto de arquivo.' },
  };
  estudosDashboard = { indicators: { formations: 2, subjects: 2, upcoming7d: 1, reviewsDue: 1, minutesToday: 20, dailyGoalMinutes: 60 },
    reminders: [{ kind: 'evento', id: 'e1', message: 'Chegando: Prova 1', dueAt: Date.now() + 86400000, overdue: false }],
    priorities: [{ id: 'e1', title: 'Prova 1', type: 'prova', dueAt: Date.now() + 86400000, subjectName: 'Direito Civil', reason: 'vence em até 2 dias' }],
    perSubject: [{ subjectId: 's1', name: 'Direito Civil', formationId: 'f1', difficulty: 5, difficultyLevel: 'media',
      average: { average: 7, count: 1 }, scale: 10, mastery: { mastered: 0, reviewTopics: 0, weak: 1 }, evolution: [] }],
    calendar: [{ kind: 'aula', id: 'c1', title: 'Direito Civil', type: 'aula', at: Date.now() + 3600000, room: 'B2' }] };
`, sandbox);

const renderTab = tab => vm.runInContext(`estudosTab = ${JSON.stringify(tab)}; views.estudos()`, sandbox);
for (const [tab, esperado] of [
  ['geral', 'Radar de dificuldades'], ['formacoes', 'Técnico de Enfermagem'],
  ['disciplinas', 'Grade da semana'], ['materiais', 'Apostila Civil'],
  ['trabalhos', 'sem fazer por ti'], ['planejamento', 'Calculadora de médias'],
  ['axia', 'AXIA acadêmica'],
]) {
  const html = renderTab(tab);
  check('DOM estudos aba ' + tab + ' renderiza (' + esperado + ')',
    html.includes('Meus') && html.includes(esperado) &&
    !html.includes('undefined') && !html.includes('[object Object]') && !html.includes('NaN'));
}
const geral = renderTab('geral');
check('DOM estudos: abas, ações rápidas e lembretes presentes',
  geral.includes('estudos-tabs') && geral.includes('Nova formação') && geral.includes('Chegando: Prova 1'));
const axia = renderTab('axia');
check('DOM AXIA acadêmica: ações completas sem emoji-ícone',
  ['Interpretar material', 'Aula personalizada', 'Mapa mental', 'Flashcards', 'Diagrama',
   'Questionário', 'Simulado', 'Revisão espaçada', 'Debate', 'Fontes acadêmicas']
    .every(t => axia.includes(t)) && !/[📚🎓📖✏️🧠]/u.test(axia));
const inicio = vm.runInContext('views.inicio()', sandbox);
check('DOM início tem entrada Meus Estudos', inicio.includes('data-nav="estudos"') && inicio.includes('Modo Imersão'));
const apresentacao = vm.runInContext('user = null; views.apresentacao()', sandbox);
check('DOM apresentação apresenta Modo Imersão sem prometer pagamento',
  apresentacao.includes('Meus Estudos') && apresentacao.includes('Sem pagamento'));
const htmlIndex = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
check('DOM index: menu celular Estudos + topo Meus estudos + bolha completa',
  htmlIndex.includes('data-nav="estudos"') && htmlIndex.includes('Meus estudos') &&
  htmlIndex.includes('bolhaFerramentas') && htmlIndex.includes('bolhaMicrofone') &&
  htmlIndex.includes('bolhaMenu') && htmlIndex.includes('__AXJ_ASSET_VERSION__'));
const css = fs.readFileSync(path.join(pub, 'styles.css'), 'utf8');
check('DOM CSS: claro/escuro herdados, celular sem sobreposição (abas roláveis, grade 1 coluna)',
  css.includes('html[data-theme="escuro"]') && css.includes('.estudos-tabs{') &&
  css.includes('overflow-x:auto') && css.includes('.estudos-grid2{grid-template-columns:1fr}'));

console.log(falhas ? `\n${falhas} falha(s) DOM` : '\nDOM tudo certo ✓');
process.exit(falhas ? 1 : 0);
