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
      <div id="${id}" class="axj-imagem-corpo" ${visivel ? '' : 'hidden'}>${svg}
      <figcaption>${esc(legenda || alt)}<br><small>Ilustração própria do AXJLearn, desenhada para este tema (SVG leve, não é foto).</small></figcaption></div>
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
  document.addEventListener('click', e => {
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
  window.AXJ_IMAGENS = { figura, aula, guia, escolher, CENAS: Object.keys(CENAS) };
})();
