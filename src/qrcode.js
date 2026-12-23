'use strict';

/*
 * QR Code real, sem dependências (CommonJS, Node >= 18).
 *
 * - Modo byte com o texto codificado em UTF-8 (serve para URL de
 *   verificação e para texto com acentos; a capacidade é contada em
 *   BYTES UTF-8, não em caracteres).
 * - Correção de erro nível M.
 * - Versão automática de 1 a 10, a menor que couber:
 *     versão:    1   2   3   4   5   6    7    8    9   10
 *     bytes máx: 14  26  42  62  84  106  122  152  180  213
 *   Uma URL ASCII de até ~120 caracteres cai na versão 7 (45x45 módulos).
 *   Acima de 213 bytes UTF-8 lança RangeError.
 *
 * qrMatrix(text) -> { version, size, modules }
 *   modules[y][x] é boolean (true = módulo escuro), SEM quiet zone.
 * qrSvg(text, opts) -> string com <svg> inline leve (um único <path>
 *   com corridas horizontais fundidas), quiet zone de 4 módulos por
 *   padrão, role="img", aria-label e <title> escapados.
 *   opts: { size=192, margin=4, dark='#000000', light='#ffffff',
 *           title, label (ou ariaLabel), className, id }
 *   light: null ou 'transparent' omite o fundo.
 */

/* Tabela ECC nível M por versão (índice = versão - 1):
 * [codewords de ECC por bloco, [[nº de blocos, codewords de dados por bloco], ...]] */
const ECC_M = [
  [10, [[1, 16]]],            // V1  dados 16
  [16, [[1, 28]]],            // V2  dados 28
  [26, [[1, 44]]],            // V3  dados 44
  [18, [[2, 32]]],            // V4  dados 64
  [24, [[2, 43]]],            // V5  dados 86
  [16, [[4, 27]]],            // V6  dados 108
  [18, [[4, 31]]],            // V7  dados 124
  [22, [[2, 38], [2, 39]]],   // V8  dados 154
  [22, [[3, 36], [2, 37]]],   // V9  dados 182
  [26, [[4, 43], [1, 44]]],   // V10 dados 216
];
const ALIGNMENT_CENTERS = [
  [], [6, 18], [6, 22], [6, 26], [6, 30],
  [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
];
const REMAINDER_BITS = [0, 7, 7, 7, 7, 7, 0, 0, 0, 0];
const MAX_VERSION = ECC_M.length;

/* ---------- GF(256), polinômio primitivo x^8+x^4+x^3+x^2+1 (0x11D) ---------- */
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function buildGfTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function gfMul(a, b) {
  return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/* Polinômio gerador Reed-Solomon de grau `degree`: coeficientes (sem o
 * termo líder 1) de produto_{i=0}^{degree-1} (x - alpha^i). */
function rsGenerator(degree) {
  // Começa com [1] implícito; multiplica por (x + alpha^i) a cada passo.
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1; // x^0 enquanto o grau ainda não cresceu
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02); // próxima potência de alpha
  }
  return result;
}

/* Resto da divisão de `data` pelo gerador: os codewords de ECC do bloco. */
function rsRemainder(data, generator) {
  const result = new Array(generator.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ result.shift();
    result.push(0);
    for (let i = 0; i < generator.length; i++) {
      result[i] ^= gfMul(generator[i], factor);
    }
  }
  return result;
}

/* ---------- Codificação dos dados ---------- */

function dataCodewordsTotal(version) {
  return ECC_M[version - 1][1].reduce((sum, [count, len]) => sum + count * len, 0);
}

/* Bits de contagem do modo byte: 8 nas versões 1-9, 16 da 10 em diante. */
function charCountBits(version) {
  return version <= 9 ? 8 : 16;
}

function fitsInVersion(byteLength, version) {
  const capacityBits = dataCodewordsTotal(version) * 8;
  return 4 + charCountBits(version) + byteLength * 8 <= capacityBits;
}

function maxBytes(version) {
  return Math.floor((dataCodewordsTotal(version) * 8 - 4 - charCountBits(version)) / 8);
}

function encodeDataCodewords(bytes, version) {
  const capacity = dataCodewordsTotal(version);
  const bits = [];
  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // modo byte
  push(bytes.length, charCountBits(version));
  for (const byte of bytes) push(byte, 8);
  // Terminador + alinhamento ao byte + bytes de preenchimento alternados.
  const capacityBits = capacity * 8;
  push(0, Math.min(4, capacityBits - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) push(pad, 8);
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }
  return codewords;
}

