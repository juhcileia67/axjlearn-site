'use strict';
/* Teste standalone da Central de Arquivos (src/files.js).
   Sobe um servidor HTTP mínimo com os mesmos helpers do server.js
   (sendJson/readBody/rateLimited), usuários por header x-user e dataDir
   temporário. Rodar: node test/files.js */
const assert = require('assert/strict');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { createFiles, zipList } = require('../src/files');

let checks = 0;
const ok = (cond, msg) => { checks += 1; assert.ok(cond, msg); };
const eq = (a, b, msg) => { checks += 1; assert.equal(a, b, msg); };

/* ---------- ZIP em memória (stored + deflate), com CRC32 ---------- */
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function makeZip(entries) {
  const locals = []; const centrals = []; let offset = 0;
  for (const { name, data, method = 0 } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
    const comp = method === 8 ? zlib.deflateRawSync(raw) : raw;
    const crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, comp);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}
const dataUrl = (mime, buf) => 'data:' + mime + ';base64,' + buf.toString('base64');
const textFile = (name, text) => ({ name, mime: 'text/plain', dataUrl: dataUrl('text/plain', Buffer.from(text, 'utf8')) });

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-files-'));
  const users = {
    ju: { id: 'ju', email: 'ju@exemplo.com' },
    outra: { id: 'outra', email: 'outra@exemplo.com' },
  };
  let axiaOn = false;
  let providerCalls = 0;
  const api = createFiles({
    clean: (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max),
    dataDir,
    saveDb: () => {},
    axiaConfigured: () => axiaOn,
    axiaLimitation: () => 'A AXIA real ainda não está ligada neste servidor: falta cadastrar AXIA_API_KEY e AXIA_MODEL no painel do Render (Environment).',
    axiaSystemMessages: () => [{ role: 'system', content: 'Você é a AXIA.' }],
    axiaProviderChat: async () => {
      providerCalls += 1;
      return JSON.stringify({
        title: 'Fotossíntese resumida', summary: 'Resumo da AXIA sobre fotossíntese e luz.',
        keyPoints: ['Plantas usam luz.'], headings: ['Fotossíntese'],
        keywords: ['fotossintese', 'luz'], suggestedTags: ['biologia'],
        suggestedCategory: 'documento', studyQuestions: ['Como a luz participa?'],
      });
    },
    parseJsonObject: text => { try { return JSON.parse(text); } catch { return null; } },
  });

  /* helpers iguais aos do server.js */
  const buckets = new Map();
  const rateLimited = (key, limit, windowMs) => {
    const now = Date.now();
    const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
    arr.push(now); buckets.set(key, arr);
    return arr.length > limit;
  };
  const sendJson = (req, res, status, obj) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(obj));
  };
  const readBody = (req, maxBytes = 512 * 1024) => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > maxBytes) { const e = new Error('grande demais'); e.status = 413; reject(e); req.destroy(); }
      else chunks.push(c);
    });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('json inválido')); } });
    req.on('error', reject);
  });
  const analyzeCreates = [];
  const onAnalyzeCreate = (u, draft) => {
    analyzeCreates.push({ userId: u.id, draft });
    return draft.kind === 'material'
      ? 'material de estudo em Meus Estudos (' + draft.material.title + ')'
      : 'curso personalizado na sua biblioteca (' + draft.course.title + ')';
  };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const user = users[req.headers['x-user']] || null;
    const handled = await api.handle(req, res, url, user, { sendJson, readBody, rateLimited, onAnalyzeCreate });
    if (!handled && !res.writableEnded) sendJson(req, res, 404, { ok: false, erro: 'fora de /api/files' });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (method, route, { user = 'ju', body, redirect = 'follow' } = {}) => {
    const r = await fetch(base + route, {
      method, redirect,
      headers: { 'content-type': 'application/json', ...(user ? { 'x-user': user } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const buf = Buffer.from(await r.arrayBuffer());
    let json = null;
    try { json = JSON.parse(buf.toString('utf8')); } catch { /* binário */ }
    return { status: r.status, headers: r.headers, buf, json };
  };

  try {
    /* sem login / rota de fora */
    eq((await call('GET', '/api/files', { user: null })).status, 401, 'sem login é 401');
    eq((await call('GET', '/api/outra-coisa')).status, 404, 'rota fora devolve false');

    /* lista vazia + limites honestos */
    let r = await call('GET', '/api/files');
    eq(r.status, 200); eq(r.json.items.length, 0); eq(r.json.folders.length, 0);
    eq(r.json.usage.usedBytes, 0); ok(r.json.quota.quotaBytes > 0, 'quota presente');
    ok(/efêmero/.test(r.json.limits.note), 'limits.note avisa Render free efêmero');
    eq(r.json.limits.maxFileMb, 10, 'padrão 10MB');
    ok(r.json.limits.acceptedExtensions.includes('7z'), 'formatos listados');

    /* pastas e subpastas */
    r = await call('POST', '/api/files/folders', { body: { name: 'Estudos' } });
    eq(r.status, 201); const estudos = r.json.folder;
    r = await call('POST', '/api/files/folders', { body: { name: 'Biologia', parentId: estudos.id } });
    eq(r.status, 201); const biologia = r.json.folder;
    eq(biologia.parentId, estudos.id);
    r = await call('PUT', '/api/files/folders/' + estudos.id, { body: { parentId: biologia.id } });
    eq(r.status, 400, 'ciclo de pasta recusado');
    r = await call('PUT', '/api/files/folders/' + biologia.id, { body: { name: 'Biologia celular' } });
    eq(r.json.folder.name, 'Biologia celular', 'renomear pasta');
    eq((await call('POST', '/api/files/folders', { body: { name: 'X', parentId: 'nao-existe' } })).status, 404);

    /* ZIP em memória: stored + deflate + traversal + binário */
    const zipBuf = makeZip([
      { name: 'notas.txt', data: '# Fotossíntese\n\nA fotossíntese usa luz do sol para produzir energia nas plantas verdes. '.repeat(4) },
      { name: 'pasta/codigo.js', data: 'function fotossintese(luz) { return luz * 2; }\n', method: 8 },
      { name: 'foto.bin', data: Buffer.from([0, 1, 2, 3, 255]) },
      { name: '../evil.txt', data: 'não pode' },
    ]);
    const listed = zipList(zipBuf);
    eq(listed.length, 4, 'zipList lista 4');
    eq(listed.find(e => e.name === '../evil.txt').safe, false, 'traversal marcado inseguro');
    eq(listed.find(e => e.name === 'pasta/codigo.js').method, 8);
    eq(listed.find(e => e.name === 'notas.txt').previewable, true, 'entrada texto previewable');
    eq(listed.find(e => e.name === '../evil.txt').previewable, false);
    eq(listed.find(e => e.name === 'foto.bin').previewable, false);

    r = await call('POST', '/api/files/items', { body: {
      name: 'Material de biologia', folderId: biologia.id, category: 'documento',
      tags: ['biologia', 'prova'], favorite: true, storage: 'plataforma',
      file: { name: 'material.zip', mime: 'application/zip', dataUrl: dataUrl('application/zip', zipBuf) },
    } });
    eq(r.status, 201, 'upload zip: ' + JSON.stringify(r.json));
    const zipItem = r.json.item;
    eq(zipItem.ext, '.zip', 'ext público com ponto (convenção studies/front)'); eq(zipItem.size, zipBuf.length);
    eq(zipItem.versionCount, 1); ok(zipItem.file.sha256, 'sha256 guardado');
    ok(!JSON.stringify(zipItem).includes('blobName'), 'blobName não vaza no público');
    ok(r.json.usage.usedBytes >= zipBuf.length, 'uso conta o blob');

    /* listar / buscar / filtrar */
    r = await call('GET', '/api/files?q=fotoss%C3%ADntese');
    eq(r.json.items.length, 0, 'busca é por metadado, não conteúdo (ainda sem análise)');
    r = await call('GET', '/api/files?q=biologia&folderId=' + biologia.id + '&category=documento&tag=prova&favorite=1');
    eq(r.json.items.length, 1, 'filtros combinados acham o zip');
    eq(r.json.folders.length, 2, 'pastas vêm junto');
    r = await call('GET', '/api/files?folderId=root');
    eq(r.json.items.length, 0, 'raiz vazia por enquanto');
    r = await call('GET', '/api/files', { user: 'outra' });
    eq(r.json.items.length, 0, 'outra conta não vê nada');

    /* download dono vs outro usuário */
    r = await call('GET', '/api/files/items/' + zipItem.id + '/download');
    eq(r.status, 200); ok(r.buf.equals(zipBuf), 'download devolve os mesmos bytes');
    ok(/attachment/.test(r.headers.get('content-disposition')), 'download é attachment');
    eq(r.headers.get('x-content-type-options'), 'nosniff');
    eq((await call('GET', '/api/files/items/' + zipItem.id + '/download', { user: 'outra' })).status, 404,
      'download de outro usuário é 404');
    eq((await call('GET', '/api/files/items/' + zipItem.id, { user: 'outra' })).status, 404);

    /* preview zip = listagem; archive lista + prévia de entrada */
    r = await call('GET', '/api/files/items/' + zipItem.id + '/preview');
    eq(r.json.previewKind, 'archive'); eq(r.json.entryCount, 4);
    ok(r.json.totalDeclaredBytes > 0, 'total declarado presente');
    r = await call('GET', '/api/files/items/' + zipItem.id + '/archive');
    eq(r.status, 200); eq(r.json.explorable, true); eq(r.json.entries.length, 4);
    r = await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=' + encodeURIComponent('notas.txt'));
    eq(r.status, 200); ok(/Fotossíntese/.test(r.json.previewText), 'prévia texto da entrada');
    r = await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=' + encodeURIComponent('pasta/codigo.js'));
    ok(/function fotossintese/.test(r.json.previewText), 'entrada deflate descomprime');
    eq((await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=' + encodeURIComponent('../evil.txt'))).status,
      400, 'traversal recusado');
    eq((await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=' + encodeURIComponent('/etc/passwd'))).status,
      400, 'caminho absoluto recusado');
    eq((await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=foto.bin')).status, 415,
      'entrada binária sem prévia');
    eq((await call('GET', '/api/files/items/' + zipItem.id + '/archive?entry=nao-tem.txt')).status, 404);

    /* texto: upload, renomear/tags/favorito/mover, preview JSON */
    const txtV1 = '# Fotossíntese\n\nA fotossíntese é o processo em que plantas usam luz, água e gás carbônico para produzir energia e oxigênio. '.repeat(3);
    r = await call('POST', '/api/files/items', { body: {
      folderId: biologia.id, tags: ['resumo'],
      file: textFile('resumo.txt', txtV1),
    } });
    eq(r.status, 201); const txtItem = r.json.item;
    eq(txtItem.name, 'resumo.txt', 'nome cai pro nome do arquivo');
    eq(txtItem.category, 'texto', 'categoria inferida');
    r = await call('PUT', '/api/files/items/' + txtItem.id, { body: {
      name: 'Resumo fotossíntese', category: 'documento', tags: ['biologia', 'resumo'], favorite: true,
    } });
    eq(r.json.item.name, 'Resumo fotossíntese'); eq(r.json.item.favorite, true);
    eq(r.json.item.tags.length, 2);
    r = await call('GET', '/api/files/items/' + txtItem.id + '/preview');
    eq(r.json.previewKind, 'text'); ok(/fotossíntese/.test(r.json.previewText), 'previewText do txt');
    eq((await call('PUT', '/api/files/items/' + txtItem.id, { body: { folderId: 'nao-existe' } })).status, 404);

    /* nova versão com blob próprio + download da antiga */
    const txtV2 = txtV1 + '\n\nVersão nova com clorofila e luz do sol.';
    r = await call('POST', '/api/files/items/' + txtItem.id + '/version', { body: { file: textFile('resumo-v2.txt', txtV2), note: 'revisado' } });
    eq(r.status, 201); eq(r.json.item.versionCount, 2); eq(r.json.version.version, 2);
    const oldVersionId = r.json.item.versions[0].id;
    r = await call('GET', '/api/files/items/' + txtItem.id + '/download');
    eq(r.buf.toString('utf8'), txtV2, 'download é a versão atual');
    r = await call('GET', '/api/files/items/' + txtItem.id + '/download?version=' + oldVersionId);
    eq(r.buf.toString('utf8'), txtV1, 'download ?version= traz a antiga');
    eq((await call('GET', '/api/files/items/' + txtItem.id + '/download?version=nao-existe')).status, 404);

    /* AXIA: sem autorização 400; com autorização fallback honesto + drafts */
    eq((await call('POST', '/api/files/items/' + txtItem.id + '/analyze', { body: { goal: 'estudar' } })).status,
      400, 'analyze sem authorize é 400');
    eq(providerCalls, 0);
    r = await call('POST', '/api/files/items/' + txtItem.id + '/analyze', { body: {
      authorize: true, goal: 'preparar pra prova de biologia', create: 'material',
    } });
    eq(r.status, 200, JSON.stringify(r.json));
    eq(r.json.provider, 'fallback-local', 'sem AXIA é fallback-local');
    ok(/AXIA_API_KEY/.test(r.json.limitation), 'limitação honesta');
    ok(r.json.analysis.keywords.includes('fotossintese'), 'keywords locais: ' + r.json.analysis.keywords);
    ok(r.json.materialDraft && /fotossíntese/i.test(r.json.materialDraft.extractedText), 'materialDraft com texto');
    eq(r.json.courseDraft, null);
    eq(r.json.draft.title, r.json.materialDraft.title);
    ok(/material de estudo/.test(r.json.created), 'onAnalyzeCreate do pai vira created');
    eq(analyzeCreates[0].draft.kind, 'material');
    ok(analyzeCreates[0].draft.material.extractedText.length > 0, 'envelope material p/ studies');
    ok(r.json.analysis.text.length > 0 && r.json.analysis.topics.length > 0, 'analysis.text/topics p/ front');
    r = await call('POST', '/api/files/items/' + zipItem.id + '/analyze', { body: {
      authorize: true, goal: 'curso de biologia', create: 'curso',
    } });
    eq(r.json.provider, 'fallback-local');
    ok(r.json.courseDraft.modules[0].lessons.length >= 1, 'courseDraft com módulos/aulas');
    eq(r.json.courseDraft.sourceFileId, zipItem.id);
    ok(/curso personalizado/.test(r.json.created), 'curso criado pelo pai');
    eq(analyzeCreates[1].draft.kind, 'curso');
    ok(analyzeCreates[1].draft.course.modules.length >= 1);
    ok(r.json.analysis.structure.entryCount === 4, 'estrutura do zip na análise');
    ok(r.json.analysis.extractedChars > 0, 'texto das entradas do zip extraído');
    eq((await call('POST', '/api/files/items/' + txtItem.id + '/analyze', { body: { authorize: true, create: 'outra-coisa' } })).status, 400);
    r = await call('GET', '/api/files?q=fotossintese');
    ok(r.json.items.length >= 1, 'busca acha pela análise guardada');

    /* AXIA configurada usa o provider (mock) */
    axiaOn = true;
    r = await call('POST', '/api/files/items/' + txtItem.id + '/analyze', { body: { authorize: true } });
    eq(r.json.provider, 'axia'); eq(providerCalls, 1);
    ok(/AXIA/.test(r.json.analysis.summary));
    axiaOn = false;

    /* formato recusado + magic bytes */
    r = await call('POST', '/api/files/items', { body: { file: { name: 'virus.exe', mime: 'application/octet-stream', dataUrl: dataUrl('application/octet-stream', Buffer.from('MZ1234')) } } });
    eq(r.status, 415, '.exe recusado');
    r = await call('POST', '/api/files/items', { body: { file: { name: 'falso.pdf', mime: 'application/pdf', dataUrl: dataUrl('application/pdf', Buffer.from('não é pdf de verdade')) } } });
    eq(r.status, 415, 'magic bytes de PDF conferidos');
    r = await call('POST', '/api/files/items', { body: { file: { name: 'falso.zip', mime: 'application/zip', dataUrl: dataUrl('application/zip', Buffer.from('texto puro')) } } });
    eq(r.status, 415, 'magic bytes de ZIP conferidos');

    /* SVG: preview texto JSON, nunca inline */
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><text>oi</text></svg>';
    r = await call('POST', '/api/files/items', { body: { file: { name: 'desenho.svg', mime: 'image/svg+xml', dataUrl: dataUrl('image/svg+xml', Buffer.from(svg)) } } });
    eq(r.status, 201); const svgItem = r.json.item;
    r = await call('GET', '/api/files/items/' + svgItem.id + '/preview');
    eq(r.json.previewKind, 'text', 'SVG preview é texto');
    ok(/<svg/.test(r.json.previewText));
    ok(/application\/json/.test(r.headers.get('content-type')), 'SVG não vai inline');
    r = await call('GET', '/api/files/items/' + svgItem.id + '/download');
    ok(/attachment/.test(r.headers.get('content-disposition')), 'SVG download attachment');

    /* imagem: preview JSON (kind) + inline binário */
    const pngBuf = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from([0, 0, 0, 0])]);
    r = await call('POST', '/api/files/items', { body: { file: { name: 'foto.png', mime: 'image/png', dataUrl: dataUrl('image/png', pngBuf) } } });
    eq(r.status, 201); const pngItem = r.json.item;
    r = await call('GET', '/api/files/items/' + pngItem.id + '/preview');
    eq(r.json.kind, 'image'); ok(/inline=1/.test(r.json.inlineUrl));
    r = await call('GET', '/api/files/items/' + pngItem.id + '/preview?inline=1');
    eq(r.status, 200); ok(r.buf.equals(pngBuf), 'inline devolve a imagem');
    ok(/inline/.test(r.headers.get('content-disposition')));
    eq(r.headers.get('content-type'), 'image/png');
    r = await call('GET', '/api/files/items/' + svgItem.id + '/preview?inline=1');
    eq(r.json.previewKind, 'text', 'SVG nem com inline=1 renderiza');

    /* RAR guardado com limitação honesta */
    const rarBuf = Buffer.concat([Buffer.from('Rar!\x1a\x07\x01\x00', 'latin1'), Buffer.from([1, 2, 3, 4])]);
    r = await call('POST', '/api/files/items', { body: { file: { name: 'backup.rar', mime: 'application/vnd.rar', dataUrl: dataUrl('application/vnd.rar', rarBuf) } } });
    eq(r.status, 201, 'RAR aceito: ' + JSON.stringify(r.json));
    const rarItem = r.json.item;
    ok(/exploração interna não é feita/.test(rarItem.limitation), 'limitação RAR no item');
    r = await call('GET', '/api/files/items/' + rarItem.id + '/archive');
    eq(r.json.explorable, false); eq(r.json.entries.length, 0);
    eq((await call('GET', '/api/files/items/' + rarItem.id + '/archive?entry=x.txt')).status, 415);
    r = await call('GET', '/api/files/items/' + rarItem.id + '/preview');
    eq(r.json.explorable, false);

    /* link externo */
    r = await call('POST', '/api/files/items', { body: {
      name: 'Vídeo da aula.mp4', storage: 'externo',
      externalUrl: 'https://exemplo.com/aulas/video.mp4', category: 'video', tags: ['aula'],
    } });
    eq(r.status, 201); const extItem = r.json.item;
    eq(extItem.size, 0); eq(extItem.versionCount, 0);
    r = await call('GET', '/api/files/items/' + extItem.id + '/preview');
    eq(r.json.previewKind, 'external');
    r = await call('GET', '/api/files/items/' + extItem.id + '/download', { redirect: 'manual' });
    eq(r.status, 302); eq(r.headers.get('location'), 'https://exemplo.com/aulas/video.mp4');
    eq((await call('POST', '/api/files/items', { body: { storage: 'externo', externalUrl: 'javascript:alert(1)' } })).status, 400,
      'URL externa só http(s)');
    r = await call('POST', '/api/files/items/' + extItem.id + '/analyze', { body: { authorize: true } });
    eq(r.status, 200); ok(r.json.analysis.limitations.some(l => /link externo|metadados/.test(l)),
      'análise de externo é só metadados, sem baixar URL');

    /* lixeira / restaurar */
    r = await call('POST', '/api/files/items/' + svgItem.id + '/trash');
    eq(r.json.item.trashed, true);
    r = await call('GET', '/api/files');
    ok(!r.json.items.some(i => i.id === svgItem.id), 'lixeira fora da lista padrão');
    r = await call('GET', '/api/files?trash=1');
    ok(r.json.items.some(i => i.id === svgItem.id), 'trash=1 mostra a lixeira');
    r = await call('POST', '/api/files/items/' + svgItem.id + '/restore');
    eq(r.json.item.trashed, false);

    /* bulk: favorite / move / trash / restore / delete */
    r = await call('POST', '/api/files/bulk', { body: { ids: [svgItem.id, rarItem.id, 'nao-existe'], action: 'favorite' } });
    eq(r.json.affected, 2); eq(r.json.notFound.length, 1);
    r = await call('POST', '/api/files/bulk', { body: { ids: [svgItem.id], action: 'move', folderId: estudos.id } });
    eq(r.json.affected, 1);
    r = await call('GET', '/api/files/items/' + svgItem.id);
    eq(r.json.item.folderId, estudos.id); eq(r.json.item.favorite, true);
    r = await call('POST', '/api/files/bulk', { body: { ids: [svgItem.id, rarItem.id], action: 'trash' } });
    eq(r.json.affected, 2);
    r = await call('POST', '/api/files/bulk', { body: { ids: [svgItem.id], action: 'restore' } });
    eq(r.json.affected, 1);
    eq((await call('POST', '/api/files/bulk', { body: { ids: [svgItem.id], action: 'explodir' } })).status, 400);
    const blobsBefore = fs.readdirSync(path.join(dataDir, 'files', 'ju')).length;
    r = await call('POST', '/api/files/bulk', { body: { ids: [rarItem.id], action: 'delete' } });
    eq(r.json.affected, 1);
    eq(fs.readdirSync(path.join(dataDir, 'files', 'ju')).length, blobsBefore - 1, 'bulk delete apaga blob');
    eq((await call('GET', '/api/files/items/' + rarItem.id + '/download')).status, 404);

    /* apagar pasta: itens pra raiz, subpastas sobem */
    r = await call('DELETE', '/api/files/folders/' + estudos.id);
    eq(r.status, 200);
    ok(r.json.movedItemsToRoot >= 1, 'itens foram pra raiz');
    ok(r.json.movedSubfoldersUp >= 1, 'subpasta subiu');
    r = await call('GET', '/api/files/items/' + svgItem.id);
    eq(r.json.item.folderId, null, 'item na raiz depois de apagar a pasta');
    r = await call('GET', '/api/files/folders');
    eq(r.json.folders.find(x => x.id === biologia.id).parentId, null, 'subpasta subiu pra raiz');

    /* delete definitivo apaga blobs (todas as versões) */
    const blobsMid = fs.readdirSync(path.join(dataDir, 'files', 'ju')).length;
    r = await call('DELETE', '/api/files/items/' + txtItem.id);
    eq(r.status, 200);
    eq(fs.readdirSync(path.join(dataDir, 'files', 'ju')).length, blobsMid - 2, 'duas versões apagadas do disco');
    eq((await call('GET', '/api/files/items/' + txtItem.id)).status, 404);

    /* quota (env dinâmico) e tamanho máximo */
    process.env.FILES_USER_QUOTA_MB = '0.001'; // ~1KB: uso atual + upload passa disso
    try {
      r = await call('POST', '/api/files/items', { body: { file: textFile('grande.txt', 'x'.repeat(5000)) } });
      eq(r.status, 413, 'quota estourada é 413: ' + JSON.stringify(r.json));
      ok(/limite/.test(r.json.erro), 'erro de quota explica');
      r = await call('GET', '/api/files');
      ok(r.json.usage.usedBytes + 5000 > r.json.usage.quotaBytes, 'uso + upload acima da quota reduzida');
    } finally { delete process.env.FILES_USER_QUOTA_MB; }
    process.env.FILES_MAX_FILE_MB = '0.01';
    try {
      r = await call('POST', '/api/files/items', { body: { file: textFile('grande.txt', 'x'.repeat(20000)) } });
      eq(r.status, 413, 'arquivo acima do máximo é 413');
    } finally { delete process.env.FILES_MAX_FILE_MB; }

    /* estado final coerente */
    r = await call('GET', '/api/files?trash=all');
    ok(r.json.items.some(i => i.id === zipItem.id), 'zip continua lá');
    ok(users.ju.files.items.length === r.json.items.length, 'user.files é a fonte');
    eq(users.outra.files.items.length, 0, 'conta outra intacta');
    const pub = api.publicFiles(users.ju);
    ok(pub.limits.note && pub.usage && pub.folders.length >= 1, 'publicFiles completo');
    eq(api.emptyFiles().items.length, 0);

    console.log('files: ' + checks + ' verificações OK');
  } finally {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dataDir, { recursive: true, force: true });
    delete process.env.FILES_USER_QUOTA_MB;
    delete process.env.FILES_MAX_FILE_MB;
  }
}

main().catch(e => { console.error(e); process.exit(1); });
