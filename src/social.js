'use strict';
/* AXJLearn — Social / criação / professores / laboratório / objetivos /
   conhecimento prévio / conversa que vira aprendizagem (backend novo,
   schema seguinte ao v9; integração no server.js é etapa separada).

   Sem pagamento em nada daqui: comunidade, Estúdio de Criação de Cursos,
   turmas, laboratório e artefatos são gratuitos. Campo de preço/pagamento
   no corpo do pedido é recusado. Sem ranking: nada de curtidas, placar ou
   ordenação por popularidade — listas são cronológicas e resumos são
   pessoais. Sem IA fingida: a análise de conversa é extração local
   determinística (frequência de termos + frases da própria conversa) e o
   método vai declarado em cada resposta/artefato.

   Privacidade e segurança (menores incluídos):
   - toda rota exige conta logada; nome de exibição é o único dado pessoal
     exposto — e-mail e telefone nunca saem daqui, e texto público com
     e-mail/telefone é recusado na escrita;
   - grupo "membros": quem não é membro nem vê o grupo na lista nem lê
     posts (404, sem vazar existência); entrar é pelo id/convite;
   - grupo "publico": qualquer conta logada lê, mas só membro posta/comenta;
   - bloqueio é mútuo na prática: quem bloqueou e quem foi bloqueado não
     veem nem interagem com o conteúdo um do outro (posts, comentários,
     grupos, cursos publicados e turmas);
   - denúncia: 3 denunciantes distintos ocultam o conteúdo até a
     moderação decidir; fila de denúncias só para moderadores do grupo
     (autor não decide denúncia do próprio conteúdo; pode remover);
   - rate limit por conta em toda escrita; validação de tipo/tamanho/enum.

   Dados: globais em db().social {groups, posts, comments, reports,
   courses, classes} (servidor é a fonte da verdade; sync do cliente nunca
   escreve aqui) e por conta em user.social {displayName, blocks, lab,
   goals, prior, conversationSettings, artifacts, deleted, updatedAt}.
   Conhecimento prévio usa exercícios reais de contentApi.COURSES,
   corrigidos aqui, sem gabarito na pergunta e sem certificado automático:
   aula demonstrada vira aproveitamento, certificado continua só com
   avaliação final + desafio demonstrados.

   API (tudo sob /api/social, conta logada obrigatória):
     GET    /api/social                       visão geral + dados pessoais
     PUT    /api/social                       merge sync (só dados pessoais)
     GET|PUT /api/social/profile              nome de exibição
     GET|POST /api/social/blocks              listar / bloquear {userId}
     DELETE /api/social/blocks/:userId        desbloquear
     GET|POST /api/social/groups              listar visíveis / criar
     GET|PUT|DELETE /api/social/groups/:id    detalhe / editar (dono/mod) / remover (dono)
     POST   /api/social/groups/:id/join|leave entrar / sair
     POST   /api/social/groups/:id/moderators {userId, action: add|remove} (dono)
     DELETE /api/social/groups/:id/members/:userId  remover membro (dono/mod)
     GET|POST /api/social/groups/:id/posts    listar / postar (membro)
     GET|PUT|DELETE /api/social/posts/:id     ler / editar (autor) / remover (autor/mod)
     GET|POST /api/social/posts/:id/comments  listar / comentar (membro)
     PUT|DELETE /api/social/comments/:id      editar (autor) / remover (autor/mod)
     POST   /api/social/reports               denunciar {targetType, targetId, reason, details}
     GET    /api/social/moderation/reports    fila (moderadores; autor de curso vê as do curso)
     POST   /api/social/moderation/reports/:id {action: manter|remover}
     GET|POST /api/social/studio/courses      meus cursos / criar rascunho
     GET|PUT|DELETE /api/social/studio/courses/:id  meu curso (com gabarito) / editar / remover
     POST   /api/social/studio/courses/:id/submit   enviar revisão (validação editorial automática)
     POST   /api/social/studio/courses/:id/publish  publicar (só se revisão aprovou)
     GET    /api/social/studio/published      cursos publicados da comunidade
     GET    /api/social/studio/published/:id  detalhe publicado (sem gabarito)
     GET    /api/social/studio/published/:id/lessons/:lessonId  ler aula (sem gabarito)
     POST   /api/social/studio/published/:id/report  denunciar curso
     GET|POST /api/social/classes             minhas turmas (professor/aluno) / criar turma
     POST   /api/social/classes/join          entrar por {code}
     GET|PUT|DELETE /api/social/classes/:id   detalhe / editar (professor) / encerrar-remover
     POST   /api/social/classes/:id/leave     aluno sai
     POST   /api/social/classes/:id/code      professor gera código novo
     DELETE /api/social/classes/:id/members/:userId  professor remove aluno
     POST   /api/social/classes/:id/assignments      criar atividade (professor)
     PUT|DELETE /api/social/classes/:id/assignments/:aid  editar/remover atividade
     GET|POST /api/social/classes/:id/assignments/:aid/submissions
                                              entregas (professor: todas; aluno: a sua) / entregar
     PUT    /api/social/classes/:id/submissions/:sid/feedback  {feedback, grade} (professor)
     GET|POST /api/social/lab/attempts        tentativas do laboratório (?area=)
     DELETE /api/social/lab/attempts/:id
     GET    /api/social/lab/summary           resumo pessoal por área (sem ranking)
     GET|POST /api/social/goals               objetivos com caminho de etapas
     PUT    /api/social/goals/reorder         {goalIds} reorganizar objetivos
     GET|PUT|DELETE /api/social/goals/:id
     POST   /api/social/goals/:id/steps       nova etapa (meta + validação)
     PUT|DELETE /api/social/goals/:id/steps/:sid
     POST   /api/social/goals/:id/reorder     {stepIds} reorganizar etapas
     GET    /api/social/prior                 relatórios e aproveitamentos
     POST   /api/social/prior/diagnostic/start {courseId|query, lessonIds?, maxLessons?}
     POST   /api/social/prior/diagnostic/:id/answers {answers} correção no servidor
     DELETE /api/social/prior/diagnostic/:id
     GET|PUT /api/social/conversation/settings  sugestão discreta ligável/desligável
     POST   /api/social/conversation/analyze  {messages} temas + sugestão (respeita a config)
     POST   /api/social/conversation/transform {messages, type, title?} artefato salvo
     GET    /api/social/artifacts             artefatos salvos da conversa
     GET|DELETE /api/social/artifacts/:id

   Integração esperada (fora deste arquivo): createSocial({clean, saveDb,
   contentApi, users: () => db.users, db: () => db}); no migrate,
   ensureGlobal() + ensureSocial(u) por conta; no roteador,
   if (route.startsWith('/api/social')) return socialApi.handle(...);
   conta nova nasce com social: emptySocial(). */
const crypto = require('crypto');
const { generatedMetaErrors, hasExample } = require('./content/anti-meta');

const LIMITS = {
  displayName: 40,
  groupName: 90, groupDescription: 1200, groupTopic: 80, groupsPerUser: 30,
  postTitle: 160, postBody: 6000, commentBody: 3000, tags: 8,
  reportDetails: 1000, reportHideThreshold: 3,
  blocks: 500,
  courseTitle: 140, courseDescription: 2000, modules: 30, lessonsPerModule: 40,
  lessonBody: 30000, lessonObjective: 600, lessonExample: 6000,
  exercisesPerLesson: 20, references: 30, coursesPerUser: 60,
  className: 120, classDescription: 1500, classesPerTeacher: 60,
  assignmentTitle: 180, assignmentInstructions: 6000, submissionText: 12000,
  feedback: 4000,
  labAttempts: 1000, labText: 4000,
  goals: 100, stepsPerGoal: 100,
  priorAttempts: 100, priorMaxLessons: 12,
  artifacts: 300, conversationMessages: 200, conversationMessageChars: 8000,
  pageSize: 100,
};
const GROUP_PRIVACY = ['publico', 'membros'];
const REPORT_REASONS = ['spam', 'assedio', 'conteudo-inadequado', 'desinformacao', 'privacidade', 'outro'];
const REPORT_TARGETS = ['post', 'comment', 'group', 'course'];
const COURSE_LEVELS = ['comecando', 'intermediario', 'avancado', 'todos'];
const ARTIFACT_TYPES = ['resumo', 'material', 'mapa', 'curiosidades', 'aula',
  'minicurso', 'curso', 'trilha', 'projeto'];
const STEP_STATUS = ['pendente', 'em-progresso', 'concluida', 'bloqueada'];
const VALIDATION_TYPES = ['manual', 'evidencia', 'exercicio', 'texto'];
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0, 1

function emptySocial() {
  return {
    displayName: '',
    blocks: [], /* [{userId, createdAt}] */
    lab: [], /* tentativas de laboratório (evidência pessoal) */
    goals: [], /* objetivos com etapas/metas/validação/progresso */
    prior: { attempts: [], updatedAt: null }, /* diagnóstico de conhecimento prévio */
    conversationSettings: { suggestionsEnabled: true, discreet: true, updatedAt: null },
    artifacts: [], /* conversa transformada em material salvo (privado) */
    deleted: [], /* tombstones do sync pessoal: [{collection, id, deletedAt}] */
    updatedAt: null,
  };
}
function emptyGlobalSocial() {
  return { groups: [], posts: [], comments: [], reports: [], courses: [], classes: [], updatedAt: null };
}

