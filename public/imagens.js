'use strict';
/* AXJLearn — imagens educativas próprias (SVG leve, sem foto externa).
   Cada ilustração é desenhada para o tema da aula/guia e vem com legenda
   do que observar, texto alternativo e crédito. Nada aqui finge ser foto. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const C = { fundo: '#fff6e3', tinta: '#1c1a24', acento: '#e4572e', verde: '#0e7c7b', violeta: '#6c4bd8', ouro: '#d4a017', suave: '#6f6879' };
  const T = (x, y, txt, size, cor, peso) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="${size || 15}" font-weight="${peso || 700}" fill="${cor || C.tinta}">${esc(txt)}</text>`;

  /* Cenas desenhadas por tema. labels = conceitos da aula (quando ajudam). */
  const CENAS = {
    letras: () => ['A', 'B', 'C'].map((l, i) =>
      `<rect x="${70 + i * 110}" y="55" width="84" height="84" rx="16" fill="${[C.acento, C.verde, C.violeta][i]}"/>` + T(112 + i * 110, 112, l, 44, '#fff')).join('') +
      T(240, 178, 'cada letra tem nome e som', 15, C.suave, 500),
    silabas: () => ['BA', 'NA', 'NA'].map((l, i) =>
      `<rect x="${55 + i * 125}" y="60" width="105" height="70" rx="35" fill="${i === 1 ? C.ouro : C.verde}"/>` + T(107 + i * 125, 105, l, 30, '#fff')).join('') +
      T(240, 172, 'BA + NA + NA formam uma palavra', 15, C.suave, 500),
    texto: () => `<rect x="130" y="25" width="220" height="150" rx="10" fill="#fff" stroke="${C.suave}"/>` +
      [0, 1, 2, 3].map(i => `<rect x="155" y="${52 + i * 28}" width="${i === 3 ? 90 : 170}" height="10" rx="5" fill="${i === 0 ? C.acento : '#cfc6b8'}"/>`).join('') +
      T(240, 198, 'título, frases e ponto final organizam a ideia', 14, C.suave, 500),
    numeros: () => [1, 2, 3, 4, 5].map((n, i) =>
      `<circle cx="${70 + i * 85}" cy="90" r="32" fill="${[C.acento, C.ouro, C.verde, C.violeta, C.acento][i]}"/>` + T(70 + i * 85, 100, n, 28, '#fff')).join('') +
      T(240, 168, 'contar é ligar cada objeto a um número', 15, C.suave, 500),
    adicao: () => [0, 1, 2].map(i => `<circle cx="${85 + i * 48}" cy="85" r="20" fill="${C.acento}"/>`).join('') +
      T(225, 97, '+', 36) + [0, 1].map(i => `<circle cx="${275 + i * 48}" cy="85" r="20" fill="${C.verde}"/>`).join('') +
      T(385, 97, '=', 32) + T(430, 100, '5', 40, C.violeta) +
      T(240, 162, 'juntar 3 com 2 forma 5', 15, C.suave, 500),
    fracao: () => `<circle cx="170" cy="100" r="72" fill="#f3d9a4" stroke="${C.ouro}" stroke-width="4"/>` +
      `<path d="M170 100 L170 28 A72 72 0 0 1 242 100 Z" fill="${C.acento}"/>` +
      `<path d="M170 100 L242 100 A72 72 0 0 1 170 172 Z" fill="${C.verde}" opacity=".75"/>` +
      T(345, 85, '1/4', 30, C.acento) + T(345, 125, 'de um inteiro', 15, C.suave, 500) +
      T(240, 198, 'o denominador diz em quantas partes iguais dividiu', 14, C.suave, 500),
    geometria: () => `<rect x="55" y="55" width="110" height="80" fill="none" stroke="${C.acento}" stroke-width="5"/>` +
      `<circle cx="245" cy="95" r="45" fill="none" stroke="${C.verde}" stroke-width="5"/>` +
      `<path d="M345 140 L405 50 L465 140 Z" fill="none" stroke="${C.violeta}" stroke-width="5"/>` +
      T(110, 165, 'retângulo', 14) + T(245, 165, 'círculo', 14) + T(405, 165, 'triângulo', 14),
    grafico: () => `<path d="M80 165 V35 M80 165 H440" stroke="${C.tinta}" stroke-width="3"/>` +
      [55, 95, 70, 125].map((h, i) => `<rect x="${115 + i * 80}" y="${165 - h}" width="48" height="${h}" rx="6" fill="${[C.acento, C.ouro, C.verde, C.violeta][i]}"/>`).join('') +
      T(260, 195, 'altura da barra = quantidade', 14, C.suave, 500),
    mapa: () => `<path d="M60 150 C130 90 180 160 250 105 C320 50 370 120 430 70" fill="none" stroke="${C.verde}" stroke-width="6" stroke-dasharray="2 12" stroke-linecap="round"/>` +
      `<circle cx="60" cy="150" r="13" fill="${C.acento}"/><path d="M430 38 a20 20 0 1 1 -0.1 0 M430 58 L415 92 L445 92 Z" fill="${C.violeta}"/>` +
      T(60, 185, 'onde estou', 14) + T(430, 118, 'destino', 14) +
      `<circle cx="415" cy="160" r="26" fill="#fff" stroke="${C.suave}"/>` + T(415, 152, 'N', 15, C.acento) + `<path d="M415 182 V140 M404 152 L415 138 L426 152" stroke="${C.acento}" stroke-width="3" fill="none"/>`,
    planta: () => `<path d="M240 180 V95" stroke="${C.verde}" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M240 120 C190 120 165 90 168 55 C205 58 235 82 240 120Z" fill="${C.verde}"/>` +
      `<path d="M240 100 C290 100 315 72 312 38 C275 40 245 64 240 100Z" fill="#35a06f"/>` +
      `<circle cx="105" cy="48" r="26" fill="${C.ouro}"/>` + T(105, 100, 'luz', 14) +
      `<path d="M150 185 H330" stroke="#8a5a2b" stroke-width="8" stroke-linecap="round"/>` + T(240, 208, 'folha capta luz para fazer alimento', 14, C.suave, 500),
    celula: () => `<ellipse cx="240" cy="105" rx="150" ry="78" fill="#f6d7c3" stroke="${C.acento}" stroke-width="4"/>` +
      `<circle cx="240" cy="105" r="38" fill="${C.violeta}"/>` + T(240, 110, 'núcleo', 14, '#fff') +
      [[150, 70], [330, 75], [160, 140], [325, 138]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="24" ry="13" fill="${C.verde}" transform="rotate(-20 ${x} ${y})"/>`).join('') +
      T(240, 205, 'membrana guarda, núcleo comanda, mitocôndrias dão energia', 14, C.suave, 500),
    atomo: () => `<circle cx="240" cy="105" r="26" fill="${C.acento}"/>` + T(240, 111, '+', 24, '#fff') +
      [0, 60, 120].map(a => `<ellipse cx="240" cy="105" rx="130" ry="48" fill="none" stroke="${C.violeta}" stroke-width="3" transform="rotate(${a} 240 105)"/>`).join('') +
      [[370, 105], [175, 62], [305, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${C.verde}"/>`).join('') +
      T(240, 205, 'núcleo no centro, elétrons ao redor', 14, C.suave, 500),
    circuito: () => `<rect x="90" y="55" width="300" height="105" rx="8" fill="none" stroke="${C.tinta}" stroke-width="5"/>` +
      `<rect x="205" y="42" width="70" height="26" rx="6" fill="${C.ouro}"/>` + T(240, 60, 'pilha', 14) +
      `<circle cx="240" cy="160" r="24" fill="#ffe9a8" stroke="${C.ouro}" stroke-width="4"/>` +
      `<path d="M228 148 L252 172 M252 148 L228 172" stroke="${C.acento}" stroke-width="4"/>` +
      T(240, 205, 'circuito fechado acende a lâmpada', 14, C.suave, 500),
    onda: () => `<path d="M40 105 Q90 35 140 105 T240 105 T340 105 T440 105" fill="none" stroke="${C.violeta}" stroke-width="6"/>` +
      `<path d="M40 140 H440" stroke="${C.suave}" stroke-dasharray="5 6"/>` +
      T(140, 40, 'crista', 14) + T(240, 185, 'vale', 14) + T(390, 70, 'comprimento de onda', 13, C.suave, 500),
    energia: () => `<circle cx="120" cy="60" r="30" fill="${C.ouro}"/>` +
      `<path d="M120 105 V150 M95 128 L120 152 L145 128" stroke="${C.ouro}" stroke-width="6" fill="none"/>` +
      `<rect x="230" y="120" width="180" height="55" rx="10" fill="${C.verde}"/>` + T(320, 155, 'movimento / calor / luz', 15, '#fff') +
      T(240, 205, 'energia se transforma, não some', 14, C.suave, 500),
    tempo: () => `<path d="M50 115 H435" stroke="${C.tinta}" stroke-width="4"/>` +
      [90, 185, 280, 375].map((x, i) => `<circle cx="${x}" cy="115" r="14" fill="${[C.acento, C.ouro, C.verde, C.violeta][i]}"/>` + T(x, 90, ['antes', 'depois', 'mudança', 'hoje'][i], 14)).join('') +
      T(240, 165, 'história liga causas e consequências no tempo', 14, C.suave, 500),
    arte: () => [[130, C.acento], [205, C.ouro], [280, C.verde], [355, C.violeta]].map(([x, cor]) =>
      `<circle cx="${x}" cy="95" r="42" fill="${cor}" opacity=".85"/>`).join('') +
      T(240, 175, 'cor, forma e contraste criam o efeito', 14, C.suave, 500),
    dinheiro: () => `<rect x="90" y="60" width="300" height="95" rx="14" fill="${C.verde}"/>` +
      `<circle cx="240" cy="107" r="34" fill="#fff" opacity=".9"/>` + T(240, 118, 'R$', 26, C.verde) +
      T(135, 90, 'entra', 14, '#fff') + T(350, 90, 'sai', 14, '#fff') +
      T(240, 190, 'anotar entradas e saídas mostra para onde vai', 14, C.suave, 500),
    documento: () => `<rect x="155" y="22" width="170" height="160" rx="12" fill="#fff" stroke="${C.suave}" stroke-width="3"/>` +
      `<circle cx="205" cy="72" r="24" fill="${C.ouro}"/><path d="M178 122 C185 100 225 100 232 122" fill="${C.violeta}"/>` +
      [0, 1, 2].map(i => `<rect x="248" y="${52 + i * 24}" width="58" height="9" rx="4" fill="#cfc6b8"/>`).join('') +
      `<rect x="180" y="140" width="120" height="10" rx="5" fill="${C.acento}"/>` +
      T(240, 205, 'documento prova quem você é nos serviços', 14, C.suave, 500),
    higiene: () => `<path d="M240 30 C240 30 165 105 165 145 a75 58 0 0 0 150 0 C315 105 240 30 240 30Z" fill="#7fc8e8"/>` +
      [[205, 140], [255, 120], [275, 160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#fff" opacity=".85"/>`).join('') +
      T(240, 208, 'água e sabão tiram sujeira e micróbios das mãos', 14, C.suave, 500),
    panela: () => `<path d="M140 95 H340 L325 175 H155 Z" fill="${C.tinta}"/>` +
      `<rect x="130" y="82" width="220" height="16" rx="8" fill="${C.suave}"/>` +
      [185, 240, 295].map(x => `<path d="M${x} 68 C${x - 12} 50 ${x + 12} 42 ${x} 24" fill="none" stroke="${C.acento}" stroke-width="5" stroke-linecap="round"/>`).join('') +
      T(240, 205, 'vapor subindo: tampa fechada cozinha no tempo certo', 14, C.suave, 500),
    roupa: () => `<path d="M240 35 a14 14 0 1 1 14 14 L240 70 L150 105 L185 140 L205 128 V185 H275 V128 L295 140 L330 105 L240 70" fill="none" stroke="${C.violeta}" stroke-width="6" stroke-linejoin="round"/>` +
      T(240, 208, 'secar com vento evita cheiro e mofo', 14, C.suave, 500),
    casa: () => `<path d="M110 115 L240 35 L370 115" fill="none" stroke="${C.acento}" stroke-width="8" stroke-linecap="round"/>` +
      `<rect x="145" y="110" width="190" height="80" fill="#fff" stroke="${C.suave}" stroke-width="3"/>` +
      `<rect x="218" y="140" width="45" height="50" fill="${C.verde}"/>` +
      T(240, 212, 'cada coisa num lugar fixo facilita achar', 14, C.suave, 500),
    emprego: () => `<rect x="120" y="70" width="240" height="115" rx="14" fill="${C.violeta}"/>` +
      `<path d="M195 70 V52 a18 18 0 0 1 18-18 h54 a18 18 0 0 1 18 18 V70" fill="none" stroke="${C.tinta}" stroke-width="7"/>` +
      `<rect x="215" y="112" width="50" height="30" rx="7" fill="${C.ouro}"/>` +
      T(240, 210, 'currículo curto e honesto abre a conversa', 14, C.suave, 500),
    emocao: () => `<circle cx="240" cy="100" r="68" fill="#ffe0b3" stroke="${C.ouro}" stroke-width="4"/>` +
      `<circle cx="215" cy="88" r="7" fill="${C.tinta}"/><circle cx="265" cy="88" r="7" fill="${C.tinta}"/>` +
      `<path d="M212 128 Q240 112 268 128" fill="none" stroke="${C.tinta}" stroke-width="5" stroke-linecap="round"/>` +
      T(240, 198, 'nomear o que sente ajuda a escolher o próximo passo', 14, C.suave, 500),
    escudo: () => `<path d="M240 25 L335 58 V115 C335 165 292 192 240 208 C188 192 145 165 145 115 V58 Z" fill="${C.verde}"/>` +
      `<path d="M198 112 L228 142 L288 78" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>` +
      T(240, 222, '', 1),
    pessoas: () => [[175, C.acento], [305, C.verde]].map(([x, cor]) =>
      `<circle cx="${x}" cy="72" r="30" fill="${cor}"/><path d="M${x - 42} 178 C${x - 38} 128 ${x + 38} 128 ${x + 42} 178 Z" fill="${cor}" opacity=".75"/>`).join('') +
      `<path d="M212 105 H268" stroke="${C.ouro}" stroke-width="6" stroke-dasharray="2 10" stroke-linecap="round"/>` +
      T(240, 205, 'conversar e respeitar limite mantém a relação segura', 14, C.suave, 500),
    crescimento: () => [70, 105, 140].map((h, i) =>
      `<path d="M${140 + i * 100} 185 V${185 - h}" stroke="${C.verde}" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M${140 + i * 100} ${185 - h} c-28 -4 -40 -24 -38 -44 c22 2 36 18 38 44Z" fill="#35a06f"/>`).join('') +
      T(240, 210, 'cada corpo cresce no seu ritmo', 14, C.suave, 500),
    codigo: () => `<rect x="95" y="35" width="290" height="145" rx="12" fill="${C.tinta}"/>` +
      T(160, 92, '</>', 40, C.ouro) +
      [0, 1, 2].map(i => `<rect x="215" y="${62 + i * 32}" width="${[120, 88, 105][i]}" height="12" rx="6" fill="${[C.acento, C.verde, C.violeta][i]}"/>`).join('') +
      T(240, 205, 'instruções em ordem fazem o programa funcionar', 14, C.suave, 500),
    camera: () => `<rect x="105" y="65" width="270" height="120" rx="18" fill="${C.tinta}"/>` +
      `<circle cx="240" cy="125" r="42" fill="#fff"/><circle cx="240" cy="125" r="26" fill="${C.violeta}"/>` +
      `<rect x="130" y="82" width="42" height="16" rx="5" fill="${C.ouro}"/>` +
      T(240, 208, 'luz e enquadramento decidem a foto', 14, C.suave, 500),
    musica: () => `<path d="M185 160 V55 L300 38 V140" fill="none" stroke="${C.violeta}" stroke-width="8"/>` +
      `<ellipse cx="160" cy="165" rx="27" ry="19" fill="${C.acento}" transform="rotate(-18 160 165)"/>` +
      `<ellipse cx="275" cy="145" rx="27" ry="19" fill="${C.verde}" transform="rotate(-18 275 145)"/>` +
      T(240, 208, 'ritmo é o pulso que organiza o som', 14, C.suave, 500),
    costura: () => `<path d="M90 150 C170 80 250 190 330 105" fill="none" stroke="${C.acento}" stroke-width="5" stroke-dasharray="10 8"/>` +
      `<path d="M330 105 L395 60" stroke="${C.suave}" stroke-width="6" stroke-linecap="round"/><circle cx="382" cy="70" r="10" fill="none" stroke="${C.suave}" stroke-width="4"/>` +
      T(240, 198, 'pontos iguais seguram o tecido sem repuxar', 14, C.suave, 500),
    computador: () => `<rect x="95" y="38" width="290" height="150" rx="14" fill="${C.tinta}"/>` +
      `<rect x="115" y="58" width="250" height="110" rx="8" fill="#bfe3f2"/>` +
      `<rect x="135" y="78" width="130" height="14" rx="7" fill="${C.acento}"/><rect x="135" y="106" width="190" height="12" rx="6" fill="#fff"/><rect x="135" y="130" width="150" height="12" rx="6" fill="#fff"/>` +
      `<path d="M200 208 H280 M240 188 V208" stroke="${C.tinta}" stroke-width="8" stroke-linecap="round"/>` +
      T(240, 218, '', 1),
    balanca: () => `<path d="M240 35 V170 M150 70 H330" stroke="${C.tinta}" stroke-width="7" stroke-linecap="round"/>` +
      `<circle cx="240" cy="35" r="12" fill="${C.ouro}"/>` +
      `<path d="M150 70 L112 128 M150 70 L188 128 M105 128 a45 18 0 0 0 90 0Z" fill="none" stroke="${C.violeta}" stroke-width="5"/>` +
      `<path d="M330 70 L292 128 M330 70 L368 128 M285 128 a45 18 0 0 0 90 0Z" fill="none" stroke="${C.verde}" stroke-width="5"/>` +
      `<rect x="185" y="178" width="110" height="14" rx="7" fill="${C.tinta}"/>` +
      T(240, 212, 'direito e dever andam em equilíbrio', 14, C.suave, 500),
    conversa: () => `<path d="M70 55 h190 a18 18 0 0 1 18 18 v55 a18 18 0 0 1 -18 18 h-95 l-45 38 v-38 h-50 a18 18 0 0 1 -18 -18 v-55 a18 18 0 0 1 18 -18Z" fill="${C.verde}"/>` +
      `<path d="M255 105 h155 a18 18 0 0 1 18 18 v45 a18 18 0 0 1 -18 18 h-35 v32 l-42 -32 h-78 a18 18 0 0 1 -18 -18 v-45 a18 18 0 0 1 18 -18Z" fill="${C.violeta}" opacity=".88"/>` +
      [0,1,2].map(i=>`<circle cx="${125+i*42}" cy="100" r="11" fill="#fff"/>`).join('') +
      [0,1].map(i=>`<circle cx="${305+i*42}" cy="145" r="10" fill="#fff"/>`).join('') +
      T(240, 212, 'falar e escutar, um de cada vez', 14, C.suave, 500),
    agenda: () => `<rect x="130" y="35" width="220" height="160" rx="14" fill="#fff" stroke="${C.suave}" stroke-width="3"/>` +
      `<rect x="130" y="35" width="220" height="42" rx="14" fill="${C.acento}"/>` + T(240, 63, 'semana', 17, '#fff') +
      [0,1,2].map(i=>`<rect x="155" y="${95+i*32}" width="18" height="18" rx="5" fill="none" stroke="${C.verde}" stroke-width="4"/>`+(i<2?`<path d="M158 ${104+i*32} l5 5 l9 -10" stroke="${C.verde}" stroke-width="4" fill="none" stroke-linecap="round"/>`:'')+`<rect x="188" y="${99+i*32}" width="${120-i*22}" height="11" rx="5" fill="#cfc6b8"/>`).join('') +
      T(240, 212, 'anotar e marcar feito libera a cabeça', 14, C.suave, 500),
    saude: () => `<path d="M240 185 C150 130 140 62 190 45 C222 35 240 58 240 75 C240 58 258 35 290 45 C340 62 330 130 240 185Z" fill="${C.acento}"/>` +
      `<path d="M165 112 H215 L232 82 L252 140 L268 112 H315" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>` +
      T(240, 212, 'sono, movimento e comida cuidam do corpo', 14, C.suave, 500),
    maquiagem: () => `<circle cx="205" cy="105" r="68" fill="#ffe0b3" stroke="${C.ouro}" stroke-width="4"/>` +
      `<circle cx="182" cy="92" r="7" fill="${C.tinta}"/><circle cx="228" cy="92" r="7" fill="${C.tinta}"/>` +
      `<path d="M168 78 Q182 68 196 78 M214 78 Q228 68 242 78" fill="none" stroke="${C.violeta}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M188 132 Q205 122 222 132 Q205 146 188 132Z" fill="${C.acento}"/>` +
      `<rect x="318" y="92" width="34" height="78" rx="8" fill="${C.tinta}"/><path d="M326 92 V62 a9 12 0 0 1 18 0 V92Z" fill="${C.acento}"/>` +
      T(240, 205, 'pouco produto, pele limpa e seu rosto em destaque', 14, C.suave, 500),
    conceitos: labels => {
      const nos = (labels || []).slice(0, 4);
      return nos.map((l, i) => {
        const x = 65 + i * 118;
        return (i ? `<path d="M${x - 18} 100 H${x - 2}" stroke="${C.ouro}" stroke-width="4" marker-end="url(#axjSeta)"/>` : '') +
          `<rect x="${x}" y="62" width="100" height="76" rx="16" fill="${[C.acento, C.verde, C.violeta, C.ouro][i % 4]}"/>` +
          T(x + 50, 106, String(l).slice(0, 14), 14, '#fff');
      }).join('') + `<defs><marker id="axjSeta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${C.ouro}"/></marker></defs>` +
        T(240, 182, 'os conceitos da aula ligados em sequência', 14, C.suave, 500);
    },
  };

  const REGRAS = [
    [/informatica|arquivo|pasta|navegador|e-mail|email|senha|golpe digital|teclado|mouse/, 'computador', 'Computador com janela aberta: arquivos e texto organizados na tela.'],
    [/cidadania|direito do consumidor|constituicao|voto|defensoria|procon|servico publico/, 'balanca', 'Balança em equilíbrio: direitos e deveres lado a lado.'],
    [/comunicacao|conversa|escuta|feedback|reuniao|apresentacao|conflito|limite.*falar|dizer nao/, 'conversa', 'Dois balões de conversa: falar e escutar um de cada vez.'],
    [/organizacao|agenda|rotina|prioridade|tarefa|habito|revisao semanal|planejar/, 'agenda', 'Agenda da semana com tarefas marcadas como feitas.'],
    [/saude|bem-estar|sono|exercicio|movimento|vacina|prevencao|remedio|descanso/, 'saude', 'Coração com linha de batimento: cuidar do corpo todo dia.'],
    [/maquiagem|batom|base|rimel|pele.*rosto|blush/, 'maquiagem', 'Rosto com maquiagem leve e batom ao lado.'],
    [/fracao|metade|quarto|racional/, 'fracao', 'Um inteiro dividido em partes iguais, com um quarto destacado.'],
    [/geometria|perimetro|area|volume|angulo|triangulo|retangulo|circulo/, 'geometria', 'Formas geométricas básicas para reconhecer lados, curvas e medidas.'],
    [/grafico|media|mediana|estatistica|tabela de dados/, 'grafico', 'Gráfico de barras: quanto maior a barra, maior a quantidade.'],
    [/adicao|somar|soma|juntar quantidades/, 'adicao', 'Três bolinhas mais duas bolinhas formam cinco.'],
    [/numero|contar|quantidade|multiplicacao|divisao|subtracao/, 'numeros', 'Números em sequência, um para cada objeto contado.'],
    [/silaba|formacao de palavras/, 'silabas', 'Sílabas juntas formando uma palavra.'],
    [/letra|alfabetiz|vogal|consoante/, 'letras', 'Letras em cartões coloridos: cada uma tem nome e som.'],
    [/celula|mitocondria|nucleo|organismo/, 'celula', 'Célula com membrana, núcleo e mitocôndrias.'],
    [/fotossintese|planta|folha|ecossistema|ecologia|natureza/, 'planta', 'Planta captando luz do sol pelas folhas.'],
    [/atomo|tabela periodica|molecula|quimic|ligacao/, 'atomo', 'Átomo com núcleo no centro e elétrons ao redor.'],
    [/circuito|eletric|pilha|corrente|tensao/, 'circuito', 'Circuito fechado com pilha acendendo a lâmpada.'],
    [/onda|som|frequencia|optica|luz e sombra/, 'onda', 'Onda com crista e vale marcados.'],
    [/energia|calor|temperatura|movimento|velocidade|forca|newton/, 'energia', 'Energia se transformando em movimento, calor e luz.'],
    [/mapa|geografia|territorio|paisagem|clima|relevo/, 'mapa', 'Mapa simples com ponto de partida, destino e norte.'],
    [/historia|seculo|epoca|brasil colonial|republica/, 'tempo', 'Linha do tempo ligando antes, mudança e hoje.'],
    [/arte|cor|desenho|pintura|teatro|danca/, 'arte', 'Círculos de cores se encontrando e criando contraste.'],
    [/dinheiro|orcamento|divida|juros|porcentagem|financ/, 'dinheiro', 'Nota de dinheiro com entradas e saídas anotadas.'],
    [/documento|identidade|cpf|rg|servico publico|cidadania/, 'documento', 'Documento de identidade com foto e dados.'],
    [/higiene|banho|dente|maos|puberdade|corpo/, 'higiene', 'Gota de água com espuma: água e sabão limpando.'],
    [/cozinha|arroz|feijao|receita|alimento|comida|panela/, 'panela', 'Panela tampada soltando vapor enquanto cozinha.'],
    [/roupa|lavar|tecido|costura|maquina de lavar/, 'roupa', 'Camiseta no cabide secando com vento.'],
    [/casa|organizar|quarto|rotina|geladeira|pia|vazamento|lampada/, 'casa', 'Casa simples: cada coisa guardada no seu lugar.'],
    [/emprego|curriculo|entrevista|trabalho|profissao/, 'emprego', 'Pasta de trabalho para currículo e entrevista.'],
    [/emocao|medo|vergonha|ansiedade|sentimento/, 'emocao', 'Rosto simples para nomear o que se sente.'],
    [/violencia|abuso|protecao|seguranca|direito|bullying|ajuda/, 'escudo', 'Escudo verde de proteção e ajuda.'],
    [/relacionamento|convivencia|limite|consentimento|familia|sociedade|sociologia|cultura/, 'pessoas', 'Duas pessoas conversando com respeito e limite.'],
    [/crescimento|adolescencia|mudanca do corpo/, 'crescimento', 'Plantas crescendo em alturas diferentes, cada uma no seu ritmo.'],
    [/programacao|codigo|algoritmo|computador|aplicativo|celular|internet/, 'codigo', 'Tela de código com instruções coloridas em ordem.'],
    [/foto|camera|video|edicao|streaming|live/, 'camera', 'Câmera com lente no centro.'],
    [/musica|violao|ritmo|nota musical/, 'musica', 'Notas musicais ligadas pelo ritmo.'],
    [/texto|frase|paragrafo|redacao|leitura|escrita|portugues|gramatica|pontuacao|ortografia/, 'texto', 'Página com título e linhas de texto organizadas.'],
  ];

  function escolher(texto, labels) {
    const t = semAcento(texto);
    for (const [re, cena, alt] of REGRAS) if (re.test(t)) return { cena, alt };
    return { cena: 'conceitos', alt: 'Conceitos da aula ligados em sequência: ' + (labels || []).join(', ') + '.' };
  }
  function mostrar() {
    try { return localStorage.getItem('axj-imagens') !== 'ocultar'; } catch (e) { return true; }
  }
  let seq = 0;
  function figura(titulo, textoBusca, labels, legenda) {
    const { cena, alt } = escolher(textoBusca + ' ' + titulo, labels);
    const id = 'axj-img-' + (++seq);
    const visivel = mostrar();
    const svg = `<svg viewBox="0 0 480 220" role="img" aria-label="${esc(alt)}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect width="480" height="220" rx="18" fill="${C.fundo}"/>${CENAS[cena](labels)}</svg>`;
    return `<figure class="axj-imagem" data-axj-imagem>
      <div class="axj-imagem-topo"><strong>${esc(titulo)}</strong>
      <span class="axj-imagem-acoes">
        <button type="button" class="btn secundario axj-imagem-btn" data-axj-img-alternar aria-expanded="${visivel}" aria-controls="${id}">${visivel ? 'Ocultar imagem' : 'Mostrar imagem'}</button>
        <button type="button" class="btn secundario axj-imagem-btn" data-axj-img-ampliar>Ampliar</button>
      </span></div>
      <div id="${id}" class="axj-imagem-corpo" ${visivel ? '' : 'hidden'}>${svg}</div>
      <figcaption>${esc(legenda || alt)}<br><small>Ilustração própria do AXJLearn, desenhada para este tema (SVG leve, não é foto).</small></figcaption>
    </figure>`;
  }
  function aula(aula, curso) {
    if (!aula) return '';
    const labels = (aula.glossary || []).map(g => g.term).filter(Boolean);
    return figura('Imagem pra entender: ' + aula.title,
      [curso && curso.title, aula.title, labels.join(' ')].join(' '), labels,
      'Observe a ilustração e ligue cada parte ao que a aula explica.');
  }
  function guia(g) {
    if (!g) return '';
    return figura('Imagem pra entender: ' + g.title,
      [g.area, g.title, g.desc || ''].join(' '), [],
      'Observe a ilustração antes dos passos: ela mostra a ideia principal do guia.');
  }
  /* ============================================================
     Explicações ilustradas contextuais (sem seção separada):
     biblioteca SVG combinável — personagem minimalista com poses,
     objetos, cenários e setas na mesma identidade das cenas acima.
     Cursos permanentes usam a cena preparada do tema; AXIA e
     aprendizado personalizado combinam os elementos a partir do
     texto/passos reais do conteúdo. Tudo inline, sem rede.
     API: window.AXJ_ILUSTRADAS.opcoes(ctx) devolve a barra com
     'Ver exemplo ilustrado', 'Mostrar como se faz',
     'Visualizar passo a passo' e 'Explicar com desenhos' pra
     colocar dentro da tela onde a pessoa já está — mesmo que ela
     já tenha compreendido, é escolha dela ver desenhado. */
  const cortaTxt = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };

  /* Personagem: origem nos pés, ~120 de altura. pose muda braços/pernas. */
  function personagem(x, y, pose, cor, escala) {
    const roupa = cor || C.violeta, pele = '#f2c49b', cabelo = '#2b2135';
    const braco = d => `<path d="${d}" fill="none" stroke="${roupa}" stroke-width="10" stroke-linecap="round"/>`;
    const mao = (hx, hy) => `<circle cx="${hx}" cy="${hy}" r="6" fill="${pele}"/>`;
    const bracos = {
      apontando: braco('M14 -78 L46 -102') + mao(48, -103) + braco('M-14 -78 L-26 -48') + mao(-27, -46),
      pensando: braco('M14 -78 L30 -62 L16 -92') + mao(15, -93) + braco('M-14 -78 L-4 -54 L12 -58') +
        `<circle cx="34" cy="-118" r="5" fill="#fff" stroke="${C.suave}"/><circle cx="48" cy="-132" r="8" fill="#fff" stroke="${C.suave}"/>` +
        T(48, -127, '?', 12, C.violeta),
      fazendo: braco('M14 -78 L38 -56') + mao(40, -55) + braco('M-14 -78 L30 -48') + mao(32, -47),
      lendo: braco('M14 -78 L30 -58') + braco('M-14 -78 L-30 -58') +
        `<path d="M-34 -74 Q-17 -82 0 -74 Q17 -82 34 -74 V-44 Q17 -52 0 -44 Q-17 -52 -34 -44 Z" fill="#fff" stroke="${C.suave}" stroke-width="3"/>` +
        `<path d="M0 -74 V-44" stroke="${C.suave}" stroke-width="2"/>`,
      celebrando: braco('M14 -78 L38 -112') + mao(40, -114) + braco('M-14 -78 L-38 -112') + mao(-40, -114) +
        T(-44, -128, '✦', 16, C.ouro) + T(46, -134, '✦', 13, C.acento),
      andando: braco('M14 -78 L34 -58') + mao(35, -56) + braco('M-14 -78 L-34 -64') + mao(-35, -62),
    }[pose] || '';
    const pernas = pose === 'andando'
      ? `<path d="M-7 -36 L-24 -2 M7 -36 L20 -14 L30 -2" fill="none" stroke="${C.tinta}" stroke-width="10" stroke-linecap="round"/>`
      : `<path d="M-8 -36 L-11 -2 M8 -36 L11 -2" fill="none" stroke="${C.tinta}" stroke-width="10" stroke-linecap="round"/>`;
    return `<g transform="translate(${x} ${y}) scale(${escala || 1})" aria-hidden="true">${pernas}` +
      `<rect x="-18" y="-88" width="36" height="56" rx="15" fill="${roupa}"/>` + bracos +
      `<circle cx="0" cy="-104" r="17" fill="${pele}"/>` +
      `<path d="M-17 -106 A17 17 0 0 1 17 -106 L17 -112 A17 15 0 0 0 -17 -112 Z" fill="${cabelo}"/>` +
      `<circle cx="-6" cy="-102" r="2.2" fill="${C.tinta}"/><circle cx="6" cy="-102" r="2.2" fill="${C.tinta}"/>` +
      `<path d="M-5 -94 Q0 -90 5 -94" fill="none" stroke="${C.tinta}" stroke-width="2.4" stroke-linecap="round"/></g>`;
  }

  /* Objetos combináveis, centrados em (x,y), caixa ~76×76. */
  const OBJETOS = {
    livro: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-30 -24 Q-15 -30 0 -24 Q15 -30 30 -24 V24 Q15 18 0 24 Q-15 18 -30 24 Z" fill="#fff" stroke="${C.violeta}" stroke-width="4"/><path d="M0 -24 V24" stroke="${C.violeta}" stroke-width="3"/><path d="M-22 -12 H-7 M-22 -2 H-7 M7 -12 H22 M7 -2 H22" stroke="${C.suave}" stroke-width="3" stroke-linecap="round"/></g>`,
    panela: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-32 -6 H32 L26 30 H-26 Z" fill="${C.tinta}"/><rect x="-36" y="-14" width="72" height="10" rx="5" fill="${C.suave}"/><path d="M-14 -24 C-20 -34 -8 -38 -14 -48 M10 -24 C4 -34 16 -38 10 -48" fill="none" stroke="${C.acento}" stroke-width="4" stroke-linecap="round"/></g>`,
    celular: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><rect x="-17" y="-34" width="34" height="68" rx="8" fill="${C.tinta}"/><rect x="-12" y="-26" width="24" height="46" rx="4" fill="#bfe3f2"/><circle cx="0" cy="27" r="3.5" fill="#fff"/></g>`,
    documento: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><rect x="-26" y="-34" width="52" height="68" rx="7" fill="#fff" stroke="${C.suave}" stroke-width="3"/><circle cx="-11" cy="-16" r="9" fill="${C.ouro}"/><path d="M3 -22 H19 M3 -12 H19 M-18 4 H18 M-18 15 H10" stroke="#cfc6b8" stroke-width="5" stroke-linecap="round"/><rect x="-18" y="24" width="36" height="6" rx="3" fill="${C.acento}"/></g>`,
    dinheiro: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><rect x="-36" y="-20" width="72" height="42" rx="8" fill="${C.verde}"/><circle cx="0" cy="1" r="14" fill="#fff" opacity=".92"/>${T(0, 7, 'R$', 13, C.verde)}</g>`,
    planta: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M0 34 V-6" stroke="${C.verde}" stroke-width="6" stroke-linecap="round"/><path d="M0 8 C-26 8 -36 -8 -34 -26 C-14 -24 0 -10 0 8Z" fill="${C.verde}"/><path d="M0 -4 C26 -4 36 -20 34 -38 C14 -36 0 -22 0 -4Z" fill="#35a06f"/><path d="M-28 36 H28" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/></g>`,
    relogio: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><circle r="32" fill="#fff" stroke="${C.tinta}" stroke-width="5"/><path d="M0 0 V-20 M0 0 L14 8" stroke="${C.acento}" stroke-width="5" stroke-linecap="round"/></g>`,
    escudo: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M0 -36 L30 -24 V4 C30 24 16 34 0 40 C-16 34 -30 24 -30 4 V-24 Z" fill="${C.verde}"/><path d="M-14 0 L-4 11 L17 -13" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    lampada: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><circle cy="-10" r="24" fill="#ffe9a8" stroke="${C.ouro}" stroke-width="4"/><path d="M-9 12 H9 M-7 20 H7" stroke="${C.tinta}" stroke-width="5" stroke-linecap="round"/><path d="M-14 -18 L14 2 M14 -18 L-14 2" stroke="${C.acento}" stroke-width="3.5"/></g>`,
    ferramenta: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M14 -34 a15 15 0 1 0 12 22 L-16 34 a8 8 0 0 1 -12 -12 L12 -8 a15 15 0 0 0 2 -26Z" fill="${C.suave}"/></g>`,
    mochila: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><rect x="-26" y="-26" width="52" height="60" rx="16" fill="${C.acento}"/><rect x="-16" y="2" width="32" height="24" rx="9" fill="#fff" opacity=".85"/><path d="M-12 -26 a12 10 0 0 1 24 0" fill="none" stroke="${C.tinta}" stroke-width="5"/></g>`,
    globo: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><circle r="31" fill="#bfe3f2" stroke="${C.verde}" stroke-width="4"/><path d="M-31 0 H31 M0 -31 C14 -16 14 16 0 31 C-14 16 -14 -16 0 -31" fill="none" stroke="${C.verde}" stroke-width="3"/></g>`,
    musica: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-8 22 V-28 L26 -36 V14" fill="none" stroke="${C.violeta}" stroke-width="6"/><ellipse cx="-18" cy="26" rx="13" ry="9" fill="${C.acento}" transform="rotate(-18 -18 26)"/><ellipse cx="16" cy="18" rx="13" ry="9" fill="${C.verde}" transform="rotate(-18 16 18)"/></g>`,
    pincel: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M22 -36 L-8 12" stroke="#8a5a2b" stroke-width="9" stroke-linecap="round"/><path d="M-8 12 C-20 22 -24 32 -22 40 C-12 38 -2 30 2 20 Z" fill="${C.violeta}"/><circle cx="-28" cy="30" r="7" fill="${C.acento}"/><circle cx="22" cy="34" r="6" fill="${C.ouro}"/></g>`,
    computador: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><rect x="-36" y="-28" width="72" height="48" rx="7" fill="${C.tinta}"/>${T(0, 6, '</>', 22, C.ouro)}<path d="M-14 34 H14 M0 20 V34" stroke="${C.tinta}" stroke-width="6" stroke-linecap="round"/></g>`,
    chave: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><circle cx="-16" cy="-14" r="16" fill="none" stroke="${C.ouro}" stroke-width="8"/><path d="M-4 -2 L30 32 M18 20 L30 12 M26 28 L36 20" stroke="${C.ouro}" stroke-width="8" stroke-linecap="round"/></g>`,
    coracao: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M0 32 C-42 6 -34 -30 -14 -30 C-4 -30 0 -22 0 -16 C0 -22 4 -30 14 -30 C34 -30 42 6 0 32Z" fill="${C.acento}"/></g>`,
    caixa: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M-34 -12 L0 -28 L34 -12 V26 L0 38 L-34 26 Z" fill="#e8c48a" stroke="#b9834a" stroke-width="3"/><path d="M-34 -12 L0 2 L34 -12 M0 2 V38" fill="none" stroke="#b9834a" stroke-width="3"/></g>`,
    agua: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M0 -38 C0 -38 -28 -6 -28 12 a28 24 0 0 0 56 0 C28 -6 0 -38 0 -38Z" fill="#7fc8e8"/><circle cx="-9" cy="12" r="6" fill="#fff" opacity=".85"/></g>`,
    estrela: (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})"><path d="M0 -36 L10 -11 L37 -10 L16 7 L23 34 L0 18 L-23 34 L-16 7 L-37 -10 L-10 -11 Z" fill="${C.ouro}"/></g>`,
  };
  const OBJ_REGRAS = [
    [/arroz|feijao|panela|cozinha|receita|comida|fogao|refeicao/, 'panela'],
    [/celular|telefone|aplicativo|whatsapp|mensagem|foto|video|live|streaming/, 'celular'],
    [/documento|identidade|cpf|rg|certidao|contrato|assinatura/, 'documento'],
    [/dinheiro|pix|banco|cartao|orcamento|divida|salario|preco/, 'dinheiro'],
    [/planta|natureza|jardim|fotossintese|ecologia|meio ambiente/, 'planta'],
    [/tempo|horario|relogio|prazo|rotina|calendario|agenda/, 'relogio'],
    [/seguranca|protecao|direito|violencia|senha|golpe/, 'escudo'],
    [/ideia|eletric|circuito|lampada|energia|entender|descobrir/, 'lampada'],
    [/consertar|ferramenta|montar|reparo|manutencao|construir/, 'ferramenta'],
    [/escola|mochila|material escolar|aula|estudar/, 'mochila'],
    [/mapa|geografia|mundo|pais|viagem|territorio/, 'globo'],
    [/musica|violao|ritmo|cantar|instrumento/, 'musica'],
    [/arte|desenho|pintura|cor|criar|design/, 'pincel'],
    [/programacao|codigo|computador|algoritmo|internet|site/, 'computador'],
    [/chave|acesso|destrancar|porta|casa/, 'chave'],
    [/emocao|sentimento|amor|familia|cuidado|coracao/, 'coracao'],
    [/organizar|guardar|caixa|quarto|arrumar/, 'caixa'],
    [/agua|higiene|banho|lavar|dente|sabao/, 'agua'],
    [/livro|ler|leitura|texto|historia|redacao|estudo/, 'livro'],
  ];
  const OBJ_POR_CENA = { panela: 'panela', dinheiro: 'dinheiro', documento: 'documento', planta: 'planta',
    escudo: 'escudo', codigo: 'computador', camera: 'celular', musica: 'musica', arte: 'pincel',
    higiene: 'agua', casa: 'chave', mapa: 'globo', circuito: 'lampada', energia: 'lampada',
    emocao: 'coracao', pessoas: 'coracao', emprego: 'documento', roupa: 'agua', costura: 'ferramenta',
    computador: 'computador', balanca: 'escudo', conversa: 'coracao', agenda: 'relogio', saude: 'coracao', maquiagem: 'pincel' };

  /* Cenários leves de fundo (480×240), atrás do conteúdo. */
  const CENARIOS = {
    padrao: () => `<circle cx="440" cy="34" r="52" fill="${C.ouro}" opacity=".18"/><circle cx="36" cy="216" r="44" fill="${C.violeta}" opacity=".14"/><path d="M0 222 H480" stroke="${C.suave}" stroke-width="3" opacity=".35"/>`,
    casa: () => `<path d="M330 74 L408 22 L486 74" fill="none" stroke="${C.acento}" stroke-width="7" opacity=".4" stroke-linecap="round"/><rect x="352" y="72" width="104" height="78" fill="#fff" opacity=".45"/><rect x="392" y="104" width="30" height="46" fill="${C.verde}" opacity=".45"/><path d="M0 222 H480" stroke="${C.suave}" stroke-width="3" opacity=".35"/>`,
    cozinha: () => `<rect x="356" y="26" width="92" height="70" rx="8" fill="#bfe3f2" opacity=".55"/><path d="M402 26 V96 M356 61 H448" stroke="#fff" stroke-width="5" opacity=".7"/><path d="M0 196 H480" stroke="#b9834a" stroke-width="10" opacity=".4"/><path d="M0 222 H480" stroke="${C.suave}" stroke-width="3" opacity=".3"/>`,
    escola: () => `<rect x="300" y="24" width="156" height="96" rx="10" fill="${C.verde}" opacity=".28"/><rect x="300" y="24" width="156" height="96" rx="10" fill="none" stroke="${C.verde}" stroke-width="4" opacity=".5"/><path d="M322 52 H434 M322 76 H402" stroke="#fff" stroke-width="6" opacity=".65" stroke-linecap="round"/><path d="M0 222 H480" stroke="${C.suave}" stroke-width="3" opacity=".35"/>`,
    natureza: () => `<circle cx="436" cy="42" r="26" fill="${C.ouro}" opacity=".65"/><path d="M404 222 V150 M404 168 C376 168 362 146 364 124 C388 126 402 144 404 168Z M404 156 C432 156 446 136 444 114 C420 116 406 132 404 156Z" stroke="${C.verde}" stroke-width="6" fill="${C.verde}" opacity=".45"/><path d="M0 222 H480" stroke="${C.verde}" stroke-width="5" opacity=".4"/>`,
    rua: () => `<rect x="352" y="52" width="52" height="170" fill="${C.violeta}" opacity=".22"/><rect x="414" y="86" width="46" height="136" fill="${C.acento}" opacity=".2"/>${[70, 102, 134].map(yy => `<rect x="366" y="${yy}" width="12" height="14" fill="#fff" opacity=".7"/><rect x="428" y="${yy + 18}" width="11" height="13" fill="#fff" opacity=".7"/>`).join('')}<path d="M0 222 H480" stroke="${C.tinta}" stroke-width="6" opacity=".3"/>`,
  };
  const CENARIO_REGRAS = [
    [/cozinha|arroz|panela|receita|comida|fogao/, 'cozinha'],
    [/escola|aula|professor|quadro|faculdade|disciplina|estudar/, 'escola'],
    [/natureza|planta|jardim|parque|rio|ecologia/, 'natureza'],
    [/rua|banco|loja|mercado|onibus|cidade|emprego|entrevista/, 'rua'],
    [/casa|quarto|familia|banho|roupa|organizar/, 'casa'],
  ];

  function seta(x1, y1, x2, y2, cor) {
    const ang = Math.atan2(y2 - y1, x2 - x1), t = 13;
    const p = a => `${(x2 - t * Math.cos(ang - a)).toFixed(1)},${(y2 - t * Math.sin(ang - a)).toFixed(1)}`;
    return `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 18} ${x2} ${y2}" fill="none" stroke="${cor || C.ouro}" stroke-width="5" stroke-linecap="round"/>` +
      `<polygon points="${x2},${y2} ${p(0.45)} ${p(-0.45)}" fill="${cor || C.ouro}"/>`;
  }

  function detectar(texto, labels) {
    const t = semAcento(texto);
    const { cena, alt } = escolher(texto, labels);
    const objRegra = OBJ_REGRAS.find(([re]) => re.test(t));
    const cenRegra = CENARIO_REGRAS.find(([re]) => re.test(t));
    const pose = /fazer|montar|cozinhar|lavar|escrever|desenhar|praticar|consertar|preparar|mexer|apertar|clicar/.test(t) ? 'fazendo'
      : /ler|leitura|revisar|estudar|livro/.test(t) ? 'lendo'
      : /por que|entender|duvida|pensar|conceito|ideia/.test(t) ? 'pensando' : 'apontando';
    return { cena, alt, objeto: objRegra ? objRegra[1] : (OBJ_POR_CENA[cena] || 'estrela'),
      cenario: cenRegra ? cenRegra[1] : 'padrao', pose };
  }

  /* SVG combinado: cenário + personagem + cena do tema + objeto + seta + conceitos. */
  function svgCombinado(ctx) {
    ctx = ctx || {};
    if (window.AXJ_VISUAL) return window.AXJ_VISUAL.comporCena(window.AXJ_VISUAL.selecionar(ctx), 0, { alt: ctx.alt });
    const titulo = ctx.titulo || 'este assunto';
    const labels = (ctx.labels || []).filter(Boolean).slice(0, 3);
    const det = detectar([titulo, ctx.texto || '', labels.join(' ')].join(' '), labels.length ? labels : [titulo]);
    const pose = ctx.pose || det.pose;
    const cenaLabels = labels.length ? labels : [cortaTxt(titulo, 18)];
    let chips = '', cx = 168;
    for (const l of labels) {
      const rotulo = cortaTxt(l, 16), w = Math.min(150, 26 + rotulo.length * 8.2);
      if (cx + w > 472) break;
      chips += `<rect x="${cx}" y="192" width="${w}" height="32" rx="16" fill="${C.violeta}"/>` + T(cx + w / 2, 213, rotulo, 14, '#fff');
      cx += w + 10;
    }
    const alt = ctx.alt || `Ilustração de ${titulo}: personagem ${pose} para a cena do tema. ${det.alt}`;
    return `<svg viewBox="0 0 480 240" role="img" aria-label="${esc(alt)}" xmlns="http://www.w3.org/2000/svg">` +
      `<title>${esc(cortaTxt(titulo, 80))}</title><rect width="480" height="240" rx="18" fill="${C.fundo}"/>` +
      CENARIOS[det.cenario]() +
      `<rect x="150" y="12" width="322" height="162" rx="18" fill="#fff" opacity=".88"/>` +
      `<g transform="translate(156 16) scale(0.646)">${CENAS[det.cena](cenaLabels)}</g>` +
      personagem(76, 218, pose, pose === 'fazendo' ? C.acento : C.violeta, 1.02) +
      seta(116, 128, 148, 100) +
      `<circle cx="128" cy="186" r="31" fill="#fff" stroke="${C.linha || '#e7dfd0'}" stroke-width="2"/>` +
      OBJETOS[det.objeto](128, 186, 0.58) + chips + `</svg>`;
  }

  function combinar(ctx) {
    ctx = ctx || {};
    if (window.AXJ_VISUAL) {
      const cena = window.AXJ_VISUAL.selecionar(ctx);
      const legendaV = ctx.legenda || ('Observe o desenho do Axi e ligue cada parte ao que foi explicado sobre ' + (ctx.titulo || 'este assunto') + '.');
      return `<figure class="axj-imagem axj-ilustrada" data-axj-ilustrada-figura data-tipo="${esc(ctx.tipo || 'desenhos')}">` +
        `<div class="axj-imagem-corpo">${window.AXJ_VISUAL.comporCena(cena, 0)}</div>` +
        `<figcaption>${esc(legendaV)}<br><small>Desenho próprio do AXJLearn com o Axi, combinada para este assunto (SVG leve, não é foto).</small></figcaption></figure>`;
    }
    const titulo = ctx.titulo || 'este assunto';
    const legenda = ctx.legenda || ('Observe o desenho e ligue cada parte ao que foi explicado sobre ' + titulo + '.');
    return `<figure class="axj-imagem axj-ilustrada" data-axj-ilustrada-figura data-tipo="${esc(ctx.tipo || 'desenhos')}">` +
      `<div class="axj-imagem-corpo">${svgCombinado(ctx)}</div>` +
      `<figcaption>${esc(legenda)}<br><small>Ilustração própria do AXJLearn, combinada para este assunto (SVG leve, não é foto).</small></figcaption></figure>`;
  }

  function extrairPassos(texto) {
    const linhas = String(texto || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
    const numerados = linhas.filter(l => /^(\d+[.)]|[-•*])\s+/.test(l))
      .map(l => l.replace(/^(\d+[.)]|[-•*])\s+/, ''));
    if (numerados.length >= 2) return numerados;
    return String(texto || '').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 12);
  }
  const normPasso = p => typeof p === 'string' ? p
    : [p && (p.titulo || p.title), p && (p.texto || p.text || p.instruction || p.descricao)].filter(Boolean).join(' — ');

  /* Sequência de desenhos: um quadro por etapa real do conteúdo. */
  function sequencia(passos, ctx) {
    ctx = ctx || {};
    if (window.AXJ_VISUAL) {
      const listaV = (passos || []).map(normPasso).filter(Boolean);
      return window.AXJ_VISUAL.botao({ ...ctx, passos: listaV.length ? listaV : ctx.passos });
    }
    let lista = (passos || []).map(normPasso).map(s => String(s || '').trim()).filter(Boolean);
    if (lista.length < 2) lista = extrairPassos(ctx.texto || '');
    if (!lista.length) lista = [ctx.titulo || 'Comece pelo primeiro passo do conteúdo.'];
    const total = lista.length, mostrarPassos = lista.slice(0, 10);
    const poses = ['fazendo', 'apontando', 'lendo', 'pensando', 'fazendo', 'celebrando'];
    const itens = mostrarPassos.map((passo, i) => {
      const det = detectar((ctx.titulo || '') + ' ' + passo, []);
      const pose = i === mostrarPassos.length - 1 && total <= 10 ? 'celebrando' : (det.pose === 'apontando' ? poses[i % poses.length] : det.pose);
      const alt = `Passo ${i + 1} de ${total}: ${cortaTxt(passo, 120)} Desenho: personagem ${pose} com ${det.objeto}.`;
      const svg = `<svg viewBox="0 0 200 150" role="img" aria-label="${esc(alt)}" xmlns="http://www.w3.org/2000/svg">` +
        `<rect width="200" height="150" rx="14" fill="${C.fundo}"/><path d="M0 134 H200" stroke="${C.suave}" stroke-width="3" opacity=".35"/>` +
        personagem(52, 136, pose, [C.violeta, C.acento, C.verde][i % 3], 0.82) +
        seta(88, 78, 116, 62) + OBJETOS[det.objeto](152, 74, 0.92) +
        `<circle cx="24" cy="24" r="15" fill="${C.acento}"/>` + T(24, 30, String(i + 1), 16, '#fff') + `</svg>`;
      return `<li class="axj-seq-passo"><figure>${svg}<figcaption><strong>Passo ${i + 1}.</strong> ${esc(passo)}</figcaption></figure></li>`;
    }).join('');
    return `<section class="axj-seq" data-axj-sequencia aria-label="${esc(ctx.tituloSequencia || 'Passo a passo ilustrado')}">` +
      `<h4>${esc(ctx.tituloSequencia || 'Passo a passo ilustrado')}</h4><ol class="axj-seq-lista">${itens}</ol>` +
      (total > 10 ? `<p class="sub">Mostrei os 10 primeiros desenhos; os outros ${total - 10} passos continuam no texto, na mesma ordem.</p>` : '') +
      `<p class="axj-seq-credito"><small>Desenhos próprios do AXJLearn, um para cada etapa real deste conteúdo (SVG leve, não são fotos).</small></p></section>`;
  }

  const OPCOES_ILUSTRADAS = [
    ['exemplo', 'Ver exemplo ilustrado'],
    ['como-faz', 'Mostrar como se faz'],
    ['passo-a-passo', 'Visualizar passo a passo'],
    ['desenhos', 'Explicar com desenhos'],
  ];
  const contextosIlustrados = new Map();
  function opcoes(ctx, quais) {
    ctx = ctx || {};
    /* AXJ Visual oficial: barra + player do Axi por etapas (mesma API). */
    if (window.AXJ_VISUAL) return window.AXJ_VISUAL.opcoes(ctx, quais);
    /* ctx.chave estável (ex.: mensagem da AXIA) evita vazar registro a cada re-render */
    const id = ctx.chave ? 'axj-ilu-' + String(ctx.chave).replace(/[^\w-]/g, '') : 'axj-ilu-' + (++seq);
    contextosIlustrados.set(id, ctx);
    if (contextosIlustrados.size > 300) contextosIlustrados.delete(contextosIlustrados.keys().next().value);
    const lista = OPCOES_ILUSTRADAS.filter(([tipo]) => !quais || quais.includes(tipo));
    return `<div class="axj-ilustradas" data-axj-ilustradas>
      <p class="axj-ilustradas-rotulo">Quer ver desenhado? <span>Mesmo já entendendo, pode pedir:</span></p>
      <div class="axj-ilustradas-botoes" role="group" aria-label="Explicação ilustrada de ${esc(cortaTxt(ctx.titulo || 'este assunto', 60))}">
      ${lista.map(([tipo, rotulo]) => `<button type="button" class="btn secundario axj-ilustradas-btn" data-axj-ilustrada="${tipo}" data-axj-ilustrada-id="${id}" aria-expanded="false" aria-controls="${id}-saida">${rotulo}</button>`).join('')}
      </div>
      <div id="${id}-saida" class="axj-ilustradas-saida" data-axj-ilustrada-saida aria-live="polite" hidden></div>
    </div>`;
  }
  function renderOpcaoIlustrada(tipo, ctx) {
    const passos = (ctx.passos || []).map(normPasso).filter(Boolean);
    if (tipo === 'exemplo') {
      const exemplo = ctx.exemplo || (ctx.exemplos || [])[0] || '';
      return combinar({ ...ctx, tipo, pose: 'apontando',
        texto: [ctx.texto || '', exemplo].join(' '),
        legenda: exemplo ? 'Exemplo desenhado: ' + cortaTxt(exemplo, 240)
          : 'Exemplo desenhado de ' + (ctx.titulo || 'este assunto') + ': repare na cena, no objeto e nos conceitos marcados.' });
    }
    if (tipo === 'como-faz') {
      if (passos.length >= 2) return sequencia(passos, { ...ctx, tituloSequencia: 'Como se faz: ' + (ctx.titulo || 'passo a passo') });
      return combinar({ ...ctx, tipo, pose: 'fazendo',
        legenda: 'Mostrando como se faz ' + (ctx.titulo || '') + ': a personagem faz junto, com o objeto principal em destaque. ' + cortaTxt(ctx.texto || '', 180) });
    }
    if (tipo === 'passo-a-passo') return sequencia(passos, ctx);
    return combinar({ ...ctx, tipo: 'desenhos', pose: 'pensando',
      legenda: 'Explicação com desenhos de ' + (ctx.titulo || 'este assunto') + ((ctx.labels || []).length
        ? ': os conceitos ' + ctx.labels.slice(0, 3).join(', ') + ' estão marcados embaixo da cena.' : ': a cena mostra a ideia principal.') });
  }

  document.addEventListener('click', e => {
    const btnIlustrada = e.target.closest && e.target.closest('[data-axj-ilustrada]');
    if (btnIlustrada) {
      const caixa = btnIlustrada.closest('[data-axj-ilustradas]');
      const saida = caixa && caixa.querySelector('[data-axj-ilustrada-saida]');
      const ctx = contextosIlustrados.get(btnIlustrada.dataset.axjIlustradaId);
      if (!saida) return;
      const tipo = btnIlustrada.dataset.axjIlustrada;
      const jaAberto = !saida.hidden && saida.dataset.tipoAberto === tipo;
      caixa.querySelectorAll('[data-axj-ilustrada]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (jaAberto) { saida.hidden = true; saida.innerHTML = ''; delete saida.dataset.tipoAberto; return; }
      saida.innerHTML = ctx ? renderOpcaoIlustrada(tipo, ctx)
        : '<p class="sub">Esta explicação ilustrada não está mais nesta tela. Abre o conteúdo de novo pra pedir o desenho.</p>';
      saida.dataset.tipoAberto = tipo;
      saida.hidden = false;
      btnIlustrada.setAttribute('aria-expanded', 'true');
      return;
    }
    const alt = e.target.closest && e.target.closest('[data-axj-img-alternar]');
    if (alt) {
      const fig = alt.closest('[data-axj-imagem]');
      const corpo = fig && fig.querySelector('.axj-imagem-corpo');
      if (!corpo) return;
      const abrir = corpo.hidden;
      corpo.hidden = !abrir;
      alt.setAttribute('aria-expanded', String(abrir));
      alt.textContent = abrir ? 'Ocultar imagem' : 'Mostrar imagem';
      try { localStorage.setItem('axj-imagens', abrir ? 'mostrar' : 'ocultar'); } catch (err) {}
      return;
    }
    const amp = e.target.closest && e.target.closest('[data-axj-img-ampliar]');
    if (amp) {
      const fig = amp.closest('[data-axj-imagem]');
      const corpo = fig && fig.querySelector('.axj-imagem-corpo');
      if (!corpo) return;
      corpo.hidden = false;
      const fundo = document.createElement('div');
      fundo.className = 'axj-imagem-ampliada';
      fundo.setAttribute('role', 'dialog');
      fundo.setAttribute('aria-modal', 'true');
      fundo.setAttribute('aria-label', 'Imagem ampliada');
      fundo.innerHTML = '<div class="axj-imagem-ampliada-caixa">' + corpo.innerHTML +
        '<button type="button" class="btn grande" data-axj-img-fechar>Fechar</button></div>';
      document.body.appendChild(fundo);
      const fechar = () => { fundo.remove(); amp.focus(); };
      fundo.querySelector('[data-axj-img-fechar]').onclick = fechar;
      fundo.onclick = ev => { if (ev.target === fundo) fechar(); };
      fundo.onkeydown = ev => { if (ev.key === 'Escape') fechar(); };
      fundo.querySelector('[data-axj-img-fechar]').focus();
    }
  });
  window.AXJ_ILUSTRADAS = { opcoes, combinar, sequencia, svgCombinado, detectar, extrairPassos,
    personagem, seta, OPCOES: OPCOES_ILUSTRADAS.map(([id, rotulo]) => ({ id, rotulo })),
    OBJETOS: Object.keys(OBJETOS), CENARIOS: Object.keys(CENARIOS),
    POSES: ['apontando', 'pensando', 'fazendo', 'lendo', 'celebrando', 'andando'] };
  window.AXJ_IMAGENS = { figura, aula, guia, escolher, CENAS: Object.keys(CENAS), ilustradas: window.AXJ_ILUSTRADAS };
})();
