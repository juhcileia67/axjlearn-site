'use strict';
/* Registros: certificado verificável só com domínio, QR/PDF reais,
   portfólio privado/link opcional/exportação, conquistas sem ranking,
   relatório por evidência, pacote offline sem gabarito aberto, fila
   idempotente corrigida no servidor e motor sem simular IA offline. */
const assert = require('assert');
const { createRecords } = require('../src/records');
const { createContentApi } = require('../src/content');

let falhas = 0;
function check(nome, fn) {
  try { fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}
async function checkAsync(nome, fn) {
  try { await fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}

const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const contentApi = createContentApi({ clean, saveDb: () => {} });
const users = [];
const api = createRecords({
  clean, saveDb: () => {}, contentApi, secret: 'segredo-teste',
  axiaConfigured: () => false, assetVersion: '20261223-22', users: () => users,
});
function novoUser(certs = []) {
  const course = contentApi.COURSES.find(c => c.status === 'publicado');
  const lesson = course.modules[0].lessons[0];
  const u = {
    id: 'u' + (users.length + 1), name: 'Aluna Teste', email: 'aluna@teste.local',
    state: { progress: {}, assessments: {}, certificates: certs, projects: [], notes: [] },
    content: { enrollments: { [course.id]: { enrolledAt: 1 } }, modality: {},
      progress: { [course.id]: { [lesson.id]: { viewed: true, demonstrated: true } } },
      exerciseResults: { [course.id + '|' + lesson.id]: { attempts: 1, bestScore: 100, passed: true, lastAt: 1700000000000 } },
      submissions: [{ id: 's1', courseId: course.id, lessonId: lesson.id, kind: 'texto',
        name: 'Minha prática', text: 'Fiz e conferi.', createdAt: 1700000001000 }] },
    parte2: { projects: [{ id: 'p1', title: 'Projeto real', goal: 'Construir algo',
      steps: [{ status: 'feito' }, { status: 'pendente' }], createdAt: 1700000002000 }] },
    studies: { projects: [] },
  };
  users.push(u);
  return { u, course, lesson };
}
function fakeRes() {
  return { status: 0, headers: {}, body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers || {}; },
    end(body) { this.body = body; } };
}
const sendJson = (req, res, status, obj) => { res.status = status; res.body = obj; };
const req = (method, path) => ({ method, url: path, headers: { host: 'axjlearn.onrender.com' },
  socket: { remoteAddress: '127.0.0.1' } });

(async () => {
  const { u, course, lesson } = novoUser([
    { id: 'cert-1', courseId: 'lingua-portuguesa', title: 'Língua Portuguesa', score: 88, issuedAt: 1700000000000 },
    { id: 'cert-fraco', courseId: 'x', title: 'Sem domínio', score: 40, issuedAt: 1700000000000,
      verificationCode: 'AXJ-AAAA-AAAA-AAAA' },
  ]);

  check('certificado: código só com domínio >= 70, fraco perde código', () => {
    const certs = api.ensureCertificates(u);
    assert.match(certs[0].verificationCode, /^AXJ-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    assert.strictEqual(certs[0].status, 'valido');
    assert.strictEqual(certs[1].verificationCode, undefined);
    const found = api.findCertificateByCode(certs[0].verificationCode.toLowerCase());
    assert.strictEqual(found.user.id, u.id);
    assert.strictEqual(api.findCertificateByCode('AXJ-AAAA-AAAA-AAAA'), null);
  });

  check('PDF do certificado: arquivo PDF real com código e link', () => {
    const cert = u.state.certificates[0];
    const pdf = api.certificatePdf(u, cert, 'https://axjlearn.onrender.com');
    assert.ok(Buffer.isBuffer(pdf) && pdf.slice(0, 5).toString() === '%PDF-');
    assert.ok(pdf.includes(Buffer.from(cert.verificationCode, 'latin1')));
    assert.ok(pdf.includes(Buffer.from('%%EOF', 'latin1')));
  });

  check('portfólio: privado por padrão, evidências automáticas, visibilidade por item', () => {
    const p = api.portfolioOf(u);
    assert.strictEqual(p.isPublic, false);
    assert.ok(p.items.some(i => i.kind === 'certificado'));
    assert.ok(p.items.some(i => i.kind === 'projeto'));
    assert.ok(p.items.some(i => i.kind === 'pratica'));
    const certItem = p.items.find(i => i.kind === 'certificado');
    api.mergeRecords(u, { portfolio: { visibility: { [certItem.id]: false } } });
    assert.ok(!api.portfolioOf(u).items.some(i => i.id === certItem.id));
    api.mergeRecords(u, { portfolio: { visibility: { [certItem.id]: true } } });
  });

  check('conquistas sem ranking + relatório por evidência demonstrada', () => {
    const a = api.achievementsOf(u);
    assert.ok(/sem ranking/i.test(a.note));
    assert.ok(a.items.find(i => i.id === 'primeira-aula').unlocked);
    const r = api.reportOf(u);
    assert.strictEqual(r.totals.certificates, 1);
    assert.ok(r.totals.lessonsDemonstrated >= 1);
    assert.ok(r.courses.some(c => c.courseId === course.id && c.percent > 0));
    assert.ok(/demonstrada/i.test(r.note));
  });

  check('motor: local nunca simulado, convencional disponível, personalidade validada', () => {
    const e = api.engineStatus(u, false);
    assert.strictEqual(e.chosen, 'convencional');
    assert.strictEqual(e.engines.find(x => x.id === 'local').available, false);
    assert.ok(e.localModels.every(m => m.installed === false));
    assert.throws(() => api.updateEngine(u, { mode: 'magico' }), /desconhecido/);
    const ok = api.updateEngine(u, { mode: 'local', personality: { humor: 'presente' },
      localMemory: { enabled: true, syncToAccount: false } });
    assert.strictEqual(ok.mode, 'local');
    assert.ok(/ainda não está instalado/i.test(ok.limitation));
  });

  check('pacote offline: aulas completas sem gabarito aberto', () => {
    const pkg = api.offlinePackage(course);
    assert.strictEqual(pkg.kind, 'axjlearn-curso-offline');
    assert.ok(pkg.lessons.length >= 6);
    const ex = pkg.lessons.flatMap(l => l.exercises).find(e => e.type === 'multipla-escolha');
    assert.ok(ex && /^[0-9a-f]{64}$/.test(ex.answerHash));
    assert.strictEqual(ex.answerIndex, undefined);
    assert.ok(!JSON.stringify(pkg).includes('"answerIndex"'));
    const manifest = api.offlineManifest(u);
    assert.ok(manifest.courses.length >= 70);
    assert.ok(manifest.shell.includes('/registros.js'));
  });

  check('fila offline: idempotente e exercício corrigido no servidor', () => {
    const answers = {};
    for (const e of lesson.exercises)
      answers[e.id] = e.type === 'multipla-escolha' ? e.answerIndex
        : 'Resposta completa usando ' + (e.acceptedCriteria || []).join(' e ') + ' com exemplo conferido.';
    const action = { clientId: 'off-teste-1', type: 'exercise-answers',
      courseId: course.id, lessonId: lesson.id, answers, at: Date.now() };
    const first = api.applyOfflineActions(u, [action,
      { clientId: 'off-teste-2', type: 'note', text: 'Anotação offline' },
      { clientId: 'off-teste-3', type: 'inventado' }]);
    assert.deepStrictEqual(first.applied, ['off-teste-1', 'off-teste-2']);
    assert.strictEqual(first.rejected.length, 1);
    const again = api.applyOfflineActions(u, [action]);
    assert.deepStrictEqual(again.duplicates, ['off-teste-1']);
    assert.strictEqual(again.applied.length, 0);
    assert.ok(u.content.progress[course.id][lesson.id].demonstrated);
  });

  await checkAsync('rotas públicas: verificar código, página, QR, PDF e portfólio por link', async () => {
    const cert = u.state.certificates[0];
    let res = fakeRes();
    await api.handle(req('GET', '/api/certificates/verify/' + cert.verificationCode), res,
      new URL('http://x/api/certificates/verify/' + cert.verificationCode), null,
      { sendJson, readBody: async () => ({}), rateLimited: () => false });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.valid, true);
    assert.strictEqual(res.body.certificate.studentName, 'Aluna Teste');

    res = fakeRes();
    await api.handle(req('GET', '/verificar/' + cert.verificationCode), res,
      new URL('http://x/verificar/' + cert.verificationCode), null,
      { sendJson, readBody: async () => ({}), rateLimited: () => false });
    assert.strictEqual(res.status, 200);
    assert.ok(String(res.body).includes('Certificado válido'));
    assert.ok(String(res.body).includes('<svg'));

    res = fakeRes();
    await api.handle(req('GET', '/api/records/certificates/cert-1/qr.svg'), res,
      new URL('http://x/api/records/certificates/cert-1/qr.svg'), u,
      { sendJson, readBody: async () => ({}), rateLimited: () => false });
    assert.strictEqual(res.status, 200);
    assert.ok(String(res.body).includes('<svg'));

    res = fakeRes();
    await api.handle(req('POST', '/api/records/portfolio/public-link'), res,
      new URL('http://x/api/records/portfolio/public-link'), u,
      { sendJson, readBody: async () => ({ enabled: true }), rateLimited: () => false });
    assert.strictEqual(res.status, 200);
    assert.match(res.body.publicUrl, /\/portfolio\/[A-Za-z0-9_-]{16,}$/);
    const token = res.body.publicUrl.split('/portfolio/')[1];
    assert.ok(!JSON.stringify(u.records).includes(token), 'token não fica em texto puro');

    res = fakeRes();
    await api.handle(req('GET', '/portfolio/' + token), res,
      new URL('http://x/portfolio/' + token), null,
      { sendJson, readBody: async () => ({}), rateLimited: () => false });
    assert.strictEqual(res.status, 200);
    assert.ok(String(res.body).includes('Aluna Teste'));

    res = fakeRes();
    await api.handle(req('POST', '/api/records/portfolio/public-link'), res,
      new URL('http://x/api/records/portfolio/public-link'), u,
      { sendJson, readBody: async () => ({ enabled: false }), rateLimited: () => false });
    res = fakeRes();
    await api.handle(req('GET', '/portfolio/' + token), res,
      new URL('http://x/portfolio/' + token), null,
      { sendJson, readBody: async () => ({}), rateLimited: () => false });
    assert.strictEqual(res.status, 404);
  });

  await checkAsync('exportação do portfólio em JSON/HTML/PDF', async () => {
    for (const format of ['json', 'html', 'pdf']) {
      const res = fakeRes();
      await api.handle(req('GET', '/api/records/portfolio/export?format=' + format), res,
        new URL('http://x/api/records/portfolio/export?format=' + format), u,
        { sendJson, readBody: async () => ({}), rateLimited: () => false });
      assert.strictEqual(res.status, 200, format);
      assert.ok(res.body && res.body.length > 100, format);
      if (format === 'pdf') assert.strictEqual(res.body.slice(0, 5).toString(), '%PDF-');
    }
  });

  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo verde nos registros.');
  process.exit(falhas ? 1 : 0);
})();
