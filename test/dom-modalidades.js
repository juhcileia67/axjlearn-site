'use strict';
/* Teste DOM local (sem navegador) da Parte A do site: catálogo honesto
   multiárea/multinível, escolha de modalidade com prévia, aula real em
   todas as modalidades e troca de ações — contra o contrato
   /api/content/* mockado (dois cursos publicados: não é só Programação).
   Layout/temas são conferidos no CSS. */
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

const AULA = {
  id: 'variaveis', title: 'Variáveis sem medo', moduleTitle: 'Primeiros passos', minutes: 12,
  objectives: ['Guardar um valor numa variável', 'Mostrar o valor na tela'],
  sections: [
    { heading: 'O que é uma variável', body: 'Variável é uma caixinha com nome.\n\nVocê guarda um valor nela e usa o nome pra pegar o valor de volta.' },
    { heading: 'Criando a sua', body: 'Em JavaScript, let nome = "Ju"; cria a caixinha nome com o texto Ju dentro.' },
  ],
  examples: ['let idade = 30; guarda o número 30 na caixinha idade.'],
  diagram: { title: 'Como a variável funciona', nodes: [
    { id: 'a', label: 'Nome', detail: 'let idade' }, { id: 'b', label: 'Valor', detail: '30' },
    { id: 'c', label: 'Uso', detail: 'mostrar idade' }],
    edges: [{ from: 'a', to: 'b', label: 'guarda' }, { from: 'b', to: 'c', label: 'lê' }] },
  commonMistakes: ['Usar a variável antes de criar.', 'Esquecer as aspas no texto.'],
  glossary: [{ term: 'Variável', definition: 'Nome que guarda um valor.' }],
  exercises: [
    { id: 'ex1', type: 'multipla', prompt: 'O que let nome = "Ju"; faz?', options: ['Cria a variável nome com Ju', 'Apaga o nome'], hint: 'Pensa na caixinha com etiqueta.' },
    { id: 'ex2', type: 'texto', prompt: 'Explica com suas palavras o que é uma variável.', hint: 'Caixinha com nome…' },
  ],
  summary: 'Variável é uma caixinha com nome que guarda um valor pra usar depois.',
  references: [{ title: 'MDN — Variáveis', url: 'https://developer.mozilla.org/pt-BR/docs/Learn/JavaScript/First_steps/Variables' }],
  project: { title: 'Sua primeira caixinha', steps: ['Cria uma variável com seu nome.', 'Mostra na tela.', 'Envia um print.'],
    checklist: ['Usei let', 'O valor apareceu'] },
  analogy: 'Variável é igual gaveta etiquetada: a etiqueta é o nome, dentro vai o valor.',
  simpleVersion: 'É uma caixinha com nome: guarda um valor e pega pelo nome.',
};
const CURSOS_SERVIDOR = [
  { id: 'programacao-zero', title: 'Programação do Zero', area: 'Tecnologia', level: 'Começando',
    status: 'publicado', description: 'Do primeiro clique ao teu primeiro projeto.', lessonsCount: 2,
    objectives: ['Escrever seu primeiro programa'] },
  { id: 'historia-brasil', title: 'História do Brasil sem Decoreba', area: 'História', level: 'Revisão',
    status: 'publicado', description: 'Linha do tempo com sentido.', lessonsCount: 1, objectives: ['Ligar causas e consequências'] },
];
function respostaJson(obj, status) {
  return { ok: !status || status < 300, status: status || 200, json: async () => obj };
}
async function fetchMock(url, opts) {
  const u = String(url);
  if (u === '/api/content/catalog') return respostaJson({ ok: true, courses: CURSOS_SERVIDOR });
  if (u === '/api/content/courses/programacao-zero') return respostaJson({ ok: true, course: {
    ...CURSOS_SERVIDOR[0], modules: [{ id: 'm1', title: 'Primeiros passos', lessons: [
      { id: 'variaveis', title: 'Variáveis sem medo', minutes: 12, objectives: AULA.objectives },
      { id: 'decisoes', title: 'Decisões com se', minutes: 14 }] }] } });
  if (u === '/api/content/courses/historia-brasil') return respostaJson({ ok: true, course: {
    ...CURSOS_SERVIDOR[1], modules: [{ id: 'm1', title: 'Brasil colônia', lessons: [
      { id: 'chegada', title: 'A chegada dos portugueses', minutes: 10 }] }] } });
  if (u.includes('/lessons/variaveis/exercises/grade')) {
    const body = JSON.parse(opts.body);
    return respostaJson({ ok: true, score: 50, passed: false, results: [
      { id: 'ex1', correct: String(body.answers.ex1) === '0', feedback: 'Confere a caixinha com etiqueta.' },
      { id: 'ex2', correct: /caixinha|guarda/.test(String(body.answers.ex2 || '')), feedback: 'Boa explicação.' }] });
  }
  if (u.endsWith('/lessons/variaveis')) return respostaJson({ ok: true, lesson: AULA });
  if (u.endsWith('/modality') || u.endsWith('/progress')) return respostaJson({ ok: true });
  if (u.endsWith('/submissions')) return respostaJson({ ok: true, feedback: 'Recebido! Mostra também o valor na tela.' });
  return respostaJson({ ok: false, erro: 'sem servidor no teste DOM' }, 404);
}
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub, localStorage: localStorageStub, sessionStorage: localStorageStub,
  navigator: { onLine: true }, location: { search: '', href: 'http://localhost/', pathname: '/' },
  history: { replaceState() {} }, innerWidth: 390, innerHeight: 780,
  fetch: fetchMock,
  URL, URLSearchParams, FormData: class {}, Image: class {}, FileReader: class {},
  IntersectionObserver: undefined,
  speechSynthesis: { speak() {}, cancel() {}, pause() {}, resume() {} },
  SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  matchMedia: () => ({ matches: false }),
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const pub = path.join(__dirname, '..', 'public');
for (const arquivo of ['catalog.js', 'app.js', 'estudos.js', 'expansao.js', 'parte2.js', 'modalidades.js', 'fontes.js']) {
  vm.runInContext(fs.readFileSync(path.join(pub, arquivo), 'utf8'), sandbox, { filename: arquivo });
}

