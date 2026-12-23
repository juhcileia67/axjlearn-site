'use strict';
/* AXJLearn — Registros de aprendizagem (schema v9):
   certificados verificáveis (código + QR + página pública + PDF, só com
   domínio demonstrado >= 70), portfólio automático privado por padrão
   (link público opcional e exportação), galeria de conquistas sem ranking,
   relatório de evolução com evidências, pacote offline de cursos com
   sincronização posterior idempotente e gerenciador de motores da AXIA
   (online / convencional / local futuro — sem simular IA offline). */
const crypto = require('crypto');

let qrSvg = null, qrMatrix = null;
try { ({ qrSvg, qrMatrix } = require('./qrcode')); } catch { /* QR entra quando o módulo existir */ }

const LIMITS = {
  portfolioItems: 200, processedOfflineIds: 1000, offlineActionsPerSync: 200,
  headline: 160, about: 1200, itemTitle: 160, itemDescription: 2000,
};
const ENGINE_MODES = ['automatico', 'online', 'convencional', 'local'];
const PERSONALITY_FIELDS = {
  formalidade: ['informal', 'equilibrada', 'formal'],
  humor: ['pouco', 'leve', 'presente'],
  objetividade: ['direta', 'equilibrada', 'detalhada'],
  emojis: ['nunca', 'poucos', 'livre'],
  iniciativa: ['espera-pedir', 'sugere', 'propoe'],
  ajuda: ['dica', 'guiada', 'passo-a-passo'],
};
const LOCAL_MODELS = [
  { id: 'qwen2.5-1.5b', label: 'Equilibrado (Qwen2.5 1.5B quantizado)', downloadMb: 1000, status: 'planejado-android' },
  { id: 'gemma3-1b', label: 'Leve (Gemma 3 1B quantizado)', downloadMb: 560, status: 'planejado-android' },
  { id: 'llama3.2-3b', label: 'Conversa forte (Llama 3.2 3B quantizado)', downloadMb: 1900, status: 'planejado-android' },
];

