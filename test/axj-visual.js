'use strict';
/* AXJ Visual oficial (Axi): identidade, biblioteca, compositor JSON
   validado, seleção por contexto, demos reais, player acessível e
   integração contextual — sem rede e sem imagem estática. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let falhas = 0;
const check = (nome, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; };
const ler = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const V = require('../public/axj-visual.js');

/* ---------- identidade oficial do Axi ---------- */
check('paleta oficial exata', V.PALETA.tinta === '#111936' && V.PALETA.lavanda === '#DFC1F7' &&
  V.PALETA.violeta === '#793AB6' && V.PALETA.menta === '#A6E8C7' &&
  V.PALETA.pessego === '#FFB783' && V.PALETA.marfim === '#FCF9F5');
const axiSvg = V.axi(172, 356, { expressao: 'curiosidade', pose: 'apontando' });
check('Axi: camiseta lavanda, contorno azul-noite, símbolo violeta A/livro',
  axiSvg.includes('#DFC1F7') && axiSvg.includes('#111936') && axiSvg.includes('#793AB6'));
check('Axi: cabeça redonda, olhos ovais e mãos redondas (SVG, não imagem)',
  axiSvg.includes('<circle cx="0" cy="-146" r="47"') && axiSvg.includes('<ellipse') &&
  (axiSvg.match(/r="11\.5"/g) || []).length === 2 && !axiSvg.includes('<img'));
check('6 expressões pedidas + neutra', ['curiosidade', 'duvida', 'concentracao', 'descoberta', 'alegria', 'calma']
  .every(e => V.EXPRESSOES.includes(e)));
check('expressões geram rostos diferentes', new Set(V.EXPRESSOES.map(e =>
  V.axi(0, 0, { expressao: e }))).size === V.EXPRESSOES.length);
check('poses variadas (apontar/pensar/fazer/ler/celebrar/andar/correr/pular/escrever/contar)',
  ['apontando', 'pensando', 'fazendo', 'lendo', 'celebrando', 'andando', 'correndo', 'pulando', 'escrevendo', 'contando']
    .every(p => V.POSES.includes(p)) && V.POSES.length >= 14);
check('biblioteca de objetos ampla', V.OBJETOS.length >= 40 &&
  ['camiseta', 'bacia', 'sabao', 'varal', 'bola', 'banana', 'bicicleta', 'maca', 'laranja', 'laranja-metade']
    .every(o => V.OBJETOS.includes(o)));
check('elementos educacionais', ['cartao', 'silaba', 'fracao', 'reta-numerica', 'grafico-barras', 'quadro', 'balao', 'seta', 'check', 'xis', 'simbolo']
  .every(o => V.EDUCACIONAIS.includes(o)));
check('cenários variados', V.CENARIOS.length >= 10 &&
  ['lavanderia', 'escola', 'cozinha', 'laboratorio', 'biblioteca', 'natureza', 'rua'].every(c => V.CENARIOS.includes(c)));

/* ---------- demos reais ---------- */
const demo = id => V.selecionar({ demo: id });
check('demo lavar camiseta: 7 etapas Mãe como faz', demo('lavar-camiseta').etapas.length === 7 &&
  demo('lavar-camiseta').contexto === 'mae');
check('demo letra B: bola, banana, bicicleta', (() => {
  const d = demo('letra-b'); const txt = JSON.stringify(d);
  return txt.includes('bola') && txt.includes('banana') && txt.includes('bicicleta');
})());
check('demo verbos: correr, pular, ler, escrever', (() => {
  const txt = JSON.stringify(demo('verbos')).toLowerCase();
  return ['correr', 'pular', 'ler', 'escrever'].every(v => txt.includes(v));
})());
check('demo matemática: 5−2=3 maçãs e fração laranja metade',
  JSON.stringify(demo('subtracao-macas')).includes('5 − 2 = 3') &&
  JSON.stringify(demo('fracao-laranja')).includes('1/2'));
check('todas as demos validam e têm outro exemplo + versão simples',
  V.DEMOS.every(d => { const c = demo(d.id); const v = V.validarCena(c);
    return v.ok && c.outros.length >= 1 && c.etapas.every(e => e.simples); }));
check('seleção por contexto acha as demos pelo assunto',
  V.selecionar({ titulo: 'Como lavar uma camiseta na mão', contexto: 'mae' }).etapas.length === 7 &&
  V.selecionar({ titulo: 'Letra B', texto: 'bola banana bicicleta' }).titulo.includes('Letra B') &&
  V.selecionar({ titulo: 'Verbos', texto: 'correr pular ler escrever' }).titulo.includes('Verbos') &&
  V.selecionar({ titulo: 'Subtração com maçãs', texto: '5-2' }).titulo.includes('5') &&
  V.selecionar({ titulo: 'Fração: metade da laranja' }).titulo.includes('metade'));

