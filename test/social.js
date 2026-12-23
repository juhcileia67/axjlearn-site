'use strict';
/* Social: comunidade multiusuário (privacidade/bloqueio/denúncia/moderação),
   Estúdio de Criação gratuito (licença/referências/anti-meta/revisão),
   turmas de professor, laboratório, objetivos, conhecimento prévio com
   exercícios reais sem gabarito/certificado automático e conversa que vira
   material salvo sem IA fingida. Usuários falsos, banco em memória. */
const assert = require('assert');
const { createSocial, emptySocial, LIMITS } = require('../src/social');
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
const dbRoot = { users, sessions: [] };
let saves = 0;
const api = createSocial({
  clean, saveDb: () => { saves++; }, contentApi,
  users: () => users, db: () => dbRoot,
});
function novoUser(name) {
  const u = {
    id: 'u' + (users.length + 1) + '-' + name.toLowerCase(),
    name: name + ' Sobrenome Teste',
    email: name.toLowerCase() + '@exemplo.local',
    state: { certificates: [], assessments: {}, progress: {} },
    social: emptySocial(),
  };
  users.push(u);
  return u;
}
const ana = novoUser('Ana'), bia = novoUser('Bia'), caio = novoUser('Caio'),
  duda = novoUser('Duda'), eva = novoUser('Eva'), fabio = novoUser('Fabio');

async function call(user, method, path, body, opts = {}) {
  const res = { status: 0, body: null };
  const req = { method, url: path, headers: { host: 'axjlearn.onrender.com' },
    socket: { remoteAddress: '127.0.0.1' } };
  const handled = await api.handle(req, res, new URL('http://x' + path), user, {
    sendJson: (rq, rs, status, obj) => { rs.status = status; rs.body = obj; },
    readBody: async () => body || {},
    rateLimited: opts.rateLimited || (() => false),
  });
  return { ...res, handled };
}
const semContato = obj => {
  const text = JSON.stringify(obj);
  assert.ok(!text.includes('@exemplo.local'), 'e-mail vazou: ' + text.slice(0, 300));
  assert.ok(!text.includes('Sobrenome Teste'), 'nome completo vazou sem nome de exibição');
};

function lessonBody(topic, extra) {
  return [
    topic + ' aparece quando a gente divide algo em partes iguais e quer falar de uma dessas partes com precisão.',
    'Pensa numa pizza cortada em quatro pedaços do mesmo tamanho: cada pedaço é um quarto do todo, e dois pedaços juntos formam metade.',
    'O número de baixo mostra em quantas partes iguais o todo foi dividido, enquanto o número de cima conta quantas partes foram pegas.',
    'Quando os pedaços têm tamanhos diferentes, a comparação fica injusta, por isso a divisão em partes iguais é a base da ideia inteira.',
    'Na cozinha, meia xícara, um terço de xícara e três quartos de xícara são medidas que aparecem em receitas de bolo, pão e molho.',
    'Somar pedaços do mesmo tamanho é contar pedaços: um quarto mais dois quartos são três quartos, sem mudar o tamanho de cada pedaço.',
    'Desenhar o todo dividido ajuda a enxergar o tamanho de cada parte antes de fazer qualquer conta no papel ou de cabeça.',
    extra,
  ].join(' ');
}
function makeCourse(overrides = {}) {
  const lesson = (title, topic, extra) => ({
    title, objective: 'Entender ' + topic + ' com desenho, exemplo de cozinha e conta conferida.',
    body: lessonBody(topic, extra),
    example: 'Exemplo: uma receita pede três quartos de xícara de leite; usando a medida de um quarto três vezes, o total fecha certinho sem sobrar nem faltar.',
    minutes: 25,
    exercises: [
      { type: 'multipla-escolha', prompt: 'Uma pizza foi dividida em 4 partes iguais e tu pegou 1 parte. Quanto tu pegou?',
        options: ['Um quarto', 'Um meio', 'Quatro inteiros'], answerIndex: 0,
        hint: 'Conta as partes pegadas e o total de partes iguais.',
        explanation: 'Um quarto: uma parte pegada de um todo dividido em quatro partes iguais.' },
      { type: 'aberta', prompt: 'Explica com tuas palavras o que significa metade de uma receita.',
        acceptedCriteria: ['metade', 'partes iguais'], hint: 'Pensa em dividir tudo em dois lados iguais.',
        explanation: 'Metade é uma de duas partes iguais do todo; numa receita, cada ingrediente cai pela metade.' },
    ],
  });
  return {
    title: 'Frações na cozinha sem medo',
    description: 'Frações explicadas com pizza, receita e medidas de xícara, do significado de cada número até somar pedaços do mesmo tamanho com desenho e conferência.',
    area: 'Matemática', level: 'comecando',
    license: 'CC BY 4.0',
    references: [{
      title: 'Fração', author: 'Colaboradores da Wikipédia', origin: 'Wikimedia — Wikipédia em português',
      url: 'https://pt.wikipedia.org/wiki/Fra%C3%A7%C3%A3o', license: 'CC BY-SA 4.0',
      usage: 'referência de apoio com atribuição',
    }],
    modules: [{
      title: 'Pedaços iguais', description: 'O significado de dividir em partes iguais.',
      lessons: [
        lesson('O que é uma fração', 'a fração',
          'Um erro comum é olhar só para o número de cima e esquecer o tamanho do pedaço, que é quem manda na comparação entre frações diferentes.'),
        lesson('Somando pedaços iguais', 'a soma de frações',
          'Outro cuidado é conferir se os pedaços comparados vieram de todos do mesmo tamanho, porque metade de uma pizza pequena não é metade de uma grande.'),
      ],
    }],
    ...overrides,
  };
}

