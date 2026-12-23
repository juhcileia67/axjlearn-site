'use strict';
/* AXJLearn — banco de conteúdo educacional + API /api/content/* (Etapa 1).
   Cursos oficiais guardados no servidor, independentes de IA generativa:
   estudar, praticar, corrigir, avaliar e progredir funciona sem AXIA.
   Progresso demonstrado (exercícios/avaliação corrigidos aqui) é campo do
   servidor: cliente não forja domínio nem certificado via sync. */
const crypto = require('crypto');
const { buildCourse, validateCourse, FORMATOS } = require('./builder');
const { sourcesOverview, searchSource } = require('./curation');
const { analisarTexto } = require('./texto');

const SPECS = [
  ...require('./cursos-programacao'),
  ...require('./cursos-tecnologia'),
  ...require('./cursos-criacao'),
  ...require('./cursos-design-streaming'),
  ...require('./cursos-portugues'),
  ...require('./cursos-antigos-mat-port'),
  ...require('./cursos-antigos-idioma-beleza'),
  ...require('./cursos-antigos-dinheiro-cozinha'),
  ...require('./cursos-antigos-escrita-saude'),
  ...require('./cursos-lote3-humanas'),
  ...require('./cursos-lote3-negocios'),
  ...require('./cursos-lote3-idioma-arte'),
  ...require('./cursos-lote3-escola-vida'),
  ...require('./cursos-etapa1-fundamentos'),
  ...require('./cursos-etapa2-historia-redacao'),
  ...require('./cursos-etapa2-geografia'),
  ...require('./cursos-etapa2-artes'),
  ...require('./cursos-etapa2-aprofundamento'),
  ...require('./cursos-lote4-humanas-exatas'),
  ...require('./cursos-etapa3-portugues-sociologia'),
  ...require('./cursos-etapa3-fisica-quimica'),
  ...require('./cursos-etapa3-biologia-enem'),
  ...require('./cursos-etapa4-idiomas'),
  ...require('./cursos-etapa5-informatica-cidadania'),
  ...require('./cursos-etapa5-comunicacao-organizacao'),
  ...require('./cursos-etapa5-saude-vida'),
  ...require('./cursos-etapa6-lote-revisado'),
  ...require('./cursos-etapa6-administracao-empreendedorismo'),
  ...require('./cursos-etapa6-atendimento-profissoes'),
  ...require('./cursos-etapa7-engenharia-exatas'),
  ...require('./cursos-etapa7-humanas-tecnologia'),
  ...require('./cursos-etapa7-games-outras'),
];
/* Cursos completos de áreas diferentes liberados para validação da qualidade
   antes de expandir o catálogo inteiro. Os demais publicados são minicursos
   rotulados como minicurso — extensão honesta, sem fingir curso completo. */
/* Catálogo permanente por etapas (qualidade > quantidade): curso de etapa
   posterior publicado não significa etapa anterior concluída. */
