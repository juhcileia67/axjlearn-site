'use strict';
/* Teste DOM local (sem navegador) da Parte 2 do site: carrega
   catalog/app/estudos/expansao/parte2 num shim mínimo e renderiza os 12
   modos de aula (curso, guia e disciplina), Aprender Fazendo e trilhas,
   conferindo conteúdo, formas canônicas do contrato /api/parte2,
   ausência de undefined/[object Object]/gabarito e marcação mobile.
   Layout responsivo/temas são conferidos no CSS. */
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
  fetch: async () => ({ ok: false, status: 404, json: async () => ({ ok: false, erro: 'sem servidor no teste DOM' }) }),
  URL, URLSearchParams, FormData: class {}, Image: class {}, FileReader: class {},
  IntersectionObserver: undefined, speechSynthesis: undefined,
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  matchMedia: () => ({ matches: false }),
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const pub = path.join(__dirname, '..', 'public');
for (const arquivo of ['catalog.js', 'app.js', 'estudos.js', 'expansao.js', 'parte2.js']) {
  vm.runInContext(fs.readFileSync(path.join(pub, arquivo), 'utf8'), sandbox, { filename: arquivo });
}

const resultado = vm.runInContext(`
  user = { id: 'u1', name: 'Teste', email: 'teste@exemplo.com' };
  estudos = { ...emptyEstudos(),
    subjects: [{ id: 's1', formationId: 'f1', name: 'Apicultura Urbana', teacher: 'Profa. Mel' }],
    materials: [{ id: 'm1', subjectId: 's1', kind: 'apostila', title: 'Colmeias', tags: [],
      extractedText: 'A colmeia organiza o trabalho das abelhas em favos.\\n\\nA rainha põe os ovos e as operárias cuidam das crias e do mel.' }],
    mastery: [{ id: 'mt1', subjectId: 's1', topic: 'Favos', status: 'revisar' }] };
  const P2 = window.AXJParte2;
  const saida = {};
  saida.modos = P2.MODOS.map(m => m[0]);
  /* aula de curso: 12 modos renderizam sem quebrar */
  saida.aulaPorModo = {};
  for (const [modo, nome] of P2.MODOS) {
    const ctx = P2.ctxCurso('programacao-zero', 0, 0);
    const reg = P2.registroAula(ctx);
    reg.progress.currentMode = modo;
    const html = views.aula('programacao-zero|0|0');
    saida.aulaPorModo[modo] = { temPainel: html.includes('p2-modos'), temNome: html.includes(nome),
      limpo: !/undefined|\\[object Object\\]|NaN/.test(html), tamanho: html.length };
  }
  /* guia e disciplina */
  const htmlGuia = views.guia('arroz');
  saida.guia = { painel: htmlGuia.includes('Modos desta aula'), passos: htmlGuia.includes('data-p2-original') };
  const htmlEstudos = views['aula-modos']('estudos|s1');
  saida.estudos = { painel: htmlEstudos.includes('Apicultura Urbana'), limpo: !/undefined|\\[object Object\\]/.test(htmlEstudos) };
  const htmlEstudosView = views.estudos();
  saida.estudosView = htmlEstudosView.includes('data-p2-estudo="s1"');
  /* conteúdo do servidor: exercícios sem gabarito */
  const ctxEx = P2.ctxCurso('programacao-zero', 0, 0);
  const regEx = P2.registroAula(ctxEx);
  regEx.modes.exercicios = { mode: 'exercicios', provider: 'fallback-local', limitation: 'estrutural',
    content: { title: 'Exercícios', intro: 'Tenta primeiro.', sections: [], items: [], steps: [], cards: [], nodes: [], flashcards: [], script: [], questions: [] },
    exercises: [{ id: 'ex-1', type: 'multipla-escolha', prompt: 'Pergunta de teste?', options: ['A', 'B'], hint: 'dica', topic: 'tema', points: 10 }] };
  regEx.progress.currentMode = 'exercicios';
  const htmlEx = views.aula('programacao-zero|0|0');
  saida.exerciciosServidor = { renderiza: htmlEx.includes('Pergunta de teste?') && htmlEx.includes('data-p2-ex-grade'),
    semGabarito: !/answerIndex|acceptedAnswers/.test(htmlEx) };
  /* correção local (fallback) */
  const exs = P2.exercicios(ctxEx);
  saida.correcaoLocal = P2.corrigirExercicio(exs[0], exs[0].certa).correct === true &&
    P2.corrigirExercicio(exs[0], (exs[0].certa + 1) % exs[0].opcoes.length).correct === false;
  /* projeto local na forma canônica + detalhe */
  const proj = P2.normalizarProjeto({ title: 'Projeto: barco a vela em miniatura', constraints: 'pra presentear' },
    'construir um barco a vela em miniatura', 'local');
  proj.ui = { serverKnown: false, prazoTexto: 'até sábado' };
  P2.estado().projects.push(proj);
  saida.projetoForma = proj.steps.every(s => s.description !== undefined && ['pendente','fazendo','feito'].includes(s.status)) &&
    Array.isArray(proj.entries) && proj.verification.status === 'nao-verificado' && proj.provider === 'local';
  const htmlProj = views.projeto(proj.id);
  saida.projetoDetalhe = { etapas: htmlProj.includes('data-p2-etapa-status'), anexo: htmlProj.includes('data-p2-etapa-anexo'),
    feedback: htmlProj.includes('data-p2-etapa-feedback'), verificacao: htmlProj.includes('data-p2-verify-start'),
    limpo: !/undefined|\\[object Object\\]/.test(htmlProj) };
  const htmlFazendo = views.fazendo();
  saida.fazendo = htmlFazendo.includes('p2FormProjeto') && htmlFazendo.includes('barco a vela');
  /* trilha local canônica + alternativas + detalhe */
  const tr = P2.normalizarTrilha({ title: 'Trilha: sommelier de chás', timeAvailable: 'uns 30 min por dia' },
    'virar sommelier de chás', 'local');
  tr.ui = { serverKnown: false };
  P2.estado().trails.push(tr);
  saida.trilhaForma = tr.nodes.some(n => n.alternativeGroup) &&
    tr.nodes.every(n => n.description !== undefined && n.order !== undefined) && Array.isArray(tr.adaptations);
  const htmlTrilha = views.trilha(tr.id);
  saida.trilhaDetalhe = { nos: htmlTrilha.includes('p2-trilha'), alternativa: htmlTrilha.includes('Caminho alternativo'),
    adaptar: htmlTrilha.includes('data-p2-trilha-adaptar'), limpo: !/undefined|\\[object Object\\]/.test(htmlTrilha) };
  const htmlTrilhas = views.trilhas();
  saida.trilhas = htmlTrilhas.includes('p2FormTrilha') && htmlTrilhas.includes('sommelier');
  /* início e curso integrados, sem duplicar telas */
  const htmlInicio = views.inicio();
  saida.inicio = htmlInicio.includes('Aprender Fazendo') && htmlInicio.includes('data-p2-nav="trilhas"');
  const htmlCurso = views.curso('programacao-zero');
  saida.curso = htmlCurso.includes('data-p2-criar-projeto-curso') && htmlCurso.includes('data-p2-criar-trilha-curso');
  /* merge: ui local preservado, tombstone apaga, remoto novo entra */
  const regLocal = P2.registroAula(P2.ctxGuia('arroz'));
  regLocal.ui.checkpoints = ['b1'];
  P2.mesclar({ lessons: [{ id: regLocal.id, title: regLocal.title, topic: 'arroz', modes: {},
      progress: { currentMode: 'flashcards', modes: {} }, updatedAt: Date.now() + 10000 }],
    projects: [], trails: [], deleted: [{ collection: 'projects', id: proj.id, deletedAt: Date.now() + 10000 }] });
  const regDepois = P2.estado().lessons.find(l => l.id === regLocal.id);
  saida.merge = { uiPreservado: !!(regDepois.ui && regDepois.ui.checkpoints.includes('b1')),
    modoRemoto: regDepois.progress.currentMode === 'flashcards',
    tombstone: !P2.estado().projects.some(p => p.id === proj.id) };
  saida.progresso = P2.progressoAula(P2.ctxGuia('arroz'), regDepois);
  saida;
`, sandbox);

