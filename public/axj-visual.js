'use strict';
/* ================================================================
   AXJLearn — AXJ Visual oficial (Axi)
   Biblioteca SVG modular e reutilizável: personagem Axi (diferente
   da AXIA), expressões, poses, objetos, elementos educacionais e
   cenários combináveis por um compositor de cenas em JSON validado
   (allowlist, escape e limites — nenhum código arbitrário entra).
   Tudo inline, sem rede, sem imagem estática: funciona offline.
   API pública: window.AXJ_VISUAL (ver rodapé do arquivo).
   ================================================================ */
(function () {
  /* ---------- identidade oficial ---------- */
  const PALETA = {
    tinta: '#111936',        /* contorno azul-noite */
    lavanda: '#DFC1F7',      /* camiseta do Axi */
    violeta: '#793AB6',
    menta: '#A6E8C7',
    pessego: '#FFB783',
    marfim: '#FCF9F5',
    pele: '#FFFFFF', /* Axi é branco */
    branco: '#FFFFFF',
    vermelho: '#D64550',
    verde: '#2E9E6B',
    amarelo: '#F4C542',
    azul: '#4A90D9',
    rosa: '#F28BB4',
    marrom: '#8A5A2B',
    cinza: '#8B93A7',
  };
  const CORES = { violeta: PALETA.violeta, menta: PALETA.menta, pessego: PALETA.pessego,
    lavanda: PALETA.lavanda, 'azul-noite': PALETA.tinta, marfim: PALETA.marfim,
    vermelho: PALETA.vermelho, verde: PALETA.verde, amarelo: PALETA.amarelo,
    azul: PALETA.azul, rosa: PALETA.rosa, branco: PALETA.branco, marrom: PALETA.marrom, cinza: PALETA.cinza };
  const INK = PALETA.tinta;

  /* ---------- utilidades seguras ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>\"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const corta = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  const num = (v, min, max, padrao) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao;
  };
  const inteiro = (v, min, max, padrao) => Math.round(num(v, min, max, padrao));
  const textoSeguro = (v, max) => corta(String(v == null ? '' : v)
    .replace(/[<>\u0000-\u001f\u007f]/g, ' ')
    .replace(/\bon\w+\s*=/gi, ' ').replace(/javascript\s*:/gi, ' '), max);
  function quebrarLinhas(texto, porLinha, maxLinhas) {
    const palavras = String(texto || '').split(/\s+/).filter(Boolean);
    const linhas = []; let atual = '';
    for (const p of palavras) {
      if ((atual + ' ' + p).trim().length > porLinha && atual) { linhas.push(atual); atual = p; }
      else atual = (atual + ' ' + p).trim();
      if (linhas.length >= maxLinhas) break;
    }
    if (atual && linhas.length < maxLinhas) linhas.push(atual);
    if (linhas.length === maxLinhas && palavras.join(' ').length > linhas.join(' ').length)
      linhas[maxLinhas - 1] = corta(linhas[maxLinhas - 1], porLinha);
    return linhas;
  }
  const T = (x, y, txt, size, cor, peso, ancora) =>
    `<text x="${x}" y="${y}" text-anchor="${ancora || 'middle'}" font-family="system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" font-size="${size || 16}" font-weight="${peso || 700}" fill="${cor || INK}">${esc(txt)}</text>`;

  /* ================================================================
     AXI — personagem oficial, desenhado por peças.
     Origem (0,0) nos pés, altura ≈ 196. Cabeça redonda, 3 fios,
     olhos ovais, mãos redondas, contorno azul-noite, camiseta
     lavanda com símbolo violeta A/livro, calça azul-noite e
     sapatos claros. Expressão e pose são combináveis.
     ================================================================ */
  /* Expressões fiéis ao guia: olhos ovais pretos pequenos e sólidos
     (sem branco/pupila), sem sobrancelha comum, sem nariz, sem blush.
     Só dúvida/concentração têm os risquinhos inclinados do guia. */
  const EXPRESSOES = {
    neutra:       { boca: 'sorriso' },
    curiosidade:  { boca: 'o',        extra: 'atencao' },
    duvida:       { boca: 'ondulada', extra: 'interrogacao', risquinhos: 'duvida' },
    concentracao: { boca: 'reta',     risquinhos: 'bravos' },
    descoberta:   { boca: 'aberto',   extra: 'atencao', olhos: 'felizes' },
    alegria:      { boca: 'aberto',   extra: 'atencao' },
    calma:        { boca: 'pequeno',  olhos: 'fechados' },
  };
  /* mãos [direita, esquerda] e cotovelos por pose — corpo curto,
     braços finos brancos, cabeça grande (~45% da altura). */
  const POSES = {
    neutra:      { maos: [[44, -58], [-44, -58]], cotovelos: [[40, -78], [-40, -78]] },
    calma:       { maos: [[42, -52], [-42, -52]], cotovelos: [[40, -74], [-40, -74]] },
    apontando:   { maos: [[68, -112], [-44, -58]], cotovelos: [[50, -92], [-40, -78]], dedo: true },
    pensando:    { maos: [[20, -101], [-44, -58]], cotovelos: [[48, -74], [-40, -78]] },
    fazendo:     { maos: [[40, -66], [6, -56]], cotovelos: [[46, -84], [-36, -72]] },
    lavando:     { maos: [[26, -54], [-26, -54]], cotovelos: [[54, -76], [-54, -76]], bacia: true },
    lendo:       { maos: [[34, -64], [-34, -64]], cotovelos: [[46, -78], [-46, -78]], livro: true },
    segurando:   { maos: [[30, -70], [-30, -70]], cotovelos: [[46, -80], [-46, -80]] },
    metades:     { maos: [[62, -84], [-62, -84]], cotovelos: [[46, -70], [-46, -70]], metades: true },
    escrevendo:  { maos: [[42, -62], [-30, -58]], cotovelos: [[48, -80], [-44, -74]], lapis: true },
    contando:    { maos: [[52, -102], [-44, -58]], cotovelos: [[48, -82], [-40, -78]], dedos: true },
    observando:  { maos: [[28, -166], [-44, -58]], cotovelos: [[54, -116], [-40, -78]] },
    acenando:    { maos: [[64, -146], [-44, -58]], cotovelos: [[48, -104], [-40, -78]], aceno: true, dedos: true },
    celebrando:  { maos: [[58, -138], [-58, -138]], cotovelos: [[48, -104], [-48, -104]], dedos: true },
    andando:     { maos: [[46, -60], [-46, -78]], cotovelos: [[42, -80], [-44, -92]], pernas: 'passo' },
    correndo:    { maos: [[52, -96], [-48, -70]], cotovelos: [[34, -74], [-40, -92]], pernas: 'corrida', inclinacao: 5 },
    pulando:     { maos: [[58, -136], [-58, -136]], cotovelos: [[48, -102], [-48, -102]], pernas: 'pulo', salto: -30, dedos: true },
    descansando: { maos: [[40, -48], [-40, -48]], cotovelos: [[40, -70], [-40, -70]] },
  };

  /* risquinhos de atenção/movimento do guia (3 tracinhos) */
  const risquinhos = (x, y, espelho) => {
    const s = espelho ? -1 : 1;
    return `<path d="M${x} ${y} l${7 * s} -9 M${x + 11 * s} ${y + 5} l${10 * s} -5 M${x + 13 * s} ${y + 15} l${11 * s} -1" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
  };
  /* símbolo oficial no peito: livro aberto estilizado em A, violeta */
  const simboloLivro = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -16 C-4 -10 -10 -9 -15 -11 L-15 13 C-9 9 -4 9 0 14 C4 9 9 9 15 13 L15 -11 C10 -9 4 -10 0 -16Z" fill="${PALETA.violeta}" stroke="${PALETA.violeta}" stroke-width="3" stroke-linejoin="round"/><path d="M0 -13 V11" stroke="${PALETA.lavanda}" stroke-width="2.6" stroke-linecap="round"/></g>`;

  function rostoAxi(expressao) {
    const e = EXPRESSOES[expressao] || EXPRESSOES.neutra;
    let olhos = '';
    for (const sx of [-15, 15]) {
      if (e.olhos === 'felizes') {
        olhos += `<path d="M${sx - 8} -141 Q${sx} -151 ${sx + 8} -141" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
      } else if (e.olhos === 'fechados') {
        olhos += `<path d="M${sx - 8} -144 Q${sx} -137 ${sx + 8} -144" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
      } else {
        olhos += `<ellipse cx="${sx}" cy="-144" rx="3.6" ry="5.4" fill="${INK}"/>`;
      }
    }
    let risq = '';
    if (e.risquinhos === 'bravos')
      risq = `<path d="M-25 -161 L-7 -154 M25 -161 L7 -154" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
    if (e.risquinhos === 'duvida')
      risq = `<path d="M-25 -158 Q-15 -164 -6 -159 M7 -162 Q16 -165 24 -160" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
    const boca = {
      sorriso: `<path d="M-9 -122 Q0 -114 9 -122" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      pequeno: `<path d="M-7 -121 Q0 -116 7 -121" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      o: `<ellipse cx="3" cy="-119" rx="3.6" ry="4.8" fill="${INK}"/>`,
      aberto: `<path d="M-11 -125 Q0 -104 11 -125 Q0 -117 -11 -125Z" fill="${INK}"/>`,
      reta: `<path d="M-6 -119 H6" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      ondulada: `<path d="M-9 -120 Q-4 -125 1 -120 Q6 -115 10 -120" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    }[e.boca] || '';
    let extra = '';
    if (e.extra === 'interrogacao') extra = T(57, -168, '?', 32, PALETA.violeta, 800);
    if (e.extra === 'atencao') extra = risquinhos(50, -172);
    return risq + olhos + boca + extra;
  }

  function axi(x, y, opcoes) {
    const o = opcoes || {};
    const poseNome = POSES[o.pose] ? o.pose : 'neutra';
    const pose = POSES[poseNome];
    const escala = num(o.escala, 0.3, 2, 1);
    const salto = pose.salto || 0;
    const anim = o.animacao && o.animacao !== 'nenhuma' ? ` class="axjv-anim-${esc(o.animacao)}"` : '';
    /* calça azul-noite: pernas curtas e retas; sapatos brancos ovais com sola */
    const sapato = (sx, sy, rot) => `<g transform="translate(${sx} ${sy}) rotate(${rot || 0})">` +
      `<path d="M-16 -1 Q-17 -13 -5 -14 L9 -14 Q17 -13 17 -5 Q17 1 10 1 L-10 1 Q-16 1 -16 -1Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M-15 -5 H16" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`;
    const pernaSolta = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round" stroke-linejoin="round"/>`;
    let pernas, sapatos;
    if (pose.pernas === 'passo') {
      pernas = pernaSolta('M-12 -50 L-28 -28 L-32 -13') + pernaSolta('M12 -50 L27 -32 L38 -14');
      sapatos = sapato(-30, -2) + sapato(42, -4);
    } else if (pose.pernas === 'corrida') {
      /* perna da frente dobrada, perna de trás esticada pra trás */
      pernas = pernaSolta('M-10 -50 L-40 -34 L-62 -38') + pernaSolta('M12 -50 L38 -36 L29 -13');
      sapatos = sapato(-70, -32, -24) + sapato(33, -3, 6);
    } else if (pose.pernas === 'pulo') {
      pernas = pernaSolta('M-12 -50 L-27 -35 L-19 -18') + pernaSolta('M12 -50 L27 -35 L19 -18');
      sapatos = sapato(-18, -7) + sapato(21, -7);
    } else {
      pernas = `<path d="M-27 -52 H27 L25 -13 H5 L0 -34 L-5 -13 H-25Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
      sapatos = sapato(-15, -1) + sapato(16, -1);
    }
    /* braços finos brancos com contorno; mãos redondas brancas */
    const braco = lado => {
      const ombro = lado === 0 ? [26, -94] : [-26, -94];
      const [cx, cy] = pose.cotovelos[lado], [mx, my] = pose.maos[lado];
      const d = `M${ombro[0]} ${ombro[1]} L${cx} ${cy} L${mx} ${my}`;
      const classe = pose.aceno && lado === 0 ? ' class="axjv-anim-aceno"' : '';
      return `<g${classe}><path d="${d}" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="${d}" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    };
    const mao = lado => {
      const [mx, my] = pose.maos[lado];
      let dedos = '';
      if ((pose.dedos && (lado === 0 || poseNome !== 'contando')) || (pose.dedo && lado === 0)) {
        dedos = [[-10, -17], [0, -19], [10, -17]].map(([dx, dy]) =>
          `<path d="M${mx + dx * 0.55} ${my - 9} L${mx + dx} ${my + dy}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`).join('');
      }
      return dedos + `<circle cx="${mx}" cy="${my}" r="11.5" fill="#fff" stroke="${INK}" stroke-width="4"/>`;
    };
    /* extras da pose, no mesmo traço limpo */
    let frente = '', movimento = '';
    if (pose.livro) {
      frente = `<g transform="translate(0 -68)"><path d="M-34 -14 Q-17 -22 0 -14 Q17 -22 34 -14 V18 Q17 10 0 18 Q-17 10 -34 18Z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
        `<path d="M0 -14 V18" stroke="${PALETA.violeta}" stroke-width="3.5"/>` +
        `<path d="M-25 -5 H-8 M-25 4 H-8 M8 -5 H25 M8 4 H25" stroke="${PALETA.cinza}" stroke-width="3.5" stroke-linecap="round"/></g>`;
    }
    if (pose.lapis) {
      frente = `<g transform="translate(42 -62) rotate(38)"><rect x="-4" y="-26" width="8" height="26" rx="3" fill="${PALETA.amarelo}" stroke="${INK}" stroke-width="3"/>` +
        `<path d="M-4 0 L0 10 L4 0Z" fill="${PALETA.pessego}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>`;
    }
    if (pose.bacia) {
      /* Axi atrás da bacia menta grande: camiseta pêssego dentro, espuma branca */
      frente = `<path d="M-84 -44 H84 L69 -5 Q66 4 52 4 H-52 Q-66 4 -69 -5Z" fill="${PALETA.menta}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
        `<ellipse cx="0" cy="-44" rx="84" ry="13" fill="#E9FBF1" stroke="${INK}" stroke-width="4.5"/>` +
        `<path d="M-48 -46 Q-38 -68 0 -68 Q38 -68 48 -46 Q22 -37 0 -37 Q-22 -37 -48 -46Z" fill="${PALETA.pessego}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
        `<path d="M-13 -62 Q0 -55 13 -62" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
        [[-72, -50, 9], [72, -50, 9]].map(([bx, by, r]) =>
          `<circle cx="${bx}" cy="${by}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3.5"/>`).join('');
    }
    if (pose.metades) {
      const metade = hx => `<g transform="translate(${hx} -112)"><circle r="27" fill="#F59A3C" stroke="${INK}" stroke-width="4"/>` +
        `<circle r="21" fill="#FFC978"/>` +
        [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180;
          return `<path d="M0 0 L${(20 * Math.cos(r)).toFixed(1)} ${(20 * Math.sin(r)).toFixed(1)}" stroke="#FFF3E0" stroke-width="4"/>`; }).join('') +
        `<circle r="4" fill="#FFF3E0"/></g>`;
      frente = metade(-64) + metade(64) + risquinhos(-96, -146, true) + risquinhos(84, -146);
    }
    if (poseNome === 'correndo') movimento = risquinhos(-104, -104, true);
    if (poseNome === 'pulando' || poseNome === 'celebrando') movimento = risquinhos(66, -166);
    if (pose.aceno) movimento = risquinhos(82, -172);
    const maosFrente = pose.metades ? mao(1) + mao(0) + frente : frente + mao(1) + mao(0);
    return `<g transform="translate(${num(x, -200, 900, 0)} ${num(y, -200, 700, 0)}) scale(${escala})" data-axjv-axi="1" data-expressao="${esc(EXPRESSOES[o.expressao] ? o.expressao : 'neutra')}" data-pose="${poseNome}">` +
      `<g${anim}><g transform="translate(0 ${salto}) rotate(${pose.inclinacao || 0})">` +
      movimento + pernas + sapatos + braco(1) + braco(0) +
      /* camiseta lavanda trapézio com mangas curtas */
      `<path d="M-27 -100 L-50 -87 L-43 -66 L-28 -72Z" fill="${PALETA.lavanda}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M27 -100 L50 -87 L43 -66 L28 -72Z" fill="${PALETA.lavanda}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M-27 -101 Q0 -108 27 -101 L33 -52 Q33 -45 25 -45 L-25 -45 Q-33 -45 -33 -52Z" fill="${PALETA.lavanda}" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
      `<path d="M-11 -104 Q0 -97 11 -104" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` +
      simboloLivro(0, -74, 1) +
      /* cabeça círculo grande branca + 3 fios curtos inclinados */
      `<circle cx="0" cy="-146" r="47" fill="#fff" stroke="${INK}" stroke-width="4.5"/>` +
      `<path d="M-18 -188 C-20 -198 -26 -203 -33 -202 M-6 -192 C-7 -203 -13 -209 -20 -209 M7 -192 C7 -202 2 -208 -5 -210" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      rostoAxi(o.expressao) + maosFrente +
      `</g></g></g>`;
  }

  /* ================================================================
     OBJETOS — centrados em (0,0), caixa ≈ 96×96, mesmo contorno.
     ================================================================ */
  const cont = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const OBJETOS = {
    camiseta: c => `<path d="M-15 -36 Q0 -27 15 -36 L40 -20 L27 1 L19 -4 V38 H-19 V-4 L-27 1 L-40 -20Z" fill="${c || PALETA.pessego}" ${cont}/><path d="M-15 -36 Q0 -27 15 -36" fill="none" stroke="${INK}" stroke-width="3.5"/>`,
    meia: c => `<path d="M-14 -40 H16 V6 Q16 16 26 24 Q38 34 30 44 Q22 52 8 46 L-14 34Z" fill="${c || PALETA.rosa}" ${cont}/><path d="M-14 -28 H16 M-14 -18 H16" stroke="#fff" stroke-width="5"/>`,
    toalha: c => `<rect x="-34" y="-40" width="68" height="82" rx="8" fill="${c || PALETA.azul}" ${cont}/><path d="M-34 -22 H34 M-34 24 H34" stroke="#fff" stroke-width="6" opacity=".7"/>`,
    bacia: c => `<path d="M-48 -10 H48 L38 34 Q36 42 26 42 H-26 Q-36 42 -38 34Z" fill="${c || PALETA.menta}" ${cont}/><ellipse cx="0" cy="-10" rx="48" ry="11" fill="#E9FBF1" ${cont}/>` +
      [[-28, -18, 9], [26, -19, 8]].map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3.5"/>`).join(''),
    balde: c => `<path d="M-34 -28 H34 L27 42 H-27Z" fill="${c || PALETA.violeta}" ${cont}/><path d="M-34 -28 Q0 -58 34 -28" fill="none" ${cont}/><ellipse cx="0" cy="-28" rx="34" ry="8" fill="#BFE3F2" ${cont}/>`,
    sabao: c => `<rect x="-36" y="-14" width="72" height="34" rx="16" fill="${c || PALETA.menta}" ${cont}/>` +
      [[-18, -26, 8], [8, -32, 10], [26, -24, 7]].map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="3.5"/>`).join('') +
      T(0, 8, 'sabão', 15, INK, 700),
    bolhas: () => [[-24, 14, 12], [4, -8, 16], [28, 16, 10]].map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#EAF7FE" stroke="${INK}" stroke-width="3.5"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${Math.max(2.5, r * 0.2)}" fill="#fff"/>`).join(''),
    torneira: c => `<path d="M-36 42 V-20 Q-36 -36 -18 -36 H16 Q32 -36 32 -20 V-8" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>` +
      `<path d="M-36 42 V-20 Q-36 -36 -18 -36 H16 Q32 -36 32 -20 V-8" fill="none" stroke="${c || '#D8DEEA'}" stroke-width="7" stroke-linecap="round"/>` +
      `<rect x="-14" y="-50" width="32" height="11" rx="5.5" fill="${PALETA.vermelho}" ${cont}/>` +
      `<path d="M32 2 C32 2 21 17 21 26 a11 9 0 0 0 22 0 C43 17 32 2 32 2Z" fill="#A8DCF2" ${cont}/>`,
    gota: c => `<path d="M0 -44 C0 -44 -32 -8 -32 14 a32 27 0 0 0 64 0 C32 -8 0 -44 0 -44Z" fill="${c || '#7FC8E8'}" ${cont}/><circle cx="-11" cy="14" r="7" fill="#fff" opacity=".85"/>`,
    varal: c => `<path d="M-48 -34 Q0 -24 48 -34" fill="none" ${cont}/>` +
      `<path d="M-36 -31 L-22 -24 L-27 -9 L-21 -12 V20 H-41 V-12 L-35 -9Z" fill="${c || PALETA.pessego}" ${cont}/>` +
      `<path d="M10 -28 h24 v32 q-12 7 -24 0Z" fill="${PALETA.menta}" ${cont}/>` +
      `<circle cx="-31" cy="-32" r="4" fill="${PALETA.amarelo}" ${cont}/><circle cx="22" cy="-29" r="4" fill="${PALETA.amarelo}" ${cont}/>`,
    cabide: c => `<path d="M0 -30 a10 10 0 1 1 10 10" fill="none" ${cont}/><path d="M0 -20 L-44 14 Q-48 20 -40 20 H40 Q48 20 44 14Z" fill="${c || PALETA.violeta}" ${cont}/>`,
    bola: c => `<circle r="40" fill="${c || '#fff'}" ${cont}/><path d="M-40 0 Q0 -20 40 0 M-27 -30 Q0 4 27 -30 M-27 30 Q0 -4 27 30" fill="none" stroke="${PALETA.vermelho}" stroke-width="5"/>`,
    banana: c => `<path d="M-28 -34 Q-32 20 24 38 Q37 41 39 31 Q40 21 27 19 Q-11 11 -13 -29 Q-13 -41 -22 -41 Q-28 -41 -28 -34Z" fill="${c || PALETA.amarelo}" ${cont}/>`,
    bicicleta: c => `<circle cx="-30" cy="24" r="19" fill="none" ${cont}/><circle cx="32" cy="24" r="19" fill="none" ${cont}/>` +
      `<path d="M-30 24 L-8 -13 H21 L32 24 L-2 24 L-8 -13 M21 -13 L13 -29 M3 -29 H19 M-19 -25 H-3" fill="none" stroke="${c || PALETA.violeta}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
    barco: c => `<path d="M0 -44 V14 M0 -44 L34 10 H0 M0 -32 L-26 10 H0" fill="${c || PALETA.menta}" ${cont}/><path d="M-42 22 H44 L32 44 H-28Z" fill="${PALETA.marrom}" ${cont}/><path d="M-46 52 Q-30 44 -14 52 T18 52 T46 52" fill="none" stroke="${PALETA.azul}" stroke-width="5" stroke-linecap="round"/>`,
    livro: c => `<path d="M-38 -28 Q-19 -37 0 -28 Q19 -37 38 -28 V32 Q19 24 0 32 Q-19 24 -38 32Z" fill="#fff" ${cont}/><path d="M0 -28 V32" stroke="${c || PALETA.violeta}" stroke-width="4"/><path d="M-27 -14 H-9 M-27 -3 H-9 M9 -14 H27 M9 -3 H27" stroke="${PALETA.cinza}" stroke-width="4" stroke-linecap="round"/>`,
    caderno: c => `<rect x="-32" y="-42" width="64" height="84" rx="8" fill="${c || PALETA.lavanda}" ${cont}/>` +
      [-28, -12, 4, 20].map(y => `<circle cx="-32" cy="${y}" r="5" fill="#fff" ${cont}/>`).join('') +
      `<path d="M-16 -22 H20 M-16 -6 H20 M-16 10 H8" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".55"/>`,
    lapis: c => `<g transform="rotate(35)"><rect x="-9" y="-44" width="18" height="62" rx="5" fill="${c || PALETA.amarelo}" ${cont}/><path d="M-9 18 L0 42 L9 18Z" fill="${PALETA.pessego}" ${cont}/><path d="M-3.5 33 L0 42 L3.5 33Z" fill="${INK}"/><rect x="-9" y="-44" width="18" height="12" rx="5" fill="${PALETA.rosa}" ${cont}/></g>`,
    maca: c => `<path d="M0 -16 C-7 -29 -31 -28 -36 -7 C-40 16 -19 42 -6 42 C-2 42 2 42 6 42 C19 42 40 16 36 -7 C31 -28 7 -29 0 -16Z" fill="${c || PALETA.vermelho}" ${cont}/>` +
      `<path d="M0 -18 Q2 -32 9 -38" fill="none" ${cont}/><path d="M9 -38 C20 -46 31 -42 33 -40 C31 -29 20 -25 11 -29Z" fill="${PALETA.menta}" ${cont}/>`,
    laranja: c => `<circle cy="5" r="39" fill="${c || '#F59A3C'}" ${cont}/><path d="M0 -34 Q2 -43 8 -47" fill="none" ${cont}/><path d="M8 -47 C19 -55 30 -51 32 -49 C30 -38 19 -34 10 -38Z" fill="${PALETA.menta}" ${cont}/>`,
    'laranja-metade': c => `<circle r="41" fill="${c || '#F59A3C'}" ${cont}/><circle r="33" fill="#FFC978"/>` +
      [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180;
        return `<path d="M0 0 L${(31 * Math.cos(r)).toFixed(1)} ${(31 * Math.sin(r)).toFixed(1)}" stroke="#FFF3E0" stroke-width="5"/>`; }).join('') +
      `<circle r="5" fill="#FFF3E0"/>`,
    pizza: c => `<circle r="42" fill="#F3D9A4" ${cont}/><circle r="34" fill="${c || '#F2B25C'}"/>` +
      [[-16, -12], [14, -18], [0, 14], [20, 10], [-22, 16]].map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="8" fill="${PALETA.vermelho}" stroke="${INK}" stroke-width="3"/>`).join('') +
      `<path d="M0 0 V-42 M0 0 H42" stroke="${INK}" stroke-width="3.5" opacity=".5"/>`,
    panela: c => `<path d="M-40 -4 H40 L33 38 Q32 44 24 44 H-24 Q-32 44 -33 38Z" fill="${c || PALETA.tinta}" ${cont}/><rect x="-45" y="-14" width="90" height="12" rx="6" fill="${PALETA.cinza}" ${cont}/>` +
      `<path d="M-16 -26 C-22 -36 -10 -40 -16 -50 M12 -26 C6 -36 18 -40 12 -50" fill="none" stroke="${PALETA.pessego}" stroke-width="5" stroke-linecap="round"/>`,
    prato: c => `<ellipse cy="6" rx="44" ry="30" fill="#fff" ${cont}/><ellipse cy="4" rx="30" ry="19" fill="${c || PALETA.menta}" opacity=".65"/>` +
      `<circle cx="-10" cy="0" r="9" fill="${PALETA.pessego}" ${cont}/><circle cx="12" cy="6" r="8" fill="${PALETA.verde}" ${cont}/>`,
    copo: c => `<path d="M-26 -40 H26 L20 42 H-20Z" fill="#DFF3FB" ${cont}/><path d="M-23 -12 H23 L20 42 H-20Z" fill="${c || PALETA.azul}" opacity=".75"/><path d="M8 -40 L20 -56" stroke="${PALETA.vermelho}" stroke-width="7" stroke-linecap="round"/>`,
    escova: c => `<rect x="-8" y="-6" width="16" height="50" rx="8" fill="${c || PALETA.violeta}" ${cont}/><rect x="-11" y="-44" width="22" height="40" rx="9" fill="#fff" ${cont}/>` +
      [-34, -24, -14].map(y => `<path d="M-6 ${y} H6" stroke="${PALETA.azul}" stroke-width="5" stroke-linecap="round"/>`).join(''),
    planta: c => `<path d="M0 30 V-8" stroke="${PALETA.verde}" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M0 10 C-28 10 -38 -8 -36 -28 C-14 -26 0 -10 0 10Z" fill="${c || PALETA.verde}" ${cont}/>` +
      `<path d="M0 -4 C28 -4 38 -22 36 -42 C14 -40 0 -24 0 -4Z" fill="${PALETA.menta}" ${cont}/>` +
      `<path d="M-24 30 H24 L18 48 H-18Z" fill="${PALETA.pessego}" ${cont}/>`,
    flor: c => [0, 72, 144, 216, 288].map(a => { const r = a * Math.PI / 180;
        return `<ellipse cx="${(22 * Math.sin(r)).toFixed(1)}" cy="${(-22 * Math.cos(r) - 8).toFixed(1)}" rx="15" ry="19" fill="${c || PALETA.rosa}" ${cont} transform="rotate(${a} ${(22 * Math.sin(r)).toFixed(1)} ${(-22 * Math.cos(r) - 8).toFixed(1)})"/>`; }).join('') +
      `<circle cy="-8" r="14" fill="${PALETA.amarelo}" ${cont}/><path d="M0 8 V46 M0 30 C-16 30 -24 20 -24 10 C-12 10 -2 18 0 30Z" fill="none" stroke="${PALETA.verde}" stroke-width="6" stroke-linecap="round"/>`,
    sol: c => [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const r = a * Math.PI / 180;
        return `<path d="M${(34 * Math.sin(r)).toFixed(1)} ${(-34 * Math.cos(r)).toFixed(1)} L${(46 * Math.sin(r)).toFixed(1)} ${(-46 * Math.cos(r)).toFixed(1)}" stroke="${PALETA.pessego}" stroke-width="7" stroke-linecap="round"/>`; }).join('') +
      `<circle r="30" fill="${c || PALETA.amarelo}" ${cont}/><circle cx="-10" cy="-4" r="3.5" fill="${INK}"/><circle cx="10" cy="-4" r="3.5" fill="${INK}"/><path d="M-9 8 Q0 15 9 8" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    nuvem: c => `<path d="M-38 26 a18 16 0 0 1 2 -32 a24 22 0 0 1 44 -6 a18 16 0 0 1 30 12 a15 14 0 0 1 -8 26Z" fill="${c || '#fff'}" ${cont}/>`,
    casa: c => `<path d="M-46 -8 L0 -44 L46 -8" fill="none" stroke="${c || PALETA.vermelho}" stroke-width="11" stroke-linecap="round"/>` +
      `<rect x="-34" y="-6" width="68" height="50" fill="#fff" ${cont}/><rect x="-11" y="12" width="22" height="32" fill="${PALETA.violeta}" ${cont}/>` +
      `<rect x="-28" y="4" width="14" height="14" fill="#BFE3F2" ${cont}/><rect x="15" y="4" width="14" height="14" fill="#BFE3F2" ${cont}/>`,
    celular: c => `<rect x="-22" y="-44" width="44" height="88" rx="11" fill="${INK}" ${cont}/><rect x="-16" y="-34" width="32" height="60" rx="5" fill="${c || '#BFE3F2'}"/><circle cy="35" r="4.5" fill="#fff"/>`,
    computador: c => `<rect x="-44" y="-34" width="88" height="60" rx="9" fill="${INK}" ${cont}/>` + T(0, 8, '</>', 27, c || PALETA.amarelo, 800) +
      `<path d="M-18 44 H18 M0 26 V44" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
    documento: c => `<rect x="-32" y="-44" width="64" height="88" rx="9" fill="#fff" ${cont}/><circle cx="-14" cy="-20" r="11" fill="${PALETA.amarelo}" ${cont}/>` +
      `<path d="M4 -27 H24 M4 -15 H24 M-22 4 H22 M-22 17 H12" stroke="${PALETA.cinza}" stroke-width="6" stroke-linecap="round"/><rect x="-22" y="28" width="44" height="8" rx="4" fill="${c || PALETA.vermelho}"/>`,
    dinheiro: c => `<rect x="-46" y="-26" width="92" height="54" rx="11" fill="${c || PALETA.verde}" ${cont}/><circle cy="1" r="17" fill="#fff" opacity=".94"/>` + T(0, 9, 'R$', 17, PALETA.verde, 800),
    relogio: c => `<circle r="40" fill="#fff" ${cont}/><path d="M0 0 V-25 M0 0 L17 10" stroke="${c || PALETA.vermelho}" stroke-width="6" stroke-linecap="round"/><circle r="4.5" fill="${INK}"/>`,
    escudo: c => `<path d="M0 -44 L36 -30 V4 C36 28 20 40 0 47 C-20 40 -36 28 -36 4 V-30Z" fill="${c || PALETA.verde}" ${cont}/><path d="M-17 0 L-5 13 L20 -15" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
    lampada: c => `<circle cy="-12" r="30" fill="${c || '#FFE9A8'}" ${cont}/><path d="M-17 -22 L17 2 M17 -22 L-17 2" stroke="${PALETA.pessego}" stroke-width="4.5"/><path d="M-11 16 H11 M-9 26 H9 M-6 36 H6" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    ferramenta: c => `<path d="M18 -42 a18 18 0 1 0 14 27 L-20 42 a10 10 0 0 1 -14 -14 L14 -10 a18 18 0 0 0 4 -32Z" fill="${c || PALETA.cinza}" ${cont}/>`,
    mochila: c => `<rect x="-32" y="-32" width="64" height="74" rx="19" fill="${c || PALETA.vermelho}" ${cont}/><rect x="-19" y="4" width="38" height="29" rx="11" fill="#fff" opacity=".9" ${cont}/><path d="M-14 -32 a14 12 0 0 1 28 0" fill="none" ${cont}/>`,
    globo: c => `<circle r="40" fill="#BFE3F2" ${cont}/><path d="M-40 0 H40 M0 -40 C18 -20 18 20 0 40 C-18 20 -18 -20 0 -40" fill="none" stroke="${c || PALETA.verde}" stroke-width="4.5"/>`,
    musica: c => `<path d="M-10 26 V-34 L32 -44 V18" fill="none" stroke="${c || PALETA.violeta}" stroke-width="7" stroke-linecap="round"/>` +
      `<ellipse cx="-22" cy="30" rx="15" ry="11" fill="${PALETA.vermelho}" ${cont} transform="rotate(-18 -22 30)"/>` +
      `<ellipse cx="20" cy="22" rx="15" ry="11" fill="${PALETA.verde}" ${cont} transform="rotate(-18 20 22)"/>`,
    pincel: c => `<path d="M28 -44 L-10 14" stroke="${PALETA.marrom}" stroke-width="11" stroke-linecap="round"/><path d="M-10 14 C-24 26 -29 38 -27 48 C-15 46 -3 36 2 24Z" fill="${c || PALETA.violeta}" ${cont}/><circle cx="-34" cy="36" r="8" fill="${PALETA.vermelho}" ${cont}/>`,
    chave: c => `<circle cx="-19" cy="-17" r="19" fill="none" stroke="${c || PALETA.amarelo}" stroke-width="10"/><path d="M-5 -3 L36 38 M21 23 L35 13 M31 33 L43 23" stroke="${c || PALETA.amarelo}" stroke-width="10" stroke-linecap="round"/>`,
    caixa: c => `<path d="M-42 -14 L0 -34 L42 -14 V32 L0 47 L-42 32Z" fill="${c || '#E8C48A'}" ${cont}/><path d="M-42 -14 L0 3 L42 -14 M0 3 V47" fill="none" ${cont}/>`,
    estrela: c => `<path d="M0 -45 L13 -14 L46 -12 L20 8 L29 42 L0 22 L-29 42 L-20 8 L-46 -12 L-13 -14Z" fill="${c || PALETA.amarelo}" ${cont}/>`,
    coracao: c => `<path d="M0 40 C-52 8 -42 -38 -17 -38 C-5 -38 0 -28 0 -20 C0 -28 5 -38 17 -38 C42 -38 52 8 0 40Z" fill="${c || PALETA.vermelho}" ${cont}/>`,
    lupa: c => `<circle cx="-10" cy="-12" r="30" fill="#DFF3FB" opacity=".8" ${cont}/><path d="M12 10 L40 40" stroke="${c || PALETA.violeta}" stroke-width="13" stroke-linecap="round"/><path d="M-26 -24 a20 20 0 0 1 12 -10" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
    tesoura: c => `<circle cx="-24" cy="30" r="12" fill="none" stroke="${c || PALETA.vermelho}" stroke-width="7"/><circle cx="16" cy="34" r="12" fill="none" stroke="${c || PALETA.vermelho}" stroke-width="7"/><path d="M-16 20 L28 -42 M10 24 L-30 -38" stroke="${PALETA.cinza}" stroke-width="7" stroke-linecap="round"/><circle cx="-2" cy="-4" r="4.5" fill="${INK}"/>`,
    regua: c => `<g transform="rotate(-18)"><rect x="-48" y="-14" width="96" height="28" rx="6" fill="${c || PALETA.amarelo}" ${cont}/>` +
      [-36, -18, 0, 18, 36].map(x => `<path d="M${x} -14 V${x === 0 ? 2 : -2}" stroke="${INK}" stroke-width="3.5"/>`).join('') + '</g>',
    calculadora: c => `<rect x="-30" y="-44" width="60" height="88" rx="10" fill="${c || PALETA.tinta}" ${cont}/><rect x="-20" y="-34" width="40" height="20" rx="5" fill="${PALETA.menta}"/>` +
      [-18, 0, 18].map(x => [-2, 14, 30].map(y => `<circle cx="${x}" cy="${y}" r="6" fill="#fff"/>`).join('')).join(''),
    mapa: c => `<path d="M-44 -34 L-15 -44 L15 -34 L44 -44 V36 L15 46 L-15 36 L-44 46Z" fill="${c || '#FFF3D6'}" ${cont}/>` +
      `<path d="M-15 -44 V36 M15 -34 V46" stroke="${INK}" stroke-width="3" opacity=".4"/>` +
      `<path d="M-32 28 C-14 8 8 22 26 -18" fill="none" stroke="${PALETA.vermelho}" stroke-width="5" stroke-dasharray="2 9" stroke-linecap="round"/>` +
      `<circle cx="28" cy="-22" r="8" fill="${PALETA.violeta}" ${cont}/>`,
    onibus: c => `<rect x="-46" y="-34" width="92" height="62" rx="13" fill="${c || PALETA.amarelo}" ${cont}/>` +
      `<rect x="-38" y="-26" width="76" height="24" rx="6" fill="#BFE3F2" ${cont}/><path d="M-13 -26 V-2 M13 -26 V-2" stroke="${INK}" stroke-width="4"/>` +
      `<circle cx="-27" cy="32" r="11" fill="${INK}"/><circle cx="27" cy="32" r="11" fill="${INK}"/><circle cx="-36" cy="14" r="5" fill="#fff"/><circle cx="36" cy="14" r="5" fill="#fff"/>`,
    pao: c => `<path d="M-42 18 C-48 -16 -24 -34 0 -34 C24 -34 48 -16 42 18 Q42 30 30 30 H-30 Q-42 30 -42 18Z" fill="${c || '#E8B06A'}" ${cont}/>` +
      `<path d="M-24 -18 Q-16 -10 -8 -18 M2 -22 Q10 -14 18 -22" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".45"/>`,
    ovo: c => `<ellipse cy="2" rx="30" ry="40" fill="${c || '#fff'}" ${cont}/><circle cy="8" r="15" fill="${PALETA.amarelo}" ${cont}/>`,
    peixe: c => `<path d="M-44 0 Q-10 -34 24 -12 L44 -30 V30 L24 12 Q-10 34 -44 0Z" fill="${c || PALETA.azul}" ${cont}/><circle cx="-24" cy="-6" r="4.5" fill="${INK}"/><path d="M-6 -20 Q4 0 -6 20" fill="none" stroke="#fff" stroke-width="5"/>`,
    passaro: c => `<ellipse cx="-4" cy="8" rx="34" ry="27" fill="${c || PALETA.azul}" ${cont}/><circle cx="24" cy="-16" r="18" fill="${c || PALETA.azul}" ${cont}/>` +
      `<path d="M40 -18 L56 -12 L40 -6Z" fill="${PALETA.pessego}" ${cont}/><circle cx="28" cy="-20" r="3.5" fill="${INK}"/>` +
      `<path d="M-18 2 Q2 -12 16 4 Q0 20 -18 2Z" fill="${PALETA.menta}" ${cont}/><path d="M-6 34 V46 M8 34 V46" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    frasco: c => `<path d="M-10 -44 H10 V-18 L30 26 Q34 42 18 42 H-18 Q-34 42 -30 26 L-10 -18Z" fill="#DFF3FB" ${cont}/>` +
      `<path d="M-22 12 H22 L30 26 Q34 42 18 42 H-18 Q-34 42 -30 26Z" fill="${c || PALETA.menta}"/>` +
      `<circle cx="-8" cy="26" r="5" fill="#fff" opacity=".85"/><circle cx="9" cy="20" r="4" fill="#fff" opacity=".85"/>`,
  };

  /* ---------- elementos educacionais ---------- */
  const EDUCACIONAIS = {
    cartao: el => {
      const cor = CORES[el.cor] || PALETA.lavanda;
      const claro = [PALETA.menta, PALETA.pessego, PALETA.lavanda, PALETA.amarelo, PALETA.rosa, PALETA.azul].includes(cor);
      return `<rect x="-42" y="-42" width="84" height="84" rx="16" fill="${cor}" ${cont}/>` +
        T(0, 17, textoSeguro(el.texto, 4) || '?', (el.texto || '').length > 2 ? 34 : 52, claro ? INK : '#fff', 800);
    },
    silaba: el => {
      const texto = textoSeguro(el.texto, 10) || 'BA';
      const cor = CORES[el.cor] || PALETA.menta;
      const claro = [PALETA.menta, PALETA.pessego, PALETA.lavanda, PALETA.amarelo, PALETA.rosa, PALETA.azul].includes(cor);
      const largura = Math.max(104, texto.length * 24 + 36);
      const fonte = texto.length <= 3 ? 36 : texto.length <= 5 ? 30 : texto.length <= 7 ? 25 : 21;
      return `<rect x="${-largura / 2}" y="-34" width="${largura}" height="68" rx="34" fill="${cor}" ${cont}/>` +
        T(0, 13, texto, fonte, claro ? INK : '#fff', 800);
    },
    quadro: el => `<rect x="-56" y="-42" width="112" height="76" rx="12" fill="#fff" ${cont}/>` +
      quebrarLinhas(textoSeguro(el.texto, 60), 14, 3).map((l, i) => T(0, -14 + i * 24, l, 17, INK, 700)).join('') +
      `<path d="M-40 34 L-48 50 M40 34 L48 50" stroke="${PALETA.marrom}" stroke-width="7" stroke-linecap="round"/>`,
    fracao: el => {
      const partes = inteiro(el.partes, 2, 8, 2), destacadas = inteiro(el.destacadas, 0, partes, 1);
      let fatias = '';
      for (let i = 0; i < partes; i++) {
        const a1 = (i / partes) * Math.PI * 2 - Math.PI / 2, a2 = ((i + 1) / partes) * Math.PI * 2 - Math.PI / 2;
        fatias += `<path d="M0 0 L${(44 * Math.cos(a1)).toFixed(1)} ${(44 * Math.sin(a1)).toFixed(1)} A44 44 0 0 1 ${(44 * Math.cos(a2)).toFixed(1)} ${(44 * Math.sin(a2)).toFixed(1)}Z" fill="${i < destacadas ? (CORES[el.cor] || PALETA.violeta) : PALETA.marfim}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
      }
      return fatias + (el.texto ? T(0, 66, textoSeguro(el.texto, 8), 22, INK, 800) : '');
    },
    'reta-numerica': el => {
      const de = inteiro(el.de, 0, 20, 0), ate = Math.max(de + 1, inteiro(el.ate, 1, 20, 5));
      const destaque = inteiro(el.destaque, de, ate, de);
      let s = `<path d="M-58 0 H58" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><polygon points="58,0 44,-8 44,8" fill="${INK}"/>`;
      for (let n = de; n <= ate; n++) {
        const x = -52 + (n - de) / (ate - de) * 100;
        s += `<path d="M${x.toFixed(1)} -9 V9" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
          (n === destaque ? `<circle cx="${x.toFixed(1)}" cy="-26" r="15" fill="${PALETA.violeta}" ${cont}/>` + T(x, -19, String(n), 17, '#fff', 800)
            : T(x, 32, String(n), 16, INK, 700));
      }
      return s;
    },
    'grafico-barras': el => {
      const valores = (Array.isArray(el.valores) ? el.valores : [2, 4, 3]).slice(0, 6)
        .map(v => num(v, 0, 10, 1));
      const max = Math.max(...valores, 1), cores = [PALETA.violeta, PALETA.menta, PALETA.pessego, PALETA.azul, PALETA.rosa, PALETA.amarelo];
      let s = `<path d="M-56 44 V-46 M-56 44 H58" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
      valores.forEach((v, i) => {
        const w = Math.min(24, 100 / valores.length - 6), x = -48 + i * (104 / valores.length);
        const h = 8 + (v / max) * 72;
        s += `<rect x="${x.toFixed(1)}" y="${(44 - h).toFixed(1)}" width="${w}" height="${h.toFixed(1)}" rx="5" fill="${cores[i % cores.length]}" ${cont}/>` +
          T(x + w / 2, 44 - h - 8, String(v), 15, INK, 800);
      });
      return s;
    },
    seta: el => {
      const rot = { direita: 0, esquerda: 180, cima: -90, baixo: 90 }[el.direcao] || 0;
      return `<g transform="rotate(${rot})"><path d="M-44 0 Q0 -18 36 0" fill="none" stroke="${CORES[el.cor] || PALETA.pessego}" stroke-width="9" stroke-linecap="round"/>` +
        `<polygon points="50,0 30,-13 30,13" fill="${CORES[el.cor] || PALETA.pessego}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
    },
    balao: el => `<rect x="-62" y="-30" width="124" height="52" rx="26" fill="#fff" ${cont}/>` +
      quebrarLinhas(textoSeguro(el.texto, 40), 15, 2).map((l, i) => T(0, -2 + i * 20, l, 16, INK, 650)).join(''),
    check: el => `<circle r="38" fill="${CORES[el.cor] || PALETA.verde}" ${cont}/><path d="M-18 0 L-5 14 L20 -15" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
    xis: el => `<circle r="38" fill="${CORES[el.cor] || PALETA.vermelho}" ${cont}/><path d="M-15 -15 L15 15 M15 -15 L-15 15" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`,
    interrogacao: el => T(0, 30, '?', 84, CORES[el.cor] || PALETA.violeta, 800),
    exclamacao: el => T(0, 30, '!', 84, CORES[el.cor] || PALETA.pessego, 800),
    simbolo: el => T(0, 26, ['+', '-', '=', '×', '÷', '/'].includes(el.texto) ? el.texto : '+', 76, CORES[el.cor] || INK, 800),
  };

  /* ================================================================
     CENÁRIOS — fundo marfim limpo: só linha do chão e, no máximo,
     um elemento leve no canto. Nada de cenário pesado poluindo.
     ================================================================ */
  function cenarioBase(extra) {
    return `<rect width="640" height="420" fill="${PALETA.marfim}"/>` +
      `<path d="M36 358 H604" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" opacity=".22"/>` + (extra || '');
  }
  const janelaLeve = (x, y) => `<g transform="translate(${x} ${y})" opacity=".55"><rect x="-38" y="-44" width="76" height="88" rx="10" fill="#fff" stroke="${INK}" stroke-width="3.5"/><path d="M0 -44 V44 M-38 0 H38" stroke="${PALETA.lavanda}" stroke-width="5"/></g>`;
  const CENARIOS = {
    padrao: () => cenarioBase(),
    estudo: () => cenarioBase(janelaLeve(562, 96)),
    escola: () => cenarioBase(`<g opacity=".5"><rect x="486" y="52" width="118" height="82" rx="12" fill="#fff" stroke="${INK}" stroke-width="3.5"/><path d="M506 82 H584 M506 106 H558" stroke="${PALETA.lavanda}" stroke-width="6" stroke-linecap="round"/></g>`),
    lavanderia: () => cenarioBase(`<path d="M452 62 Q532 76 612 58" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" opacity=".4"/>`),
    casa: () => cenarioBase(janelaLeve(562, 96)),
    cozinha: () => cenarioBase(janelaLeve(562, 96)),
    banheiro: () => cenarioBase(`<ellipse cx="560" cy="104" rx="40" ry="54" fill="#fff" stroke="${INK}" stroke-width="3.5" opacity=".55"/>`),
    natureza: () => cenarioBase(`<g transform="translate(566 82) scale(.62)" opacity=".8">${OBJETOS.sol()}</g>`),
    rua: () => cenarioBase(`<path d="M36 386 H604" stroke="${INK}" stroke-width="5" stroke-dasharray="30 24" stroke-linecap="round" opacity=".25"/>`),
    laboratorio: () => cenarioBase(`<g transform="translate(568 96) scale(.62)" opacity=".8">${OBJETOS.frasco(PALETA.menta)}</g>`),
    biblioteca: () => cenarioBase(`<g opacity=".65">${[0, 1, 2].map(i =>
      `<rect x="${528 + i * 28}" y="62" width="21" height="62" rx="4" fill="${[PALETA.lavanda, PALETA.menta, PALETA.pessego][i]}" stroke="${INK}" stroke-width="3.5"/>`).join('')}</g>`),
    quadra: () => cenarioBase(`<circle cx="520" cy="358" r="62" fill="none" stroke="${INK}" stroke-width="3.5" opacity=".2"/>`),
  };

  /* ================================================================
     COMPOSITOR DE CENAS — JSON validado, sem código arbitrário.
     Esquema:
     { titulo, contexto?, fallback?, motivo?,
       etapas: [ { titulo, texto, simples?, balao?, cenario,
                   axi: {expressao, pose, posicao?, escala?},
                   elementos: [ {tipo, posicao?, x?, y?, escala?,
                                 rotacao?, cor?, texto?, quantidade?,
                                 partes?, destacadas?, valores?,
                                 de?, ate?, destaque?, direcao?,
                                 opcional?} ],
                   labels: [..] } ],
       outros: [ cenaAlternativa, ... ] }
     ================================================================ */
  const POSICOES = { esquerda: [118, 218], centro: [408, 222], direita: [478, 218],
    cima: [420, 118], baixo: [448, 300], fundo: [540, 128], maos: [196, 268] };
  const CHAVES_CENA = ['titulo', 'contexto', 'etapas', 'outros', 'fallback', 'motivo'];
  const CHAVES_ETAPA = ['titulo', 'texto', 'simples', 'balao', 'cenario', 'axi', 'elementos', 'labels'];
  const CHAVES_ELEMENTO = ['tipo', 'posicao', 'x', 'y', 'escala', 'rotacao', 'cor', 'texto',
    'quantidade', 'partes', 'destacadas', 'valores', 'de', 'ate', 'destaque', 'direcao', 'opcional'];
  const CHAVES_AXI = ['expressao', 'pose', 'posicao', 'x', 'y', 'escala', 'animacao'];
  const ANIMACOES = ['nenhuma', 'flutuar', 'aceno', 'bolhas', 'brilho', 'pulo-suave'];
  const TIPOS_ELEMENTO = [...Object.keys(OBJETOS), ...Object.keys(EDUCACIONAIS)];

  function chavesProibidas(obj, permitidas, onde, erros) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) { erros.push(onde + ': esperado objeto'); return true; }
    for (const k of Object.keys(obj)) {
      if (!permitidas.includes(k)) erros.push(onde + ': chave não permitida "' + corta(k, 30) + '"');
    }
    return false;
  }
  function validarElemento(el, onde, erros, faltando) {
    if (chavesProibidas(el, CHAVES_ELEMENTO, onde, erros)) return null;
    if (!TIPOS_ELEMENTO.includes(el.tipo)) {
      faltando.push(String(el.tipo || '(sem tipo)').slice(0, 40));
      erros.push(onde + ': componente desconhecido "' + corta(el.tipo, 40) + '"');
      return null;
    }
    const out = { tipo: el.tipo };
    if (el.posicao != null) {
      if (!POSICOES[el.posicao]) erros.push(onde + ': posição desconhecida');
      else out.posicao = el.posicao;
    }
    if (el.x != null) out.x = num(el.x, 64, 576, 408);
    if (el.y != null) out.y = num(el.y, 64, 356, 222);
    if (el.escala != null) out.escala = num(el.escala, 0.35, 1.6, 1);
    if (el.rotacao != null) out.rotacao = num(el.rotacao, -35, 35, 0);
    if (el.cor != null) {
      if (!CORES[el.cor]) erros.push(onde + ': cor fora da paleta');
      else out.cor = el.cor;
    }
    if (el.texto != null) out.texto = textoSeguro(el.texto, 70);
    if (el.quantidade != null) out.quantidade = inteiro(el.quantidade, 1, 10, 1);
    if (el.partes != null) out.partes = inteiro(el.partes, 2, 8, 2);
    if (el.destacadas != null) out.destacadas = inteiro(el.destacadas, 0, 8, 1);
    if (el.valores != null) {
      if (!Array.isArray(el.valores) || el.valores.length > 6) erros.push(onde + ': valores deve ser lista de até 6 números');
      else out.valores = el.valores.map(v => num(v, 0, 10, 1));
    }
    for (const k of ['de', 'ate', 'destaque']) if (el[k] != null) out[k] = inteiro(el[k], 0, 20, 0);
    if (el.direcao != null) {
      if (!['direita', 'esquerda', 'cima', 'baixo'].includes(el.direcao)) erros.push(onde + ': direção desconhecida');
      else out.direcao = el.direcao;
    }
    if (el.opcional != null) out.opcional = !!el.opcional;
    return out;
  }
  function validarEtapa(et, onde, erros, faltando) {
    if (chavesProibidas(et, CHAVES_ETAPA, onde, erros)) return null;
    const out = {
      titulo: textoSeguro(et.titulo, 90) || 'Etapa',
      texto: textoSeguro(et.texto, 300),
      cenario: CENARIOS[et.cenario] ? et.cenario : 'padrao',
      axi: { expressao: 'neutra', pose: 'neutra' },
      elementos: [], labels: [],
    };
    if (et.cenario != null && !CENARIOS[et.cenario]) {
      faltando.push('cenário:' + String(et.cenario).slice(0, 30));
      erros.push(onde + ': cenário desconhecido "' + corta(et.cenario, 30) + '"');
    }
    if (et.simples != null) out.simples = textoSeguro(et.simples, 200);
    if (et.balao != null) out.balao = textoSeguro(et.balao, 90);
    if (et.axi != null && !chavesProibidas(et.axi, CHAVES_AXI, onde + '.axi', erros)) {
      const a = et.axi;
      if (a.expressao != null) {
        if (!EXPRESSOES[a.expressao]) { faltando.push('expressão:' + String(a.expressao).slice(0, 30)); erros.push(onde + '.axi: expressão desconhecida'); }
        else out.axi.expressao = a.expressao;
      }
      if (a.pose != null) {
        if (!POSES[a.pose]) { faltando.push('pose:' + String(a.pose).slice(0, 30)); erros.push(onde + '.axi: pose desconhecida'); }
        else out.axi.pose = a.pose;
      }
      if (a.posicao != null) {
        if (!['esquerda', 'centro', 'direita'].includes(a.posicao)) erros.push(onde + '.axi: posição desconhecida');
        else out.axi.posicao = a.posicao;
      }
      if (a.x != null) out.axi.x = num(a.x, 92, 548, 172);
      if (a.y != null) out.axi.y = num(a.y, 240, 372, 356);
      if (a.escala != null) out.axi.escala = num(a.escala, 0.6, 1.2, 1);
      if (a.animacao != null) {
        if (!ANIMACOES.includes(a.animacao)) erros.push(onde + '.axi: animação desconhecida');
        else out.axi.animacao = a.animacao;
      }
    }
    if (et.elementos != null) {
      if (!Array.isArray(et.elementos)) erros.push(onde + ': elementos deve ser lista');
      else {
        if (et.elementos.length > 8) erros.push(onde + ': no máximo 8 elementos por etapa');
        et.elementos.slice(0, 8).forEach((el, i) => {
          const v = validarElemento(el, onde + '.elementos[' + i + ']', erros, faltando);
          if (v) out.elementos.push(v);
        });
      }
    }
    if (et.labels != null) {
      if (!Array.isArray(et.labels)) erros.push(onde + ': labels deve ser lista');
      else out.labels = et.labels.slice(0, 5).map(l => textoSeguro(l, 22)).filter(Boolean);
    }
    return out;
  }
  function validarCena(cena, profundidade) {
    const erros = [], faltando = [];
    profundidade = profundidade || 0;
    if (chavesProibidas(cena, CHAVES_CENA, 'cena', erros))
      return { ok: false, erros, faltando, cena: null };
    const out = { titulo: textoSeguro(cena.titulo, 90) || 'Exemplo ilustrado', etapas: [], outros: [] };
    if (cena.contexto != null) out.contexto = textoSeguro(cena.contexto, 40);
    if (cena.fallback != null) out.fallback = !!cena.fallback;
    if (cena.motivo != null) out.motivo = textoSeguro(cena.motivo, 220);
    if (!Array.isArray(cena.etapas) || !cena.etapas.length) erros.push('cena: etapas deve ser lista com pelo menos 1 etapa');
    else {
      if (cena.etapas.length > 12) erros.push('cena: no máximo 12 etapas');
      cena.etapas.slice(0, 12).forEach((et, i) => {
        const v = validarEtapa(et, 'etapas[' + i + ']', erros, faltando);
        if (v) out.etapas.push(v);
      });
    }
    if (cena.outros != null) {
      if (!Array.isArray(cena.outros) || cena.outros.length > 3) erros.push('cena: outros deve ser lista de até 3 cenas');
      else if (profundidade < 1) cena.outros.slice(0, 3).forEach((o, i) => {
        const v = validarCena(o, profundidade + 1);
        erros.push(...v.erros.map(e => 'outros[' + i + '].' + e));
        faltando.push(...v.faltando);
        if (v.cena) out.outros.push(v.cena);
      });
    }
    return { ok: erros.length === 0 && out.etapas.length > 0, erros, faltando, cena: out.etapas.length ? out : null };
  }

  function desenharElemento(el, axiPos) {
    const qtd = el.quantidade || 1;
    let [bx, by] = POSICOES[el.posicao || 'centro'] || POSICOES.centro;
    if (el.posicao === 'maos' && axiPos) { bx = axiPos[0] + 24; by = axiPos[1] - 86; }
    if (el.x != null) bx = el.x;
    if (el.y != null) by = el.y;
    const escala = el.escala || 1.12;
    const desenhaUm = (dx, dy, s) => {
      const inner = OBJETOS[el.tipo] ? OBJETOS[el.tipo](CORES[el.cor])
        : EDUCACIONAIS[el.tipo](el);
      const anim = el.tipo === 'bolhas' ? ' class="axjv-anim-bolhas"' : '';
      return `<g transform="translate(${(bx + dx).toFixed(1)} ${(by + dy).toFixed(1)}) rotate(${el.rotacao || 0}) scale(${(escala * s).toFixed(3)})"><g${anim}>${inner}</g></g>`;
    };
    if (qtd === 1) return desenhaUm(0, 0, 1);
    /* grade de repetições (ex.: 5 maçãs) */
    const porLinha = Math.ceil(Math.sqrt(qtd * 1.6));
    const passo = 92 * Math.min(1, 3.2 / porLinha);
    let s = '';
    for (let i = 0; i < qtd; i++) {
      const col = i % porLinha, lin = Math.floor(i / porLinha);
      const naLinha = Math.min(porLinha, qtd - lin * porLinha);
      s += desenhaUm((col - (naLinha - 1) / 2) * passo, (lin - (Math.ceil(qtd / porLinha) - 1) / 2) * passo * 0.92,
        Math.min(1, 3.2 / porLinha));
    }
    return s;
  }

  function comporCena(cenaBruta, indiceEtapa, opcoes) {
    const o = opcoes || {};
    const v = validarCena(cenaBruta);
    if (!v.cena || v.faltando.length) {
      const motivo = v.faltando.length
        ? 'Falta componente no desenho: ' + v.faltando.join(', ') + '.'
        : 'Não consegui montar este desenho com segurança.';
      return `<svg viewBox="0 0 640 420" role="img" aria-label="${esc(motivo)}" xmlns="http://www.w3.org/2000/svg" class="axjv-svg">` +
        `<title>Desenho indisponível</title>${CENARIOS.padrao()}` +
        axi(172, 356, { expressao: 'duvida', pose: 'pensando' }) +
        `<g transform="translate(430 180)">${EDUCACIONAIS.interrogacao({})}</g>` + T(430, 262, 'Ainda não tenho esse desenho pronto.', 18, INK, 700) +
        T(420, 300, corta(motivo, 52), 17, INK, 600) + '</svg>';
    }
    const cena = v.cena;
    const idx = inteiro(indiceEtapa, 0, cena.etapas.length - 1, 0);
    const et = cena.etapas[idx];
    const axiX = et.axi.x != null ? et.axi.x
      : et.axi.posicao === 'centro' ? 320 : et.axi.posicao === 'direita' ? 478 : 172;
    const axiY = et.axi.y != null ? et.axi.y : 356;
    const visiveis = et.elementos.filter(el => !(o.simples && el.opcional));
    const elementosAtras = visiveis.filter(el => el.posicao !== 'maos')
      .map(el => desenharElemento(el, [axiX, axiY])).join('');
    const elementosFrente = visiveis.filter(el => el.posicao === 'maos')
      .map(el => desenharElemento(el, [axiX, axiY])).join('');
    let chips = '', cx = 640;
    const labels = o.simples ? et.labels.slice(0, 2) : et.labels;
    const larguras = labels.map(l => Math.min(190, 34 + l.length * 8.6));
    cx = 640 - larguras.reduce((a, b) => a + b + 10, 0) - 6;
    labels.forEach((l, i) => {
      chips += `<rect x="${cx.toFixed(0)}" y="376" width="${larguras[i].toFixed(0)}" height="34" rx="17" fill="${PALETA.lavanda}"/>` +
        T(cx + larguras[i] / 2, 398, l, 16, PALETA.violeta, 700);
      cx += larguras[i] + 10;
    });
    const balao = et.balao
      ? `<rect x="28" y="26" width="${Math.min(300, 36 + et.balao.length * 9)}" height="38" rx="19" fill="${PALETA.lavanda}"/>` +
        T(28 + Math.min(300, 36 + et.balao.length * 9) / 2, 51, corta(et.balao, 30), 17, PALETA.violeta, 700) : '';
    const alt = o.alt || `Etapa ${idx + 1} de ${cena.etapas.length}: ${et.titulo}. ${et.texto}`;
    return `<svg viewBox="0 0 640 420" role="img" aria-label="${esc(corta(alt, 320))}" xmlns="http://www.w3.org/2000/svg" class="axjv-svg">` +
      `<title>${esc(cena.titulo)} — etapa ${idx + 1} de ${cena.etapas.length}: ${esc(et.titulo)}</title>` +
      CENARIOS[et.cenario]() + elementosAtras +
      axi(axiX, axiY, { expressao: et.axi.expressao, pose: et.axi.pose,
        escala: et.axi.escala || 1.15, animacao: o.animacao === false ? 'nenhuma' : et.axi.animacao }) +
      elementosFrente + balao + chips +
      `<circle cx="596" cy="40" r="25" fill="${PALETA.violeta}" ${cont}/>` +
      T(596, 48, (idx + 1) + '/' + cena.etapas.length, 17, '#fff', 800) +
      '</svg>';
  }

  /* ================================================================
     DEMONSTRAÇÕES REAIS — cenas preparadas, etapa por etapa.
     ================================================================ */
  const DEMOS = {
    'lavar-camiseta': {
      titulo: 'Lavar uma camiseta na mão', contexto: 'mae',
      etapas: [
        { titulo: 'Olha a camiseta primeiro', texto: 'Separa a camiseta e olha a etiqueta: ela diz se pode lavar na água e com sabão comum.', simples: 'Pega a camiseta e olha a etiqueta.', cenario: 'lavanderia',
          axi: { expressao: 'curiosidade', pose: 'segurando' },
          elementos: [{ tipo: 'camiseta', x: 432, y: 212, escala: 1.4 }],
          labels: ['etiqueta', 'separar'] },
        { titulo: 'Enche a bacia de água', texto: 'Coloca água na bacia até cobrir a camiseta. Água fria ou morna serve pra maioria das peças.', simples: 'Põe água na bacia.', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'torneira', x: 420, y: 150, escala: 1.05 }, { tipo: 'bacia', x: 430, y: 292, escala: 1.35 }],
          labels: ['bacia', 'água'] },
        { titulo: 'Põe um pouco de sabão', texto: 'Um pouco de sabão basta: espuma demais demora pra sair no enxágue. Mistura com a mão.', simples: 'Um pouquinho de sabão.', cenario: 'lavanderia',
          axi: { expressao: 'alegria', pose: 'lavando', posicao: 'centro', escala: 1.12 },
          elementos: [{ tipo: 'sabao', x: 452, y: 216, escala: 1.1 }],
          labels: ['sabão', 'espuma'] },
        { titulo: 'Esfrega com calma', texto: 'Mergulha a camiseta e esfrega o tecido nele mesmo, principalmente axila, gola e mancha. Sem força exagerada pra não esticar.', simples: 'Esfrega onde suja mais.', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'lavando', posicao: 'centro', escala: 1.18, animacao: 'flutuar' },
          elementos: [{ tipo: 'bolhas', x: 512, y: 200, escala: 0.9, opcional: true }],
          labels: ['esfregar', 'manchas'] },
        { titulo: 'Enxágua até sair o sabão', texto: 'Troca a água e enxágua até não sair mais espuma. Sabão que fica na roupa pinica a pele.', simples: 'Enxágua até a água sair limpa.', cenario: 'lavanderia',
          axi: { expressao: 'curiosidade', pose: 'segurando' },
          elementos: [{ tipo: 'camiseta', x: 430, y: 196, escala: 1.15, cor: 'pessego' }, { tipo: 'gota', x: 384, y: 292, escala: 0.42 }, { tipo: 'gota', x: 478, y: 296, escala: 0.36, opcional: true }, { tipo: 'bacia', x: 430, y: 322, escala: 1.1 }],
          labels: ['enxaguar'] },
        { titulo: 'Torce sem esticar', texto: 'Aperta e torce de leve pra tirar o excesso de água. Torcer com muita força deforma a camiseta.', simples: 'Torce de leve.', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'camiseta', x: 440, y: 210, escala: 1.0, rotacao: 14, cor: 'pessego' }, { tipo: 'gota', x: 440, y: 316, escala: 0.8 }],
          labels: ['torcer de leve'] },
        { titulo: 'Estende no varal', texto: 'Pendura no cabide ou no varal, em lugar com vento. Secar com vento evita cheiro e mofo.', simples: 'Pendura pra secar no vento.', cenario: 'lavanderia',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'varal', x: 448, y: 210, escala: 1.7 }],
          labels: ['varal', 'vento'] },
      ],
      outros: [{
        titulo: 'Lavar uma meia rapidinho', contexto: 'mae',
        etapas: [
          { titulo: 'Molha a meia', texto: 'Molha a meia na bacia com água.', simples: 'Molha a meia.', cenario: 'lavanderia', axi: { expressao: 'curiosidade', pose: 'segurando' },
            elementos: [{ tipo: 'meia', posicao: 'maos', escala: 0.9 }, { tipo: 'bacia', x: 440, y: 300, escala: 1.2 }], labels: ['molhar'] },
          { titulo: 'Esfrega com sabão', texto: 'Passa sabão e esfrega a sola e o calcanhar, onde suja mais.', simples: 'Esfrega com sabão.', cenario: 'lavanderia', axi: { expressao: 'concentracao', pose: 'lavando' },
            elementos: [{ tipo: 'bacia', x: 440, y: 300, escala: 1.2 }, { tipo: 'bolhas', x: 440, y: 212, escala: 0.9 }], labels: ['sabão'] },
          { titulo: 'Enxágua e estende', texto: 'Enxágua, aperta pra tirar a água e pendura pra secar.', simples: 'Enxágua e pendura.', cenario: 'lavanderia', axi: { expressao: 'alegria', pose: 'apontando' },
            elementos: [{ tipo: 'varal', x: 448, y: 200, escala: 1.6 }], labels: ['secar'] },
        ],
      }],
    },
    'letra-b': {
      titulo: 'Letra B: bola, banana, bicicleta', contexto: 'alfabetizacao',
      etapas: [
        { titulo: 'Esta é a letra B', texto: 'A letra B tem o som de “bê”. Repara nas duas barriguinhas dela.', simples: 'Letra B, som de bê.', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'apontando' },
          elementos: [{ tipo: 'cartao', texto: 'B', posicao: 'centro', escala: 1.5 }], labels: ['letra B'] },
        { titulo: 'B de bola', texto: 'BO-la. A palavra bola começa com o som do B.', simples: 'B de bola.', cenario: 'padrao',
          axi: { expressao: 'descoberta', pose: 'apontando' },
          elementos: [{ tipo: 'bola', x: 452, y: 222, escala: 1.35 }, { tipo: 'silaba', texto: 'BO', x: 356, y: 116, escala: 0.95 }], labels: ['bola'] },
        { titulo: 'B de banana', texto: 'BA-NA-NA. A banana também começa com B — e tem três pedacinhos: BA, NA, NA.', simples: 'B de banana.', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'segurando' },
          elementos: [{ tipo: 'banana', x: 452, y: 222, escala: 1.35 }, { tipo: 'silaba', texto: 'BA', x: 348, y: 112, escala: 0.9, cor: 'violeta' }], labels: ['banana'] },
        { titulo: 'B de bicicleta', texto: 'BI-CI-CLE-TA. Bicicleta começa com B e é uma palavra comprida, cheia de pedacinhos.', simples: 'B de bicicleta.', cenario: 'padrao',
          axi: { expressao: 'descoberta', pose: 'apontando' },
          elementos: [{ tipo: 'bicicleta', x: 452, y: 238, escala: 1.45 }, { tipo: 'silaba', texto: 'BI', x: 348, y: 112, escala: 0.9, cor: 'pessego' }], labels: ['bicicleta'] },
        { titulo: 'Tudo começa com B', texto: 'Bola, banana e bicicleta: três palavras diferentes, todas começando com o som do B.', simples: 'Bola, banana, bicicleta: tudo com B.', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'cartao', texto: 'B', x: 336, y: 150, escala: 1.05 }, { tipo: 'bola', x: 452, y: 150, escala: 0.85 }, { tipo: 'banana', x: 396, y: 282, escala: 0.85 }, { tipo: 'bicicleta', x: 526, y: 286, escala: 0.9 }],
          labels: ['bola', 'banana', 'bicicleta'] },
      ],
      outros: [{
        titulo: 'Outro B: barco', contexto: 'alfabetizacao',
        etapas: [
          { titulo: 'B de barco', texto: 'BAR-co. Barco também começa com o som do B.', simples: 'B de barco.', cenario: 'natureza',
            axi: { expressao: 'descoberta', pose: 'apontando' },
            elementos: [{ tipo: 'barco', x: 452, y: 228, escala: 1.4 }, { tipo: 'silaba', texto: 'BAR', x: 348, y: 112, escala: 0.95 }], labels: ['barco'] },
          { titulo: 'B de novo', texto: 'Barco, bola, banana: o B aparece no começo de muitas palavras.', simples: 'Tudo começa com B.', cenario: 'escola',
            axi: { expressao: 'alegria', pose: 'celebrando' },
            elementos: [{ tipo: 'cartao', texto: 'B', posicao: 'centro', escala: 1.4 }], labels: ['letra B'] },
        ],
      }],
    },
    'verbos': {
      titulo: 'Verbos: palavras de ação', contexto: 'portugues',
      etapas: [
        { titulo: 'Verbo é ação', texto: 'Verbo é a palavra que mostra o que alguém faz. Se dá pra fazer, provavelmente é verbo.', simples: 'Verbo = fazer alguma coisa.', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'pensando' },
          elementos: [{ tipo: 'quadro', texto: 'verbo = ação', posicao: 'centro', escala: 1.25 }], labels: ['verbo', 'ação'] },
        { titulo: 'Correr', texto: '“O Axi corre.” Correr é verbo: mostra a ação de correr.', simples: 'Correr é verbo.', cenario: 'padrao',
          axi: { expressao: 'alegria', pose: 'correndo', posicao: 'centro', escala: 1.12 },
          elementos: [{ tipo: 'silaba', texto: 'correr', x: 520, y: 110, escala: 1.0 }], labels: ['correr'] },
        { titulo: 'Pular', texto: '“O Axi pula.” Pular também é verbo: é uma ação que o corpo faz.', simples: 'Pular é verbo.', cenario: 'padrao',
          axi: { expressao: 'descoberta', pose: 'pulando', posicao: 'centro', escala: 1.12, animacao: 'pulo-suave' },
          elementos: [{ tipo: 'silaba', texto: 'pular', x: 520, y: 110, escala: 1.0, cor: 'violeta' }], labels: ['pular'] },
        { titulo: 'Ler', texto: '“O Axi lê.” Ler é verbo mesmo parado: a ação acontece nos olhos e na cabeça.', simples: 'Ler é verbo.', cenario: 'padrao',
          axi: { expressao: 'concentracao', pose: 'lendo', posicao: 'centro', escala: 1.12 },
          elementos: [{ tipo: 'silaba', texto: 'ler', x: 470, y: 110, escala: 1.0, cor: 'pessego' }], labels: ['ler'] },
        { titulo: 'Escrever', texto: '“O Axi escreve.” Escrever é verbo: a mão faz a ação de formar palavras.', simples: 'Escrever é verbo.', cenario: 'padrao',
          axi: { expressao: 'concentracao', pose: 'escrevendo' },
          elementos: [{ tipo: 'caderno', x: 440, y: 246, escala: 1.25 }, { tipo: 'silaba', texto: 'escrever', x: 492, y: 110, escala: 1.0 }], labels: ['escrever'] },
        { titulo: 'Repara no padrão', texto: 'Correr, pular, ler, escrever: todas mostram ação. É assim que se reconhece um verbo.', simples: 'Tudo isso é ação: é verbo.', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'quadro', texto: 'correr pular ler escrever', posicao: 'centro', escala: 1.3 }], labels: ['verbos'] },
      ],
      outros: [{
        titulo: 'Mais verbos: cantar e desenhar', contexto: 'portugues',
        etapas: [
          { titulo: 'Cantar', texto: '“O Axi canta.” Cantar é verbo: ação de fazer música com a voz.', simples: 'Cantar é verbo.', cenario: 'casa',
            axi: { expressao: 'alegria', pose: 'acenando' },
            elementos: [{ tipo: 'musica', posicao: 'centro', escala: 1.3 }, { tipo: 'silaba', texto: 'cantar', x: 500, y: 110, escala: 0.95 }], labels: ['cantar'] },
          { titulo: 'Desenhar', texto: '“O Axi desenha.” Desenhar é verbo: ação de criar imagem com a mão.', simples: 'Desenhar é verbo.', cenario: 'estudo',
            axi: { expressao: 'concentracao', pose: 'escrevendo' },
            elementos: [{ tipo: 'pincel', posicao: 'centro', escala: 1.3 }, { tipo: 'silaba', texto: 'desenhar', x: 500, y: 110, escala: 0.95, cor: 'violeta' }], labels: ['desenhar'] },
        ],
      }],
    },
    'subtracao-macas': {
      titulo: 'Subtração: 5 − 2 = 3 maçãs', contexto: 'matematica',
      etapas: [
        { titulo: 'Começa com 5 maçãs', texto: 'Conta comigo: 1, 2, 3, 4, 5 maçãs. Esse é o número de partida.', simples: 'Tem 5 maçãs.', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'contando' },
          elementos: [{ tipo: 'maca', quantidade: 5, x: 452, y: 216, escala: 1.05 }, { tipo: 'cartao', texto: '5', x: 336, y: 104, escala: 0.85 }],
          labels: ['5 maçãs'] },
        { titulo: 'Tira 2 maçãs', texto: 'Subtrair é tirar. Tira 2 maçãs do grupo — as marcadas com X são as que saem.', simples: 'Tira 2.', cenario: 'escola',
          axi: { expressao: 'concentracao', pose: 'apontando' },
          elementos: [{ tipo: 'maca', quantidade: 3, x: 392, y: 216, escala: 1.05 },
            { tipo: 'maca', x: 520, y: 176, escala: 0.92, cor: 'cinza' }, { tipo: 'xis', x: 520, y: 176, escala: 0.62 },
            { tipo: 'maca', x: 520, y: 272, escala: 0.92, cor: 'cinza' }, { tipo: 'xis', x: 520, y: 272, escala: 0.62 },
            { tipo: 'simbolo', texto: '-', x: 336, y: 104, escala: 0.9 }],
          labels: ['tirar 2'] },
        { titulo: 'Restam 3 maçãs', texto: 'Conta as que ficaram: 1, 2, 3. Sobraram 3 maçãs.', simples: 'Ficaram 3.', cenario: 'escola',
          axi: { expressao: 'descoberta', pose: 'contando' },
          elementos: [{ tipo: 'maca', quantidade: 3, x: 452, y: 216, escala: 1.15 }, { tipo: 'cartao', texto: '3', x: 336, y: 104, escala: 0.85, cor: 'verde' }],
          labels: ['restam 3'] },
        { titulo: 'A conta inteira', texto: '5 − 2 = 3. Cinco menos dois é igual a três. O sinal − quer dizer “tirar”.', simples: '5 − 2 = 3.', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'quadro', texto: '5 − 2 = 3', posicao: 'centro', escala: 1.45 }, { tipo: 'maca', quantidade: 3, x: 452, y: 316, escala: 0.62 }],
          labels: ['5 − 2 = 3'] },
      ],
      outros: [{
        titulo: 'Outra conta: 4 − 1 = 3 laranjas', contexto: 'matematica',
        etapas: [
          { titulo: 'Começa com 4 laranjas', texto: 'Conta: 1, 2, 3, 4 laranjas.', simples: 'Tem 4 laranjas.', cenario: 'escola',
            axi: { expressao: 'curiosidade', pose: 'contando' },
            elementos: [{ tipo: 'laranja', quantidade: 4, x: 452, y: 216, escala: 1.0 }, { tipo: 'cartao', texto: '4', x: 336, y: 104, escala: 0.85 }], labels: ['4 laranjas'] },
          { titulo: 'Tira 1, restam 3', texto: 'Tira 1 laranja e conta o resto: 3. Então 4 − 1 = 3.', simples: '4 − 1 = 3.', cenario: 'escola',
            axi: { expressao: 'alegria', pose: 'celebrando' },
            elementos: [{ tipo: 'laranja', quantidade: 3, x: 452, y: 216, escala: 1.1 }, { tipo: 'quadro', texto: '4 − 1 = 3', x: 452, y: 104, escala: 0.95 }], labels: ['4 − 1 = 3'] },
        ],
      }],
    },
    'fracao-laranja': {
      titulo: 'Fração: metade da laranja', contexto: 'matematica',
      etapas: [
        { titulo: 'Uma laranja inteira', texto: 'Esta laranja está inteira: é 1 inteiro, sem corte nenhum.', simples: 'Laranja inteira.', cenario: 'padrao',
          axi: { expressao: 'curiosidade', pose: 'apontando' },
          elementos: [{ tipo: 'laranja', x: 452, y: 214, escala: 1.55 }, { tipo: 'cartao', texto: '1', x: 340, y: 104, escala: 0.85 }], labels: ['inteiro'] },
        { titulo: 'Corta bem no meio', texto: 'Corta a laranja em 2 partes do mesmo tamanho. Partes iguais são o segredo da fração.', simples: 'Corta em 2 partes iguais.', cenario: 'cozinha',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'laranja', x: 452, y: 214, escala: 1.55 }, { tipo: 'seta', direcao: 'baixo', x: 452, y: 96, escala: 0.9 },
            { tipo: 'tesoura', x: 552, y: 140, escala: 0.85, opcional: true }], labels: ['2 partes iguais'] },
        { titulo: 'Cada pedaço é metade', texto: 'Cada pedaço é 1 de 2 partes: escreve 1/2 e lê “um meio” ou “metade”.', simples: 'Cada pedaço é metade: 1/2.', cenario: 'cozinha',
          axi: { expressao: 'descoberta', pose: 'metades', posicao: 'centro', escala: 1.18 },
          elementos: [{ tipo: 'fracao', partes: 2, destacadas: 1, texto: '1/2', x: 522, y: 222, escala: 0.95 }], labels: ['metade', '1/2'] },
        { titulo: 'Duas metades = 1 inteiro', texto: 'Junta as duas metades e a laranja volta a ser inteira: 1/2 + 1/2 = 1.', simples: 'Duas metades fazem 1 inteiro.', cenario: 'cozinha',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'laranja', x: 452, y: 206, escala: 1.4 }, { tipo: 'quadro', texto: '1/2 + 1/2 = 1', x: 452, y: 326, escala: 0.9 }], labels: ['1 inteiro'] },
      ],
      outros: [{
        titulo: 'Metade da pizza', contexto: 'matematica',
        etapas: [
          { titulo: 'Pizza inteira', texto: 'Uma pizza inteira, antes de cortar.', simples: 'Pizza inteira.', cenario: 'cozinha',
            axi: { expressao: 'curiosidade', pose: 'apontando' },
            elementos: [{ tipo: 'pizza', x: 452, y: 214, escala: 1.55 }], labels: ['inteiro'] },
          { titulo: 'Metade da pizza', texto: 'Cortando em 2 partes iguais, cada parte é metade: 1/2 da pizza.', simples: 'Metade é 1/2.', cenario: 'cozinha',
            axi: { expressao: 'alegria', pose: 'celebrando' },
            elementos: [{ tipo: 'fracao', partes: 2, destacadas: 1, texto: '1/2', x: 452, y: 214, escala: 1.5, cor: 'pessego' }], labels: ['1/2'] },
        ],
      }],
    },
  };

  /* ---------- seleção estruturada por contexto ---------- */
  const REGRAS_OBJETO = [
    [/camiseta|blusa|camisa/, 'camiseta'], [/meia/, 'meia'], [/toalha/, 'toalha'],
    [/bacia/, 'bacia'], [/balde/, 'balde'], [/sabao|detergente/, 'sabao'],
    [/torneira/, 'torneira'], [/varal|estender|secar roupa/, 'varal'], [/cabide/, 'cabide'],
    [/bola|futebol/, 'bola'], [/banana/, 'banana'], [/bicicleta|bike/, 'bicicleta'],
    [/barco|navio/, 'barco'], [/maca/, 'maca'], [/laranja/, 'laranja'], [/pizza/, 'pizza'],
    [/panela|arroz|feijao|cozinhar|receita|fogao/, 'panela'], [/prato|comer|refeicao/, 'prato'],
    [/copo|beber|suco/, 'copo'], [/escova|dente/, 'escova'], [/planta|fotossintese|folha|jardim/, 'planta'],
    [/flor/, 'flor'], [/\bsol\b/, 'sol'], [/nuvem|chuva|clima/, 'nuvem'], [/casa|moradia/, 'casa'],
    [/celular|telefone|whatsapp|aplicativo/, 'celular'], [/computador|programacao|codigo|internet|site/, 'computador'],
    [/documento|identidade|cpf|rg|certidao|contrato/, 'documento'], [/dinheiro|pix|banco|orcamento|divida|salario|preco|cartao de credito/, 'dinheiro'],
    [/relogio|horario|prazo|agenda|rotina/, 'relogio'], [/escudo|seguranca|protecao|direito|violencia|senha|golpe/, 'escudo'],
    [/lampada|eletric|circuito|energia|ideia/, 'lampada'], [/ferramenta|consertar|reparo|montar/, 'ferramenta'],
    [/mochila|escola|material escolar/, 'mochila'], [/globo|mapa|geografia|mundo|pais/, 'globo'],
    [/musica|violao|ritmo|cantar/, 'musica'], [/pincel|\barte\b|desenho|pintura/, 'pincel'],
    [/chave|porta|destrancar/, 'chave'], [/caixa|organizar|guardar|arrumar/, 'caixa'],
    [/agua|banho|higiene|lavar as maos/, 'gota'], [/livro|\bler\b|leitura|texto|historia|redacao/, 'livro'],
    [/caderno|anotacao|escrever/, 'caderno'], [/lapis/, 'lapis'], [/estrela|conquista|meta/, 'estrela'],
    [/coracao|emocao|sentimento|familia|cuidado/, 'coracao'], [/lupa|observar|pesquisar|investigar/, 'lupa'],
    [/tesoura|cortar|recortar/, 'tesoura'], [/regua|medir|medida/, 'regua'],
    [/calculadora|conta|calculo/, 'calculadora'], [/onibus|transporte|viagem/, 'onibus'],
    [/\bpao\b/, 'pao'], [/\bovo\b/, 'ovo'], [/peixe/, 'peixe'], [/passaro|\bave\b/, 'passaro'],
    [/frasco|laboratorio|experimento|quimica/, 'frasco'], [/roupa|lavar/, 'camiseta'],
  ];
  const REGRAS_CENARIO = [
    [/lavar roupa|camiseta|varal|lavanderia|maquina de lavar/, 'lavanderia'],
    [/cozinha|panela|receita|arroz|fogao|comida/, 'cozinha'],
    [/banheiro|banho|escova|dente|higiene/, 'banheiro'],
    [/laboratorio|experimento|frasco|quimica|biologia/, 'laboratorio'],
    [/biblioteca|livro|leitura/, 'biblioteca'],
    [/natureza|planta|jardim|parque|rio|ecologia|animal/, 'natureza'],
    [/rua|cidade|banco|loja|mercado|onibus|emprego|entrevista|bicicleta/, 'rua'],
    [/quadra|futebol|esporte|correr|pular|bola/, 'quadra'],
    [/escola|aula|professor|quadro|letra|numero|matematica|portugues|verbo|fracao/, 'escola'],
    [/casa|quarto|familia|organizar/, 'casa'],
    [/estudar|estudo|revisar|exercicio/, 'estudo'],
  ];
  function detectar(texto) {
    const t = semAcento(texto);
    const obj = REGRAS_OBJETO.find(([re]) => re.test(t));
    const cen = REGRAS_CENARIO.find(([re]) => re.test(t));
    const pose = /correr|corrida/.test(t) ? 'correndo'
      : /pular|salto/.test(t) ? 'pulando'
      : /lavar|esfregar/.test(t) ? 'lavando'
      : /ler|leitura|revisar/.test(t) ? 'lendo'
      : /escrever|desenhar|anotar/.test(t) ? 'escrevendo'
      : /contar|quantidade|numero/.test(t) ? 'contando'
      : /fazer|montar|cozinhar|preparar|mexer|apertar|clicar|praticar|consertar/.test(t) ? 'fazendo'
      : /por que|entender|duvida|pensar|conceito/.test(t) ? 'pensando' : 'apontando';
    const expressao = /descobr|entendi|consegui|resultado|resposta/.test(t) ? 'descoberta'
      : /calma|respir|descans|relax/.test(t) ? 'calma'
      : /duvida|por que|como assim/.test(t) ? 'duvida'
      : pose === 'fazendo' || pose === 'lavando' || pose === 'escrevendo' ? 'concentracao' : 'curiosidade';
    return { objeto: obj ? obj[1] : null, cenario: cen ? cen[1] : 'padrao', pose, expressao };
  }
  function demoParaContexto(t) {
    if (/(lavar|lavando).*(camiseta|roupa|blusa|camisa)|(camiseta|roupa).*(lavar|mao)/.test(t)) return 'lavar-camiseta';
    if (/letra b\b|alfabetiz.*\bb\b|\bb\b.*(bola|banana|bicicleta)/.test(t)) return 'letra-b';
    if (/verbo|correr.*pular|pular.*ler/.test(t)) return 'verbos';
    if (/5\s*[-−]\s*2/.test(t) || (/subtra/.test(t) && /maca|fruta/.test(t))) return 'subtracao-macas';
    if (/metade/.test(t) && /laranja|pizza|inteiro/.test(t)) return 'fracao-laranja';
    if (/fracao/.test(t) && /1\s*\/\s*2|metade|laranja/.test(t)) return 'fracao-laranja';
    return null;
  }
  const normPasso = p => typeof p === 'string' ? p
    : [p && (p.titulo || p.title), p && (p.texto || p.text || p.instruction || p.descricao)].filter(Boolean).join(' — ');
  function extrairPassos(texto) {
    const linhas = String(texto || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
    const numerados = linhas.filter(l => /^(\d+[.)]|[-•*])\s+/.test(l))
      .map(l => l.replace(/^(\d+[.)]|[-•*])\s+/, ''));
    if (numerados.length >= 2) return numerados;
    return String(texto || '').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 12);
  }

  /* ctx: {contexto, titulo, texto, passos[], labels[], exemplos[], area, demo?, semente?}
     Devolve cena JSON (validada na composição). Sem componente que
     represente o assunto, devolve fallback honesto — nunca finge. */
  function selecionar(ctx) {
    ctx = ctx || {};
    const titulo = textoSeguro(ctx.titulo, 90) || 'este assunto';
    const texto = String(ctx.texto || '');
    const t = semAcento([ctx.contexto, ctx.area, titulo, texto,
      (ctx.labels || []).join(' '), (ctx.exemplos || []).join(' ')].filter(Boolean).join(' '));
    const demoId = (ctx.demo && DEMOS[ctx.demo]) ? ctx.demo : demoParaContexto(t);
    if (demoId) {
      const demo = JSON.parse(JSON.stringify(DEMOS[demoId]));
      demo.contexto = ctx.contexto || demo.contexto;
      return demo;
    }
    let passos = (ctx.passos || []).map(normPasso).map(s => String(s || '').trim()).filter(Boolean);
    if (passos.length < 2) passos = extrairPassos(texto);
    const detTitulo = detectar(t);
    const semente = inteiro(ctx.semente, 0, 99, 0);
    if (passos.length >= 1 && (passos.length >= 2 || detTitulo.objeto)) {
      const expressoes = ['curiosidade', 'concentracao', 'descoberta', 'alegria'];
      const etapas = passos.slice(0, 10).map((passo, i) => {
        const det = detectar(titulo + ' ' + passo);
        const objeto = det.objeto || detTitulo.objeto;
        const ultima = i === Math.min(passos.length, 10) - 1 && passos.length <= 10;
        return {
          titulo: corta(passo.split(/[.!?]/)[0], 64) || ('Passo ' + (i + 1)),
          texto: corta(passo, 300),
          simples: corta(passo.split(/[.!?]/)[0], 140),
          cenario: det.cenario !== 'padrao' ? det.cenario : detTitulo.cenario,
          axi: { expressao: ultima ? 'alegria' : expressoes[(i + semente) % expressoes.length],
            pose: ultima ? 'celebrando' : det.pose },
          elementos: objeto ? [{ tipo: objeto, posicao: 'centro', escala: 1.25 }] : [],
          labels: (ctx.labels || []).slice(0, 3).map(l => textoSeguro(l, 34)).filter(Boolean),
        };
      });
      return { titulo, contexto: ctx.contexto || 'geral', etapas,
        outros: semente ? [] : [selecionar({ ...ctx, semente: 1, demo: null })] };
    }
    if (detTitulo.objeto) {
      const exemplo = (ctx.exemplos || [])[0] || '';
      return { titulo, contexto: ctx.contexto || 'geral', etapas: [{
        titulo, texto: corta(exemplo || texto, 300) || ('Olha o desenho de ' + titulo + '.'),
        simples: corta(exemplo || titulo, 140),
        cenario: detTitulo.cenario,
        axi: { expressao: detTitulo.expressao, pose: detTitulo.pose },
        elementos: [{ tipo: detTitulo.objeto, posicao: 'centro', escala: 1.35 }],
        labels: (ctx.labels || []).slice(0, 3).map(l => textoSeguro(l, 34)).filter(Boolean),
      }] };
    }
    return { titulo, contexto: ctx.contexto || 'geral', fallback: true,
      motivo: 'Ainda não tenho um desenho pronto que represente "' + titulo + '" sem enganar. ' +
        'Este é só um desenho de apoio do Axi — a explicação continua no texto, e a AXIA pode explicar de outro jeito.',
      etapas: [{
        titulo: 'Desenho de apoio', texto: corta(texto, 280) || titulo,
        simples: corta(titulo, 140),
        cenario: 'estudo', axi: { expressao: 'duvida', pose: 'pensando' },
        elementos: [{ tipo: 'interrogacao', posicao: 'centro', escala: 1.1 }],
        labels: [],
      }] };
  }

  /* ================================================================
     PLAYER INLINE — "Ver exemplo ilustrado" dentro da própria tela:
     anterior/próxima/repetir/ouvir/outro exemplo/mais simples/
     ampliar/ocultar + pausar animação. Acessível, claro/escuro,
     reduced-motion e offline (SVG inline, voz do aparelho).
     ================================================================ */
  let seq = 0;
  const registro = new Map();
  function novoEstado(ctx, modo) {
    const cena = selecionar(ctx);
    return { ctx: ctx || {}, modo: modo || 'exemplo', cena, variante: 0,
      etapa: 0, simples: false, animacao: true, pausado: false, aberto: false };
  }
  function cenaAtual(estado) {
    if (!estado.variante) return estado.cena;
    const outros = estado.cena.outros || [];
    return outros[(estado.variante - 1) % Math.max(1, outros.length)] || estado.cena;
  }
  function playerHtml(id, estado) {
    const cena = cenaAtual(estado);
    const v = validarCena(cena);
    const etapas = v.cena ? v.cena.etapas : [];
    const idx = Math.min(estado.etapa, Math.max(0, etapas.length - 1));
    const et = etapas[idx] || { titulo: '', texto: '' };
    const textoEtapa = estado.simples && et.simples ? et.simples : et.texto;
    const temOutro = (estado.cena.outros || []).length > 0;
    const btn = (acao, rotulo, extra) =>
      `<button type="button" class="axjv-btn" data-axjv-acao="${acao}" data-axjv-id="${id}" ${extra || ''}>${rotulo}</button>`;
    return `<div class="axjv-player${estado.pausado ? ' axjv-pausado' : ''}${estado.simples ? ' axjv-simples' : ''}" data-axjv-player="${id}">` +
      `<div class="axjv-palco">${comporCena(cena, idx, { simples: estado.simples, animacao: estado.animacao && !estado.pausado })}</div>` +
      (cena.fallback && cena.motivo ? `<p class="axjv-aviso" role="note">${esc(cena.motivo)}</p>` : '') +
      `<div class="axjv-legenda" aria-live="polite">` +
      `<p class="axjv-etapa-num">Etapa ${idx + 1} de ${etapas.length}${estado.variante ? ' · outro exemplo' : ''}</p>` +
      `<h4 class="axjv-etapa-titulo">${esc(et.titulo)}</h4>` +
      `<p class="axjv-etapa-texto">${esc(textoEtapa)}</p><p class="axjv-aviso-voz" role="status" hidden></p></div>` +
      `<div class="axjv-progresso" role="progressbar" aria-valuemin="1" aria-valuemax="${etapas.length}" aria-valuenow="${idx + 1}" aria-label="Progresso do exemplo ilustrado">` +
      `<i style="width:${etapas.length ? Math.round((idx + 1) / etapas.length * 100) : 0}%"></i></div>` +
      `<div class="axjv-controles" role="group" aria-label="Controles do exemplo ilustrado">` +
      btn('anterior', '← Anterior', idx === 0 ? 'disabled' : '') +
      btn('proxima', 'Próxima →', idx >= etapas.length - 1 ? 'disabled' : '') +
      btn('repetir', '↺ Repetir') +
      btn('ouvir', 'Ouvir') +
      (temOutro ? btn('outro', 'Outro exemplo') : '') +
      btn('simples', estado.simples ? 'Ver completo' : 'Mais simples', `aria-pressed="${estado.simples}"`) +
      btn('animacao', estado.pausado || !estado.animacao ? 'Retomar animação' : 'Pausar animação', `aria-pressed="${estado.pausado || !estado.animacao}"`) +
      btn('ampliar', 'Ampliar') +
      btn('ocultar', 'Ocultar') +
      `</div><p class="axjv-credito"><small>Desenho próprio do AXJLearn com o Axi, feito para este assunto (SVG leve, não é foto). Funciona sem internet.</small></p></div>`;
  }
  function registrar(ctx, modo) {
    const id = ctx && ctx.chave
      ? 'axjv-' + String(ctx.chave).replace(/[^\w-]/g, '') + '-' + (modo || 'exemplo')
      : 'axjv-' + (++seq);
    const existente = registro.get(id);
    if (!existente || (ctx && existente.ctx &&
        (existente.ctx.titulo !== ctx.titulo || existente.ctx.texto !== ctx.texto))) {
      registro.set(id, novoEstado(ctx, modo));
    }
    if (registro.size > 300) registro.delete(registro.keys().next().value);
    return id;
  }
  /* Botão único pedido: "Ver exemplo ilustrado" inline. */
  function botao(ctx) {
    ctx = ctx || {};
    const id = registrar(ctx, 'exemplo');
    const titulo = corta(ctx.titulo || 'este assunto', 60);
    return `<div class="axjv" data-axjv>` +
      `<button type="button" class="btn secundario axjv-abrir" data-axjv-abrir="${id}" aria-expanded="false" aria-controls="${id}-saida">Ver exemplo ilustrado</button>` +
      `<span class="axjv-dica">com o Axi, etapa por etapa — ${esc(titulo)}</span>` +
      `<div id="${id}-saida" class="axjv-saida" data-axjv-saida hidden></div></div>`;
  }
  const OPCOES = [
    ['exemplo', 'Ver exemplo ilustrado'],
    ['como-faz', 'Mostrar como se faz'],
    ['passo-a-passo', 'Visualizar passo a passo'],
    ['desenhos', 'Explicar com desenhos'],
  ];
  /* Compatível com AXJ_ILUSTRADAS.opcoes(ctx, quais): mesma barra,
     agora desenhada pelo Axi no player por etapas. */
  function opcoes(ctx, quais) {
    ctx = ctx || {};
    const lista = OPCOES.filter(([tipo]) => !quais || quais.includes(tipo));
    const idSaida = lista.length ? registrar(ctx, lista[0][0]) : 'axjv-vazio';
    const botoes = lista.map(([tipo, rotulo]) => {
      const id = registrar(ctx, tipo);
      return `<button type="button" class="btn secundario axj-ilustradas-btn axjv-abrir" data-axjv-abrir="${id}" data-axjv-modo="${tipo}" aria-expanded="false" aria-controls="${idSaida}-saida">${rotulo}</button>`;
    }).join('');
    return `<div class="axj-ilustradas axjv-barra" data-axjv data-axj-ilustradas>` +
      `<p class="axj-ilustradas-rotulo">Quer ver desenhado? <span>Mesmo já entendendo, pode pedir — o Axi mostra etapa por etapa:</span></p>` +
      `<div class="axj-ilustradas-botoes" role="group" aria-label="Explicação ilustrada de ${esc(corta(ctx.titulo || 'este assunto', 60))}">${botoes}</div>` +
      `<div id="${idSaida}-saida" class="axj-ilustradas-saida axjv-saida" data-axjv-saida aria-live="polite" hidden></div></div>`;
  }
  /* Laboratório (expansao2.js): montar direto num elemento ou pegar o HTML. */
  function laboratorio(ctx) {
    return botao({ contexto: 'laboratorio', titulo: 'experimento do laboratório', ...(ctx || {}) });
  }
  function montar(elemento, ctx) {
    if (!elemento) return null;
    elemento.innerHTML = (ctx && ctx.contexto === 'laboratorio') ? laboratorio(ctx) : botao(ctx);
    return elemento.querySelector ? elemento.querySelector('[data-axjv-abrir]') : null;
  }

  function falar(texto, avisoEl) {
    try {
      const synth = typeof window !== 'undefined' && window.speechSynthesis;
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
        if (avisoEl) avisoEl.textContent = 'A voz não está disponível neste aparelho agora — o texto da etapa continua aqui na tela.';
        return false;
      }
      synth.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'pt-BR'; u.rate = 0.95;
      synth.speak(u);
      return true;
    } catch (e) {
      if (avisoEl) avisoEl.textContent = 'Não consegui usar a voz agora — o texto da etapa continua aqui na tela.';
      return false;
    }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', e => {
      const alvo = e.target;
      const abrir = alvo.closest && alvo.closest('[data-axjv-abrir]');
      if (abrir) {
        const caixa = abrir.closest('[data-axjv]');
        const saida = caixa && caixa.querySelector('[data-axjv-saida]');
        const estado = registro.get(abrir.dataset.axjvAbrir);
        if (!saida) return;
        const jaAberto = !saida.hidden && saida.dataset.axjvAberto === abrir.dataset.axjvAbrir;
        caixa.querySelectorAll('[data-axjv-abrir]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        if (jaAberto) { saida.hidden = true; saida.innerHTML = ''; delete saida.dataset.axjvAberto; return; }
        if (!estado) {
          saida.innerHTML = '<p class="sub">Este exemplo ilustrado não está mais nesta tela. Abre o conteúdo de novo pra pedir o desenho.</p>';
        } else {
          estado.aberto = true;
          saida.innerHTML = playerHtml(abrir.dataset.axjvAbrir, estado);
        }
        saida.dataset.axjvAberto = abrir.dataset.axjvAbrir;
        saida.hidden = false;
        abrir.setAttribute('aria-expanded', 'true');
        return;
      }
      const acaoBtn = alvo.closest && alvo.closest('[data-axjv-acao]');
      if (!acaoBtn || acaoBtn.disabled) return;
      const id = acaoBtn.dataset.axjvId;
      const estado = registro.get(id);
      const caixa = acaoBtn.closest('[data-axjv]');
      const saida = caixa && caixa.querySelector('[data-axjv-saida]');
      if (!estado || !saida) return;
      const acao = acaoBtn.dataset.axjvAcao;
      const cena = cenaAtual(estado);
      const total = (validarCena(cena).cena || { etapas: [] }).etapas.length;
      const renderizar = focarAcao => {
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch {}
        saida.innerHTML = playerHtml(id, estado);
        const alvoFoco = (focarAcao && saida.querySelector(`[data-axjv-acao="${focarAcao}"]:not([disabled])`)) ||
          saida.querySelector('[data-axjv-acao="proxima"]:not([disabled])') ||
          saida.querySelector('[data-axjv-acao="anterior"]:not([disabled])') ||
          saida.querySelector('[data-axjv-acao="repetir"]');
        if (alvoFoco) alvoFoco.focus();
      };
      if (acao === 'anterior') { estado.etapa = Math.max(0, estado.etapa - 1); renderizar('anterior'); }
      else if (acao === 'proxima') { estado.etapa = Math.min(total - 1, estado.etapa + 1); renderizar('proxima'); }
      else if (acao === 'repetir') { estado.etapa = 0; estado.pausado = false; renderizar('repetir'); }
      else if (acao === 'outro') {
        const n = (estado.cena.outros || []).length;
        estado.variante = n ? (estado.variante + 1) % (n + 1) : 0;
        estado.etapa = 0; renderizar('outro');
      } else if (acao === 'simples') { estado.simples = !estado.simples; renderizar('simples'); }
      else if (acao === 'animacao') {
        if (estado.animacao && !estado.pausado) estado.pausado = true;
        else { estado.animacao = true; estado.pausado = false; }
        renderizar('animacao');
      } else if (acao === 'ouvir') {
        const et = (validarCena(cena).cena || { etapas: [] }).etapas[estado.etapa] || {};
        const aviso = saida.querySelector('.axjv-aviso-voz');
        if (aviso) aviso.hidden = false;
        falar((et.titulo ? et.titulo + '. ' : '') +
          (estado.simples && et.simples ? et.simples : et.texto || ''), aviso);
      } else if (acao === 'ocultar') {
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch {}
        saida.hidden = true; saida.innerHTML = ''; delete saida.dataset.axjvAberto;
        estado.aberto = false;
        const btnAbrir = caixa.querySelector(`[data-axjv-abrir="${id}"]`);
        caixa.querySelectorAll('[data-axjv-abrir]').forEach(b => b.setAttribute('aria-expanded', 'false'));
        if (btnAbrir) btnAbrir.focus();
      } else if (acao === 'ampliar') {
        const palco = saida.querySelector('.axjv-palco');
        const legenda = saida.querySelector('.axjv-legenda');
        if (!palco) return;
        const fundo = document.createElement('div');
        fundo.className = 'axjv-ampliada';
        fundo.setAttribute('role', 'dialog');
        fundo.setAttribute('aria-modal', 'true');
        fundo.setAttribute('aria-label', 'Exemplo ilustrado ampliado');
        fundo.innerHTML = '<div class="axjv-ampliada-caixa">' + palco.innerHTML +
          (legenda ? '<div class="axjv-legenda">' + legenda.innerHTML + '</div>' : '') +
          '<button type="button" class="btn grande" data-axjv-fechar>Fechar</button></div>';
        document.body.appendChild(fundo);
        const overflowAntes = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const fechar = () => { fundo.remove(); document.body.style.overflow = overflowAntes; acaoBtn.focus(); };
        fundo.querySelector('[data-axjv-fechar]').onclick = fechar;
        fundo.onclick = ev => { if (ev.target === fundo) fechar(); };
        fundo.onkeydown = ev => { if (ev.key === 'Escape') fechar(); if (ev.key === 'Tab') { ev.preventDefault(); fundo.querySelector('[data-axjv-fechar]').focus(); } };
        fundo.querySelector('[data-axjv-fechar]').focus();
      }
    });
  }

  const API = {
    versao: '1.0.0',
    PALETA, CORES: Object.keys(CORES),
    EXPRESSOES: Object.keys(EXPRESSOES),
    POSES: Object.keys(POSES),
    OBJETOS: Object.keys(OBJETOS),
    EDUCACIONAIS: Object.keys(EDUCACIONAIS),
    CENARIOS: Object.keys(CENARIOS),
    ANIMACOES: ANIMACOES.slice(),
    DEMOS: Object.keys(DEMOS).map(id => ({ id, titulo: DEMOS[id].titulo,
      etapas: DEMOS[id].etapas.length, outros: (DEMOS[id].outros || []).length })),
    axi, simbolo: (x, y, escala) => simboloLivro(num(x, -200, 900, 0), num(y, -200, 700, 0), num(escala, 0.3, 6, 1)), objeto: (nome, x, y, escala, cor) => OBJETOS[nome]
      ? `<g transform="translate(${num(x, -200, 900, 0)} ${num(y, -200, 700, 0)}) scale(${num(escala, 0.2, 2.5, 1)})">${OBJETOS[nome](CORES[cor])}</g>` : '',
    cenario: nome => CENARIOS[nome] ? CENARIOS[nome]() : CENARIOS.padrao(),
    validarCena, comporCena, selecionar, detectar, extrairPassos,
    botao, opcoes, laboratorio, montar, playerHtml,
    _registro: registro, _novoEstado: novoEstado,
  };
  if (typeof window !== 'undefined') window.AXJ_VISUAL = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
