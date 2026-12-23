'use strict';
/* AXJLearn — Expansão Parte 1: diagnóstico inicial, perfil inteligente com
   controle de memórias, mapa de aprendizagem e radar de dificuldades.
   Integrado ao existente: Meus Estudos (disciplinas/domínio/radar do
   dashboard), estado do aluno (progresso/cursos/certificados do servidor)
   e memória autorizada (/api/memory). Sem pagamento; certificado segue só
   demonstrando (fora desta parte). Assunto é texto livre: exemplos nunca
   são lista fechada. Merge por id/updatedAt com tombstones, sem apagar o
   que um sync antigo não conhece. */
const crypto = require('crypto');

const COLLECTIONS = ['learningMapNodes', 'learningMapEdges', 'radarSignals', 'diagnosticAnswers'];
const LIMITS = { learningMapNodes: 500, learningMapEdges: 1000, radarSignals: 500, diagnosticAnswers: 200 };
const ID_RE = /^[A-Za-z0-9._:-]{1,100}$/;

function createExpansion(deps) {
  const clean = deps.clean;
  const now = () => Date.now();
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
  const stableId = (prefix, text) =>
    prefix + '-' + crypto.createHash('sha1').update(String(text).toLowerCase().trim()).digest('hex').slice(0, 16);

  function emptyProfile() {
    return {
      displayName: '', goals: [], interests: [], strengths: [], difficulties: [],
      knowledge: [], /* [{topic, level, confidence}] */
      learningModes: [], /* ler/ouvir/assistir/praticar/conversar ou texto livre */
      pace: '', dailyMinutes: null, sessionMinutes: null, preferredTimes: [],
      accessibilityNeeds: [], language: 'pt-BR', contextNotes: '',
      memoryControl: { useProfileInAxia: true, useMemoryInAxia: false },
      updatedAt: null,
    };
  }
  function emptyDiagnostic() {
    return {
      status: 'nao-iniciado', goal: '', topic: '', currentLevel: '', targetLevel: '',
      learningModes: [], timeAvailable: '', dailyMinutes: null,
      strengths: [], difficulties: [], priorKnowledge: [], blockers: [],
      answers: [], summary: '', summarySource: '', recommendations: [], recommendationsSource: '',
      confidence: null, completedAt: null, updatedAt: null,
    };
  }
  function emptyExpansion() {
    return {
      profile: emptyProfile(), diagnostic: emptyDiagnostic(),
      learningMap: { nodes: [], edges: [] }, radarSignals: [],
      deleted: [], updatedAt: null,
    };
  }
  function ensureExpansion(user) {
    if (!user.expansion || typeof user.expansion !== 'object') user.expansion = emptyExpansion();
    const e = user.expansion;
    if (!e.profile || typeof e.profile !== 'object') e.profile = emptyProfile();
    e.profile = { ...emptyProfile(), ...e.profile };
    e.profile.memoryControl = { ...emptyProfile().memoryControl, ...(e.profile.memoryControl || {}) };
    if (!e.diagnostic || typeof e.diagnostic !== 'object') e.diagnostic = emptyDiagnostic();
    e.diagnostic = { ...emptyDiagnostic(), ...e.diagnostic };
    if (!Array.isArray(e.diagnostic.answers)) e.diagnostic.answers = [];
    if (!e.learningMap || typeof e.learningMap !== 'object') e.learningMap = { nodes: [], edges: [] };
    if (!Array.isArray(e.learningMap.nodes)) e.learningMap.nodes = [];
    if (!Array.isArray(e.learningMap.edges)) e.learningMap.edges = [];
    if (!Array.isArray(e.radarSignals)) e.radarSignals = [];
    if (!Array.isArray(e.deleted)) e.deleted = [];
    return e;
  }

  /* ---------- sanitização (validação: tipo errado = erro, não silêncio) ---------- */
  function bad(msg) { const e = new Error(msg); e.status = 400; return e; }
  function checkList(raw, field) {
    if (raw[field] !== undefined && !Array.isArray(raw[field])) throw bad(field + ' precisa ser uma lista.');
  }
  function sanitizeKnowledge(v) {
    if (!Array.isArray(v)) return [];
    return v.slice(0, 60).map(k => {
      if (typeof k === 'string') return { topic: clean(k, 200), level: '', confidence: null };
      if (!k || typeof k !== 'object') return null;
      return {
        topic: clean(k.topic || k.title, 200), level: clean(k.level, 60),
        confidence: k.confidence == null ? null : Math.round(clampNum(k.confidence, 0, 100, 0)),
      };
    }).filter(k => k && k.topic);
  }
  function sanitizeProfile(raw, existing) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw bad('profile inválido.');
    for (const f of ['goals', 'interests', 'strengths', 'difficulties', 'knowledge', 'learningModes', 'preferredTimes', 'accessibilityNeeds']) checkList(raw, f);
    if (raw.memoryControl !== undefined && (typeof raw.memoryControl !== 'object' || !raw.memoryControl)) throw bad('profile.memoryControl inválido.');
    const base = existing || emptyProfile();
    const mc = raw.memoryControl || {};
    return {
      displayName: raw.displayName !== undefined ? clean(raw.displayName, 80) : base.displayName,
      goals: raw.goals !== undefined ? strList(raw.goals, 30, 300) : base.goals,
      interests: raw.interests !== undefined ? strList(raw.interests, 30, 200) : base.interests,
      strengths: raw.strengths !== undefined ? strList(raw.strengths, 30, 200) : base.strengths,
      difficulties: raw.difficulties !== undefined ? strList(raw.difficulties, 30, 200) : base.difficulties,
      knowledge: raw.knowledge !== undefined ? sanitizeKnowledge(raw.knowledge) : base.knowledge,
      learningModes: raw.learningModes !== undefined ? strList(raw.learningModes, 12, 60) : base.learningModes,
      pace: raw.pace !== undefined ? clean(raw.pace, 120) : base.pace,
      dailyMinutes: raw.dailyMinutes !== undefined
        ? (raw.dailyMinutes == null ? null : Math.round(clampNum(raw.dailyMinutes, 1, 1440, 30))) : base.dailyMinutes,
      sessionMinutes: raw.sessionMinutes !== undefined
        ? (raw.sessionMinutes == null ? null : Math.round(clampNum(raw.sessionMinutes, 1, 720, 25))) : base.sessionMinutes,
      preferredTimes: raw.preferredTimes !== undefined ? strList(raw.preferredTimes, 14, 60) : base.preferredTimes,
      accessibilityNeeds: raw.accessibilityNeeds !== undefined ? strList(raw.accessibilityNeeds, 20, 200) : base.accessibilityNeeds,
      language: raw.language !== undefined ? clean(raw.language, 20) || 'pt-BR' : base.language,
      contextNotes: raw.contextNotes !== undefined ? clean(raw.contextNotes, 2000) : base.contextNotes,
      memoryControl: {
        useProfileInAxia: mc.useProfileInAxia !== undefined ? mc.useProfileInAxia === true : base.memoryControl.useProfileInAxia,
        useMemoryInAxia: mc.useMemoryInAxia !== undefined ? mc.useMemoryInAxia === true
          : (mc.enabled !== undefined ? mc.enabled === true : base.memoryControl.useMemoryInAxia),
      },
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeAnswer(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const merged = existing ? { ...existing, ...raw } : raw;
    const answer = clean(merged.answer, 4000);
    const question = clean(merged.question, 600);
    if (!answer && !question) return null;
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      question, answer,
      topic: clean(merged.topic, 200),
      score: merged.score == null ? null : clampNum(merged.score, 0, 100, null),
      confidence: merged.confidence == null ? null : Math.round(clampNum(merged.confidence, 0, 100, 0)),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  const DIAG_STATUS = ['nao-iniciado', 'em-andamento', 'concluido'];
  function sanitizeDiagnostic(raw, existing) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw bad('diagnostic inválido.');
    for (const f of ['learningModes', 'strengths', 'difficulties', 'priorKnowledge', 'blockers', 'answers', 'recommendations']) checkList(raw, f);
    const base = existing || emptyDiagnostic();
    const status = raw.status !== undefined
      ? (DIAG_STATUS.includes(clean(raw.status, 30)) ? clean(raw.status, 30) : base.status) : base.status;
    return {
      status,
      goal: raw.goal !== undefined ? clean(raw.goal, 300) : base.goal,
      topic: raw.topic !== undefined ? clean(raw.topic, 300) : base.topic,
      currentLevel: raw.currentLevel !== undefined ? clean(raw.currentLevel, 120) : base.currentLevel,
      targetLevel: raw.targetLevel !== undefined ? clean(raw.targetLevel, 120) : base.targetLevel,
      learningModes: raw.learningModes !== undefined ? strList(raw.learningModes, 12, 60) : base.learningModes,
      timeAvailable: raw.timeAvailable !== undefined ? clean(raw.timeAvailable, 120) : base.timeAvailable,
      dailyMinutes: raw.dailyMinutes !== undefined
        ? (raw.dailyMinutes == null ? null : Math.round(clampNum(raw.dailyMinutes, 1, 1440, 30))) : base.dailyMinutes,
      strengths: raw.strengths !== undefined ? strList(raw.strengths, 30, 200) : base.strengths,
      difficulties: raw.difficulties !== undefined ? strList(raw.difficulties, 30, 200) : base.difficulties,
      priorKnowledge: raw.priorKnowledge !== undefined ? strList(raw.priorKnowledge, 30, 300) : base.priorKnowledge,
      blockers: raw.blockers !== undefined ? strList(raw.blockers, 20, 300) : base.blockers,
      answers: base.answers, /* respostas mesclam à parte, por id */
      summary: raw.summary !== undefined ? clean(raw.summary, 4000) : base.summary,
      summarySource: raw.summary !== undefined && clean(raw.summary, 10) ? 'cliente' : base.summarySource,
      recommendations: raw.recommendations !== undefined ? strList(raw.recommendations, 20, 500) : base.recommendations,
      recommendationsSource: raw.recommendations !== undefined && raw.recommendations.length ? 'cliente' : (base.recommendationsSource || ''),
      confidence: raw.confidence !== undefined
        ? (raw.confidence == null ? null : Math.round(clampNum(raw.confidence, 0, 100, 0))) : base.confidence,
      completedAt: status === 'concluido' ? (dateMs(raw.completedAt) || base.completedAt || now()) : (raw.completedAt !== undefined ? dateMs(raw.completedAt) : base.completedAt),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  const NODE_STATUS = ['nao-iniciado', 'em-progresso', 'dominado', 'revisar', 'bloqueado'];
  function sanitizeNode(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const title = clean(m.title || m.label, 240);
    if (!title) return null;
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      title, type: clean(m.type || m.kind, 60) || 'topico', topic: clean(m.topic, 240),
      subjectId: clean(m.subjectId, 100), formationId: clean(m.formationId, 100),
      courseId: clean(m.courseId, 100), parentId: clean(m.parentId, 100),
      status: NODE_STATUS.includes(clean(m.status, 30)) ? clean(m.status, 30) : 'nao-iniciado',
      mastery: m.mastery == null ? null : Math.round(clampNum(m.mastery, 0, 100, 0)),
      confidence: m.confidence == null ? null : Math.round(clampNum(m.confidence, 0, 100, 0)),
      x: m.x == null ? null : clampNum(m.x, -10000, 10000, null),
      y: m.y == null ? null : clampNum(m.y, -10000, 10000, null),
      source: clean(m.source, 60) || 'manual', notes: clean(m.notes, 2000),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeEdge(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const from = clean(m.from, 100), to = clean(m.to, 100);
    if (!from || !to || from === to) return null;
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : stableId('edge', from + '>' + to)),
      from, to, label: clean(m.label, 160), type: clean(m.type, 60) || 'leva-a',
      source: clean(m.source, 60) || 'manual',
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeSignal(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const topic = clean(m.topic || m.title, 300);
    if (!topic) return null;
    const severity = Math.round(clampNum(m.severity, 1, 5, m.score != null ? Math.max(1, Math.ceil(clampNum(m.score, 0, 100, 40) / 20)) : 3));
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      topic, subjectId: clean(m.subjectId, 100), formationId: clean(m.formationId, 100),
      courseId: clean(m.courseId, 100),
      source: clean(m.source, 60) || 'manual',
      severity, score: m.score == null ? severity * 20 : Math.round(clampNum(m.score, 0, 100, severity * 20)),
      status: ['ativo', 'observando', 'resolvido'].includes(clean(m.status, 20)) ? clean(m.status, 20) : 'ativo',
      evidence: clean(m.evidence, 1000), recommendation: clean(m.recommendation, 1000),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      lastSeenAt: dateMs(m.lastSeenAt) || dateMs(raw.updatedAt) || now(),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  const SANITIZERS = {
    learningMapNodes: sanitizeNode, learningMapEdges: sanitizeEdge,
    radarSignals: sanitizeSignal, diagnosticAnswers: sanitizeAnswer,
  };
  function collectionOf(e, name) {
    if (name === 'learningMapNodes') return e.learningMap.nodes;
    if (name === 'learningMapEdges') return e.learningMap.edges;
    if (name === 'radarSignals') return e.radarSignals;
    return e.diagnostic.answers;
  }
  function setCollection(e, name, list) {
    if (name === 'learningMapNodes') e.learningMap.nodes = list;
    else if (name === 'learningMapEdges') e.learningMap.edges = list;
    else if (name === 'radarSignals') e.radarSignals = list;
    else e.diagnostic.answers = list;
  }

  /* ---------- merge: união por id/updatedAt + tombstones, sem apagar ---------- */
  function mergeExpansion(user, incomingRaw) {
    const e = ensureExpansion(user);
    const incoming = incomingRaw && incomingRaw.expansion && typeof incomingRaw.expansion === 'object'
      ? incomingRaw.expansion : incomingRaw;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw bad('expansion inválido: manda um objeto.');

    const tomb = new Map(e.deleted.map(t => [t.collection + ':' + t.id, t.deletedAt]));
    const addTomb = (collection, id, at) => {
      if (!COLLECTIONS.includes(collection) || !ID_RE.test(clean(id, 100))) return;
      const key = collection + ':' + clean(id, 100);
      const when = dateMs(at) || now();
      if (!tomb.has(key) || when > tomb.get(key)) tomb.set(key, when);
    };
    if (incoming.deleted !== undefined && !Array.isArray(incoming.deleted)) throw bad('deleted precisa ser uma lista.');
    for (const t of incoming.deleted || []) if (t && typeof t === 'object') addTomb(t.collection, t.id, t.deletedAt);

    /* perfil/diagnóstico: campo ausente nunca apaga; versão mais antiga
       não sobrescreve os campos escalares/listas (respostas mesclam sempre). */
    let profileApplied = false;
    if (incoming.profile !== undefined) {
      const incAt = dateMs(incoming.profile && incoming.profile.updatedAt);
      if (!incAt || !e.profile.updatedAt || incAt >= e.profile.updatedAt) {
        e.profile = sanitizeProfile(incoming.profile, e.profile);
        profileApplied = true;
      } else sanitizeProfile(incoming.profile, e.profile); /* valida mesmo perdendo */
    }
    let diagAnswersIncoming;
    if (incoming.diagnostic !== undefined) {
      if (!incoming.diagnostic || typeof incoming.diagnostic !== 'object') throw bad('diagnostic inválido.');
      diagAnswersIncoming = incoming.diagnostic.answers;
      const incAt = dateMs(incoming.diagnostic.updatedAt);
      if (!incAt || !e.diagnostic.updatedAt || incAt >= e.diagnostic.updatedAt) {
        const answers = e.diagnostic.answers;
        e.diagnostic = sanitizeDiagnostic(incoming.diagnostic, e.diagnostic);
        e.diagnostic.answers = answers;
      } else sanitizeDiagnostic(incoming.diagnostic, e.diagnostic);
    }

    const incomingCollections = {
      learningMapNodes: incoming.learningMap && incoming.learningMap.nodes,
      learningMapEdges: incoming.learningMap && incoming.learningMap.edges,
      radarSignals: incoming.radarSignals,
      diagnosticAnswers: diagAnswersIncoming,
    };
    if (incoming.learningMap !== undefined &&
        (typeof incoming.learningMap !== 'object' || !incoming.learningMap)) throw bad('learningMap inválido.');
    for (const [name, list] of Object.entries(incomingCollections)) {
      if (list === undefined) continue;
      if (!Array.isArray(list)) throw bad(name + ' precisa ser uma lista.');
      if (list.length > LIMITS[name] * 2) throw bad(name + ' grande demais (máximo ' + LIMITS[name] + ' itens por conta).');
      const map = new Map(collectionOf(e, name).map(i => [i.id, i]));
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') continue;
        if (raw.deleted === true && ID_RE.test(clean(raw.id, 100))) {
          addTomb(name, raw.id, raw.deletedAt || raw.updatedAt);
          continue;
        }
        const existing = ID_RE.test(clean(raw.id, 100)) ? map.get(clean(raw.id, 100)) || null : null;
        if (existing && dateMs(raw.updatedAt) && dateMs(raw.updatedAt) < (existing.updatedAt || 0)) continue;
        const item = SANITIZERS[name](raw, existing);
        if (item) map.set(item.id, item);
      }
      let items = [...map.values()];
      for (const item of items) {
        const at = tomb.get(name + ':' + item.id);
        if (at && at >= (item.updatedAt || 0)) items = items.filter(x => x.id !== item.id);
        else if (at) tomb.delete(name + ':' + item.id); /* item mais novo que a exclusão ressuscita de propósito */
      }
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setCollection(e, name, items.slice(0, LIMITS[name]));
    }
    /* tombstones também valem pra coleções que não vieram neste envio */
    for (const name of COLLECTIONS) {
      if (incomingCollections[name] !== undefined) continue;
      let items = collectionOf(e, name);
      for (const item of items) {
        const at = tomb.get(name + ':' + item.id);
        if (at && at >= (item.updatedAt || 0)) items = items.filter(x => x.id !== item.id);
        else if (at) tomb.delete(name + ':' + item.id);
      }
      setCollection(e, name, items);
    }
    e.deleted = [...tomb.entries()].map(([key, deletedAt]) => {
      const i = key.indexOf(':');
      return { collection: key.slice(0, i), id: key.slice(i + 1), deletedAt };
    }).slice(-1000);

    /* controle de memórias: useMemoryInAxia e /api/memory são a mesma chave */
    if (profileApplied && incoming.profile && incoming.profile.memoryControl &&
        (incoming.profile.memoryControl.useMemoryInAxia !== undefined || incoming.profile.memoryControl.enabled !== undefined)) {
      if (!user.memory || typeof user.memory !== 'object') user.memory = { enabled: false, items: [], updatedAt: null };
      user.memory.enabled = e.profile.memoryControl.useMemoryInAxia === true;
      user.memory.updatedAt = now();
    }
    e.updatedAt = now();
    deps.saveDb();
    return e;
  }

  /* ---------- diagnóstico inicial: perguntas universais + derivação ---------- */
  function diagnosticQuestions(goal, topic) {
    const alvo = clean(topic || goal, 200) || 'o que tu quer aprender';
    return [
      { id: 'objetivo', question: 'O que tu quer conseguir fazer com ' + alvo + '?', field: 'goal' },
      { id: 'nivel', question: 'O que tu já sabe ou já tentou sobre ' + alvo + ', mesmo que seja só de ouvir falar?', field: 'priorKnowledge' },
      { id: 'dificuldade', question: 'O que costuma te travar quando tu aprende algo novo — e o que em ' + alvo + ' parece mais difícil?', field: 'difficulties' },
      { id: 'jeito', question: 'Como tu aprende melhor: lendo, ouvindo, assistindo, praticando ou conversando? Pode ser mais de um jeito.', field: 'learningModes' },
      { id: 'tempo', question: 'Quanto tempo tu tem por dia ou por semana pra praticar?', field: 'timeAvailable' },
      { id: 'forca', question: 'No que tu já é boa/bom que pode ajudar em ' + alvo + '?', field: 'strengths' },
      { id: 'meta', question: 'Como tu vai saber que aprendeu de verdade? O que tu quer demonstrar no final?', field: 'targetLevel' },
    ];
  }
  const union = (a, b, max = 30) => [...new Set([...(a || []), ...(b || [])])].slice(0, max);
  function deriveFromDiagnostic(user) {
    /* Derivação determinística local (sem fingir IA): resumo, recomendações,
       perfil, nós do mapa e sinais do radar a partir do que a pessoa disse. */
    const e = ensureExpansion(user);
    const d = e.diagnostic;
    const alvo = d.topic || d.goal;
    if ((!d.summary || d.summarySource === 'servidor-local') && (alvo || d.answers.length)) {
      d.summary = [
        alvo ? 'Objetivo: ' + (d.goal || alvo) + '.' : '',
        d.currentLevel ? 'Ponto de partida: ' + d.currentLevel + '.' : '',
        d.priorKnowledge.length ? 'Já conhece: ' + d.priorKnowledge.join('; ') + '.' : '',
        d.difficulties.length ? 'Dificuldades a cuidar: ' + d.difficulties.join('; ') + '.' : '',
        d.learningModes.length ? 'Aprende melhor: ' + d.learningModes.join(', ') + '.' : '',
        d.timeAvailable ? 'Tempo disponível: ' + d.timeAvailable + '.' : '',
        d.targetLevel ? 'Meta: ' + d.targetLevel + '.' : '',
      ].filter(Boolean).join(' ');
      d.summarySource = 'servidor-local';
    }
    if (!d.recommendations.length || d.recommendationsSource === 'servidor-local') {
      d.recommendations = [
        ...(d.difficulties.map(x => 'Reforçar com prática guiada, sem resposta na lata: ' + x)),
        d.learningModes.length ? 'Montar as aulas no teu jeito (' + d.learningModes.join(', ') + '), podendo trocar durante a aula.' : '',
        d.dailyMinutes ? 'Sessões curtas e constantes de até ' + d.dailyMinutes + ' min por dia valem mais que maratona rara.' : '',
        'Certificado só depois de demonstrar que aprendeu na avaliação — abrir telas não conta.',
      ].filter(Boolean).slice(0, 20);
      d.recommendationsSource = 'servidor-local';
    }
    const p = e.profile;
    if (d.goal) p.goals = union([d.goal], p.goals);
    if (d.topic) p.interests = union(p.interests, [d.topic]);
    p.strengths = union(p.strengths, d.strengths);
    p.difficulties = union(p.difficulties, d.difficulties);
    if (d.learningModes.length) p.learningModes = union(p.learningModes, d.learningModes, 12);
    if (d.dailyMinutes && !p.dailyMinutes) p.dailyMinutes = d.dailyMinutes;
    for (const k of d.priorKnowledge) {
      if (!p.knowledge.some(x => x.topic.toLowerCase() === k.toLowerCase())) {
        p.knowledge.push({ topic: k, level: d.currentLevel || '', confidence: d.confidence });
      }
    }
    p.knowledge = p.knowledge.slice(0, 60);
    p.updatedAt = now();

    if (alvo) {
      const goalNodeId = stableId('diag', alvo);
      mergeExpansion(user, {
        learningMap: {
          nodes: [
            { id: goalNodeId, title: alvo, type: 'objetivo', topic: d.topic || alvo, status: 'em-progresso', source: 'diagnostico', updatedAt: now() },
            ...d.difficulties.map(x => ({
              id: stableId('diag-dif', alvo + '|' + x), title: x, type: 'dificuldade', topic: alvo,
              parentId: goalNodeId, status: 'revisar', source: 'diagnostico', updatedAt: now(),
            })),
            ...d.priorKnowledge.map(x => ({
              id: stableId('diag-base', alvo + '|' + x), title: x, type: 'base', topic: alvo,
              parentId: goalNodeId, status: 'em-progresso', source: 'diagnostico', updatedAt: now(),
            })),
          ],
          edges: [
            ...d.difficulties.map(x => ({ from: stableId('diag-dif', alvo + '|' + x), to: goalNodeId, label: 'destravar pra avançar', source: 'diagnostico', updatedAt: now() })),
            ...d.priorKnowledge.map(x => ({ from: stableId('diag-base', alvo + '|' + x), to: goalNodeId, label: 'base que já tem', source: 'diagnostico', updatedAt: now() })),
          ],
        },
        radarSignals: d.difficulties.map(x => ({
          id: stableId('radar-diag', alvo + '|' + x), topic: x, source: 'diagnostico', severity: 3,
          evidence: 'Apontado no diagnóstico inicial de ' + alvo + '.',
          recommendation: 'Prática guiada com a AXIA e revisão espaçada até demonstrar domínio.',
          status: 'ativo', updatedAt: now(),
        })),
      });
    }
    return e;
  }
  function submitDiagnostic(user, raw) {
    if (!raw || typeof raw !== 'object') throw bad('diagnostic inválido.');
    const diagRaw = raw.diagnostic && typeof raw.diagnostic === 'object' ? raw.diagnostic : raw;
    mergeExpansion(user, { diagnostic: { ...diagRaw, updatedAt: dateMs(diagRaw.updatedAt) || now() } });
    const e = ensureExpansion(user);
    if (e.diagnostic.status === 'nao-iniciado') e.diagnostic.status = 'em-andamento';
    deriveFromDiagnostic(user);
    e.updatedAt = now();
    deps.saveDb();
    return e;
  }

  /* ---------- derivado do existente (não grava: calcula na leitura) ---------- */
  function derived(user) {
    const e = ensureExpansion(user);
    const studies = user.studies && typeof user.studies === 'object' ? user.studies : {};
    const state = user.state && typeof user.state === 'object' ? user.state : {};
    const nodes = [], edges = [], radar = [];
    const subjectName = id => {
      const s = (studies.subjects || []).find(x => x.id === id);
      return s ? s.name : '';
    };
    for (const sub of studies.subjects || []) {
      if (sub.archived) continue;
      nodes.push({
        id: 'studies:subject:' + sub.id, title: sub.name, type: 'disciplina', topic: sub.name,
        subjectId: sub.id, formationId: sub.formationId || '', status: 'em-progresso',
        mastery: null, confidence: null, source: 'meus-estudos', derived: true,
      });
    }
    for (const m of studies.mastery || []) {
      const status = m.status === 'dominado' ? 'dominado'
        : m.status === 'em-progresso' ? 'em-progresso' : 'revisar';
      nodes.push({
        id: 'studies:mastery:' + m.id, title: m.topic, type: 'topico', topic: subjectName(m.subjectId),
        subjectId: m.subjectId || '', formationId: m.formationId || '', status,
        mastery: m.status === 'dominado' ? 100 : null, confidence: m.confidence != null ? m.confidence : null,
        source: 'meus-estudos', derived: true,
      });
      if (m.subjectId) edges.push({
        id: 'studies:edge:' + m.id, from: 'studies:subject:' + m.subjectId,
        to: 'studies:mastery:' + m.id, label: 'contém', type: 'contém', source: 'meus-estudos', derived: true,
      });
      if (m.status === 'nao-compreendeu' || m.status === 'revisar') {
        radar.push({
          id: 'studies:radar:mastery:' + m.id, topic: m.topic, subjectId: m.subjectId || '',
          subjectName: subjectName(m.subjectId), source: 'meus-estudos',
          severity: m.status === 'nao-compreendeu' ? 4 : 2,
          score: m.status === 'nao-compreendeu' ? 80 : 40,
          evidence: m.status === 'nao-compreendeu' ? 'Marcado como “não compreendeu” em Meus Estudos.' : 'Marcado pra revisar em Meus Estudos.',
          recommendation: 'Revisar com a AXIA guiando (sem resposta na lata) e agendar revisão espaçada.',
          status: 'ativo', derived: true,
        });
      }
    }
    /* radar por disciplina do dashboard existente (média, prazos, revisões) */
    let dash = null;
    try { dash = deps.studiesDashboard ? deps.studiesDashboard(user) : null; } catch { dash = null; }
    for (const p of (dash && dash.perSubject) || []) {
      if (!p.difficulty) continue;
      radar.push({
        id: 'studies:radar:subject:' + p.subjectId, topic: p.name, subjectId: p.subjectId,
        subjectName: p.name, source: 'meus-estudos',
        severity: p.difficultyLevel === 'alta' ? 5 : p.difficultyLevel === 'media' ? 3 : 1,
        score: Math.min(100, p.difficulty * 10),
        evidence: [
          p.mastery.weak ? p.mastery.weak + ' tópico(s) não compreendido(s)' : '',
          p.mastery.reviewTopics ? p.mastery.reviewTopics + ' pra revisar' : '',
          p.overdue ? p.overdue + ' prazo(s) vencido(s)' : '',
          p.reviewsDue ? p.reviewsDue + ' revisão(ões) vencendo' : '',
          p.average && p.average.average < p.passing ? 'média ' + p.average.average + ' abaixo de ' + p.passing : '',
        ].filter(Boolean).join('; ') || 'Sinais de dificuldade na disciplina.',
        recommendation: 'Priorizar no cronograma: prazo vencido primeiro, depois tópico não compreendido.',
        status: 'ativo', derived: true,
      });
    }
    const certs = new Set((state.certificates || []).map(c => c.courseId));
    for (const [key, value] of Object.entries(state.progress || {})) {
      if (!key.startsWith('curso:')) continue;
      const courseId = key.slice(6);
      nodes.push({
        id: 'curso:' + courseId, title: courseId, type: 'curso', topic: courseId, courseId,
        status: certs.has(courseId) ? 'dominado' : value === 'done' ? 'em-progresso' : 'em-progresso',
        mastery: certs.has(courseId) ? 100 : null, confidence: null, source: 'cursos', derived: true,
      });
    }
    for (const c of state.createdCourses || []) {
      if (!c || typeof c !== 'object') continue;
      const title = clean(c.title || c.goal, 240);
      if (!title) continue;
      nodes.push({
        id: 'meu-curso:' + clean(c.id, 80), title, type: 'curso-criado', topic: clean(c.goal, 240),
        courseId: clean(c.id, 80), status: 'em-progresso', mastery: null, confidence: null,
        source: 'cursos', derived: true,
      });
    }
    const storedRadar = e.radarSignals.filter(s => s.status !== 'resolvido')
      .map(s => ({ ...s, derived: false }));
    const allRadar = [...storedRadar, ...radar]
      .sort((a, b) => (b.severity - a.severity) || (b.score - a.score));
    const combinedNodes = [...e.learningMap.nodes];
    const seen = new Set(combinedNodes.map(n => n.id));
    for (const n of nodes) if (!seen.has(n.id)) { combinedNodes.push(n); seen.add(n.id); }
    const combinedEdges = [...e.learningMap.edges];
    const seenEdges = new Set(combinedEdges.map(x => x.id));
    for (const x of edges) if (!seenEdges.has(x.id)) { combinedEdges.push(x); seenEdges.add(x.id); }
    return {
      learningMap: { nodes, edges },
      combinedLearningMap: { nodes: combinedNodes, edges: combinedEdges },
      radar: allRadar,
      profileSignals: {
        strengths: union(e.profile.strengths,
          (studies.mastery || []).filter(m => m.status === 'dominado').map(m => m.topic)),
        difficulties: union(e.profile.difficulties,
          (studies.mastery || []).filter(m => m.status === 'nao-compreendeu').map(m => m.topic)),
        diagnosticStatus: e.diagnostic.status,
      },
    };
  }

  function publicExpansion(user) {
    const e = ensureExpansion(user);
    /* useMemoryInAxia reflete a chave real da memória autorizada */
    const memoryEnabled = Boolean(user.memory && user.memory.enabled === true);
    return {
      profile: {
        ...e.profile,
        memoryControl: { ...e.profile.memoryControl, useMemoryInAxia: memoryEnabled, enabled: memoryEnabled },
      },
      diagnostic: e.diagnostic,
      learningMap: e.learningMap,
      radarSignals: e.radarSignals,
      deleted: e.deleted,
      updatedAt: e.updatedAt,
      limits: { ...LIMITS, note: 'Limites por conta; acima disso o servidor recusa (400) em vez de apagar em silêncio.' },
    };
  }
  function payload(user) {
    return {
      ok: true, expansion: publicExpansion(user), derived: derived(user),
      memory: {
        enabled: Boolean(user.memory && user.memory.enabled === true),
        itemCount: user.memory && Array.isArray(user.memory.items) ? user.memory.items.length : 0,
      },
      serverTime: now(),
    };
  }

  /* contexto pra AXIA: só o autorizado; dificuldades/conhecimentos incluídos */
  function axiaProfileContext(user) {
    if (!user) return null;
    const e = ensureExpansion(user);
    const p = e.profile, d = e.diagnostic;
    if (p.memoryControl.useProfileInAxia === false) return null;
    const parts = [];
    if (p.goals.length) parts.push('Objetivos: ' + p.goals.join('; '));
    if (p.interests.length) parts.push('Interesses: ' + p.interests.join('; '));
    if (p.learningModes.length) parts.push('Aprende melhor: ' + p.learningModes.join(', ') + ' (pode trocar durante a aula)');
    if (p.pace) parts.push('Ritmo: ' + p.pace);
    if (p.dailyMinutes) parts.push('Tempo por dia: ~' + p.dailyMinutes + ' min');
    if (p.strengths.length) parts.push('Pontos fortes: ' + p.strengths.join('; '));
    if (p.difficulties.length) parts.push('Dificuldades conhecidas (cuidar, sem vergonha): ' + p.difficulties.join('; '));
    if (p.knowledge.length) parts.push('Já conhece: ' + p.knowledge.map(k => k.topic + (k.level ? ' (' + k.level + ')' : '')).join('; '));
    if (p.accessibilityNeeds.length) parts.push('Necessidades de acessibilidade: ' + p.accessibilityNeeds.join('; '));
    if (d.summary) parts.push('Diagnóstico inicial: ' + d.summary);
    if (d.blockers.length) parts.push('O que costuma travar: ' + d.blockers.join('; '));
    if (!parts.length) return null;
    return 'Perfil de aprendizagem autorizado pela pessoa (use só pra personalizar ritmo, exemplos e modo de ensinar; não exponha como vigilância):\n- ' + parts.join('\n- ');
  }

  async function handle(req, res, url, user, helpers) {
    const { sendJson, readBody, rateLimited } = helpers;
    const route = url.pathname;
    if (!route.startsWith('/api/expansion')) return false;
    if (!user) {
      sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro. O perfil de aprendizagem fica na mesma conta do site e do aplicativo.' });
      return true;
    }
    try {
      if (route === '/api/expansion' && req.method === 'GET') {
        sendJson(req, res, 200, payload(user));
        return true;
      }
      if (route === '/api/expansion' && req.method === 'PUT') {
        if (rateLimited('expansion:' + user.id, 300, 10 * 60e3)) {
          sendJson(req, res, 429, { ok: false, erro: 'Muitas alterações de uma vez. Espera um pouquinho.' });
          return true;
        }
        const b = await readBody(req, 2 * 1024 * 1024);
        mergeExpansion(user, b);
        sendJson(req, res, 200, payload(user));
        return true;
      }
      if (route === '/api/expansion/diagnostic/questions' && req.method === 'GET') {
        sendJson(req, res, 200, {
          ok: true,
          questions: diagnosticQuestions(url.searchParams.get('goal'), url.searchParams.get('topic')),
          note: 'Perguntas universais pra qualquer assunto; as respostas vão em POST /api/expansion/diagnostic ou PUT /api/expansion (diagnostic.answers).',
        });
        return true;
      }
      if (route === '/api/expansion/diagnostic' && req.method === 'POST') {
        if (rateLimited('expansion:' + user.id, 300, 10 * 60e3)) {
          sendJson(req, res, 429, { ok: false, erro: 'Muitas alterações de uma vez. Espera um pouquinho.' });
          return true;
        }
        const b = await readBody(req, 1024 * 1024);
        submitDiagnostic(user, b);
        sendJson(req, res, 200, payload(user));
        return true;
      }
    } catch (err) {
      sendJson(req, res, err.status || 400, { ok: false, erro: err.message || 'Pedido inválido.' });
      return true;
    }
    sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho na expansão (Parte 1: /api/expansion e /api/expansion/diagnostic).' });
    return true;
  }

  return {
    COLLECTIONS, LIMITS, emptyExpansion, ensureExpansion, mergeExpansion,
    submitDiagnostic, diagnosticQuestions, derived, publicExpansion, payload,
    axiaProfileContext, handle,
  };
}

module.exports = { createExpansion, COLLECTIONS, LIMITS };