const ETAPAS = {
  1: 'Etapa 1 · Fundamentos', 2: 'Etapa 2 · Educação básica',
  3: 'Etapa 3 · Intermediária e avançada', 4: 'Etapa 4 · Idiomas',
  5: 'Etapa 5 · Vida prática', 6: 'Etapa 6 · Profissional',
  7: 'Etapa 7 · Especializados',
};
const ETAPA_POR_CURSO = {
  'lingua-portuguesa': 1,
  'matematica-zero': 1,
  'alfabetizacao-leitura-escrita': 1,
  'raciocinio-logico-basico': 1,
  'escrita': 2,
  'historia-brasil': 2,
  'escolar-ciencias': 2,
  'desenho-zero': 2,
  'historia-geral': 2,
  'escolar-redacao': 2,
  'geografia-basica': 2,
  'artes-basicas': 2,
  'fundamentos-aprofundados': 2,
  'enem-matematica': 3,
  'concursos-portugues': 3,
  'filosofia-e-sociedade': 3,
  'matematica-avancada': 3,
  'concursos-matematica': 3,
  'portugues-avancado': 3,
  'sociologia': 3,
  'fisica': 3,
  'quimica': 3,
  'biologia': 3,
  'enem-vestibular': 3,
  'ingles-dia': 4,
  'espanhol-zero': 4,
  'ingles-conversa': 4,
  'ingles-avancado': 4,
  'espanhol-intermediario': 4,
  'espanhol-avancado': 4,
  'dinheiro-controle': 5,
  'culinaria-basica': 5,
  'primeiros-socorros': 5,
  'cotidiano-documentos': 5,
  'psicologia-dia': 5,
  'financas-pessoais': 5,
  'celular-sem-medo': 5,
  'gastronomia-casa': 5,
  'maquiagem': 5,
  'musica-violao': 5,
  'informatica-basica': 5,
  'cidadania-direitos': 5,
  'comunicacao-dia-a-dia': 5,
  'organizacao-pessoal': 5,
  'saude-bem-estar': 5,
  'sobrancelhas': 6,
  'marketing-digital': 6,
  'marketing-conteudo': 6,
  'financas-negocio': 6,
  'confeitaria': 6,
  'beleza-cilios': 6,
  'tecnologia-planilhas': 6,
  'costura-do-zero': 6,
  'design-canva': 6,
  'ia-prompts': 6,
  'programacao-web': 6,
  'administracao-pequeno-negocio': 6,
  'empreendedorismo-do-zero': 6,
  'atendimento-ao-cliente': 6,
  'vendas-sem-pressao': 6,
  'programacao-zero': 6,
  'design-visual-basico': 6,
  'criar-app-sem-codigo': 6,
};
const etapaDe = id => ETAPA_POR_CURSO[id] || 7;
const VALIDATION_IDS = ['programacao-zero', 'fotografia-com-celular', 'streaming-e-lives', 'ia-no-dia-a-dia', 'lingua-portuguesa'];

const COURSES = SPECS.map(spec => {
  const course = buildCourse(spec);
  course.validationErrors = validateCourse(course);
  course.status = course.validationErrors.length ? 'rascunho' : 'publicado';
  course.validacao = VALIDATION_IDS.includes(course.id);
  course.etapa = etapaDe(course.id);
  course.etapaRotulo = ETAPAS[course.etapa];
  return course;
});
const byId = id => COURSES.find(c => c.id === id) || null;
const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const MODALIDADES = ['dinamico', 'leitura', 'fazendo', 'professora', 'audio', 'imersao', 'personalizado'];

function emptyContent() {
  return { enrollments: {}, modality: {}, progress: {}, exerciseResults: {}, submissions: [], updatedAt: null };
}
function ensureContent(user) {
  if (!user.content || typeof user.content !== 'object') user.content = emptyContent();
  const c = user.content;
  for (const k of ['enrollments', 'modality', 'progress', 'exerciseResults'])
    if (!c[k] || typeof c[k] !== 'object' || Array.isArray(c[k])) c[k] = {};
  if (!Array.isArray(c.submissions)) c.submissions = [];
  return c;
}
/* Sync site/Android: só campos do aluno entram (modalidade, matrícula,
   envios, aula vista). Domínio demonstrado e certificado são do servidor. */
function mergeContent(user, incoming) {
  const c = ensureContent(user);
  if (!incoming || typeof incoming !== 'object') return c;
  for (const [courseId, m] of Object.entries(incoming.modality || {})) {
    if (byId(courseId) && m && MODALIDADES.includes(m.current || m.modalidade))
      c.modality[courseId] = { current: m.current || m.modalidade,
        combined: (m.combined || m.combinadas || []).filter(x => MODALIDADES.includes(x)).slice(0, 6),
        updatedAt: Number(m.updatedAt) || Date.now() };
  }
  for (const courseId of Object.keys(incoming.enrollments || {}))
    if (byId(courseId) && !c.enrollments[courseId]) c.enrollments[courseId] = { enrolledAt: Date.now() };
  const known = new Set(c.submissions.map(s => s.id));
  for (const s of Array.isArray(incoming.submissions) ? incoming.submissions : []) {
    if (s && s.id && !known.has(s.id) && byId(s.courseId))
      c.submissions.push({ id: String(s.id).slice(0, 80), courseId: s.courseId, lessonId: String(s.lessonId || '').slice(0, 120),
        kind: ['print', 'arquivo', 'texto'].includes(s.kind) ? s.kind : 'texto',
        name: String(s.name || '').slice(0, 160), size: Number(s.size) || 0,
        text: String(s.text || '').slice(0, 4000), checklist: Array.isArray(s.checklist) ? s.checklist.slice(0, 30) : [],
        feedback: '', createdAt: Number(s.createdAt) || Date.now() });
  }
  c.submissions = c.submissions.slice(-200);
  c.updatedAt = Date.now();
  return c;
}
function publicContent(user) { return ensureContent(user); }

