'use strict';
/* Testes estruturais do QR Code (src/qrcode.js), sem dependências.
 * Além da estrutura (localizadores, temporização, formato, versão, SVG),
 * faz a leitura inversa da matriz: lê os bits de formato, desmascara,
 * desintercala os blocos, confere as síndromes Reed-Solomon de cada bloco
 * e o payload byte/UTF-8 recuperado.
 * Na criação, a saída também foi comparada fora do projeto com a
 * biblioteca "qrcode" (segmento byte forçado, ECC M: matriz idêntica) e
 * decodificada com "jsQR" — aqui nada externo é necessário. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const qr = require('../src/qrcode');
const { qrSvg, qrMatrix } = qr;

let total = 0;
function check(nome, fn) {
  fn();
  total++;
  console.log('OK  ' + nome);
}

/* Tabelas da especificação (ECC M), repetidas aqui de propósito para a
 * leitura inversa não depender das tabelas internas da implementação. */
const ECC_M = [
  [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]],
  [24, [[2, 43]]], [16, [[4, 27]]], [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]], [22, [[3, 36], [2, 37]]], [26, [[4, 43], [1, 44]]],
];
const ALIGNMENT = [[], [6, 18], [6, 22], [6, 26], [6, 30],
  [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const REMAINDER = [0, 7, 7, 7, 7, 7, 0, 0, 0, 0];
const MAX_BYTES = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];

/* --- GF(256) mínimo para conferir as síndromes --- */
function gfMul(a, b) {
  let p = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) p ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1d;
    b >>= 1;
  }
  return p;
}
function gfPow2(n) { // alpha^n, alpha = 2
  let r = 1;
  for (let i = 0; i < n; i++) r = gfMul(r, 2);
  return r;
}

/* Mapa dos módulos de função (tudo que não é dado). */
function functionMap(size, version) {
  const map = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (x, y) => { if (x >= 0 && x < size && y >= 0 && y < size) map[y][x] = true; };
  for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) mark(x, y); // canto sup. esq. + formato
  for (let y = 0; y <= 8; y++) for (let x = size - 8; x < size; x++) mark(x, y); // sup. dir.
  for (let y = size - 8; y < size; y++) for (let x = 0; x <= 8; x++) mark(x, y); // inf. esq.
  for (let i = 0; i < size; i++) { mark(i, 6); mark(6, i); } // temporização
  const centers = ALIGNMENT[version - 1];
  for (const cy of centers) for (const cx of centers) {
    const corner = (cx === centers[0] && cy === centers[0]) ||
      (cx === centers[0] && cy === centers[centers.length - 1]) ||
      (cx === centers[centers.length - 1] && cy === centers[0]);
    if (corner) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(cx + dx, cy + dy);
  }
  if (version >= 7) {
    for (let y = 0; y < 6; y++) for (let x = size - 11; x <= size - 9; x++) { mark(x, y); mark(y, x); }
  }
  return map;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/* Lê os 15 bits de formato da primeira cópia e valida BCH + nível M. */
function readFormat(modules) {
  const size = modules.length;
  let bits = 0;
  const put = (i, x, y) => { if (modules[y][x]) bits |= (1 << i); };
  for (let i = 0; i <= 5; i++) put(i, 8, i);
  put(6, 8, 7); put(7, 8, 8); put(8, 7, 8);
  for (let i = 9; i < 15; i++) put(i, 14 - i, 8);
  // Segunda cópia tem que ser igual.
  let bits2 = 0;
  const put2 = (i, x, y) => { if (modules[y][x]) bits2 |= (1 << i); };
  for (let i = 0; i < 8; i++) put2(i, size - 1 - i, 8);
  for (let i = 8; i < 15; i++) put2(i, 8, size - 15 + i);
  assert.strictEqual(bits2, bits, 'cópias dos bits de formato divergem');
  const unmasked = bits ^ 0x5412;
  const data = unmasked >>> 10;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  assert.strictEqual(unmasked & 0x3ff, rem, 'BCH dos bits de formato inválido');
  assert.strictEqual(data >>> 3, 0b00, 'indicador de ECC deveria ser M (00)');
  return data & 0b111; // máscara
}