check('12 modos com ids do contrato', JSON.stringify(resultado.modos) === JSON.stringify([
  'leitura-completa', 'leitura-rapida', 'imagens-diagrama', 'visual-interativo', 'narracao',
  'conversa', 'demonstracao-pratica', 'exercicios', 'projeto-orientado', 'mapa-mental',
  'flashcards', 'simulacao']));
for (const [modo, r] of Object.entries(resultado.aulaPorModo))
  check('aula modo ' + modo + ' renderiza limpo', r.temPainel && r.temNome && r.limpo && r.tamanho > 2000);
check('guia com painel de modos e passos originais', resultado.guia.painel && resultado.guia.passos);
check('disciplina de Meus Estudos nos modos', resultado.estudos.painel && resultado.estudos.limpo);
check('Meus Estudos lista disciplina pros modos', resultado.estudosView);
check('exercícios do servidor renderizam sem gabarito', resultado.exerciciosServidor.renderiza && resultado.exerciciosServidor.semGabarito);
check('correção local de exercício (fallback)', resultado.correcaoLocal);
check('projeto local na forma canônica', resultado.projetoForma);
check('detalhe do projeto: etapas/anexo/feedback/verificação',
  resultado.projetoDetalhe.etapas && resultado.projetoDetalhe.anexo &&
  resultado.projetoDetalhe.feedback && resultado.projetoDetalhe.verificacao && resultado.projetoDetalhe.limpo);