(async () => {
  const r = await vm.runInContext(`(async () => {
    user = { id: 'u1', name: 'Teste', email: 'teste@exemplo.com' };
    window.AXJ_CATALOG.courses.push({ id:'curso-ainda-nao-existe', area:'Teste', title:'Curso Futuro de Teste', level:'Começando', etapa:7, status:'em-desenvolvimento', lessons:null, desc:'Ainda sem conteúdo real.' });
    const M = window.AXJModalidades;
    const saida = {};
    saida.areas = [...new Set(M.cursos().map(c => c.area))];
    saida.niveis = [...new Set(M.cursos().map(c => c.level))];
    saida.totalLocal = M.cursos().length;
    saida.explorarAntes = views.explorar();
    await M.carregarCatalogo(true); await new Promise(res => setTimeout(res, 30));
    saida.explorar = views.explorar();
    M.dados.filtro = { q: '', area: 'História', nivel: 'Todos', etapa: 'Todas' };
    saida.explorarHistoria = views.explorar();
    M.dados.filtro = { q: 'zzz-nada', area: 'Todas', nivel: 'Todos', etapa: 'Todas' };
    saida.explorarVazio = views.explorar();
    M.dados.filtro = { q: '', area: 'Todas', nivel: 'Todos', etapa: 'Todas' };
    /* curso publicado sem escolha: tela de modalidade com prévia */
    await M.carregarCurso('programacao-zero', true);
    saida.cursoGate = views.curso('programacao-zero');
    await M.definirModalidade('programacao-zero', 'dinamico', []);
    saida.curso = views.curso('programacao-zero');
    /* aula real em cada modalidade */
    await M.carregarAula('programacao-zero', 'variaveis', 0, 0, true);
    saida.aulaPorModalidade = {};
    for (const m of M.MODALIDADES) {
      await M.definirModalidade('programacao-zero', m.id, m.id === 'personalizado' ? ['leitura', 'audio', 'fazendo'] : []);
      saida.aulaPorModalidade[m.id] = views.aula('programacao-zero|0|0');
    }
    /* outro curso publicado também ganha modalidade + aula (não só Programação) */
    await M.carregarCurso('historia-brasil', true);
    saida.cursoHistoriaGate = views.curso('historia-brasil');
    /* curso em desenvolvimento: honesto, sem aula inventada */
    saida.cursoDev = views.curso('curso-ainda-nao-existe');
    saida.aulaDev = views.aula('curso-ainda-nao-existe|0|0');
    /* correção local só com gabarito; sem gabarito não inventa */
    const aulaNorm = M.normAula({ lesson: ${JSON.stringify(AULA)} }, null, 0, 0);
    saida.correcaoSemGabarito = M.corrigirLocal(aulaNorm, { ex1: '0', ex2: 'caixinha' });
    aulaNorm.exercises[0].answer = 0;
    saida.correcaoComGabarito = M.corrigirLocal(aulaNorm, { ex1: '0' });
    saida.textoAudio = M.textoAula(aulaNorm);
    saida.recomendacao = M.recomendacao('curso-novo');
    return saida;
  })()`, sandbox);

  const limpo = html => !/undefined|\[object Object\]|NaN/.test(html);
  check('catálogo local amplo: 40+ cursos', r.totalLocal >= 40);
  check('áreas diversas (15+)', r.areas.length >= 15);
  for (const area of ['Tecnologia', 'Inteligência Artificial', 'Design', 'Marketing', 'Finanças', 'Psicologia',
    'História', 'Matemática', 'Português', 'Idiomas', 'Artes', 'Gastronomia', 'Beleza', 'Fotografia',
    'Games', 'Streaming', 'Concursos', 'Escolar', 'Cotidiano'])
    check('área presente: ' + area, r.areas.includes(area));
  check('níveis diversos', ['Começando', 'Intermediário', 'Avançado', 'Revisão', 'Profissional', 'Escolar']
    .every(n => r.niveis.includes(n)));
  check('explorar: destaque com conteúdo real (2 cursos)', r.explorar.includes('Com conteúdo real') &&
    r.explorar.includes('Programação do Zero') && r.explorar.includes('História do Brasil sem Decoreba') &&
    r.explorar.includes('Conteúdo real disponível'));
  check('explorar: em desenvolvimento marcado, sem fingir pronto',
    r.explorar.includes('Em desenvolvimento') && r.explorar.includes('Curso Futuro de Teste'));
  check('explorar: busca + filtro área/nível', r.explorar.includes('id="mdBusca"') &&
    r.explorar.includes('id="mdNivel"') && r.explorar.includes('data-md-area="História"'));
  check('filtro por área funciona', r.explorarHistoria.includes('História do Brasil') &&
    !r.explorarHistoria.includes('Design no Celular'));
  check('estado vazio do filtro', r.explorarVazio.includes('Nada com esse filtro'));
  check('capas por área', /md-capa-(violeta|azul|rosa|laranja|verde|terra)/.test(r.explorar));
  check('curso: tela "Como você prefere aprender?"', r.cursoGate.includes('Como você prefere aprender?'));
  for (const nome of ['Dinâmico / Visual', 'Leitura / Aprofundamento', 'Aprender Fazendo',
    'Professora Particular', 'Áudio', 'Imersão Acadêmica', 'Personalizado'])
    check('modalidade na escolha: ' + nome, r.cursoGate.includes(nome));
  check('prévia do mesmo conteúdo em cada modalidade',
    (r.cursoGate.match(/md-previa/g) || []).length >= 7 && r.cursoGate.includes('Variáveis sem medo'));
  check('personalizado combinável (checkboxes)', r.cursoGate.includes('data-md-combinada'));
  check('curso após escolha: módulos/aulas reais + trocar modalidade',
    r.curso.includes('Variáveis sem medo') && r.curso.includes('Trocar modalidade') &&
    r.curso.includes('data-aula="programacao-zero|0|0"'));
  const din = r.aulaPorModalidade.dinamico;
  check('aula dinâmica: passos + diagrama + objetivos', din.includes('Passo 1 de') &&
    din.includes('Como a variável funciona') && din.includes('Guardar um valor'));
  check('aula real completa: teoria/exemplo/erros/exercícios/resumo/referências',
    din.includes('caixinha com nome') && din.includes('Erros comuns') &&
    r.aulaPorModalidade.leitura.includes('Exemplos') && din.includes('Exercícios') &&
    din.includes('Resumo pra guardar') && din.includes('Referências') && din.includes('developer.mozilla.org'));
  check('ações de troca na aula (9)', ['Explique mais simples', 'Mostre com imagens', 'Demonstre na prática',
    'Me dê uma analogia', 'Aprofunde', 'Como iniciante', 'Transforme em áudio', 'Quero tentar sozinho',
    'Conversar com a AXIA'].every(a => din.includes(a)));
  const lei = r.aulaPorModalidade.leitura;
  check('leitura: glossário + marca-texto + anotações', lei.includes('Glossário') &&
    lei.includes('data-md-marca') && lei.includes('Suas anotações desta aula'));
  const faz = r.aulaPorModalidade.fazendo;
  check('fazendo: etapas + envio print/arquivo + feedback', faz.includes('Sua primeira caixinha') &&
    faz.includes('data-md-etapa') && faz.includes('type="file"') && faz.includes('Enviar e receber feedback'));
  const prof = r.aulaPorModalidade.professora;
  check('professora: AXIA conduz sem resposta na lata + conteúdo presente',
    prof.includes('não entrega resposta pronta') && prof.includes('caixinha com nome'));
  const aud = r.aulaPorModalidade.audio;
  check('áudio: controles + velocidade + transcrição real', aud.includes('data-md-audio="tocar"') &&
    aud.includes('data-md-audio="pausar"') && aud.includes('Velocidade') &&
    aud.includes('Transcrição da aula') && aud.includes('caixinha com nome'));
  const ime = r.aulaPorModalidade.imersao;
  check('imersão: liga com Meus Estudos', ime.includes('Meus Estudos') && ime.includes('data-md-imersao'));
  const per = r.aulaPorModalidade.personalizado;
  check('personalizado: combina leitura+áudio+fazendo na mesma aula',
    per.includes('Glossário') && per.includes('Transcrição da aula') && per.includes('Sua primeira caixinha'));
  check('catálogo organizado por etapa com filtro', r.explorar.includes('Etapa 1') && r.explorar.includes('Filtrar por etapa'));
  check('outro curso publicado também pede modalidade', r.cursoHistoriaGate.includes('Como você prefere aprender?'));
  check('curso em desenvolvimento honesto', r.cursoDev.includes('em desenvolvimento') &&
    r.cursoDev.includes('não finge') || r.cursoDev.includes('não fing'));
  check('aula de curso sem conteúdo não é inventada', r.aulaDev.includes('ainda não existe de verdade'));
  check('correção local sem gabarito não inventa', r.correcaoSemGabarito === null);
  check('correção local com gabarito corrige', Array.isArray(r.correcaoComGabarito) &&
    r.correcaoComGabarito[0].correct === true);
  check('texto de áudio é o conteúdo real', r.textoAudio.includes('caixinha com nome') &&
    r.textoAudio.includes('Resumo.'));
  check('sem undefined/[object Object]/NaN nas telas',
    [r.explorar, r.cursoGate, r.curso, din, lei, faz, prof, aud, ime, per, r.cursoDev, r.aulaDev].every(limpo));
  const css = fs.readFileSync(path.join(pub, 'modalidades.css'), 'utf8');
  check('CSS usa variáveis dos temas claro/escuro', css.includes('var(--superficie)') &&
    css.includes('var(--tinta)') && css.includes('html[data-theme="escuro"]'));
  check('CSS celular primeiro + toque grande', css.includes('@media(max-width:560px)') &&
    css.includes('min-height:44px'));
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  check('index carrega modalidades depois da Parte 2',
    html.indexOf('parte2.js') < html.indexOf('modalidades.js') && html.includes('modalidades.css'));
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