/* Leitura inversa completa: payload recuperado + síndromes zeradas. */
function decodePayload(text) {
  const { version, size, modules } = qrMatrix(text);
  const mask = readFormat(modules);
  const isFunction = functionMap(size, version);
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
        if (!isFunction[y][x]) {
          bits.push(modules[y][x] !== MASKS[mask](x, y) ? 1 : 0);
        }
      }
    }
  }
  const [ecPerBlock, groups] = ECC_M[version - 1];
  const blockLens = [];
  for (const [count, len] of groups) for (let i = 0; i < count; i++) blockLens.push(len);
  const totalCodewords = blockLens.reduce((a, b) => a + b, 0) + ecPerBlock * blockLens.length;
  assert.strictEqual(bits.length, totalCodewords * 8 + REMAINDER[version - 1],
    'quantidade de módulos de dados não bate com a versão');
  assert.ok(bits.slice(totalCodewords * 8).every((b) => b === 0), 'bits de resto devem ser 0');
  const codewords = [];
  for (let i = 0; i < totalCodewords; i++) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i * 8 + j];
    codewords.push(byte);
  }
  // Desintercala.
  const blocks = blockLens.map((len) => ({ data: new Array(len), ecc: new Array(ecPerBlock) }));
  let idx = 0;
  const maxLen = Math.max(...blockLens);
  for (let i = 0; i < maxLen; i++) {
    blocks.forEach((block, b) => { if (i < blockLens[b]) block.data[i] = codewords[idx++]; });
  }
  for (let i = 0; i < ecPerBlock; i++) {
    blocks.forEach((block) => { block.ecc[i] = codewords[idx++]; });
  }
  assert.strictEqual(idx, totalCodewords);
  // Síndromes Reed-Solomon: bloco (dados+ECC) avaliado em alpha^0..alpha^(ec-1) = 0.
  for (const block of blocks) {
    const all = block.data.concat(block.ecc);
    for (let s = 0; s < ecPerBlock; s++) {
      let acc = 0;
      for (const byte of all) acc = gfMul(acc, gfPow2(s)) ^ byte;
      assert.strictEqual(acc, 0, `síndrome ${s} não zerada (versão ${version})`);
    }
  }
  // Payload: modo byte + contagem + bytes UTF-8 + preenchimento EC/11.
  const dataBits = [];
  for (const block of blocks) for (const byte of block.data) {
    for (let i = 7; i >= 0; i--) dataBits.push((byte >>> i) & 1);
  }
  const read = (pos, len) => dataBits.slice(pos, pos + len).reduce((a, b) => (a << 1) | b, 0);
  assert.strictEqual(read(0, 4), 0b0100, 'modo deveria ser byte (0100)');
  const countBits = version <= 9 ? 8 : 16;
  const count = read(4, countBits);
  const payload = [];
  for (let i = 0; i < count; i++) payload.push(read(4 + countBits + i * 8, 8));
  assert.deepStrictEqual(Buffer.from(payload), Buffer.from(text, 'utf8'),
    'payload recuperado difere do texto original');
  let pos = 4 + countBits + count * 8;
  const terminator = Math.min(4, dataBits.length - pos);
  assert.strictEqual(read(pos, terminator), 0, 'terminador deve ser zeros');
  pos += terminator;
  while (pos % 8 !== 0) assert.strictEqual(dataBits[pos++], 0, 'alinhamento deve ser zeros');
  for (let pad = 0xec; pos < dataBits.length; pad ^= 0xec ^ 0x11) {
    assert.strictEqual(read(pos, 8), pad, 'byte de preenchimento fora do padrão EC/11');
    pos += 8;
  }
  return { version, size, mask };
}

check('exporta somente qrSvg e qrMatrix, sem require no fonte', () => {
  assert.deepStrictEqual(Object.keys(qr).sort(), ['qrMatrix', 'qrSvg']);
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'qrcode.js'), 'utf8');
  assert.ok(!/\brequire\s*\(/.test(src), 'src/qrcode.js não deve ter dependências');
});

