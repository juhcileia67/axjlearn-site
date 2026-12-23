'use strict';
/* Imagens educativas: cena certa por tema, legenda/alt/crédito,
   mostrar/ocultar com preferência e CSS mobile sem estourar. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let falhas = 0;
const check = (nome, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; };

const storage = new Map();
const listeners = {};
const sandbox = {
  console,
  localStorage: {
    getItem: k => storage.has(k) ? storage.get(k) : null,
    setItem: (k, v) => storage.set(k, String(v)),
  },
  document: {
    addEventListener: (ev, fn) => { listeners[ev] = fn; },
    createElement: () => ({ setAttribute() {}, querySelector: () => ({}) }),
    body: { appendChild() {} },
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'public', 'imagens.js'), 'utf8'), sandbox);
const IMG = sandbox.window.AXJ_IMAGENS;
check('biblioteca de cenas carregada', IMG && IMG.CENAS.length >= 24);

const casos = [
  ['Frações: metade e um quarto', 'fracao'], ['A célula e suas partes', 'celula'],
  ['Circuito elétrico simples', 'circuito'], ['Como cozinhar arroz soltinho', 'panela'],
  ['Alfabetização: sons das letras', 'letras'], ['Mapa e território', 'mapa'],
  ['Átomo e tabela periódica', 'atomo'], ['Higiene das mãos', 'higiene'],
  ['Geometria: área do retângulo', 'geometria'], ['Direitos e proteção', 'escudo'],
  ['Informática básica: arquivos e pastas', 'computador'], ['Cidadania e direitos do consumidor', 'balanca'],
  ['Comunicação: escuta e conversa difícil', 'conversa'], ['Organização pessoal: agenda e prioridades', 'agenda'],
  ['Saúde e bem-estar: sono e movimento', 'saude'], ['Maquiagem leve pro dia a dia', 'maquiagem'],
];
for (const [titulo, cena] of casos)
  check('cena de "' + titulo + '" = ' + cena, IMG.escolher(titulo, []).cena === cena);

const htmlAula = IMG.aula({ title: 'Frações na cozinha', glossary: [{ term: 'Fração' }, { term: 'Inteiro' }] }, { title: 'Matemática' });
check('aula tem svg com alt, legenda e crédito próprio',
  htmlAula.includes('<svg') && htmlAula.includes('role="img"') && htmlAula.includes('aria-label=') &&
  htmlAula.includes('Observe a ilustração') && htmlAula.includes('Ilustração própria do AXJLearn') &&
  htmlAula.includes('não é foto'));
check('aula tem ocultar e ampliar', htmlAula.includes('Ocultar imagem') && htmlAula.includes('Ampliar'));
const htmlGuia = IMG.guia({ title: 'Como fazer a identidade (RG/CIN)', area: 'Documentos e banco', desc: '' });
check('guia Mãe tem imagem de documento com legenda', htmlGuia.includes('<svg') && htmlGuia.includes('documento prova'));

storage.set('axj-imagens', 'ocultar');
const htmlOculto = IMG.guia({ title: 'Arroz soltinho', area: 'Casa e comida' });
check('preferência ocultar respeitada', htmlOculto.includes('Mostrar imagem') && htmlOculto.includes('hidden'));
storage.delete('axj-imagens');

const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'imagens.css'), 'utf8');
check('CSS mobile: svg fluído e botões em linha cheia',
  css.includes('width:100%') && css.includes('@media (max-width:560px)') && css.includes('.axj-imagem-btn{flex:1}'));
const index = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
check('index carrega imagens.js/css versionados',
  index.includes('/imagens.js?v=__AXJ_ASSET_VERSION__') && index.includes('/imagens.css?v=__AXJ_ASSET_VERSION__'));
const modalidades = fs.readFileSync(path.join(__dirname, '..', 'public', 'modalidades.js'), 'utf8');
const app = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
check('aula e guia renderizam imagem', modalidades.includes('AXJ_IMAGENS.aula') && app.includes('AXJ_IMAGENS.guia'));

const { COURSES } = require('../src/content/index.js');
check('toda aula do servidor tem imagem com alt/legenda/crédito',
  COURSES.every(c => c.modules.every(m => m.lessons.every(l =>
    l.images && l.images[0] && l.images[0].altText && l.images[0].caption && l.images[0].credit))));

/* ---------- explicações ilustradas contextuais ---------- */
const ILU = sandbox.window.AXJ_ILUSTRADAS;
check('API AXJ_ILUSTRADAS exposta (opcoes/combinar/sequencia)',
  ILU && typeof ILU.opcoes === 'function' && typeof ILU.combinar === 'function' && typeof ILU.sequencia === 'function');