/* ---------- compositor JSON validado ---------- */
const cenaOk = { titulo: 'Teste', etapas: [{ titulo: 'Um', texto: 'Texto', cenario: 'escola',
  axi: { expressao: 'alegria', pose: 'apontando' },
  elementos: [{ tipo: 'bola', posicao: 'centro' }], labels: ['bola'] }] };
check('cena válida compõe SVG com Axi, título e alt', (() => {
  const svg = V.comporCena(cenaOk, 0);
  return svg.includes('<svg') && svg.includes('data-axjv-axi') && svg.includes('role="img"') &&
    svg.includes('aria-label=') && svg.includes('<title>');
})());
check('rejeita código arbitrário e chaves perigosas', (() => {
  const ruim = JSON.parse(JSON.stringify(cenaOk));
  ruim.etapas[0].elementos[0].onclick = 'alert(1)';
  ruim.etapas[0].elementos[0].href = 'javascript:alert(1)';
  const v = V.validarCena(ruim);
  return !v.ok && v.erros.some(e => e.includes('não permitida'));
})());
check('escape: texto com HTML não injeta', (() => {
  const c = JSON.parse(JSON.stringify(cenaOk));
  c.titulo = '<script>alert(1)</script>';
  c.etapas[0].texto = '<img src=x onerror=alert(1)>';
  const svg = V.comporCena(c, 0);
  return !svg.includes('<script>') && !svg.includes('<img') && !svg.includes('onerror=');
})());
check('limites: etapas, elementos, escala, posição e cor', (() => {
  const c = { titulo: 'x', etapas: Array.from({ length: 20 }, () => ({
    titulo: 't', texto: 'x', cenario: 'escola', axi: { expressao: 'alegria', pose: 'neutra', escala: 99 },
    elementos: Array.from({ length: 20 }, () => ({ tipo: 'bola', x: 99999, y: -999, escala: 99, cor: 'violeta' })),
    labels: [] })) };
  const v = V.validarCena(c);
  const svg = V.comporCena(c, 0);
  return !v.ok && v.cena.etapas.length === 12 && v.cena.etapas[0].elementos.length === 8 &&
    v.cena.etapas[0].axi.escala <= 1.35 && !svg.includes('99999');
})());
check('cor fora da paleta é recusada', (() => {
  const c = JSON.parse(JSON.stringify(cenaOk));
  c.etapas[0].elementos[0].cor = 'url(javascript:alert(1))';
  return !V.validarCena(c).ok;
})());
check('componente faltante: fallback honesto nomeando o que falta', (() => {
  const c = JSON.parse(JSON.stringify(cenaOk));
  c.etapas[0].elementos = [{ tipo: 'foguete-espacial' }];
  const v = V.validarCena(c);
  const svg = V.comporCena({ titulo: 'x', etapas: [{ titulo: 't', texto: 'x', elementos: [{ tipo: 'foguete-espacial' }] }] }, 0);
  return v.faltando.includes('foguete-espacial') && svg.includes('Falta componente no desenho: foguete-espacial');
})());
check('assunto sem desenho: fallback honesto, sem fingir explicação', (() => {
  const c = V.selecionar({ titulo: 'Zumbido quântico interdimensional avançado' });
  return c.fallback === true && /não tenho um desenho pronto/.test(c.motivo);
})());
check('genérico a partir de passos reais', (() => {
  const c = V.selecionar({ titulo: 'Arroz soltinho', contexto: 'mae',
    passos: ['Lave o arroz na panela', 'Cozinhe com a tampa fechada', 'Solte com o garfo'] });
  return c.etapas.length === 3 && !c.fallback && V.validarCena(c).ok;
})());
check('quantidade repete objetos (5 maçãs)', (() => {
  const svg = V.comporCena(demo('subtracao-macas'), 0);
  return (svg.match(/#D64550/g) || []).length >= 5;
})());

/* ---------- player inline ---------- */
const htmlBotao = V.botao({ titulo: 'Lavar uma camiseta', contexto: 'mae' });
check('botão "Ver exemplo ilustrado" acessível', htmlBotao.includes('Ver exemplo ilustrado') &&
  htmlBotao.includes('aria-expanded="false"') && htmlBotao.includes('aria-controls='));
const estado = V._novoEstado({ demo: 'lavar-camiseta' });
const player = V.playerHtml('axjv-teste', estado);
check('player: anterior/próxima/repetir/ouvir/outro/mais simples/ampliar/ocultar/pausar',
  ['Anterior', 'Próxima', 'Repetir', 'Ouvir', 'Outro exemplo', 'Mais simples', 'Ampliar', 'Ocultar', 'Pausar animação']
    .every(r => player.includes(r)));
check('player: etapa, progresso e legenda ao vivo',
  player.includes('Etapa 1 de 7') && player.includes('role="progressbar"') &&
  player.includes('aria-live="polite"') && player.includes('Olha a camiseta primeiro'));
check('player simples troca o texto e marca aria-pressed', (() => {
  const e2 = V._novoEstado({ demo: 'lavar-camiseta' }); e2.simples = true;
  const p = V.playerHtml('axjv-teste2', e2);
  return p.includes('Pega a camiseta e olha a etiqueta.') && p.includes('aria-pressed="true"');
})());
check('barra compatível com AXJ_ILUSTRADAS.opcoes', (() => {
  const barra = V.opcoes({ titulo: 'Frações', texto: 'metade da laranja' });
  return ['Ver exemplo ilustrado', 'Mostrar como se faz', 'Visualizar passo a passo', 'Explicar com desenhos']
    .every(r => barra.includes(r)) && barra.includes('Mesmo já entendendo');
})());
check('laboratório expõe botão com contexto próprio',
  V.laboratorio({ titulo: 'Experimento de frações' }).includes('Ver exemplo ilustrado'));

/* ---------- CSS: claro/escuro, reduced motion, lite, mobile ---------- */
const css = ler('public/axj-visual.css');
check('CSS claro/escuro + reduced-motion + modo leve + mobile',
  css.includes('data-theme="escuro"') && css.includes('prefers-reduced-motion') &&
  css.includes('axj-lite') && css.includes('@media (max-width:560px)') &&
  css.includes('min-height:44px'));
check('animações finitas e pausáveis (depois estáticas)',
  /animation:[^;]*\b3\b/.test(css) && css.includes('animation-play-state:paused'));

/* ---------- integração nas telas ---------- */
const index = ler('public/index.html');
check('index carrega axj-visual css/js antes de imagens.js',
  index.includes('/axj-visual.css?v=__AXJ_ASSET_VERSION__') &&
  index.indexOf('/axj-visual.js') < index.indexOf('/imagens.js'));
check('imagens.js delega pro AXJ Visual mantendo API', (() => {
  const s = ler('public/imagens.js');
  return (s.match(/window\.AXJ_VISUAL/g) || []).length >= 4 && s.includes('window.AXJ_ILUSTRADAS');
})());
check('contextos: chat/bolha, aula, Mãe, estudos, curso, exercício, parte2', (() => {
  return ler('public/app.js').includes("contexto: 'chat-axia'") &&
    ler('public/app.js').includes("contexto: 'aula'") &&
    ler('public/mae.js').includes("contexto: 'mae'") &&
    ler('public/estudos.js').includes("contexto: 'estudos'") &&
    ler('public/modalidades.js').includes("contexto: 'curso'") &&
    ler('public/modalidades.js').includes("contexto: 'exercicio'") &&
    ler('public/parte2.js').includes("contexto: 'aula'");
})());
check('sem rede nem asset externo no módulo', (() => {
  const s = ler('public/axj-visual.js');
  return !s.includes('fetch(') && !/src=\"https?:/.test(s) && !s.includes('<img') &&
    !s.includes('639643');
})());

/* ---------- comportamento no DOM (cliques do player) ---------- */
(function () {
  const listeners = {};
  const sandbox = { console, document: { addEventListener: (ev, fn) => { listeners[ev] = fn; },
    createElement: () => ({ setAttribute() {}, querySelector: () => ({ focus() {} }), remove() {} }),
    body: { appendChild() {} } } };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(ler('public/axj-visual.js'), sandbox);
  const VV = sandbox.window.AXJ_VISUAL;
  const html = VV.botao({ demo: 'letra-b', titulo: 'Letra B' });
  const id = (html.match(/data-axjv-abrir="([^"]+)"/) || [])[1];
  const saida = { hidden: true, innerHTML: '', dataset: {},
    querySelector: () => null };
  const btnAbrir = { dataset: { axjvAbrir: id }, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, focus() { this.focado = true; },
    closest: sel => sel === '[data-axjv]' ? caixa : null };
  const caixa = { querySelector: sel => sel === '[data-axjv-saida]' ? saida : btnAbrir,
    querySelectorAll: () => [btnAbrir] };
  listeners.click({ target: { closest: sel => sel === '[data-axjv-abrir]' ? btnAbrir : null } });
  check('clique abre o player inline na própria tela',
    saida.hidden === false && saida.innerHTML.includes('Etapa 1 de 5') &&
    btnAbrir.attrs['aria-expanded'] === 'true');
  const btnProxima = { dataset: { axjvAcao: 'proxima', axjvId: id }, disabled: false,
    closest: sel => sel === '[data-axjv]' ? caixa : null, focus() {} };
  saida.querySelector = () => null;
  listeners.click({ target: { closest: sel => sel === '[data-axjv-acao]' ? btnProxima : null } });
  check('próxima avança a etapa', saida.innerHTML.includes('Etapa 2 de 5') &&
    saida.innerHTML.includes('B de bola'));
  const btnOcultar = { dataset: { axjvAcao: 'ocultar', axjvId: id }, disabled: false,
    closest: sel => sel === '[data-axjv]' ? caixa : null, focus() {} };
  listeners.click({ target: { closest: sel => sel === '[data-axjv-acao]' ? btnOcultar : null } });
  check('ocultar fecha e devolve o foco ao botão', saida.hidden === true && btnAbrir.focado === true);
})();

console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo no AXJ Visual.');
process.exit(falhas ? 1 : 0);