check('capacidades por versão (bytes) e versão automática mínima', () => {
  MAX_BYTES.forEach((max, i) => {
    const atMax = qrMatrix('a'.repeat(max));
    assert.strictEqual(atMax.version, i + 1, `${max} bytes deveria ser versão ${i + 1}`);
    assert.strictEqual(atMax.size, (i + 1) * 4 + 17);
    if (i + 1 < MAX_BYTES.length) {
      assert.strictEqual(qrMatrix('a'.repeat(max + 1)).version, i + 2,
        `${max + 1} bytes deveria subir para a versão ${i + 2}`);
    }
  });
  assert.throws(() => qrMatrix('a'.repeat(214)), RangeError);
});

check('URL de verificação de 120 caracteres cabe (versão 7, 45x45)', () => {
  const url = 'https://axjlearn.onrender.com/verificar?c=' + 'x'.repeat(78);
  assert.strictEqual(url.length, 120);
  const m = qrMatrix(url);
  assert.strictEqual(m.version, 7);
  assert.strictEqual(m.size, 45);
});

check('capacidade conta bytes UTF-8, não caracteres', () => {
  assert.strictEqual(qrMatrix('ç'.repeat(7)).version, 1); // 14 bytes
  assert.strictEqual(qrMatrix('ç'.repeat(8)).version, 2); // 16 bytes
  assert.strictEqual(qrMatrix('😀'.repeat(3)).version, 1); // 12 bytes
  assert.strictEqual(qrMatrix('😀'.repeat(4)).version, 2); // 16 bytes
});

check('estrutura: localizadores, separadores, temporização, módulo escuro', () => {
  const { size, modules } = qrMatrix('https://axjlearn.onrender.com/verificar/abc');
  const finder = (ox, oy) => {
    for (let dy = 0; dy < 7; dy++) for (let dx = 0; dx < 7; dx++) {
      const dist = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      assert.strictEqual(modules[oy + dy][ox + dx], dist !== 2,
        `localizador em (${ox},${oy}) módulo (${dx},${dy})`);
    }
  };
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  for (let i = 0; i < 8; i++) { // separadores claros
    assert.strictEqual(modules[7][i], false);
    assert.strictEqual(modules[i][7], false);
    assert.strictEqual(modules[7][size - 1 - i], false);
    assert.strictEqual(modules[size - 1 - i][7], false);
  }
  for (let i = 8; i < size - 8; i++) { // temporização alternada
    assert.strictEqual(modules[6][i], i % 2 === 0);
    assert.strictEqual(modules[i][6], i % 2 === 0);
  }
  assert.strictEqual(modules[size - 8][8], true, 'módulo escuro fixo');
  assert.ok(modules.every((row) => row.length === size &&
    row.every((c) => typeof c === 'boolean')));
});

check('informação de versão (V>=7) com BCH válido nas duas cópias', () => {
  const { version, size, modules } = qrMatrix('a'.repeat(120));
  assert.ok(version >= 7);
  let bits = 0;
  for (let i = 0; i < 18; i++) {
    const a = modules[Math.floor(i / 3)][size - 11 + (i % 3)];
    const b = modules[size - 11 + (i % 3)][Math.floor(i / 3)];
    assert.strictEqual(a, b, 'cópias da informação de versão divergem');
    if (a) bits |= (1 << i);
  }
  assert.strictEqual(bits >>> 12, version);
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  assert.strictEqual(bits & 0xfff, rem);
});

check('leitura inversa: payload, ECC e formato em vários tamanhos/textos', () => {
  const casos = [
    'HELLO WORLD',
    'https://axjlearn.onrender.com/verificar/certificado/abc123',
    'https://axjlearn.onrender.com/verificar?c=' + 'x'.repeat(78), // 120
    'Certificado de Juciléia Gonçalves — çãõ é 😀',
    'a'.repeat(14), 'a'.repeat(62), 'a'.repeat(106), 'a'.repeat(122),
    'a'.repeat(152), 'a'.repeat(180), 'a'.repeat(213),
    '!@#$%^&*()_+-=[]{}|;:,.<>?/~`\'"\\',
  ];
  for (const texto of casos) decodePayload(texto);
});

