'use strict';
/* Experiência (backend): onboarding/home, memória educacional com
   consentimento duplo separada de user.memory/conversas, curiosidades com
   anexo validado, merge por id/updatedAt + tombstones, recomendações
   fundamentadas, relações sem auto-merge, transformação e rotas handle.
   Unitário puro: clean/saveDb/expansionApi/contentApi falsos, sem servidor. */
const assert = require('assert');
const { createExperience, REASONS, SECTIONS, LIMITS } = require('../src/experience');

let falhas = 0;
function check(nome, fn) {
  try { fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}
async function checkAsync(nome, fn) {
  try { await fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}
const throws400 = fn => assert.throws(fn, e => e.status === 400);

let saves = 0;
const api = createExperience({
  clean: (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max),
  saveDb: () => { saves++; },
  expansionApi: {
    derived: () => ({
      radar: [{ id: 'radar-1', topic: 'frações equivalentes', severity: 4,
        evidence: 'Dois exercícios errados seguidos.', recommendation: 'Prática guiada com desenhos.' }],
    }),
    profile: () => ({ goals: ['Passar no concurso'], interests: ['matemática'],
      difficulties: ['frações'], strengths: [], knowledge: [] }),
    diagnostic: () => ({ status: 'em-andamento', topic: 'matemática básica', goal: '', difficulties: [] }),
  },
  contentApi: {
    COURSES: [{ id: 'mat-basica', title: 'Matemática básica sem medo', area: 'matemática',
      desc: 'Frações e contas do dia a dia.', status: 'publicado' }],
    byId: id => (id === 'mat-basica' ? { id, title: 'Matemática básica sem medo' } : null),
  },
});
const novoUser = () => ({
  id: 'u1',
  state: { goals: ['Passar no concurso'], progress: { 'curso:mat-basica': 'em-andamento' },
    createdCourses: [], certificates: [] },
  memory: { enabled: true, items: ['SEGREDO_MEMORIA_PESSOAL'], updatedAt: 1 },
  conversations: [{ id: 'c1', messages: [{ role: 'user', content: 'SEGREDO_CONVERSA' }] }],
});
const T = 1700000000000;

(async () => {
  check('catálogos: 8 motivos e 10 seções com ids do contrato', () => {
    assert.strictEqual(REASONS.length, 8);
    assert.deepStrictEqual(REASONS.map(r => r.id),
      ['aprender-novo', 'ja-estudo', 'profissional', 'fazendo', 'curiosidades', 'prova', 'conversar-axia', 'explorar']);
    assert.strictEqual(REASONS[1].label, 'Já estudo e preciso de acompanhamento');
    assert.deepStrictEqual(SECTIONS.map(s => s.id),
      ['continuar', 'recomendacoes', 'curiosidades', 'memoria', 'explorar', 'praticas', 'vida', 'comunidades', 'objetivos', 'caminho']);
    assert.strictEqual(LIMITS.attachmentDataUrlChars, 1500000);
  });

  check('empty/ensure: estrutura completa, consentimento desligado, seções completas', () => {
    const u = novoUser();
    const e = api.ensureExperience(u);
    assert.strictEqual(e.onboarding.status, 'novo');
    assert.strictEqual(e.home.sections.length, 10);
    assert.strictEqual(e.educationalMemory.enabled, false);
    assert.strictEqual(e.educationalMemory.useInAxia, false);
    assert.deepStrictEqual(e.curiosities, []);
    const p = api.publicExperience(u);
    assert.strictEqual(p.catalog.reasons.length, 8);
    assert.ok(p.limits.educationalMemory > 0);
  });

  check('merge onboarding/home: mais novo vence, antigo perde, campo ausente preserva', () => {
    const u = novoUser();
    api.mergeExperience(u, { onboarding: { status: 'concluido', reasons: ['prova', 'curiosidades'], note: 'prova em março', updatedAt: T + 1000 } });
    assert.strictEqual(u.experience.onboarding.status, 'concluido');
    assert.ok(u.experience.onboarding.completedAt);
    api.mergeExperience(u, { onboarding: { status: 'pulado', reasons: [], updatedAt: T } });
    assert.strictEqual(u.experience.onboarding.status, 'concluido');
    assert.deepStrictEqual(u.experience.onboarding.reasons, ['prova', 'curiosidades']);
    api.mergeExperience(u, { home: { sections: [{ id: 'comunidades', visible: false, order: 0 }, { id: 'continuar', order: 5 }], updatedAt: T + 2000 } });
    assert.strictEqual(u.experience.home.sections[0].id, 'comunidades');
    assert.strictEqual(u.experience.home.sections[0].visible, false);
    assert.strictEqual(u.experience.home.sections.length, 10);
    throws400(() => api.mergeExperience(u, { onboarding: { reasons: ['motivo-inventado'], updatedAt: T + 3000 } }));
    throws400(() => api.mergeExperience(u, { home: { sections: [{ id: 'secao-inventada' }], updatedAt: T + 3000 } }));
    assert.strictEqual(u.experience.onboarding.status, 'concluido', 'erro 400 não deixa meia alteração');
  });

  check('memória educacional: consentimento explícito, item, axiaContext só com os dois true', () => {
    const u = novoUser();
    api.mergeExperience(u, { educationalMemory: {
      items: [
        { id: 'mem-1', kind: 'dificuldade', title: 'Frações equivalentes', topic: 'matemática',
          detail: 'Trava ao simplificar.', evidence: 'Errou 2 exercícios.', confidence: 70, enabled: true, updatedAt: T + 1000 },
        { id: 'mem-2', kind: 'interesse', title: 'Item desligado', enabled: false, updatedAt: T + 1000 },
      ],
      updatedAt: T + 1000,
    } });
    assert.strictEqual(api.axiaContext(u), null, 'sem consentimento, nada vai pra AXIA');
    api.mergeExperience(u, { educationalMemory: { enabled: true, updatedAt: T + 2000 } });
    assert.strictEqual(api.axiaContext(u), null, 'só enabled não basta');
    api.mergeExperience(u, { educationalMemory: { useInAxia: true, updatedAt: T + 3000 } });
    const ctx = api.axiaContext(u);
    assert.ok(ctx.includes('Frações equivalentes') && ctx.includes('confiança: 70%'));
    assert.ok(!ctx.includes('Item desligado'), 'item enabled:false fica fora');
    assert.ok(!ctx.includes('SEGREDO_MEMORIA_PESSOAL') && !ctx.includes('SEGREDO_CONVERSA'),
      'nunca mistura memória pessoal nem conversas');
    assert.strictEqual(u.memory.items[0], 'SEGREDO_MEMORIA_PESSOAL', 'user.memory intacta');
    /* sync antigo não desliga consentimento novo */
    api.mergeExperience(u, { educationalMemory: { enabled: false, useInAxia: false, updatedAt: T } });
    assert.strictEqual(u.experience.educationalMemory.enabled, true);
    throws400(() => api.mergeExperience(u, { educationalMemory: { enabled: 'sim', updatedAt: T + 4000 } }));
    throws400(() => api.mergeExperience(u, { educationalMemory: { items: [{ kind: 'inventado', title: 'x' }] } }));
  });

  check('merge/tombstone: item novo de sync antigo entra, apagado não ressuscita, mais novo ressuscita', () => {
    const u = novoUser();
    api.mergeExperience(u, { curiosities: [
      { id: 'cur-1', kind: 'texto', title: 'Por que o céu muda de cor?', tags: ['céu', 'luz'], category: 'natureza', updatedAt: T + 1000 },
      { id: 'cur-2', kind: 'link', title: 'Vídeo sobre luz e cores do céu', url: 'https://exemplo.com/luz', tags: ['luz'], category: 'natureza', updatedAt: T + 1000 },
    ] });
    api.mergeExperience(u, { curiosities: [
      { id: 'cur-1', title: 'TITULO VELHO', updatedAt: T },
      { id: 'cur-3', kind: 'trecho', title: 'Trecho sobre pôr do sol e luz', body: 'A luz atravessa mais ar no pôr do sol.', tags: ['pôr do sol'], updatedAt: T },
    ] });
    assert.strictEqual(u.experience.curiosities.find(c => c.id === 'cur-1').title, 'Por que o céu muda de cor?');
    assert.ok(u.experience.curiosities.some(c => c.id === 'cur-3'));
    api.mergeExperience(u, { deleted: [{ collection: 'curiosities', id: 'cur-2', deletedAt: T + 2000 }] });
    assert.ok(!u.experience.curiosities.some(c => c.id === 'cur-2'));
    api.mergeExperience(u, { curiosities: [{ id: 'cur-2', title: 'Vídeo sobre luz', updatedAt: T + 1000 }] });
    assert.ok(!u.experience.curiosities.some(c => c.id === 'cur-2'), 'sync velho não ressuscita');
    api.mergeExperience(u, { curiosities: [{ id: 'cur-2', title: 'Vídeo sobre luz (recriado)', url: 'https://exemplo.com/luz', tags: ['luz'], category: 'natureza', updatedAt: T + 3000 }] });
    assert.ok(u.experience.curiosities.some(c => c.id === 'cur-2' && c.title.includes('recriado')));
    throws400(() => api.mergeExperience(u, { deleted: [{ collection: 'conversas', id: 'x' }] }));
  });

  check('curiosidade: validação de url, anexo (mime e teto 1.5M) e kinds', () => {
    const u = novoUser();
    throws400(() => api.mergeExperience(u, { curiosities: [{ kind: 'link', title: 'x', url: 'javascript:alert(1)' }] }));
    throws400(() => api.mergeExperience(u, { curiosities: [{ kind: 'inventado', title: 'x' }] }));
    throws400(() => api.mergeExperience(u, { curiosities: [{ kind: 'imagem', title: 'print', attachment: { name: 'a.exe', type: 'application/x-msdownload', size: 10, dataUrl: 'data:application/x-msdownload;base64,AAAA' } }] }));
    throws400(() => api.mergeExperience(u, { curiosities: [{ kind: 'imagem', title: 'print', attachment: { name: 'a.png', type: 'image/png', size: 10, dataUrl: 'data:image/png;base64,' + 'A'.repeat(1500001) } }] }));
    api.mergeExperience(u, { curiosities: [{ id: 'cur-img', kind: 'print', title: 'Print da tela', favorite: true,
      attachment: { name: 'tela.png', type: 'image/png', size: 1234, dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }, updatedAt: T + 1000 }] });
    const c = u.experience.curiosities.find(x => x.id === 'cur-img');
    assert.strictEqual(c.attachment.type, 'image/png');
    assert.strictEqual(c.favorite, true);
    assert.strictEqual(c.status, 'nova');
  });

  check('derived: recomendações fundamentadas, plano, atalhos e relações sem auto-merge', () => {
    const u = novoUser();
    api.mergeExperience(u, {
      onboarding: { status: 'concluido', reasons: ['prova', 'curiosidades'], updatedAt: T + 1000 },
      educationalMemory: { enabled: true, useInAxia: false, updatedAt: T + 1000, items: [
        { id: 'mem-1', kind: 'revisao', title: 'Revisar frações', topic: 'matemática', updatedAt: T + 1000 }] },
      curiosities: [
        { id: 'cur-1', kind: 'texto', title: 'Por que o céu muda de cor?', tags: ['céu', 'luz'], category: 'natureza', favorite: true, updatedAt: T + 1000 },
        { id: 'cur-2', kind: 'link', title: 'Vídeo sobre luz e cores do céu', url: 'https://exemplo.com/luz', tags: ['luz'], category: 'natureza', updatedAt: T + 2000 },
        { id: 'cur-3', kind: 'texto', title: 'Receita de bolo de cenoura', tags: ['cozinha'], category: 'comida', updatedAt: T + 3000 },
      ],
    });
    const d = api.derived(u);
    const titles = d.recommendations.map(r => r.title).join(' | ');
    assert.ok(d.recommendations.every(r => r.id && r.detail && r.evidence && r.action && r.action.view),
      'toda recomendação tem evidência e ação');
    assert.ok(titles.includes('Continua: Matemática básica'), 'continuar usa progresso + catálogo: ' + titles);
    assert.ok(titles.includes('frações equivalentes'), 'radar da expansão entra');
    assert.ok(titles.includes('Revisa: Revisar frações'), 'memória habilitada entra');
    assert.ok(titles.includes('favorita'), 'curiosidade favorita entra');
    assert.ok(d.recommendations.some(r => r.evidence.includes('Já estudo') || r.evidence.includes('prova') || r.id.startsWith('motivo:')),
      'motivo do onboarding fundamenta recomendação');
    assert.ok(d.plan.steps.length >= 3 && d.planSteps === d.plan.steps);
    assert.ok(d.shortcuts.some(s => s.view === 'estudos') && d.shortcuts.some(s => s.view === 'curiosidades'));
    assert.strictEqual(d.relationSuggestions.length, 1, 'só o par céu/luz se relaciona');
    assert.deepStrictEqual([...d.relationSuggestions[0].curiosityIds].sort(), ['cur-1', 'cur-2']);
    assert.ok(d.relationSuggestions[0].reasons.join(' ').includes('luz'));
    assert.strictEqual(u.experience.curiosities.length, 3, 'sugestão não junta nada sozinha');
    const p = api.payload(u);
    assert.strictEqual(p.ok, true);
    assert.ok(p.experience && p.derived && typeof p.serverTime === 'number');
  });

  check('derived sem dados: onboarding pendente vira primeira recomendação', () => {
    const u = novoUser(); u.state = { goals: [], progress: {} };
    const semExpansao = createExperience({ clean: (v, m = 200) => String(v == null ? '' : v).trim().slice(0, m), saveDb: () => {} });
    const d = semExpansao.derived(u);
    assert.strictEqual(d.recommendations[0].id, 'onboarding');
    assert.ok(d.shortcuts.length >= 3);
  });

  /* handle básico com req/res falsos */
  const call = async (user, method, route, body) => {
    const url = new URL('http://teste' + route);
    let status = null, json = null;
    const helpers = {
      sendJson: (req, res, st, obj) => { status = st; json = obj; },
      readBody: async () => body || {},
      rateLimited: () => false,
    };
    const handled = await api.handle({ method }, {}, url, user, helpers);
    return { handled, status, json };
  };

  await checkAsync('handle: 401 sem conta e rota de fora devolve false', async () => {
    const r = await call(null, 'GET', '/api/experience');
    assert.strictEqual(r.status, 401);
    const fora = await call(novoUser(), 'GET', '/api/expansion');
    assert.strictEqual(fora.handled, false);
  });

  await checkAsync('handle: onboarding, home, memória (consentimento/item/PUT/DELETE)', async () => {
    const u = novoUser();
    let r = await call(u, 'GET', '/api/experience');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.experience.onboarding.status, 'novo');
    r = await call(u, 'PUT', '/api/experience/onboarding', { status: 'concluido', reasons: ['fazendo'] });
    assert.strictEqual(r.json.experience.onboarding.status, 'concluido');
    r = await call(u, 'PUT', '/api/experience/home', { sections: [{ id: 'vida', visible: false }], shortcuts: [{ label: 'Projetos', view: 'praticas' }] });
    assert.strictEqual(r.json.experience.home.sections.find(s => s.id === 'vida').visible, false);
    assert.strictEqual(r.json.derived.shortcuts[0].label, 'Projetos', 'atalho da pessoa manda');
    r = await call(u, 'POST', '/api/experience/memory', { enabled: true, useInAxia: true });
    assert.strictEqual(r.status, 200);
    r = await call(u, 'POST', '/api/experience/memory', { item: { kind: 'estrategia', title: 'Desenhar a fração', topic: 'matemática' } });
    assert.strictEqual(r.status, 201);
    const itemId = r.json.item.id;
    assert.ok(api.axiaContext(u).includes('Desenhar a fração'));
    r = await call(u, 'PUT', '/api/experience/memory/' + itemId, { detail: 'Funciona melhor que conta de cabeça.' });
    assert.strictEqual(r.json.item.detail, 'Funciona melhor que conta de cabeça.');
    assert.strictEqual(r.json.item.title, 'Desenhar a fração', 'PUT parcial preserva o resto');
    r = await call(u, 'DELETE', '/api/experience/memory/' + itemId);
    assert.strictEqual(r.status, 200);
    assert.ok(!u.experience.educationalMemory.items.some(i => i.id === itemId));
    assert.ok(u.experience.deleted.some(t => t.collection === 'educationalMemory' && t.id === itemId));
    r = await call(u, 'DELETE', '/api/experience/memory/' + itemId);
    assert.strictEqual(r.status, 404);
    r = await call(u, 'POST', '/api/experience/memory', { enabled: 'sim' });
    assert.strictEqual(r.status, 400);
  });

  await checkAsync('handle: curiosidades CRUD, transform e relations (aceitar/dispensar)', async () => {
    const u = novoUser();
    let r = await call(u, 'POST', '/api/experience/curiosities',
      { kind: 'texto', title: 'Por que o céu muda de cor?', tags: ['céu', 'luz'], category: 'natureza' });
    assert.strictEqual(r.status, 201);
    const a = r.json.curiosity.id;
    r = await call(u, 'POST', '/api/experience/curiosities',
      { kind: 'link', title: 'Luz e cores do céu em vídeo', url: 'https://exemplo.com/luz', tags: ['luz'], category: 'natureza' });
    const b = r.json.curiosity.id;
    assert.strictEqual(r.json.derived.relationSuggestions.length, 1);

    r = await call(u, 'POST', '/api/experience/curiosities/' + a + '/transform', { type: 'aula' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.json.transformation.type, 'aula');
    assert.strictEqual(r.json.transformation.status, 'preparado');
    assert.ok(r.json.transformation.prompt.includes('céu muda de cor'));
    assert.ok(r.json.transformation.steps.length >= 3);
    assert.strictEqual(r.json.curiosity.status, 'transformada');
    assert.strictEqual(r.json.curiosity.transformations.length, 1);
    r = await call(u, 'POST', '/api/experience/curiosities/' + a + '/transform', { type: 'inventado' });
    assert.strictEqual(r.status, 400);

    r = await call(u, 'POST', '/api/experience/curiosities/' + a + '/relations', { relatedId: b, decision: 'dismissed' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.json.derived.relationSuggestions.length, 0, 'dispensada não sugere de novo');
    assert.ok(u.experience.curiosities.find(c => c.id === b).relatedDismissed.includes(a), 'vale dos dois lados');
    r = await call(u, 'POST', '/api/experience/curiosities/' + a + '/relations', { relatedId: b, decision: 'accepted' });
    assert.ok(u.experience.curiosities.find(c => c.id === a).relatedAccepted.includes(b));
    assert.ok(!u.experience.curiosities.find(c => c.id === a).relatedDismissed.includes(b));
    assert.strictEqual(u.experience.curiosities.length, 2, 'aceitar relação não junta os conteúdos');
    r = await call(u, 'POST', '/api/experience/curiosities/' + a + '/relations', { relatedId: a, decision: 'accepted' });
    assert.strictEqual(r.status, 400);

    r = await call(u, 'PUT', '/api/experience/curiosities/' + a, { favorite: true });
    assert.strictEqual(r.json.curiosity.favorite, true);
    assert.strictEqual(r.json.curiosity.transformations.length, 1, 'PUT parcial preserva transformações');
    r = await call(u, 'DELETE', '/api/experience/curiosities/' + b);
    assert.strictEqual(r.status, 200);
    assert.ok(!u.experience.curiosities.some(c => c.id === b));
    r = await call(u, 'PUT', '/api/experience', { experience: { onboarding: { status: 'pulado', updatedAt: Date.now() + 1000 } } });
    assert.strictEqual(r.json.experience.onboarding.status, 'pulado');
    assert.ok(r.json.experience.onboarding.skippedAt);
    r = await call(u, 'GET', '/api/experience/rota-inventada');
    assert.strictEqual(r.status, 404);
  });

  check('saveDb chamado nas escritas; limites de coleção são 400', () => {
    assert.ok(saves > 5, 'saveDb chamado ' + saves + ' vezes');
    const u = novoUser();
    const muitas = Array.from({ length: LIMITS.curiosities + 1 }, (_, i) =>
      ({ id: 'cur-' + i, kind: 'texto', title: 'Curiosidade ' + i, updatedAt: T + i }));
    throws400(() => api.mergeExperience(u, { curiosities: muitas }));
    assert.strictEqual(api.ensureExperience(u).curiosities.length, 0, 'nada entrou pela metade');
  });

  console.log(falhas ? ('\n' + falhas + ' FALHA(S) na experiência') : '\nExperiência: tudo verde');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