check('biblioteca combinável: poses, objetos e cenários',
  ILU.POSES.length >= 6 && ILU.OBJETOS.length >= 15 && ILU.CENARIOS.length >= 5);

const ctxAula = { titulo: 'Frações na cozinha', texto: 'metade e um quarto da pizza',
  labels: ['Fração', 'Inteiro'], exemplos: ['Cortar a pizza em 4 partes iguais e pegar 1.'],
  passos: ['Corte a pizza em 4 partes iguais', 'Pegue 1 parte: isso é 1/4', 'Confira se as partes têm o mesmo tamanho'] };
const barra = ILU.opcoes(ctxAula);
check('barra contextual com as 4 opções, mesmo já compreendendo',
  ['Ver exemplo ilustrado', 'Mostrar como se faz', 'Visualizar passo a passo', 'Explicar com desenhos']
    .every(r => barra.includes(r)) && barra.includes('Mesmo já entendendo'));
check('barra acessível: grupo nomeado, aria-expanded/controls e saída aria-live',
  barra.includes('role="group"') && barra.includes('aria-label="Explicação ilustrada de Frações na cozinha"') &&
  barra.includes('aria-expanded="false"') && barra.includes('aria-controls=') && barra.includes('aria-live="polite"'));
const barraParcial = ILU.opcoes(ctxAula, ['exemplo', 'desenhos']);
check('barra aceita subconjunto de opções',
  barraParcial.includes('Ver exemplo ilustrado') && !barraParcial.includes('Visualizar passo a passo'));

const combinado = ILU.combinar({ titulo: 'Arroz soltinho', texto: 'cozinhar arroz na panela', labels: ['Água', 'Tampa'] });
check('combinar junta cena do tema, personagem, objeto, cenário e seta',
  combinado.includes('<svg') && combinado.includes('aria-label="Ilustração de Arroz soltinho') &&
  combinado.includes('Panela tampada') && combinado.includes('<polygon') && combinado.includes('Água'));
check('combinar tem legenda e crédito, sem rede nem foto externa',
  combinado.includes('Observe o desenho') && combinado.includes('Ilustração própria do AXJLearn') &&
  !combinado.includes('<img') && !combinado.includes('src='));
check('detectar escolhe objeto/cenário/pose pelo contexto',
  (() => { const d = ILU.detectar('como cozinhar arroz na panela'); return d.objeto === 'panela' && d.cenario === 'cozinha' && d.pose === 'fazendo'; })());
check('combinar escapa texto do conteúdo (sem injeção)',
  !ILU.combinar({ titulo: '<script>alert(1)</script>', texto: 'x' }).includes('<script>'));

const seq = ILU.sequencia(ctxAula.passos, ctxAula);
check('sequência: um desenho por etapa real, na ordem, com alt por passo',
  (seq.match(/axj-seq-passo/g) || []).length === 3 &&
  seq.includes('Passo 1.</strong> Corte a pizza em 4 partes iguais') &&
  seq.includes('aria-label="Passo 2 de 3: Pegue 1 parte') &&
  seq.includes('Desenhos próprios do AXJLearn'));