check('determinístico e sensível ao texto', () => {
  assert.deepStrictEqual(qrMatrix('abc'), qrMatrix('abc'));
  assert.notDeepStrictEqual(qrMatrix('abc').modules, qrMatrix('abd').modules);
});

check('entradas inválidas lançam erro', () => {
  assert.throws(() => qrMatrix(''), TypeError);
  assert.throws(() => qrMatrix(null), TypeError);
  assert.throws(() => qrMatrix(42), TypeError);
  assert.throws(() => qrSvg('abc', { size: 0 }), TypeError);
  assert.throws(() => qrSvg('abc', { size: 'grande' }), TypeError);
  assert.throws(() => qrSvg('abc', { margin: -1 }), TypeError);
  assert.throws(() => qrSvg('abc', { margin: 1.5 }), TypeError);
  assert.throws(() => qrSvg('abc', { dark: 'red"/><script>' }), TypeError);
});

check('SVG: quiet zone, viewBox, path cobre exatamente os módulos escuros', () => {
  const texto = 'https://axjlearn.onrender.com/verificar/abc123';
  const { size, modules } = qrMatrix(texto);
  const svg = qrSvg(texto);
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes(`viewBox="0 0 ${size + 8} ${size + 8}"`), 'quiet zone padrão de 4');
  assert.ok(svg.includes('width="192"') && svg.includes('height="192"'));
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes(`aria-label="QR Code: ${texto}"`));
  assert.ok(svg.includes(`<title>QR Code: ${texto}</title>`));
  assert.ok(svg.includes(`<rect width="${size + 8}" height="${size + 8}" fill="#ffffff"/>`));
  assert.strictEqual((svg.match(/<path /g) || []).length, 1, 'um único path');
  const d = svg.match(/<path d="([^"]+)"/)[1];
  let covered = 0;
  let minCoord = Infinity;
  for (const run of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    covered += Number(run[3]);
    minCoord = Math.min(minCoord, Number(run[1]), Number(run[2]));
  }
  const darkCount = modules.flat().filter(Boolean).length;
  assert.strictEqual(covered, darkCount, 'path deve cobrir todos os módulos escuros');
  assert.strictEqual(minCoord, 4, 'módulos começam após a quiet zone');
});

check('SVG: opções size/margin/cores/título e fundo transparente', () => {
  const svg = qrSvg('abc', {
    size: 96, margin: 2, dark: '#1a0533', light: 'transparent',
    title: 'Verificar certificado', className: 'qr-cert', id: 'qr1',
  });
  assert.ok(svg.includes('width="96"'));
  assert.ok(svg.includes('viewBox="0 0 25 25"')); // V1: 21 + 2*2
  assert.ok(svg.includes('aria-label="Verificar certificado"'));
  assert.ok(svg.includes('<title>Verificar certificado</title>'));
  assert.ok(svg.includes('class="qr-cert"') && svg.includes('id="qr1"'));
  assert.ok(svg.includes('fill="#1a0533"'));
  assert.ok(!svg.includes('<rect'), 'sem fundo quando light é transparent');
  const semTitulo = qrSvg('abc', { title: '', label: 'Só rótulo' });
  assert.ok(!semTitulo.includes('<title>'));
  assert.ok(semTitulo.includes('aria-label="Só rótulo"'));
});

check('SVG: aria-label/title/class/id escapados (sem injeção)', () => {
  const texto = 'https://exemplo.com/?a=1&b=<x>"\'';
  const svg = qrSvg(texto, { className: '"><script>alert(1)</script>', id: 'a"b' });
  assert.ok(!svg.includes('<script>'), 'nada de script injetado');
  assert.ok(!svg.includes('b=<x>'), 'texto cru não pode aparecer');
  assert.ok(svg.includes('a=1&amp;b=&lt;x&gt;&quot;&#39;'));
  assert.ok(svg.includes('class="&quot;&gt;&lt;script&gt;'));
  assert.ok(svg.includes('id="a&quot;b"'));
});

console.log(`\n${total} verificações de QR Code passaram.`);