check('Aprender Fazendo lista e cria', resultado.fazendo);
check('trilha local canônica com alternativeGroup', resultado.trilhaForma);
check('detalhe da trilha: nós/alternativa/adaptar',
  resultado.trilhaDetalhe.nos && resultado.trilhaDetalhe.alternativa &&
  resultado.trilhaDetalhe.adaptar && resultado.trilhaDetalhe.limpo);
check('trilhas lista e cria', resultado.trilhas);
check('início integrado (fazendo/trilhas)', resultado.inicio);
check('curso integrado (projeto/trilha do curso)', resultado.curso);
check('merge preserva ui, aceita remoto e tombstone apaga',
  resultado.merge.uiPreservado && resultado.merge.modoRemoto && resultado.merge.tombstone);
check('progresso da aula é número 0-100', resultado.progresso >= 0 && resultado.progresso <= 100);

/* CSS: identidade, temas, toque, mobile/desktop */
const css = fs.readFileSync(path.join(pub, 'parte2.css'), 'utf8');
check('CSS usa variáveis da identidade (claro/escuro)', css.includes('var(--superficie)') && css.includes('var(--acento)') && css.includes('html[data-theme="escuro"]'));
check('CSS toque mínimo 48px nos chips', /\.p2-chips button\{[^}]*min-height:48px/.test(css));
check('CSS celular primeiro + breakpoint', css.includes('@media(max-width:560px)'));
check('CSS sem cor fixa de fundo neutro', !/background:\s*#(fff|ffffff|000|111)\b/i.test(css));
const index = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
check('index carrega parte2.css/js versionados', index.includes('/parte2.css?v=__AXJ_ASSET_VERSION__') && index.includes('/parte2.js?v=__AXJ_ASSET_VERSION__'));
check('parte2 carrega depois da expansao', index.indexOf('/expansao.js') < index.indexOf('/parte2.js'));

console.log(falhas ? ('\n' + falhas + ' falha(s)') : '\nTudo certo no DOM da Parte 2.');
process.exit(falhas ? 1 : 0);
