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

if (falhas) { console.error(falhas + ' falha(s)'); process.exit(1); }
console.log('imagens: tudo certo');
