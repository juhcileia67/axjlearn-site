'use strict';
/* Expansão Parte 1: diagnóstico inicial, perfil inteligente com controle de
   memórias, mapa de aprendizagem e radar de dificuldades.
   - GET/PUT /api/expansion merge por id/updatedAt + tombstones sem apagar;
   - integração Meus Estudos (disciplina/domínio -> mapa/radar derivados);
   - perfil/dificuldades no prompt da AXIA só com autorização (mock);
   - assunto novo nunca exemplificado; auth cookie + Bearer; validação. */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs'); const os = require('os'); const path = require('path');

const SERVER = path.join(__dirname, '..', 'server.js');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-expansion-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
function check(nome, ok) { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; }

const providerRequests = [];
const mockAxia = http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    providerRequests.push(JSON.parse(body || '{}'));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: 'resposta do provedor de teste' } }] }));
  });
});

let child = null;
async function startServer(port, envExtra) {
  const env = { ...process.env, PORT: String(port), DATA_DIR: dataDir, SESSION_SECRET: 'teste-expansao' };
  delete env.AXIA_API_KEY; delete env.AXIA_MODEL; delete env.AXIA_BASE_URL; delete env.AXIA_PROVIDER; delete env.GOOGLE_CLIENT_ID;
  child = spawn(process.execPath, [SERVER], { env: { ...env, ...envExtra }, stdio: 'pipe' });
  child.stderr.on('data', d => process.stderr.write('[server] ' + d));
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return base; } catch {}
    await sleep(150);
  }
  throw new Error('servidor não subiu');
}
async function stopServer() {
  if (!child) return;
  const c = child; child = null;
  c.kill('SIGTERM');
  await Promise.race([new Promise(r => c.on('exit', r)), sleep(2000).then(() => c.kill('SIGKILL'))]);
}
const req = (base, method, route, body, headers = {}) => fetch(base + route, {
  method, headers: { 'Content-Type': 'application/json', ...headers },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

(async () => {
  try {
    await new Promise(r => mockAxia.listen(0, '127.0.0.1', r));
    const mockUrl = 'http://127.0.0.1:' + mockAxia.address().port + '/v1';
    const BASE = await startServer(3231, {
      AXIA_API_KEY: 'chave-de-teste', AXIA_MODEL: 'modelo-teste', AXIA_BASE_URL: mockUrl,
      AXIA_RATE_LIMIT_PER_10MIN: '500',
    });
    let r, d;
    r = await fetch(BASE + '/api/health'); d = await r.json();
    check('health: expansão parte 1 + schema v10 (parte 2 aditiva)', d.expansion.parte === 1 && d.persistence.schemaVersion === 10);

    r = await fetch(BASE + '/api/expansion');
    check('expansion exige conta (401 sem login)', r.status === 401);

    r = await req(BASE, 'POST', '/api/auth/register', { name: 'Ju Teste', email: 'ju@exemplo.com', password: 'senha-teste-123' });
    const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    check('conta criada com cookie', r.status === 201 && cookie.includes('axj_session='));
    const auth = { Cookie: cookie };

    r = await fetch(BASE + '/api/expansion', { headers: auth }); d = await r.json();
    check('GET expansion inicial: perfil/diagnóstico/mapa/radar vazios + limites',
      d.ok && d.expansion.profile.memoryControl.useProfileInAxia === true &&
      d.expansion.diagnostic.status === 'nao-iniciado' &&
      Array.isArray(d.expansion.learningMap.nodes) && Array.isArray(d.derived.radar) &&
      d.expansion.limits.learningMapNodes === 500 && d.memory.enabled === false);

    r = await fetch(BASE + '/api/expansion/diagnostic/questions?topic=' + encodeURIComponent('restauração de relógios de torre'), { headers: auth });
    d = await r.json();
    check('perguntas do diagnóstico pra assunto novo nunca exemplificado',
      d.questions.length >= 6 && JSON.stringify(d.questions).includes('restauração de relógios de torre'));

    /* diagnóstico de assunto novo: deriva perfil, mapa e radar */
    const t0 = Date.now();
    r = await req(BASE, 'POST', '/api/expansion/diagnostic', {
      diagnostic: {
        status: 'concluido', goal: 'Restaurar o relógio da torre da praça',
        topic: 'restauração de relógios de torre', currentLevel: 'já mexo com relógio de pulso',
        targetLevel: 'demonstrar a restauração completa com segurança',
        learningModes: ['praticar', 'assistir'], timeAvailable: '40 min por dia', dailyMinutes: 40,
        strengths: ['paciência com peças pequenas'], difficulties: ['engrenagens grandes e contrapesos'],
        priorKnowledge: ['troca de corda de relógio de parede'], blockers: ['medo de quebrar peça antiga'],
        answers: [{ id: 'resp-1', question: 'O que já tentou?', answer: 'Troquei corda e limpei mecanismo.', topic: 'restauração de relógios de torre', updatedAt: t0 }],
        confidence: 55, updatedAt: t0,
      },
    }, auth);
    d = await r.json();
    check('diagnóstico concluído deriva resumo/recomendações no servidor (sem fingir IA)',
      r.ok && d.expansion.diagnostic.status === 'concluido' && d.expansion.diagnostic.completedAt &&
      d.expansion.diagnostic.summarySource === 'servidor-local' &&
      d.expansion.diagnostic.summary.includes('engrenagens grandes') &&
      d.expansion.diagnostic.recommendations.some(x => x.includes('Certificado só depois')));
    check('diagnóstico alimenta perfil inteligente (objetivo/dificuldade/jeito/tempo/conhecimento)',
      d.expansion.profile.goals.includes('Restaurar o relógio da torre da praça') &&
      d.expansion.profile.difficulties.includes('engrenagens grandes e contrapesos') &&
      d.expansion.profile.learningModes.includes('praticar') && d.expansion.profile.dailyMinutes === 40 &&
      d.expansion.profile.knowledge.some(k => k.topic.includes('corda')));
    check('diagnóstico cria nós/arestas do mapa + sinal de radar (ids estáveis)',
      d.expansion.learningMap.nodes.some(n => n.type === 'objetivo' && n.title.includes('relógios de torre')) &&
      d.expansion.learningMap.nodes.some(n => n.type === 'dificuldade') &&
      d.expansion.learningMap.edges.length >= 2 &&
      d.derived.radar.some(s => s.source === 'diagnostico' && s.topic.includes('engrenagens')) &&
      d.derived.combinedLearningMap.nodes.length >= d.expansion.learningMap.nodes.length);

    /* PUT parcial + merge: campo ausente não apaga; antigo perde; novo entra */
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: {
        profile: { pace: 'devagar e sempre', updatedAt: t0 + 1000 },
        learningMap: { nodes: [{ id: 'no-manual', title: 'Visitar uma torre de verdade', type: 'experiencia', status: 'nao-iniciado', updatedAt: t0 + 1000 }], edges: [] },
        radarSignals: [{ id: 'sinal-manual', topic: 'altura da torre', severity: 2, source: 'manual', updatedAt: t0 + 1000 }],
      },
    }, auth);
    d = await r.json();
    check('PUT parcial preserva diagnóstico/objetivos e acrescenta nó/sinal',
      d.expansion.profile.pace === 'devagar e sempre' &&
      d.expansion.profile.goals.includes('Restaurar o relógio da torre da praça') &&
      d.expansion.learningMap.nodes.some(n => n.id === 'no-manual') &&
      d.expansion.radarSignals.some(s => s.id === 'sinal-manual'));

    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: {
        profile: { pace: 'VERSAO VELHA', goals: [], updatedAt: t0 - 5000 },
        learningMap: { nodes: [
          { id: 'no-manual', title: 'TITULO VELHO', updatedAt: t0 - 5000 },
          { id: 'no-do-sync-velho', title: 'Item novo de um sync antigo entra', updatedAt: t0 - 5000 },
        ] },
      },
    }, auth);
    d = await r.json();
    check('merge: versão antiga perde no conflito, item novo dela entra, nada some',
      d.expansion.profile.pace === 'devagar e sempre' && d.expansion.profile.goals.length === 1 &&
      d.expansion.learningMap.nodes.find(n => n.id === 'no-manual').title === 'Visitar uma torre de verdade' &&
      d.expansion.learningMap.nodes.some(n => n.id === 'no-do-sync-velho'));

    /* tombstone: apaga, sync velho não ressuscita, item mais novo ressuscita */
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { deleted: [{ collection: 'learningMapNodes', id: 'no-manual', deletedAt: t0 + 2000 }] },
    }, auth);
    d = await r.json();
    check('tombstone apaga o nó e fica registrado',
      !d.expansion.learningMap.nodes.some(n => n.id === 'no-manual') &&
      d.expansion.deleted.some(t => t.collection === 'learningMapNodes' && t.id === 'no-manual'));
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { learningMap: { nodes: [{ id: 'no-manual', title: 'Visitar uma torre de verdade', updatedAt: t0 + 1000 }] } },
    }, auth);
    d = await r.json();
    check('sync velho não ressuscita nó apagado', !d.expansion.learningMap.nodes.some(n => n.id === 'no-manual'));
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { learningMap: { nodes: [{ id: 'no-manual', title: 'Visitar uma torre (recriado)', updatedAt: t0 + 3000 }] } },
    }, auth);
    d = await r.json();
    check('item mais novo que o tombstone ressuscita de propósito',
      d.expansion.learningMap.nodes.some(n => n.id === 'no-manual' && n.title.includes('recriado')));

    /* integração Meus Estudos: disciplina + domínio viram mapa/radar derivados */
    r = await req(BASE, 'POST', '/api/studies/subjects', { id: 'disc-1', name: 'Mecânica aplicada' }, auth);
    check('disciplina criada em Meus Estudos', r.status === 201);
    r = await req(BASE, 'POST', '/api/studies/mastery/mark',
      { subjectId: 'disc-1', topic: 'torque em engrenagens', status: 'nao-compreendeu', confidence: 20 }, auth);
    check('domínio marcado em Meus Estudos', r.ok);
    r = await fetch(BASE + '/api/expansion', { headers: auth }); d = await r.json();
    check('mapa derivado inclui disciplina e tópico de Meus Estudos (sem gravar duplicado)',
      d.derived.learningMap.nodes.some(n => n.id === 'studies:subject:disc-1') &&
      d.derived.learningMap.nodes.some(n => n.title === 'torque em engrenagens' && n.status === 'revisar') &&
      !d.expansion.learningMap.nodes.some(n => n.id === 'studies:subject:disc-1'));
    check('radar derivado junta diagnóstico + Meus Estudos, ordenado por gravidade',
      d.derived.radar.some(s => s.topic === 'torque em engrenagens' && s.severity === 4) &&
      d.derived.radar.some(s => s.topic === 'Mecânica aplicada' && s.source === 'meus-estudos') &&
      d.derived.radar[0].severity >= d.derived.radar[d.derived.radar.length - 1].severity &&
      d.derived.profileSignals.difficulties.includes('torque em engrenagens'));

    /* controle de memórias + prompt da AXIA */
    r = await req(BASE, 'PUT', '/api/memory', { enabled: false, items: ['SEGREDO_DE_MEMORIA'] }, auth);
    check('memória guardada mas desligada', r.ok);
    providerRequests.length = 0;
    r = await req(BASE, 'POST', '/api/axia/chat',
      { messages: [{ role: 'user', content: 'Me ajuda a estudar hoje?' }], context: { mode: 'conversa' } }, auth);
    d = await r.json();
    let prompt = JSON.stringify(providerRequests[0].messages);
    check('AXIA recebe perfil autorizado (dificuldades/conhecimentos/jeito) e NÃO a memória desligada',
      d.provider === 'axia' && prompt.includes('engrenagens grandes e contrapesos') &&
      prompt.includes('troca de corda') && prompt.includes('praticar') && !prompt.includes('SEGREDO_DE_MEMORIA'));

    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { profile: { memoryControl: { useProfileInAxia: false, useMemoryInAxia: true }, updatedAt: Date.now() + 10000 } },
    }, auth);
    d = await r.json();
    check('controle: ligar memória pela expansão liga /api/memory (mesma chave)',
      d.memory.enabled === true && d.expansion.profile.memoryControl.useMemoryInAxia === true &&
      d.expansion.profile.memoryControl.useProfileInAxia === false);
    providerRequests.length = 0;
    r = await req(BASE, 'POST', '/api/axia/chat',
      { messages: [{ role: 'user', content: 'E agora?' }], context: { mode: 'conversa' } }, auth);
    prompt = JSON.stringify(providerRequests[0].messages);
    check('AXIA sem perfil quando desligado, com memória quando ligada',
      !prompt.includes('engrenagens grandes e contrapesos') && prompt.includes('SEGREDO_DE_MEMORIA'));
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { profile: { memoryControl: { useProfileInAxia: true, useMemoryInAxia: false }, updatedAt: Date.now() + 20000 } },
    }, auth);
    d = await r.json();
    check('controle: desligar memória pela expansão desliga a chave real', d.memory.enabled === false);

    /* validação honesta */
    r = await req(BASE, 'PUT', '/api/expansion', { expansion: { profile: { goals: 'não é lista' } } }, auth);
    d = await r.json();
    check('validação: goals fora de lista é 400 com explicação', r.status === 400 && /goals/.test(d.erro || ''));
    r = await req(BASE, 'PUT', '/api/expansion', { expansion: { radarSignals: 'x' } }, auth);
    check('validação: radarSignals fora de lista é 400', r.status === 400);

    /* Bearer do Android + sync carrega expansion */
    r = await req(BASE, 'POST', '/api/pairing/create', {}, auth); d = await r.json();
    r = await req(BASE, 'POST', '/api/pairing/claim', { code: d.code, deviceName: 'Android teste' }); d = await r.json();
    const bearer = { Authorization: 'Bearer ' + d.deviceToken };
    r = await fetch(BASE + '/api/expansion', { headers: bearer }); d = await r.json();
    check('Bearer do aparelho lê a mesma expansão', r.ok && d.expansion.profile.goals.length === 1);
    r = await fetch(BASE + '/api/sync', { headers: bearer }); d = await r.json();
    check('GET /api/sync carrega expansion + derived pro Android',
      Boolean(d.expansion) && Boolean(d.derived) && d.expansion.diagnostic.status === 'concluido');
    r = await req(BASE, 'PUT', '/api/sync', {
      expansion: { learningMap: { nodes: [{ id: 'no-android', title: 'Nó criado no Android', updatedAt: Date.now() }] } },
    }, bearer);
    d = await r.json();
    check('PUT /api/sync mescla expansion sem apagar o resto',
      r.ok && d.expansion.learningMap.nodes.some(n => n.id === 'no-android') &&
      d.expansion.learningMap.nodes.some(n => n.id === 'no-manual'));

    /* isolamento entre contas */
    r = await req(BASE, 'POST', '/api/auth/register', { name: 'Outra', email: 'outra@exemplo.com', password: 'senha-teste-456' });
    const cookie2 = (r.headers.get('set-cookie') || '').split(';')[0];
    r = await fetch(BASE + '/api/expansion', { headers: { Cookie: cookie2 } }); d = await r.json();
    check('outra conta não vê perfil/mapa/radar alheios',
      d.expansion.profile.goals.length === 0 && d.expansion.learningMap.nodes.length === 0 &&
      d.derived.radar.length === 0);

    /* persistência: reinicia e os dados continuam (migração aditiva v5) */
    await stopServer();
    const BASE2 = await startServer(3232, {});
    r = await req(BASE2, 'POST', '/api/auth/login', { email: 'ju@exemplo.com', password: 'senha-teste-123' });
    const cookie3 = (r.headers.get('set-cookie') || '').split(';')[0];
    r = await fetch(BASE2 + '/api/expansion', { headers: { Cookie: cookie3 } }); d = await r.json();
    check('expansão persiste após reinício, sem provedor (fallback não afeta dados)',
      d.expansion.diagnostic.status === 'concluido' &&
      d.expansion.learningMap.nodes.some(n => n.id === 'no-android'));
    const dbFile = JSON.parse(fs.readFileSync(path.join(dataDir, 'axjlearn-db.json'), 'utf8'));
    check('banco schema v10 com expansion por conta e dados antigos preservados',
      dbFile.schemaVersion === 10 && dbFile.users.every(u => u.expansion && u.studies && u.state));
  } catch (e) {
    console.error(e); falhas++;
  } finally {
    await stopServer();
    mockAxia.close();
  }
  console.log(falhas ? ('\n' + falhas + ' FALHA(S) na expansão Parte 1') : '\nExpansão Parte 1: tudo verde');
  process.exit(falhas ? 1 : 0);
})();
