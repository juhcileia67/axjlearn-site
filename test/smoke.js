'use strict';
/* Teste local completo do servidor/IA:
   - provedor mock OpenAI-compatible (chat, visão image_url, stream SSE,
     plano JSON, erro e timeout) provando a IA real configurável por env;
   - sem chave: fallback-local honesto dizendo exatamente o que falta;
   - contas/Google/pareamento/sync/conversas/memória/certificado;
   - migração de schema antigo, escrita atômica com .bak, dados preservados. */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs'); const os = require('os'); const path = require('path');
const crypto = require('crypto');
const { COURSES } = require('../src/content');

const SERVER = path.join(__dirname, '..', 'server.js');
const assetVersion = (fs.readFileSync(SERVER, 'utf8').match(/ASSET_VERSION = '([^']+)'/) || [])[1];
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-test-'));
const dataDirRate = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-rate-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
function check(nome, ok) { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; }

/* Banco antigo (schema v1, sem schemaVersion) para provar a migração. */
const salt = 'salt-de-teste';
const seedUser = {
  id: 'usuario-antigo', name: 'Antiga', email: 'antiga@exemplo.com',
  passwordHash: salt + ':' + crypto.scryptSync('senha-antiga-123', salt, 64).toString('hex'),
  createdAt: 1700000000000, campoExtraDoUsuario: 'preservar',
  state: { profile: { nome: 'Antiga' }, progress: { 'guia:arroz': 'done' }, notes: ['nota antiga'], campoDesconhecido: 123 },
};
fs.writeFileSync(path.join(dataDir, 'axjlearn-db.json'),
  JSON.stringify({ users: [seedUser], sessions: [], pairingCodes: [], devices: [] }));

/* Provedor mock compatível com OpenAI. */
const providerRequests = [];
const mockAxia = http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const parsed = JSON.parse(body || '{}');
    providerRequests.push({ ...parsed, authorization: req.headers.authorization });
    const all = JSON.stringify(parsed.messages || []);
    const json = obj => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const reply = content => json({ choices: [{ message: { content } }] });
    if (all.includes('ERRO_PROVEDOR')) { res.writeHead(500, { 'Content-Type': 'application/json' }); return res.end('{"error":"boom"}'); }
    if (all.includes('DEMORA_PROVEDOR')) return setTimeout(() => reply('tarde demais'), 1500);
    if (parsed.stream && !all.includes('SEM_STREAM')) {
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Olá ' } }] }) + '\n\n');
      res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'mundo' } }] }) + '\n\n');
      res.write('data: [DONE]\n\n');
      return res.end();
    }
    if (all.includes('coordenadas normalizadas')) {
      return reply(JSON.stringify({
        text: 'Toca no botão Exportar, ali no canto.',
        target: { x: 1.4, y: -0.2, label: 'Botão Exportar', shape: 'arrow' },
        stepComplete: false, confidence: 1.7,
      }));
    }
    if (all.includes('ARTEFATO_ESTUDOS')) {
      const action = (all.match(/action=([a-z]+)/) || [])[1] || 'resumo';
      return reply(JSON.stringify({
        title: 'Artefato ' + action + ' da AXIA',
        text: 'Texto de estudo gerado pela AXIA de teste para ' + action + '.',
        items: ['Ponto um', 'Ponto dois'],
        flashcards: [{ front: 'O que é contrato?', back: 'Acordo de vontades.' }],
        questions: [{ prompt: 'Explique contrato com tuas palavras.', hint: 'Pensa nas partes.', options: [], answer: 'GABARITO_SECRETO', gabarito: 'GABARITO_SECRETO' }],
        nodes: [{ label: 'Contrato', children: ['Partes', 'Objeto'] }, { label: 'Responsabilidade', children: ['Dano'] }],
        edges: [{ from: 'Contrato', to: 'Responsabilidade', label: 'pode gerar' }],
      }));
    }
    if (all.includes('Crie um curso completo e universal')) {
      const goal = (all.match(/objetivo: \\"([^\\"]+)\\"/) || [])[1] || 'assunto';
      return reply(JSON.stringify({
        title: 'Plano de ' + goal,
        diagnosticQuestions: ['O que tu já sabe de ' + goal + '?'],
        modules: [{ title: 'Fundamentos de ' + goal, lessons: [
          { title: 'Começando em ' + goal, objective: 'Entender a base', material: 'A base de qualquer assunto novo começa separando o que é conceito, o que é exemplo e o que é prática. Conceito é a ideia que se repete em situações diferentes; exemplo é uma situação concreta onde essa ideia aparece; prática é você agir e conferir o resultado. Exemplo: ao aprender a somar frações, o conceito é juntar partes do mesmo tamanho; 1/4 + 2/4 = 3/4 mostra quatro partes iguais e três delas tomadas. Erro comum é somar também os denominadores e responder 3/8, como se o tamanho das partes tivesse mudado. Antes de avançar, explique com suas palavras por que o denominador continua 4 e resolva 2/5 + 1/5 conferindo pelo desenho.', exercise: 'Praticar a base' },
        ] }],
        project: 'Projeto final de ' + goal,
        assessment: { criteria: ['Demonstrar domínio de ' + goal] },
        experiences: ['Praticar ' + goal + ' no mundo real'],
      }));
    }
    return reply('resposta do provedor de teste');
  });
});

let child = null;
async function startServer(port, envExtra, dir = dataDir) {
  const env = { ...process.env, PORT: String(port), DATA_DIR: dir, SESSION_SECRET: 'teste-local' };
  delete env.AXIA_API_KEY; delete env.AXIA_MODEL; delete env.AXIA_BASE_URL; delete env.AXIA_PROVIDER; delete env.GOOGLE_CLIENT_ID; delete env.DATABASE_URL;
  child = spawn(process.execPath, [SERVER], { env: { ...env, ...envExtra }, stdio: 'pipe' });
  child.stderr.on('data', d => process.stderr.write('[server] ' + d));
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return base; } catch {}
    await sleep(150);
  }
  throw new Error('servidor não subiu na porta ' + port);
}
async function stopServer() {
  if (!child) return;
  const c = child; child = null;
  c.kill('SIGTERM');
  await Promise.race([new Promise(r => c.on('exit', r)), sleep(2000).then(() => c.kill('SIGKILL'))]);
}
const post = (base, route, body, headers = {}) => fetch(base + route, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
});
const put = (base, route, body, headers = {}) => fetch(base + route, {
  method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
});
async function sseEvents(res) {
  const text = await res.text();
  return text.split('\n').filter(l => l.startsWith('data:')).map(l => JSON.parse(l.slice(5).trim()));
}

