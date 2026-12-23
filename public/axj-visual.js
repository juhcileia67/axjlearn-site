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
    pele: '#FFE3C7',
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
  const EXPRESSOES = {
    neutra:       { olhar: [0, 0],   sobrancelhas: 'normais', boca: 'sorriso' },
    curiosidade:  { olhar: [3, -3],  sobrancelhas: 'altas',   boca: 'o',        extra: '?' },
    duvida:       { olhar: [-3, 0],  sobrancelhas: 'duvida',  boca: 'ondulada', extra: '?' },
    concentracao: { olhar: [0, 3],   sobrancelhas: 'baixas',  boca: 'reta',     olhos: 'estreitos' },
    descoberta:   { olhar: [0, -2],  sobrancelhas: 'altas',   boca: 'aberto',   extra: 'brilho', olhos: 'grandes' },
    alegria:      { olhar: [0, 0],   sobrancelhas: 'altas',   boca: 'aberto',   extra: 'brilho', olhos: 'felizes' },
    calma:        { olhar: [0, 0],   sobrancelhas: 'suaves',  boca: 'pequeno',  extra: 'folha',  olhos: 'fechados' },
  };
  /* mãos [direita, esquerda] e cotovelos por pose */
  const POSES = {
    neutra:      { maos: [[50, -54], [-50, -54]], cotovelos: [[46, -76], [-46, -76]] },
    calma:       { maos: [[46, -50], [-46, -50]], cotovelos: [[44, -74], [-44, -74]] },
    apontando:   { maos: [[76, -120], [-50, -54]], cotovelos: [[56, -96], [-46, -76]] },
    pensando:    { maos: [[20, -110], [-8, -64]], cotovelos: [[54, -72], [-48, -72]] },
    fazendo:     { maos: [[54, -62], [16, -48]], cotovelos: [[52, -84], [-34, -66]] },
    lavando:     { maos: [[52, -58], [14, -46]], cotovelos: [[54, -82], [-32, -64]] },
    lendo:       { maos: [[32, -64], [-32, -64]], cotovelos: [[50, -78], [-50, -78]], livro: true },
    segurando:   { maos: [[24, -68], [-24, -68]], cotovelos: [[50, -80], [-50, -80]] },
    escrevendo:  { maos: [[46, -62], [-36, -58]], cotovelos: [[52, -82], [-50, -76]], lapis: true },
    contando:    { maos: [[58, -106], [-50, -54]], cotovelos: [[54, -84], [-46, -76]], dedos: true },
    observando:  { maos: [[34, -172], [-50, -54]], cotovelos: [[58, -120], [-46, -76]] },
    acenando:    { maos: [[66, -152], [-50, -54]], cotovelos: [[56, -112], [-46, -76]], aceno: true },
    celebrando:  { maos: [[64, -142], [-64, -142]], cotovelos: [[54, -106], [-54, -106]] },
    andando:     { maos: [[54, -60], [-54, -80]], cotovelos: [[48, -80], [-48, -92]], pernas: 'passo' },
    correndo:    { maos: [[48, -84], [-44, -62]], cotovelos: [[56, -70], [-54, -84]], pernas: 'corrida', inclinacao: -6 },
    pulando:     { maos: [[66, -138], [-66, -138]], cotovelos: [[54, -104], [-54, -104]], pernas: 'pulo', salto: -20 },
    descansando: { maos: [[44, -48], [-44, -48]], cotovelos: [[42, -72], [-42, -72]] },
  };

  function rostoAxi(expressao) {
    const e = EXPRESSOES[expressao] || EXPRESSOES.neutra;
    const [gx, gy] = e.olhar;
    let olhos = '';
    for (const sx of [-17, 17]) {
      if (e.olhos === 'fechados' || e.olhos === 'felizes') {
        olhos += `<path d="M${sx - 9} -146 Q${sx} ${e.olhos === 'felizes' ? -158 : -138} ${sx + 9} -146" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`;
      } else {
        const ry = e.olhos === 'estreitos' ? 7 : e.olhos === 'grandes' ? 15 : 13;
        olhos += `<ellipse cx="${sx}" cy="-146" rx="9.5" ry="${ry}" fill="#fff" stroke="${INK}" stroke-width="3.5"/>` +
          `<circle cx="${sx + gx}" cy="${-146 + gy}" r="4.6" fill="${INK}"/>` +
          `<circle cx="${sx + gx + 1.8}" cy="${-148 + gy}" r="1.7" fill="#fff"/>`;
      }
    }
    const sobr = {
      normais: 'M-27 -166 Q-17 -171 -7 -166 M7 -166 Q17 -171 27 -166',
      suaves: 'M-27 -164 Q-17 -168 -7 -164 M7 -164 Q17 -168 27 -164',
      altas: 'M-27 -170 Q-17 -176 -7 -170 M7 -170 Q17 -176 27 -170',
      duvida: 'M-27 -171 Q-17 -177 -7 -171 M7 -163 Q17 -166 27 -162',
      baixas: 'M-27 -163 L-7 -168 M27 -163 L7 -168',
    }[e.sobrancelhas] || '';
    const boca = {
      sorriso: `<path d="M-10 -122 Q0 -113 10 -122" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      pequeno: `<path d="M-7 -121 Q0 -116 7 -121" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      o: `<ellipse cx="0" cy="-119" rx="6" ry="7.5" fill="${INK}"/>`,
      aberto: `<path d="M-12 -124 Q0 -104 12 -124 Q0 -118 -12 -124Z" fill="${INK}"/>` +
        `<path d="M-7 -115 Q0 -109 7 -115 Q0 -112 -7 -115Z" fill="${PALETA.rosa}"/>`,
      reta: `<path d="M-8 -120 H8" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
      ondulada: `<path d="M-10 -120 Q-5 -125 0 -120 Q5 -115 10 -120" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    }[e.boca] || '';
    let extra = '';
    if (e.extra === '?') extra = T(58, -178, '?', 34, PALETA.violeta, 800);
    if (e.extra === 'brilho') extra =
      `<path d="M52 -186 l3.5 9 9 3.5 -9 3.5 -3.5 9 -3.5 -9 -9 -3.5 9 -3.5Z" fill="${PALETA.amarelo}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M-58 -168 l2.5 6.5 6.5 2.5 -6.5 2.5 -2.5 6.5 -2.5 -6.5 -6.5 -2.5 6.5 -2.5Z" fill="${PALETA.menta}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
    if (e.extra === 'folha') extra =
      `<path d="M48 -184 C62 -196 74 -194 76 -192 C74 -178 62 -170 50 -172 C46 -176 46 -180 48 -184Z" fill="${PALETA.menta}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M50 -174 C58 -182 66 -188 74 -191" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
    return `<ellipse cx="-31" cy="-128" rx="9" ry="6" fill="${PALETA.pessego}" opacity=".85"/>` +
      `<ellipse cx="31" cy="-128" rx="9" ry="6" fill="${PALETA.pessego}" opacity=".85"/>` +
      `<path d="${sobr}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      olhos +
      `<path d="M-2 -134 Q1 -131 4 -134" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` +
      boca + extra;
  }

  function axi(x, y, opcoes) {
    const o = opcoes || {};
    const poseNome = POSES[o.pose] ? o.pose : 'neutra';
    const pose = POSES[poseNome];
    const escala = num(o.escala, 0.3, 2, 1);
    const salto = pose.salto || 0;
    const anim = o.animacao && o.animacao !== 'nenhuma' ? ` class="axjv-anim-${esc(o.animacao)}"` : '';
    /* pernas: calça azul-noite com contorno, sapatos claros */
    const perna = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="27" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round"/>`;
    const sapato = (sx, sy) => `<g transform="translate(${sx} ${sy})">` +
      `<path d="M-17 0 Q-18 -13 -4 -14 L12 -14 Q20 -13 20 -4 Q20 1 14 1 L-12 1 Q-17 1 -17 0Z" fill="${PALETA.marfim}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M-16 -6 H19" stroke="${PALETA.violeta}" stroke-width="4" stroke-linecap="round"/></g>`;
    let pernas, sapatos;
    if (pose.pernas === 'passo') {
      pernas = perna('M-13 -52 L-30 -26 L-34 -12') + perna('M13 -52 L28 -34 L40 -14');
      sapatos = sapato(-34, -2) + sapato(42, -4);
    } else if (pose.pernas === 'corrida') {
      pernas = perna('M-13 -52 L-38 -34 L-52 -40') + perna('M13 -52 L34 -30 L30 -10');
      sapatos = sapato(-56, -32) + sapato(32, -2);
    } else if (pose.pernas === 'pulo') {
      pernas = perna('M-13 -52 L-26 -34 L-18 -16') + perna('M13 -52 L26 -34 L18 -16');
      sapatos = sapato(-18, -6) + sapato(20, -6);
    } else {
      pernas = perna('M-14 -52 L-16 -14') + perna('M14 -52 L16 -14');
      sapatos = sapato(-16, -2) + sapato(18, -2);
    }
    /* braços: manga lavanda + mão redonda */
    const braco = (lado) => {
      const ombro = lado === 0 ? [34, -94] : [-34, -94];
      const [cx, cy] = pose.cotovelos[lado], [mx, my] = pose.maos[lado];
      const d = `M${ombro[0]} ${ombro[1]} Q${cx} ${cy} ${mx} ${my}`;
      const classe = pose.aceno && lado === 0 ? ' class="axjv-anim-aceno"' : '';
      return `<g${classe}><path d="${d}" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/>` +
        `<path d="${d}" fill="none" stroke="${PALETA.lavanda}" stroke-width="16" stroke-linecap="round"/>` +
        `<circle cx="${mx}" cy="${my}" r="11.5" fill="${PALETA.pele}" stroke="${INK}" stroke-width="4.5"/>` +
        (pose.dedos && lado === 0
          ? [[-7, -13], [0, -16], [7, -13]].map(([dx, dy]) =>
              `<path d="M${mx + dx * 0.6} ${my - 8} L${mx + dx} ${my + dy}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`).join('')
          : '') + '</g>';
    };
    const livroMaos = pose.livro
      ? `<g transform="translate(0 -72)"><path d="M-36 -16 Q-18 -24 0 -16 Q18 -24 36 -16 V20 Q18 12 0 20 Q-18 12 -36 20Z" fill="#fff" stroke="${INK}" stroke-width="4.5" stroke-linejoin="round"/>` +
        `<path d="M0 -16 V20" stroke="${PALETA.violeta}" stroke-width="3.5"/>` +
        `<path d="M-27 -6 H-8 M-27 3 H-8 M8 -6 H27 M8 3 H27" stroke="${PALETA.cinza}" stroke-width="3.5" stroke-linecap="round"/></g>` : '';
    const lapisMao = pose.lapis
      ? `<g transform="translate(46 -62) rotate(38)"><rect x="-4" y="-26" width="8" height="26" rx="3" fill="${PALETA.amarelo}" stroke="${INK}" stroke-width="3"/>` +
        `<path d="M-4 0 L0 10 L4 0Z" fill="${PALETA.pele}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></g>` : '';
    return `<g transform="translate(${num(x, -200, 900, 0)} ${num(y, -200, 700, 0)}) scale(${escala})" data-axjv-axi data-expressao="${esc(EXPRESSOES[o.expressao] ? o.expressao : 'neutra')}" data-pose="${poseNome}">` +
      `<ellipse cx="0" cy="4" rx="46" ry="8" fill="${INK}" opacity=".12"/>` +
      `<g${anim}><g transform="translate(0 ${salto}) rotate(${pose.inclinacao || 0})">` +
      pernas + sapatos +
      /* torso: camiseta lavanda */
      `<path d="M-38 -104 Q0 -114 38 -104 L42 -52 Q42 -42 30 -42 L-30 -42 Q-42 -42 -42 -52Z" fill="${PALETA.lavanda}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>` +
      /* símbolo violeta A/livro no peito */
      `<path d="M-13 -66 L0 -90 L13 -66 M-8 -74 H8" fill="none" stroke="${PALETA.violeta}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M-16 -60 Q-8 -65 0 -60 Q8 -65 16 -60 V-50 Q8 -55 0 -50 Q-8 -55 -16 -50Z" fill="#fff" stroke="${PALETA.violeta}" stroke-width="3.5" stroke-linejoin="round"/>` +
      /* cabeça redonda + 3 fios */
      `<circle cx="0" cy="-146" r="47" fill="${PALETA.pele}" stroke="${INK}" stroke-width="5.5"/>` +
      `<path d="M-16 -188 C-20 -202 -30 -206 -38 -204 M0 -193 C0 -208 -6 -214 -14 -216 M16 -188 C20 -202 30 -206 38 -204" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>` +
      rostoAxi(o.expressao) + braco(1) + braco(0) + livroMaos + lapisMao +
      `</g></g></g>`;
  }

  /* ================================================================
     OBJETOS — centrados em (0,0), caixa ≈ 96×96, mesmo contorno.
     ================================================================ */
  const cont = `stroke="${INK}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"`;
  const OBJETOS = {
    camiseta: c => `<path d="M-16 -38 Q0 -28 16 -38 L42 -20 L28 2 L20 -4 V40 H-20 V-4 L-28 2 L-42 -20Z" fill="${c || PALETA.menta}" ${cont}/>`,
    meia: c => `<path d="M-14 -40 H16 V6 Q16 16 26 24 Q38 34 30 44 Q22 52 8 46 L-14 34Z" fill="${c || PALETA.rosa}" ${cont}/><path d="M-14 -28 H16 M-14 -18 H16" stroke="#fff" stroke-width="5"/>`,
    toalha: c => `<rect x="-34" y="-40" width="68" height="82" rx="8" fill="${c || PALETA.azul}" ${cont}/><path d="M-34 -22 H34 M-34 24 H34" stroke="#fff" stroke-width="6" opacity=".7"/>`,
    bacia: c => `<path d="M-46 -12 H46 L36 34 Q34 42 24 42 H-24 Q-34 42 -36 34Z" fill="${c || PALETA.azul}" ${cont}/><ellipse cx="0" cy="-12" rx="46" ry="11" fill="#BFE3F2" ${cont}/>` +
      [[-26, -20, 9], [-4, -26, 12], [20, -20, 8], [34, -14, 6]].map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".92" stroke="${INK}" stroke-width="3"/>`).join(''),
    balde: c => `<path d="M-34 -28 H34 L27 42 H-27Z" fill="${c || PALETA.violeta}" ${cont}/><path d="M-34 -28 Q0 -58 34 -28" fill="none" ${cont}/><ellipse cx="0" cy="-28" rx="34" ry="8" fill="#BFE3F2" ${cont}/>`,
    sabao: c => `<rect x="-38" y="-16" width="76" height="36" rx="17" fill="${c || PALETA.menta}" ${cont}/>` +
      [[-20, -28, 8], [2, -36, 11], [24, -27, 7]].map(([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".95" stroke="${INK}" stroke-width="3"/>`).join('') +
      T(0, 8, 'sabão', 15, INK, 700),
    bolhas: () => [[-28, 18, 13], [-6, -6, 18], [22, 12, 12], [8, -34, 9], [-34, -22, 8]].map(([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#DFF3FB" opacity=".85" stroke="${INK}" stroke-width="3.5"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${Math.max(2.5, r * 0.22)}" fill="#fff"/>`).join(''),
    torneira: c => `<path d="M-38 42 V-22 Q-38 -38 -20 -38 H18 Q34 -38 34 -22 V-6" fill="none" stroke="${c || PALETA.cinza}" stroke-width="17" stroke-linecap="round"/>` +
      `<path d="M-38 42 V-22 Q-38 -38 -20 -38 H18 Q34 -38 34 -22 V-6" fill="none" ${cont} stroke-width="3" opacity=".35"/>` +
      `<rect x="-16" y="-50" width="34" height="12" rx="6" fill="${PALETA.vermelho}" ${cont}/>` +
      `<path d="M34 4 C34 4 22 20 22 30 a12 10 0 0 0 24 0 C46 20 34 4 34 4Z" fill="#7FC8E8" ${cont}/>`,
    gota: c => `<path d="M0 -44 C0 -44 -32 -8 -32 14 a32 27 0 0 0 64 0 C32 -8 0 -44 0 -44Z" fill="${c || '#7FC8E8'}" ${cont}/><circle cx="-11" cy="14" r="7" fill="#fff" opacity=".85"/>`,
    varal: c => `<path d="M-48 -34 Q0 -22 48 -34" fill="none" ${cont}/>` +
      `<path d="M-34 -30 L-20 -22 L-26 -6 L-20 -9 V22 H-42 V-9 L-36 -6Z" fill="${c || PALETA.menta}" ${cont}/>` +
      `<path d="M8 -27 h26 v34 q-13 8 -26 0Z" fill="${PALETA.pessego}" ${cont}/>` +
      `<circle cx="-31" cy="-31" r="4" fill="${PALETA.amarelo}" ${cont}/><circle cx="21" cy="-28" r="4" fill="${PALETA.amarelo}" ${cont}/>`,
    cabide: c => `<path d="M0 -30 a10 10 0 1 1 10 10" fill="none" ${cont}/><path d="M0 -20 L-44 14 Q-48 20 -40 20 H40 Q48 20 44 14Z" fill="${c || PALETA.violeta}" ${cont}/>`,
    bola: c => `<circle r="40" fill="${c || PALETA.vermelho}" ${cont}/><path d="M-40 0 Q0 -22 40 0 M-28 -29 Q0 6 28 -29 M-28 29 Q0 -6 28 29" fill="none" stroke="#fff" stroke-width="6"/>`,
    banana: c => `<path d="M-30 -34 Q-34 22 26 40 Q38 43 40 32 Q41 22 28 20 Q-12 12 -14 -30 Q-14 -42 -24 -42 Q-30 -42 -30 -34Z" fill="${c || PALETA.amarelo}" ${cont}/><path d="M-22 -30 Q-20 8 24 30" fill="none" stroke="${INK}" stroke-width="3.5" opacity=".4"/>`,
    bicicleta: c => `<circle cx="-30" cy="24" r="19" fill="none" ${cont}/><circle cx="32" cy="24" r="19" fill="none" ${cont}/>` +
      `<path d="M-30 24 L-8 -14 H22 L32 24 L-2 24 L-8 -14 M22 -14 L14 -30 M4 -30 H20 M-18 -26 H-2" fill="none" stroke="${c || PALETA.violeta}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
    barco: c => `<path d="M0 -44 V14 M0 -44 L34 10 H0 M0 -32 L-26 10 H0" fill="${c || PALETA.menta}" ${cont}/><path d="M-42 22 H44 L32 44 H-28Z" fill="${PALETA.marrom}" ${cont}/><path d="M-46 52 Q-30 44 -14 52 T18 52 T46 52" fill="none" stroke="${PALETA.azul}" stroke-width="5" stroke-linecap="round"/>`,
    livro: c => `<path d="M-38 -30 Q-19 -38 0 -30 Q19 -38 38 -30 V34 Q19 26 0 34 Q-19 26 -38 34Z" fill="#fff" ${cont}/><path d="M0 -30 V34" stroke="${c || PALETA.violeta}" stroke-width="4"/><path d="M-28 -16 H-9 M-28 -4 H-9 M9 -16 H28 M9 -4 H28" stroke="${PALETA.cinza}" stroke-width="4" stroke-linecap="round"/>`,
    caderno: c => `<rect x="-32" y="-42" width="64" height="84" rx="8" fill="${c || PALETA.lavanda}" ${cont}/>` +
      [-28, -12, 4, 20].map(y => `<circle cx="-32" cy="${y}" r="5" fill="#fff" ${cont}/>`).join('') +
      `<path d="M-16 -22 H20 M-16 -6 H20 M-16 10 H8" stroke="${INK}" stroke-width="4" stroke-linecap="round" opacity=".55"/>`,
    lapis: c => `<g transform="rotate(35)"><rect x="-9" y="-44" width="18" height="62" rx="5" fill="${c || PALETA.amarelo}" ${cont}/><path d="M-9 18 L0 42 L9 18Z" fill="${PALETA.pele}" ${cont}/><path d="M-3.5 33 L0 42 L3.5 33Z" fill="${INK}"/><rect x="-9" y="-44" width="18" height="12" rx="5" fill="${PALETA.rosa}" ${cont}/></g>`,
    maca: c => `<path d="M0 -18 C-8 -32 -34 -30 -38 -8 C-42 18 -20 44 -6 44 C-2 44 2 44 6 44 C20 44 42 18 38 -8 C34 -30 8 -32 0 -18Z" fill="${c || PALETA.vermelho}" ${cont}/>` +
      `<path d="M0 -20 Q2 -34 10 -40" fill="none" ${cont}/><path d="M10 -40 C22 -48 34 -44 36 -42 C34 -30 22 -26 12 -30Z" fill="${PALETA.verde}" ${cont}/>` +
      `<ellipse cx="-18" cy="2" rx="7" ry="13" fill="#fff" opacity=".45" transform="rotate(-14 -18 2)"/>`,
    laranja: c => `<circle cy="4" r="40" fill="${c || '#F59A3C'}" ${cont}/><path d="M0 -36 Q2 -46 8 -50" fill="none" ${cont}/><path d="M8 -50 C20 -58 32 -54 34 -52 C32 -40 20 -36 10 -40Z" fill="${PALETA.verde}" ${cont}/><ellipse cx="-16" cy="-8" rx="8" ry="13" fill="#fff" opacity=".4" transform="rotate(-18 -16 -8)"/>`,
    'laranja-metade': c => `<path d="M-42 0 A42 42 0 0 0 42 0Z" fill="${c || '#F59A3C'}" ${cont}/><path d="M-36 0 A36 36 0 0 0 36 0Z" fill="#FFD9A8"/>` +
      [-60, -30, 0, 30, 60].map(a => { const r = a * Math.PI / 180;
        return `<path d="M0 0 L${(34 * Math.sin(r)).toFixed(1)} ${(34 * Math.cos(r)).toFixed(1)}" stroke="#F59A3C" stroke-width="5"/>`; }).join('') +
      `<path d="M-42 0 H42" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>`,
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
      const cor = CORES[el.cor] || PALETA.violeta;
      const claro = [PALETA.menta, PALETA.pessego, PALETA.lavanda, PALETA.amarelo, PALETA.rosa, PALETA.azul].includes(cor);
      return `<rect x="-42" y="-42" width="84" height="84" rx="16" fill="${cor}" ${cont}/>` +
        T(0, 17, textoSeguro(el.texto, 4) || '?', (el.texto || '').length > 2 ? 34 : 52, claro ? INK : '#fff', 800);
    },
    silaba: el => {
      const texto = textoSeguro(el.texto, 10) || 'BA';
      const cor = CORES[el.cor] || PALETA.verde;
      const claro = [PALETA.menta, PALETA.pessego, PALETA.lavanda, PALETA.amarelo, PALETA.rosa, PALETA.azul].includes(cor);
      const largura = Math.max(104, texto.length * 24 + 36);
      const fonte = texto.length <= 3 ? 36 : texto.length <= 5 ? 30 : texto.length <= 7 ? 25 : 21;
      return `<rect x="${-largura / 2}" y="-34" width="${largura}" height="68" rx="34" fill="${cor}" ${cont}/>` +
        T(0, 13, texto, fonte, claro ? INK : '#fff', 800);
    },
    quadro: el => `<rect x="-56" y="-42" width="112" height="76" rx="10" fill="#1E4D43" ${cont}/>` +
      quebrarLinhas(textoSeguro(el.texto, 60), 14, 3).map((l, i) => T(0, -14 + i * 24, l, 17, '#fff', 700)).join('') +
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
    balao: el => `<path d="M-56 -34 H56 Q64 -34 64 -24 V22 Q64 32 54 32 H-18 L-34 50 L-28 32 H-56 Q-64 32 -64 22 V-24 Q-64 -34 -56 -34Z" fill="#fff" ${cont}/>` +
      quebrarLinhas(textoSeguro(el.texto, 70), 16, 3).map((l, i) => T(0, -8 + i * 21, l, 16.5, INK, 650)).join(''),
    check: el => `<circle r="38" fill="${CORES[el.cor] || PALETA.verde}" ${cont}/><path d="M-18 0 L-5 14 L20 -15" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
    xis: el => `<circle r="38" fill="${CORES[el.cor] || PALETA.vermelho}" ${cont}/><path d="M-15 -15 L15 15 M15 -15 L-15 15" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`,
    interrogacao: el => T(0, 30, '?', 84, CORES[el.cor] || PALETA.violeta, 800),
    exclamacao: el => T(0, 30, '!', 84, CORES[el.cor] || PALETA.pessego, 800),
    simbolo: el => T(0, 26, ['+', '-', '=', '×', '÷', '/'].includes(el.texto) ? el.texto : '+', 76, CORES[el.cor] || INK, 800),
  };

  /* ================================================================
     CENÁRIOS — fundo 640×420, marfim com menta/pêssego, chão claro.
     ================================================================ */
  function cenarioBase(extra) {
    return `<rect width="640" height="420" fill="${PALETA.marfim}"/>` +
      `<circle cx="580" cy="52" r="86" fill="${PALETA.menta}" opacity=".5"/>` +
      `<circle cx="36" cy="88" r="64" fill="${PALETA.pessego}" opacity=".38"/>` +
      `<path d="M0 356 Q320 338 640 356 V420 H0Z" fill="${PALETA.lavanda}" opacity=".45"/>` +
      `<path d="M0 356 Q320 338 640 356" fill="none" stroke="${INK}" stroke-width="3.5" opacity=".28"/>` + (extra || '');
  }
  const janela = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-52" y="-58" width="104" height="116" rx="12" fill="#DFF3FB" ${cont}/>` +
    `<path d="M0 -58 V58 M-52 0 H52" stroke="#fff" stroke-width="8"/><circle cx="26" cy="-30" r="13" fill="${PALETA.amarelo}"/>` +
    `<path d="M-52 38 Q-20 16 8 34 T52 30 V58 H-52Z" fill="${PALETA.menta}"/></g>`;
  const CENARIOS = {
    padrao: () => cenarioBase(
      `<path d="M120 356 V150 Q120 62 230 62 H410 Q520 62 520 150 V356" fill="none" stroke="${PALETA.violeta}" stroke-width="5" opacity=".3"/>` +
      [[92, 70], [548, 150], [500, 66]].map(([x, y]) =>
        `<path d="M${x} ${y - 12} l3.5 8.5 8.5 3.5 -8.5 3.5 -3.5 8.5 -3.5 -8.5 -8.5 -3.5 8.5 -3.5Z" fill="${PALETA.amarelo}" opacity=".8"/>`).join('')),
    estudo: () => cenarioBase(janela(548, 118) +
      `<rect x="392" y="52" width="150" height="96" rx="12" fill="#1E4D43" ${cont}/>` +
      `<path d="M414 82 H520 M414 106 H492" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>` +
      `<g transform="translate(88 306) scale(.72)">${OBJETOS.planta()}</g>`),
    escola: () => cenarioBase(
      `<rect x="330" y="44" width="264" height="150" rx="14" fill="#1E4D43" ${cont}/>` +
      `<path d="M356 84 H568 M356 116 H520 M356 148 H544" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".75"/>` +
      `<g transform="translate(84 104) scale(.78)">${OBJETOS.relogio()}</g>`),
    lavanderia: () => cenarioBase(janela(552, 112) +
      `<path d="M330 66 Q460 84 606 60" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M392 74 l16 6 -6 14 -5 -3 v34 h-24 v-34 l-5 3 -6 -14Z" fill="${PALETA.menta}" ${cont}/>` +
      `<rect x="486" y="72" width="34" height="46" rx="6" fill="${PALETA.pessego}" ${cont}/>` +
      `<rect x="52" y="238" width="104" height="118" rx="14" fill="#fff" ${cont}/><circle cx="104" cy="302" r="34" fill="#DFF3FB" ${cont}/>` +
      `<circle cx="72" cy="258" r="6" fill="${PALETA.violeta}"/><rect x="90" y="252" width="44" height="11" rx="5" fill="${PALETA.lavanda}"/>`),
    casa: () => cenarioBase(janela(540, 116) +
      `<rect x="356" y="268" width="210" height="66" rx="24" fill="${PALETA.lavanda}" ${cont}/>` +
      `<rect x="340" y="300" width="42" height="52" rx="16" fill="${PALETA.violeta}" ${cont}/>` +
      `<rect x="548" y="300" width="42" height="52" rx="16" fill="${PALETA.violeta}" ${cont}/>` +
      `<g transform="translate(76 300) scale(.8)">${OBJETOS.planta()}</g>`),
    cozinha: () => cenarioBase(janela(548, 110) +
      `<rect x="330" y="238" width="272" height="20" rx="8" fill="${PALETA.marrom}" ${cont}/>` +
      `<rect x="346" y="258" width="240" height="98" fill="#fff" ${cont}/>` +
      `<path d="M466 258 V356" stroke="${INK}" stroke-width="3.5" opacity=".4"/>` +
      `<g transform="translate(404 196) scale(.82)">${OBJETOS.panela()}</g>` +
      `<g transform="translate(520 200) scale(.7)">${OBJETOS.prato()}</g>`),
    banheiro: () => cenarioBase(
      `<rect x="452" y="48" width="128" height="150" rx="58" fill="#DFF3FB" ${cont}/>` +
      `<path d="M486 76 L536 150 M512 66 L548 118" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".8"/>` +
      `<path d="M430 262 H602 L586 306 H446Z" fill="#fff" ${cont}/><rect x="500" y="306" width="30" height="50" fill="${PALETA.cinza}" ${cont}/>` +
      `<g transform="translate(84 290) scale(.8)">${OBJETOS.toalha(PALETA.menta)}</g>`),
    natureza: () => cenarioBase(
      `<g transform="translate(556 84) scale(.95)">${OBJETOS.sol()}</g>` +
      `<g transform="translate(120 96) scale(.8)">${OBJETOS.nuvem()}</g>` +
      `<path d="M0 356 Q160 322 320 350 T640 344 V420 H0Z" fill="${PALETA.menta}" opacity=".75"/>` +
      [[66, 300], [578, 292]].map(([x, y]) =>
        `<path d="M${x} ${y + 56} V${y}" stroke="${PALETA.marrom}" stroke-width="12" stroke-linecap="round"/>` +
        `<circle cx="${x}" cy="${y - 18}" r="42" fill="${PALETA.verde}" ${cont}/><circle cx="${x - 30}" cy="${y + 6}" r="28" fill="${PALETA.menta}" ${cont}/>`).join('') +
      [[180, 376], [452, 384], [540, 368]].map(([x, y]) =>
        `<g transform="translate(${x} ${y}) scale(.42)">${OBJETOS.flor()}</g>`).join('')),
    rua: () => cenarioBase(
      `<rect x="404" y="96" width="86" height="260" fill="${PALETA.lavanda}" ${cont}/>` +
      `<rect x="502" y="150" width="96" height="206" fill="${PALETA.pessego}" ${cont}/>` +
      [126, 168, 210, 252].map(y => `<rect x="424" y="${y}" width="20" height="24" fill="#fff" ${cont}/><rect x="454" y="${y}" width="20" height="24" fill="#DFF3FB" ${cont}/>`).join('') +
      [182, 224, 266].map(y => `<rect x="524" y="${y}" width="22" height="26" fill="#fff" ${cont}/><rect x="558" y="${y}" width="22" height="26" fill="#DFF3FB" ${cont}/>`).join('') +
      `<path d="M0 384 H640" stroke="${INK}" stroke-width="6" stroke-dasharray="34 26" opacity=".45"/>`),
    laboratorio: () => cenarioBase(
      `<rect x="356" y="44" width="240" height="128" rx="14" fill="#1E4D43" ${cont}/>` +
      T(476, 96, 'H₂O · 1/2 · +', 27, '#fff', 700) +
      `<path d="M388 128 H564" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>` +
      `<rect x="330" y="262" width="282" height="18" rx="8" fill="${PALETA.marrom}" ${cont}/>` +
      `<rect x="348" y="280" width="246" height="76" fill="#fff" ${cont}/>` +
      `<g transform="translate(404 216) scale(.8)">${OBJETOS.frasco(PALETA.menta)}</g>` +
      `<g transform="translate(486 220) scale(.72)">${OBJETOS.frasco(PALETA.rosa)}</g>` +
      `<g transform="translate(556 224) scale(.66)">${OBJETOS.lupa()}</g>`),
    biblioteca: () => cenarioBase(
      `<rect x="352" y="52" width="244" height="304" rx="12" fill="${PALETA.marrom}" ${cont}/>` +
      [128, 208, 288].map(y => `<rect x="364" y="${y}" width="220" height="12" fill="#6E4520"/>`).join('') +
      [72, 152, 232].map(y => [0, 1, 2, 3, 4, 5].map(i =>
        `<rect x="${376 + i * 35}" y="${y}" width="26" height="56" rx="4" fill="${[PALETA.violeta, PALETA.menta, PALETA.pessego, PALETA.azul, PALETA.rosa, PALETA.amarelo][(i + y) % 6]}" ${cont}/>`).join('')).join('')),
    quadra: () => cenarioBase(
      `<path d="M0 356 H640" stroke="#fff" stroke-width="6"/><circle cx="440" cy="352" r="58" fill="none" stroke="#fff" stroke-width="6"/>` +
      `<rect x="520" y="70" width="84" height="58" rx="8" fill="#fff" ${cont}/><rect x="544" y="86" width="36" height="28" fill="none" stroke="${PALETA.vermelho}" stroke-width="5"/>` +
      `<path d="M546 128 L552 158 H572 L578 128" fill="none" stroke="${PALETA.pessego}" stroke-width="5"/>` +
      `<path d="M562 128 V356" stroke="${INK}" stroke-width="5" opacity=".35"/>`),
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
        `<g transform="translate(420 190)">${EDUCACIONAIS.balao({ texto: 'Ainda não tenho esse desenho pronto.' })}</g>` +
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
      chips += `<rect x="${cx.toFixed(0)}" y="376" width="${larguras[i].toFixed(0)}" height="34" rx="17" fill="${PALETA.violeta}" ${cont}/>` +
        T(cx + larguras[i] / 2, 398, l, 16, '#fff', 700);
      cx += larguras[i] + 10;
    });
    const balaoX = axiX > 300 ? 150 : Math.min(452, axiX + 168);
    const balao = et.balao
      ? `<g transform="translate(${balaoX} 92)">${EDUCACIONAIS.balao({ texto: et.balao })}</g>` : '';
    const alt = o.alt || `Etapa ${idx + 1} de ${cena.etapas.length}: ${et.titulo}. ${et.texto}`;
    return `<svg viewBox="0 0 640 420" role="img" aria-label="${esc(corta(alt, 320))}" xmlns="http://www.w3.org/2000/svg" class="axjv-svg">` +
      `<title>${esc(cena.titulo)} — etapa ${idx + 1} de ${cena.etapas.length}: ${esc(et.titulo)}</title>` +
      CENARIOS[et.cenario]() + elementosAtras +
      axi(axiX, axiY, { expressao: et.axi.expressao, pose: et.axi.pose,
        escala: et.axi.escala || 1, animacao: o.animacao === false ? 'nenhuma' : et.axi.animacao }) +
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
        { titulo: 'Olha a camiseta primeiro', texto: 'Separa a camiseta e olha a etiqueta: ela diz se pode lavar na água e com sabão comum.', simples: 'Pega a camiseta e olha a etiqueta.', balao: 'Primeiro, a etiqueta!', cenario: 'lavanderia',
          axi: { expressao: 'curiosidade', pose: 'segurando' },
          elementos: [{ tipo: 'camiseta', posicao: 'maos', escala: 0.92 }, { tipo: 'lupa', posicao: 'cima', escala: 0.8, opcional: true }],
          labels: ['etiqueta', 'separar'] },
        { titulo: 'Enche a bacia de água', texto: 'Coloca água na bacia até cobrir a camiseta. Água fria ou morna serve pra maioria das peças.', simples: 'Põe água na bacia.', balao: 'Água até cobrir!', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'torneira', x: 420, y: 150, escala: 1.05 }, { tipo: 'bacia', x: 430, y: 292, escala: 1.35 }],
          labels: ['bacia', 'água'] },
        { titulo: 'Põe um pouco de sabão', texto: 'Um pouco de sabão basta: espuma demais demora pra sair no enxágue. Mistura com a mão.', simples: 'Um pouquinho de sabão.', balao: 'Pouco sabão já faz espuma!', cenario: 'lavanderia',
          axi: { expressao: 'alegria', pose: 'lavando' },
          elementos: [{ tipo: 'bacia', x: 430, y: 292, escala: 1.35 }, { tipo: 'sabao', x: 520, y: 168, escala: 0.95 }, { tipo: 'bolhas', x: 400, y: 196, escala: 0.9, opcional: true }],
          labels: ['sabão', 'espuma'] },
        { titulo: 'Esfrega com calma', texto: 'Mergulha a camiseta e esfrega o tecido nele mesmo, principalmente axila, gola e mancha. Sem força exagerada pra não esticar.', simples: 'Esfrega onde suja mais.', balao: 'Axila e gola primeiro!', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'lavando', animacao: 'flutuar' },
          elementos: [{ tipo: 'bacia', x: 430, y: 292, escala: 1.35 }, { tipo: 'camiseta', x: 430, y: 238, escala: 0.85, cor: 'menta' }, { tipo: 'bolhas', x: 512, y: 216, escala: 0.85, opcional: true }],
          labels: ['esfregar', 'manchas'] },
        { titulo: 'Enxágua até sair o sabão', texto: 'Troca a água e enxágua até não sair mais espuma. Sabão que fica na roupa pinica a pele.', simples: 'Enxágua até a água sair limpa.', balao: 'Sem espuma = pronto!', cenario: 'lavanderia',
          axi: { expressao: 'curiosidade', pose: 'segurando' },
          elementos: [{ tipo: 'camiseta', x: 430, y: 196, escala: 1.15, cor: 'menta' }, { tipo: 'gota', x: 372, y: 296, escala: 0.7 }, { tipo: 'gota', x: 488, y: 300, escala: 0.55, opcional: true }, { tipo: 'bacia', x: 430, y: 322, escala: 1.1 }],
          labels: ['enxaguar'] },
        { titulo: 'Torce sem esticar', texto: 'Aperta e torce de leve pra tirar o excesso de água. Torcer com muita força deforma a camiseta.', simples: 'Torce de leve.', balao: 'De leve, pra não esticar!', cenario: 'lavanderia',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'camiseta', x: 440, y: 210, escala: 1.0, rotacao: 14, cor: 'menta' }, { tipo: 'gota', x: 440, y: 316, escala: 0.8 }],
          labels: ['torcer de leve'] },
        { titulo: 'Estende no varal', texto: 'Pendura no cabide ou no varal, em lugar com vento. Secar com vento evita cheiro e mofo.', simples: 'Pendura pra secar no vento.', balao: 'Pronto! Agora é secar.', cenario: 'lavanderia',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'varal', x: 448, y: 196, escala: 1.7 }, { tipo: 'sol', x: 566, y: 306, escala: 0.75, opcional: true }],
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
        { titulo: 'Esta é a letra B', texto: 'A letra B tem o som de “bê”. Repara nas duas barriguinhas dela.', simples: 'Letra B, som de bê.', balao: 'B de…?', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'apontando' },
          elementos: [{ tipo: 'cartao', texto: 'B', posicao: 'centro', escala: 1.5 }], labels: ['letra B'] },
        { titulo: 'B de bola', texto: 'BO-la. A palavra bola começa com o som do B.', simples: 'B de bola.', balao: 'BO-la!', cenario: 'quadra',
          axi: { expressao: 'descoberta', pose: 'apontando' },
          elementos: [{ tipo: 'bola', x: 452, y: 222, escala: 1.35 }, { tipo: 'silaba', texto: 'BO', x: 356, y: 116, escala: 0.95 }], labels: ['bola'] },
        { titulo: 'B de banana', texto: 'BA-NA-NA. A banana também começa com B — e tem três pedacinhos: BA, NA, NA.', simples: 'B de banana.', balao: 'BA-NA-NA!', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'segurando' },
          elementos: [{ tipo: 'banana', x: 452, y: 222, escala: 1.35 }, { tipo: 'silaba', texto: 'BA', x: 348, y: 112, escala: 0.9, cor: 'violeta' }], labels: ['banana'] },
        { titulo: 'B de bicicleta', texto: 'BI-CI-CLE-TA. Bicicleta começa com B e é uma palavra comprida, cheia de pedacinhos.', simples: 'B de bicicleta.', balao: 'BI-CI-CLE-TA!', cenario: 'rua',
          axi: { expressao: 'descoberta', pose: 'apontando' },
          elementos: [{ tipo: 'bicicleta', x: 452, y: 238, escala: 1.45 }, { tipo: 'silaba', texto: 'BI', x: 348, y: 112, escala: 0.9, cor: 'pessego' }], labels: ['bicicleta'] },
        { titulo: 'Tudo começa com B', texto: 'Bola, banana e bicicleta: três palavras diferentes, todas começando com o som do B.', simples: 'Bola, banana, bicicleta: tudo com B.', balao: 'Você já sabe o B!', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'cartao', texto: 'B', x: 336, y: 150, escala: 1.05 }, { tipo: 'bola', x: 452, y: 150, escala: 0.85 }, { tipo: 'banana', x: 396, y: 282, escala: 0.85 }, { tipo: 'bicicleta', x: 526, y: 286, escala: 0.9 }],
          labels: ['bola', 'banana', 'bicicleta'] },
      ],
      outros: [{
        titulo: 'Outro B: barco', contexto: 'alfabetizacao',
        etapas: [
          { titulo: 'B de barco', texto: 'BAR-co. Barco também começa com o som do B.', simples: 'B de barco.', balao: 'BAR-co!', cenario: 'natureza',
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
        { titulo: 'Verbo é ação', texto: 'Verbo é a palavra que mostra o que alguém faz. Se dá pra fazer, provavelmente é verbo.', simples: 'Verbo = fazer alguma coisa.', balao: 'O que o Axi faz?', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'pensando' },
          elementos: [{ tipo: 'quadro', texto: 'verbo = ação', posicao: 'centro', escala: 1.25 }], labels: ['verbo', 'ação'] },
        { titulo: 'Correr', texto: '“O Axi corre.” Correr é verbo: mostra a ação de correr.', simples: 'Correr é verbo.', balao: 'Eu corro!', cenario: 'quadra',
          axi: { expressao: 'alegria', pose: 'correndo', posicao: 'centro', escala: 1.12 },
          elementos: [{ tipo: 'silaba', texto: 'correr', x: 520, y: 110, escala: 1.0 }], labels: ['correr'] },
        { titulo: 'Pular', texto: '“O Axi pula.” Pular também é verbo: é uma ação que o corpo faz.', simples: 'Pular é verbo.', balao: 'Eu pulo!', cenario: 'quadra',
          axi: { expressao: 'descoberta', pose: 'pulando', posicao: 'centro', escala: 1.12, animacao: 'pulo-suave' },
          elementos: [{ tipo: 'silaba', texto: 'pular', x: 520, y: 110, escala: 1.0, cor: 'violeta' }], labels: ['pular'] },
        { titulo: 'Ler', texto: '“O Axi lê.” Ler é verbo mesmo parado: a ação acontece nos olhos e na cabeça.', simples: 'Ler é verbo.', balao: 'Eu leio!', cenario: 'biblioteca',
          axi: { expressao: 'concentracao', pose: 'lendo' },
          elementos: [{ tipo: 'silaba', texto: 'ler', x: 470, y: 110, escala: 1.0, cor: 'pessego' }, { tipo: 'lampada', x: 540, y: 250, escala: 0.85, opcional: true }], labels: ['ler'] },
        { titulo: 'Escrever', texto: '“O Axi escreve.” Escrever é verbo: a mão faz a ação de formar palavras.', simples: 'Escrever é verbo.', balao: 'Eu escrevo!', cenario: 'estudo',
          axi: { expressao: 'concentracao', pose: 'escrevendo' },
          elementos: [{ tipo: 'caderno', x: 440, y: 246, escala: 1.25 }, { tipo: 'silaba', texto: 'escrever', x: 492, y: 110, escala: 1.0 }], labels: ['escrever'] },
        { titulo: 'Repara no padrão', texto: 'Correr, pular, ler, escrever: todas mostram ação. É assim que se reconhece um verbo.', simples: 'Tudo isso é ação: é verbo.', balao: 'Ação = verbo!', cenario: 'escola',
          axi: { expressao: 'alegria', pose: 'celebrando' },
          elementos: [{ tipo: 'quadro', texto: 'correr · pular ler · escrever', posicao: 'centro', escala: 1.3 }], labels: ['verbos'] },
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
        { titulo: 'Começa com 5 maçãs', texto: 'Conta comigo: 1, 2, 3, 4, 5 maçãs. Esse é o número de partida.', simples: 'Tem 5 maçãs.', balao: '1, 2, 3, 4, 5!', cenario: 'escola',
          axi: { expressao: 'curiosidade', pose: 'contando' },
          elementos: [{ tipo: 'maca', quantidade: 5, x: 452, y: 216, escala: 1.05 }, { tipo: 'cartao', texto: '5', x: 336, y: 104, escala: 0.85 }],
          labels: ['5 maçãs'] },
        { titulo: 'Tira 2 maçãs', texto: 'Subtrair é tirar. Tira 2 maçãs do grupo — as marcadas com X são as que saem.', simples: 'Tira 2.', balao: 'Tira 2…', cenario: 'escola',
          axi: { expressao: 'concentracao', pose: 'apontando' },
          elementos: [{ tipo: 'maca', quantidade: 3, x: 392, y: 216, escala: 1.05 },
            { tipo: 'maca', x: 520, y: 176, escala: 0.92, cor: 'cinza' }, { tipo: 'xis', x: 520, y: 176, escala: 0.62 },
            { tipo: 'maca', x: 520, y: 272, escala: 0.92, cor: 'cinza' }, { tipo: 'xis', x: 520, y: 272, escala: 0.62 },
            { tipo: 'simbolo', texto: '-', x: 336, y: 104, escala: 0.9 }],
          labels: ['tirar 2'] },
        { titulo: 'Restam 3 maçãs', texto: 'Conta as que ficaram: 1, 2, 3. Sobraram 3 maçãs.', simples: 'Ficaram 3.', balao: 'Sobraram 3!', cenario: 'escola',
          axi: { expressao: 'descoberta', pose: 'contando' },
          elementos: [{ tipo: 'maca', quantidade: 3, x: 452, y: 216, escala: 1.15 }, { tipo: 'cartao', texto: '3', x: 336, y: 104, escala: 0.85, cor: 'verde' }],
          labels: ['restam 3'] },
        { titulo: 'A conta inteira', texto: '5 − 2 = 3. Cinco menos dois é igual a três. O sinal − quer dizer “tirar”.', simples: '5 − 2 = 3.', balao: '5 − 2 = 3', cenario: 'escola',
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
        { titulo: 'Uma laranja inteira', texto: 'Esta laranja está inteira: é 1 inteiro, sem corte nenhum.', simples: 'Laranja inteira.', balao: 'Um inteiro!', cenario: 'cozinha',
          axi: { expressao: 'curiosidade', pose: 'segurando' },
          elementos: [{ tipo: 'laranja', x: 452, y: 214, escala: 1.55 }, { tipo: 'cartao', texto: '1', x: 340, y: 104, escala: 0.85 }], labels: ['inteiro'] },
        { titulo: 'Corta bem no meio', texto: 'Corta a laranja em 2 partes do mesmo tamanho. Partes iguais são o segredo da fração.', simples: 'Corta em 2 partes iguais.', balao: 'Bem no meio!', cenario: 'cozinha',
          axi: { expressao: 'concentracao', pose: 'fazendo' },
          elementos: [{ tipo: 'laranja', x: 452, y: 214, escala: 1.55 }, { tipo: 'seta', direcao: 'baixo', x: 452, y: 96, escala: 0.9 },
            { tipo: 'tesoura', x: 552, y: 140, escala: 0.85, opcional: true }], labels: ['2 partes iguais'] },
        { titulo: 'Cada pedaço é metade', texto: 'Cada pedaço é 1 de 2 partes: escreve 1/2 e lê “um meio” ou “metade”.', simples: 'Cada pedaço é metade: 1/2.', balao: 'Metade = 1/2', cenario: 'cozinha',
          axi: { expressao: 'descoberta', pose: 'apontando' },
          elementos: [{ tipo: 'laranja-metade', x: 392, y: 196, escala: 1.35 }, { tipo: 'laranja-metade', x: 522, y: 196, escala: 1.35 },
            { tipo: 'fracao', partes: 2, destacadas: 1, texto: '1/2', x: 452, y: 312, escala: 0.8 }], labels: ['metade', '1/2'] },
        { titulo: 'Duas metades = 1 inteiro', texto: 'Junta as duas metades e a laranja volta a ser inteira: 1/2 + 1/2 = 1.', simples: 'Duas metades fazem 1 inteiro.', balao: '1/2 + 1/2 = 1', cenario: 'cozinha',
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
        simples: corta(titulo, 140), balao: 'Vamos por partes?',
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
    axi, objeto: (nome, x, y, escala, cor) => OBJETOS[nome]
      ? `<g transform="translate(${num(x, -200, 900, 0)} ${num(y, -200, 700, 0)}) scale(${num(escala, 0.2, 2.5, 1)})">${OBJETOS[nome](CORES[cor])}</g>` : '',
    cenario: nome => CENARIOS[nome] ? CENARIOS[nome]() : CENARIOS.padrao(),
    validarCena, comporCena, selecionar, detectar, extrairPassos,
    botao, opcoes, laboratorio, montar, playerHtml,
    _registro: registro, _novoEstado: novoEstado,
  };
  if (typeof window !== 'undefined') window.AXJ_VISUAL = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