(async () => {
  await checkAsync('auth: sem conta é 401, rota fora do social não é tratada', async () => {
    const semConta = await call(null, 'GET', '/api/social');
    assert.strictEqual(semConta.status, 401);
    const fora = await call(ana, 'GET', '/api/records');
    assert.strictEqual(fora.handled, false);
    assert.ok(LIMITS.reportHideThreshold === 3);
  });

  let grupoPublico, postBia;
  await checkAsync('perfil e grupo público: nome de exibição, leitura aberta, post só de membro', async () => {
    let r = await call(ana, 'PUT', '/api/social/profile', { displayName: 'Ana Professora' });
    assert.strictEqual(r.status, 200);
    r = await call(ana, 'PUT', '/api/social/profile', { displayName: 'ana@exemplo.local' });
    assert.strictEqual(r.status, 400, 'contato no nome de exibição é recusado');
    r = await call(ana, 'POST', '/api/social/groups', {
      name: 'Matemática sem vergonha', description: 'Dúvidas de matemática do dia a dia.',
      topic: 'Matemática', privacy: 'publico', price: 10,
    });
    assert.strictEqual(r.status, 400, 'campo de preço é recusado: tudo gratuito');
    r = await call(ana, 'POST', '/api/social/groups', {
      name: 'Matemática sem vergonha', description: 'Dúvidas de matemática do dia a dia.',
      topic: 'Matemática', privacy: 'publico',
    });
    assert.strictEqual(r.status, 201);
    grupoPublico = r.body.group;
    assert.strictEqual(grupoPublico.owner.displayName, 'Ana Professora');
    semContato(r.body);

    r = await call(bia, 'GET', '/api/social/groups/' + grupoPublico.id + '/posts');
    assert.strictEqual(r.status, 200, 'grupo público qualquer conta lê');
    r = await call(bia, 'POST', '/api/social/groups/' + grupoPublico.id + '/posts',
      { title: 'Oi', body: 'Posso perguntar?' });
    assert.strictEqual(r.status, 403, 'postar exige ser membro');
    r = await call(bia, 'POST', '/api/social/groups/' + grupoPublico.id + '/join');
    assert.strictEqual(r.body.group.isMember, true);
    assert.ok(Array.isArray(r.body.group.members), 'membro vê lista de membros');
    r = await call(eva, 'GET', '/api/social/groups/' + grupoPublico.id);
    assert.strictEqual(r.body.group.members, undefined, 'não-membro não vê lista de membros');
    assert.ok(r.body.group.memberCount >= 2);

    r = await call(bia, 'POST', '/api/social/groups/' + grupoPublico.id + '/posts',
      { title: 'Meu telefone', body: 'Me chama no (51) 99999-8888 pra estudar' });
    assert.strictEqual(r.status, 400, 'telefone em post público é recusado');
    r = await call(bia, 'POST', '/api/social/groups/' + grupoPublico.id + '/posts',
      { title: 'Dúvida de fração', body: 'Por que um quarto é menor que um terço se 4 é maior que 3?' });
    assert.strictEqual(r.status, 201);
    postBia = r.body.post;
    semContato(r.body);
    r = await call(ana, 'POST', '/api/social/posts/' + postBia.id + '/comments',
      { body: 'Porque o todo foi dividido em mais pedaços, então cada pedaço fica menor.' });
    assert.strictEqual(r.status, 201);
    r = await call(bia, 'GET', '/api/social/posts/' + postBia.id + '/comments');
    assert.strictEqual(r.body.comments.length, 1);
    assert.strictEqual(r.body.post.commentCount, 1);
    assert.ok(!JSON.stringify(r.body).includes('"likes"'), 'sem curtidas/ranking');
  });

  await checkAsync('grupo de membros: invisível pra fora, entra pelo convite (id)', async () => {
    let r = await call(ana, 'POST', '/api/social/groups', {
      name: 'Turma fechada de revisão', description: 'Só quem está revisando junto.',
      topic: 'Revisão', privacy: 'membros',
    });
    assert.strictEqual(r.status, 201);
    const fechado = r.body.group;
    r = await call(duda, 'GET', '/api/social/groups');
    assert.ok(!r.body.groups.some(g => g.id === fechado.id), 'não lista grupo de membros pra fora');
    r = await call(duda, 'GET', '/api/social/groups/' + fechado.id);
    assert.strictEqual(r.status, 404, 'não vaza existência');
    r = await call(duda, 'GET', '/api/social/groups/' + fechado.id + '/posts');
    assert.strictEqual(r.status, 404);
    await call(ana, 'POST', '/api/social/groups/' + fechado.id + '/posts',
      { title: 'Combinado', body: 'Revisão toda quinta depois da janta, tragam as dúvidas anotadas.' });
    r = await call(duda, 'POST', '/api/social/groups/' + fechado.id + '/join');
    assert.strictEqual(r.status, 200, 'quem recebe o convite entra');
    r = await call(duda, 'GET', '/api/social/groups/' + fechado.id + '/posts');
    assert.strictEqual(r.body.posts.length, 1);
  });

  await checkAsync('bloqueio: some dos dois lados e impede interagir; desbloquear volta', async () => {
    await call(caio, 'POST', '/api/social/groups/' + grupoPublico.id + '/join');
    let r = await call(caio, 'POST', '/api/social/groups/' + grupoPublico.id + '/posts',
      { title: 'Post do Caio', body: 'Alguém quer revisar frações comigo hoje?' });
    const postCaio = r.body.post;
    r = await call(bia, 'POST', '/api/social/blocks', { userId: caio.id });
    assert.strictEqual(r.status, 201);
    semContato(r.body);
    r = await call(bia, 'GET', '/api/social/groups/' + grupoPublico.id + '/posts');
    assert.ok(!r.body.posts.some(p => p.id === postCaio.id), 'quem bloqueou não vê');
    r = await call(caio, 'GET', '/api/social/groups/' + grupoPublico.id + '/posts');
    assert.ok(!r.body.posts.some(p => p.id === postBia.id), 'quem foi bloqueado também não vê');
    r = await call(caio, 'POST', '/api/social/posts/' + postBia.id + '/comments', { body: 'Oi?' });
    assert.strictEqual(r.status, 404, 'não interage com quem bloqueou');
    r = await call(bia, 'POST', '/api/social/blocks', { userId: bia.id });
    assert.strictEqual(r.status, 400, 'não bloqueia a si mesmo');
    r = await call(bia, 'DELETE', '/api/social/blocks/' + caio.id);
    assert.strictEqual(r.status, 200);
    r = await call(bia, 'GET', '/api/social/groups/' + grupoPublico.id + '/posts');
    assert.ok(r.body.posts.some(p => p.id === postCaio.id), 'desbloqueou, volta a ver');
  });

  await checkAsync('denúncia e moderação: 3 distintos ocultam, fila só de moderadores, autor não se mantém', async () => {
    let r = await call(ana, 'POST', '/api/social/groups', {
      name: 'Clube de leitura', description: 'Livros e resenhas sem spoiler.',
      topic: 'Leitura', privacy: 'publico',
    });
    const clube = r.body.group;
    for (const u of [bia, caio, duda, eva, fabio])
      await call(u, 'POST', '/api/social/groups/' + clube.id + '/join');
    r = await call(ana, 'POST', '/api/social/groups/' + clube.id + '/moderators',
      { userId: bia.id, action: 'add' });
    assert.strictEqual(r.status, 200);
    assert.ok(r.body.group.moderators.some(m => m.id === bia.id));

    r = await call(caio, 'POST', '/api/social/groups/' + clube.id + '/posts',
      { title: 'Spam', body: 'Comprem meu curso milagroso agora mesmo, vagas acabando!!!' });
    const spam = r.body.post;
    r = await call(caio, 'POST', '/api/social/reports',
      { targetType: 'post', targetId: spam.id, reason: 'spam' });
    assert.strictEqual(r.status, 400, 'não denuncia o próprio post');
    r = await call(duda, 'POST', '/api/social/reports',
      { targetType: 'post', targetId: spam.id, reason: 'spam', details: 'Propaganda repetida.' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.hidden, false);
    r = await call(duda, 'POST', '/api/social/reports',
      { targetType: 'post', targetId: spam.id, reason: 'spam' });
    assert.strictEqual(r.status, 409, 'denúncia repetida da mesma pessoa não conta de novo');
    await call(eva, 'POST', '/api/social/reports',
      { targetType: 'post', targetId: spam.id, reason: 'spam' });
    r = await call(fabio, 'POST', '/api/social/reports',
      { targetType: 'post', targetId: spam.id, reason: 'spam' });
    assert.strictEqual(r.body.hidden, true, 'terceiro denunciante distinto oculta');
    assert.strictEqual(r.body.distinctReporters, 3);

    r = await call(duda, 'GET', '/api/social/groups/' + clube.id + '/posts');
    assert.ok(!r.body.posts.some(p => p.id === spam.id), 'oculto some pra membros comuns');
    r = await call(caio, 'GET', '/api/social/groups/' + clube.id + '/posts');
    const vistoAutor = r.body.posts.find(p => p.id === spam.id);
    assert.ok(vistoAutor && vistoAutor.status === 'oculto' && vistoAutor.hiddenReason,
      'autor vê o próprio post oculto com o motivo');
    r = await call(caio, 'GET', '/api/social/moderation/reports');
    assert.strictEqual(r.body.reports.length, 0, 'fila não é pra qualquer um');
    r = await call(bia, 'GET', '/api/social/moderation/reports');
    assert.ok(r.body.reports.length >= 3, 'moderadora vê a fila');
    semContato(r.body);
    const denuncia = r.body.reports.find(x => x.targetId === spam.id);
    assert.strictEqual(denuncia.distinctReporters, 3);
    r = await call(ana, 'POST', '/api/social/moderation/reports/' + denuncia.id, { action: 'manter' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.targetStatus, 'publicado', 'moderação mantém e restaura');
    r = await call(duda, 'GET', '/api/social/groups/' + clube.id + '/posts');
    assert.ok(r.body.posts.some(p => p.id === spam.id));

    /* moderadora autora não decide manter o próprio conteúdo */
    r = await call(bia, 'POST', '/api/social/groups/' + clube.id + '/posts',
      { title: 'Post polêmico', body: 'Opinião forte sobre o final do livro, sem spoiler prometido.' });
    const postMod = r.body.post;
    for (const u of [duda, eva, fabio])
      await call(u, 'POST', '/api/social/reports',
        { targetType: 'post', targetId: postMod.id, reason: 'conteudo-inadequado' });
    r = await call(bia, 'GET', '/api/social/moderation/reports');
    const denunciaMod = r.body.reports.find(x => x.targetId === postMod.id);
    assert.strictEqual(denunciaMod.canKeep, false);
    r = await call(bia, 'POST', '/api/social/moderation/reports/' + denunciaMod.id, { action: 'manter' });
    assert.strictEqual(r.status, 403, 'autora não se mantém');
    r = await call(ana, 'POST', '/api/social/moderation/reports/' + denunciaMod.id, { action: 'remover' });
    assert.strictEqual(r.body.targetStatus, 'removido', 'outra moderadora remove');
    r = await call(bia, 'GET', '/api/social/posts/' + postMod.id);
    assert.strictEqual(r.status, 404);
  });

  await checkAsync('sair do grupo: dono passa a vez, grupo vazio some', async () => {
    let r = await call(ana, 'POST', '/api/social/groups',
      { name: 'Grupo temporário', description: '', topic: '', privacy: 'publico' });
    const temp = r.body.group;
    await call(bia, 'POST', '/api/social/groups/' + temp.id + '/join');
    r = await call(ana, 'POST', '/api/social/groups/' + temp.id + '/leave');
    assert.strictEqual(r.status, 200);
    r = await call(bia, 'GET', '/api/social/groups/' + temp.id);
    assert.strictEqual(r.body.group.owner.id, bia.id, 'propriedade passou pra membro seguinte');
    r = await call(bia, 'POST', '/api/social/groups/' + temp.id + '/leave');
    assert.strictEqual(r.body.groupStatus, 'removido');
    r = await call(bia, 'GET', '/api/social/groups');
    assert.ok(!r.body.groups.some(g => g.id === temp.id));
  });

  let cursoPublicado;
  await checkAsync('estúdio: rascunho incompleto reprova com critérios transparentes e não publica', async () => {
    let r = await call(bia, 'POST', '/api/social/studio/courses', {
      title: 'Curso casca', description: 'Curto.', area: 'Matemática', level: 'comecando',
      license: '', references: [], modules: [],
    });
    assert.strictEqual(r.status, 201);
    const casca = r.body.course;
    assert.strictEqual(casca.status, 'rascunho');
    assert.strictEqual(casca.free, true);
    r = await call(bia, 'POST', '/api/social/studio/courses/' + casca.id + '/publish');
    assert.strictEqual(r.status, 422, 'publicar sem revisão aprovada é recusado');
    r = await call(bia, 'POST', '/api/social/studio/courses/' + casca.id + '/submit');
    assert.strictEqual(r.body.course.status, 'reprovado');
    const checks = Object.fromEntries(r.body.review.checks.map(c => [c.id, c.passed]));
    assert.strictEqual(checks['licenca-curso'], false);
    assert.strictEqual(checks.referencias, false);
    assert.strictEqual(checks.estrutura, false);
    assert.ok(r.body.review.errors.length >= 3, 'erros listados um a um');
    assert.ok(/transparente/.test(r.body.review.method));
    r = await call(bia, 'GET', '/api/social/studio/published');
    assert.ok(!r.body.courses.some(c => c.id === casca.id), 'reprovado não aparece publicado');
    r = await call(ana, 'GET', '/api/social/studio/courses/' + casca.id);
    assert.strictEqual(r.status, 404, 'rascunho é só do autor');
  });

  await checkAsync('estúdio: anti-meta e licença/referência incompleta barram a publicação', async () => {
    const meta = makeCourse();
    meta.modules[0].lessons[0].body +=
      ' Nesta aula o servidor vai mostrar o roteiro do que será ensinado depois.';
    let r = await call(bia, 'POST', '/api/social/studio/courses', meta);
    const cursoMeta = r.body.course;
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoMeta.id + '/submit');
    assert.strictEqual(r.body.course.status, 'reprovado');
    const antiMeta = r.body.review.checks.find(c => c.id === 'anti-meta');
    assert.strictEqual(antiMeta.passed, false, 'texto meta é barrado: ' + antiMeta.detail);

    const semLicenca = makeCourse({ license: 'todos os direitos reservados' });
    semLicenca.references = [{ title: 'Fonte qualquer', author: '', origin: '',
      url: 'sem-link', license: '', usage: '' }];
    r = await call(bia, 'POST', '/api/social/studio/courses', semLicenca);
    const cursoSemLicenca = r.body.course;
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoSemLicenca.id + '/submit');
    assert.strictEqual(r.body.course.status, 'reprovado');
    const checks = Object.fromEntries(r.body.review.checks.map(c => [c.id, c.passed]));
    assert.strictEqual(checks['licenca-curso'], false);
    assert.strictEqual(checks.referencias, false);
    assert.strictEqual(checks['anti-meta'], true, 'o resto do conteúdo estava bom');
  });

  await checkAsync('estúdio: curso completo aprova, publica, lê aula sem gabarito, editar despublica', async () => {
    let r = await call(bia, 'POST', '/api/social/studio/courses', makeCourse());
    assert.strictEqual(r.status, 201);
    cursoPublicado = r.body.course;
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/submit');
    assert.strictEqual(r.body.course.status, 'em-revisao');
    assert.strictEqual(r.body.review.approved, true,
      'critérios: ' + JSON.stringify(r.body.review.errors));
    assert.ok(r.body.review.checks.every(c => c.passed));
    r = await call(caio, 'GET', '/api/social/studio/published');
    assert.ok(!r.body.courses.some(c => c.id === cursoPublicado.id),
      'em revisão ainda não está publicado');
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/publish');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.course.status, 'publicado');
    assert.strictEqual(r.body.course.free, true);

    r = await call(caio, 'GET', '/api/social/studio/published?q=fracoes');
    assert.ok(r.body.courses.some(c => c.id === cursoPublicado.id));
    semContato(r.body);
    const lessonId = r.body.courses.find(c => c.id === cursoPublicado.id)
      .modules[0].lessons[0].id;
    r = await call(caio, 'GET',
      '/api/social/studio/published/' + cursoPublicado.id + '/lessons/' + lessonId);
    assert.strictEqual(r.status, 200);
    assert.ok(r.body.lesson.body.length >= 600, 'aula publicada tem conteúdo real');
    assert.ok(r.body.lesson.exercises.length >= 2);
    const texto = JSON.stringify(r.body);
    assert.ok(!texto.includes('answerIndex') && !texto.includes('acceptedCriteria') &&
      !texto.includes('explanation'), 'gabarito não vaza na leitura pública');
    assert.ok(r.body.lesson.references.length >= 1 && r.body.lesson.license);

    r = await call(bia, 'PUT', '/api/social/studio/courses/' + cursoPublicado.id,
      { description: makeCourse().description + ' Agora com mais exemplos de mercado e feira.' });
    assert.strictEqual(r.body.course.status, 'rascunho', 'editar publicado tira do ar');
    r = await call(caio, 'GET', '/api/social/studio/published/' + cursoPublicado.id);
    assert.strictEqual(r.status, 404);
    await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/submit');
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/publish');
    assert.strictEqual(r.status, 200, 'republica depois de nova revisão');
  });

  await checkAsync('estúdio: denúncia oculta curso, autor não descarta, revisar e republicar restaura', async () => {
    for (const u of [caio, duda]) {
      const r = await call(u, 'POST',
        '/api/social/studio/published/' + cursoPublicado.id + '/report',
        { reason: 'desinformacao', details: 'Conferir a soma de frações.' });
      assert.strictEqual(r.status, 201);
      assert.strictEqual(r.body.hidden, false);
    }
    let r = await call(eva, 'POST',
      '/api/social/studio/published/' + cursoPublicado.id + '/report',
      { reason: 'desinformacao' });
    assert.strictEqual(r.body.hidden, true, 'terceira denúncia distinta oculta o curso');
    r = await call(caio, 'GET', '/api/social/studio/published');
    assert.ok(!r.body.courses.some(c => c.id === cursoPublicado.id));
    r = await call(bia, 'GET', '/api/social/moderation/reports');
    const denuncia = r.body.reports.find(x => x.targetId === cursoPublicado.id);
    assert.ok(denuncia && denuncia.canKeep === false, 'autora vê, mas não mantém o próprio curso');
    r = await call(bia, 'POST', '/api/social/moderation/reports/' + denuncia.id, { action: 'manter' });
    assert.strictEqual(r.status, 403);
    r = await call(bia, 'GET', '/api/social/studio/courses/' + cursoPublicado.id);
    assert.strictEqual(r.body.course.status, 'oculto');
    assert.ok(r.body.course.hiddenReason);
    await call(bia, 'PUT', '/api/social/studio/courses/' + cursoPublicado.id,
      { description: makeCourse().description + ' Revisado com conferência de cada soma.' });
    await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/submit');
    r = await call(bia, 'POST', '/api/social/studio/courses/' + cursoPublicado.id + '/publish');
    assert.strictEqual(r.status, 200);
    r = await call(bia, 'GET', '/api/social/moderation/reports');
    assert.ok(!r.body.reports.some(x => x.targetId === cursoPublicado.id),
      'republicar após revisão resolve as denúncias');
  });

  await checkAsync('professor: turma por código, atividade, entrega, feedback e nota', async () => {
    let r = await call(ana, 'POST', '/api/social/classes', {
      name: 'Reforço de matemática', description: 'Turma gratuita de revisão.',
      subject: 'Matemática', payment: 'pix',
    });
    assert.strictEqual(r.status, 400, 'turma também é gratuita');
    r = await call(ana, 'POST', '/api/social/classes', {
      name: 'Reforço de matemática', description: 'Turma gratuita de revisão.',
      subject: 'Matemática',
    });
    assert.strictEqual(r.status, 201);
    const turma = r.body.class;
    assert.ok(turma.code && turma.code.length === 7);
    assert.strictEqual(turma.role, 'professor');

    r = await call(bia, 'POST', '/api/social/classes/join', { code: 'XXXXXXX' });
    assert.strictEqual(r.status, 404);
    const codigoDigitado = (turma.code.slice(0, 3) + '-' + turma.code.slice(3)).toLowerCase();
    r = await call(bia, 'POST', '/api/social/classes/join', { code: codigoDigitado });
    assert.strictEqual(r.status, 200, 'código aceita minúscula e hífen');
    assert.strictEqual(r.body.class.code, undefined, 'aluno não vê o código');
    assert.strictEqual(r.body.class.members, undefined, 'aluno não vê lista de colegas');
    await call(caio, 'POST', '/api/social/classes/join', { code: turma.code });

    r = await call(bia, 'POST', '/api/social/classes/' + turma.id + '/assignments', {
      title: 'Atividade pirata', instructions: 'Aluno não cria atividade na turma.',
    });
    assert.strictEqual(r.status, 403);
    r = await call(ana, 'POST', '/api/social/classes/' + turma.id + '/assignments', {
      title: 'Frações da receita',
      instructions: 'Escolhe uma receita, escreve três frações dela e explica cada uma com desenho ou palavras.',
      maxScore: 10, dueAt: Date.now() + 86400000,
    });
    assert.strictEqual(r.status, 201);
    const atividade = r.body.assignment;

    r = await call(bia, 'POST',
      '/api/social/classes/' + turma.id + '/assignments/' + atividade.id + '/submissions',
      { text: 'Receita de bolo: meia xícara de açúcar, um quarto de xícara de óleo e três quartos de xícara de leite, cada fração é parte igual da xícara.' });
    assert.strictEqual(r.status, 201);
    const entregaBia = r.body.submission;
    assert.strictEqual(entregaBia.late, false);
    await call(caio, 'POST',
      '/api/social/classes/' + turma.id + '/assignments/' + atividade.id + '/submissions',
      { text: 'Pizza em oito pedaços: comi dois oitavos, que é um quarto da pizza inteira.' });

    r = await call(bia, 'GET',
      '/api/social/classes/' + turma.id + '/assignments/' + atividade.id + '/submissions');
    assert.strictEqual(r.body.submissions.length, 1, 'aluno só vê a própria entrega');
    r = await call(ana, 'GET',
      '/api/social/classes/' + turma.id + '/assignments/' + atividade.id + '/submissions');
    assert.strictEqual(r.body.submissions.length, 2, 'professor vê todas');
    semContato(r.body);

    r = await call(bia, 'PUT',
      '/api/social/classes/' + turma.id + '/submissions/' + entregaBia.id + '/feedback',
      { feedback: 'Eu mesma me dou nota máxima.', grade: 10 });
    assert.strictEqual(r.status, 403, 'aluno não se avalia');
    r = await call(ana, 'PUT',
      '/api/social/classes/' + turma.id + '/submissions/' + entregaBia.id + '/feedback',
      { feedback: 'Muito bom o desenho das partes iguais.', grade: 11 });
    assert.strictEqual(r.status, 400, 'nota acima do máximo é recusada');
    r = await call(ana, 'PUT',
      '/api/social/classes/' + turma.id + '/submissions/' + entregaBia.id + '/feedback',
      { feedback: 'Muito bom: as três frações estão explicadas como partes iguais da xícara. Na próxima, compara qual é maior.', grade: 9 });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.submission.status, 'avaliada');
    assert.strictEqual(r.body.submission.grade, 9);
    r = await call(bia, 'GET', '/api/social/classes/' + turma.id);
    const minha = r.body.class.assignments[0].mySubmission;
    assert.strictEqual(minha.grade, 9);
    assert.ok(minha.feedback.includes('partes iguais'));

    r = await call(bia, 'POST',
      '/api/social/classes/' + turma.id + '/assignments/' + atividade.id + '/submissions',
      { text: 'Versão nova da receita com comparação: três quartos é maior que meia xícara.' });
    assert.strictEqual(r.body.submission.status, 'entregue', 'reentrega zera avaliação anterior');
    assert.strictEqual(r.body.submission.grade, null);

    r = await call(ana, 'POST', '/api/social/classes/' + turma.id + '/code');
    const codigoNovo = r.body.code;
    assert.notStrictEqual(codigoNovo, turma.code);
    r = await call(duda, 'POST', '/api/social/classes/join', { code: turma.code });
    assert.strictEqual(r.status, 404, 'código antigo não entra mais');
    r = await call(duda, 'POST', '/api/social/classes/join', { code: codigoNovo });
    assert.strictEqual(r.status, 200);
    r = await call(ana, 'DELETE', '/api/social/classes/' + turma.id + '/members/' + caio.id);
    assert.strictEqual(r.status, 200);
    r = await call(caio, 'GET', '/api/social/classes/' + turma.id);
    assert.strictEqual(r.status, 404, 'aluno removido perde acesso');
    r = await call(ana, 'GET', '/api/social/classes');
    assert.ok(r.body.teaching.some(c => c.id === turma.id));
    r = await call(bia, 'GET', '/api/social/classes');
    assert.ok(r.body.enrolled.some(c => c.id === turma.id));
  });

  await checkAsync('laboratório: tentativas por área viram evidência pessoal, sem certificado', async () => {
    let r = await call(duda, 'POST', '/api/social/lab/attempts', {
      area: 'Matemática', tool: 'simulador de frações', title: 'Comparar quartos e terços',
      input: '1/4 contra 1/3', result: 'Um terço é maior porque o todo foi dividido em menos partes.',
      evidence: 'Desenho das duas pizzas dividido e conferido.', score: 90, durationSeconds: 900,
    });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.attempt.evidenceKind, 'laboratorio');
    assert.strictEqual(r.body.attempt.countsAsEvidence, true);
    assert.strictEqual(r.body.attempt.certificate, false);
    const tentativa = r.body.attempt;
    await call(duda, 'POST', '/api/social/lab/attempts', {
      area: 'Escrita', tool: 'editor de texto', title: 'Revisar parágrafo',
      result: 'Parágrafo reescrito com frases mais curtas.', score: 75,
    });
    r = await call(duda, 'GET', '/api/social/lab/summary');
    assert.strictEqual(r.body.summary.totalAttempts, 2);
    const matematica = r.body.summary.areas.find(a => a.area === 'Matemática');
    assert.strictEqual(matematica.bestScore, 90);
    assert.ok(matematica.tools.includes('simulador de frações'));
    assert.ok(/sem ranking/.test(r.body.summary.note));
    r = await call(duda, 'GET', '/api/social/lab/attempts?area=escrita');
    assert.strictEqual(r.body.attempts.length, 1);
    r = await call(eva, 'GET', '/api/social/lab/attempts');
    assert.strictEqual(r.body.attempts.length, 0, 'laboratório é pessoal');
    r = await call(duda, 'DELETE', '/api/social/lab/attempts/' + tentativa.id);
    assert.strictEqual(r.status, 200);
    r = await call(duda, 'GET', '/api/social/lab/summary');
    assert.strictEqual(r.body.summary.totalAttempts, 1);
  });

  await checkAsync('objetivos: caminho com etapas, metas, validação, progresso e reorganização', async () => {
    let r = await call(eva, 'POST', '/api/social/goals', {
      title: 'Dominar frações do dia a dia',
      description: 'Ler receita e comparar preços sem travar.',
      steps: [
        { title: 'Entender partes iguais', meta: 'Explicar metade, terço e quarto com desenho',
          validation: { type: 'evidencia', description: 'Foto ou texto do desenho conferido' } },
        { title: 'Somar pedaços iguais', meta: 'Acertar 8 de 10 somas de quartos',
          validation: { type: 'exercicio', description: 'Exercícios corrigidos' } },
      ],
    });
    assert.strictEqual(r.status, 201);
    const objetivo = r.body.goal;
    assert.strictEqual(objetivo.progress.percent, 0);
    const etapa1 = objetivo.steps[0], etapa2 = objetivo.steps[1];
    r = await call(eva, 'PUT', '/api/social/goals/' + objetivo.id + '/steps/' + etapa1.id,
      { status: 'concluida' });
    assert.strictEqual(r.status, 422, 'etapa com validação exige evidência');
    r = await call(eva, 'PUT', '/api/social/goals/' + objetivo.id + '/steps/' + etapa1.id,
      { status: 'concluida', evidence: 'Desenhei a pizza em quartos e expliquei cada pedaço por escrito.' });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.goal.progress.percent, 50);
    assert.strictEqual(r.body.goal.status, 'em-progresso');
    r = await call(eva, 'POST', '/api/social/goals/' + objetivo.id + '/reorder',
      { stepIds: [etapa2.id, etapa1.id] });
    assert.strictEqual(r.body.goal.steps[0].id, etapa2.id, 'etapas reorganizadas');
    r = await call(eva, 'POST', '/api/social/goals/' + objetivo.id + '/steps',
      { title: 'Comparar preços por fração', meta: 'Comparar 5 embalagens no mercado',
        validation: { type: 'manual' } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.goal.progress.total, 3);
    const etapa3 = r.body.step;
    r = await call(eva, 'DELETE', '/api/social/goals/' + objetivo.id + '/steps/' + etapa3.id);
    assert.strictEqual(r.body.goal.progress.total, 2);
    r = await call(eva, 'POST', '/api/social/goals', { title: 'Ler um livro por mês', steps: [] });
    const objetivo2 = r.body.goal;
    r = await call(eva, 'PUT', '/api/social/goals/reorder',
      { goalIds: [objetivo2.id, objetivo.id] });
    assert.strictEqual(r.body.goals[0].id, objetivo2.id, 'objetivos reorganizados');
    r = await call(fabio, 'GET', '/api/social/goals/' + objetivo.id);
    assert.strictEqual(r.status, 404, 'objetivo é pessoal');
  });

  await checkAsync('conhecimento prévio: exercícios reais sem gabarito, correção no servidor, sem certificado automático', async () => {
    const course = contentApi.COURSES.find(c => c.status === 'publicado');
    let r = await call(fabio, 'POST', '/api/social/prior/diagnostic/start',
      { courseId: course.id, maxLessons: 2 });
    assert.strictEqual(r.status, 201);
    const diagnostico = r.body.diagnostic;
    assert.ok(diagnostico.questions.length >= 2);
    const textoPerguntas = JSON.stringify(diagnostico.questions);
    assert.ok(!textoPerguntas.includes('answerIndex') &&
      !textoPerguntas.includes('acceptedCriteria') &&
      !textoPerguntas.includes('commentedResolution') &&
      !textoPerguntas.includes('"hint"'), 'pergunta de diagnóstico não carrega gabarito nem dica');

    const lessons = course.modules.flatMap(m => m.lessons)
      .filter(l => diagnostico.lessonIds.includes(l.id));
    const answers = {};
    for (const lesson of lessons)
      for (const e of lesson.exercises)
        answers[e.id] = e.type === 'multipla-escolha' ? e.answerIndex
          : 'Resposta completa usando ' + (e.acceptedCriteria || []).join(' e ') +
            ' com exemplo próprio conferido passo a passo.';
    const certsAntes = fabio.state.certificates.length;
    r = await call(fabio, 'POST',
      '/api/social/prior/diagnostic/' + diagnostico.id + '/answers', { answers });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.report.score, 100);
    assert.ok(r.body.report.lessons.every(l => l.demonstrated && l.score >= 70));
    assert.strictEqual(r.body.report.credit.certificate, false);
    assert.ok(/Certificado não sai automático/.test(r.body.report.credit.note));
    assert.strictEqual(fabio.state.certificates.length, certsAntes,
      'diagnóstico não cria certificado');
    for (const lessonId of diagnostico.lessonIds)
      assert.strictEqual(fabio.content.progress[course.id][lessonId].demonstrated, true,
        'aula demonstrada vira aproveitamento no progresso oficial');
    r = await call(fabio, 'POST',
      '/api/social/prior/diagnostic/' + diagnostico.id + '/answers', { answers });
    assert.strictEqual(r.status, 409, 'diagnóstico corrigido não corrige de novo');
    r = await call(fabio, 'GET', '/api/social/prior');
    assert.ok(r.body.prior.credits.some(c => c.courseId === course.id &&
      c.lessonsDemonstrated.length === diagnostico.lessonIds.length));

    /* quem não sabe ainda: relatório manda revisar, sem aproveitamento */
    r = await call(eva, 'POST', '/api/social/prior/diagnostic/start',
      { courseId: course.id, maxLessons: 1 });
    const diagEva = r.body.diagnostic;
    const respostasErradas = {};
    for (const q of diagEva.questions)
      respostasErradas[q.exerciseId] = q.type === 'multipla' ? 99 : 'não sei';
    r = await call(eva, 'POST', '/api/social/prior/diagnostic/' + diagEva.id + '/answers',
      { answers: respostasErradas });
    assert.strictEqual(r.body.report.score, 0);
    assert.strictEqual(r.body.report.credit.lessonsDemonstrated.length, 0);
    assert.ok(r.body.report.review.length >= 1);
    assert.ok(r.body.report.lessons[0].recommendation.includes('Revisar'));
    r = await call(eva, 'POST', '/api/social/prior/diagnostic/start', { query: 'programação' });
    assert.strictEqual(r.status, 201, 'diagnóstico também acha curso pelo tema');
    assert.ok(r.body.diagnostic.courseTitle.length > 0);
  });

  const conversa = [
    { role: 'user', content: 'Estou travada nas frações da receita do bolo. A receita pede frações de xícara e eu confundo um quarto com um terço nas frações.' },
    { role: 'assistant', content: 'Nas frações, o número de baixo mostra em quantas partes iguais a xícara foi dividida. Um quarto da xícara é menor que um terço da xícara.' },
    { role: 'user', content: 'Como comparo frações na receita sem errar a xícara? E por que frações com número maior embaixo são pedaços menores do bolo?' },
    { role: 'assistant', content: 'Desenha a xícara dividida em partes iguais: quanto mais partes, menor cada pedaço. Na receita do bolo, três quartos de xícara enchem mais que meia xícara.' },
  ];
  await checkAsync('conversa: sugestão discreta, temas extraídos sem IA fingida, artefatos salvos', async () => {
    let r = await call(duda, 'GET', '/api/social/conversation/settings');
    assert.strictEqual(r.body.settings.suggestionsEnabled, true);
    assert.strictEqual(r.body.settings.discreet, true);
    r = await call(duda, 'POST', '/api/social/conversation/analyze', { messages: conversa });
    assert.strictEqual(r.status, 200);
    assert.ok(r.body.suggestion && r.body.suggestion.discreet === true);
    assert.ok(r.body.analysis.themes.some(t => t.term === 'fracoes'));
    assert.ok(r.body.analysis.questions.length >= 1);
    assert.ok(/Nenhuma IA foi usada/.test(r.body.analysis.method));
    assert.ok(r.body.suggestion.suggestedTypes.length >= 1);

    for (const type of ['resumo', 'material', 'mapa', 'curiosidades', 'aula',
                        'minicurso', 'curso', 'trilha', 'projeto']) {
      r = await call(duda, 'POST', '/api/social/conversation/transform',
        { messages: conversa, type });
      assert.strictEqual(r.status, 201, type);
      assert.strictEqual(r.body.artifact.type, type);
      assert.strictEqual(r.body.artifact.private, true);
      assert.strictEqual(r.body.artifact.source.storedMessages, false,
        'mensagens originais não ficam guardadas');
      assert.ok(r.body.artifact.content && Object.keys(r.body.artifact.content).length > 0);
      assert.ok(/Nenhuma IA foi usada/.test(r.body.artifact.method));
    }
    r = await call(duda, 'GET', '/api/social/artifacts');
    assert.strictEqual(r.body.total, 9);
    const mapa = r.body.artifacts.find(a => a.type === 'mapa');
    r = await call(duda, 'GET', '/api/social/artifacts/' + mapa.id);
    assert.ok(Array.isArray(r.body.artifact.content.nodes));
    assert.ok(Array.isArray(r.body.artifact.content.edges));
    r = await call(eva, 'GET', '/api/social/artifacts/' + mapa.id);
    assert.strictEqual(r.status, 404, 'artefato é privado da conta');
    r = await call(duda, 'DELETE', '/api/social/artifacts/' + mapa.id);
    assert.strictEqual(r.status, 200);
    r = await call(duda, 'POST', '/api/social/conversation/transform',
      { messages: conversa, type: 'video' });
    assert.strictEqual(r.status, 400, 'tipo de artefato é validado');
  });

  await checkAsync('conversa: desligar sugestão para a análise; transformar manual continua', async () => {
    let r = await call(duda, 'PUT', '/api/social/conversation/settings',
      { suggestionsEnabled: false });
    assert.strictEqual(r.body.settings.suggestionsEnabled, false);
    r = await call(duda, 'POST', '/api/social/conversation/analyze', { messages: conversa });
    assert.strictEqual(r.body.enabled, false);
    assert.strictEqual(r.body.suggestion, null);
    assert.strictEqual(r.body.themes.length, 0, 'desligado não analisa nada');
    r = await call(duda, 'POST', '/api/social/conversation/transform',
      { messages: conversa, type: 'resumo', title: 'Resumo pedido por mim' });
    assert.strictEqual(r.status, 201, 'pedido manual explícito continua valendo');
    assert.strictEqual(r.body.artifact.title, 'Resumo pedido por mim');
    await call(duda, 'PUT', '/api/social/conversation/settings', { suggestionsEnabled: true });
  });

  await checkAsync('merge pessoal: sync não injeta global nem conhecimento prévio, tombstone segura', async () => {
    let r = await call(eva, 'PUT', '/api/social', { social: {
      displayName: 'Eva Estudante',
      lab: [{ id: 'lab-sync-1', area: 'História', tool: 'linha do tempo',
        title: 'Datas do Brasil', result: 'Linha montada e conferida.',
        createdAt: 1700000000000, updatedAt: 1700000000000 }],
      goals: [{ id: 'goal-sync-1', title: 'Objetivo sincronizado', steps: [],
        createdAt: 1700000000000, updatedAt: 1700000000000 }],
      blocks: [{ userId: fabio.id, createdAt: 1700000000000 }],
      prior: { attempts: [{ id: 'fake', report: { score: 100 } }] },
      groups: [{ id: 'grupo-injetado', name: 'Injetado' }],
      courses: [{ id: 'curso-injetado', status: 'publicado' }],
    } });
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.body.social.displayName, 'Eva Estudante');
    assert.ok(r.body.social.lab.some(a => a.id === 'lab-sync-1'));
    assert.ok(r.body.social.blocks.some(b => b.userId === fabio.id));
    assert.ok(!JSON.stringify(r.body.social.prior).includes('fake'),
      'conhecimento prévio não vem do cliente');
    r = await call(eva, 'GET', '/api/social/groups');
    assert.ok(!r.body.groups.some(g => g.id === 'grupo-injetado'),
      'grupo global não nasce de sync');
    r = await call(eva, 'GET', '/api/social/studio/published');
    assert.ok(!r.body.courses.some(c => c.id === 'curso-injetado'));

    r = await call(eva, 'PUT', '/api/social', { social: {
      deleted: [{ collection: 'lab', id: 'lab-sync-1', deletedAt: 1700000001000 }],
    } });
    assert.ok(!r.body.social.lab.some(a => a.id === 'lab-sync-1'), 'tombstone apaga');
    r = await call(eva, 'PUT', '/api/social', { social: {
      lab: [{ id: 'lab-sync-1', area: 'História', tool: 'linha do tempo',
        title: 'Versão antiga', createdAt: 1700000000000, updatedAt: 1700000000000 }],
    } });
    assert.ok(!r.body.social.lab.some(a => a.id === 'lab-sync-1'),
      'sync antigo não ressuscita o apagado');
    await call(eva, 'DELETE', '/api/social/blocks/' + fabio.id);
  });

  await checkAsync('rate limit e visão geral sem ranking', async () => {
    const r = await call(ana, 'POST', '/api/social/groups/' + grupoPublico.id + '/posts',
      { title: 'Spam rápido', body: 'post atrás de post' },
      { rateLimited: key => key.includes('posts') });
    assert.strictEqual(r.status, 429);
    const geral = await call(ana, 'GET', '/api/social');
    assert.strictEqual(geral.status, 200);
    assert.ok(geral.body.counts.groupsMine >= 1);
    assert.ok(geral.body.counts.publishedCourses >= 1);
    assert.ok(geral.body.social.notes.some(n => /sem ranking/.test(n)));
    semContato(geral.body);
    assert.ok(saves > 0, 'mutações chamam saveDb');
    assert.ok(dbRoot.social.groups.length >= 3 && dbRoot.social.courses.length >= 3 &&
      dbRoot.social.classes.length >= 1 && dbRoot.social.reports.length >= 6,
      'dados globais ficam em db().social');
  });

  check('emptySocial/ensure: conta antiga ganha a estrutura sem perder o resto', () => {
    const antigo = { id: 'u-antigo', name: 'Conta Antiga', email: 'antiga@exemplo.local',
      campoDesconhecido: { fica: true } };
    const s = api.ensureSocial(antigo);
    assert.deepStrictEqual(Object.keys(s).sort(),
      ['artifacts', 'blocks', 'conversationSettings', 'deleted', 'displayName',
       'goals', 'lab', 'prior', 'updatedAt'].sort());
    assert.strictEqual(antigo.campoDesconhecido.fica, true);
    assert.strictEqual(s.conversationSettings.suggestionsEnabled, true);
  });

  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTudo verde no social.');
  process.exit(falhas ? 1 : 0);
})();