function createSocial(deps) {
  const d = deps || {};
  const clean = typeof d.clean === 'function'
    ? d.clean : (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
  const saveDb = typeof d.saveDb === 'function' ? d.saveDb : () => {};
  const contentApi = d.contentApi || null;
  const now = () => Date.now();
  let internalGlobal = null; /* só se db() não for injetado (teste isolado) */
  const internalBuckets = new Map();

  /* ---------- utilidades ---------- */
  const bad = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
  const forbidden = msg => bad(msg || 'Sem permissão pra isso.', 403);
  const notFound = msg => bad(msg || 'Não encontrei isso.', 404);
  const conflict = msg => bad(msg, 409);
  const clampNum = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  const dateMs = v => {
    if (v == null || v === '') return null;
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.round(n);
    const t = Date.parse(String(v));
    return Number.isFinite(t) ? t : null;
  };
  const strList = (v, maxItems = 30, maxLen = 200) =>
    (Array.isArray(v) ? v : []).slice(0, maxItems).map(x => clean(x, maxLen)).filter(Boolean);
  const isObj = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const newId = () => crypto.randomUUID();
  const ID_RE = /^[A-Za-z0-9._:-]{1,100}$/;
  const keepId = (raw, existing) => {
    if (existing && existing.id) return existing.id;
    const id = clean(raw && raw.id, 100);
    return ID_RE.test(id) ? id : newId();
  };

  /* contato público: e-mail/telefone nunca em texto que outras pessoas leem */
  const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]{2,}/;
  /* celular (9xxxx-xxxx, com ou sem DDD/+55), fixo com DDD, ou sequência longa;
     número solto de 8 dígitos e intervalo de anos não são telefone */
  const PHONE_RE = /(?:\+?55[\s.-]?)?(?:\(?\d{2}\)?[\s.-]?)?9\d{4}[\s.-]?\d{4}\b|(?:\+?55[\s.-]?)?(?:\(\d{2}\)\s?|\d{2}[\s.-])\d{4}[\s.-]?\d{4}\b|\b\d{10,13}\b/;
  const containsContact = text => EMAIL_RE.test(String(text || '')) || PHONE_RE.test(String(text || ''));
  function assertNoContact(fields) {
    for (const [label, value] of Object.entries(fields)) {
      if (value && containsContact(value))
        throw bad('Não coloca e-mail nem telefone em ' + label +
          ': por segurança (menores incluídos), contato pessoal não fica público aqui.');
    }
  }
  function assertNoPayment(body) {
    if (!isObj(body)) return;
    for (const k of Object.keys(body)) {
      if (/^(price|preco|preço|payment|pagamento|pix|checkout|assinatura|mensalidade)$/i.test(k))
        throw bad('Aqui é tudo gratuito: não existe preço, pagamento nem assinatura nesta área.');
    }
  }
  function requireFields(body, fields) {
    for (const f of fields)
      if (body[f] === undefined || body[f] === null || clean(body[f], 5) === '' && typeof body[f] !== 'number')
        throw bad('Falta preencher: ' + f + '.');
  }
  function pageParams(url) {
    const rawLimit = url.searchParams.get('limit');
    const rawOffset = url.searchParams.get('offset');
    const limit = rawLimit == null ? 50
      : Math.round(clampNum(rawLimit, 1, LIMITS.pageSize, 50));
    const offset = rawOffset == null ? 0
      : Math.round(clampNum(rawOffset, 0, 100000, 0));
    return { limit, offset };
  }
  const paginate = (list, url) => {
    const { limit, offset } = pageParams(url);
    return { items: list.slice(offset, offset + limit), total: list.length, limit, offset };
  };

  /* ---------- armazenamento: global (db().social) e por conta ---------- */
  function rootDb() {
    if (typeof d.db === 'function') return d.db() || null;
    if (isObj(d.db)) return d.db;
    return null;
  }
  function ensureGlobal() {
    const root = rootDb();
    if (!root) {
      if (!internalGlobal) internalGlobal = emptyGlobalSocial();
      return internalGlobal;
    }
    if (!isObj(root.social)) root.social = emptyGlobalSocial();
    const g = root.social;
    for (const k of ['groups', 'posts', 'comments', 'reports', 'courses', 'classes'])
      if (!Array.isArray(g[k])) g[k] = [];
    return g;
  }
  function ensureSocial(user) {
    if (!isObj(user.social)) user.social = emptySocial();
    const s = user.social, base = emptySocial();
    if (typeof s.displayName !== 'string') s.displayName = '';
    for (const k of ['blocks', 'lab', 'goals', 'artifacts', 'deleted'])
      if (!Array.isArray(s[k])) s[k] = [];
    if (!isObj(s.prior)) s.prior = base.prior;
    if (!Array.isArray(s.prior.attempts)) s.prior.attempts = [];
    s.conversationSettings = { ...base.conversationSettings,
      ...(isObj(s.conversationSettings) ? s.conversationSettings : {}) };
    s.conversationSettings.suggestionsEnabled = s.conversationSettings.suggestionsEnabled !== false;
    s.conversationSettings.discreet = s.conversationSettings.discreet !== false;
    return s;
  }
  function allUsers() {
    if (typeof d.users === 'function') return d.users() || [];
    if (Array.isArray(d.users)) return d.users;
    const root = rootDb();
    return root && Array.isArray(root.users) ? root.users : [];
  }
  const findUser = id => allUsers().find(u => u && u.id === id) || null;
  function displayNameOf(userOrId) {
    const u = typeof userOrId === 'string' ? findUser(userOrId) : userOrId;
    if (!u) return 'Estudante AXJLearn';
    const chosen = u.social && clean(u.social.displayName, LIMITS.displayName);
    if (chosen && !containsContact(chosen)) return chosen;
    const first = clean(u.name, 80).split(/\s+/)[0];
    return first && !containsContact(first) ? first : 'Estudante AXJLearn';
  }
  const authorOf = id => ({ id, displayName: displayNameOf(id) });
  function touch(user) {
    ensureGlobal().updatedAt = now();
    if (user) ensureSocial(user).updatedAt = now();
    saveDb();
  }

  /* bloqueio: mútuo na prática (ver/interagir), sem avisar o outro lado */
  function blockedIds(user) {
    return new Set(ensureSocial(user).blocks.map(b => b && b.userId).filter(Boolean));
  }
  function blockedEither(viewer, otherId) {
    if (!viewer || !otherId || viewer.id === otherId) return false;
    if (blockedIds(viewer).has(otherId)) return true;
    const other = findUser(otherId);
    return Boolean(other && other.social && Array.isArray(other.social.blocks) &&
      other.social.blocks.some(b => b && b.userId === viewer.id));
  }

  /* ================= COMUNIDADE ================= */
  const groupById = id => ensureGlobal().groups.find(g => g.id === id) || null;
  const postById = id => ensureGlobal().posts.find(p => p.id === id) || null;
  const commentById = id => ensureGlobal().comments.find(c => c.id === id) || null;
  const isMember = (g, userId) => g.memberIds.includes(userId);
  const isModerator = (g, userId) => g.ownerId === userId || g.moderatorIds.includes(userId);

  function canSeeGroup(user, g) {
    if (!g || g.status === 'removido') return false;
    if (isMember(g, user.id)) return true;
    if (blockedEither(user, g.ownerId)) return false;
    if (g.status === 'oculto') return false; /* oculto por denúncias: só membros/moderação */
    return g.privacy === 'publico';
  }
  function requireGroup(user, id, { member = false } = {}) {
    const g = groupById(id);
    if (!g || g.status === 'removido') throw notFound('Grupo não encontrado.');
    if (member) {
      if (!isMember(g, user.id)) throw forbidden('Só membros fazem isso neste grupo. Entra no grupo primeiro.');
      return g;
    }
    if (!canSeeGroup(user, g)) throw notFound('Grupo não encontrado.');
    return g;
  }
  function publicGroup(user, g) {
    const member = isMember(g, user.id);
    return {
      id: g.id, name: g.name, description: g.description, topic: g.topic,
      privacy: g.privacy, status: g.status,
      owner: authorOf(g.ownerId),
      moderators: g.moderatorIds.map(authorOf),
      memberCount: g.memberIds.length,
      /* lista de membros só pra quem já é membro (privacidade) */
      members: member ? g.memberIds.map(authorOf) : undefined,
      isMember: member, isModerator: isModerator(g, user.id), isOwner: g.ownerId === user.id,
      createdAt: g.createdAt, updatedAt: g.updatedAt,
    };
  }
  function sanitizeGroupInput(body, existing) {
    assertNoPayment(body);
    const name = body.name !== undefined ? clean(body.name, LIMITS.groupName)
      : (existing ? existing.name : '');
    if (name.length < 3) throw bad('Dá um nome pro grupo (mínimo 3 caracteres).');
    const description = body.description !== undefined
      ? clean(body.description, LIMITS.groupDescription) : (existing ? existing.description : '');
    const topic = body.topic !== undefined ? clean(body.topic, LIMITS.groupTopic)
      : (existing ? existing.topic : '');
    let privacy = existing ? existing.privacy : 'publico';
    if (body.privacy !== undefined) {
      privacy = clean(body.privacy, 20);
      if (!GROUP_PRIVACY.includes(privacy))
        throw bad('Privacidade do grupo é "publico" (qualquer conta lê, membro posta) ou "membros" (só membros veem).');
    }
    assertNoContact({ 'nome do grupo': name, 'descrição do grupo': description, 'tema do grupo': topic });
    return { name, description, topic, privacy };
  }
  function createGroup(user, body) {
    const g = ensureGlobal();
    if (g.groups.filter(x => x.ownerId === user.id && x.status !== 'removido').length >= LIMITS.groupsPerUser)
      throw bad('Limite de grupos criados por conta atingido (' + LIMITS.groupsPerUser + ').');
    const data = sanitizeGroupInput(body || {}, null);
    const group = {
      id: newId(), ...data, ownerId: user.id,
      moderatorIds: [user.id], memberIds: [user.id],
      status: 'ativo', createdAt: now(), updatedAt: now(),
    };
    g.groups.push(group);
    touch(user);
    return group;
  }
  function joinGroup(user, id) {
    const g = groupById(id);
    if (!g || g.status === 'removido') throw notFound('Grupo não encontrado.');
    if (isMember(g, user.id)) return g; /* entrar de novo é idempotente */
    if (g.status === 'oculto') throw forbidden('Este grupo está oculto enquanto a moderação revisa denúncias.');
    if (blockedEither(user, g.ownerId)) throw forbidden('Não dá pra entrar neste grupo.');
    g.memberIds.push(user.id);
    g.updatedAt = now();
    touch(user);
    return g;
  }
  function leaveGroup(user, id) {
    const g = groupById(id);
    if (!g || g.status === 'removido') throw notFound('Grupo não encontrado.');
    if (!isMember(g, user.id)) throw forbidden('Tu não é membro deste grupo.');
    g.memberIds = g.memberIds.filter(m => m !== user.id);
    g.moderatorIds = g.moderatorIds.filter(m => m !== user.id);
    if (g.ownerId === user.id) {
      if (g.memberIds.length) {
        /* dono sai: passa pra moderação mais antiga, senão membro mais antigo */
        g.ownerId = g.moderatorIds[0] || g.memberIds[0];
        if (!g.moderatorIds.includes(g.ownerId)) g.moderatorIds.push(g.ownerId);
      } else {
        g.status = 'removido'; /* grupo vazio deixa de existir */
      }
    }
    g.updatedAt = now();
    touch(user);
    return g;
  }
  function visiblePosts(user, group) {
    const mod = isModerator(group, user.id);
    return ensureGlobal().posts
      .filter(p => p.groupId === group.id && p.status !== 'removido')
      .filter(p => p.authorId === user.id || mod || p.status === 'publicado')
      .filter(p => !blockedEither(user, p.authorId))
      .sort((a, b) => b.createdAt - a.createdAt); /* cronológico, sem ranking */
  }
  function publicPost(user, p) {
    const comments = ensureGlobal().comments
      .filter(c => c.postId === p.id && c.status === 'publicado' && !blockedEither(user, c.authorId));
    const group = groupById(p.groupId);
    return {
      id: p.id, groupId: p.groupId, title: p.title, body: p.body, tags: p.tags,
      author: authorOf(p.authorId), status: p.status,
      hiddenReason: p.status === 'oculto' ? (p.hiddenReason || '') : undefined,
      commentCount: comments.length,
      mine: p.authorId === user.id,
      canModerate: Boolean(group && isModerator(group, user.id)),
      createdAt: p.createdAt, updatedAt: p.updatedAt, editedAt: p.editedAt || null,
    };
  }
  function requirePostVisible(user, id) {
    const p = postById(id);
    if (!p || p.status === 'removido') throw notFound('Post não encontrado.');
    const group = groupById(p.groupId);
    if (!group || group.status === 'removido') throw notFound('Post não encontrado.');
    if (p.authorId !== user.id && blockedEither(user, p.authorId)) throw notFound('Post não encontrado.');
    if (!canSeeGroup(user, group) && p.authorId !== user.id) throw notFound('Post não encontrado.');
    if (p.status === 'oculto' && p.authorId !== user.id && !isModerator(group, user.id))
      throw notFound('Post não encontrado.');
    return { post: p, group };
  }
  function sanitizePostInput(body, existing) {
    assertNoPayment(body);
    const title = body.title !== undefined ? clean(body.title, LIMITS.postTitle)
      : (existing ? existing.title : '');
    const text = body.body !== undefined ? clean(body.body, LIMITS.postBody)
      : (existing ? existing.body : '');
    if (!title && !text) throw bad('Escreve alguma coisa no post (título ou texto).');
    if (text.length < 2 && title.length < 3) throw bad('Post muito curtinho: escreve um pouco mais.');
    const tags = body.tags !== undefined ? strList(body.tags, LIMITS.tags, 40)
      : (existing ? existing.tags : []);
    assertNoContact({ 'post': title + ' ' + text + ' ' + tags.join(' ') });
    return { title, body: text, tags };
  }
  function publicComment(user, c) {
    const post = postById(c.postId);
    const group = post ? groupById(post.groupId) : null;
    return {
      id: c.id, postId: c.postId, body: c.body, author: authorOf(c.authorId),
      status: c.status,
      hiddenReason: c.status === 'oculto' ? (c.hiddenReason || '') : undefined,
      mine: c.authorId === user.id,
      canModerate: Boolean(group && isModerator(group, user.id)),
      createdAt: c.createdAt, updatedAt: c.updatedAt, editedAt: c.editedAt || null,
    };
  }
  function visibleComments(user, post, group) {
    const mod = isModerator(group, user.id);
    return ensureGlobal().comments
      .filter(c => c.postId === post.id && c.status !== 'removido')
      .filter(c => c.authorId === user.id || mod || c.status === 'publicado')
      .filter(c => !blockedEither(user, c.authorId))
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  /* ---------- denúncias e moderação ---------- */
  function targetOf(type, id) {
    const g = ensureGlobal();
    if (type === 'post') return g.posts.find(x => x.id === id) || null;
    if (type === 'comment') return g.comments.find(x => x.id === id) || null;
    if (type === 'group') return g.groups.find(x => x.id === id) || null;
    if (type === 'course') return g.courses.find(x => x.id === id) || null;
    return null;
  }
  function targetAuthorId(type, target) {
    return type === 'group' ? target.ownerId : target.authorId;
  }
  function targetGroup(type, target) {
    if (type === 'group') return target;
    if (type === 'post') return groupById(target.groupId);
    if (type === 'comment') {
      const p = postById(target.postId);
      return p ? groupById(p.groupId) : null;
    }
    return null; /* curso: moderação é do autor só pra remover (ver fila) */
  }
  function resolveOpenReports(type, id, resolution, byUserId) {
    for (const r of ensureGlobal().reports) {
      if (r.targetType === type && r.targetId === id && r.status === 'aberta') {
        r.status = 'resolvida'; r.resolution = resolution;
        r.resolvedBy = byUserId || null; r.resolvedAt = now();
      }
    }
  }
  function createReport(user, body) {
    assertNoPayment(body);
    const targetType = clean(body.targetType, 20);
    const targetId = clean(body.targetId, 100);
    const reason = clean(body.reason, 40);
    const details = clean(body.details, LIMITS.reportDetails);
    if (!REPORT_TARGETS.includes(targetType)) throw bad('Tipo de denúncia inválido (post, comment, group ou course).');
    if (!REPORT_REASONS.includes(reason))
      throw bad('Motivo da denúncia inválido. Opções: ' + REPORT_REASONS.join(', ') + '.');
    const target = targetOf(targetType, targetId);
    if (!target || target.status === 'removido') throw notFound('Conteúdo denunciado não encontrado.');
    if (targetAuthorId(targetType, target) === user.id)
      throw bad('Não dá pra denunciar o próprio conteúdo. Pra tirar do ar, usa remover/editar.');
    /* privacidade continua valendo pra denunciar: grupo de membros só por dentro.
       Bloqueio não impede denunciar (segurança), mas não revela nada novo. */
    const group = targetGroup(targetType, target);
    if (group && group.privacy === 'membros' && !isMember(group, user.id))
      throw notFound('Conteúdo denunciado não encontrado.');
    if (targetType === 'course' && target.status !== 'publicado' && target.status !== 'oculto')
      throw notFound('Curso denunciado não encontrado.');
    const g = ensureGlobal();
    const duplicate = g.reports.find(r => r.targetType === targetType && r.targetId === targetId &&
      r.reporterId === user.id && r.status === 'aberta');
    if (duplicate) throw conflict('Tu já denunciou isso e a denúncia está aberta na fila de moderação.');
    const report = {
      id: newId(), targetType, targetId,
      groupId: group ? group.id : null,
      reporterId: user.id, reason, details,
      status: 'aberta', resolution: '', resolvedBy: null, resolvedAt: null,
      createdAt: now(),
    };
    g.reports.push(report);
    /* ocultação automática: denunciantes distintos, não repetições */
    const distinct = new Set(g.reports
      .filter(r => r.targetType === targetType && r.targetId === targetId && r.status === 'aberta')
      .map(r => r.reporterId));
    let hidden = false;
    if (distinct.size >= LIMITS.reportHideThreshold &&
        (target.status === 'publicado' || target.status === 'ativo')) {
      target.status = 'oculto';
      target.hiddenReason = 'Oculto automaticamente após ' + distinct.size +
        ' denúncias de pessoas diferentes, até a moderação revisar.';
      target.updatedAt = now();
      hidden = true;
    }
    touch(user);
    return { report, hidden, distinctReporters: distinct.size };
  }
  function moderationQueue(user) {
    return ensureGlobal().reports
      .filter(r => r.status === 'aberta')
      .filter(r => {
        if (r.targetType === 'course') {
          const course = targetOf('course', r.targetId);
          return Boolean(course && course.authorId === user.id);
        }
        const group = r.groupId ? groupById(r.groupId) : null;
        return Boolean(group && isModerator(group, user.id));
      })
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(r => {
        const target = targetOf(r.targetType, r.targetId);
        const group = r.groupId ? groupById(r.groupId) : null;
        const distinct = new Set(ensureGlobal().reports
          .filter(x => x.targetType === r.targetType && x.targetId === r.targetId && x.status === 'aberta')
          .map(x => x.reporterId)).size;
        return {
          id: r.id, targetType: r.targetType, targetId: r.targetId,
          group: group ? { id: group.id, name: group.name } : null,
          reason: r.reason, details: r.details,
          reporter: authorOf(r.reporterId),
          targetAuthor: target ? authorOf(targetAuthorId(r.targetType, target)) : null,
          targetStatus: target ? target.status : 'removido',
          targetTitle: target ? clean(target.title || target.name, 160) : '',
          targetExcerpt: target ? clean(target.body || target.description, 400) : '',
          distinctReporters: distinct,
          /* autor não "mantém" o próprio conteúdo denunciado; pode remover */
          canKeep: Boolean(target && targetAuthorId(r.targetType, target) !== user.id &&
            r.targetType !== 'course'),
          canRemove: true,
          createdAt: r.createdAt,
        };
      });
  }
  function moderateReport(user, reportId, action) {
    const report = ensureGlobal().reports.find(r => r.id === reportId);
    if (!report || report.status !== 'aberta') throw notFound('Denúncia aberta não encontrada.');
    const target = targetOf(report.targetType, report.targetId);
    if (!target) throw notFound('Conteúdo denunciado não existe mais.');
    const isCourseAuthor = report.targetType === 'course' && target.authorId === user.id;
    const group = report.groupId ? groupById(report.groupId) : null;
    const isGroupMod = Boolean(group && isModerator(group, user.id));
    if (!isCourseAuthor && !isGroupMod) throw forbidden('Só a moderação vê e decide esta denúncia.');
    if (action === 'manter') {
      if (isCourseAuthor)
        throw forbidden('Autor não descarta denúncia do próprio curso: edita e reenvia pra revisão, ou remove o curso.');
      if (targetAuthorId(report.targetType, target) === user.id)
        throw forbidden('Quem escreveu não decide manter o próprio conteúdo denunciado. Outro moderador decide, ou tu remove.');
      if (target.status === 'oculto') {
        target.status = report.targetType === 'group' ? 'ativo' : 'publicado';
        target.hiddenReason = '';
        target.updatedAt = now();
      }
      resolveOpenReports(report.targetType, report.targetId, 'mantido-pela-moderacao', user.id);
    } else if (action === 'remover') {
      target.status = 'removido';
      target.updatedAt = now();
      if (report.targetType === 'post') {
        for (const c of ensureGlobal().comments)
          if (c.postId === target.id && c.status !== 'removido') c.status = 'removido';
      }
      resolveOpenReports(report.targetType, report.targetId, 'removido-pela-moderacao', user.id);
    } else {
      throw bad('Ação de moderação é "manter" ou "remover".');
    }
    touch(user);
    return { report, targetStatus: target.status };
  }

  /* ================= ESTÚDIO DE CRIAÇÃO DE CURSOS (gratuito) ================= */
  const courseById = id => ensureGlobal().courses.find(c => c.id === id) || null;
  const OPEN_LICENSE_RE = /(cc\s?by|cc0|creative commons|dom[ií]nio p[uú]blico|conte[uú]do pr[oó]prio|uso gratuito|licen[çc]a aberta|mit\b|apache|gpl)/i;

  function sanitizeReference(raw) {
    if (!isObj(raw)) return null;
    const ref = {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : newId(),
      title: clean(raw.title, 300), author: clean(raw.author, 200),
      origin: clean(raw.origin, 200), url: clean(raw.url, 600),
      license: clean(raw.license, 200), usage: clean(raw.usage, 400),
    };
    return ref.title || ref.url ? ref : null;
  }
  function sanitizeExercise(raw, existing) {
    if (!isObj(raw)) return null;
    const type = clean(raw.type, 30) === 'aberta' ? 'aberta' : 'multipla-escolha';
    const options = strList(raw.options, 8, 300);
    let answerIndex = raw.answerIndex == null ? null : Math.round(Number(raw.answerIndex));
    if (!Number.isFinite(answerIndex) || answerIndex < 0 || answerIndex >= Math.max(options.length, 1))
      answerIndex = null;
    return {
      id: keepId(raw, existing),
      type,
      prompt: clean(raw.prompt, 1200),
      options: type === 'multipla-escolha' ? options : [],
      answerIndex: type === 'multipla-escolha' ? answerIndex : null,
      acceptedCriteria: type === 'aberta' ? strList(raw.acceptedCriteria, 12, 120) : [],
      hint: clean(raw.hint, 600),
      explanation: clean(raw.explanation || raw.commentedResolution, 2000),
    };
  }
  function sanitizeLesson(raw, existing) {
    if (!isObj(raw)) return null;
    const prevExercises = existing ? existing.exercises : [];
    const exercises = (Array.isArray(raw.exercises) ? raw.exercises : [])
      .slice(0, LIMITS.exercisesPerLesson)
      .map((e, i) => sanitizeExercise(e, prevExercises.find(x => x.id === (e && e.id)) || prevExercises[i]))
      .filter(Boolean);
    /* corpo pode vir como texto ou seções [{heading, paragraphs[]}] */
    let body = clean(raw.body, LIMITS.lessonBody);
    if (!body && Array.isArray(raw.sections)) {
      body = raw.sections.map(s => isObj(s)
        ? [clean(s.heading, 200), ...(Array.isArray(s.paragraphs) ? s.paragraphs : [s.text])
            .map(p => clean(p, 8000))].filter(Boolean).join('\n\n')
        : clean(s, 8000)).filter(Boolean).join('\n\n').slice(0, LIMITS.lessonBody);
    }
    return {
      id: keepId(raw, existing),
      title: clean(raw.title, 200),
      objective: clean(raw.objective, LIMITS.lessonObjective),
      body,
      example: clean(raw.example, LIMITS.lessonExample),
      minutes: raw.minutes == null ? null : Math.round(clampNum(raw.minutes, 1, 600, 20)),
      exercises,
    };
  }
  function sanitizeCourseInput(body, existing) {
    assertNoPayment(body);
    const pick = (field, max, fallback = '') => body[field] !== undefined
      ? clean(body[field], max) : (existing ? existing[field] : fallback);
    const title = pick('title', LIMITS.courseTitle);
    const description = pick('description', LIMITS.courseDescription);
    const area = pick('area', 100);
    let level = pick('level', 30, 'todos') || 'todos';
    if (!COURSE_LEVELS.includes(level))
      throw bad('Nível do curso: ' + COURSE_LEVELS.join(', ') + '.');
    const license = pick('license', 300);
    let references = existing ? existing.references : [];
    if (body.references !== undefined) {
      if (!Array.isArray(body.references)) throw bad('references precisa ser uma lista.');
      references = body.references.slice(0, LIMITS.references).map(sanitizeReference).filter(Boolean);
    }
    let modules = existing ? existing.modules : [];
    if (body.modules !== undefined) {
      if (!Array.isArray(body.modules)) throw bad('modules precisa ser uma lista.');
      modules = body.modules.slice(0, LIMITS.modules).map((m, mi) => {
        if (!isObj(m)) return null;
        const prevModule = existing && existing.modules.find(x => x.id === m.id) || (existing && existing.modules[mi]);
        const prevLessons = prevModule ? prevModule.lessons : [];
        return {
          id: keepId(m, prevModule),
          title: clean(m.title, 200),
          description: clean(m.description, 1200),
          lessons: (Array.isArray(m.lessons) ? m.lessons : [])
            .slice(0, LIMITS.lessonsPerModule)
            .map((l, li) => sanitizeLesson(l,
              prevLessons.find(x => x.id === (l && l.id)) || prevLessons[li]))
            .filter(Boolean),
        };
      }).filter(Boolean);
    }
    assertNoContact({ 'título do curso': title, 'descrição do curso': description });
    return { title, description, area, level, license, references, modules };
  }
  function courseContentHash(course) {
    return crypto.createHash('sha256').update(JSON.stringify({
      title: course.title, description: course.description, area: course.area,
      level: course.level, license: course.license,
      references: course.references, modules: course.modules,
    })).digest('hex');
  }
  /* Validação editorial automática e transparente: cada critério aparece
     com passou/não passou e o motivo. Nada de nota escondida. */
  function validateStudioCourse(course) {
    const checks = [];
    const add = (id, label, passed, detail) =>
      checks.push({ id, label, passed: Boolean(passed), detail: detail || '' });
    const lessons = course.modules.flatMap(m => m.lessons.map(l => ({ module: m, lesson: l })));

    add('titulo', 'Título claro (8+ caracteres)', course.title.length >= 8, course.title || 'sem título');
    add('descricao', 'Descrição que explica o que se aprende (80+ caracteres)',
      course.description.length >= 80, course.description.length + ' caracteres');
    add('area-nivel', 'Área e nível informados', Boolean(course.area && COURSE_LEVELS.includes(course.level)),
      [course.area, course.level].filter(Boolean).join(' · ') || 'faltando');
    add('licenca-curso', 'Licença do curso declarada e aberta/gratuita',
      Boolean(course.license) && OPEN_LICENSE_RE.test(course.license),
      course.license || 'sem licença: declara CC, domínio público ou conteúdo próprio de uso gratuito');
    const refsOk = course.references.length >= 1 && course.references.every(r =>
      r.title && r.author && r.origin && /^https?:\/\/[^\s]+$/i.test(r.url) &&
      r.license && OPEN_LICENSE_RE.test(r.license) && r.usage);
    add('referencias', 'Referências completas com licença (título, autor, origem, link, licença, uso)',
      refsOk, course.references.length + ' referência(s); cada uma precisa de todos os campos e licença aberta/declarada');
    add('estrutura', 'Estrutura real: 1+ módulo, 2+ aulas, toda aula dentro de módulo com título',
      course.modules.length >= 1 && lessons.length >= 2 &&
        course.modules.every(m => m.title && m.lessons.length >= 1),
      course.modules.length + ' módulo(s), ' + lessons.length + ' aula(s)');

    const lessonProblems = [];
    const bodies = new Set();
    for (const { lesson } of lessons) {
      const where = lesson.title || '(aula sem título)';
      if (!lesson.title) lessonProblems.push('aula sem título');
      if (lesson.objective.length < 20) lessonProblems.push(where + ': objetivo curto demais');
      if (lesson.body.length < 600)
        lessonProblems.push(where + ': texto da aula com ' + lesson.body.length +
          ' caracteres (mínimo 600 de conteúdo real, não casca)');
      if (lesson.example.length < 80 && !hasExample(lesson.body))
        lessonProblems.push(where + ': falta exemplo prático do assunto');
      const hash = crypto.createHash('sha1').update(lesson.body).digest('hex');
      if (lesson.body && bodies.has(hash)) lessonProblems.push(where + ': texto repetido de outra aula');
      bodies.add(hash);
      if (!lesson.exercises.length) lessonProblems.push(where + ': sem exercício');
      for (const e of lesson.exercises) {
        if (e.prompt.length < 15) lessonProblems.push(where + ': enunciado de exercício curto demais');
        if (e.type === 'multipla-escolha' && (e.options.length < 3 || e.answerIndex == null))
          lessonProblems.push(where + ': múltipla escolha precisa de 3+ opções e gabarito marcado');
        if (e.type === 'aberta' && e.acceptedCriteria.length < 2)
          lessonProblems.push(where + ': questão aberta precisa de 2+ critérios de correção');
        if (e.explanation.length < 30)
          lessonProblems.push(where + ': exercício sem resolução comentada (30+ caracteres)');
      }
    }
    add('aulas', 'Aulas completas: objetivo, conteúdo real, exemplo e exercício corrigível',
      lessons.length > 0 && lessonProblems.length === 0,
      lessonProblems.slice(0, 8).join('; ') || lessons.length + ' aula(s) completas');

    const meta = generatedMetaErrors({
      title: course.title, description: course.description,
      modules: course.modules.map(m => ({
        title: m.title, description: m.description,
        lessons: m.lessons.map(l => ({
          title: l.title, objective: l.objective, body: l.body, example: l.example,
          exercises: l.exercises.map(e => ({ prompt: e.prompt, options: e.options,
            hint: e.hint, explanation: e.explanation })),
        })),
      })),
    });
    add('anti-meta', 'Aula ensina o assunto (sem instrução interna/meta da plataforma)',
      meta.length === 0,
      meta.length ? 'trechos meta encontrados: ' + meta.slice(0, 6).join(' | ')
        : 'nenhum trecho meta');

    const allText = [course.title, course.description,
      ...lessons.flatMap(({ lesson }) => [lesson.title, lesson.body, lesson.example])].join('\n');
    /* TODO/XXX maiúsculos: "todo" em português é palavra normal da aula */
    const placeholder = /(lorem ipsum|conte[uú]do em breve|a preencher|texto de exemplo aqui)/i.test(allText) ||
      /\b(TODO|FIXME|XXX)\b/.test(allText);
    add('sem-placeholder', 'Sem texto provisório/placeholder', !placeholder,
      placeholder ? 'achei marca de texto provisório' : 'ok');
    const sales = /(compre agora|assine por|pague para|venda exclusiva)/i.test(allText);
    add('gratuito', 'Curso gratuito, sem chamada de venda', !sales,
      sales ? 'chamada de venda encontrada' : 'gratuito');
    add('sem-contato', 'Sem e-mail/telefone público no curso', !containsContact(allText),
      containsContact(allText) ? 'contato pessoal encontrado no texto' : 'ok');

    const errors = checks.filter(c => !c.passed).map(c => c.label + ' — ' + c.detail);
    return {
      approved: errors.length === 0,
      checks, errors,
      checkedAt: now(),
      contentHash: courseContentHash(course),
      method: 'validação editorial automática e transparente (critérios listados um a um); ' +
        'publicar só acontece com todos aprovados',
    };
  }
  function publicCourseSummary(user, course) {
    const lessons = course.modules.flatMap(m => m.lessons);
    return {
      id: course.id, title: course.title, description: course.description,
      area: course.area, level: course.level, license: course.license,
      references: course.references,
      author: authorOf(course.authorId),
      status: course.status, free: true,
      modulesCount: course.modules.length, lessonsCount: lessons.length,
      modules: course.modules.map(m => ({
        id: m.id, title: m.title, description: m.description,
        lessons: m.lessons.map(l => ({ id: l.id, title: l.title,
          objective: l.objective, minutes: l.minutes,
          exercisesCount: l.exercises.length })),
      })),
      mine: course.authorId === user.id,
      createdAt: course.createdAt, updatedAt: course.updatedAt,
      publishedAt: course.publishedAt || null,
    };
  }
  function ownCourseView(user, course) {
    return {
      ...publicCourseSummary(user, course),
      modules: course.modules, /* autor vê o próprio rascunho inteiro, com gabarito */
      review: course.review || null,
      hiddenReason: course.status === 'oculto' ? (course.hiddenReason || '') : undefined,
    };
  }
  function requireOwnCourse(user, id) {
    const course = courseById(id);
    if (!course || course.status === 'removido' || course.authorId !== user.id)
      throw notFound('Curso teu não encontrado no Estúdio.');
    return course;
  }
  function createStudioCourse(user, body) {
    const g = ensureGlobal();
    if (g.courses.filter(c => c.authorId === user.id && c.status !== 'removido').length >= LIMITS.coursesPerUser)
      throw bad('Limite de cursos no Estúdio atingido (' + LIMITS.coursesPerUser + ').');
    const data = sanitizeCourseInput(body || {}, null);
    if (!data.title) throw bad('Dá um título pro curso (rascunho pode crescer depois).');
    const course = {
      id: newId(), authorId: user.id, ...data,
      status: 'rascunho', review: null, hiddenReason: '',
      createdAt: now(), updatedAt: now(), publishedAt: null,
    };
    g.courses.push(course);
    touch(user);
    return course;
  }
  function updateStudioCourse(user, id, body) {
    const course = requireOwnCourse(user, id);
    const wasPublished = course.status === 'publicado';
    Object.assign(course, sanitizeCourseInput(body || {}, course));
    /* editar tira do ar / invalida revisão: republicar exige validar de novo */
    course.status = 'rascunho';
    course.review = null;
    course.hiddenReason = '';
    if (wasPublished) course.publishedAt = null;
    course.updatedAt = now();
    touch(user);
    return { course, unpublished: wasPublished };
  }
  function submitStudioCourse(user, id) {
    const course = requireOwnCourse(user, id);
    if (course.status === 'publicado') throw conflict('Curso já está publicado. Edita pra gerar nova revisão.');
    const review = validateStudioCourse(course);
    course.review = { ...review, submittedAt: now() };
    course.status = review.approved ? 'em-revisao' : 'reprovado';
    course.updatedAt = now();
    touch(user);
    return course;
  }
  function publishStudioCourse(user, id) {
    const course = requireOwnCourse(user, id);
    if (course.status !== 'em-revisao' || !course.review || !course.review.approved)
      throw bad('Só publica depois de enviar pra revisão e a validação editorial aprovar todos os critérios. ' +
        'Status atual: ' + course.status + '.', 422);
    if (course.review.contentHash !== courseContentHash(course)) {
      course.status = 'rascunho'; course.review = null; course.updatedAt = now(); touch(user);
      throw bad('O curso mudou depois da revisão: envia pra revisão de novo antes de publicar.', 422);
    }
    course.status = 'publicado';
    course.publishedAt = now();
    course.hiddenReason = '';
    course.updatedAt = now();
    resolveOpenReports('course', course.id, 'conteudo-revisado-e-republicado', user.id);
    touch(user);
    return course;
  }
  function publicLessonView(course, lesson) {
    return {
      id: lesson.id, title: lesson.title, objective: lesson.objective,
      body: lesson.body, example: lesson.example, minutes: lesson.minutes,
      courseId: course.id, courseTitle: course.title,
      references: course.references, license: course.license,
      author: authorOf(course.authorId),
      /* exercício pra praticar, sem gabarito */
      exercises: lesson.exercises.map(e => ({
        id: e.id, type: e.type, prompt: e.prompt,
        options: e.type === 'multipla-escolha' ? e.options : [],
        hint: e.hint,
      })),
    };
  }

  /* ================= FERRAMENTAS DE PROFESSOR (turmas) ================= */
  const classById = id => ensureGlobal().classes.find(c => c.id === id) || null;
  const normalizeClassCode = code => clean(code, 30).toUpperCase().replace(/[^A-Z0-9]/g, '');
  function newClassCode() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const bytes = crypto.randomBytes(7);
      const code = [...bytes].map(b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
      if (!ensureGlobal().classes.some(c => c.code === code && c.status !== 'removida')) return code;
    }
    throw bad('Não consegui gerar código de turma agora. Tenta de novo.', 503);
  }
  const isTeacher = (cls, userId) => cls.teacherId === userId;
  const isClassMember = (cls, userId) => cls.memberIds.includes(userId);
  function requireClassAccess(user, id) {
    const cls = classById(id);
    if (!cls || cls.status === 'removida') throw notFound('Turma não encontrada.');
    if (!isTeacher(cls, user.id) && !isClassMember(cls, user.id))
      throw notFound('Turma não encontrada.');
    return cls;
  }
  function requireTeacher(user, id) {
    const cls = requireClassAccess(user, id);
    if (!isTeacher(cls, user.id)) throw forbidden('Só o professor da turma faz isso.');
    return cls;
  }
  function publicAssignment(cls, a, user) {
    const mine = cls.submissions.find(s => s.assignmentId === a.id && s.studentId === user.id);
    return {
      id: a.id, title: a.title, instructions: a.instructions,
      dueAt: a.dueAt, maxScore: a.maxScore, status: a.status,
      createdAt: a.createdAt, updatedAt: a.updatedAt,
      submissionsCount: isTeacher(cls, user.id)
        ? cls.submissions.filter(s => s.assignmentId === a.id).length : undefined,
      mySubmission: mine ? publicSubmission(mine, user) : null,
    };
  }
  function publicSubmission(s, user) {
    return {
      id: s.id, assignmentId: s.assignmentId,
      student: authorOf(s.studentId),
      text: s.text, link: s.link || null,
      status: s.status, late: Boolean(s.late),
      submittedAt: s.submittedAt, updatedAt: s.updatedAt,
      feedback: s.feedback || '', grade: s.grade == null ? null : s.grade,
      gradedAt: s.gradedAt || null,
      mine: s.studentId === user.id,
    };
  }
  function publicClass(user, cls, { detail = false } = {}) {
    const teacher = isTeacher(cls, user.id);
    const base = {
      id: cls.id, name: cls.name, description: cls.description, subject: cls.subject,
      status: cls.status, free: true,
      teacher: authorOf(cls.teacherId),
      role: teacher ? 'professor' : 'aluno',
      memberCount: cls.memberIds.length,
      /* código só o professor vê (é a chave de entrada) */
      code: teacher ? cls.code : undefined,
      /* lista de alunos só pro professor; aluno vê contagem (privacidade) */
      members: teacher ? cls.memberIds.map(authorOf) : undefined,
      createdAt: cls.createdAt, updatedAt: cls.updatedAt,
    };
    if (detail) base.assignments = cls.assignments
      .filter(a => a.status !== 'removida')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(a => publicAssignment(cls, a, user));
    return base;
  }
  function sanitizeClassInput(body, existing) {
    assertNoPayment(body);
    const name = body.name !== undefined ? clean(body.name, LIMITS.className)
      : (existing ? existing.name : '');
    if (name.length < 3) throw bad('Dá um nome pra turma (mínimo 3 caracteres).');
    const description = body.description !== undefined
      ? clean(body.description, LIMITS.classDescription) : (existing ? existing.description : '');
    const subject = body.subject !== undefined ? clean(body.subject, 100)
      : (existing ? existing.subject : '');
    let status = existing ? existing.status : 'ativa';
    if (body.status !== undefined) {
      status = clean(body.status, 20);
      if (!['ativa', 'encerrada'].includes(status)) throw bad('Status da turma: ativa ou encerrada.');
    }
    assertNoContact({ 'nome da turma': name, 'descrição da turma': description });
    return { name, description, subject, status };
  }
  function createClass(user, body) {
    const g = ensureGlobal();
    if (g.classes.filter(c => c.teacherId === user.id && c.status !== 'removida').length >= LIMITS.classesPerTeacher)
      throw bad('Limite de turmas por professor atingido (' + LIMITS.classesPerTeacher + ').');
    const cls = {
      id: newId(), teacherId: user.id, ...sanitizeClassInput(body || {}, null),
      code: newClassCode(), memberIds: [], assignments: [], submissions: [],
      createdAt: now(), updatedAt: now(),
    };
    g.classes.push(cls);
    touch(user);
    return cls;
  }
  function joinClass(user, body) {
    assertNoPayment(body || {});
    const code = normalizeClassCode(body && body.code);
    if (code.length < 5) throw bad('Confere o código da turma com teu professor.');
    const cls = ensureGlobal().classes.find(c => c.code === code && c.status !== 'removida');
    if (!cls) throw notFound('Código não encontrado. Confere as letras com teu professor.');
    if (isTeacher(cls, user.id)) throw conflict('Tu é o professor desta turma; não precisa entrar como aluno.');
    if (isClassMember(cls, user.id)) return cls;
    if (cls.status !== 'ativa') throw forbidden('Esta turma está encerrada e não aceita entradas novas.');
    if (blockedEither(user, cls.teacherId)) throw forbidden('Não dá pra entrar nesta turma.');
    cls.memberIds.push(user.id);
    cls.updatedAt = now();
    touch(user);
    return cls;
  }
  function sanitizeAssignmentInput(body, existing) {
    assertNoPayment(body);
    const title = body.title !== undefined ? clean(body.title, LIMITS.assignmentTitle)
      : (existing ? existing.title : '');
    if (title.length < 3) throw bad('Dá um título pra atividade.');
    const instructions = body.instructions !== undefined
      ? clean(body.instructions, LIMITS.assignmentInstructions) : (existing ? existing.instructions : '');
    if (instructions.length < 10) throw bad('Escreve as instruções da atividade (o que entregar, como).');
    const dueAt = body.dueAt !== undefined ? dateMs(body.dueAt) : (existing ? existing.dueAt : null);
    const maxScore = body.maxScore !== undefined
      ? clampNum(body.maxScore, 1, 1000, 100) : (existing ? existing.maxScore : 100);
    assertNoContact({ 'atividade': title + ' ' + instructions });
    return { title, instructions, dueAt, maxScore };
  }

  /* ================= LABORATÓRIO (tentativas = evidência) ================= */
  function sanitizeLabAttempt(raw, existing) {
    if (!isObj(raw)) throw bad('Tentativa do laboratório inválida.');
    assertNoPayment(raw);
    const area = clean(raw.area, 80) || (existing ? existing.area : '');
    const tool = clean(raw.tool, 80) || (existing ? existing.tool : '');
    if (!area || !tool) throw bad('Diz a área e a ferramenta da tentativa (ex.: área livre, ferramenta livre).');
    return {
      id: keepId(raw, existing),
      area, tool,
      title: clean(raw.title, 200),
      input: clean(raw.input, LIMITS.labText),
      result: clean(raw.result, LIMITS.labText),
      evidence: clean(raw.evidence, 2000),
      reflection: clean(raw.reflection, 2000),
      score: raw.score == null ? null : Math.round(clampNum(raw.score, 0, 100, 0)),
      durationSeconds: raw.durationSeconds == null ? null
        : Math.round(clampNum(raw.durationSeconds, 0, 86400, 0)),
      evidenceKind: 'laboratorio',
      countsAsEvidence: true,
      certificate: false, /* prática registrada não vira certificado sozinha */
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function labSummary(user) {
    const attempts = ensureSocial(user).lab;
    const byArea = {};
    for (const a of attempts) {
      const key = a.area;
      if (!byArea[key]) byArea[key] = { area: key, attempts: 0, tools: [], bestScore: null,
        totalMinutes: 0, lastAt: null };
      const s = byArea[key];
      s.attempts += 1;
      if (!s.tools.includes(a.tool)) s.tools.push(a.tool);
      if (a.score != null) s.bestScore = s.bestScore == null ? a.score : Math.max(s.bestScore, a.score);
      if (a.durationSeconds) s.totalMinutes += Math.round(a.durationSeconds / 60);
      s.lastAt = Math.max(s.lastAt || 0, a.createdAt || 0) || null;
    }
    return {
      areas: Object.values(byArea).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0)),
      totalAttempts: attempts.length,
      note: 'Resumo pessoal de prática por área, sem ranking entre pessoas. ' +
        'Tentativa salva é evidência de aprendizagem, não certificado.',
    };
  }

  /* ================= OBJETIVOS (caminho com etapas/metas) ================= */
  function sanitizeStep(raw, existing, index) {
    if (!isObj(raw)) return null;
    const title = clean(raw.title, 240) || (existing ? existing.title : '');
    if (!title) return null;
    const validationRaw = isObj(raw.validation) ? raw.validation : {};
    const validationType = VALIDATION_TYPES.includes(clean(validationRaw.type || raw.validationType, 30))
      ? clean(validationRaw.type || raw.validationType, 30)
      : (existing ? existing.validation.type : 'manual');
    const status = STEP_STATUS.includes(clean(raw.status, 30))
      ? clean(raw.status, 30) : (existing ? existing.status : 'pendente');
    return {
      id: keepId(raw, existing),
      title,
      description: clean(raw.description, 1500),
      meta: clean(raw.meta, 400), /* meta mensurável da etapa, texto livre */
      targetDate: raw.targetDate !== undefined ? dateMs(raw.targetDate)
        : (existing ? existing.targetDate : null),
      validation: {
        type: validationType,
        description: clean(validationRaw.description || raw.validationDescription, 600),
      },
      status,
      evidence: clean(raw.evidence, 2000) || (existing ? existing.evidence : ''),
      completedAt: status === 'concluida'
        ? (dateMs(raw.completedAt) || (existing && existing.completedAt) || now()) : null,
      order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : index,
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function goalProgress(goal) {
    const total = goal.steps.length;
    const done = goal.steps.filter(s => s.status === 'concluida').length;
    return {
      total, done,
      percent: total ? Math.round(done / total * 100) : 0,
      status: total && done === total ? 'concluido' : (done || goal.steps.some(s => s.status === 'em-progresso')
        ? 'em-progresso' : 'nao-iniciado'),
    };
  }
  function sanitizeGoal(raw, existing) {
    if (!isObj(raw)) throw bad('Objetivo inválido.');
    assertNoPayment(raw);
    const title = clean(raw.title, 240) || (existing ? existing.title : '');
    if (title.length < 3) throw bad('Dá um título pro objetivo (o que tu quer alcançar).');
    let steps = existing ? existing.steps : [];
    if (raw.steps !== undefined) {
      if (!Array.isArray(raw.steps)) throw bad('steps precisa ser uma lista de etapas.');
      const prev = existing ? existing.steps : [];
      steps = raw.steps.slice(0, LIMITS.stepsPerGoal)
        .map((s, i) => sanitizeStep(s, prev.find(x => x.id === (s && s.id)) || prev[i], i))
        .filter(Boolean)
        .sort((a, b) => a.order - b.order)
        .map((s, i) => ({ ...s, order: i }));
    }
    const goal = {
      id: keepId(raw, existing),
      title,
      description: clean(raw.description, 2000),
      deadline: raw.deadline !== undefined ? dateMs(raw.deadline)
        : (existing ? existing.deadline : null),
      steps,
      order: Number.isFinite(Number(raw.order)) ? Number(raw.order)
        : (existing ? existing.order : 0),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
    goal.progress = goalProgress(goal);
    goal.status = goal.progress.status;
    return goal;
  }
  function publicGoal(goal) {
    const progress = goalProgress(goal);
    return { ...goal, progress, status: progress.status };
  }
  function requireGoal(user, id) {
    const goal = ensureSocial(user).goals.find(g => g.id === id);
    if (!goal) throw notFound('Objetivo não encontrado nesta conta.');
    return goal;
  }
  function refreshGoal(user, goal) {
    goal.progress = goalProgress(goal);
    goal.status = goal.progress.status;
    goal.updatedAt = now();
    touch(user);
    return publicGoal(goal);
  }

  /* ================= CONHECIMENTO PRÉVIO (diagnóstico real) ================= */
  function officialCourses() {
    const list = contentApi && Array.isArray(contentApi.COURSES) ? contentApi.COURSES : [];
    return list.filter(c => c && c.status === 'publicado' && Array.isArray(c.modules));
  }
  function findOfficialCourse(body) {
    const courses = officialCourses();
    const courseId = clean(body && body.courseId, 120);
    if (courseId) return courses.find(c => c.id === courseId) || null;
    const query = semAcento(clean(body && (body.query || body.topic || body.area), 200));
    if (!query) return null;
    const terms = query.split(/\s+/).filter(t => t.length > 2);
    let best = null, bestScore = 0;
    for (const c of courses) {
      const hay = semAcento([c.title, c.area, c.desc, ...(c.keywords || [])].join(' '));
      const score = terms.filter(t => hay.includes(t)).length;
      if (score > bestScore) { best = c; bestScore = score; }
    }
    return bestScore ? best : null;
  }
  function startPriorDiagnostic(user, body) {
    assertNoPayment(body || {});
    const course = findOfficialCourse(body || {});
    if (!course) throw notFound('Curso publicado não encontrado pra diagnosticar. Manda courseId ou um tema (query).');
    const allLessons = course.modules.flatMap(m => m.lessons);
    let lessons = allLessons;
    if (Array.isArray(body.lessonIds) && body.lessonIds.length) {
      const wanted = new Set(body.lessonIds.map(x => clean(x, 160)));
      lessons = allLessons.filter(l => wanted.has(l.id));
      if (!lessons.length) throw bad('Nenhuma aula desse curso bate com os lessonIds mandados.');
    }
    const maxLessons = Math.round(clampNum(body.maxLessons, 1, LIMITS.priorMaxLessons, 6));
    lessons = lessons.slice(0, maxLessons)
      .filter(l => Array.isArray(l.exercises) && l.exercises.length);
    if (!lessons.length) throw bad('Este curso não tem exercícios reais pra diagnosticar agora.');
    const s = ensureSocial(user);
    if (s.prior.attempts.length >= LIMITS.priorAttempts)
      s.prior.attempts = s.prior.attempts.slice(-(LIMITS.priorAttempts - 1));
    const attempt = {
      id: newId(), courseId: course.id, courseTitle: course.title,
      lessonIds: lessons.map(l => l.id),
      exerciseRefs: lessons.flatMap(l => l.exercises.map(e => ({ lessonId: l.id, exerciseId: e.id }))),
      status: 'em-andamento', answers: {}, report: null,
      createdAt: now(), updatedAt: now(), completedAt: null,
    };
    s.prior.attempts.push(attempt);
    s.prior.updatedAt = now();
    touch(user);
    return { attempt, course, lessons };
  }
  function priorQuestions(course, attempt) {
    const byLesson = new Map(course.modules.flatMap(m => m.lessons).map(l => [l.id, l]));
    return attempt.exerciseRefs.map(ref => {
      const lesson = byLesson.get(ref.lessonId);
      const e = lesson && lesson.exercises.find(x => x.id === ref.exerciseId);
      if (!e) return null;
      /* sem gabarito: nada de answerIndex, acceptedCriteria, resolução ou dica */
      return {
        exerciseId: e.id, lessonId: lesson.id, lessonTitle: lesson.title,
        type: e.type === 'multipla-escolha' ? 'multipla' : 'texto',
        prompt: e.prompt,
        options: e.type === 'multipla-escolha' ? (e.options || []) : [],
        points: e.points || 50,
      };
    }).filter(Boolean);
  }
  function gradePriorDiagnostic(user, attemptId, body) {
    const s = ensureSocial(user);
    const attempt = s.prior.attempts.find(a => a.id === attemptId);
    if (!attempt) throw notFound('Diagnóstico não encontrado nesta conta.');
    if (attempt.status === 'concluido')
      throw conflict('Este diagnóstico já foi corrigido. Começa um novo pra medir de novo.');
    const course = officialCourses().find(c => c.id === attempt.courseId);
    if (!course) throw notFound('Curso do diagnóstico não está mais publicado.');
    const rawAnswers = body && body.answers;
    const answers = {};
    if (Array.isArray(rawAnswers)) {
      for (const item of rawAnswers)
        if (isObj(item) && item.exerciseId) answers[clean(item.exerciseId, 200)] = item.answer;
    } else if (isObj(rawAnswers)) {
      Object.assign(answers, rawAnswers);
    } else {
      throw bad('Manda answers com as respostas por exerciseId.');
    }
    const byLesson = new Map(course.modules.flatMap(m => m.lessons).map(l => [l.id, l]));
    const perLesson = new Map();
    let totalPoints = 0, earnedPoints = 0;
    for (const ref of attempt.exerciseRefs) {
      const lesson = byLesson.get(ref.lessonId);
      const e = lesson && lesson.exercises.find(x => x.id === ref.exerciseId);
      if (!e) continue;
      const given = answers[e.id];
      let correct = false;
      if (e.type === 'multipla-escolha') {
        correct = given !== undefined && given !== null && Number(given) === e.answerIndex;
      } else {
        const text = semAcento(String(given || ''));
        const criteria = e.acceptedCriteria || [];
        const hits = criteria.filter(k => text.includes(semAcento(k))).length;
        correct = text.trim().length >= 20 && hits >= Math.min(2, criteria.length);
      }
      const points = e.points || 50;
      totalPoints += points;
      if (correct) earnedPoints += points;
      if (!perLesson.has(lesson.id))
        perLesson.set(lesson.id, { lesson, total: 0, earned: 0, results: [] });
      const entry = perLesson.get(lesson.id);
      entry.total += points;
      if (correct) entry.earned += points;
      entry.results.push({ exerciseId: e.id, correct, points: correct ? points : 0 });
    }
    const lessonReports = [...perLesson.values()].map(({ lesson, total, earned, results }) => {
      const score = total ? Math.round(earned / total * 100) : 0;
      const demonstrated = score >= 70;
      return {
        lessonId: lesson.id, title: lesson.title, score, demonstrated, results,
        recommendation: demonstrated
          ? 'Aproveitar esta aula: tu já demonstrou o conteúdo nos exercícios reais dela.'
          : 'Revisar esta aula com calma e praticar de novo, sem vergonha.',
      };
    });
    const score = totalPoints ? Math.round(earnedPoints / totalPoints * 100) : 0;
    const demonstratedLessons = lessonReports.filter(l => l.demonstrated).map(l => l.lessonId);
    const report = {
      courseId: course.id, courseTitle: course.title,
      score, passScore: 70,
      lessons: lessonReports,
      strengths: lessonReports.filter(l => l.demonstrated).map(l => l.title),
      review: lessonReports.filter(l => !l.demonstrated).map(l => l.title),
      credit: {
        lessonsDemonstrated: demonstratedLessons,
        certificate: false,
        note: 'Aproveitamento só das aulas demonstradas neste diagnóstico. ' +
          'Certificado não sai automático daqui: continua exigindo avaliação final + desafio demonstrados.',
      },
      gradedAt: now(),
      method: 'exercícios reais do curso publicado, corrigidos no servidor; gabarito nunca foi pra tela',
    };
    attempt.answers = Object.fromEntries(
      Object.entries(answers).slice(0, 200).map(([k, v]) => [clean(k, 200), clean(v, 4000)]));
    attempt.report = report;
    attempt.status = 'concluido';
    attempt.completedAt = now();
    attempt.updatedAt = now();
    s.prior.updatedAt = now();

    /* aproveitamento de verdade no progresso oficial, sem certificado */
    if (demonstratedLessons.length && contentApi && typeof contentApi.ensureContent === 'function') {
      const content = contentApi.ensureContent(user);
      if (!isObj(content.progress)) content.progress = {};
      if (!isObj(content.exerciseResults)) content.exerciseResults = {};
      if (!isObj(content.progress[course.id])) content.progress[course.id] = {};
      for (const lr of lessonReports) {
        if (!lr.demonstrated) continue;
        const prev = content.progress[course.id][lr.lessonId] || {};
        content.progress[course.id][lr.lessonId] = {
          ...prev, viewed: true, demonstrated: true,
          source: 'conhecimento-previo', updatedAt: now(),
        };
        const key = course.id + '|' + lr.lessonId;
        const prevResult = content.exerciseResults[key] || { attempts: 0, bestScore: 0 };
        content.exerciseResults[key] = {
          attempts: prevResult.attempts + 1,
          bestScore: Math.max(prevResult.bestScore || 0, lr.score),
          lastScore: lr.score, passed: true, lastAt: now(),
          source: 'conhecimento-previo',
        };
      }
      content.updatedAt = now();
    }
    touch(user);
    return { attempt, report };
  }
  function priorSummary(user) {
    const s = ensureSocial(user);
    const credits = {};
    for (const a of s.prior.attempts) {
      if (!a.report) continue;
      if (!credits[a.courseId]) credits[a.courseId] = { courseId: a.courseId,
        courseTitle: a.courseTitle, lessonsDemonstrated: [] };
      for (const id of a.report.credit.lessonsDemonstrated)
        if (!credits[a.courseId].lessonsDemonstrated.includes(id))
          credits[a.courseId].lessonsDemonstrated.push(id);
    }
    return {
      attempts: s.prior.attempts.slice().reverse().map(a => ({
        id: a.id, courseId: a.courseId, courseTitle: a.courseTitle,
        status: a.status, lessonIds: a.lessonIds,
        score: a.report ? a.report.score : null,
        report: a.report, createdAt: a.createdAt, completedAt: a.completedAt,
      })),
      credits: Object.values(credits),
      certificate: false,
      note: 'Conhecimento prévio aproveita aulas demonstradas; certificado nunca é automático daqui.',
    };
  }

  /* ================= CONVERSA QUE VIRA APRENDIZAGEM ================= */
  const STOPWORDS = new Set(('a o e de do da dos das em no na nos nas um uma uns umas que com por para pra ' +
    'se ao aos as os é ser são foi como mais mas ou quando muito já eu você voce ele ela eles elas ' +
    'meu minha seu sua isso isto aquilo esse essa este esta aqui ali lá la então entao também tambem ' +
    'só so não nao sim pelo pela pelos pelas sobre entre depois antes porque porquê onde quem qual ' +
    'quais quanto quanta tem têm ter vai vou fazer faz pode podem quer quero assim mesmo ainda ' +
    'bem mal agora hoje ontem amanhã amanha coisa coisas gente tipo né ne tá ta tô to pra pro ' +
    'num numa dum duma dele dela deles delas nesse nessa neste nesta disso nisso').split(/\s+/));
  function sanitizeMessages(raw) {
    if (!Array.isArray(raw)) throw bad('Manda messages: lista de {role, content}.');
    if (raw.length > LIMITS.conversationMessages)
      throw bad('Conversa grande demais pra analisar de uma vez (máximo ' +
        LIMITS.conversationMessages + ' mensagens).');
    const messages = raw.map(m => {
      if (!isObj(m)) return null;
      const role = ['user', 'assistant', 'system'].includes(clean(m.role, 20)) ? clean(m.role, 20) : 'user';
      const content = clean(m.content, LIMITS.conversationMessageChars);
      return content ? { role, content, at: dateMs(m.at) } : null;
    }).filter(Boolean);
    if (!messages.length) throw bad('Nenhuma mensagem com texto pra analisar.');
    return messages;
  }
  function splitSentences(text) {
    return String(text || '').replace(/\s+/g, ' ')
      .split(/(?<=[.!?…])\s+|\n+/)
      .map(s => s.trim()).filter(s => s.length >= 12);
  }
  /* Extração determinística e declarada: frequência de termos, frases
     frequentes, perguntas e frases-chave copiadas da própria conversa.
     Nenhum fato novo é inventado e nenhuma IA é simulada. */
  function analyzeConversation(messages) {
    const wordCount = new Map();
    const bigramCount = new Map();
    const sentences = [];
    const questions = [];
    for (const m of messages) {
      for (const sentence of splitSentences(m.content)) {
        sentences.push({ text: sentence.slice(0, 600), role: m.role });
        if (/\?/.test(sentence) ||
            /^(como|por ?qu[eê]|o que|quando|onde|quem|qual|quais|quanto)/i.test(semAcento(sentence)))
          questions.push(sentence.slice(0, 400));
      }
      const words = semAcento(m.content).replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/).filter(w => w.length > 2 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
      words.forEach((w, i) => {
        wordCount.set(w, (wordCount.get(w) || 0) + 1);
        if (words[i + 1]) {
          const bigram = w + ' ' + words[i + 1];
          bigramCount.set(bigram, (bigramCount.get(bigram) || 0) + 1);
        }
      });
    }
    const themes = [...wordCount.entries()]
      .filter(([, n]) => n >= 2 || messages.length <= 3)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([term, count]) => ({ term, count }));
    const phrases = [...bigramCount.entries()]
      .filter(([, n]) => n >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([phrase, count]) => ({ phrase, count }));
    const themeTerms = new Set(themes.map(t => t.term));
    const scored = sentences.map((s, index) => {
      const words = semAcento(s.text).split(/[^a-z0-9-]+/).filter(Boolean);
      const hits = words.filter(w => themeTerms.has(w)).length;
      return { ...s, index, score: hits + (/\?/.test(s.text) ? 0.5 : 0) };
    }).filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, 12)
      .sort((a, b) => a.index - b.index);
    const totalChars = messages.reduce((n, m) => n + m.content.length, 0);
    const suggestedTypes = totalChars < 800 ? ['resumo', 'curiosidades', 'material']
      : themes.length >= 5 ? ['material', 'mapa', 'minicurso', 'trilha', 'projeto']
      : ['resumo', 'material', 'aula', 'mapa'];
    return {
      themes, phrases,
      questions: [...new Set(questions)].slice(0, 12),
      keySentences: scored.map(s => ({ text: s.text, role: s.role })),
      messageCount: messages.length,
      roles: [...new Set(messages.map(m => m.role))],
      totalChars, suggestedTypes,
      method: 'extração local determinística: frequência de termos/frases, perguntas e ' +
        'frases-chave da própria conversa. Nenhuma IA foi usada e nenhum fato novo foi inventado.',
    };
  }
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  function buildArtifact(user, body) {
    assertNoPayment(body || {});
    const type = clean(body && body.type, 30);
    if (!ARTIFACT_TYPES.includes(type))
      throw bad('Tipo de artefato: ' + ARTIFACT_TYPES.join(', ') + '.');
    const messages = sanitizeMessages(body.messages);
    const analysis = analyzeConversation(messages);
    const mainTheme = analysis.themes[0] ? analysis.themes[0].term : 'conversa';
    const title = clean(body.title, 200) ||
      cap(type) + ' sobre ' + mainTheme;
    const themeNames = analysis.themes.map(t => t.term);
    const keyTexts = analysis.keySentences.map(s => s.text);
    const sentencesFor = term => keyTexts
      .filter(t => semAcento(t).includes(term)).slice(0, 4);
    let content;
    if (type === 'resumo') {
      content = { themes: themeNames, keySentences: keyTexts, questions: analysis.questions };
    } else if (type === 'material') {
      content = { sections: themeNames.map(term => ({
        heading: cap(term), paragraphs: sentencesFor(term),
        studyPrompt: 'Explica ' + term + ' com tuas palavras e um exemplo teu.',
      })) };
    } else if (type === 'mapa') {
      const nodes = themeNames.map((term, i) => ({ id: 'tema-' + (i + 1), label: term,
        count: analysis.themes[i].count }));
      const edges = [];
      for (let i = 0; i < themeNames.length; i++)
        for (let j = i + 1; j < themeNames.length; j++) {
          const together = keyTexts.some(t => {
            const s = semAcento(t);
            return s.includes(themeNames[i]) && s.includes(themeNames[j]);
          });
          if (together) edges.push({ from: nodes[i].id, to: nodes[j].id, label: 'aparecem juntos' });
        }
      content = { nodes, edges };
    } else if (type === 'curiosidades') {
      content = {
        questions: analysis.questions,
        investigate: themeNames.map(term => 'Investigar: o que é ' + term +
          ', onde aparece no dia a dia e um exemplo conferido numa fonte confiável.'),
      };
    } else if (type === 'aula') {
      content = {
        objective: 'Entender ' + themeNames.slice(0, 3).join(', ') +
          ' a partir do que foi conversado, com exemplo próprio.',
        sections: themeNames.slice(0, 5).map(term => ({
          heading: cap(term), paragraphs: sentencesFor(term) })),
        exercises: [
          { type: 'aberta', prompt: 'Explica ' + mainTheme + ' com tuas palavras, com um exemplo da tua vida.' },
          ...analysis.questions.slice(0, 3).map(q => ({ type: 'aberta', prompt: q })),
        ],
        note: 'Material privado montado das frases da conversa. Confere fatos numa fonte ' +
          'confiável antes de ensinar pra outra pessoa.',
      };
    } else if (type === 'minicurso' || type === 'curso') {
      const chunk = type === 'curso' ? 2 : 3;
      const modules = [];
      for (let i = 0; i < themeNames.length; i += chunk) {
        const slice = themeNames.slice(i, i + chunk);
        modules.push({
          title: slice.map(cap).join(' e '),
          lessons: slice.map(term => ({
            title: cap(term),
            objective: 'Entender ' + term + ' e aplicar num exemplo próprio.',
            body: sentencesFor(term).join('\n\n'),
            exercises: [{ type: 'aberta',
              prompt: 'Explica ' + term + ' com tuas palavras e um exemplo conferido.' }],
          })),
        });
      }
      content = { modules,
        note: 'Rascunho privado a partir da conversa. Pra publicar pra comunidade, leva pro ' +
          'Estúdio de Criação, completa conteúdo, referências e licença e passa pela revisão.' };
    } else if (type === 'trilha') {
      content = { steps: themeNames.map((term, i) => ({
        order: i + 1, title: cap(term),
        meta: 'Explicar ' + term + ' com exemplo próprio sem olhar o material.',
        validation: 'texto próprio ou exercício conferido',
      })) };
    } else { /* projeto */
      content = {
        goal: 'Transformar o tema ' + mainTheme + ' em algo concreto e mostrável.',
        steps: themeNames.slice(0, 6).map((term, i) => ({
          order: i + 1, title: 'Trabalhar ' + term,
          deliverable: 'Registro do que foi feito sobre ' + term + ' (texto, foto ou arquivo).',
        })),
        questions: analysis.questions,
      };
    }
    const bodyLines = ['# ' + title, '',
      'Temas encontrados: ' + (themeNames.join(', ') || 'nenhum tema forte'),
      '', ...keyTexts.map(t => '- ' + t)];
    if (analysis.questions.length)
      bodyLines.push('', 'Perguntas da conversa:', ...analysis.questions.map(q => '- ' + q));
    const artifact = {
      id: newId(), type, title,
      themes: analysis.themes, phrases: analysis.phrases,
      content, body: bodyLines.join('\n').slice(0, 30000),
      source: { messageCount: analysis.messageCount, roles: analysis.roles,
        extractedAt: now(), storedMessages: false },
      method: analysis.method,
      private: true, free: true,
      createdAt: now(), updatedAt: now(),
    };
    const s = ensureSocial(user);
    if (s.artifacts.length >= LIMITS.artifacts)
      throw bad('Limite de artefatos salvos atingido (' + LIMITS.artifacts + '). Apaga algum antigo.');
    s.artifacts.push(artifact);
    touch(user);
    return { artifact, analysis };
  }

  /* ================= VISÃO PESSOAL + MERGE (sync site/Android) ================= */
  function publicSocial(user) {
    const s = ensureSocial(user);
    return {
      displayName: displayNameOf(user),
      chosenDisplayName: s.displayName || '',
      blocks: s.blocks.map(b => ({ userId: b.userId, author: authorOf(b.userId),
        createdAt: b.createdAt })),
      lab: s.lab.slice().sort((a, b) => b.createdAt - a.createdAt),
      labSummary: labSummary(user),
      goals: s.goals.slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map(publicGoal),
      prior: priorSummary(user),
      conversationSettings: s.conversationSettings,
      artifacts: s.artifacts.slice().sort((a, b) => b.createdAt - a.createdAt),
      deleted: s.deleted,
      updatedAt: s.updatedAt,
      limits: { ...LIMITS },
      notes: [
        'Tudo gratuito, sem pagamento e sem ranking entre pessoas.',
        'Nome de exibição é o único dado pessoal exposto; e-mail e telefone nunca aparecem.',
        'Dados globais (grupos, posts, cursos, turmas) são do servidor e não entram no sync do cliente.',
      ],
    };
  }
  const MERGE_COLLECTIONS = ['blocks', 'lab', 'goals', 'artifacts'];
  function sanitizeArtifact(raw, existing) {
    if (!isObj(raw)) return null;
    const type = ARTIFACT_TYPES.includes(clean(raw.type, 30)) ? clean(raw.type, 30) : 'resumo';
    const title = clean(raw.title, 200) || (existing ? existing.title : '');
    if (!title) return null;
    let content = isObj(raw.content) || Array.isArray(raw.content) ? raw.content
      : (existing ? existing.content : {});
    if (JSON.stringify(content).length > 200000) throw bad('Artefato grande demais pra sincronizar.');
    return {
      id: keepId(raw, existing), type, title,
      themes: Array.isArray(raw.themes) ? raw.themes.slice(0, 20) : (existing ? existing.themes : []),
      phrases: Array.isArray(raw.phrases) ? raw.phrases.slice(0, 20) : (existing ? existing.phrases : []),
      content,
      body: clean(raw.body, 30000),
      source: isObj(raw.source) ? raw.source : (existing ? existing.source : {}),
      method: clean(raw.method, 500) || (existing ? existing.method : ''),
      private: true, free: true,
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  /* Merge só do que é pessoal. Prior (corrigido no servidor), denúncias,
     grupos/posts/cursos/turmas globais nunca vêm do cliente: se vierem no
     pacote de sync, são ignorados em silêncio pra não quebrar o sync. */
  function mergeSocial(user, incomingRaw) {
    const s = ensureSocial(user);
    const incoming = isObj(incomingRaw) && isObj(incomingRaw.social)
      ? incomingRaw.social : incomingRaw;
    if (!isObj(incoming)) throw bad('social inválido: manda um objeto.');

    const tomb = new Map(s.deleted.map(t => [t.collection + ':' + t.id, t.deletedAt]));
    if (incoming.deleted !== undefined && !Array.isArray(incoming.deleted))
      throw bad('deleted precisa ser uma lista.');
    for (const t of incoming.deleted || []) {
      if (!isObj(t) || !MERGE_COLLECTIONS.includes(t.collection)) continue;
      const id = clean(t.id, 100);
      if (!ID_RE.test(id)) continue;
      const key = t.collection + ':' + id;
      const when = dateMs(t.deletedAt) || now();
      if (!tomb.has(key) || when > tomb.get(key)) tomb.set(key, when);
    }

    if (incoming.displayName !== undefined) {
      const name = clean(incoming.displayName, LIMITS.displayName);
      if (name && name.length < 2) throw bad('Nome de exibição muito curto.');
      assertNoContact({ 'nome de exibição': name });
      s.displayName = name;
    }
    if (incoming.conversationSettings !== undefined) {
      if (!isObj(incoming.conversationSettings)) throw bad('conversationSettings inválido.');
      const cs = incoming.conversationSettings;
      if (cs.suggestionsEnabled !== undefined)
        s.conversationSettings.suggestionsEnabled = cs.suggestionsEnabled === true;
      if (cs.discreet !== undefined) s.conversationSettings.discreet = cs.discreet === true;
      s.conversationSettings.updatedAt = now();
    }

    const sanitizers = {
      blocks: (raw, existing) => {
        const userId = clean(raw && raw.userId, 100);
        if (!ID_RE.test(userId) || userId === user.id) return null;
        return { id: userId, userId,
          createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
          updatedAt: dateMs(raw.updatedAt) || dateMs(raw.createdAt) || now() };
      },
      lab: (raw, existing) => { try { return sanitizeLabAttempt(raw, existing); } catch { return null; } },
      goals: (raw, existing) => { try { return sanitizeGoal(raw, existing); } catch { return null; } },
      artifacts: sanitizeArtifact,
    };
    const caps = { blocks: LIMITS.blocks, lab: LIMITS.labAttempts,
      goals: LIMITS.goals, artifacts: LIMITS.artifacts };
    for (const collection of MERGE_COLLECTIONS) {
      /* tombstone vale mesmo quando a coleção não veio neste sync */
      if (incoming[collection] !== undefined && !Array.isArray(incoming[collection]))
        throw bad(collection + ' precisa ser uma lista.');
      const keyOf = item => collection === 'blocks' ? item.userId : item.id;
      const byKey = new Map(s[collection].map(item => [keyOf(item), item]));
      for (const raw of (incoming[collection] || []).slice(0, caps[collection])) {
        if (!isObj(raw)) continue;
        const rawKey = collection === 'blocks' ? clean(raw.userId, 100) : clean(raw.id, 100);
        const existing = byKey.get(rawKey) || null;
        const item = sanitizers[collection](raw, existing);
        if (!item) continue;
        const key = keyOf(item);
        const deletedAt = tomb.get(collection + ':' + key);
        if (deletedAt && deletedAt >= (item.updatedAt || item.createdAt || 0)) continue;
        if (existing && (existing.updatedAt || 0) > (item.updatedAt || 0) &&
            collection !== 'blocks') continue; /* sync antigo não sobrescreve o novo */
        byKey.set(key, item);
      }
      let list = [...byKey.values()].filter(item => {
        const deletedAt = tomb.get(collection + ':' + keyOf(item));
        return !deletedAt || deletedAt < (item.updatedAt || item.createdAt || 0);
      });
      if (collection === 'blocks')
        list = list.map(({ id, ...rest }) => rest);
      s[collection] = list.slice(-caps[collection]);
    }
    s.deleted = [...tomb.entries()].map(([key, deletedAt]) => {
      const i = key.indexOf(':');
      return { collection: key.slice(0, i), id: key.slice(i + 1), deletedAt };
    }).slice(-1000);
    s.updatedAt = now();
    saveDb();
    return publicSocial(user);
  }

  /* ================= HTTP ================= */
  async function handle(req, res, url, user, helpers) {
    const route = url.pathname;
    if (!route.startsWith('/api/social')) return false;
    const { sendJson, readBody, rateLimited } = helpers || {};
    const send = (status, obj) => { sendJson(req, res, status, obj); return true; };
    if (!user) return send(401, { ok: false, erro: 'Entra na tua conta primeiro.' });
    ensureSocial(user);
    ensureGlobal();

    const limited = (action, limit, windowMs = 10 * 60e3) => {
      const key = 'social:' + action + ':' + user.id;
      if (typeof rateLimited === 'function') return rateLimited(key, limit, windowMs);
      const t = now();
      const arr = (internalBuckets.get(key) || []).filter(x => t - x < windowMs);
      arr.push(t); internalBuckets.set(key, arr);
      return arr.length > limit;
    };
    const checkRate = (action, limit) => {
      if (limited(action, limit))
        throw bad('Muita coisa de uma vez. Espera um pouquinho e tenta de novo.', 429);
    };
    const body = async (maxBytes = 512 * 1024) => {
      const b = await readBody(req, maxBytes);
      if (!isObj(b)) throw bad('Corpo do pedido precisa ser um objeto JSON.');
      return b;
    };
    const rest = route.split('/').filter(Boolean).slice(2)
      .map(seg => { try { return decodeURIComponent(seg); } catch { return seg; } });
    const method = req.method;
    const assertStepCompletion = step => {
      if (step.status === 'concluida' && step.validation.type !== 'manual' && !step.evidence)
        throw bad('Esta etapa pede validação (' + step.validation.type +
          '): registra a evidência antes de concluir.', 422);
    };

    try {
      /* ---- visão geral / sync pessoal ---- */
      if (rest.length === 0 && method === 'GET') {
        const g = ensureGlobal();
        return send(200, { ok: true, social: publicSocial(user),
          counts: {
            groupsMine: g.groups.filter(x => x.status !== 'removido' && isMember(x, user.id)).length,
            groupsVisible: g.groups.filter(x => canSeeGroup(user, x)).length,
            publishedCourses: g.courses.filter(c => c.status === 'publicado' &&
              !blockedEither(user, c.authorId)).length,
            classesTeaching: g.classes.filter(c => c.status !== 'removida' && isTeacher(c, user.id)).length,
            classesEnrolled: g.classes.filter(c => c.status !== 'removida' &&
              isClassMember(c, user.id) && !blockedEither(user, c.teacherId)).length,
            moderationQueue: moderationQueue(user).length,
          },
          limits: { ...LIMITS } });
      }
      if (rest.length === 0 && method === 'PUT') {
        checkRate('merge', 120);
        return send(200, { ok: true, social: mergeSocial(user, await body(2 * 1024 * 1024)) });
      }

      /* ---- perfil / bloqueio ---- */
      if (rest[0] === 'profile' && rest.length === 1 && method === 'GET')
        return send(200, { ok: true, displayName: displayNameOf(user),
          chosenDisplayName: ensureSocial(user).displayName || '',
          note: 'Só o nome de exibição aparece pra outras pessoas. E-mail e telefone nunca.' });
      if (rest[0] === 'profile' && rest.length === 1 && method === 'PUT') {
        checkRate('profile', 30);
        const b = await body();
        assertNoPayment(b);
        const name = clean(b.displayName, LIMITS.displayName);
        if (name && name.length < 2) throw bad('Nome de exibição muito curto (mínimo 2 caracteres).');
        assertNoContact({ 'nome de exibição': name });
        ensureSocial(user).displayName = name;
        touch(user);
        return send(200, { ok: true, displayName: displayNameOf(user), chosenDisplayName: name });
      }
      if (rest[0] === 'blocks' && rest.length === 1 && method === 'GET')
        return send(200, { ok: true, blocks: publicSocial(user).blocks });
      if (rest[0] === 'blocks' && rest.length === 1 && method === 'POST') {
        checkRate('blocks', 30);
        const b = await body();
        const targetId = clean(b.userId, 100);
        if (!targetId || targetId === user.id) throw bad('Não dá pra bloquear a si mesmo.');
        if (allUsers().length && !findUser(targetId)) throw notFound('Pessoa não encontrada.');
        const s = ensureSocial(user);
        if (!s.blocks.some(x => x.userId === targetId)) {
          if (s.blocks.length >= LIMITS.blocks) throw bad('Limite de bloqueios atingido.');
          s.blocks.push({ userId: targetId, createdAt: now() });
          touch(user);
        }
        return send(201, { ok: true, blocks: publicSocial(user).blocks,
          note: 'Bloqueio feito sem avisar a pessoa: vocês não veem nem interagem com o conteúdo um do outro.' });
      }
      if (rest[0] === 'blocks' && rest.length === 2 && method === 'DELETE') {
        const s = ensureSocial(user);
        s.blocks = s.blocks.filter(x => x.userId !== rest[1]);
        s.deleted.push({ collection: 'blocks', id: rest[1], deletedAt: now() });
        touch(user);
        return send(200, { ok: true, blocks: publicSocial(user).blocks });
      }

      /* ---- grupos ---- */
      if (rest[0] === 'groups' && rest.length === 1 && method === 'GET') {
        const q = semAcento(url.searchParams.get('q') || '');
        const mine = url.searchParams.get('mine') === '1';
        let list = ensureGlobal().groups
          .filter(g => canSeeGroup(user, g))
          .filter(g => !mine || isMember(g, user.id))
          .filter(g => !q || semAcento(g.name + ' ' + g.topic + ' ' + g.description).includes(q))
          .sort((a, b) => b.createdAt - a.createdAt);
        const page = paginate(list, url);
        return send(200, { ok: true, groups: page.items.map(g => publicGroup(user, g)),
          total: page.total, limit: page.limit, offset: page.offset,
          note: 'Ordem cronológica, sem ranking. Grupo de membros só aparece pra membros.' });
      }
      if (rest[0] === 'groups' && rest.length === 1 && method === 'POST') {
        checkRate('group-create', 10);
        const group = createGroup(user, await body());
        return send(201, { ok: true, group: publicGroup(user, group) });
      }
      if (rest[0] === 'groups' && rest.length === 2 && method === 'GET') {
        const group = requireGroup(user, rest[1]);
        return send(200, { ok: true, group: publicGroup(user, group) });
      }
      if (rest[0] === 'groups' && rest.length === 2 && method === 'PUT') {
        checkRate('group-edit', 60);
        const group = requireGroup(user, rest[1], { member: true });
        if (!isModerator(group, user.id)) throw forbidden('Só dono/moderação edita o grupo.');
        const b = await body();
        if (b.privacy !== undefined && clean(b.privacy, 20) !== group.privacy &&
            group.ownerId !== user.id)
          throw forbidden('Só o dono muda a privacidade do grupo.');
        Object.assign(group, sanitizeGroupInput(b, group));
        group.updatedAt = now();
        touch(user);
        return send(200, { ok: true, group: publicGroup(user, group) });
      }
      if (rest[0] === 'groups' && rest.length === 2 && method === 'DELETE') {
        const group = groupById(rest[1]);
        if (!group || group.status === 'removido') throw notFound('Grupo não encontrado.');
        if (group.ownerId !== user.id) throw forbidden('Só o dono remove o grupo. Pra sair, usa sair do grupo.');
        group.status = 'removido';
        group.updatedAt = now();
        for (const p of ensureGlobal().posts)
          if (p.groupId === group.id && p.status !== 'removido') p.status = 'removido';
        resolveOpenReports('group', group.id, 'grupo-removido-pelo-dono', user.id);
        touch(user);
        return send(200, { ok: true, removed: group.id });
      }
      if (rest[0] === 'groups' && rest.length === 3 && rest[2] === 'join' && method === 'POST') {
        checkRate('group-join', 30);
        const group = joinGroup(user, rest[1]);
        return send(200, { ok: true, group: publicGroup(user, group) });
      }
      if (rest[0] === 'groups' && rest.length === 3 && rest[2] === 'leave' && method === 'POST') {
        checkRate('group-join', 30);
        const group = leaveGroup(user, rest[1]);
        return send(200, { ok: true, left: rest[1],
          groupStatus: group.status,
          note: group.status === 'removido' ? 'Grupo ficou vazio e deixou de existir.'
            : 'Tu saiu do grupo.' });
      }
      if (rest[0] === 'groups' && rest.length === 3 && rest[2] === 'moderators' && method === 'POST') {
        checkRate('group-moderators', 30);
        const group = groupById(rest[1]);
        if (!group || group.status === 'removido') throw notFound('Grupo não encontrado.');
        if (group.ownerId !== user.id) throw forbidden('Só o dono nomeia/remove moderação.');
        const b = await body();
        const targetId = clean(b.userId, 100);
        const action = clean(b.action, 20) || 'add';
        if (!isMember(group, targetId)) throw bad('Moderação precisa ser membro do grupo primeiro.');
        if (action === 'add') {
          if (!group.moderatorIds.includes(targetId)) group.moderatorIds.push(targetId);
        } else if (action === 'remove') {
          if (targetId === group.ownerId) throw bad('O dono continua na moderação do próprio grupo.');
          group.moderatorIds = group.moderatorIds.filter(m => m !== targetId);
        } else throw bad('action é add ou remove.');
        group.updatedAt = now();
        touch(user);
        return send(200, { ok: true, group: publicGroup(user, group) });
      }
      if (rest[0] === 'groups' && rest.length === 4 && rest[2] === 'members' && method === 'DELETE') {
        const group = groupById(rest[1]);
        if (!group || group.status === 'removido') throw notFound('Grupo não encontrado.');
        if (!isModerator(group, user.id)) throw forbidden('Só dono/moderação remove membro.');
        const targetId = rest[3];
        if (targetId === group.ownerId) throw bad('O dono não pode ser removido do próprio grupo.');
        if (group.moderatorIds.includes(targetId) && group.ownerId !== user.id)
          throw forbidden('Só o dono remove quem está na moderação.');
        group.memberIds = group.memberIds.filter(m => m !== targetId);
        group.moderatorIds = group.moderatorIds.filter(m => m !== targetId);
        group.updatedAt = now();
        touch(user);
        return send(200, { ok: true, group: publicGroup(user, group) });
      }

      /* ---- posts e comentários ---- */
      if (rest[0] === 'groups' && rest.length === 3 && rest[2] === 'posts' && method === 'GET') {
        const group = requireGroup(user, rest[1]);
        const page = paginate(visiblePosts(user, group), url);
        return send(200, { ok: true, group: publicGroup(user, group),
          posts: page.items.map(p => publicPost(user, p)),
          total: page.total, limit: page.limit, offset: page.offset });
      }
      if (rest[0] === 'groups' && rest.length === 3 && rest[2] === 'posts' && method === 'POST') {
        checkRate('posts', 30);
        const group = requireGroup(user, rest[1], { member: true });
        if (group.status === 'oculto' && !isModerator(group, user.id))
          throw forbidden('Grupo oculto enquanto a moderação revisa denúncias: postagem pausada.');
        const data = sanitizePostInput(await body(), null);
        const post = { id: newId(), groupId: group.id, authorId: user.id, ...data,
          status: 'publicado', hiddenReason: '', editedAt: null,
          createdAt: now(), updatedAt: now() };
        ensureGlobal().posts.push(post);
        touch(user);
        return send(201, { ok: true, post: publicPost(user, post) });
      }
      if (rest[0] === 'posts' && rest.length === 2 && method === 'GET') {
        const { post } = requirePostVisible(user, rest[1]);
        return send(200, { ok: true, post: publicPost(user, post) });
      }
      if (rest[0] === 'posts' && rest.length === 2 && method === 'PUT') {
        checkRate('posts', 30);
        const post = postById(rest[1]);
        if (!post || post.status === 'removido') throw notFound('Post não encontrado.');
        if (post.authorId !== user.id) throw forbidden('Só quem escreveu edita o post.');
        Object.assign(post, sanitizePostInput(await body(), post));
        post.editedAt = now(); post.updatedAt = now();
        touch(user);
        return send(200, { ok: true, post: publicPost(user, post),
          note: post.status === 'oculto'
            ? 'Post continua oculto até a moderação revisar as denúncias.' : undefined });
      }
      if (rest[0] === 'posts' && rest.length === 2 && method === 'DELETE') {
        const post = postById(rest[1]);
        if (!post || post.status === 'removido') throw notFound('Post não encontrado.');
        const group = groupById(post.groupId);
        if (post.authorId !== user.id && !(group && isModerator(group, user.id)))
          throw forbidden('Só o autor ou a moderação do grupo remove o post.');
        post.status = 'removido'; post.updatedAt = now();
        for (const c of ensureGlobal().comments)
          if (c.postId === post.id && c.status !== 'removido') c.status = 'removido';
        resolveOpenReports('post', post.id, 'removido', user.id);
        touch(user);
        return send(200, { ok: true, removed: post.id });
      }
      if (rest[0] === 'posts' && rest.length === 3 && rest[2] === 'comments' && method === 'GET') {
        const { post, group } = requirePostVisible(user, rest[1]);
        const page = paginate(visibleComments(user, post, group), url);
        return send(200, { ok: true, post: publicPost(user, post),
          comments: page.items.map(c => publicComment(user, c)),
          total: page.total, limit: page.limit, offset: page.offset });
      }
      if (rest[0] === 'posts' && rest.length === 3 && rest[2] === 'comments' && method === 'POST') {
        checkRate('comments', 60);
        const { post, group } = requirePostVisible(user, rest[1]);
        if (!isMember(group, user.id))
          throw forbidden('Só membros comentam. Entra no grupo primeiro.');
        if (post.status !== 'publicado')
          throw forbidden('Este post está oculto pra revisão; comentários pausados.');
        const b = await body();
        assertNoPayment(b);
        const text = clean(b.body, LIMITS.commentBody);
        if (text.length < 1) throw bad('Escreve o comentário.');
        assertNoContact({ 'comentário': text });
        const comment = { id: newId(), postId: post.id, authorId: user.id, body: text,
          status: 'publicado', hiddenReason: '', editedAt: null,
          createdAt: now(), updatedAt: now() };
        ensureGlobal().comments.push(comment);
        touch(user);
        return send(201, { ok: true, comment: publicComment(user, comment) });
      }
      if (rest[0] === 'comments' && rest.length === 2 && method === 'PUT') {
        checkRate('comments', 60);
        const comment = commentById(rest[1]);
        if (!comment || comment.status === 'removido') throw notFound('Comentário não encontrado.');
        if (comment.authorId !== user.id) throw forbidden('Só quem escreveu edita o comentário.');
        const b = await body();
        assertNoPayment(b);
        const text = clean(b.body, LIMITS.commentBody);
        if (!text) throw bad('Escreve o comentário.');
        assertNoContact({ 'comentário': text });
        comment.body = text; comment.editedAt = now(); comment.updatedAt = now();
        touch(user);
        return send(200, { ok: true, comment: publicComment(user, comment) });
      }
      if (rest[0] === 'comments' && rest.length === 2 && method === 'DELETE') {
        const comment = commentById(rest[1]);
        if (!comment || comment.status === 'removido') throw notFound('Comentário não encontrado.');
        const post = postById(comment.postId);
        const group = post ? groupById(post.groupId) : null;
        if (comment.authorId !== user.id && !(group && isModerator(group, user.id)))
          throw forbidden('Só o autor ou a moderação do grupo remove o comentário.');
        comment.status = 'removido'; comment.updatedAt = now();
        resolveOpenReports('comment', comment.id, 'removido', user.id);
        touch(user);
        return send(200, { ok: true, removed: comment.id });
      }

      /* ---- denúncias / moderação ---- */
      if (rest[0] === 'reports' && rest.length === 1 && method === 'POST') {
        checkRate('reports', 20);
        const { report, hidden, distinctReporters } = createReport(user, await body());
        return send(201, { ok: true,
          report: { id: report.id, targetType: report.targetType, targetId: report.targetId,
            reason: report.reason, status: report.status, createdAt: report.createdAt },
          hidden, distinctReporters,
          note: 'Denúncia registrada na fila da moderação, sem mostrar teu nome pra quem foi denunciado. ' +
            'Com ' + LIMITS.reportHideThreshold + ' denunciantes distintos o conteúdo oculta até a revisão.' });
      }
      if (rest[0] === 'moderation' && rest[1] === 'reports' && rest.length === 2 && method === 'GET')
        return send(200, { ok: true, reports: moderationQueue(user),
          note: 'Fila só da moderação. Autor não mantém o próprio conteúdo denunciado.' });
      if (rest[0] === 'moderation' && rest[1] === 'reports' && rest.length === 3 && method === 'POST') {
        checkRate('moderation', 60);
        const b = await body();
        const { report, targetStatus } = moderateReport(user, rest[2], clean(b.action, 20));
        return send(200, { ok: true, report: { id: report.id, status: report.status,
          resolution: report.resolution }, targetStatus,
          reports: moderationQueue(user) });
      }

      /* ---- Estúdio de Criação ---- */
      if (rest[0] === 'studio' && rest[1] === 'published' && rest.length === 2 && method === 'GET') {
        const q = semAcento(url.searchParams.get('q') || '');
        const area = semAcento(url.searchParams.get('area') || '');
        const list = ensureGlobal().courses
          .filter(c => c.status === 'publicado' && !blockedEither(user, c.authorId))
          .filter(c => !area || semAcento(c.area).includes(area))
          .filter(c => !q || semAcento(c.title + ' ' + c.area + ' ' + c.description).includes(q))
          .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));
        const page = paginate(list, url);
        return send(200, { ok: true, courses: page.items.map(c => publicCourseSummary(user, c)),
          total: page.total, limit: page.limit, offset: page.offset,
          note: 'Cursos gratuitos da comunidade, aprovados na validação editorial automática. Sem ranking.' });
      }
      if (rest[0] === 'studio' && rest[1] === 'published' && rest.length === 3 && method === 'GET') {
        const course = courseById(rest[2]);
        if (!course || course.status !== 'publicado' || blockedEither(user, course.authorId))
          throw notFound('Curso publicado não encontrado.');
        return send(200, { ok: true, course: publicCourseSummary(user, course) });
      }
      if (rest[0] === 'studio' && rest[1] === 'published' && rest.length === 5 &&
          rest[3] === 'lessons' && method === 'GET') {
        const course = courseById(rest[2]);
        if (!course || course.status !== 'publicado' || blockedEither(user, course.authorId))
          throw notFound('Curso publicado não encontrado.');
        const lesson = course.modules.flatMap(m => m.lessons).find(l => l.id === rest[4]);
        if (!lesson) throw notFound('Aula não encontrada neste curso.');
        return send(200, { ok: true, lesson: publicLessonView(course, lesson) });
      }
      if (rest[0] === 'studio' && rest[1] === 'published' && rest.length === 4 &&
          rest[3] === 'report' && method === 'POST') {
        checkRate('reports', 20);
        const b = await body();
        const { report, hidden, distinctReporters } = createReport(user,
          { ...b, targetType: 'course', targetId: rest[2] });
        return send(201, { ok: true, report: { id: report.id, status: report.status },
          hidden, distinctReporters });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 2 && method === 'GET') {
        const list = ensureGlobal().courses
          .filter(c => c.authorId === user.id && c.status !== 'removido')
          .sort((a, b) => b.updatedAt - a.updatedAt);
        return send(200, { ok: true, courses: list.map(c => ({
          ...publicCourseSummary(user, c),
          review: c.review ? { approved: c.review.approved, checkedAt: c.review.checkedAt,
            submittedAt: c.review.submittedAt, errors: c.review.errors } : null,
        })) });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 2 && method === 'POST') {
        checkRate('studio-write', 60);
        const course = createStudioCourse(user, await body(2 * 1024 * 1024));
        return send(201, { ok: true, course: ownCourseView(user, course),
          note: 'Rascunho salvo. Pra publicar: completa referências + licença e envia pra revisão.' });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 3 && method === 'GET')
        return send(200, { ok: true, course: ownCourseView(user, requireOwnCourse(user, rest[2])) });
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 3 && method === 'PUT') {
        checkRate('studio-write', 60);
        const { course, unpublished } = updateStudioCourse(user, rest[2], await body(2 * 1024 * 1024));
        return send(200, { ok: true, course: ownCourseView(user, course),
          note: unpublished
            ? 'Curso editado saiu do ar e voltou pra rascunho: envia pra revisão pra publicar de novo.'
            : 'Rascunho atualizado; revisão anterior foi invalidada.' });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 3 && method === 'DELETE') {
        const course = requireOwnCourse(user, rest[2]);
        course.status = 'removido'; course.updatedAt = now();
        resolveOpenReports('course', course.id, 'curso-removido-pelo-autor', user.id);
        touch(user);
        return send(200, { ok: true, removed: course.id });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 4 &&
          rest[3] === 'submit' && method === 'POST') {
        checkRate('studio-submit', 20);
        const course = submitStudioCourse(user, rest[2]);
        return send(200, { ok: true, course: ownCourseView(user, course),
          review: course.review,
          note: course.review.approved
            ? 'Revisão aprovou todos os critérios. Agora publica quando quiser.'
            : 'Revisão reprovou: corrige os critérios marcados e envia de novo. Nada foi publicado.' });
      }
      if (rest[0] === 'studio' && rest[1] === 'courses' && rest.length === 4 &&
          rest[3] === 'publish' && method === 'POST') {
        checkRate('studio-submit', 20);
        const course = publishStudioCourse(user, rest[2]);
        return send(200, { ok: true, course: publicCourseSummary(user, course),
          note: 'Curso publicado gratuitamente pra comunidade.' });
      }

      /* ---- turmas (professor) ---- */
      if (rest[0] === 'classes' && rest.length === 1 && method === 'GET') {
        const g = ensureGlobal();
        return send(200, { ok: true,
          teaching: g.classes.filter(c => c.status !== 'removida' && isTeacher(c, user.id))
            .sort((a, b) => b.createdAt - a.createdAt).map(c => publicClass(user, c)),
          enrolled: g.classes.filter(c => c.status !== 'removida' && isClassMember(c, user.id) &&
            !blockedEither(user, c.teacherId))
            .sort((a, b) => b.createdAt - a.createdAt).map(c => publicClass(user, c)),
          note: 'Turmas gratuitas. Código de entrada só o professor vê.' });
      }
      if (rest[0] === 'classes' && rest.length === 1 && method === 'POST') {
        checkRate('class-create', 10);
        const cls = createClass(user, await body());
        return send(201, { ok: true, class: publicClass(user, cls, { detail: true }),
          note: 'Compartilha o código com a turma pra entrarem. Código novo invalida o antigo.' });
      }
      if (rest[0] === 'classes' && rest.length === 2 && rest[1] === 'join' && method === 'POST') {
        checkRate('class-join', 20);
        const cls = joinClass(user, await body());
        return send(200, { ok: true, class: publicClass(user, cls, { detail: true }) });
      }
      if (rest[0] === 'classes' && rest.length === 2 && method === 'GET') {
        const cls = requireClassAccess(user, rest[1]);
        if (!isTeacher(cls, user.id) && blockedEither(user, cls.teacherId))
          throw notFound('Turma não encontrada.');
        return send(200, { ok: true, class: publicClass(user, cls, { detail: true }) });
      }
      if (rest[0] === 'classes' && rest.length === 2 && method === 'PUT') {
        checkRate('class-edit', 60);
        const cls = requireTeacher(user, rest[1]);
        Object.assign(cls, sanitizeClassInput(await body(), cls));
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, class: publicClass(user, cls, { detail: true }) });
      }
      if (rest[0] === 'classes' && rest.length === 2 && method === 'DELETE') {
        const cls = requireTeacher(user, rest[1]);
        cls.status = 'removida'; cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, removed: cls.id,
          note: 'Turma removida: alunos perdem o acesso e o código deixa de funcionar.' });
      }
      if (rest[0] === 'classes' && rest.length === 3 && rest[2] === 'leave' && method === 'POST') {
        const cls = requireClassAccess(user, rest[1]);
        if (isTeacher(cls, user.id))
          throw forbidden('Professor não sai da própria turma: encerra ou remove a turma.');
        cls.memberIds = cls.memberIds.filter(m => m !== user.id);
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, left: cls.id });
      }
      if (rest[0] === 'classes' && rest.length === 3 && rest[2] === 'code' && method === 'POST') {
        checkRate('class-code', 20);
        const cls = requireTeacher(user, rest[1]);
        cls.code = newClassCode();
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, code: cls.code,
          note: 'Código novo gerado; o antigo não entra mais.' });
      }
      if (rest[0] === 'classes' && rest.length === 4 && rest[2] === 'members' && method === 'DELETE') {
        const cls = requireTeacher(user, rest[1]);
        cls.memberIds = cls.memberIds.filter(m => m !== rest[3]);
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, class: publicClass(user, cls, { detail: true }),
          note: 'Aluno removido perde o acesso; entregas já feitas ficam no registro do professor.' });
      }
      if (rest[0] === 'classes' && rest.length === 3 && rest[2] === 'assignments' && method === 'POST') {
        checkRate('class-assignment', 60);
        const cls = requireTeacher(user, rest[1]);
        const assignment = { id: newId(), ...sanitizeAssignmentInput(await body(), null),
          status: 'ativa', createdAt: now(), updatedAt: now() };
        cls.assignments.push(assignment);
        cls.updatedAt = now();
        touch(user);
        return send(201, { ok: true, assignment: publicAssignment(cls, assignment, user),
          class: publicClass(user, cls, { detail: true }) });
      }
      if (rest[0] === 'classes' && rest.length === 4 && rest[2] === 'assignments' &&
          (method === 'PUT' || method === 'DELETE')) {
        const cls = requireTeacher(user, rest[1]);
        const assignment = cls.assignments.find(a => a.id === rest[3] && a.status !== 'removida');
        if (!assignment) throw notFound('Atividade não encontrada nesta turma.');
        if (method === 'DELETE') {
          assignment.status = 'removida';
          cls.submissions = cls.submissions.filter(s => s.assignmentId !== assignment.id);
        } else {
          checkRate('class-assignment', 60);
          Object.assign(assignment, sanitizeAssignmentInput(await body(), assignment));
          assignment.updatedAt = now();
        }
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, class: publicClass(user, cls, { detail: true }) });
      }
      if (rest[0] === 'classes' && rest.length === 5 && rest[2] === 'assignments' &&
          rest[4] === 'submissions' && method === 'GET') {
        const cls = requireClassAccess(user, rest[1]);
        if (!isTeacher(cls, user.id) && blockedEither(user, cls.teacherId))
          throw notFound('Turma não encontrada.');
        const assignment = cls.assignments.find(a => a.id === rest[3] && a.status !== 'removida');
        if (!assignment) throw notFound('Atividade não encontrada nesta turma.');
        const list = cls.submissions
          .filter(s => s.assignmentId === assignment.id)
          .filter(s => isTeacher(cls, user.id)
            ? !blockedEither(user, s.studentId)
            : s.studentId === user.id)
          .sort((a, b) => a.submittedAt - b.submittedAt);
        return send(200, { ok: true, assignment: publicAssignment(cls, assignment, user),
          submissions: list.map(s => publicSubmission(s, user)) });
      }
      if (rest[0] === 'classes' && rest.length === 5 && rest[2] === 'assignments' &&
          rest[4] === 'submissions' && method === 'POST') {
        checkRate('class-submission', 60);
        const cls = requireClassAccess(user, rest[1]);
        if (isTeacher(cls, user.id))
          throw forbidden('Professor não entrega atividade na própria turma.');
        if (blockedEither(user, cls.teacherId)) throw notFound('Turma não encontrada.');
        if (cls.status !== 'ativa') throw forbidden('Turma encerrada: entregas fechadas.');
        const assignment = cls.assignments.find(a => a.id === rest[3] && a.status !== 'removida');
        if (!assignment) throw notFound('Atividade não encontrada nesta turma.');
        const b = await body();
        assertNoPayment(b);
        const text = clean(b.text, LIMITS.submissionText);
        const link = clean(b.link, 600);
        if (!text && !link) throw bad('Entrega precisa de texto ou link do trabalho.');
        if (link && !/^https?:\/\/[^\s]+$/i.test(link)) throw bad('Link da entrega precisa começar com http ou https.');
        assertNoContact({ 'entrega': text });
        const existing = cls.submissions.find(s => s.assignmentId === assignment.id &&
          s.studentId === user.id);
        const late = Boolean(assignment.dueAt && now() > assignment.dueAt);
        let submission;
        if (existing) {
          existing.text = text; existing.link = link || null;
          existing.late = late; existing.updatedAt = now();
          existing.status = 'entregue'; /* reentrega zera avaliação anterior */
          existing.feedback = ''; existing.grade = null;
          existing.gradedBy = null; existing.gradedAt = null;
          submission = existing;
        } else {
          submission = { id: newId(), assignmentId: assignment.id, studentId: user.id,
            text, link: link || null, status: 'entregue', late,
            feedback: '', grade: null, gradedBy: null, gradedAt: null,
            submittedAt: now(), updatedAt: now() };
          cls.submissions.push(submission);
        }
        cls.updatedAt = now();
        touch(user);
        return send(existing ? 200 : 201, { ok: true, submission: publicSubmission(submission, user),
          note: late ? 'Entrega registrada como atrasada (depois do prazo), mas registrada.' : undefined });
      }
      if (rest[0] === 'classes' && rest.length === 5 && rest[2] === 'submissions' &&
          rest[4] === 'feedback' && method === 'PUT') {
        checkRate('class-feedback', 60);
        const cls = requireTeacher(user, rest[1]);
        const submission = cls.submissions.find(s => s.id === rest[3]);
        if (!submission) throw notFound('Entrega não encontrada nesta turma.');
        if (blockedEither(user, submission.studentId))
          throw forbidden('Bloqueio ativo com este aluno: desfaz o bloqueio pra avaliar a entrega.');
        const assignment = cls.assignments.find(a => a.id === submission.assignmentId);
        const b = await body();
        assertNoPayment(b);
        const feedback = clean(b.feedback, LIMITS.feedback);
        if (feedback.length < 2) throw bad('Escreve o feedback pro aluno (nota sozinha não ensina).');
        assertNoContact({ 'feedback': feedback });
        if (b.grade === undefined || b.grade === null || !Number.isFinite(Number(b.grade)))
          throw bad('Manda a nota (grade) junto com o feedback.');
        const maxScore = assignment ? assignment.maxScore : 100;
        const grade = Number(b.grade);
        if (grade < 0 || grade > maxScore)
          throw bad('Nota precisa ficar entre 0 e ' + maxScore + ' nesta atividade.');
        submission.feedback = feedback;
        submission.grade = Math.round(grade * 100) / 100;
        submission.status = 'avaliada';
        submission.gradedBy = user.id;
        submission.gradedAt = now();
        submission.updatedAt = now();
        cls.updatedAt = now();
        touch(user);
        return send(200, { ok: true, submission: publicSubmission(submission, user) });
      }

      /* ---- laboratório ---- */
      if (rest[0] === 'lab' && rest[1] === 'summary' && rest.length === 2 && method === 'GET')
        return send(200, { ok: true, summary: labSummary(user) });
      if (rest[0] === 'lab' && rest[1] === 'attempts' && rest.length === 2 && method === 'GET') {
        const area = semAcento(url.searchParams.get('area') || '');
        const tool = semAcento(url.searchParams.get('tool') || '');
        const list = ensureSocial(user).lab
          .filter(a => !area || semAcento(a.area).includes(area))
          .filter(a => !tool || semAcento(a.tool).includes(tool))
          .sort((a, b) => b.createdAt - a.createdAt);
        const page = paginate(list, url);
        return send(200, { ok: true, attempts: page.items, total: page.total,
          limit: page.limit, offset: page.offset, summary: labSummary(user) });
      }
      if (rest[0] === 'lab' && rest[1] === 'attempts' && rest.length === 2 && method === 'POST') {
        checkRate('lab', 120);
        const s = ensureSocial(user);
        if (s.lab.length >= LIMITS.labAttempts)
          throw bad('Limite de tentativas salvas atingido (' + LIMITS.labAttempts + ').');
        const attempt = sanitizeLabAttempt(await body(), null);
        s.lab.push(attempt);
        touch(user);
        return send(201, { ok: true, attempt, summary: labSummary(user),
          note: 'Tentativa salva como evidência de prática nesta área.' });
      }
      if (rest[0] === 'lab' && rest[1] === 'attempts' && rest.length === 3 && method === 'DELETE') {
        const s = ensureSocial(user);
        const before = s.lab.length;
        s.lab = s.lab.filter(a => a.id !== rest[2]);
        if (s.lab.length === before) throw notFound('Tentativa não encontrada nesta conta.');
        s.deleted.push({ collection: 'lab', id: rest[2], deletedAt: now() });
        touch(user);
        return send(200, { ok: true, removed: rest[2], summary: labSummary(user) });
      }

      /* ---- objetivos ---- */
      if (rest[0] === 'goals' && rest.length === 1 && method === 'GET')
        return send(200, { ok: true, goals: publicSocial(user).goals });
      if (rest[0] === 'goals' && rest.length === 1 && method === 'POST') {
        checkRate('goals', 120);
        const s = ensureSocial(user);
        if (s.goals.length >= LIMITS.goals) throw bad('Limite de objetivos atingido (' + LIMITS.goals + ').');
        const goal = sanitizeGoal(await body(), null);
        goal.steps.forEach(assertStepCompletion);
        goal.order = s.goals.length;
        s.goals.push(goal);
        touch(user);
        return send(201, { ok: true, goal: publicGoal(goal) });
      }
      if (rest[0] === 'goals' && rest.length === 2 && rest[1] === 'reorder' && method === 'PUT') {
        checkRate('goals', 120);
        const b = await body();
        const s = ensureSocial(user);
        const ids = Array.isArray(b.goalIds) ? b.goalIds.map(x => clean(x, 100)) : [];
        if (ids.length !== s.goals.length || new Set(ids).size !== ids.length ||
            !ids.every(id => s.goals.some(g => g.id === id)))
          throw bad('goalIds precisa listar todos os objetivos, uma vez cada, na nova ordem.');
        ids.forEach((id, i) => { s.goals.find(g => g.id === id).order = i; });
        touch(user);
        return send(200, { ok: true, goals: publicSocial(user).goals });
      }
      if (rest[0] === 'goals' && rest.length === 2 && method === 'GET')
        return send(200, { ok: true, goal: publicGoal(requireGoal(user, rest[1])) });
      if (rest[0] === 'goals' && rest.length === 2 && method === 'PUT') {
        checkRate('goals', 120);
        const existing = requireGoal(user, rest[1]);
        const goal = sanitizeGoal(await body(), existing);
        goal.steps.forEach(assertStepCompletion);
        const s = ensureSocial(user);
        s.goals[s.goals.indexOf(existing)] = goal;
        touch(user);
        return send(200, { ok: true, goal: publicGoal(goal) });
      }
      if (rest[0] === 'goals' && rest.length === 2 && method === 'DELETE') {
        const s = ensureSocial(user);
        requireGoal(user, rest[1]);
        s.goals = s.goals.filter(g => g.id !== rest[1]);
        s.deleted.push({ collection: 'goals', id: rest[1], deletedAt: now() });
        touch(user);
        return send(200, { ok: true, removed: rest[1] });
      }
      if (rest[0] === 'goals' && rest.length === 3 && rest[2] === 'steps' && method === 'POST') {
        checkRate('goals', 120);
        const goal = requireGoal(user, rest[1]);
        if (goal.steps.length >= LIMITS.stepsPerGoal)
          throw bad('Limite de etapas por objetivo atingido (' + LIMITS.stepsPerGoal + ').');
        const step = sanitizeStep(await body(), null, goal.steps.length);
        if (!step) throw bad('Etapa precisa de título.');
        assertStepCompletion(step);
        goal.steps.push(step);
        return send(201, { ok: true, goal: refreshGoal(user, goal), step });
      }
      if (rest[0] === 'goals' && rest.length === 3 && rest[2] === 'reorder' && method === 'POST') {
        checkRate('goals', 120);
        const goal = requireGoal(user, rest[1]);
        const b = await body();
        const ids = Array.isArray(b.stepIds) ? b.stepIds.map(x => clean(x, 100)) : [];
        if (ids.length !== goal.steps.length || new Set(ids).size !== ids.length ||
            !ids.every(id => goal.steps.some(s => s.id === id)))
          throw bad('stepIds precisa listar todas as etapas, uma vez cada, na nova ordem.');
        goal.steps = ids.map((id, i) => ({ ...goal.steps.find(s => s.id === id), order: i }));
        return send(200, { ok: true, goal: refreshGoal(user, goal) });
      }
      if (rest[0] === 'goals' && rest.length === 4 && rest[2] === 'steps' && method === 'PUT') {
        checkRate('goals', 120);
        const goal = requireGoal(user, rest[1]);
        const index = goal.steps.findIndex(s => s.id === rest[3]);
        if (index < 0) throw notFound('Etapa não encontrada neste objetivo.');
        const step = sanitizeStep({ ...goal.steps[index], ...(await body()) },
          goal.steps[index], index);
        if (!step) throw bad('Etapa precisa de título.');
        step.order = index;
        assertStepCompletion(step);
        goal.steps[index] = step;
        return send(200, { ok: true, goal: refreshGoal(user, goal), step });
      }
      if (rest[0] === 'goals' && rest.length === 4 && rest[2] === 'steps' && method === 'DELETE') {
        const goal = requireGoal(user, rest[1]);
        const before = goal.steps.length;
        goal.steps = goal.steps.filter(s => s.id !== rest[3])
          .map((s, i) => ({ ...s, order: i }));
        if (goal.steps.length === before) throw notFound('Etapa não encontrada neste objetivo.');
        return send(200, { ok: true, goal: refreshGoal(user, goal) });
      }

      /* ---- conhecimento prévio ---- */
      if (rest[0] === 'prior' && rest.length === 1 && method === 'GET')
        return send(200, { ok: true, prior: priorSummary(user) });
      if (rest[0] === 'prior' && rest[1] === 'diagnostic' && rest[2] === 'start' &&
          rest.length === 3 && method === 'POST') {
        checkRate('prior', 20);
        const { attempt, course } = startPriorDiagnostic(user, await body());
        return send(201, { ok: true, diagnostic: {
            id: attempt.id, courseId: course.id, courseTitle: course.title,
            lessonIds: attempt.lessonIds, status: attempt.status,
            questions: priorQuestions(course, attempt),
          },
          note: 'Perguntas reais das aulas, sem gabarito e sem dica. ' +
            'Aula com 70+ vira aproveitamento; certificado não sai daqui.' });
      }
      if (rest[0] === 'prior' && rest[1] === 'diagnostic' && rest.length === 4 &&
          rest[3] === 'answers' && method === 'POST') {
        checkRate('prior', 20);
        const { attempt, report } = gradePriorDiagnostic(user, rest[2], await body());
        return send(200, { ok: true, diagnostic: { id: attempt.id, status: attempt.status },
          report, prior: priorSummary(user) });
      }
      if (rest[0] === 'prior' && rest[1] === 'diagnostic' && rest.length === 3 && method === 'DELETE') {
        const s = ensureSocial(user);
        const before = s.prior.attempts.length;
        s.prior.attempts = s.prior.attempts.filter(a => a.id !== rest[2]);
        if (s.prior.attempts.length === before) throw notFound('Diagnóstico não encontrado nesta conta.');
        s.prior.updatedAt = now();
        touch(user);
        return send(200, { ok: true, removed: rest[2], prior: priorSummary(user),
          note: 'Relatório apagado. Aproveitamento já registrado no progresso continua como registro de aprendizagem.' });
      }

      /* ---- conversa que vira aprendizagem ---- */
      if (rest[0] === 'conversation' && rest[1] === 'settings' && rest.length === 2 && method === 'GET')
        return send(200, { ok: true, settings: ensureSocial(user).conversationSettings,
          note: 'Sugestão discreta de transformar conversa em material. Dá pra desligar quando quiser.' });
      if (rest[0] === 'conversation' && rest[1] === 'settings' && rest.length === 2 && method === 'PUT') {
        checkRate('conversation-settings', 30);
        const b = await body();
        assertNoPayment(b);
        const settings = ensureSocial(user).conversationSettings;
        if (b.suggestionsEnabled !== undefined) {
          if (typeof b.suggestionsEnabled !== 'boolean')
            throw bad('suggestionsEnabled precisa ser true ou false.');
          settings.suggestionsEnabled = b.suggestionsEnabled;
        }
        if (b.discreet !== undefined) {
          if (typeof b.discreet !== 'boolean') throw bad('discreet precisa ser true ou false.');
          settings.discreet = b.discreet;
        }
        settings.updatedAt = now();
        touch(user);
        return send(200, { ok: true, settings });
      }
      if (rest[0] === 'conversation' && rest[1] === 'analyze' && rest.length === 2 && method === 'POST') {
        checkRate('conversation', 60);
        const settings = ensureSocial(user).conversationSettings;
        if (!settings.suggestionsEnabled)
          return send(200, { ok: true, enabled: false, suggestion: null, themes: [],
            note: 'Sugestões desligadas nas tuas configurações: nada foi analisado nem guardado. ' +
              'Transformar manualmente continua disponível quando tu pedir.' });
        const messages = sanitizeMessages((await body(2 * 1024 * 1024)).messages);
        const analysis = analyzeConversation(messages);
        const enough = messages.length >= 2 && analysis.totalChars >= 120 && analysis.themes.length > 0;
        return send(200, { ok: true, enabled: true, analysis,
          suggestion: enough ? {
            discreet: settings.discreet,
            text: 'Quer guardar isso como material de estudo? Achei temas como ' +
              analysis.themes.slice(0, 3).map(t => t.term).join(', ') + '.',
            suggestedTypes: analysis.suggestedTypes,
          } : null,
          note: enough ? undefined
            : 'Conversa curtinha demais pra sugerir material agora. Nada foi guardado.' });
      }
      if (rest[0] === 'conversation' && rest[1] === 'transform' && rest.length === 2 && method === 'POST') {
        checkRate('conversation', 60);
        const settings = ensureSocial(user).conversationSettings;
        const { artifact, analysis } = buildArtifact(user, await body(2 * 1024 * 1024));
        return send(201, { ok: true, artifact,
          analysis: { themes: analysis.themes, phrases: analysis.phrases,
            questions: analysis.questions, method: analysis.method },
          note: settings.suggestionsEnabled
            ? 'Artefato privado salvo na tua conta. Mensagens originais não foram guardadas.'
            : 'Transformação manual feita a teu pedido, mesmo com sugestões desligadas. Artefato privado salvo.' });
      }
      if (rest[0] === 'artifacts' && rest.length === 1 && method === 'GET') {
        const list = ensureSocial(user).artifacts.slice()
          .sort((a, b) => b.createdAt - a.createdAt);
        const page = paginate(list, url);
        return send(200, { ok: true,
          artifacts: page.items.map(a => ({ id: a.id, type: a.type, title: a.title,
            themes: a.themes, private: true, createdAt: a.createdAt, updatedAt: a.updatedAt })),
          total: page.total, limit: page.limit, offset: page.offset });
      }
      if (rest[0] === 'artifacts' && rest.length === 2 && method === 'GET') {
        const artifact = ensureSocial(user).artifacts.find(a => a.id === rest[1]);
        if (!artifact) throw notFound('Artefato não encontrado nesta conta.');
        return send(200, { ok: true, artifact });
      }
      if (rest[0] === 'artifacts' && rest.length === 2 && method === 'DELETE') {
        const s = ensureSocial(user);
        const before = s.artifacts.length;
        s.artifacts = s.artifacts.filter(a => a.id !== rest[1]);
        if (s.artifacts.length === before) throw notFound('Artefato não encontrado nesta conta.');
        s.deleted.push({ collection: 'artifacts', id: rest[1], deletedAt: now() });
        touch(user);
        return send(200, { ok: true, removed: rest[1] });
      }
    } catch (e) {
      return send(e.status || 400, { ok: false, erro: e.message || 'Pedido inválido.' });
    }
    return send(404, { ok: false, erro: 'Não achei esse caminho no social (/api/social/...).' });
  }

  return {
    emptySocial, emptyGlobalSocial, ensureSocial, ensureGlobal,
    publicSocial, mergeSocial, handle, LIMITS,
    displayNameOf, validateStudioCourse, analyzeConversation,
    moderationQueue, labSummary, priorSummary,
  };
}

module.exports = {
  createSocial, emptySocial, emptyGlobalSocial, LIMITS,
  GROUP_PRIVACY, REPORT_REASONS, REPORT_TARGETS, COURSE_LEVELS, ARTIFACT_TYPES,
};