(async () => {
  try {
    await new Promise(r => mockAxia.listen(0, '127.0.0.1', r));
    const mockUrl = 'http://127.0.0.1:' + mockAxia.address().port + '/v1';

    /* ============ FASE A: IA real ligada no provedor mock ============ */
    let BASE = await startServer(3217, {
      GOOGLE_CLIENT_ID: '', AXIA_API_KEY: 'chave-de-teste', AXIA_MODEL: 'modelo-teste',
      AXIA_BASE_URL: mockUrl, AXIA_TIMEOUT_MS: '600', AXIA_RATE_LIMIT_PER_10MIN: '500', STUDIES_MAX_FILE_MB: '1',
    });
    let r, d;
    r = await fetch(BASE + '/api/health'); d = await r.json();
    check('health: AXIA ligada, provider axia, modelo exposto sem chave',
      d.axiaLigada === true && d.axia.provider === 'axia' && d.axia.model === 'modelo-teste' && !JSON.stringify(d).includes('chave-de-teste'));
    check('health: persistência JSON atômica schema v10', d.persistence.schemaVersion === 10 && d.persistence.atomicWrite === true && d.persistence.backup === true);
    check('Google desligado sem GOOGLE_CLIENT_ID (honesto)', d.googleLigado === false);
    r = await fetch(BASE + '/api/auth/google/config'); d = await r.json();
    check('config do Google não expõe ID quando desligado', r.ok && d.enabled === false && d.clientId === null);
    r = await post(BASE, '/api/auth/google', { credential: 'token-falso' }); d = await r.json();
    check('endpoint Google recusa honesto sem Client ID (503)', r.status === 503 && /sendo ligado/.test(d.erro || ''));

    r = await fetch(BASE + '/'); const html = await r.text();
    check('página inicial abre com bolha da AXIA', r.ok && html.includes('AXJLearn') && html.includes('id="axiaBolha"'));
    check('sem Client ID não carrega script do Google à toa', !html.includes('accounts.google.com/gsi/client'));
    r = await fetch(BASE + '/app.js?v=' + assetVersion, { headers: { 'Accept-Encoding': 'gzip' } });
    await r.arrayBuffer();
    check('asset versionado comprimido e imutável', r.headers.get('content-encoding') === 'gzip' && /immutable/.test(r.headers.get('cache-control') || ''));
    r = await fetch(BASE + '/assets/logo-axjlearn.jpg');
    const logoBytes = Buffer.from(await r.arrayBuffer());
    const logoOriginal = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'logo-axjlearn.jpg'));
    check('logo serve exata, sem alteração', r.ok && logoBytes.equals(logoOriginal));
    check('DOM: nav Meus Estudos + bolha com ferramentas/mic/menu (sem duplicar expandir)',
      html.includes('data-nav="estudos"') && html.includes('id="bolhaFerramentas"') &&
      html.includes('id="bolhaMicrofone"') && html.includes('id="bolhaMenu"') &&
      html.includes('Meus Estudos') && !html.includes('id="bolhaExpandir"') &&
      html.includes('/estudos.js?v=' + assetVersion));
    r = await fetch(BASE + '/estudos.js?v=' + assetVersion); const estudosJs = await r.text();
    check('DOM: área Meus Estudos completa no cliente',
      estudosJs.includes('views.estudos') && estudosJs.includes('Modo Imersão') &&
      estudosJs.includes('estudosMateriais') && estudosJs.includes('estudosPlanejamento') &&
      estudosJs.includes('estudosAxia') && estudosJs.includes('Calculadora de médias'));
    r = await fetch(BASE + '/styles.css?v=' + assetVersion); const css = await r.text();
    check('DOM: CSS estudos + bolha + celular (toque/abas roláveis)',
      css.includes('.estudos-tabs') && css.includes('.bolha-menu') &&
      css.includes('@media (max-width:640px)') && css.includes('min-height:48px'));
    r = await fetch(BASE + '/catalog.js'); const cat = await r.text();
    check('catálogo com Mãe, como faz? e sem pagamento', cat.includes('lavar calcinha') && !/R\$|checkout|assinatura paga/i.test(cat));

    /* migração: conta antiga entra e nada some */
    r = await post(BASE, '/api/auth/login', { email: 'antiga@exemplo.com', password: 'senha-antiga-123' });
    const cookieAntiga = (r.headers.get('set-cookie') || '').split(';')[0];
    check('migração: conta do schema antigo continua entrando', r.ok && !!cookieAntiga);
    r = await fetch(BASE + '/api/state', { headers: { Cookie: cookieAntiga } }); d = await r.json();
    check('migração: progresso/nota antigos preservados, campos novos criados',
      d.state.progress['guia:arroz'] === 'done' && d.state.notes.includes('nota antiga') &&
      Array.isArray(d.state.createdCourses) && Array.isArray(d.conversations) && d.memory.enabled === false);

    /* conta nova + pareamento */
    r = await post(BASE, '/api/auth/register', { name: 'Teste', email: 'teste@exemplo.com', password: 'senha-teste-123' });
    d = await r.json(); const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    check('cria conta gratuita', r.status === 201 && !!cookie);
    r = await post(BASE, '/api/pairing/create', {}, { Cookie: cookie }); d = await r.json();
    check('gera código de pareamento de 6 dígitos', r.status === 201 && /^\d{6}$/.test(d.code || ''));
    r = await post(BASE, '/api/pairing/claim', { code: d.code, deviceName: 'Android de teste' }); d = await r.json();
    check('Android reclama o código e recebe token', r.ok && !!d.deviceToken);
    const bearer = { Authorization: 'Bearer ' + d.deviceToken };
    r = await put(BASE, '/api/sync', { state: { profile: {}, progress: { 'guia:arroz': 'done' }, saved: [], notes: ['nota do celular'], projects: [], achievements: [], communityPosts: [] } }, bearer);
    check('Android sincroniza progresso', r.ok);
    r = await fetch(BASE + '/api/state', { headers: { Cookie: cookie } }); d = await r.json();
    check('site enxerga o progresso do Android', d.state.progress['guia:arroz'] === 'done');

    /* chat contrato novo + legado */
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'me dá a resposta do exercício' }], context: { mode: 'curso', courseTitle: 'Programação do Zero', lessonTitle: 'Variáveis', goal: 'passar' } });
    d = await r.json();
    const promptCurso = JSON.stringify(providerRequests.at(-1).messages);
    check('chat novo: {ok,text,provider axia} + alias reply', r.ok && d.ok === true && d.provider === 'axia' && d.text === d.reply && d.text.length > 0);
    check('prompt em curso proíbe resposta na lata e leva contexto completo',
      /NUNCA entrega a resposta pronta/.test(promptCurso) && promptCurso.includes('Programação do Zero') && promptCurso.includes('Variáveis'));
    check('provedor recebe Bearer e modelo do env', providerRequests.at(-1).authorization === 'Bearer chave-de-teste' && providerRequests.at(-1).model === 'modelo-teste');
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'como cozinha arroz?' }], contexto: { modo: 'cotidiano' } });
    const promptDia = JSON.stringify(providerRequests.at(-1).messages);
    check('chat legado (contexto/modo) segue funcionando, cotidiano direto', r.ok && /conversa cotidiana/.test(promptDia) && /direto e tranquilo/.test(promptDia));
    r = await post(BASE, '/api/axia/chat', { messages: [] }); check('chat sem mensagem é 400', r.status === 400);

    /* anexos multimodais */
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    r = await post(BASE, '/api/axia/chat', {
      messages: [{ role: 'user', content: 'o que tem aqui?' }], context: { mode: 'conversa' },
      attachments: [
        { kind: 'image', name: 'foto.png', mime: 'image/png', dataUrl: png },
        { kind: 'document', name: 'nota.txt', mime: 'text/plain', text: 'conteúdo secreto do documento xyz' },
      ],
    });
    d = await r.json();
    const sent = JSON.stringify(providerRequests.at(-1).messages);
    check('imagem vai como image_url e documento como texto ao provedor',
      r.ok && sent.includes('"image_url"') && sent.includes(png) && sent.includes('conteúdo secreto do documento xyz'));
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'x' }], attachments: [{ kind: 'image', name: 'a.svg', mime: 'image/svg+xml', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }] });
    check('imagem de tipo não suportado é recusada', r.status === 400);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'x' }], attachments: [{ kind: 'document', name: 'g.txt', mime: 'text/plain', text: 'a'.repeat(20001) }] });
    check('documento grande demais é recusado', r.status === 400);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'x' }], attachments: [{ kind: 'video', name: 'v.mp4', mime: 'video/mp4' }] });
    check('anexo de tipo desconhecido é recusado', r.status === 400);

    /* erro e timeout honestos do provedor */
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'ERRO_PROVEDOR' }] }); d = await r.json();
    check('erro do provedor é honesto (502, sem fingir resposta)', r.status === 502 && d.ok === false && d.provider === 'axia' && /500/.test(d.limitation || ''));
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'DEMORA_PROVEDOR' }] }); d = await r.json();
    check('timeout do provedor é honesto (504)', r.status === 504 && /timeout/i.test(d.limitation || ''));

    /* streaming SSE */
    r = await post(BASE, '/api/axia/stream', { messages: [{ role: 'user', content: 'oi' }], context: { mode: 'conversa' } });
    const events = await sseEvents(r);
    check('stream SSE: deltas + done provider axia',
      (r.headers.get('content-type') || '').includes('text/event-stream') &&
      events.filter(e => e.type === 'delta').map(e => e.text).join('') === 'Olá mundo' &&
      events.at(-1).type === 'done' && events.at(-1).provider === 'axia');
    r = await post(BASE, '/api/axia/stream', { messages: [{ role: 'user', content: 'SEM_STREAM por favor' }] });
    const events2 = await sseEvents(r);
    check('provedor sem stream degrada honestamente (texto inteiro + limitation)',
      events2.some(e => e.type === 'delta' && e.text.length > 0) &&
      events2.at(-1).type === 'done' && /não entregou streaming/.test(events2.at(-1).limitation || ''));
    r = await post(BASE, '/api/axia/stream', { messages: [{ role: 'user', content: 'ERRO_PROVEDOR' }] });
    const events3 = await sseEvents(r);
    check('erro no stream vira evento error', events3.some(e => e.type === 'error' && e.message));

    /* visão guiada */
    r = await post(BASE, '/api/axia/vision', { imageDataUrl: png, question: 'onde toco?', context: { activity: 'Editar vídeo', step: 'Exportar', goal: 'salvar o vídeo' } });
    d = await r.json();
    check('visão: alvo validado/clampado 0..1, shape e confiança',
      r.ok && d.provider === 'axia' && d.target.x === 1 && d.target.y === 0 &&
      d.target.shape === 'arrow' && d.target.label === 'Botão Exportar' &&
      d.stepComplete === false && d.confidence === 1);
    check('visão manda image_url ao provedor', JSON.stringify(providerRequests.at(-1).messages).includes('"image_url"'));
    r = await post(BASE, '/api/axia/vision', { imageDataUrl: 'não-é-imagem' }); d = await r.json();
    check('visão sem imagem válida é 400 sem alvo inventado', r.status === 400 && d.target === null);

    /* plano com IA */
    r = await post(BASE, '/api/learning/plan', { goal: 'astronomia observacional', level: 'do zero', mode: 'praticando', timeAvailable: '30 min/dia', interests: ['fotografia'] });
    d = await r.json();
    check('plano com IA: JSON estruturado validado',
      r.ok && d.provider === 'axia' && d.plan.title.includes('astronomia observacional') &&
      d.plan.modules[0].lessons[0].exercise && d.plan.assessment.criteria.length > 0);
    r = await post(BASE, '/api/learning/plan', {}); check('plano sem goal é 400', r.status === 400);

    /* conversas por conta */
    r = await post(BASE, '/api/conversations', { title: 'Minha conversa', messages: [{ role: 'user', content: 'oi AXIA' }], context: { mode: 'conversa' } }, { Cookie: cookie });
    d = await r.json(); const convId = d.conversation && d.conversation.id;
    check('cria conversa no servidor', r.status === 201 && !!convId);
    r = await fetch(BASE + '/api/conversations', { headers: bearer }); d = await r.json();
    check('Android (Bearer) lista as conversas da mesma conta', r.ok && d.conversations.some(c => c.id === convId));
    r = await put(BASE, '/api/conversations/' + convId, { title: 'Título novo', messages: [{ role: 'user', content: 'oi' }, { role: 'assistant', content: 'olá' }] }, { Cookie: cookie });
    d = await r.json();
    check('atualiza conversa (título/mensagens/updatedAt)', r.ok && d.conversation.title === 'Título novo' && d.conversation.messages.length === 3 && d.conversation.messages.some(m => m.content === 'oi AXIA') && d.conversation.updatedAt > 0);
    r = await put(BASE, '/api/conversations/' + convId, { title: 'Versão velha', updatedAt: 1 }, { Cookie: cookie }); d = await r.json();
    check('PUT antigo não sobrescreve título nem apaga mensagens', r.ok && d.conversation.title === 'Título novo' && d.conversation.messages.length === 3);
    r = await post(BASE, '/api/auth/register', { name: 'Outra', email: 'outra@exemplo.com', password: 'senha-outra-123' });
    const cookieOutra = (r.headers.get('set-cookie') || '').split(';')[0];
    r = await fetch(BASE + '/api/conversations/' + convId, { headers: { Cookie: cookieOutra } });
    check('conversa de outra conta é invisível (404)', r.status === 404);
    r = await fetch(BASE + '/api/conversations'); check('conversas sem login é 401', r.status === 401);

    /* memória autorizada */
    r = await put(BASE, '/api/memory', { enabled: true, items: ['prefere exemplos de cozinha'] }, { Cookie: cookie }); d = await r.json();
    check('liga memória autorizada', r.ok && d.memory.enabled === true && d.memory.items.length === 1);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }] }, { Cookie: cookie });
    check('memória ligada é injetada no prompt', JSON.stringify(providerRequests.at(-1).messages).includes('prefere exemplos de cozinha'));
    r = await put(BASE, '/api/memory', { enabled: false, items: ['prefere exemplos de cozinha'] }, bearer);
    check('desliga memória pelo Android (Bearer)', r.ok);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }] }, { Cookie: cookie });
    check('memória desligada NÃO é injetada', !JSON.stringify(providerRequests.at(-1).messages).includes('prefere exemplos de cozinha'));

    /* sync expandido com merge por updatedAt sem apagar */
    r = await put(BASE, '/api/state', { state: {
      profile: { nome: 'Novo', cidade: 'Joinville' }, preferences: { tema: 'escuro' },
      progress: { 'guia:arroz': 'done' }, notes: ['nota do celular'],
      createdCourses: [{ id: 'c1', title: 'Curso meu', updatedAt: Date.now() }],
      materials: [{ id: 'm1', title: 'Material meu' }], projects: [], saved: [],
      updatedAt: Date.now(),
    } }, { Cookie: cookie });
    check('state aceita cursos criados/materiais/preferências', r.ok);
    r = await put(BASE, '/api/sync', {
      state: { profile: { nome: 'Velho' }, progress: { 'guia:pix': 'done' },
        notes: [{ id: 'n1', text: 'nota android nova' }], updatedAt: 1 },
      conversations: [{ id: 'conv-sync', title: 'Do Android', messages: [{ role: 'user', content: 'oi do app' }], context: {}, updatedAt: Date.now() }],
    }, bearer);
    d = await r.json();
    check('sync antigo: conflito perde, item novo entra, nada apaga',
      r.ok && d.state.profile.nome === 'Novo' && d.state.profile.cidade === 'Joinville' &&
      d.state.preferences.tema === 'escuro' && d.state.createdCourses.some(c => c.id === 'c1') &&
      d.state.materials.some(m => m.id === 'm1') && d.state.progress['guia:pix'] === 'done' &&
      d.state.progress['guia:arroz'] === 'done' &&
      JSON.stringify(d.state.notes).includes('nota android nova') &&
      JSON.stringify(d.state.notes).includes('nota do celular') &&
      d.conversations.some(c => c.id === 'conv-sync'));
    r = await fetch(BASE + '/api/sync', { headers: { Cookie: cookie } }); d = await r.json();
    check('GET sync por sessão traz estado+conversas+memória',
      r.ok && d.state && Array.isArray(d.conversations) && d.memory && d.serverTime > 0);

    /* certificado só com aprendizagem demonstrada */
    r = await put(BASE, '/api/state', { state: { progress: { 'curso:programacao-zero': 'done' }, certificates: [{ courseId: 'programacao-zero', title: 'forjado', score: 100 }] } }, { Cookie: cookie });
    r = await fetch(BASE + '/api/state', { headers: { Cookie: cookie } }); d = await r.json();
    check('certificado forjado pelo cliente é recusado', !(d.state.certificates || []).length && d.state.progress['curso:programacao-zero'] !== 'done');
    r = await fetch(BASE + '/api/courses/programacao-zero/assessment', { headers: { Cookie: cookie } }); d = await r.json();
    check('avaliação final sem gabarito exposto', r.ok && d.passScore === 70 && d.questions.every(q => !('answer' in q)));
    r = await post(BASE, '/api/courses/programacao-zero/assessment', { answers: COURSES.find(c => c.id === 'programacao-zero').finalAssessment.questions.map(q => (q.answerIndex + 1) % q.options.length), project: 'não sei ainda, vou revisar e tentar de novo com calma depois de estudar mais um pouco.' }, { Cookie: cookie });
    d = await r.json();
    check('sem demonstrar, certificado fica bloqueado', r.ok && d.passed === false && !d.certificate);
    r = await post(BASE, '/api/courses/programacao-zero/assessment', { answers: COURSES.find(c => c.id === 'programacao-zero').finalAssessment.questions.map(q => q.answerIndex), project: 'Meu programa recebe a nota que o usuário digita, se a nota for maior que sete ele mostra aprovado, senão mostra revisar; eu testo com notas diferentes pra conferir o resultado.' }, { Cookie: cookie });
    d = await r.json();
    check('com domínio demonstrado, certificado libera', r.ok && d.passed === true && !!d.certificate);


    /* ============ Meus Estudos / Modo Imersão (com IA mock) ============ */
    r = await fetch(BASE + '/api/studies');
    check('estudos sem login é 401', r.status === 401);
    const formacoes = [];
    for (const [institution, course, level, period] of [
      ['Universidade Exemplo', 'Direito', 'graduação', '3º semestre'],
      ['Instituto Exemplo', 'Engenharia Civil', 'graduação', '5º semestre'],
      ['Escola Exemplo', 'Ensino Médio', 'médio', '2º ano'],
      ['Escola Técnica Exemplo', 'Técnico de Enfermagem', 'técnico', 'módulo 2'],
    ]) {
      r = await post(BASE, '/api/studies/formations', { institution, course, level, period, goals: ['passar no período'] }, { Cookie: cookie });
      d = await r.json(); formacoes.push(d.item);
    }
    check('várias formações simultâneas (Direito, Eng. Civil, médio, técnico enfermagem)',
      formacoes.length === 4 && formacoes.every(f => f && f.id));
    const [fDir, fEng, fMed, fEnf] = formacoes;
    const disciplinas = [];
    for (const [formationId, name, teacher, weekday] of [
      [fDir.id, 'Direito Civil', 'Prof. Ana', 1], [fEng.id, 'Cálculo II', 'Prof. Bruno', 2],
      [fMed.id, 'Biologia', 'Prof. Carla', 3], [fEnf.id, 'Anatomia', 'Prof. Diego', 4],
    ]) {
      r = await post(BASE, '/api/studies/subjects', { formationId, name, teacher,
        schedule: [{ weekday, start: '19:00', end: '21:00', room: 'Sala 1' }],
        grading: { scale: 10, passing: 6 } }, bearer);
      d = await r.json(); disciplinas.push(d.item);
    }
    check('disciplinas com professor/grade pelo Android (Bearer)', disciplinas.length === 4 && disciplinas[0].schedule[0].weekday === 1);
    const civil = disciplinas[0];
    const daqui2dias = Date.now() + 2 * 86400000;
    r = await post(BASE, '/api/studies/events', { formationId: fDir.id, subjectId: civil.id, type: 'prova',
      title: 'Prova 1 de Civil', dueAt: daqui2dias, priority: 'alta', reminderMinutes: 2880, weight: 2 }, { Cookie: cookie });
    d = await r.json(); const provaId = d.item.id;
    check('prova com prazo/prioridade/lembrete', r.status === 201 && !!provaId);
    r = await post(BASE, '/api/studies/events', { subjectId: civil.id, type: 'trabalho', title: 'Trabalho atrasado',
      dueAt: Date.now() - 86400000, status: 'pendente' }, { Cookie: cookie });
    check('trabalho vencido registrado', r.status === 201);
    r = await post(BASE, '/api/studies/grades', { subjectId: civil.id, title: 'Prova 0', score: 5, maxScore: 10, weight: 1, date: Date.now() }, { Cookie: cookie });
    check('nota lançada', r.status === 201);
    r = await post(BASE, '/api/studies/grades/calculate', { scale: 10, target: 7, remainingWeight: 2,
      grades: [{ score: 5, maxScore: 10, weight: 1 }] }, { Cookie: cookie });
    d = await r.json();
    check('calculadora de médias: precisa 8 no que falta', r.ok && d.calculation.neededAverage === 8 && d.calculation.feasible === true);

    const textoCivil = ('Contrato é o acordo de vontades entre as partes para criar direitos e obrigações. ' +
      'Responsabilidade civil é o dever de reparar o dano causado a outra pessoa por ação ou omissão. ' +
      'O prazo prescricional limita o tempo para exercer um direito em juízo e protege a segurança jurídica. ').repeat(2);
    r = await post(BASE, '/api/studies/materials', { formationId: fDir.id, subjectId: civil.id, kind: 'apostila',
      title: 'Apostila de Civil', tags: ['unidade 1'],
      file: { name: 'civil.txt', mime: 'text/plain', dataUrl: 'data:text/plain;base64,' + Buffer.from(textoCivil).toString('base64') } }, { Cookie: cookie });
    d = await r.json(); const materialTxt = d.item;
    check('material TXT: arquivo guardado + texto extraído + fileUrl',
      r.status === 201 && materialTxt.file.stored === true && materialTxt.extractedText.includes('Contrato') &&
      materialTxt.fileUrl === '/api/studies/materials/' + materialTxt.id + '/file');
    const pdfMin = '%PDF-1.4\n1 0 obj<</Length 120>>stream\nBT (Responsabilidade civil e contrato no direito brasileiro contemporaneo) Tj ET\nendstream\nendobj\n%%EOF';
    r = await post(BASE, '/api/studies/materials', { subjectId: civil.id, kind: 'PDF / apostila', title: 'PDF Civil',
      file: { name: 'civil.pdf', mime: 'application/pdf', dataUrl: 'data:application/pdf;base64,' + Buffer.from(pdfMin).toString('base64') } }, bearer);
    d = await r.json();
    check('material PDF pelo Android: texto extraído', r.status === 201 && d.item.extractedText.includes('Responsabilidade civil'));
    const png1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    r = await post(BASE, '/api/studies/materials', { subjectId: civil.id, kind: 'foto do quadro', title: 'Quadro da aula',
      file: { name: 'quadro.png', mime: 'image/png', dataUrl: 'data:image/png;base64,' + png1 } }, { Cookie: cookie });
    d = await r.json(); const materialFoto = d.item;
    check('foto do quadro guardada com limitação honesta de texto',
      r.status === 201 && materialFoto.file.stored === true && /sem IA|AXIA ligada/.test(materialFoto.limitation || ''));
    r = await fetch(BASE + materialTxt.fileUrl, { headers: bearer });
    check('arquivo baixa pelo Bearer (Android)', r.ok && (await r.text()).includes('Contrato'));
    r = await fetch(BASE + materialTxt.fileUrl, { headers: { Cookie: cookieOutra } });
    check('arquivo de outra conta é invisível (404)', r.status === 404);
    r = await post(BASE, '/api/studies/materials', { subjectId: civil.id, kind: 'gravação de aula', title: 'Aula gravada',
      file: { name: 'aula.mp3', mime: 'audio/mpeg', dataUrl: 'data:audio/mpeg;base64,' + Buffer.from('ID3xxxx').toString('base64') } }, { Cookie: cookie });
    check('gravação sem autorização é recusada', r.status === 400 && /autorização/.test((await r.json()).erro || ''));
    r = await post(BASE, '/api/studies/materials', { title: 'Arquivo estranho',
      file: { name: 'x.exe', mime: 'application/octet-stream', dataUrl: 'data:application/octet-stream;base64,TVo=' } }, { Cookie: cookie });
    check('tipo de arquivo não aceito é 415 com explicação', r.status === 415);
    r = await post(BASE, '/api/studies/materials', { title: 'Grande demais',
      file: { name: 'grande.txt', mime: 'text/plain', dataUrl: 'data:text/plain;base64,' + Buffer.alloc(1100000, 97).toString('base64') } }, { Cookie: cookie });
    d = await r.json();
    check('arquivo acima do limite é 413 honesto (link/metadados)', r.status === 413 && /limite/.test(d.erro || ''));
    r = await post(BASE, '/api/studies/materials', { subjectId: disciplinas[3].id, kind: 'vídeo / link',
      title: 'Vídeo de anatomia', url: 'https://exemplo.com/video-anatomia' }, { Cookie: cookie });
    check('material por link (vídeo/livro digital)', r.status === 201 && (await r.json()).item.storageState === 'link');
    r = await fetch(BASE + '/api/studies/search?q=prescricional&subjectId=' + civil.id, { headers: { Cookie: cookie } });
    d = await r.json();
    check('busca na biblioteca por texto extraído + disciplina', r.ok && d.materials.some(m => m.id === materialTxt.id));

    r = await post(BASE, '/api/studies/projects', { formationId: fDir.id, subjectId: civil.id, type: 'TCC',
      title: 'TCC — responsabilidade civil', brief: 'Tema livre\nFormato ABNT\nMínimo 15 páginas',
      deadline: Date.now() + 30 * 86400000,
      structure: [{ title: 'Introdução', done: false }, { title: 'Referencial', done: false }],
      sources: [{ title: 'Fonte que eu abri', url: 'https://exemplo.com/fonte' }] }, { Cookie: cookie });
    d = await r.json(); const projeto = d.item;
    check('trabalho/TCC com enunciado, estrutura e fontes reais', r.status === 201 && projeto.structure.length === 2);
    r = await post(BASE, '/api/studies/axia', { action: 'trabalho', projectId: projeto.id, subjectId: civil.id, prompt: 'me ajuda no TCC' }, { Cookie: cookie });
    d = await r.json();
    const promptTrabalho = JSON.stringify(providerRequests.at(-1).messages);
    check('AXIA trabalho: orienta sem escrever pela pessoa + links de fontes',
      r.ok && d.provider === 'axia' && /NUNCA entregue a resposta pronta/.test(promptTrabalho) &&
      d.artifact.content.links.some(l => l.url.includes('scholar.google')) &&
      !JSON.stringify(d.artifact).includes('GABARITO_SECRETO'));
    r = await post(BASE, '/api/studies/axia', { action: 'questionario', materialId: materialTxt.id, subjectId: civil.id }, { Cookie: cookie });
    d = await r.json();
    check('AXIA questionário com IA: sem gabarito vazado', r.ok && d.provider === 'axia' &&
      d.artifact.content.questions.length > 0 && !JSON.stringify(d.artifact).includes('GABARITO_SECRETO'));
    r = await post(BASE, '/api/studies/axia', { action: 'mapa', materialId: materialTxt.id, subjectId: civil.id }, bearer);
    d = await r.json();
    check('AXIA mapa mental com SVG gerado no servidor', r.ok && d.artifact.content.svg.startsWith('<svg') && d.artifact.content.nodes.length > 0);

    r = await post(BASE, '/api/studies/mastery/mark', { subjectId: civil.id, topic: 'prescrição', status: 'nao-compreendeu' }, { Cookie: cookie });
    check('marca tópico não compreendido', r.status === 201);
    r = await post(BASE, '/api/studies/reviews', { subjectId: civil.id, topic: 'contrato', dueAt: Date.now() - 1000, intervalDays: 1 }, { Cookie: cookie });
    d = await r.json(); const revisaoId = d.item.id;
    r = await post(BASE, '/api/studies/reviews/' + revisaoId + '/result', { result: 'lembrei' }, { Cookie: cookie });
    d = await r.json();
    check('revisão espaçada: lembrei aumenta o intervalo', r.ok && d.item.intervalDays > 1 && d.nextDueAt > Date.now());
    r = await put(BASE, '/api/studies/settings', { settings: { dailyMinutes: 60, weeklyGoalMinutes: 300,
      availability: [{ weekday: new Date().getDay(), start: '00:00', end: '23:59' },
        { weekday: (new Date().getDay() + 1) % 7, start: '00:00', end: '23:59' }] } }, { Cookie: cookie });
    check('configura disponibilidade/metas', r.ok);
    r = await post(BASE, '/api/studies/plan', { horizonDays: 7 }, { Cookie: cookie }); d = await r.json();
    check('cronograma automático gera sessões (prova/revisão/dificuldade)',
      r.ok && d.plan.sessions.length > 0 && d.plan.sessions.every(x => x.auto && x.startAt && x.minutes > 0));
    r = await fetch(BASE + '/api/studies/dashboard', { headers: { Cookie: cookie } }); d = await r.json();
    check('dashboard: lembretes, prioridades, radar, calendário, indicadores',
      r.ok && d.dashboard.reminders.length > 0 && d.dashboard.priorities.length > 0 &&
      d.dashboard.perSubject.some(p => p.name === 'Direito Civil' && p.average.average === 5 && p.mastery.weak === 1) &&
      d.dashboard.calendar.length > 0 && d.dashboard.indicators.formations === 4);
    /* merge/sync de estudos sem apagar + tombstone */
    r = await post(BASE, '/api/studies/goals', { title: 'Meta pra apagar', scope: 'semanal' }, { Cookie: cookie });
    d = await r.json(); const metaId = d.item.id;
    r = await put(BASE, '/api/sync', { studies: {
      formations: [{ id: 'formacao-android', institution: 'Pelo app', course: 'Curso do Android', updatedAt: Date.now() }],
      subjects: [{ id: civil.id, name: 'Nome velho', updatedAt: 1 }],
      deleted: [{ collection: 'goals', id: metaId, deletedAt: Date.now() + 1000 }],
    } }, bearer);
    d = await r.json();
    check('sync estudos: item novo entra, velho não sobrescreve, tombstone apaga, resto fica',
      r.ok && d.studies.formations.some(f => f.id === 'formacao-android') &&
      d.studies.formations.length >= 5 &&
      d.studies.subjects.find(x => x.id === civil.id).name === 'Direito Civil' &&
      !d.studies.goals.some(g => g.id === metaId) &&
      d.studies.materials.some(m => m.id === materialTxt.id && m.file && m.file.stored));
    r = await fetch(BASE + '/api/studies/formations/' + fMed.id, { method: 'DELETE', headers: { Cookie: cookie } });
    check('CRUD: apaga formação', r.ok);
    r = await fetch(BASE + '/api/studies', { headers: { Cookie: cookie } }); d = await r.json();
    check('estudos completos na conta (site = Android)', r.ok && d.studies.subjects.length === 4 && d.studies.limits.maxFileBytes > 0);

    /* apagar conversa */
    r = await fetch(BASE + '/api/conversations/' + convId, { method: 'DELETE', headers: { Cookie: cookie } });
    check('apaga conversa', r.ok);
    r = await fetch(BASE + '/api/conversations/' + convId, { headers: { Cookie: cookie } });
    check('conversa apagada some (404)', r.status === 404);
    r = await put(BASE, '/api/sync', { conversations: [{ id: convId, title: 'Zombie', messages: [{ role: 'user', content: 'voltei' }], updatedAt: 1 }] }, bearer);
    d = await r.json();
    check('sync velho não ressuscita conversa apagada', r.ok && !d.conversations.some(c => c.id === convId));

    await sleep(400); // deixa o save atômico acontecer
    await stopServer();

    /* ============ FASE B: sem chave (fallback honesto) + Google ligado ============ */
    BASE = await startServer(3218, { GOOGLE_CLIENT_ID: 'cliente-teste.apps.googleusercontent.com' });
    r = await fetch(BASE + '/api/health'); d = await r.json();
    check('sem chave: health diz exatamente o que falta',
      d.axiaLigada === false && d.axia.provider === 'fallback-local' &&
      JSON.stringify(d.axia.missing) === JSON.stringify(['AXIA_API_KEY', 'AXIA_MODEL']) &&
      /AXIA_API_KEY e AXIA_MODEL/.test(d.axia.limitation));
    check('com Client ID: Google ligado no health', d.googleLigado === true);
    r = await fetch(BASE + '/api/auth/google/config'); d = await r.json();
    check('config do Google expõe o Client ID público', d.enabled === true && d.clientId === 'cliente-teste.apps.googleusercontent.com');
    r = await fetch(BASE + '/'); const htmlB = await r.text();
    check('Client ID embutido na página + script do Google', htmlB.includes('cliente-teste.apps.googleusercontent.com') && htmlB.includes('accounts.google.com/gsi/client'));
    r = await post(BASE, '/api/auth/google', { credential: 'invalido' });
    check('credencial Google inválida é recusada (401)', r.status === 401);

    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }], context: { mode: 'conversa' } }); d = await r.json();
    check('sem chave: chat fallback-local com limitação, nunca finge IA',
      r.ok && d.provider === 'fallback-local' && /AXIA_API_KEY/.test(d.limitation) && /sem inteligência artificial/.test(d.text));
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'me dá a resposta' }], context: { mode: 'curso', courseTitle: 'X' } }); d = await r.json();
    check('sem chave em curso: guia sem resposta na lata', /sem resposta na lata/.test(d.text) && d.provider === 'fallback-local');
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'vê isso' }], attachments: [{ kind: 'image', name: 'f.png', mime: 'image/png', dataUrl: png }] }); d = await r.json();
    check('sem chave com anexo: admite que não viu', /não consigo ver/.test(d.text) && d.provider === 'fallback-local');
    r = await post(BASE, '/api/axia/stream', { messages: [{ role: 'user', content: 'oi' }] });
    const evB = await sseEvents(r);
    check('sem chave: stream fallback-local com limitation no done',
      evB.some(e => e.type === 'delta') && evB.at(-1).type === 'done' &&
      evB.at(-1).provider === 'fallback-local' && /AXIA_API_KEY/.test(evB.at(-1).limitation || ''));
    r = await post(BASE, '/api/axia/vision', { imageDataUrl: png, context: { activity: 'App', step: 'Salvar' } }); d = await r.json();
    check('sem chave: visão sem alvo inventado', r.ok && d.target === null && d.stepComplete === false && d.confidence === 0 && d.provider === 'fallback-local' && !!d.limitation);

    for (const assunto of ['astronomia observacional', 'marcenaria japonesa', 'teoria dos jogos', 'fermentação', 'cartografia']) {
      r = await post(BASE, '/api/learning/plan', { goal: assunto }); d = await r.json();
      check('plano fallback universal: ' + assunto,
        r.ok && d.provider === 'fallback-local' && !!d.limitation &&
        d.plan.title.includes(assunto) && d.plan.modules.length >= 3 &&
        d.plan.modules.every(m => m.title && m.lessons.length && m.lessons.every(l => l.title && l.objective && l.material && l.exercise)) &&
        d.plan.diagnosticQuestions.length >= 3 && d.plan.project &&
        d.plan.assessment.criteria.length >= 3 && d.plan.experiences.length >= 2);
    }

    /* dados sobrevivem ao reinício (persistência + backup) */
    r = await post(BASE, '/api/auth/login', { email: 'teste@exemplo.com', password: 'senha-teste-123' });
    const cookieB = (r.headers.get('set-cookie') || '').split(';')[0];
    check('conta sobrevive ao reinício', r.ok && !!cookieB);
    r = await fetch(BASE + '/api/conversations', { headers: { Cookie: cookieB } }); d = await r.json();
    check('conversa sincronizada sobrevive ao reinício', d.conversations.some(c => c.id === 'conv-sync'));
    r = await fetch(BASE + '/api/state', { headers: { Cookie: cookieB } }); d = await r.json();
    check('certificado e curso criado sobrevivem ao reinício',
      d.state.certificates.some(c => c.courseId === 'programacao-zero') &&
      d.state.createdCourses.some(c => c.id === 'c1'));

    /* Meus Estudos sem IA: organização local honesta + persistência */
    r = await fetch(BASE + '/api/studies', { headers: { Cookie: cookieB } }); d = await r.json();
    const matB = d.studies.materials.find(m => m.title === 'Apostila de Civil');
    const civilB = d.studies.subjects.find(x => x.name === 'Direito Civil');
    check('estudos sobrevivem ao reinício (formações/materiais/disciplinas)',
      r.ok && d.studies.formations.length >= 4 && !!matB && !!civilB);
    for (const [action, extra] of [
      ['resumo', x => x.artifact.content.text.includes('Contrato')],
      ['flashcards', x => x.artifact.content.flashcards.length > 0],
      ['mapa', x => x.artifact.content.svg.startsWith('<svg')],
      ['diagrama', x => x.artifact.content.svg.startsWith('<svg')],
      ['questionario', x => x.artifact.content.questions.length > 0 && !JSON.stringify(x.artifact).includes('GABARITO')],
      ['simulado', x => x.artifact.content.questions.length > 0],
      ['aula', x => x.artifact.content.items.length > 0],
      ['debate', x => x.artifact.content.questions.length > 0],
    ]) {
      r = await post(BASE, '/api/studies/axia', { action, materialId: matB.id, subjectId: civilB.id }, { Cookie: cookieB });
      d = await r.json();
      check('sem IA: ' + action + ' local honesto a partir do material',
        r.ok && d.provider === 'fallback-local' && /AXIA_API_KEY/.test(d.limitation || '') && extra(d));
    }
    r = await post(BASE, '/api/studies/axia', { action: 'revisao', materialId: matB.id, subjectId: civilB.id }, { Cookie: cookieB });
    d = await r.json();
    check('sem IA: revisão espaçada cria itens de revisão', r.ok && d.reviewsCreated > 0);
    r = await post(BASE, '/api/studies/axia', { action: 'fontes', prompt: 'responsabilidade civil' }, { Cookie: cookieB });
    d = await r.json();
    check('fontes: links verificáveis, nenhuma citação inventada',
      r.ok && d.artifact.content.links.some(l => l.url.includes('scholar.google')) &&
      d.artifact.content.links.some(l => l.url.includes('scielo')) &&
      /Não vou inventar citação/.test(d.artifact.content.text));
    r = await post(BASE, '/api/studies/axia', { action: 'trabalho', prompt: 'faz meu trabalho pra mim' }, { Cookie: cookieB });
    d = await r.json();
    check('sem IA: trabalho é orientação, não faz pela pessoa',
      r.ok && /não escrevo o trabalho por ti/.test(d.artifact.content.text));
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'me dá a resposta da prova' }],
      context: { mode: 'estudo', subjectTitle: 'Direito Civil' } }, { Cookie: cookieB });
    d = await r.json();
    check('chat em modo estudo: guia sem resposta na lata', /sem resposta na lata/.test(d.text));

    const dbFile = JSON.parse(fs.readFileSync(path.join(dataDir, 'axjlearn-db.json'), 'utf8'));
    const bakFile = JSON.parse(fs.readFileSync(path.join(dataDir, 'axjlearn-db.json.bak'), 'utf8'));
    check('banco schema v10 no disco + backup .bak válido', dbFile.schemaVersion === 10 && Array.isArray(bakFile.users));
    const antiga = dbFile.users.find(u => u.email === 'antiga@exemplo.com');
    check('migração preservou campos desconhecidos da conta antiga',
      antiga && antiga.campoExtraDoUsuario === 'preservar' && antiga.state.campoDesconhecido === 123);
    await stopServer();

    /* ============ FASE C: falta só o modelo + rate limit ============ */
    BASE = await startServer(3219, { AXIA_API_KEY: 'so-a-chave', AXIA_RATE_LIMIT_PER_10MIN: '2' }, dataDirRate);
    r = await fetch(BASE + '/api/health'); d = await r.json();
    check('só com chave: health aponta só AXIA_MODEL faltando',
      JSON.stringify(d.axia.missing) === JSON.stringify(['AXIA_MODEL']));
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }] }); check('rate limit: 1ª passa', r.ok);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }] }); check('rate limit: 2ª passa', r.ok);
    r = await post(BASE, '/api/axia/chat', { messages: [{ role: 'user', content: 'oi' }] });
    check('rate limit: 3ª é 429', r.status === 429);
    await stopServer();
  } catch (e) { console.error('Erro no teste:', e); falhas++; }
  await stopServer();
  mockAxia.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  fs.rmSync(dataDirRate, { recursive: true, force: true });
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo ✓');
  process.exit(falhas ? 1 : 0);
})();