const seqLonga = ILU.sequencia(Array.from({ length: 13 }, (_, i) => 'Etapa número ' + (i + 1) + ' do conteúdo'), { titulo: 'Longo' });
check('sequência longa mostra 10 desenhos e avisa o resto no texto',
  (seqLonga.match(/axj-seq-passo/g) || []).length === 10 && seqLonga.includes('outros 3 passos'));
check('extrairPassos lê lista numerada da resposta da AXIA',
  ILU.extrairPassos('Faz assim:\n1. Lave as mãos\n2. Seque bem\n3. Passe o sabão').length === 3);
check('sequência sem passos deriva das frases do texto',
  ILU.sequencia([], { titulo: 'Higiene', texto: 'Lave as mãos com água e sabão por vinte segundos. Seque bem entre os dedos depois.' })
    .includes('Lave as mãos'));

/* clique na opção renderiza na própria tela e alterna (delegação em imagens.js) */
const idBarra = (barra.match(/data-axj-ilustrada-id="([^"]+)"/) || [])[1];
const saidaFake = { hidden: true, innerHTML: '', dataset: {} };
const btnFake = { dataset: { axjIlustrada: 'passo-a-passo', axjIlustradaId: idBarra },
  attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, closest: () => caixaFake };
const caixaFake = { querySelector: () => saidaFake, querySelectorAll: () => [btnFake] };
const clique = () => listeners.click({ target: { closest: sel => sel === '[data-axj-ilustrada]' ? btnFake : null } });
clique();
check('clique em "Visualizar passo a passo" abre a sequência na tela',
  saidaFake.hidden === false && saidaFake.innerHTML.includes('axj-seq-passo') && btnFake.attrs['aria-expanded'] === 'true');
clique();
check('segundo clique fecha e volta aria-expanded',
  saidaFake.hidden === true && saidaFake.innerHTML === '' && btnFake.attrs['aria-expanded'] === 'false');

/* integração nas superfícies, sem seção separada no menu */
const ler = f => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
check('cursos (modalidades): barra na aula e na página do curso',
  modalidades.includes('mdIlustradasAulaHtml(aula, curso)') && modalidades.includes('mdIlustradasCursoHtml(curso)'));
check('AXIA (app): barra na resposta da conversa/bolha e na aula do catálogo',
  app.includes('ilustradasMsgHtml') && (app.match(/AXJ_ILUSTRADAS\.opcoes/g) || []).length >= 2);
check('Mãe, como faz? (mae.js): barra no guia com os passos reais do guia',
  ler('mae.js').includes('inserirIlustradasGuia') && ler('mae.js').includes("querySelectorAll('.passo-texto')"));
check('Imersão Acadêmica (estudos): barra no artefato e no material',
  (ler('estudos.js').match(/AXJ_ILUSTRADAS\.opcoes/g) || []).length >= 2);
check('parte2: barra no painel de modos e desenho real no modo Imagens',
  ler('parte2.js').includes('AXJ_ILUSTRADAS.opcoes') && ler('parte2.js').includes('AXJ_ILUSTRADAS.svgCombinado'));
check('expansão: barra no mapa (habilidade) e no radar (ponto de atenção)',
  (ler('expansao.js').match(/AXJ_ILUSTRADAS\.opcoes/g) || []).length >= 2);
check('sem seção separada no menu (index não ganha item de ilustrações)',
  !index.includes('data-nav="ilustradas"') && !index.includes('Explicações ilustradas</button>'));
check('CSS contextual: toque de 44px, sequência em grade e movimento reduzido',
  css.includes('.axj-ilustradas-btn{min-height:44px') && css.includes('.axj-seq-lista{') &&
  css.includes('prefers-reduced-motion') && css.includes('[aria-expanded="true"]'));

if (falhas) { console.error(falhas + ' falha(s)'); process.exit(1); }
console.log('imagens: tudo certo');