/* Divide em blocos, calcula ECC de cada um e intercala dados e ECC. */
function interleaveWithEcc(dataCodewords, version) {
  const [ecPerBlock, groups] = ECC_M[version - 1];
  const generator = rsGenerator(ecPerBlock);
  const blocks = [];
  let offset = 0;
  for (const [count, len] of groups) {
    for (let i = 0; i < count; i++) {
      const data = dataCodewords.slice(offset, offset + len);
      offset += len;
      blocks.push({ data, ecc: rsRemainder(data, generator) });
    }
  }
  const result = [];
  const maxDataLen = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of blocks) if (i < block.data.length) result.push(block.data[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const block of blocks) result.push(block.ecc[i]);
  }
  return result;
}

/* ---------- Matriz de módulos ---------- */

function makeGrid(size, fill) {
  return Array.from({ length: size }, () => new Array(size).fill(fill));
}

function drawFunctionPatterns(modules, isFunction, version) {
  const size = modules.length;
  const set = (x, y, dark) => {
    if (x >= 0 && x < size && y >= 0 && y < size) {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }
  };
  // Padrões de temporização.
  for (let i = 0; i < size; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  // Localizadores (finders) com separadores, nos três cantos.
  const drawFinder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        // dist 3 = borda escura, 2 = anel claro, <=1 = centro escuro, 4 = separador claro
        set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);
  // Padrões de alinhamento (exceto onde sobreporiam os localizadores).
  const centers = ALIGNMENT_CENTERS[version - 1];
  for (const cy of centers) {
    for (const cx of centers) {
      const overlapsFinder =
        (cx === centers[0] && cy === centers[0]) ||
        (cx === centers[0] && cy === centers[centers.length - 1]) ||
        (cx === centers[centers.length - 1] && cy === centers[0]);
      if (overlapsFinder) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  // Reserva os bits de formato (valor provisório; o real entra após a máscara).
  drawFormatBits(modules, isFunction, 0);
  // Informação de versão (versões >= 7).
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) !== 0;
      set(size - 11 + (i % 3), Math.floor(i / 3), dark);
      set(Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }
}

function drawFormatBits(modules, isFunction, mask) {
  const size = modules.length;
  const set = (x, y, dark) => {
    modules[y][x] = dark;
    if (isFunction) isFunction[y][x] = true;
  };
  // Nível M = 00 nos 2 bits altos; BCH(15,5) com gerador 0x537; máscara 0x5412.
  const data = (0b00 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const bit = (i) => ((bits >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, true); // módulo escuro fixo
}

function placeDataBits(modules, isFunction, codewords, version) {
  const size = modules.length;
  const totalBits = codewords.length * 8 + REMAINDER_BITS[version - 1];
  let bitIndex = 0;
  // Zigue-zague de 2 colunas a partir do canto inferior direito, pulando a coluna 6.
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x] && bitIndex < totalBits) {
          const byte = codewords[bitIndex >>> 3];
          modules[y][x] = byte !== undefined && ((byte >>> (7 - (bitIndex & 7))) & 1) !== 0;
          bitIndex++;
        }
      }
    }
  }
}

const MASK_CONDITIONS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function applyMask(modules, isFunction, mask) {
  const size = modules.length;
  const condition = MASK_CONDITIONS[mask];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isFunction[y][x] && condition(x, y)) modules[y][x] = !modules[y][x];
    }
  }
}

/* Penalidades de máscara da especificação (regras 1 a 4). */
function penaltyScore(modules) {
  const size = modules.length;
  let score = 0;
  const linePenalty = (line) => {
    let s = 0;
    // Regra 1: sequências de 5+ módulos iguais.
    let runColor = line[0];
    let runLen = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) s += 3 + (runLen - 5);
        runColor = line[i];
        runLen = 1;
      }
    }
    // Regra 3: padrão tipo localizador com 4 módulos claros antes ou depois.
    for (let i = 0; i + 11 <= size; i++) {
      let a = true; // 00001011101
      let b = true; // 10111010000
      for (let j = 0; j < 11; j++) {
        const dark = line[i + j];
        if (dark !== (j === 4 || j === 6 || j === 7 || j === 8 || j === 10)) a = false;
        if (dark !== (j === 0 || j === 2 || j === 3 || j === 4 || j === 6)) b = false;
      }
      if (a || b) s += 40;
    }
    return s;
  };
  for (let y = 0; y < size; y++) {
    score += linePenalty(modules[y]);
    score += linePenalty(modules.map((row) => row[y]));
  }
  // Regra 2: blocos 2x2 da mesma cor.
  for (let y = 0; y + 1 < size; y++) {
    for (let x = 0; x + 1 < size; x++) {
      const c = modules[y][x];
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) {
        score += 3;
      }
    }
  }
  // Regra 4: proporção de módulos escuros perto de 50%.
  let darkCount = 0;
  for (const row of modules) for (const cell of row) if (cell) darkCount++;
  const percent = (darkCount * 100) / (size * size);
  const lower = Math.floor(percent / 5) * 5;
  const upper = Math.ceil(percent / 5) * 5;
  score += (Math.min(Math.abs(lower - 50), Math.abs(upper - 50)) / 5) * 10;
  return score;
}