function progressOf(user, course) {
  const c = ensureContent(user);
  const p = c.progress[course.id] || {};
  const lessons = course.modules.flatMap(m => m.lessons);
  const demonstrated = lessons.filter(l => p[l.id] && p[l.id].demonstrated).map(l => l.id);
  const viewed = lessons.filter(l => p[l.id] && (p[l.id].viewed || p[l.id].doneManual)).map(l => l.id);
  return {
    lessonsDone: demonstrated, lessonsDemonstrated: demonstrated, lessonsViewed: viewed,
    total: lessons.length,
    percent: lessons.length ? Math.round(demonstrated.length / lessons.length * 100) : 0,
    enrolled: Boolean(c.enrollments[course.id]),
    note: 'Percentual conta aprendizagem demonstrada nos exercícios corrigidos no servidor. Marcar aula como feita não libera domínio nem certificado.',
  };
}
function summary(course, user) {
  return {
    id: course.id, title: course.title, area: course.area, level: course.level,
    formato: course.formato, formatoRotulo: course.formatoRotulo, validacao: course.validacao,
    etapa: course.etapa, etapaRotulo: course.etapaRotulo,
    status: course.status, description: course.desc, desc: course.desc,
    syllabus: course.syllabus, objectives: course.objectives,
    prerequisites: course.prerequisites, workloadHours: course.workloadHours,
    lessonsCount: course.lessonsCount, modulesCount: course.modules.length,
    minutesTotal: course.minutesTotal, author: course.author, license: course.license,
    version: course.version, updatedAt: course.updatedAt,
    editorialReview: course.editorialReview, references: course.references,
    ...(user ? { progress: progressOf(user, course),
      modality: ensureContent(user).modality[course.id] || null } : {}),
  };
}
function detail(course, user) {
  return { ...summary(course, user),
    modules: course.modules.map(m => ({
      id: m.id, title: m.title, description: m.description, minutes: m.minutes,
      prerequisites: m.prerequisites, assessment: { title: m.assessment.title, passScore: m.assessment.passScore, note: m.assessment.note },
      lessons: m.lessons.map(l => ({ id: l.id, title: l.title, minutes: l.minutes,
        difficulty: l.difficulty, objectives: [l.objective], status: l.status })),
    })),
    finalAssessment: publicFinal(course),
  };
}
function publicFinal(course) {
  const fa = course.finalAssessment;
  return { title: fa.title, passScore: fa.passScore, challenge: fa.challenge, note: fa.note,
    questions: fa.questions.map(q => ({ id: q.id, topic: q.topic, prompt: q.prompt, options: q.options })) };
}
function publicLesson(course, lesson) {
  const module = course.modules.find(m => m.id === lesson.moduleId);
  const { exercises, ...rest } = lesson;
  return { ...rest, moduleTitle: module ? module.title : '',
    exercises: exercises.map(e => ({ id: e.id, type: e.type === 'multipla-escolha' ? 'multipla' : 'texto',
      prompt: e.prompt, options: e.options || [], hint: e.hint, points: e.points })) };
}
function gradeExercises(user, course, lesson, answers) {
  const c = ensureContent(user);
  const results = lesson.exercises.map(e => {
    const given = answers ? answers[e.id] : undefined;
    let correct = false;
    if (e.type === 'multipla-escolha') correct = Number(given) === e.answerIndex;
    else {
      const text = semAcento(String(given || ''));
      const hits = (e.acceptedCriteria || []).filter(k => text.includes(semAcento(k))).length;
      correct = text.trim().length >= 20 && hits >= Math.min(2, (e.acceptedCriteria || []).length);
    }
    return { id: e.id, correct, points: correct ? e.points : 0,
      feedback: correct ? 'Isso aí — demonstrado. ' + e.commentedResolution
        : 'Ainda não. Dica: ' + e.hint + ' Resolução comentada pra revisar: ' + e.commentedResolution,
      hint: e.hint };
  });
  const score = results.reduce((n, r) => n + r.points, 0);
  const passed = score >= 70;
  const key = course.id + '|' + lesson.id;
  const prev = c.exerciseResults[key] || { attempts: 0, bestScore: 0 };
  c.exerciseResults[key] = { attempts: prev.attempts + 1, bestScore: Math.max(prev.bestScore, score),
    lastScore: score, passed: passed || prev.passed === true, lastAt: Date.now() };
  if (!c.progress[course.id]) c.progress[course.id] = {};
  const lp = c.progress[course.id][lesson.id] || {};
  lp.viewed = true;
  if (passed) lp.demonstrated = true;
  lp.updatedAt = Date.now();
  c.progress[course.id][lesson.id] = lp;
  if (!c.enrollments[course.id]) c.enrollments[course.id] = { enrolledAt: Date.now() };
  c.updatedAt = Date.now();
  return { score, passed, passScore: 70, results, progress: progressOf(user, course) };
}
function gradeFinal(user, course, answers, project) {
  const fa = course.finalAssessment;
  const list = Array.isArray(answers) ? answers : fa.questions.map(q => (answers || {})[q.id]);
  const certas = fa.questions.filter((q, i) => Number(list[i]) === q.answerIndex).length;
  const pontosPerguntas = fa.questions.length ? Math.round(certas / fa.questions.length * 70) : 0;
  const texto = semAcento(String(project || '').slice(0, 6000));
  const criteriosOk = fa.challengeCriteria.map(grupo =>
    (Array.isArray(grupo) ? grupo : [grupo]).some(p => texto.includes(semAcento(p))));
  const pontosProjeto = fa.challengeCriteria.length
    ? Math.round(criteriosOk.filter(Boolean).length / fa.challengeCriteria.length * 30) : 0;
  const score = pontosPerguntas + pontosProjeto;
  const passed = score >= 70;
  const revisar = fa.questions.filter((q, i) => Number(list[i]) !== q.answerIndex).map(q => q.topic);
  if (!criteriosOk.every(Boolean)) revisar.push('completar o desafio final com todos os pontos pedidos');
  const state = user.state || (user.state = {});
  if (!state.assessments) state.assessments = {};
  if (!Array.isArray(state.certificates)) state.certificates = [];
  if (!state.progress) state.progress = {};
  const prev = state.assessments[course.id] || { attempts: 0, bestScore: 0 };
  state.assessments[course.id] = { attempts: prev.attempts + 1,
    bestScore: Math.max(prev.bestScore || 0, score), lastScore: score,
    passed: passed || prev.passed === true, lastAt: Date.now(), origem: 'banco-de-conteudo' };
  let certificate = state.certificates.find(x => x.courseId === course.id) || null;
  if (passed && !certificate) {
    certificate = { id: crypto.randomUUID(), courseId: course.id, title: course.title,
      formato: course.formato, score, issuedAt: Date.now() };
    state.certificates.push(certificate);
  }
  if (certificate) state.progress['curso:' + course.id] = 'done';
  state.updatedAt = Date.now();
  return { score, passed, passScore: 70, revisar: [...new Set(revisar)], certificate,
    attempts: state.assessments[course.id].attempts,
    feedback: passed ? 'Tu demonstrou que aprendeu. Certificado liberado, merecido 💜'
      : 'Ainda não foi dessa vez, e tá tudo bem. Revisa os pontos abaixo e tenta de novo quando quiser.' };
}