const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const escHtml = s => String(s == null ? '' : s).replace(/[&<>"]/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // sem I, L, O, U (confusão visual)
function newVerificationCode() {
  const bytes = crypto.randomBytes(12);
  const chars = [...bytes].map(b => CODE_ALPHABET[b % 32]).join('');
  return 'AXJ-' + chars.slice(0, 4) + '-' + chars.slice(4, 8) + '-' + chars.slice(8, 12);
}
const normalizeCode = code => String(code || '').trim().toUpperCase().replace(/\s+/g, '');

function emptyRecords() {
  return {
    portfolio: {
      settings: { public: false, tokenHash: null, headline: '', about: '',
        showCertificates: true, showProjects: true, showEvidence: true, updatedAt: null },
      visibility: {}, items: [], deletedItems: [],
    },
    engine: {
      mode: 'automatico',
      personality: { formalidade: 'equilibrada', humor: 'leve', objetividade: 'equilibrada',
        emojis: 'poucos', iniciativa: 'sugere', ajuda: 'guiada' },
      localMemory: { enabled: false, syncToAccount: false },
      localModel: { preferredId: 'qwen2.5-1.5b', installed: false },
      updatedAt: null,
    },
    offline: { processedIds: [], lastSyncAt: null },
    updatedAt: null,
  };
}

function createRecords(deps) {
  const { clean, saveDb, contentApi, secret, axiaConfigured, assetVersion, users } = deps;
  const now = () => Date.now();
  const hmac = s => crypto.createHmac('sha256', String(secret || 'axjlearn-dev')).update(String(s)).digest('hex');

  function ensureRecords(user) {
    if (!user.records || typeof user.records !== 'object') user.records = emptyRecords();
    const r = user.records, base = emptyRecords();
    if (!r.portfolio || typeof r.portfolio !== 'object') r.portfolio = base.portfolio;
    r.portfolio.settings = { ...base.portfolio.settings, ...(r.portfolio.settings || {}) };
    if (!r.portfolio.visibility || typeof r.portfolio.visibility !== 'object') r.portfolio.visibility = {};
    if (!Array.isArray(r.portfolio.items)) r.portfolio.items = [];
    if (!Array.isArray(r.portfolio.deletedItems)) r.portfolio.deletedItems = [];
    if (!r.engine || typeof r.engine !== 'object') r.engine = base.engine;
    if (!ENGINE_MODES.includes(r.engine.mode)) r.engine.mode = 'automatico';
    r.engine.personality = { ...base.engine.personality, ...(r.engine.personality || {}) };
    for (const [k, opts] of Object.entries(PERSONALITY_FIELDS))
      if (!opts.includes(r.engine.personality[k])) r.engine.personality[k] = base.engine.personality[k];
    r.engine.localMemory = { ...base.engine.localMemory, ...(r.engine.localMemory || {}) };
    r.engine.localModel = { ...base.engine.localModel, ...(r.engine.localModel || {}) };
    r.engine.localModel.installed = false; // site nunca finge modelo local instalado
    if (!r.offline || typeof r.offline !== 'object') r.offline = base.offline;
    if (!Array.isArray(r.offline.processedIds)) r.offline.processedIds = [];
    ensureCertificates(user);
    return r;
  }

  /* Certificado só existe com domínio demonstrado: código de verificação
     nasce aqui (servidor), nunca do cliente. Score < 70 não ganha código. */
  function ensureCertificates(user) {
    const state = user.state || (user.state = {});
    if (!Array.isArray(state.certificates)) state.certificates = [];
    let changed = false;
    for (const cert of state.certificates) {
      if (!cert || typeof cert !== 'object') continue;
      if (Number(cert.score) >= 70) {
        if (!cert.verificationCode) { cert.verificationCode = newVerificationCode(); changed = true; }
        const expected = hmac([cert.id, cert.courseId, cert.score, cert.issuedAt, cert.verificationCode].join('|'));
        if (cert.verifyHash !== expected) { cert.verifyHash = expected; changed = true; }
        if (cert.status !== 'valido' && cert.status !== 'revogado') { cert.status = 'valido'; changed = true; }
      } else if (cert.verificationCode) {
        delete cert.verificationCode; delete cert.verifyHash; cert.status = 'sem-dominio'; changed = true;
      }
    }
    if (changed) saveDb();
    return state.certificates;
  }
  function publicCertificate(user, cert, origin) {
    const valid = Number(cert.score) >= 70 && cert.status === 'valido' && Boolean(cert.verificationCode);
    return {
      id: cert.id, courseId: cert.courseId, title: cert.title, formato: cert.formato || null,
      score: cert.score, issuedAt: cert.issuedAt, status: valid ? 'valido' : (cert.status || 'sem-dominio'),
      studentName: user.name || 'Aluno(a) AXJLearn',
      verificationCode: valid ? cert.verificationCode : null,
      verifyUrl: valid ? (origin || '') + '/verificar/' + cert.verificationCode : null,
      criterion: 'Avaliação final + desafio com domínio mínimo de 70 pontos, corrigidos no servidor.',
    };
  }
  function findCertificateByCode(code) {
    const wanted = normalizeCode(code);
    if (!/^AXJ-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(wanted)) return null;
    for (const user of users()) {
      ensureCertificates(user);
      const cert = (user.state.certificates || []).find(c => normalizeCode(c.verificationCode) === wanted);
      if (cert) return { user, cert };
    }
    return null;
  }

  /* ---------- evidências / portfólio / conquistas / relatório ---------- */
  function evidenceOf(user) {
    const items = [];
    const state = user.state || {};
    for (const cert of ensureCertificates(user)) {
      if (Number(cert.score) < 70) continue;
      items.push({ id: 'cert:' + cert.id, kind: 'certificado', title: cert.title,
        description: 'Domínio demonstrado com ' + cert.score + '/100 na avaliação final e no desafio.',
        score: cert.score, at: cert.issuedAt || null, courseId: cert.courseId,
        verificationCode: cert.verificationCode || null });
    }
    const content = user.content || {};
    for (const s of content.submissions || []) {
      items.push({ id: 'envio:' + s.id, kind: 'pratica', title: 'Prática enviada' + (s.name ? ': ' + s.name : ''),
        description: String(s.text || s.feedback || '').slice(0, 400), at: s.createdAt || null,
        courseId: s.courseId, lessonId: s.lessonId });
    }
    for (const [key, r] of Object.entries(content.exerciseResults || {})) {
      if (!r || !r.passed) continue;
      const [courseId, lessonId] = key.split('|');
      items.push({ id: 'exercicio:' + key, kind: 'exercicio', title: 'Exercícios demonstrados',
        description: 'Melhor resultado ' + (r.bestScore || 0) + '/100 em ' + (r.attempts || 1) + ' tentativa(s), corrigido no servidor.',
        score: r.bestScore || null, at: r.lastAt || null, courseId, lessonId });
    }
    for (const p of (user.parte2 && user.parte2.projects) || []) {
      const steps = Array.isArray(p.steps) ? p.steps : [];
      const done = steps.filter(s => s && (s.status === 'feito' || s.done)).length;
      items.push({ id: 'projeto:' + p.id, kind: 'projeto', title: p.title || 'Projeto Aprender Fazendo',
        description: String(p.goal || p.description || p.desc || '').slice(0, 400),
        detail: steps.length ? done + ' de ' + steps.length + ' etapas concluídas' : '',
        at: p.updatedAt || p.createdAt || null });
    }
    for (const p of state.projects || []) {
      const title = typeof p === 'string' ? p : (p.title || 'Projeto');
      items.push({ id: 'projeto-espaco:' + sha256(title).slice(0, 12), kind: 'projeto', title,
        description: typeof p === 'string' ? '' : String(p.desc || p.description || '').slice(0, 400),
        at: (p && p.updatedAt) || null });
    }
    for (const p of (user.studies && user.studies.projects) || []) {
      items.push({ id: 'projeto-estudos:' + p.id, kind: 'projeto-academico',
        title: p.title || 'Trabalho acadêmico', description: String(p.description || '').slice(0, 400),
        detail: p.status ? 'Situação: ' + p.status : '', at: p.updatedAt || p.createdAt || null });
    }
    return items.sort((a, b) => (b.at || 0) - (a.at || 0));
  }

  function portfolioOf(user, origin) {
    const r = ensureRecords(user);
    const s = r.portfolio.settings;
    const evidence = evidenceOf(user).filter(item => {
      if (item.kind === 'certificado' && !s.showCertificates) return false;
      if (item.kind.startsWith('projeto') && !s.showProjects) return false;
      if ((item.kind === 'pratica' || item.kind === 'exercicio') && !s.showEvidence) return false;
      return r.portfolio.visibility[item.id] !== false;
    });
    const external = r.portfolio.items
      .filter(i => r.portfolio.visibility['externo:' + i.id] !== false)
      .map(i => ({ id: 'externo:' + i.id, kind: 'externo', title: i.title,
        description: i.description, url: i.url || null, category: i.category || 'Projeto externo',
        at: i.createdAt || null }));
    const skills = [...new Set(evidence.filter(e => e.kind === 'certificado').map(e => e.title))];
    return {
      studentName: user.name || 'Aluno(a) AXJLearn',
      headline: s.headline || '', about: s.about || '',
      isPublic: s.public === true && Boolean(s.tokenHash),
      publicUrl: null, // token só aparece ao gerar; guardamos só o hash
      settings: { public: s.public === true, showCertificates: s.showCertificates,
        showProjects: s.showProjects, showEvidence: s.showEvidence },
      visibility: r.portfolio.visibility,
      items: [...evidence, ...external].sort((a, b) => (b.at || 0) - (a.at || 0)),
      externalItems: r.portfolio.items,
      skills,
      note: 'Privado por padrão. O link público só existe se você ativar e mostra apenas o que estiver visível aqui.',
    };
  }

  function achievementsOf(user) {
    const content = user.content || {};
    const demonstrated = Object.values(content.progress || {})
      .reduce((n, lessons) => n + Object.values(lessons || {}).filter(l => l && l.demonstrated).length, 0);
    const exercisesPassed = Object.values(content.exerciseResults || {}).filter(r => r && r.passed).length;
    const certs = ensureCertificates(user).filter(c => Number(c.score) >= 70).length;
    const projects = ((user.parte2 && user.parte2.projects) || []).length + ((user.state && user.state.projects) || []).length;
    const submissions = (content.submissions || []).length;
    const defs = [
      ['primeira-aula', 'Primeira aula demonstrada', 'Você demonstrou a primeira aula nos exercícios.', demonstrated, 1],
      ['dez-aulas', '10 aulas demonstradas', 'Dez aulas com aprendizagem demonstrada, não só abertas.', demonstrated, 10],
      ['cinquenta-aulas', '50 aulas demonstradas', 'Uma base sólida construída aula a aula.', demonstrated, 50],
      ['exercicios', 'Prática constante', '10 conjuntos de exercícios aprovados no servidor.', exercisesPassed, 10],
      ['primeiro-certificado', 'Primeiro certificado', 'Domínio demonstrado em avaliação final + desafio.', certs, 1],
      ['tres-certificados', 'Três certificados', 'Três cursos concluídos demonstrando.', certs, 3],
      ['primeiro-projeto', 'Mão na massa', 'Primeiro projeto criado no Aprender Fazendo ou no seu espaço.', projects, 1],
      ['primeira-pratica', 'Mostrou o que fez', 'Primeira prática enviada como evidência.', submissions, 1],
    ];
    return {
      note: 'Conquistas são suas, sem ranking e sem comparação com ninguém.',
      items: defs.map(([id, title, description, current, goal]) => ({
        id, title, description, current, goal, unlocked: current >= goal,
        progressPercent: Math.min(100, Math.round(current / goal * 100)),
      })),
    };
  }

  function reportOf(user) {
    const content = user.content || {};
    const courses = [];
    for (const course of contentApi.COURSES) {
      if (course.status !== 'publicado') continue;
      const p = contentApi.progressOf(user, course);
      const assessment = (user.state && user.state.assessments || {})[course.id] || null;
      const cert = ensureCertificates(user).find(c => c.courseId === course.id && Number(c.score) >= 70);
      if (!p.enrolled && !p.lessonsDemonstrated.length && !assessment && !cert) continue;
      courses.push({ courseId: course.id, title: course.title, etapa: course.etapaRotulo,
        demonstrated: p.lessonsDemonstrated.length, viewed: p.lessonsViewed.length,
        total: p.total, percent: p.percent,
        bestScore: assessment ? assessment.bestScore : null,
        attempts: assessment ? assessment.attempts : 0,
        certificate: cert ? { score: cert.score, issuedAt: cert.issuedAt, verificationCode: cert.verificationCode } : null });
    }
    courses.sort((a, b) => b.percent - a.percent || a.title.localeCompare(b.title));
    const evidence = evidenceOf(user);
    const totals = {
      coursesStarted: courses.length,
      lessonsDemonstrated: courses.reduce((n, c) => n + c.demonstrated, 0),
      lessonsViewed: courses.reduce((n, c) => n + c.viewed, 0),
      certificates: evidence.filter(e => e.kind === 'certificado').length,
      projects: evidence.filter(e => e.kind.startsWith('projeto')).length,
      practices: evidence.filter(e => e.kind === 'pratica').length,
      exercisesPassed: evidence.filter(e => e.kind === 'exercicio').length,
    };
    const nextSteps = courses.filter(c => !c.certificate)
      .slice(0, 5).map(c => c.percent >= 80
        ? 'Você já demonstrou ' + c.percent + '% de ' + c.title + ': vale tentar a avaliação final quando se sentir pronta.'
        : 'Continuar ' + c.title + ' (' + c.demonstrated + ' de ' + c.total + ' aulas demonstradas).');
    return { generatedAt: now(), totals, courses, recentEvidence: evidence.slice(0, 20), nextSteps,
      note: 'Percentuais contam aprendizagem demonstrada em exercícios corrigidos no servidor. Abrir ou marcar aula não conta como domínio.' };
  }

  /* ---------- gerenciador de motores da AXIA (sem simular offline) ---------- */
  function engineStatus(user, online) {
    const r = ensureRecords(user);
    const onlineAi = axiaConfigured();
    let chosen, limitation = null;
    if (r.engine.mode === 'convencional') chosen = 'convencional';
    else if (r.engine.mode === 'local') {
      chosen = online && onlineAi ? 'online' : 'convencional';
      limitation = 'O motor local offline ainda não está instalado: ele chega na atualização do aplicativo Android, com download opcional do modelo e teste no seu aparelho. Até lá, nada é simulado como IA offline.';
    } else if (online === false) {
      chosen = 'convencional';
      limitation = 'Sem internet: cursos baixados, exercícios e biblioteca local funcionam; conversa com IA espera a conexão ou o motor local do aplicativo.';
    } else if (onlineAi) chosen = 'online';
    else {
      chosen = 'convencional';
      limitation = 'A AXIA online ainda não está ligada neste servidor; o ensino convencional (aulas, exercícios, correções e biblioteca) funciona inteiro.';
    }
    return {
      mode: r.engine.mode, chosen, limitation,
      engines: [
        { id: 'online', label: 'AXIA online', available: onlineAi,
          note: onlineAi ? 'Modelo conectado no servidor.' : 'Depende de chave/modelo cadastrados no servidor.' },
        { id: 'convencional', label: 'Ensino convencional sem IA', available: true,
          note: 'Aulas, exercícios, correções, avaliações, biblioteca e offline.' },
        { id: 'local', label: 'AXIA local offline (aplicativo)', available: false,
          note: 'Download opcional separado do APK, na atualização final do Android, testado no aparelho.' },
      ],
      personality: r.engine.personality,
      localMemory: { ...r.engine.localMemory,
        note: 'A memória local fica neste aparelho/navegador; só sincroniza se você ligar a sincronização.' },
      localModels: LOCAL_MODELS.map(m => ({ ...m, preferred: m.id === r.engine.localModel.preferredId, installed: false })),
    };
  }

  /* ---------- pacote offline de curso ---------- */
  function offlinePackage(course) {
    const lessons = course.modules.flatMap(m => m.lessons.map(l => ({ ...l, moduleTitle: m.title })));
    return {
      kind: 'axjlearn-curso-offline', version: 1, assetVersion: assetVersion,
      downloadedAt: now(),
      course: { id: course.id, title: course.title, area: course.area, level: course.level,
        formato: course.formato, etapa: course.etapaRotulo, description: course.desc,
        syllabus: course.syllabus, objectives: course.objectives, workloadHours: course.workloadHours,
        references: course.references },
      modules: course.modules.map(m => ({ id: m.id, title: m.title, description: m.description,
        lessonIds: m.lessons.map(l => l.id) })),
      lessons: lessons.map(l => {
        const { exercises, ...rest } = l;
        return { ...rest, exercises: exercises.map(e => ({
          id: e.id, type: e.type, prompt: e.prompt, options: e.options || [], hint: e.hint,
          points: e.points,
          // Gabarito não viaja aberto: o aparelho confere o hash e o servidor
          // corrige de verdade na sincronização posterior.
          answerHash: e.type === 'multipla-escolha'
            ? sha256(course.id + '|' + l.id + '|' + e.id + '|' + e.answerIndex) : null,
          criteriaCount: (e.acceptedCriteria || []).length,
          commentedResolution: e.commentedResolution,
        })) };
      }),
      note: 'Estude offline; exercícios e práticas entram na fila e são corrigidos no servidor quando a internet voltar. Certificado nunca sai offline.',
    };
  }
  function offlineManifest(user) {
    const courses = contentApi.COURSES.filter(c => c.status === 'publicado').map(c => {
      const lessons = c.modules.reduce((n, m) => n + m.lessons.length, 0);
      return { id: c.id, title: c.title, etapa: c.etapaRotulo, lessons,
        enrolled: Boolean(user && user.content && user.content.enrollments && user.content.enrollments[c.id]) };
    });
    return { assetVersion, generatedAt: now(), courses,
      shell: ['/', '/styles.css', '/app.js', '/catalog.js', '/imagens.js', '/mae.js',
        '/estudos.js', '/expansao.js', '/parte2.js', '/modalidades.js', '/fontes.js',
        '/experiencia.js', '/arquivos.js', '/conexoes.js', '/registros.js', '/offline.js',
        '/registros.css', '/mae.css', '/imagens.css', '/experiencia.css', '/arquivos.css'],
      note: 'Baixe só os cursos que for estudar: aparelho fraco agradece. O pacote fica no aparelho e sincroniza depois.' };
  }

  /* Sincronização posterior da fila offline: idempotente por clientId.
     Exercício é corrigido aqui; cliente não forja domínio nem certificado. */
  function applyOfflineActions(user, actions) {
    const r = ensureRecords(user);
    const content = contentApi.ensureContent(user);
    const applied = [], duplicates = [], rejected = [];
    const seen = new Set(r.offline.processedIds);
    for (const action of (Array.isArray(actions) ? actions : []).slice(0, LIMITS.offlineActionsPerSync)) {
      const clientId = clean(action && action.clientId, 100);
      if (!clientId) { rejected.push({ clientId: null, erro: 'Ação sem clientId.' }); continue; }
      if (seen.has(clientId)) { duplicates.push(clientId); continue; }
      try {
        const type = clean(action.type, 40);
        const course = contentApi.byId(clean(action.courseId, 80));
        if (type === 'modality') {
          if (!course) throw new Error('Curso não encontrado.');
          contentApi.mergeContent(user, { modality: { [course.id]: { current: action.modality, updatedAt: action.at } } });
        } else if (type === 'lesson-viewed' || type === 'lesson-manual') {
          if (!course) throw new Error('Curso não encontrado.');
          const lesson = course.modules.flatMap(m => m.lessons).find(l => l.id === action.lessonId);
          if (!lesson) throw new Error('Aula não encontrada.');
          if (!content.progress[course.id]) content.progress[course.id] = {};
          const lp = content.progress[course.id][lesson.id] || {};
          lp.viewed = true;
          if (type === 'lesson-manual') lp.doneManual = action.status !== 'em-andamento';
          lp.updatedAt = Number(action.at) || now();
          content.progress[course.id][lesson.id] = lp;
          if (!content.enrollments[course.id]) content.enrollments[course.id] = { enrolledAt: now() };
        } else if (type === 'exercise-answers') {
          if (!course) throw new Error('Curso não encontrado.');
          const lesson = course.modules.flatMap(m => m.lessons).find(l => l.id === action.lessonId);
          if (!lesson) throw new Error('Aula não encontrada.');
          gradeOfflineExercises(user, course, lesson, action.answers || {});
        } else if (type === 'submission') {
          if (!course) throw new Error('Curso não encontrado.');
          contentApi.mergeContent(user, { submissions: [{
            id: clientId, courseId: course.id, lessonId: action.lessonId, kind: action.kind,
            name: action.name, text: action.text, checklist: action.checklist, createdAt: action.at }] });
        } else if (type === 'note') {
          const text = clean(action.text, 2000);
          if (!text) throw new Error('Anotação vazia.');
          user.state = user.state || {};
          if (!Array.isArray(user.state.notes)) user.state.notes = [];
          if (!user.state.notes.includes(text)) user.state.notes.push(text);
          user.state.updatedAt = now();
        } else throw new Error('Tipo de ação desconhecido: ' + type);
        seen.add(clientId); applied.push(clientId);
      } catch (e) { rejected.push({ clientId, erro: e.message }); }
    }
    r.offline.processedIds = [...seen].slice(-LIMITS.processedOfflineIds);
    r.offline.lastSyncAt = now();
    r.updatedAt = now(); content.updatedAt = now();
    saveDb();
    return { applied, duplicates, rejected, lastSyncAt: r.offline.lastSyncAt };
  }
  function gradeOfflineExercises(user, course, lesson, answers) {
    const content = contentApi.ensureContent(user);
    const semAcento = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let score = 0;
    for (const e of lesson.exercises) {
      const given = answers ? answers[e.id] : undefined;
      let correct = false;
      if (e.type === 'multipla-escolha') correct = Number(given) === e.answerIndex;
      else {
        const text = semAcento(String(given || ''));
        const hits = (e.acceptedCriteria || []).filter(k => text.includes(semAcento(k))).length;
        correct = text.trim().length >= 20 && hits >= Math.min(2, (e.acceptedCriteria || []).length);
      }
      if (correct) score += e.points;
    }
    const passed = score >= 70;
    const key = course.id + '|' + lesson.id;
    const prev = content.exerciseResults[key] || { attempts: 0, bestScore: 0 };
    content.exerciseResults[key] = { attempts: prev.attempts + 1,
      bestScore: Math.max(prev.bestScore, score), lastScore: score,
      passed: passed || prev.passed === true, lastAt: now(), origem: 'offline-sincronizado' };
    if (!content.progress[course.id]) content.progress[course.id] = {};
    const lp = content.progress[course.id][lesson.id] || {};
    lp.viewed = true;
    if (passed) lp.demonstrated = true;
    lp.updatedAt = now();
    content.progress[course.id][lesson.id] = lp;
    if (!content.enrollments[course.id]) content.enrollments[course.id] = { enrolledAt: now() };
    return { score, passed };
  }

  /* ---------- PDF simples e real (sem dependência) ---------- */
  function pdfEscape(s) {
    return String(s == null ? '' : s)
      .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '')
      .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  }
  function makePdf(lines, qrText) {
    const content = [];
    let y = 790;
    for (const line of lines) {
      const size = line.size || 12, x = line.x || 56;
      content.push('BT /F1 ' + size + ' Tf ' + x + ' ' + y + ' Td (' + pdfEscape(line.text) + ') Tj ET');
      y -= line.gap || (size + 8);
    }
    if (qrText && qrMatrix) {
      try {
        const matrix = qrMatrix(qrText);
        const rows = Array.isArray(matrix) ? matrix : (matrix.modules || matrix.data || []);
        const n = rows.length;
        if (n > 10) {
          const cell = Math.max(2, Math.floor(110 / n)), x0 = 56, y0 = Math.max(70, y - n * cell - 10);
          content.push('1 1 1 rg ' + (x0 - 8) + ' ' + (y0 - 8) + ' ' + (n * cell + 16) + ' ' + (n * cell + 16) + ' re f');
          content.push('0 0 0 rg');
          rows.forEach((row, ry) => {
            const cells = Array.isArray(row) ? row : String(row).split('');
            cells.forEach((v, rx) => {
              if (v === true || v === 1 || v === '1' || v === '#')
                content.push((x0 + rx * cell) + ' ' + (y0 + (n - 1 - ry) * cell) + ' ' + cell + ' ' + cell + ' re f');
            });
          });
        }
      } catch { /* PDF sai com código e link mesmo sem QR */ }
    }
    const stream = Buffer.from(content.join('\n'), 'latin1');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    ];
    let pdf = Buffer.from('%PDF-1.4\n', 'latin1');
    const offsets = [];
    objects.forEach((obj, i) => {
      offsets.push(pdf.length);
      pdf = Buffer.concat([pdf, Buffer.from((i + 1) + ' 0 obj\n' + obj + '\nendobj\n', 'latin1')]);
    });
    offsets.push(pdf.length);
    pdf = Buffer.concat([pdf,
      Buffer.from('5 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n', 'latin1'),
      stream, Buffer.from('\nendstream\nendobj\n', 'latin1')]);
    const xrefAt = pdf.length;
    let xref = 'xref\n0 6\n0000000000 65535 f \n';
    for (const off of offsets) xref += String(off).padStart(10, '0') + ' 00000 n \n';
    xref += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefAt + '\n%%EOF\n';
    return Buffer.concat([pdf, Buffer.from(xref, 'latin1')]);
  }
  function certificatePdf(user, cert, origin) {
    const pub = publicCertificate(user, cert, origin);
    return makePdf([
      { text: 'AXJLearn Cursos Livres', size: 13, gap: 34 },
      { text: 'Certificado de aprendizagem demonstrada', size: 22, gap: 42 },
      { text: pub.studentName, size: 18, gap: 30 },
      { text: 'demonstrou domínio em:', size: 12, gap: 26 },
      { text: pub.title, size: 18, gap: 34 },
      { text: 'Domínio demonstrado: ' + pub.score + '/100 (avaliação final + desafio, mínimo 70)', size: 12, gap: 24 },
      { text: 'Emitido em ' + new Date(pub.issuedAt).toLocaleDateString('pt-BR'), size: 12, gap: 24 },
      { text: 'Código de verificação: ' + pub.verificationCode, size: 13, gap: 24 },
      { text: 'Confira em: ' + pub.verifyUrl, size: 11, gap: 30 },
      { text: 'Desenvolvido por AXJ Creative', size: 11, gap: 20 },
    ], pub.verifyUrl);
  }

  function publicRecords(user, origin) {
    const r = ensureRecords(user);
    return {
      certificates: ensureCertificates(user).map(c => publicCertificate(user, c, origin)),
      portfolio: portfolioOf(user, origin),
      achievements: achievementsOf(user),
      report: reportOf(user),
      engine: engineStatus(user, true),
      offline: { lastSyncAt: r.offline.lastSyncAt, processedCount: r.offline.processedIds.length },
      limits: LIMITS,
    };
  }

  function mergeRecords(user, incoming) {
    const r = ensureRecords(user);
    if (!incoming || typeof incoming !== 'object') return r;
    if (incoming.engine) updateEngine(user, incoming.engine, true);
    if (incoming.portfolio) updatePortfolioSettings(user, incoming.portfolio.settings || incoming.portfolio, true);
    return r;
  }
  function bad(message) { const e = new Error(message); e.status = 400; return e; }
  function updateEngine(user, body, fromSync) {
    const r = ensureRecords(user);
    const b = body && typeof body === 'object' ? body : {};
    if (b.mode !== undefined) {
      if (!ENGINE_MODES.includes(b.mode)) throw bad('Modo de motor desconhecido.');
      r.engine.mode = b.mode;
    }
    if (b.personality) {
      for (const [k, opts] of Object.entries(PERSONALITY_FIELDS)) {
        if (b.personality[k] === undefined) continue;
        if (!opts.includes(b.personality[k])) throw bad('Preferência de personalidade inválida: ' + k);
        r.engine.personality[k] = b.personality[k];
      }
    }
    if (b.localMemory) {
      r.engine.localMemory.enabled = b.localMemory.enabled === true;
      r.engine.localMemory.syncToAccount = b.localMemory.syncToAccount === true;
    }
    if (b.localModel && b.localModel.preferredId !== undefined) {
      if (!LOCAL_MODELS.some(m => m.id === b.localModel.preferredId)) throw bad('Modelo local desconhecido.');
      r.engine.localModel.preferredId = b.localModel.preferredId;
    }
    r.engine.updatedAt = now(); r.updatedAt = now();
    if (!fromSync) saveDb();
    return engineStatus(user, true);
  }
  function updatePortfolioSettings(user, body, fromSync) {
    const r = ensureRecords(user);
    const b = body && typeof body === 'object' ? body : {};
    const s = r.portfolio.settings;
    if (b.headline !== undefined) s.headline = clean(b.headline, LIMITS.headline);
    if (b.about !== undefined) s.about = clean(b.about, LIMITS.about);
    for (const k of ['showCertificates', 'showProjects', 'showEvidence'])
      if (b[k] !== undefined) s[k] = b[k] === true;
    if (b.visibility && typeof b.visibility === 'object') {
      for (const [id, v] of Object.entries(b.visibility).slice(0, 500))
        r.portfolio.visibility[clean(id, 160)] = v !== false;
    }
    s.updatedAt = now(); r.updatedAt = now();
    if (!fromSync) saveDb();
    return portfolioOf(user);
  }

  function pageShell(title, bodyHtml) {
    return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + escHtml(title) + ' · AXJLearn</title>' +
      '<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#faf7f1;color:#1c1a24}' +
      'main{max-width:720px;margin:0 auto;padding:28px 18px 48px}.cartao{background:#fff;border:1px solid #e7dfd0;border-radius:22px;padding:26px}' +
      '.selo{display:inline-block;background:#0e7c7b;color:#fff;border-radius:99px;padding:5px 12px;font-weight:700;font-size:.85rem}' +
      '.selo.ruim{background:#c2431f}h1{line-height:1.15}.sub{opacity:.72;line-height:1.55}.qr{width:180px;height:180px}' +
      'li{margin:10px 0;line-height:1.5}a{color:#c2431f}</style></head><body><main>' + bodyHtml +
      '<p class="sub">AXJLearn Cursos Livres · Desenvolvido por AXJ Creative</p></main></body></html>';
  }
  function verifyPage(code, origin) {
    const found = findCertificateByCode(code);
    if (!found || Number(found.cert.score) < 70 || found.cert.status !== 'valido') {
      return { status: 404, html: pageShell('Certificado não encontrado',
        '<div class="cartao"><span class="selo ruim">Não verificado</span>' +
        '<h1>Certificado não encontrado</h1><p class="sub">O código <strong>' + escHtml(normalizeCode(code)) +
        '</strong> não corresponde a um certificado válido do AXJLearn. Confira se digitou o código inteiro, ' +
        'do jeito que está no certificado.</p></div>') };
    }
    const pub = publicCertificate(found.user, found.cert, origin);
    let qr = '';
    if (qrSvg) { try { qr = qrSvg(pub.verifyUrl, { label: 'QR de verificação do certificado ' + pub.verificationCode }); } catch {} }
    return { status: 200, html: pageShell('Certificado verificado',
      '<div class="cartao"><span class="selo">Certificado válido</span>' +
      '<h1>' + escHtml(pub.studentName) + '</h1>' +
      '<p>demonstrou domínio em <strong>' + escHtml(pub.title) + '</strong> · ' + pub.score + '/100</p>' +
      '<p class="sub">Emitido em ' + new Date(pub.issuedAt).toLocaleDateString('pt-BR') + '. ' +
      escHtml(pub.criterion) + '</p>' +
      '<p><strong>Código:</strong> ' + escHtml(pub.verificationCode) + '</p>' +
      (qr ? '<div class="qr" role="img" aria-label="QR de verificação">' + qr + '</div>' : '') +
      '</div>') };
  }
  function findPortfolioByToken(token) {
    const hash = sha256(String(token || ''));
    for (const user of users()) {
      const r = ensureRecords(user);
      if (r.portfolio.settings.public === true && r.portfolio.settings.tokenHash === hash) return user;
    }
    return null;
  }
  function portfolioPage(token, origin) {
    const user = findPortfolioByToken(token);
    if (!user) return { status: 404, html: pageShell('Portfólio não encontrado',
      '<div class="cartao"><h1>Portfólio não encontrado</h1><p class="sub">Este link não está ativo. ' +
      'Portfólios do AXJLearn são privados por padrão e só aparecem quando a pessoa ativa o link.</p></div>') };
    const p = portfolioOf(user, origin);
    const items = p.items.map(i => '<li><strong>' + escHtml(i.title) + '</strong>' +
      (i.description ? '<br><span class="sub">' + escHtml(i.description) + '</span>' : '') +
      (i.verificationCode ? '<br><a href="' + escHtml(origin + '/verificar/' + i.verificationCode) +
        '">Verificar certificado ' + escHtml(i.verificationCode) + '</a>' : '') +
      (i.url ? '<br><a href="' + escHtml(i.url) + '" rel="noopener noreferrer">Abrir projeto</a>' : '') +
      '</li>').join('');
    return { status: 200, html: pageShell('Portfólio de ' + p.studentName,
      '<div class="cartao"><span class="selo">Portfólio AXJLearn</span><h1>' + escHtml(p.studentName) + '</h1>' +
      (p.headline ? '<p><strong>' + escHtml(p.headline) + '</strong></p>' : '') +
      (p.about ? '<p class="sub">' + escHtml(p.about) + '</p>' : '') +
      (p.skills.length ? '<p class="sub">Certificados demonstrados: ' + escHtml(p.skills.join(' · ')) + '</p>' : '') +
      '<ul>' + (items || '<li>Nenhum item visível ainda.</li>') + '</ul></div>') };
  }

  async function handle(req, res, url, user, { sendJson, readBody, rateLimited }) {
    const route = url.pathname;
    const origin = (req.headers['x-forwarded-proto'] || 'http') + '://' + (req.headers.host || 'localhost');
    const sendHtml = (status, html) => {
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : html);
    };
    const sendBuffer = (buffer, type, filename) => {
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': buffer.length,
        'Content-Disposition': 'attachment; filename="' + filename + '"', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : buffer);
    };

    /* público: verificação e portfólio por link (sem conta) */
    const verifyApi = route.match(/^\/api\/certificates\/verify\/([A-Za-z0-9-]+)$/);
    if (verifyApi && req.method === 'GET') {
      if (rateLimited('verify:' + (req.socket.remoteAddress || 'ip'), 60, 10 * 60e3))
        return sendJson(req, res, 429, { ok: false, erro: 'Muitas verificações seguidas. Espera um pouquinho.' });
      const found = findCertificateByCode(verifyApi[1]);
      if (!found || Number(found.cert.score) < 70 || found.cert.status !== 'valido')
        return sendJson(req, res, 404, { ok: false, valid: false, erro: 'Certificado não encontrado ou sem domínio demonstrado.' });
      return sendJson(req, res, 200, { ok: true, valid: true, certificate: publicCertificate(found.user, found.cert, origin) });
    }
    const verifyPageMatch = route.match(/^\/verificar\/([A-Za-z0-9-]+)$/);
    if (verifyPageMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const page = verifyPage(verifyPageMatch[1], origin);
      return sendHtml(page.status, page.html);
    }
    const portfolioPageMatch = route.match(/^\/portfolio\/([A-Za-z0-9_-]{16,80})$/);
    if (portfolioPageMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const page = portfolioPage(portfolioPageMatch[1], origin);
      return sendHtml(page.status, page.html);
    }
    const portfolioApi = route.match(/^\/api\/portfolio\/public\/([A-Za-z0-9_-]{16,80})$/);
    if (portfolioApi && req.method === 'GET') {
      const owner = findPortfolioByToken(portfolioApi[1]);
      if (!owner) return sendJson(req, res, 404, { ok: false, erro: 'Portfólio não encontrado ou link desativado.' });
      const p = portfolioOf(owner, origin);
      return sendJson(req, res, 200, { ok: true, portfolio: { studentName: p.studentName,
        headline: p.headline, about: p.about, skills: p.skills, items: p.items } });
    }

    if (!user) return sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro.' });
    const r = ensureRecords(user);
    try {
      if (route === '/api/records' && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, records: publicRecords(user, origin) });
      if (route === '/api/records/report' && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, report: reportOf(user) });
      if (route === '/api/records/achievements' && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, achievements: achievementsOf(user) });
      if (route === '/api/records/engine' && req.method === 'GET') {
        const online = url.searchParams.get('online') !== '0';
        return sendJson(req, res, 200, { ok: true, engine: engineStatus(user, online) });
      }
      if (route === '/api/records/engine' && req.method === 'PUT') {
        const b = await readBody(req);
        return sendJson(req, res, 200, { ok: true, engine: updateEngine(user, b) });
      }
      if (route === '/api/records/portfolio' && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, portfolio: portfolioOf(user, origin) });
      if (route === '/api/records/portfolio' && req.method === 'PUT') {
        const b = await readBody(req);
        return sendJson(req, res, 200, { ok: true, portfolio: updatePortfolioSettings(user, b) });
      }
      if (route === '/api/records/portfolio/public-link' && req.method === 'POST') {
        const b = await readBody(req);
        if (b.enabled === true) {
          const token = crypto.randomBytes(24).toString('base64url');
          r.portfolio.settings.public = true;
          r.portfolio.settings.tokenHash = sha256(token);
          r.portfolio.settings.updatedAt = now(); r.updatedAt = now(); saveDb();
          return sendJson(req, res, 200, { ok: true, public: true,
            publicUrl: origin + '/portfolio/' + token,
            note: 'Guarde este link: por segurança ele não fica guardado em texto puro e gerar outro invalida o anterior.' });
        }
        r.portfolio.settings.public = false;
        r.portfolio.settings.tokenHash = null;
        r.portfolio.settings.updatedAt = now(); r.updatedAt = now(); saveDb();
        return sendJson(req, res, 200, { ok: true, public: false, publicUrl: null });
      }
      if (route === '/api/records/portfolio/items' && req.method === 'POST') {
        const b = await readBody(req);
        const title = clean(b.title, LIMITS.itemTitle);
        if (!title) throw bad('Dá um título pro projeto externo.');
        const itemUrl = clean(b.url, 500);
        if (itemUrl && !/^https?:\/\/[^\s]+$/i.test(itemUrl)) throw bad('Link do projeto precisa começar com http ou https.');
        if (r.portfolio.items.length >= LIMITS.portfolioItems) throw bad('Limite de itens externos atingido.');
        const item = { id: crypto.randomUUID(), title,
          description: clean(b.description, LIMITS.itemDescription),
          url: itemUrl || null, category: clean(b.category, 80) || 'Projeto externo',
          createdAt: now(), updatedAt: now() };
        r.portfolio.items.push(item); r.updatedAt = now(); saveDb();
        return sendJson(req, res, 201, { ok: true, item, portfolio: portfolioOf(user, origin) });
      }
      const itemMatch = route.match(/^\/api\/records\/portfolio\/items\/([A-Za-z0-9-]{8,80})$/);
      if (itemMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
        const item = r.portfolio.items.find(i => i.id === itemMatch[1]);
        if (!item) return sendJson(req, res, 404, { ok: false, erro: 'Item não encontrado.' });
        if (req.method === 'DELETE') {
          r.portfolio.items = r.portfolio.items.filter(i => i.id !== item.id);
          r.portfolio.deletedItems = [...r.portfolio.deletedItems.filter(d => d.id !== item.id),
            { id: item.id, deletedAt: now() }].slice(-200);
        } else {
          const b = await readBody(req);
          if (b.title !== undefined) item.title = clean(b.title, LIMITS.itemTitle) || item.title;
          if (b.description !== undefined) item.description = clean(b.description, LIMITS.itemDescription);
          if (b.category !== undefined) item.category = clean(b.category, 80) || item.category;
          if (b.url !== undefined) {
            const itemUrl = clean(b.url, 500);
            if (itemUrl && !/^https?:\/\/[^\s]+$/i.test(itemUrl)) throw bad('Link precisa começar com http ou https.');
            item.url = itemUrl || null;
          }
          item.updatedAt = now();
        }
        r.updatedAt = now(); saveDb();
        return sendJson(req, res, 200, { ok: true, portfolio: portfolioOf(user, origin) });
      }
      if (route === '/api/records/portfolio/export' && req.method === 'GET') {
        const format = clean(url.searchParams.get('format'), 10) || 'json';
        const p = portfolioOf(user, origin);
        if (format === 'pdf') {
          const lines = [
            { text: 'Portfólio AXJLearn', size: 13, gap: 30 },
            { text: p.studentName, size: 20, gap: 28 },
            ...(p.headline ? [{ text: p.headline, size: 13, gap: 24 }] : []),
            ...(p.about ? [{ text: p.about.slice(0, 110), size: 11, gap: 26 }] : []),
            ...p.items.slice(0, 18).map(i => ({ text: '- ' + i.title + (i.score ? ' (' + i.score + '/100)' : ''), size: 11, gap: 18 })),
            { text: 'Privado por padrão · AXJLearn Cursos Livres · AXJ Creative', size: 10, gap: 20 },
          ];
          return sendBuffer(makePdf(lines), 'application/pdf', 'portfolio-axjlearn.pdf');
        }
        if (format === 'html') {
          const page = portfolioPageHtml(p, origin);
          return sendBuffer(Buffer.from(page, 'utf8'), 'text/html; charset=utf-8', 'portfolio-axjlearn.html');
        }
        return sendBuffer(Buffer.from(JSON.stringify({ portfolio: p, exportedAt: new Date().toISOString() }, null, 2), 'utf8'),
          'application/json; charset=utf-8', 'portfolio-axjlearn.json');
      }
      const certMatch = route.match(/^\/api\/records\/certificates\/([A-Za-z0-9-]{3,80})\/(pdf|qr\.svg)$/);
      if (certMatch && req.method === 'GET') {
        const cert = ensureCertificates(user).find(c => c.id === certMatch[1]);
        if (!cert || Number(cert.score) < 70 || cert.status !== 'valido')
          return sendJson(req, res, 404, { ok: false, erro: 'Certificado válido não encontrado nesta conta. Sem domínio demonstrado, sem certificado.' });
        const pub = publicCertificate(user, cert, origin);
        if (certMatch[2] === 'pdf')
          return sendBuffer(certificatePdf(user, cert, origin), 'application/pdf',
            'certificado-' + cert.courseId + '.pdf');
        if (!qrSvg) return sendJson(req, res, 503, { ok: false, erro: 'QR ainda não disponível neste servidor; use o código e o link de verificação.' });
        return sendBuffer(Buffer.from(qrSvg(pub.verifyUrl, { label: 'Verificar certificado ' + pub.verificationCode }), 'utf8'),
          'image/svg+xml; charset=utf-8', 'qr-certificado.svg');
      }
      if (route === '/api/offline/manifest' && req.method === 'GET')
        return sendJson(req, res, 200, { ok: true, manifest: offlineManifest(user) });
      const pkgMatch = route.match(/^\/api\/offline\/courses\/([a-z0-9-]+)\/package$/);
      if (pkgMatch && req.method === 'GET') {
        const course = contentApi.byId(pkgMatch[1]);
        if (!course || course.status !== 'publicado')
          return sendJson(req, res, 404, { ok: false, erro: 'Curso publicado não encontrado pra baixar.' });
        return sendJson(req, res, 200, { ok: true, package: offlinePackage(course) });
      }
      if (route === '/api/offline/sync-queue' && req.method === 'POST') {
        if (rateLimited('offline-sync:' + user.id, 60, 10 * 60e3))
          return sendJson(req, res, 429, { ok: false, erro: 'Muitas sincronizações seguidas. Espera um pouquinho.' });
        const b = await readBody(req, 2 * 1024 * 1024);
        const result = applyOfflineActions(user, b.actions);
        return sendJson(req, res, 200, { ok: true, ...result, records: publicRecords(user, origin) });
      }
    } catch (e) {
      return sendJson(req, res, e.status || 400, { ok: false, erro: e.message });
    }
    return sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho.' });
  }
  function portfolioPageHtml(p, origin) {
    const items = p.items.map(i => '<li><strong>' + escHtml(i.title) + '</strong>' +
      (i.description ? '<br>' + escHtml(i.description) : '') +
      (i.verificationCode ? '<br><a href="' + escHtml(origin + '/verificar/' + i.verificationCode) + '">Verificar certificado</a>' : '') +
      '</li>').join('');
    return pageShell('Portfólio de ' + p.studentName,
      '<div class="cartao"><h1>' + escHtml(p.studentName) + '</h1>' +
      (p.headline ? '<p><strong>' + escHtml(p.headline) + '</strong></p>' : '') +
      (p.about ? '<p class="sub">' + escHtml(p.about) + '</p>' : '') +
      '<ul>' + items + '</ul></div>');
  }

  return { emptyRecords, ensureRecords, ensureCertificates, publicRecords, mergeRecords,
    portfolioOf, achievementsOf, reportOf, engineStatus, updateEngine,
    offlineManifest, offlinePackage, applyOfflineActions, findCertificateByCode,
    publicCertificate, certificatePdf, makePdf, handle, LIMITS, ENGINE_MODES, LOCAL_MODELS };
}

module.exports = { createRecords, emptyRecords, LIMITS, ENGINE_MODES, LOCAL_MODELS, normalizeCode };