/* ---------- API pública ---------- */

function qrMatrix(text) {
  if (typeof text !== 'string' || text.length === 0) {
    throw new TypeError('qrMatrix: text deve ser uma string não vazia');
  }
  const bytes = Buffer.from(text, 'utf8');
  let version = 0;
  for (let v = 1; v <= MAX_VERSION; v++) {
    if (fitsInVersion(bytes.length, v)) { version = v; break; }
  }
  if (version === 0) {
    throw new RangeError(
      `qrMatrix: texto com ${bytes.length} bytes UTF-8 excede a capacidade ` +
      `de ${maxBytes(MAX_VERSION)} bytes (versão ${MAX_VERSION}, ECC nível M, modo byte)`);
  }
  const size = version * 4 + 17;
  const codewords = interleaveWithEcc(encodeDataCodewords(bytes, version), version);

  const base = makeGrid(size, false);
  const isFunction = makeGrid(size, false);
  drawFunctionPatterns(base, isFunction, version);
  placeDataBits(base, isFunction, codewords, version);

  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row) => row.slice());
    applyMask(candidate, isFunction, mask);
    drawFormatBits(candidate, null, mask);
    const score = penaltyScore(candidate);
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return { version, size, modules: best };
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function checkColor(name, value) {
  if (typeof value !== 'string' || !/^[#a-zA-Z0-9(),.%\s-]+$/.test(value)) {
    throw new TypeError(`qrSvg: opts.${name} deve ser uma cor CSS simples`);
  }
  return value;
}

function qrSvg(text, opts) {
  const options = opts || {};
  const { size: moduleCount, modules } = qrMatrix(text);

  const size = options.size === undefined ? 192 : options.size;
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
    throw new TypeError('qrSvg: opts.size deve ser um número positivo');
  }
  const margin = options.margin === undefined ? 4 : options.margin;
  if (!Number.isInteger(margin) || margin < 0) {
    throw new TypeError('qrSvg: opts.margin deve ser um inteiro >= 0 (quiet zone, padrão 4)');
  }
  const dark = checkColor('dark', options.dark === undefined ? '#000000' : options.dark);
  const light = options.light === undefined ? '#ffffff' : options.light;
  if (light !== null) checkColor('light', light);

  const defaultLabel = `QR Code: ${text}`;
  const label = options.label !== undefined ? options.label
    : options.ariaLabel !== undefined ? options.ariaLabel
    : options.title !== undefined && options.title !== '' ? options.title
    : defaultLabel;
  const title = options.title === undefined ? label : options.title;

  const total = moduleCount + margin * 2;
  // Um único path; corridas horizontais de módulos escuros fundidas.
  let d = '';
  for (let y = 0; y < moduleCount; y++) {
    let x = 0;
    while (x < moduleCount) {
      if (!modules[y][x]) { x++; continue; }
      let end = x + 1;
      while (end < moduleCount && modules[y][end]) end++;
      const len = end - x;
      d += `M${x + margin} ${y + margin}h${len}v1h${-len}z`;
      x = end;
    }
  }

  const attrs = [
    'xmlns="http://www.w3.org/2000/svg"',
    `width="${size}"`,
    `height="${size}"`,
    `viewBox="0 0 ${total} ${total}"`,
    'role="img"',
    `aria-label="${escapeXml(label)}"`,
    'shape-rendering="crispEdges"',
  ];
  if (options.className !== undefined) attrs.push(`class="${escapeXml(options.className)}"`);
  if (options.id !== undefined) attrs.push(`id="${escapeXml(options.id)}"`);

  const background = (light === null || light === 'transparent')
    ? ''
    : `<rect width="${total}" height="${total}" fill="${escapeXml(light)}"/>`;
  const titleElement = title === '' || title === null
    ? ''
    : `<title>${escapeXml(title)}</title>`;

  return `<svg ${attrs.join(' ')}>${titleElement}${background}` +
    `<path d="${d}" fill="${escapeXml(dark)}"/></svg>`;
}

module.exports = { qrSvg, qrMatrix };