function createContentApi({ clean, saveDb }) {
  async function handle(req, res, url, user, { sendJson, readBody, rateLimited }) {
    const route = url.pathname;
    const need = () => { if (!user) sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro.' }); return Boolean(user); };

    if (route === '/api/content/catalog' && req.method === 'GET') {
      if (!need()) return;
      return sendJson(req, res, 200, { ok: true,
        courses: COURSES.map(c => summary(c, user)),
        formatos: FORMATOS,
        note: 'Cursos completos em validação: ' + VALIDATION_IDS.join(', ') + '. Minicursos aparecem rotulados como minicurso.' });
    }
    if ((route === '/api/content/sources' || route === '/api/content/curation') && req.method === 'GET') {
      if (!need()) return;
      return sendJson(req, res, 200, { ok: true, ...sourcesOverview(COURSES) });
    }
    if (route === '/api/content/curation/search' && req.method === 'POST') {
      if (!need()) return;
      if (rateLimited('curadoria:' + user.id, 30, 10 * 60e3))
        return sendJson(req, res, 429, { ok: false, erro: 'Muitas buscas seguidas. Espera um pouquinho.' });
      const b = await readBody(req);
      try {
        const result = await searchSource(clean(b.source, 40), clean(b.query, 160), b.limit);
        return sendJson(req, res, 200, { ok: true, ...result });
      } catch (e) { return sendJson(req, res, e.status || 502, { ok: false, erro: e.message }); }
    }

    if (route === '/api/content/text-analysis' && req.method === 'POST') {
      if (!need()) return;
      if (rateLimited('texto:' + user.id, 60, 10 * 60e3))
        return sendJson(req, res, 429, { ok: false, erro: 'Muitas análises seguidas. Espera um pouquinho.' });
      const b = await readBody(req, 256 * 1024);
      if (!clean(b.text, 12000)) return sendJson(req, res, 400, { ok: false, erro: 'Cola ou escreve teu texto primeiro.' });
      return sendJson(req, res, 200, analisarTexto(b.text));
    }
    const m = route.match(/^\/api\/content\/courses\/([a-z0-9-]+)(?:\/(.+))?$/);
    if (!m) return sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho.' });
    if (!need()) return;
    const course = byId(m[1]);
    if (!course) return sendJson(req, res, 404, { ok: false, erro: 'Curso não encontrado no banco de conteúdo.' });
    const rest = m[2] || '';
    const c = ensureContent(user);

    if (!rest && req.method === 'GET') {
      if (course.status !== 'publicado')
        return sendJson(req, res, 200, { ok: true, course: { ...summary(course, user), modules: [] },
          note: 'Curso em rascunho: conteúdo ainda não aprovado na revisão editorial.' });
      return sendJson(req, res, 200, { ok: true, course: detail(course, user) });
    }
    if (rest === 'enroll' && req.method === 'POST') {
      if (!c.enrollments[course.id]) c.enrollments[course.id] = { enrolledAt: Date.now() };
      c.updatedAt = Date.now(); saveDb();
      return sendJson(req, res, 200, { ok: true, enrolled: true, progress: progressOf(user, course) });
    }
    if (rest === 'modality' && req.method === 'PUT') {
      const b = await readBody(req);
      const modality = clean(b.modality || b.modalidade, 40);
      if (!MODALIDADES.includes(modality)) return sendJson(req, res, 400, { ok: false, erro: 'Modalidade desconhecida.' });
      c.modality[course.id] = { current: modality,
        combined: (Array.isArray(b.combined) ? b.combined : []).filter(x => MODALIDADES.includes(x) && x !== modality).slice(0, 6),
        updatedAt: Date.now() };
      if (!c.enrollments[course.id]) c.enrollments[course.id] = { enrolledAt: Date.now() };
      c.updatedAt = Date.now(); saveDb();
      return sendJson(req, res, 200, { ok: true, modality: c.modality[course.id] });
    }
    if (rest === 'progress' && req.method === 'PUT') {
      const b = await readBody(req);
      const lesson = course.modules.flatMap(x => x.lessons).find(l => l.id === b.lessonId);
      if (!lesson) return sendJson(req, res, 404, { ok: false, erro: 'Aula não encontrada.' });
      if (!c.progress[course.id]) c.progress[course.id] = {};
      const lp = c.progress[course.id][lesson.id] || {};
      lp.viewed = true;
      lp.doneManual = b.status === 'feita' ? true : (b.status === 'em-andamento' ? false : lp.doneManual);
      lp.updatedAt = Date.now();
      c.progress[course.id][lesson.id] = lp;
      if (!c.enrollments[course.id]) c.enrollments[course.id] = { enrolledAt: Date.now() };
      c.updatedAt = Date.now(); saveDb();
      return sendJson(req, res, 200, { ok: true, progress: progressOf(user, course) });
    }
    if (rest === 'final-assessment' && req.method === 'GET') {
      return sendJson(req, res, 200, { ok: true, courseId: course.id, title: course.title,
        ...publicFinal(course),
        registro: (user.state && user.state.assessments || {})[course.id] || null,
        certificate: ((user.state && user.state.certificates) || []).find(x => x.courseId === course.id) || null });
    }
    if (rest === 'final-assessment' && req.method === 'POST') {
      if (rateLimited('final:' + user.id, 20, 15 * 60e3))
        return sendJson(req, res, 429, { ok: false, erro: 'Muitas tentativas seguidas. Respira, revisa e tenta de novo daqui a pouco.' });
      const b = await readBody(req);
      const result = gradeFinal(user, course, b.answers, b.project || b.challenge);
      saveDb();
      return sendJson(req, res, 200, { ok: true, ...result });
    }
    const lm = rest.match(/^lessons\/([A-Za-z0-9._-]+)(?:\/(exercises\/grade|submissions))?$/);
    if (lm) {
      const lesson = course.modules.flatMap(x => x.lessons).find(l => l.id === lm[1]);
      if (!lesson || course.status !== 'publicado')
        return sendJson(req, res, 404, { ok: false, erro: 'Aula não encontrada ou curso ainda em rascunho.' });
      if (!lm[2] && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, lesson: publicLesson(course, lesson) });
      if (lm[2] === 'exercises/grade' && req.method === 'POST') {
        if (rateLimited('grade:' + user.id, 120, 10 * 60e3))
          return sendJson(req, res, 429, { ok: false, erro: 'Muitas correções seguidas. Espera um pouquinho.' });
        const b = await readBody(req);
        const result = gradeExercises(user, course, lesson, b.answers || {});
        saveDb();
        return sendJson(req, res, 200, { ok: true, ...result });
      }
      if (lm[2] === 'submissions' && req.method === 'POST') {
        const b = await readBody(req, 1024 * 1024);
        const text = clean(b.text, 6000);
        if (!text && !b.name) return sendJson(req, res, 400, { ok: false, erro: 'Escreve o que você fez ou anexa um print/arquivo.' });
        const conceitos = lesson.concepts.map(x => x.term);
        const usados = conceitos.filter(t => semAcento(text).includes(semAcento(t.split(' ')[0])));
        const feedback = 'Envio guardado na tua conta. ' +
          (usados.length ? 'Você usou ideias da aula (' + usados.join(', ') + ') — bom sinal. '
            : 'Confere se o resultado usa a ideia central da aula: ' + conceitos.slice(0, 3).join(', ') + '. ') +
          'Mostra pra AXIA na bolha se quiser um retorno guiado, sem resposta pronta.';
        const submission = { id: crypto.randomUUID(), courseId: course.id, lessonId: lesson.id,
          kind: ['print', 'arquivo', 'texto'].includes(b.kind) ? b.kind : 'texto',
          name: clean(b.name, 160) || 'Texto enviado', size: Math.min(Number(b.size) || 0, 50 * 1024 * 1024),
          text, checklist: Array.isArray(b.checklist) ? b.checklist.slice(0, 30) : [],
          feedback, createdAt: Date.now() };
        if (text) submission.analiseTexto = analisarTexto(text);
        c.submissions.push(submission);
        c.submissions = c.submissions.slice(-200);
        if (!c.enrollments[course.id]) c.enrollments[course.id] = { enrolledAt: Date.now() };
        c.updatedAt = Date.now(); saveDb();
        return sendJson(req, res, 201, { ok: true, submission, feedback, analiseTexto: submission.analiseTexto || null });
      }
    }
    return sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho.' });
  }
  return { handle, COURSES, VALIDATION_IDS, byId, ensureContent, mergeContent, publicContent,
    emptyContent, summary, detail, publicFinal, gradeFinal, progressOf };
}

module.exports = { createContentApi, COURSES, VALIDATION_IDS, byId, ETAPAS, etapaDe };
