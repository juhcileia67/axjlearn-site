'use strict';
/* AXJLearn — “Já estou estudando” / Modo Imersão — Meus Estudos.
   Módulo do servidor: formações simultâneas, disciplinas/grade, eventos,
   notas, materiais (arquivo real com limites honestos), trabalhos/TCC,
   planejamento/revisão espaçada e AXIA acadêmica.
   Regras: sem pagamento; em estudo/avaliação a AXIA guia sem resposta na
   lata; sem AXIA_API_KEY/MODEL nada é fingido (organização/extração local
   marcada fallback-local); fontes são links de busca verificáveis, nunca
   citação inventada. Exemplos de tipo/área são exemplos, nunca lista fechada:
   os campos de tipo aceitam texto livre da pessoa. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { generatedMetaErrors } = require('./content/anti-meta');

const COLLECTIONS = ['formations', 'subjects', 'events', 'grades', 'materials', 'projects', 'reviews', 'mastery', 'artifacts', 'goals', 'sessions'];
const LIMITS = { formations: 30, subjects: 300, events: 2000, grades: 2000, materials: 500, projects: 200, reviews: 1000, mastery: 1000, artifacts: 300, goals: 200, sessions: 1000 };
const MAX_FILE_BYTES = Math.min(25, Math.max(1, Number(process.env.STUDIES_MAX_FILE_MB) || 10)) * 1024 * 1024;
const USER_QUOTA_BYTES = Math.min(500, Math.max(5, Number(process.env.STUDIES_USER_QUOTA_MB) || 60)) * 1024 * 1024;
const MAX_EXTRACTED_CHARS = 60000;
const ID_RE = /^[A-Za-z0-9._-]{1,80}$/;

function createStudies(deps) {
  const clean = deps.clean;
  const DATA_DIR = deps.dataDir;
  const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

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
  const validUrl = v => {
    const s = clean(v, 1000);
    try { const u = new URL(s); return ['http:', 'https:'].includes(u.protocol) ? u.toString() : ''; }
    catch { return ''; }
  };

  function emptyStudies() {
    const out = { settings: { dailyMinutes: 60, weeklyGoalMinutes: 300, gradeScale: 10, passingGrade: 6, availability: [], updatedAt: null }, deleted: [], updatedAt: null };
    for (const c of COLLECTIONS) out[c] = [];
    return out;
  }
  function ensureStudies(user) {
    if (!user.studies || typeof user.studies !== 'object') user.studies = emptyStudies();
    const s = user.studies;
    for (const c of COLLECTIONS) if (!Array.isArray(s[c])) s[c] = [];
    if (!Array.isArray(s.deleted)) s.deleted = [];
    if (!s.settings || typeof s.settings !== 'object') s.settings = emptyStudies().settings;
    return s;
  }

  /* ---------- sanitização por coleção (contrato fixo site/Android) ---------- */
  function sanitizeSchedule(v) {
    return (Array.isArray(v) ? v : []).slice(0, 21).map(x => x && typeof x === 'object' ? {
      weekday: Math.round(clampNum(x.weekday, 0, 6, 1)),
      start: clean(x.start, 5), end: clean(x.end, 5), room: clean(x.room, 80),
    } : null).filter(x => x && /^\d{1,2}:\d{2}$/.test(x.start));
  }
  function sanitizeAvailability(v) {
    return (Array.isArray(v) ? v : []).slice(0, 21).map(x => x && typeof x === 'object' ? {
      weekday: Math.round(clampNum(x.weekday, 0, 6, 1)),
      start: clean(x.start, 5), end: clean(x.end, 5),
    } : null).filter(x => x && /^\d{1,2}:\d{2}$/.test(x.start) && /^\d{1,2}:\d{2}$/.test(x.end));
  }
  function sanitizeSettings(raw, existing) {
    const base = { ...emptyStudies().settings, ...(existing || {}) };
    if (!raw || typeof raw !== 'object') return base;
    return {
      dailyMinutes: Math.round(clampNum(raw.dailyMinutes, 5, 720, base.dailyMinutes)),
      weeklyGoalMinutes: Math.round(clampNum(raw.weeklyGoalMinutes, 0, 10080, base.weeklyGoalMinutes)),
      gradeScale: clampNum(raw.gradeScale, 1, 1000, base.gradeScale),
      passingGrade: clampNum(raw.passingGrade, 0, 1000, base.passingGrade),
      availability: raw.availability !== undefined ? sanitizeAvailability(raw.availability) : base.availability,
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  const SANITIZERS = {
    formations: r => ({
      institution: clean(r.institution, 200), course: clean(r.course || r.title, 200),
      level: clean(r.level, 80), period: clean(r.period, 80), year: clean(r.year, 20),
      shift: clean(r.shift, 40), startDate: dateMs(r.startDate), endDate: dateMs(r.endDate),
      goals: strList(r.goals, 20, 300), notes: clean(r.notes, 2000), archived: r.archived === true,
    }),
    subjects: r => ({
      formationId: clean(r.formationId, 80), name: clean(r.name || r.title, 200),
      teacher: clean(r.teacher, 160), code: clean(r.code, 60), room: clean(r.room, 80),
      schedule: sanitizeSchedule(r.schedule), goals: strList(r.goals, 20, 300),
      notes: clean(r.notes, 2000), archived: r.archived === true,
      grading: r.grading && typeof r.grading === 'object' ? {
        scale: clampNum(r.grading.scale, 1, 1000, 10),
        passing: clampNum(r.grading.passing, 0, 1000, 6),
        note: clean(r.grading.note, 300),
      } : null,
    }),
    events: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      type: clean(r.type, 60) || 'atividade', title: clean(r.title, 240),
      description: clean(r.description, 4000), dueAt: dateMs(r.dueAt || r.date),
      startAt: dateMs(r.startAt), endAt: dateMs(r.endAt),
      priority: ['baixa', 'media', 'alta', 'urgente'].includes(clean(r.priority, 20)) ? clean(r.priority, 20) : 'media',
      status: ['pendente', 'fazendo', 'feito', 'entregue', 'cancelado'].includes(clean(r.status, 20)) ? clean(r.status, 20) : 'pendente',
      weight: clampNum(r.weight, 0, 1000, null), score: clampNum(r.score, 0, 1000, null),
      maxScore: clampNum(r.maxScore, 0.01, 1000, null),
      remindAt: dateMs(r.remindAt), reminderMinutes: Math.round(clampNum(r.reminderMinutes, 0, 43200, 1440)),
      notes: clean(r.notes, 2000),
    }),
    grades: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      eventId: clean(r.eventId, 80), title: clean(r.title, 240) || 'Avaliação',
      score: clampNum(r.score, 0, 1000, null), maxScore: clampNum(r.maxScore, 0.01, 1000, 10),
      weight: clampNum(r.weight, 0, 1000, 1), date: dateMs(r.date), notes: clean(r.notes, 2000),
    }),
    materials: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      kind: clean(r.kind, 60) || 'material', title: clean(r.title, 240),
      description: clean(r.description, 2000), source: clean(r.source, 300),
      url: validUrl(r.url), tags: strList(r.tags, 20, 60),
      author: clean(r.author, 200), authorized: r.authorized === true,
      extractedText: clean(r.extractedText, MAX_EXTRACTED_CHARS),
      textState: clean(r.textState, 40), storageState: clean(r.storageState, 40),
      limitation: clean(r.limitation, 600),
      mime: clean(r.mime, 100), size: Math.round(clampNum(r.size, 0, 1024 * 1024 * 1024, 0)),
      originalName: clean(r.originalName, 200),
      file: r.file && typeof r.file === 'object' && r.file.stored === true ? {
        stored: true, size: Math.round(clampNum(r.file.size, 0, MAX_FILE_BYTES, 0)),
        mime: clean(r.file.mime, 100), ext: clean(r.file.ext, 12).replace(/[^a-z0-9.]/gi, ''),
        sha256: clean(r.file.sha256, 64),
      } : null,
    }),
    projects: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      type: clean(r.type, 60) || 'trabalho', title: clean(r.title, 240),
      brief: clean(r.brief || r.enunciado, 12000), deadline: dateMs(r.deadline || r.dueAt),
      status: ['planejando', 'fazendo', 'revisando', 'entregue', 'concluido'].includes(clean(r.status, 20)) ? clean(r.status, 20) : 'planejando',
      structure: (Array.isArray(r.structure) ? r.structure : []).slice(0, 60).map(x => x && typeof x === 'object' ? {
        id: ID_RE.test(clean(x.id, 80)) ? clean(x.id, 80) : crypto.randomUUID(),
        title: clean(x.title, 240), notes: clean(x.notes, 2000), done: x.done === true,
      } : { id: crypto.randomUUID(), title: clean(x, 240), notes: '', done: false }).filter(x => x.title),
      sources: (Array.isArray(r.sources) ? r.sources : []).slice(0, 60).map(x => x && typeof x === 'object' ? {
        title: clean(x.title, 300), url: validUrl(x.url), notes: clean(x.notes, 1000),
        accessedAt: dateMs(x.accessedAt),
      } : null).filter(x => x && (x.title || x.url)),
      draft: clean(r.draft, 30000), notes: clean(r.notes, 4000),
    }),
    reviews: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      materialId: clean(r.materialId, 80), topic: clean(r.topic || r.title, 300),
      dueAt: dateMs(r.dueAt) || now(), intervalDays: clampNum(r.intervalDays, 0, 365, 1),
      ease: clampNum(r.ease, 1.3, 3, 2.5), repetitions: Math.round(clampNum(r.repetitions, 0, 1000, 0)),
      lastResult: clean(r.lastResult, 40), lastAt: dateMs(r.lastAt),
      status: ['pendente', 'feita', 'adiada'].includes(clean(r.status, 20)) ? clean(r.status, 20) : 'pendente',
    }),
    mastery: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      topic: clean(r.topic || r.title, 300),
      status: ['dominado', 'revisar', 'nao-compreendeu', 'em-progresso'].includes(clean(r.status, 30)) ? clean(r.status, 30) : 'revisar',
      confidence: Math.round(clampNum(r.confidence, 0, 100, 0)), notes: clean(r.notes, 2000),
    }),
    artifacts: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      materialId: clean(r.materialId, 80), projectId: clean(r.projectId, 80),
      kind: clean(r.kind, 60) || 'resumo', title: clean(r.title, 240),
      provider: clean(r.provider, 40) || 'fallback-local', limitation: clean(r.limitation, 800),
      content: sanitizeArtifactContent(r.content),
    }),
    goals: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      title: clean(r.title, 300), scope: clean(r.scope, 40) || 'semanal',
      targetMinutes: Math.round(clampNum(r.targetMinutes, 0, 10080, 0)),
      doneMinutes: Math.round(clampNum(r.doneMinutes, 0, 10080, 0)),
      dueAt: dateMs(r.dueAt), done: r.done === true, notes: clean(r.notes, 1000),
    }),
    sessions: r => ({
      formationId: clean(r.formationId, 80), subjectId: clean(r.subjectId, 80),
      eventId: clean(r.eventId, 80), reviewId: clean(r.reviewId, 80),
      title: clean(r.title, 300), startAt: dateMs(r.startAt), endAt: dateMs(r.endAt),
      minutes: Math.round(clampNum(r.minutes, 1, 720, 25)),
      kind: clean(r.kind, 60) || 'estudo', auto: r.auto === true,
      status: ['planejada', 'feita', 'pulada'].includes(clean(r.status, 20)) ? clean(r.status, 20) : 'planejada',
      rationale: clean(r.rationale, 600),
    }),
  };
  function sanitizeArtifactContent(c) {
    if (!c || typeof c !== 'object') return { text: clean(c, 30000), items: [], flashcards: [], questions: [], nodes: [], edges: [], links: [] };
    const nodes = (Array.isArray(c.nodes) ? c.nodes : []).slice(0, 40).map(n => n && typeof n === 'object' ? {
      label: clean(n.label, 160),
      children: strList(n.children, 12, 200),
    } : { label: clean(n, 160), children: [] }).filter(n => n.label);
    return {
      text: clean(c.text, 30000),
      items: strList(c.items, 60, 600),
      flashcards: (Array.isArray(c.flashcards) ? c.flashcards : []).slice(0, 60).map(f => f && typeof f === 'object'
        ? { front: clean(f.front, 600), back: clean(f.back, 1200) } : null).filter(f => f && f.front),
      /* Perguntas nunca carregam gabarito: resposta pronta em avaliação não vaza. */
      questions: (Array.isArray(c.questions) ? c.questions : []).slice(0, 40).map(q => q && typeof q === 'object'
        ? { prompt: clean(q.prompt, 800), hint: clean(q.hint, 600), options: strList(q.options, 6, 300) } : null).filter(q => q && q.prompt),
      nodes,
      edges: (Array.isArray(c.edges) ? c.edges : []).slice(0, 60).map(e => e && typeof e === 'object'
        ? { from: clean(e.from, 160), to: clean(e.to, 160), label: clean(e.label, 120) } : null).filter(e => e && e.from && e.to),
      links: (Array.isArray(c.links) ? c.links : []).slice(0, 20).map(l => l && typeof l === 'object'
        ? { label: clean(l.label, 160), url: validUrl(l.url) } : null).filter(l => l && l.url),
      svg: '', // SVG só é gerado no servidor (mapa/diagrama), nunca aceito do cliente
    };
  }
  const REQUIRED = {
    formations: r => r.course || r.institution,
    subjects: r => r.name,
    events: r => r.title,
    grades: r => r.score != null,
    materials: r => r.title || r.originalName || r.url,
    projects: r => r.title,
    reviews: r => r.topic,
    mastery: r => r.topic,
    artifacts: r => r.title || r.content.text,
    goals: r => r.title,
    sessions: r => r.title && r.startAt,
  };
  function sanitizeItem(collection, raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const mergedRaw = existing ? { ...existing, ...raw } : raw;
    const item = SANITIZERS[collection](mergedRaw);
    if (!REQUIRED[collection](item)) return null;
    item.id = existing ? existing.id : (ID_RE.test(clean(raw.id, 80)) ? clean(raw.id, 80) : crypto.randomUUID());
    item.createdAt = existing ? existing.createdAt : (dateMs(raw.createdAt) || now());
    item.updatedAt = dateMs(raw.updatedAt) && !existing ? dateMs(raw.updatedAt) : now();
    if (existing && dateMs(raw.updatedAt) && dateMs(raw.updatedAt) > now()) item.updatedAt = dateMs(raw.updatedAt);
    return item;
  }
  function publicItem(collection, item) {
    if (collection !== 'materials') return item;
    const { ...rest } = item;
    return { ...rest, fileUrl: item.file && item.file.stored ? '/api/studies/materials/' + item.id + '/file' : null };
  }
  function publicStudies(user) {
    const s = ensureStudies(user);
    const out = { settings: s.settings, deleted: s.deleted, updatedAt: s.updatedAt, limits: publicLimits() };
    for (const c of COLLECTIONS) out[c] = s[c].map(i => publicItem(c, i));
    return out;
  }
  function publicLimits() {
    return {
      maxFileBytes: MAX_FILE_BYTES, userQuotaBytes: USER_QUOTA_BYTES,
      maxExtractedChars: MAX_EXTRACTED_CHARS, counts: { ...LIMITS },
      note: 'Arquivo de material fica guardado no servidor até ' + Math.round(MAX_FILE_BYTES / 1048576) +
        ' MB por arquivo e ' + Math.round(USER_QUOTA_BYTES / 1048576) + ' MB por conta (banco em arquivo no plano gratuito pode sumir num reinício — ver README). ' +
        'Texto extraído guardado até ' + MAX_EXTRACTED_CHARS + ' caracteres por material. Vídeo/áudio grande: guarda o link e os metadados.',
    };
  }
  function touch(user) {
    const s = ensureStudies(user);
    s.updatedAt = now();
    deps.saveDb();
    return s;
  }
  function addTombstone(s, collection, id, deletedAt) {
    s.deleted = [...s.deleted.filter(t => !(t.collection === collection && t.id === id)),
      { collection, id, deletedAt: deletedAt || now() }].slice(-500);
  }
  function removeFile(user, material) {
    if (!material || !material.file || !material.file.stored) return;
    const p = filePath(user, material);
    try { fs.unlinkSync(p); } catch {}
  }
  function filePath(user, material) {
    const ext = (material.file && material.file.ext) || '';
    return path.join(UPLOAD_DIR, String(user.id).replace(/[^A-Za-z0-9._-]/g, ''), material.id + ext);
  }
  function usedBytes(s) {
    return s.materials.reduce((n, m) => n + (m.file && m.file.stored ? m.file.size || 0 : 0), 0);
  }

  /* ---------- merge de sincronização: união por id/updatedAt, sem apagar ---------- */
  function mergeStudies(user, incoming) {
    const s = ensureStudies(user);
    if (!incoming || typeof incoming !== 'object') return s;
    const tomb = new Map(s.deleted.map(t => [t.collection + ':' + t.id, t.deletedAt]));
    for (const t of Array.isArray(incoming.deleted) ? incoming.deleted : []) {
      if (!t || !COLLECTIONS.includes(t.collection) || !ID_RE.test(clean(t.id, 80))) continue;
      const at = dateMs(t.deletedAt) || now();
      const key = t.collection + ':' + t.id;
      if (!tomb.has(key) || at > tomb.get(key)) tomb.set(key, at);
    }
    for (const c of COLLECTIONS) {
      const map = new Map(s[c].map(i => [i.id, i]));
      for (const raw of (Array.isArray(incoming[c]) ? incoming[c] : []).slice(0, LIMITS[c] * 2)) {
        if (!raw || typeof raw !== 'object' || !ID_RE.test(clean(raw.id, 80))) continue;
        const existing = map.get(raw.id) || null;
        if (existing && dateMs(raw.updatedAt) && dateMs(raw.updatedAt) < (existing.updatedAt || 0)) continue;
        /* Material: arquivo binário nunca vem no merge; preserva o guardado. */
        const rawSafe = c === 'materials' && existing ? { ...raw, file: existing.file, extractedText: raw.extractedText || existing.extractedText } : raw;
        const item = sanitizeItem(c, rawSafe, existing);
        if (!item) continue;
        if (c === 'materials' && !existing && item.file && item.file.stored) {
          /* Sem o binário neste servidor, não finge arquivo guardado. */
          item.file = null; item.storageState = 'metadados';
          item.limitation = (item.limitation ? item.limitation + ' ' : '') + 'O arquivo em si não veio nesta sincronização; ficaram metadados e texto extraído. Reenvia o arquivo neste aparelho se precisar dele aqui.';
        }
        map.set(item.id, item);
      }
      let list = [...map.values()];
      for (const item of list) {
        const at = tomb.get(c + ':' + item.id);
        if (at && at >= (item.updatedAt || 0)) {
          if (c === 'materials') removeFile(user, item);
          list = list.filter(x => x.id !== item.id);
        } else if (at) tomb.delete(c + ':' + item.id); // item mais novo que a exclusão: ressuscita de propósito
      }
      s[c] = list.slice(0, LIMITS[c]);
    }
    s.deleted = [...tomb.entries()].map(([key, deletedAt]) => {
      const [collection, id] = key.split(':'); return { collection, id, deletedAt };
    }).slice(-500);
    if (incoming.settings && typeof incoming.settings === 'object') {
      const incAt = dateMs(incoming.settings.updatedAt) || 0;
      const curAt = dateMs(s.settings.updatedAt) || 0;
      if (incAt >= curAt) s.settings = sanitizeSettings(incoming.settings, s.settings);
    }
    s.updatedAt = now();
    deps.saveDb();
    return s;
  }


  /* ---------- materiais: arquivo real, tipos, extração de texto ---------- */
  const FILE_TYPES = {
    '.pdf': ['application/pdf'], '.png': ['image/png'], '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'],
    '.webp': ['image/webp'], '.gif': ['image/gif'], '.txt': ['text/plain'], '.md': ['text/markdown', 'text/plain'],
    '.csv': ['text/csv'], '.json': ['application/json'],
    '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
    '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    '.mp3': ['audio/mpeg'], '.m4a': ['audio/mp4', 'audio/x-m4a'], '.wav': ['audio/wav', 'audio/x-wav'],
    '.ogg': ['audio/ogg'], '.mp4': ['video/mp4'], '.webm': ['video/webm'],
  };
  function magicOk(ext, buf) {
    if (ext === '.pdf') return buf.slice(0, 5).toString() === '%PDF-';
    if (ext === '.png') return buf[0] === 0x89 && buf[1] === 0x50;
    if (ext === '.jpg' || ext === '.jpeg') return buf[0] === 0xff && buf[1] === 0xd8;
    if (ext === '.gif') return buf.slice(0, 3).toString() === 'GIF';
    if (ext === '.webp') return buf.slice(0, 4).toString() === 'RIFF';
    if (['.docx', '.pptx', '.xlsx'].includes(ext)) return buf[0] === 0x50 && buf[1] === 0x4b;
    if (ext === '.mp4' || ext === '.m4a') return buf.slice(4, 8).toString() === 'ftyp';
    if (ext === '.webm') return buf[0] === 0x1a && buf[1] === 0x45;
    if (ext === '.wav') return buf.slice(0, 4).toString() === 'RIFF';
    if (ext === '.ogg') return buf.slice(0, 4).toString() === 'OggS';
    if (ext === '.mp3') return buf.slice(0, 3).toString() === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0);
    return true; // texto puro
  }
  function decodePdfString(s) {
    return s.replace(/\\([nrtbf()\\])/g, (m, c) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' }[c]))
      .replace(/\\([0-7]{1,3})/g, (m, o) => String.fromCharCode(parseInt(o, 8)));
  }
  function extractPdfText(buf) {
    const raw = buf.toString('latin1');
    const chunks = [];
    const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let m;
    while ((m = streamRe.exec(raw)) && chunks.join(' ').length < MAX_EXTRACTED_CHARS * 2) {
      let data = Buffer.from(m[1], 'latin1');
      try { data = zlib.inflateSync(data, { maxOutputLength: 4 * 1024 * 1024 }); } catch { try { data = zlib.inflateRawSync(data, { maxOutputLength: 4 * 1024 * 1024 }); } catch { /* stream sem compressão: segue cru, já limitado pelo tamanho do arquivo */ } }
      const txt = data.toString('latin1');
      const tj = /\((?:\\.|[^()\\])*\)\s*Tj/g; let t;
      while ((t = tj.exec(txt))) chunks.push(decodePdfString(t[0].slice(1, t[0].lastIndexOf(')'))));
      const tjArr = /\[([\s\S]*?)\]\s*TJ/g;
      while ((t = tjArr.exec(txt))) {
        const parts = [...t[1].matchAll(/\((?:\\.|[^()\\])*\)/g)].map(p => decodePdfString(p[0].slice(1, -1)));
        if (parts.length) chunks.push(parts.join(''));
      }
    }
    return chunks.join(' ').replace(/\s+/g, ' ').trim().slice(0, MAX_EXTRACTED_CHARS);
  }
  function unzipEntries(buf) {
    /* Leitor ZIP mínimo (stored/deflate) p/ docx/pptx/xlsx, sem dependência. */
    const out = {};
    let i = 0, total = 0, count = 0;
    while (i + 30 <= buf.length && count < 200 && total < 16 * 1024 * 1024) {
      if (buf.readUInt32LE(i) !== 0x04034b50) break;
      const method = buf.readUInt16LE(i + 8);
      const compSize = buf.readUInt32LE(i + 18);
      const nameLen = buf.readUInt16LE(i + 26);
      const extraLen = buf.readUInt16LE(i + 28);
      const name = buf.slice(i + 30, i + 30 + nameLen).toString('utf8');
      const start = i + 30 + nameLen + extraLen;
      const comp = buf.slice(start, start + compSize);
      try {
        out[name] = method === 8 ? zlib.inflateRawSync(comp, { maxOutputLength: 4 * 1024 * 1024 }) : comp;
        total += out[name].length; count++;
      } catch { /* entrada ilegível: segue */ }
      if (!compSize && method !== 0) break;
      i = start + compSize;
    }
    return out;
  }
  const xmlText = xml => String(xml || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ').trim();
  function extractOfficeText(ext, buf) {
    const entries = unzipEntries(buf);
    const names = Object.keys(entries).filter(n =>
      (ext === '.docx' && /^word\/document\.xml$/.test(n)) ||
      (ext === '.pptx' && /^ppt\/slides\/slide\d+\.xml$/.test(n)) ||
      (ext === '.xlsx' && (/^xl\/sharedStrings\.xml$/.test(n) || /^xl\/worksheets\/sheet\d+\.xml$/.test(n))));
    return names.sort().map(n => xmlText(entries[n].toString('utf8'))).join('\n').slice(0, MAX_EXTRACTED_CHARS);
  }
  function extractText(ext, buf) {
    try {
      if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
        return { text: buf.toString('utf8').slice(0, MAX_EXTRACTED_CHARS), state: 'extraido' };
      }
      if (ext === '.pdf') {
        const text = extractPdfText(buf);
        return text.length >= 20
          ? { text, state: 'extraido' }
          : { text, state: 'sem-texto', limitation: 'Não consegui extrair texto legível deste PDF (pode ser PDF escaneado/imagem). O arquivo ficou guardado; com a AXIA ligada ela pode interpretar, ou cola o texto no material.' };
      }
      if (['.docx', '.pptx', '.xlsx'].includes(ext)) {
        const text = extractOfficeText(ext, buf);
        return text.length >= 10
          ? { text, state: 'extraido' }
          : { text, state: 'sem-texto', limitation: 'Não consegui extrair texto deste documento. O arquivo ficou guardado; cola o texto no material se quiser estudar por ele sem IA.' };
      }
    } catch { return { text: '', state: 'sem-texto', limitation: 'A extração de texto falhou; o arquivo ficou guardado do mesmo jeito.' }; }
    return { text: '', state: 'sem-texto', limitation: 'Este tipo de arquivo não tem texto extraível aqui (foto/áudio/vídeo). Com a AXIA ligada, foto pode ser interpretada por visão; sem IA, descreve ou cola o texto no material.' };
  }
  function storeMaterialFile(user, s, material, fileInput) {
    /* fileInput: {name,mime,dataUrl} — upload real em base64, com limites. */
    const name = clean(fileInput && fileInput.name, 200);
    const ext = path.extname(name).toLowerCase();
    if (!FILE_TYPES[ext]) {
      const e = new Error('Tipo de arquivo não aceito aqui. Aceitos: PDF, foto (PNG/JPG/WebP/GIF), texto (TXT/MD/CSV/JSON), Word/PowerPoint/Excel (DOCX/PPTX/XLSX), áudio (MP3/M4A/WAV/OGG) e vídeo (MP4/WebM). Vídeo/áudio grande ou outro tipo: guarda o link e os metadados.');
      e.status = 415; throw e;
    }
    const dataUrl = String((fileInput && fileInput.dataUrl) || '');
    const m = dataUrl.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/);
    if (!m || !m[2]) { const e = new Error('Arquivo inválido: manda em dataUrl base64.'); e.status = 400; throw e; }
    const buf = Buffer.from(m[3], 'base64');
    if (!buf.length) { const e = new Error('Arquivo vazio.'); e.status = 400; throw e; }
    if (buf.length > MAX_FILE_BYTES) {
      const e = new Error('Arquivo grande demais: ' + (buf.length / 1048576).toFixed(1) + ' MB. O limite aqui é ' +
        Math.round(MAX_FILE_BYTES / 1048576) + ' MB por arquivo (servidor gratuito). Guarda o link do arquivo e os metadados, ou manda uma versão menor.');
      e.status = 413; throw e;
    }
    const replacing = material.file && material.file.stored ? material.file.size || 0 : 0;
    if (usedBytes(s) - replacing + buf.length > USER_QUOTA_BYTES) {
      const e = new Error('Sua biblioteca de arquivos chegou no limite de ' + Math.round(USER_QUOTA_BYTES / 1048576) +
        ' MB desta conta. Apaga um material com arquivo ou guarda só o link/metadados.');
      e.status = 413; throw e;
    }
    if (!magicOk(ext, buf)) { const e = new Error('O conteúdo do arquivo não combina com a extensão ' + ext + '. Confere o arquivo e tenta de novo.'); e.status = 415; throw e; }
    removeFile(user, material);
    material.file = {
      stored: true, size: buf.length,
      mime: (FILE_TYPES[ext][0] || clean(fileInput.mime, 100) || 'application/octet-stream'),
      ext, sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    };
    const p = filePath(user, material);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
    material.mime = material.file.mime;
    material.size = buf.length;
    material.originalName = name;
    material.storageState = 'arquivo-guardado';
    const extracted = extractText(ext, buf);
    if (!material.extractedText && extracted.text) material.extractedText = extracted.text;
    material.textState = material.extractedText ? 'extraido' : extracted.state;
    if (!material.extractedText && extracted.limitation) material.limitation = extracted.limitation;
    return material;
  }

  /* ---------- notas / médias / radar / planejamento ---------- */
  function gradeAverage(grades, scale) {
    const valid = (grades || []).filter(g => g.score != null && g.maxScore > 0);
    if (!valid.length) return null;
    const wSum = valid.reduce((n, g) => n + (g.weight || 1), 0);
    const pct = valid.reduce((n, g) => n + (g.score / g.maxScore) * (g.weight || 1), 0) / wSum;
    return { average: Math.round(pct * scale * 100) / 100, percent: Math.round(pct * 1000) / 10, count: valid.length, weightDone: wSum };
  }
  function calculateGrades(input) {
    const scale = clampNum(input && input.scale, 1, 1000, 10);
    const target = clampNum(input && input.target, 0, scale, scale * 0.6);
    const grades = (Array.isArray(input && input.grades) ? input.grades : []).slice(0, 100).map(g => ({
      score: clampNum(g && g.score, 0, 1000, null), maxScore: clampNum(g && g.maxScore, 0.01, 1000, scale),
      weight: clampNum(g && g.weight, 0, 1000, 1),
    }));
    const current = gradeAverage(grades, scale);
    const totalWeight = clampNum(input && input.totalWeight, 0, 10000, null);
    const remainingWeight = clampNum(input && input.remainingWeight, 0, 10000,
      totalWeight != null && current ? Math.max(0, totalWeight - current.weightDone) : null);
    let needed = null, feasible = null;
    if (current && remainingWeight > 0) {
      const donePoints = (current.average / scale) * current.weightDone;
      const targetPoints = (target / scale) * (current.weightDone + remainingWeight);
      const neededPct = (targetPoints - donePoints) / remainingWeight;
      needed = Math.round(Math.max(0, neededPct) * scale * 100) / 100;
      feasible = neededPct <= 1;
    }
    return { scale, target, current, remainingWeight, neededAverage: needed, feasible,
      note: needed == null ? 'Informa o peso que ainda falta (remainingWeight ou totalWeight) pra calcular quanto precisa tirar.'
        : feasible ? 'Precisa de média ' + needed + ' (de ' + scale + ') no que falta pra chegar em ' + target + '.'
        : 'Mesmo tirando o máximo no que falta, não chega em ' + target + ' só com essas notas — conversa com o professor sobre recuperação/trabalho extra e foca em subir o máximo possível.' };
  }
  function subjectName(s, id) { const x = s.subjects.find(y => y.id === id); return x ? x.name : ''; }
  function dashboard(user, opts = {}) {
    const s = ensureStudies(user);
    const at = dateMs(opts.now) || now();
    const day = 86400000;
    const openEvents = s.events.filter(e => !['feito', 'entregue', 'cancelado'].includes(e.status) && e.dueAt);
    const overdue = openEvents.filter(e => e.dueAt < at).sort((a, b) => a.dueAt - b.dueAt);
    const upcoming = openEvents.filter(e => e.dueAt >= at).sort((a, b) => a.dueAt - b.dueAt);
    const reminders = [];
    for (const e of openEvents) {
      const remindAt = e.remindAt || (e.dueAt - (e.reminderMinutes || 1440) * 60000);
      if (remindAt <= at && e.dueAt >= at - 7 * day) {
        reminders.push({ kind: 'evento', id: e.id, title: e.title, type: e.type, subjectId: e.subjectId,
          subjectName: subjectName(s, e.subjectId), dueAt: e.dueAt, overdue: e.dueAt < at,
          message: (e.dueAt < at ? 'Venceu: ' : 'Chegando: ') + e.title + (subjectName(s, e.subjectId) ? ' · ' + subjectName(s, e.subjectId) : '') });
      }
    }
    for (const r of s.reviews.filter(x => x.status === 'pendente' && x.dueAt <= at)) {
      reminders.push({ kind: 'revisao', id: r.id, title: r.topic, subjectId: r.subjectId,
        subjectName: subjectName(s, r.subjectId), dueAt: r.dueAt, overdue: r.dueAt < at - day,
        message: 'Revisão espaçada de hoje: ' + r.topic });
    }
    reminders.sort((a, b) => a.dueAt - b.dueAt);
    const perSubject = s.subjects.filter(x => !x.archived).map(sub => {
      const grades = s.grades.filter(g => g.subjectId === sub.id);
      const scale = (sub.grading && sub.grading.scale) || s.settings.gradeScale || 10;
      const passing = (sub.grading && sub.grading.passing) != null ? sub.grading.passing : (s.settings.passingGrade || 6);
      const avg = gradeAverage(grades, scale);
      const mastery = s.mastery.filter(m => m.subjectId === sub.id);
      const weak = mastery.filter(m => m.status === 'nao-compreendeu').length;
      const reviewTopics = mastery.filter(m => m.status === 'revisar').length;
      const mastered = mastery.filter(m => m.status === 'dominado').length;
      const subOverdue = overdue.filter(e => e.subjectId === sub.id).length;
      const subUpcoming = upcoming.filter(e => e.subjectId === sub.id && e.dueAt <= at + 14 * day).length;
      const reviewsDue = s.reviews.filter(r => r.subjectId === sub.id && r.status === 'pendente' && r.dueAt <= at).length;
      let difficulty = weak * 3 + reviewTopics * 2 + subOverdue * 3 + reviewsDue + (avg && avg.average < passing ? 4 : 0);
      const evolution = grades.filter(g => g.score != null).sort((a, b) => (a.date || a.createdAt) - (b.date || b.createdAt))
        .map((g, i, arr) => ({ at: g.date || g.createdAt, title: g.title,
          averageSoFar: gradeAverage(arr.slice(0, i + 1), scale).average }));
      return {
        subjectId: sub.id, name: sub.name, formationId: sub.formationId, teacher: sub.teacher,
        schedule: sub.schedule, scale, passing, average: avg, mastery: { mastered, reviewTopics, weak },
        overdue: subOverdue, upcoming14d: subUpcoming, reviewsDue, difficulty,
        difficultyLevel: difficulty >= 8 ? 'alta' : difficulty >= 4 ? 'media' : 'baixa',
        evolution,
        materials: s.materials.filter(m => m.subjectId === sub.id).length,
      };
    }).sort((a, b) => b.difficulty - a.difficulty);
    const priority = [...overdue.map(e => ({ ...e, reason: 'prazo vencido', score: 100 })),
      ...upcoming.slice(0, 20).map(e => ({ ...e, reason: e.dueAt <= at + 2 * day ? 'vence em até 2 dias' : 'prazo chegando',
        score: Math.max(10, 90 - Math.floor((e.dueAt - at) / day) * 5) + (e.priority === 'urgente' ? 20 : e.priority === 'alta' ? 10 : 0) }))]
      .sort((a, b) => b.score - a.score).slice(0, 20)
      .map(e => ({ id: e.id, title: e.title, type: e.type, dueAt: e.dueAt, subjectId: e.subjectId,
        subjectName: subjectName(s, e.subjectId), priority: e.priority, reason: e.reason }));
    /* Calendário: eventos + sessões + aulas da grade nos próximos 30 dias. */
    const calendar = [];
    for (const e of s.events.filter(x => x.dueAt && x.dueAt >= at - day && x.dueAt <= at + 30 * day)) {
      calendar.push({ kind: 'evento', id: e.id, title: e.title, type: e.type, at: e.dueAt, subjectName: subjectName(s, e.subjectId), status: e.status });
    }
    for (const x of s.sessions.filter(x => x.startAt && x.startAt >= at - day && x.startAt <= at + 30 * day)) {
      calendar.push({ kind: 'sessao', id: x.id, title: x.title, type: x.kind, at: x.startAt, endAt: x.endAt, subjectName: subjectName(s, x.subjectId), status: x.status });
    }
    for (const sub of s.subjects.filter(x => !x.archived)) {
      for (const slot of sub.schedule || []) {
        for (let d = 0; d < 30; d++) {
          const date = new Date(at + d * day);
          if (date.getDay() !== slot.weekday) continue;
          const [h, min] = slot.start.split(':').map(Number);
          const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, min).getTime();
          if (start >= at - day) calendar.push({ kind: 'aula', id: sub.id + ':' + start, title: sub.name, type: 'aula', at: start, room: slot.room || sub.room, subjectName: sub.name });
        }
      }
    }
    calendar.sort((a, b) => a.at - b.at);
    const sessionsDone = s.sessions.filter(x => x.status === 'feita');
    const weekAgo = at - 7 * day;
    const minutesWeek = sessionsDone.filter(x => (x.startAt || 0) >= weekAgo).reduce((n, x) => n + (x.minutes || 0), 0);
    const minutesToday = sessionsDone.filter(x => new Date(x.startAt || 0).toDateString() === new Date(at).toDateString())
      .reduce((n, x) => n + (x.minutes || 0), 0);
    return {
      now: at,
      indicators: {
        formations: s.formations.filter(f => !f.archived).length,
        subjects: s.subjects.filter(x => !x.archived).length,
        materials: s.materials.length, projects: s.projects.filter(p => !['entregue', 'concluido'].includes(p.status)).length,
        overdue: overdue.length, upcoming7d: upcoming.filter(e => e.dueAt <= at + 7 * day).length,
        reviewsDue: s.reviews.filter(r => r.status === 'pendente' && r.dueAt <= at).length,
        minutesToday, dailyGoalMinutes: s.settings.dailyMinutes,
        minutesWeek, weeklyGoalMinutes: s.settings.weeklyGoalMinutes,
        usedBytes: usedBytes(s),
      },
      reminders: reminders.slice(0, 30),
      overdue: overdue.slice(0, 20), upcoming: upcoming.slice(0, 30),
      priorities: priority, perSubject, difficultyRadar: perSubject,
      calendar: calendar.slice(0, 200),
      goals: s.goals, settings: s.settings,
      learningMap: perSubject.map(p => ({ subjectId: p.subjectId, name: p.name, mastered: p.mastery.mastered,
        reviewing: p.mastery.reviewTopics, weak: p.mastery.weak, average: p.average ? p.average.average : null, scale: p.scale })),
    };
  }
  function generatePlan(user, input = {}) {
    const s = ensureStudies(user);
    if (input.settings) s.settings = sanitizeSettings({ ...s.settings, ...input.settings }, s.settings);
    const at = dateMs(input.now) || now();
    const horizonDays = Math.round(clampNum(input.horizonDays, 1, 60, 14));
    const dailyCap = Math.round(clampNum(input.dailyMinutes, 5, 720, s.settings.dailyMinutes || 60));
    const availability = sanitizeAvailability(input.availability || s.settings.availability);
    const day = 86400000;
    /* Reorganizar: sessões automáticas futuras ainda planejadas saem (com
       tombstone, pra sync velho não ressuscitar); feitas/manuais ficam. */
    const kept = [];
    for (const x of s.sessions) {
      if (x.auto && x.status === 'planejada' && x.startAt > at) addTombstone(s, 'sessions', x.id, at);
      else kept.push(x);
    }
    s.sessions = kept;
    const busy = s.sessions.filter(x => x.status !== 'pulada' && x.startAt).map(x => [x.startAt, x.endAt || x.startAt + (x.minutes || 25) * 60000]);
    const overlaps = (a, b) => busy.some(([x, y]) => a < y && b > x);
    const tasks = [];
    const dash = dashboard(user, { now: at });
    for (const e of [...dash.overdue, ...dash.upcoming]) {
      tasks.push({ title: 'Preparar: ' + e.title, subjectId: e.subjectId, formationId: e.formationId, eventId: e.id,
        kind: 'preparacao', minutes: e.type === 'prova' ? 50 : 40, deadline: e.dueAt,
        rationale: e.dueAt < at ? 'Prazo vencido: recuperar primeiro.' : 'Prazo em ' + new Date(e.dueAt).toLocaleDateString('pt-BR') + '.' });
      if (e.type === 'prova') tasks.push({ title: 'Simulado/revisão: ' + e.title, subjectId: e.subjectId, formationId: e.formationId,
        eventId: e.id, kind: 'simulado', minutes: 40, deadline: e.dueAt, rationale: 'Prova chegando: treinar sem gabarito na lata e revisar os erros.' });
    }
    for (const r of s.reviews.filter(x => x.status === 'pendente').sort((a, b) => a.dueAt - b.dueAt).slice(0, 20)) {
      tasks.push({ title: 'Revisar: ' + r.topic, subjectId: r.subjectId, formationId: r.formationId, reviewId: r.id,
        kind: 'revisao', minutes: 20, deadline: r.dueAt + 2 * day, rationale: 'Revisão espaçada vencendo.' });
    }
    for (const m of s.mastery.filter(x => x.status !== 'dominado').slice(0, 20)) {
      tasks.push({ title: (m.status === 'nao-compreendeu' ? 'Entender: ' : 'Reforçar: ') + m.topic,
        subjectId: m.subjectId, formationId: m.formationId, kind: 'reforco', minutes: 30,
        deadline: at + horizonDays * day, rationale: m.status === 'nao-compreendeu' ? 'Marcado como não compreendeu.' : 'Marcado pra revisar.' });
    }
    for (const p of dash.perSubject.filter(x => x.average && x.average.average < x.passing).slice(0, 6)) {
      tasks.push({ title: 'Recuperar média: ' + p.name, subjectId: p.subjectId, formationId: p.formationId,
        kind: 'reforco', minutes: 40, deadline: at + horizonDays * day,
        rationale: 'Média ' + p.average.average + ' abaixo de ' + p.passing + '.' });
    }
    const created = [];
    const minutesPerDay = {};
    const slotsFor = date => {
      const wd = date.getDay();
      const avail = availability.filter(a => a.weekday === wd);
      if (avail.length) return avail.map(a => [a.start, a.end]);
      return [['19:00', '21:00']]; // padrão honesto, editável nas configurações
    };
    for (const task of tasks) {
      let placed = false;
      for (let d = 0; d < horizonDays && !placed; d++) {
        const date = new Date(at + d * day);
        const dayKey = date.toDateString();
        if ((minutesPerDay[dayKey] || 0) + task.minutes > dailyCap) continue;
        for (const [startStr, endStr] of slotsFor(date)) {
          const [sh, sm] = startStr.split(':').map(Number);
          const [eh, em] = endStr.split(':').map(Number);
          let cursor = new Date(date.getFullYear(), date.getMonth(), date.getDate(), sh, sm).getTime();
          const slotEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), eh, em).getTime();
          if (cursor < at) cursor = Math.ceil(at / (5 * 60000)) * 5 * 60000;
          while (cursor + task.minutes * 60000 <= slotEnd) {
            const end = cursor + task.minutes * 60000;
            if (task.deadline && task.deadline > at && end > task.deadline) break;
            if (!overlaps(cursor, end)) {
              const session = sanitizeItem('sessions', { ...task, startAt: cursor, endAt: end, auto: true, status: 'planejada' }, null);
              s.sessions.push(session); created.push(session);
              busy.push([cursor, end]);
              minutesPerDay[dayKey] = (minutesPerDay[dayKey] || 0) + task.minutes;
              placed = true;
              break;
            }
            cursor += 10 * 60000;
          }
          if (placed) break;
        }
      }
    }
    s.sessions.sort((a, b) => (a.startAt || 0) - (b.startAt || 0));
    touch(user);
    return { sessions: created, totalPlanned: s.sessions.filter(x => x.status === 'planejada').length,
      availabilityUsed: availability.length ? availability : 'padrão 19:00–21:00 (configura tua disponibilidade pra ajustar)',
      dailyMinutes: dailyCap, horizonDays,
      note: created.length ? 'Cronograma montado por prazo, dificuldade, revisão espaçada e tua disponibilidade. Marca cada sessão como feita pra evolução contar.'
        : 'Nada pra agendar agora: cadastra disciplinas, provas/prazos ou marca tópicos pra revisar que eu monto o cronograma.' };
  }

  /* ---------- fontes acadêmicas verificáveis (links, nunca citação inventada) ---------- */
  function sourceLinks(query) {
    const q = encodeURIComponent(clean(query, 200) || 'tema de estudo');
    return [
      { label: 'Google Acadêmico', url: 'https://scholar.google.com.br/scholar?q=' + q },
      { label: 'Google Livros', url: 'https://www.google.com.br/search?tbm=bks&q=' + q },
      { label: 'SciELO', url: 'https://search.scielo.org/?q=' + q },
      { label: 'Portal de Periódicos CAPES', url: 'https://www-periodicos-capes-gov-br.ezl.periodicos.capes.gov.br/index.php/buscador-primo.html?q=' + q },
      { label: 'BDTD — teses e dissertações', url: 'https://bdtd.ibict.br/vufind/Search/Results?lookfor=' + q },
      { label: 'DOAJ — artigos abertos', url: 'https://doaj.org/search/articles?ref=quick-search&source=' + encodeURIComponent(JSON.stringify({ query: { query_string: { query: clean(query, 200) } } })) },
    ];
  }

  /* ---------- AXIA acadêmica: IA real ou organização local honesta ---------- */
  const STOP = new Set('para com uma uns umas dos das que não nao por pelo pela pelos pelas como mais muito sobre entre quando onde isso esse essa este esta são sao foi foram ser ter seu sua seus suas ao aos à às de do da em no na nos nas e o a os as um'.split(' '));
  function sentencesOf(text) {
    return String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)
      .map(x => x.trim()).filter(x => x.length >= 25 && x.length <= 600).slice(0, 300);
  }
  function keywordsOf(text, max = 12) {
    const freq = new Map();
    for (const w of String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w))) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([w]) => w);
  }
  function headingsOf(text) {
    return String(text || '').split(/\n+/).map(l => l.trim())
      .filter(l => l.length >= 3 && l.length <= 90 && !/[.!?;]$/.test(l) &&
        (/^#{1,4}\s/.test(l) || /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][^a-záéíóúâêôãõç]{2,}$/.test(l) || /^\d+[.)]\s+\S/.test(l)))
      .map(l => l.replace(/^#{1,4}\s*/, '').replace(/^\d+[.)]\s*/, '')).slice(0, 12);
  }
  const escXml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function buildSvg(title, nodes, edges) {
    const labels = (nodes && nodes.length ? nodes.map(n => n.label) : [title]).slice(0, 9);
    const w = 720, h = Math.max(240, 90 + labels.length * 52);
    const cx = 180, cy = h / 2;
    const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + escXml(title) + '">'];
    labels.forEach((label, i) => {
      const y = 60 + i * 52;
      parts.push('<line x1="' + (cx + 90) + '" y1="' + cy + '" x2="430" y2="' + y + '" stroke="#e4572e" stroke-width="2" opacity=".65"/>');
      parts.push('<rect x="430" y="' + (y - 20) + '" width="262" height="42" rx="14" fill="#efeaff" stroke="#6c4bd8"/>');
      parts.push('<text x="446" y="' + (y + 5) + '" font-family="system-ui,sans-serif" font-size="15" fill="#1c1a24">' +
        escXml(String(label).slice(0, 34)) + '</text>');
    });
    parts.push('<rect x="' + (cx - 105) + '" y="' + (cy - 34) + '" width="210" height="68" rx="20" fill="#e4572e"/>');
    parts.push('<text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#ffffff">' +
      escXml(String(title).slice(0, 26)) + '</text>');
    (edges || []).slice(0, 8).forEach((e, i) => {
      parts.push('<text x="430" y="' + (h - 12 - i * 0) + '" font-size="0" fill="none">' + escXml(e.from + ' -> ' + e.to) + '</text>');
    });
    parts.push('</svg>');
    return parts.join('');
  }
  function localArtifact(action, ctx) {
    const text = ctx.sourceText || '';
    const topic = ctx.topic || ctx.materialTitle || ctx.subjectName || ctx.projectTitle || 'teu material';
    const sentences = sentencesOf(text);
    const keywords = keywordsOf(text);
    const headings = headingsOf(text);
    const noText = text.trim().length < 80;
    const base = { text: '', items: [], flashcards: [], questions: [], nodes: [], edges: [], links: [], svg: '' };
    if (action === 'fontes') {
      return { ...base,
        text: 'Não vou inventar citação nem referência. Usa estes buscadores acadêmicos com os termos abaixo, abre a fonte de verdade, confere autor/ano/veículo na página da fonte e só então cita — com o link que tu abriu.',
        items: ['Termos pra buscar: ' + (ctx.prompt || topic), ...(keywords.length ? ['Palavras do teu material: ' + keywords.join(', ')] : []),
          'Critério rápido: prefere artigo/livro/tese com autor identificado, ano, instituição ou periódico — e desconfia de texto sem fonte.'],
        links: sourceLinks(ctx.prompt || topic) };
    }
    if (action === 'trabalho') {
      const brief = ctx.projectBrief || ctx.prompt || '';
      const reqs = String(brief).split(/\n|;/).map(x => x.trim()).filter(x => x.length >= 8).slice(0, 12);
      const draft = ctx.projectDraft || '';
      const paras = draft ? draft.split(/\n\s*\n/).filter(Boolean).length : 0;
      const hasSources = ctx.projectSources > 0 || /https?:\/\//.test(draft);
      return { ...base,
        text: 'Eu oriento, organizo e reviso contigo — mas não escrevo o trabalho por ti, porque aí quem aprende não és tu (e a instituição pode considerar plágio). Vamos por partes.',
        items: [
          ...(reqs.length ? reqs.map(r => 'Do enunciado: ' + r) : ['Cola o enunciado completo no projeto pra eu separar cada exigência.']),
          'Estrutura sugerida pra tu preencher: introdução (problema e objetivo) → desenvolvimento (um tópico por ideia, com fonte) → conclusão (resposta ao objetivo) → referências que tu realmente abriu.',
          draft ? 'Teu rascunho tem ' + paras + ' parágrafo(s) e ' + draft.length + ' caracteres. Revisa: cada parágrafo defende uma ideia só? A introdução promete o que a conclusão entrega?'
            : 'Ainda sem rascunho: começa pelo esqueleto (títulos) e escreve a parte que tu mais domina primeiro.',
          hasSources ? 'Fontes registradas: confere se cada afirmação importante aponta pra uma delas.'
            : 'Nenhuma fonte registrada ainda: busca nos links abaixo e guarda no projeto só o que tu abrir e ler.',
          'Próximo passo teu: escreve 5 linhas da introdução com tuas palavras e me mostra que eu reviso contigo.',
        ],
        links: sourceLinks(ctx.prompt || topic) };
    }
    if (noText) {
      return { ...base,
        text: 'Sem a IA ligada e sem texto legível neste material, eu não consigo interpretar o conteúdo — não vou fingir que li. O que dá pra fazer agora: organizar o material na disciplina, colar o texto (ou descrever a foto/quadro) no campo de texto do material, e aí eu gero resumo, flashcards, mapa e questões a partir dele. Com AXIA_API_KEY + AXIA_MODEL no servidor, foto e documento são interpretados de verdade.',
        items: ['Material: ' + topic, 'Disciplina: ' + (ctx.subjectName || 'não informada'),
          'Passo 1: cola o texto ou tua descrição no material.', 'Passo 2: pede de novo o que tu quer (resumo, aula, flashcards…).'] };
    }
    const scored = sentences.map((s, i) => ({
      s, i, score: keywords.reduce((n, k) => n + (s.toLowerCase().includes(k) ? 1 : 0), 0),
    })).sort((a, b) => b.score - a.score);
    const topSentences = scored.slice(0, 6).sort((a, b) => a.i - b.i).map(x => x.s);
    if (action === 'resumo' || action === 'interpretar') {
      return { ...base,
        text: (action === 'interpretar'
          ? 'Leitura local do material (extração, sem IA): estrutura e ideias principais detectadas abaixo. '
          : 'Resumo extrativo local (trechos-chave do próprio material, sem IA): ') + topSentences.join(' '),
        items: [...(headings.length ? headings.map(h => 'Parte detectada: ' + h) : []),
          'Termos centrais: ' + keywords.join(', '),
          'Confere com o material original: resumo extrativo não substitui a leitura.'] };
    }
    if (action === 'aula') {
      const parts = headings.length ? headings : keywords.slice(0, 4).map(k => 'Entendendo: ' + k);
      return { ...base,
        text: 'Aula personalizada montada a partir do teu material (organização local, sem IA). Estuda uma parte de cada vez e responde as perguntas de conferência com tuas palavras — eu não dou a resposta pronta.',
        items: parts.flatMap((p, i) => [
          'Parte ' + (i + 1) + ' — ' + p,
          topSentences[i % Math.max(1, topSentences.length)] || '',
          'Confere: explica “' + p + '” com um exemplo teu, sem olhar o material.',
        ]).filter(Boolean),
        questions: parts.map(p => ({ prompt: 'O que tu entendeu de “' + p + '”? Explica com tuas palavras.', hint: 'Volta ao trecho do material sobre isso e procura a ideia principal.', options: [] })) };
    }
    if (action === 'flashcards') {
      const cards = [];
      for (const s of sentences) {
        const def = s.match(/^([^.:;]{3,60}?)\s+(?:é|são|significa|consiste em)\s+(.+)$/i);
        if (def && cards.length < 20) cards.push({ front: 'O que é ' + def[1].trim() + '?', back: s });
      }
      for (const s of scored.map(x => x.s)) {
        if (cards.length >= 20) break;
        const kw = keywords.find(k => s.toLowerCase().includes(k) && !cards.some(c => c.back === s));
        if (kw) cards.push({ front: s.replace(new RegExp(kw, 'i'), '_____'), back: kw + ' — ' + s });
      }
      return { ...base, text: 'Flashcards gerados do teu material (local, sem IA). Tenta lembrar antes de virar cada cartão; o que errar, marca o tópico como “revisar”.', flashcards: cards };
    }
    if (action === 'mapa' || action === 'diagrama') {
      const branches = (headings.length ? headings : keywords.slice(0, 6)).slice(0, 8);
      const nodes = branches.map(b => ({
        label: b,
        children: sentences.filter(s => s.toLowerCase().includes(b.toLowerCase().split(' ')[0])).slice(0, 3),
      }));
      const edges = branches.slice(1).map((b, i) => ({ from: branches[i], to: b, label: 'leva a' }));
      return { ...base,
        text: (action === 'mapa' ? 'Mapa mental' : 'Diagrama') + ' montado da estrutura do teu material (local, sem IA).',
        nodes, edges, svg: buildSvg(topic, nodes, edges) };
    }
    if (['questionario', 'simulado', 'exercicio'].includes(action)) {
      const questions = scored.slice(0, action === 'simulado' ? 10 : 8).map(({ s }) => {
        const kw = keywords.find(k => s.toLowerCase().includes(k));
        return kw
          ? { prompt: 'Completa e justifica: ' + s.replace(new RegExp(kw, 'i'), '_____'),
              hint: 'A palavra que falta é um dos termos centrais do material e começa com “' + kw[0] + '”. Tenta antes de voltar ao texto.', options: [] }
          : { prompt: 'Explica com tuas palavras: ' + s, hint: 'Procura a ideia principal da frase.', options: [] };
      });
      return { ...base,
        text: (action === 'simulado' ? 'Simulado' : action === 'exercicio' ? 'Exercício guiado' : 'Questionário') +
          ' a partir do teu material (local, sem IA), sem gabarito na lata: tenta tudo primeiro, usa as dicas e depois confere no material. Me mostra tuas respostas que eu guio a correção contigo.',
        questions };
    }
    if (action === 'revisao') {
      return { ...base,
        text: 'Plano de revisão espaçada a partir do material (local, sem IA): revisa hoje, em 1 dia, 3 dias, 7 dias e 14 dias — cada vez tentando lembrar antes de olhar.',
        items: keywords.slice(0, 8).map(k => 'Revisar o conceito: ' + k),
        questions: keywords.slice(0, 6).map(k => ({ prompt: 'Sem olhar: o que tu lembra sobre “' + k + '”?', hint: 'Se travar, volta só ao trecho desse termo e tenta de novo amanhã.', options: [] })) };
    }
    if (action === 'debate') {
      return { ...base,
        text: 'Debate guiado sobre o material (local, sem IA). Eu pergunto, tu defendes com argumentos do texto — sem resposta certa única.',
        questions: [
          { prompt: 'Qual é a ideia principal de “' + topic + '” e que trecho sustenta isso?', hint: 'Cita o trecho com tuas palavras.', options: [] },
          ...keywords.slice(0, 4).map(k => ({ prompt: 'Alguém poderia discordar sobre “' + k + '”? Que argumento contrário dá pra montar e como tu responderia?', hint: 'Usa um exemplo concreto.', options: [] })),
          { prompt: 'Isso muda alguma coisa na prática da tua formação? Como?', hint: 'Liga com uma situação real da disciplina.', options: [] },
        ] };
    }
    return { ...base, text: topSentences.join(' '), items: ['Termos centrais: ' + keywords.join(', ')] };
  }
  const ACTIONS = {
    interpretar: 'Interpretar material', aula: 'Aula personalizada', resumo: 'Resumo', mapa: 'Mapa mental',
    flashcards: 'Flashcards', diagrama: 'Diagrama', questionario: 'Questionário', simulado: 'Simulado',
    exercicio: 'Exercício guiado', revisao: 'Revisão espaçada', debate: 'Debate', trabalho: 'Trabalho/projeto/TCC',
    fontes: 'Fontes acadêmicas',
  };
  async function axiaStudyArtifact(user, input) {
    const s = ensureStudies(user);
    const action = clean(input && input.action, 40).toLowerCase();
    if (!ACTIONS[action]) {
      const e = new Error('Ação inválida. Usa uma de: ' + Object.keys(ACTIONS).join(', ') + '.');
      e.status = 400; throw e;
    }
    const subject = s.subjects.find(x => x.id === clean(input.subjectId, 80)) || null;
    const material = s.materials.find(x => x.id === clean(input.materialId, 80)) || null;
    const project = s.projects.find(x => x.id === clean(input.projectId, 80)) || null;
    const prompt = clean(input.prompt, 2000);
    const topic = clean(input.topic, 300) || prompt;
    const sourceText = [material && material.extractedText, clean(input.text, 30000),
      project && (project.brief + '\n' + project.draft)].filter(Boolean).join('\n\n').slice(0, 40000);
    const ctx = {
      topic, prompt, sourceText,
      subjectName: subject ? subject.name : clean(input.subjectName, 160),
      materialTitle: material ? material.title : '',
      projectTitle: project ? project.title : '',
      projectBrief: project ? project.brief : '',
      projectDraft: project ? project.draft : '',
      projectSources: project ? project.sources.length : 0,
    };
    let content, provider, limitation = null;
    const imageMaterial = material && material.file && material.file.stored &&
      /^image\//.test(material.file.mime || '') && material.file.size <= 4 * 1024 * 1024 &&
      fs.existsSync(filePath(user, material));
    if (action === 'fontes') {
      /* Fontes: sempre links verificáveis do servidor, com ou sem IA. */
      content = localArtifact(action, ctx);
      provider = deps.axiaConfigured() ? 'axia' : 'fallback-local';
      if (!deps.axiaConfigured()) limitation = deps.axiaLimitation();
    } else if (!deps.axiaConfigured()) {
      content = localArtifact(action, ctx);
      provider = 'fallback-local';
      limitation = deps.axiaLimitation() + ' Isto foi organização/extração local do teu material, sem interpretação de IA.';
    } else {
      const instrucao =
        'ARTEFATO_ESTUDOS action=' + action + ' — Você é a AXIA acadêmica no Modo Imersão (Meus Estudos). ' +
        'Disciplina: ' + (ctx.subjectName || 'não informada') + '. Material: ' + (ctx.materialTitle || 'nenhum') +
        '. Projeto: ' + (ctx.projectTitle || 'nenhum') + '. Pedido da pessoa: ' + (prompt || ACTIONS[action]) + '. ' +
        'REGRA: em estudo, exercício, simulado, questionário e trabalho avaliado, NUNCA entregue a resposta pronta nem escreva o trabalho pela pessoa: gere perguntas/dicas/estrutura e peça a tentativa. ' +
        'Resumo, aula, mapa, flashcards e diagrama ensinam o conteúdo do material com conceito explicado e exemplo prático do tema. Proibido texto meta sobre Muse, desenvolvimento/planejamento da plataforma, etapas internas, estrutura/roteiro ou promessa do que será ensinado. Nunca invente citação, autor, ano ou referência: para fontes, indique apenas termos de busca. ' +
        'Admita incerteza. Responda SOMENTE com JSON válido: {"title":"...","text":"...","items":["..."],' +
        '"flashcards":[{"front":"...","back":"..."}],"questions":[{"prompt":"...","hint":"...","options":["..."]}],' +
        '"nodes":[{"label":"...","children":["..."]}],"edges":[{"from":"...","to":"...","label":"..."}]}. ' +
        'questions NUNCA trazem gabarito/resposta. Preencha só os campos que fazem sentido pra ação.' +
        (sourceText ? '\n\n[MATERIAL DA PESSOA]\n' + sourceText + '\n[FIM DO MATERIAL]' : '\n\n(Sem texto de material anexado: trabalhe com o pedido e diga o que falta.)');
      const userMsg = imageMaterial
        ? { role: 'user', content: [{ type: 'text', text: instrucao },
            { type: 'image_url', image_url: { url: 'data:' + material.file.mime + ';base64,' + fs.readFileSync(filePath(user, material)).toString('base64') } }] }
        : { role: 'user', content: instrucao };
      try {
        const raw = await deps.axiaProviderChat([
          ...deps.axiaSystemMessages({ mode: 'curso', courseTitle: ctx.subjectName, lessonTitle: ctx.materialTitle || ACTIONS[action] }, user),
          userMsg,
        ], { temperature: 0.4, json: true });
        const parsed = deps.parseJsonObject(raw);
        if (!parsed || typeof parsed !== 'object') throw new Error('formato');
        content = sanitizeArtifactContent(parsed);
        if (generatedMetaErrors(content).length) throw new Error('texto meta rejeitado');
        if (action === 'mapa' || action === 'diagrama') {
          content.svg = buildSvg(topic || ctx.materialTitle || ACTIONS[action], content.nodes, content.edges);
        }
        if (action === 'trabalho') content.links = sourceLinks(prompt || ctx.projectTitle || topic);
        provider = 'axia';
        var aiTitle = clean(parsed.title, 240);
      } catch (e) {
        if (e && e.status) throw e; // erro do provedor: honesto, sem fingir
        content = localArtifact(action, ctx);
        provider = 'fallback-local';
        limitation = 'O provedor de IA devolveu formato inválido; fiz a organização local em vez de fingir.';
      }
    }
    const artifact = sanitizeItem('artifacts', {
      formationId: (subject && subject.formationId) || (material && material.formationId) || clean(input.formationId, 80),
      subjectId: subject ? subject.id : '', materialId: material ? material.id : '',
      projectId: project ? project.id : '', kind: action,
      title: (typeof aiTitle !== 'undefined' && aiTitle) || (ACTIONS[action] + (topic ? ': ' + topic.slice(0, 80) : '')),
      provider, limitation: limitation || '', content,
    }, null);
    if (content.svg) artifact.content.svg = content.svg; // gerado aqui, com rótulos escapados
    let saved = null;
    if (input.save !== false) {
      s.artifacts.unshift(artifact);
      s.artifacts = s.artifacts.slice(0, LIMITS.artifacts);
      saved = artifact;
    }
    /* Revisão espaçada de verdade: cria/atualiza itens de revisão. */
    let reviewsCreated = 0;
    if (action === 'revisao' && input.save !== false) {
      const topics = (content.items || []).map(x => x.replace(/^Revisar o conceito:\s*/i, '')).filter(Boolean).slice(0, 12);
      for (const t of topics) {
        const existing = s.reviews.find(r => r.subjectId === (subject ? subject.id : '') &&
          r.topic.toLowerCase() === t.toLowerCase() && r.status === 'pendente');
        if (!existing) {
          s.reviews.push(sanitizeItem('reviews', {
            subjectId: subject ? subject.id : '', formationId: artifact.formationId,
            materialId: material ? material.id : '', topic: t, dueAt: now() + 86400000, intervalDays: 1,
          }, null));
          reviewsCreated++;
        }
      }
    }
    touch(user);
    return { ok: true, action, artifact: saved || artifact, saved: Boolean(saved), provider,
      ...(limitation ? { limitation } : {}), reviewsCreated };
  }

  /* ---------- rotas /api/studies/* (cookie ou Bearer do aparelho) ---------- */
  async function handle(req, res, url, user, helpers) {
    const { sendJson, readBody, rateLimited } = helpers;
    const route = url.pathname;
    if (!route.startsWith('/api/studies')) return false;
    if (!user) { sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro. Meus Estudos fica na mesma conta do site e do aplicativo.' }); return true; }
    const s = ensureStudies(user);
    const writeLimited = () => rateLimited('studies:' + user.id, 600, 10 * 60e3);
    const tooMany = () => sendJson(req, res, 429, { ok: false, erro: 'Muitas alterações de uma vez. Espera um pouquinho.' });

    if (route === '/api/studies' && req.method === 'GET') {
      sendJson(req, res, 200, { ok: true, studies: publicStudies(user), serverTime: now() });
      return true;
    }
    if (route === '/api/studies' && req.method === 'PUT') {
      if (writeLimited()) { tooMany(); return true; }
      const b = await readBody(req, 4 * 1024 * 1024);
      mergeStudies(user, b.studies && typeof b.studies === 'object' ? b.studies : b);
      sendJson(req, res, 200, { ok: true, studies: publicStudies(user), serverTime: now() });
      return true;
    }
    if (route === '/api/studies/dashboard' && req.method === 'GET') {
      sendJson(req, res, 200, { ok: true, dashboard: dashboard(user, { now: url.searchParams.get('now') }) });
      return true;
    }
    if (route === '/api/studies/search' && req.method === 'GET') {
      const q = clean(url.searchParams.get('q'), 200).toLowerCase();
      const subjectId = clean(url.searchParams.get('subjectId'), 80);
      const formationId = clean(url.searchParams.get('formationId'), 80);
      const kind = clean(url.searchParams.get('kind'), 60).toLowerCase();
      const hit = (...fields) => !q || fields.join(' ').toLowerCase().includes(q);
      const materials = s.materials.filter(m =>
        (!subjectId || m.subjectId === subjectId) && (!formationId || m.formationId === formationId) &&
        (!kind || m.kind.toLowerCase() === kind) &&
        hit(m.title, m.description, m.kind, m.source, m.author, (m.tags || []).join(' '), m.extractedText || ''))
        .map(m => publicItem('materials', m));
      sendJson(req, res, 200, { ok: true, q, materials,
        subjects: s.subjects.filter(x => hit(x.name, x.teacher, x.code)),
        projects: s.projects.filter(x => hit(x.title, x.brief, x.type)),
        events: s.events.filter(x => hit(x.title, x.description, x.type)) });
      return true;
    }
    if (route === '/api/studies/plan' && req.method === 'POST') {
      if (writeLimited()) { tooMany(); return true; }
      const b = await readBody(req);
      sendJson(req, res, 200, { ok: true, plan: generatePlan(user, b) });
      return true;
    }
    if (route === '/api/studies/settings' && req.method === 'PUT') {
      if (writeLimited()) { tooMany(); return true; }
      const b = await readBody(req);
      s.settings = sanitizeSettings({ ...s.settings, ...(b.settings || b) }, s.settings);
      touch(user);
      sendJson(req, res, 200, { ok: true, settings: s.settings });
      return true;
    }
    if (route === '/api/studies/grades/calculate' && req.method === 'POST') {
      const b = await readBody(req);
      sendJson(req, res, 200, { ok: true, calculation: calculateGrades(b) });
      return true;
    }
    if (route === '/api/studies/axia' && req.method === 'POST') {
      if (rateLimited('studies-axia:' + user.id, deps.axiaRateLimit || 60, 10 * 60e3)) { tooMany(); return true; }
      const b = await readBody(req, 1024 * 1024);
      try {
        sendJson(req, res, 200, await axiaStudyArtifact(user, b));
      } catch (e) {
        sendJson(req, res, e.status || 400, { ok: false, erro: e.message, error: e.message });
      }
      return true;
    }
    if (route === '/api/studies/mastery/mark' && req.method === 'POST') {
      if (writeLimited()) { tooMany(); return true; }
      const b = await readBody(req);
      const topic = clean(b.topic, 300), subjectId = clean(b.subjectId, 80);
      if (!topic) { sendJson(req, res, 400, { ok: false, erro: 'Diz o tópico (topic).' }); return true; }
      const existing = s.mastery.find(m => m.subjectId === subjectId && m.topic.toLowerCase() === topic.toLowerCase()) || null;
      const item = sanitizeItem('mastery', { ...b, topic, subjectId }, existing);
      if (!item) { sendJson(req, res, 400, { ok: false, erro: 'Tópico inválido.' }); return true; }
      if (existing) Object.assign(existing, item); else s.mastery.push(item);
      touch(user);
      sendJson(req, res, existing ? 200 : 201, { ok: true, item: existing || item });
      return true;
    }
    const reviewResult = route.match(/^\/api\/studies\/reviews\/([A-Za-z0-9._-]{1,80})\/result$/);
    if (reviewResult && req.method === 'POST') {
      if (writeLimited()) { tooMany(); return true; }
      const review = s.reviews.find(r => r.id === reviewResult[1]);
      if (!review) { sendJson(req, res, 404, { ok: false, erro: 'Revisão não encontrada nesta conta.' }); return true; }
      const b = await readBody(req);
      const result = clean(b.result, 40).toLowerCase();
      const day = 86400000;
      if (result === 'lembrei') {
        review.repetitions += 1;
        review.intervalDays = Math.min(90, Math.max(1, Math.round((review.intervalDays || 1) * (review.ease || 2.5))));
      } else if (result === 'quase') {
        review.intervalDays = Math.max(1, Math.round((review.intervalDays || 1) * 1.2));
        review.ease = Math.max(1.3, (review.ease || 2.5) - 0.15);
      } else if (result === 'esqueci') {
        review.repetitions = 0; review.intervalDays = 1;
        review.ease = Math.max(1.3, (review.ease || 2.5) - 0.3);
      } else { sendJson(req, res, 400, { ok: false, erro: 'Resultado inválido: usa lembrei, quase ou esqueci.' }); return true; }
      review.lastResult = result; review.lastAt = now();
      review.dueAt = now() + review.intervalDays * day;
      review.status = 'pendente'; review.updatedAt = now();
      touch(user);
      sendJson(req, res, 200, { ok: true, item: review, nextDueAt: review.dueAt });
      return true;
    }
    const fileMatch = route.match(/^\/api\/studies\/materials\/([A-Za-z0-9._-]{1,80})\/file$/);
    if (fileMatch && req.method === 'GET') {
      const material = s.materials.find(m => m.id === fileMatch[1]);
      if (!material || !material.file || !material.file.stored) {
        sendJson(req, res, 404, { ok: false, erro: 'Este material não tem arquivo guardado neste servidor (só metadados/link/texto).' });
        return true;
      }
      const p = filePath(user, material);
      let data;
      try { data = fs.readFileSync(p); }
      catch { sendJson(req, res, 410, { ok: false, erro: 'O arquivo sumiu do servidor (plano gratuito pode limpar em reinício). Metadados e texto extraído continuam aqui; reenvia o arquivo se precisar.' }); return true; }
      res.writeHead(200, {
        'Content-Type': material.file.mime || 'application/octet-stream',
        'Content-Length': data.length,
        'Content-Disposition': 'inline; filename="' + encodeURIComponent(material.originalName || material.title || 'material') + '"',
        'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : data);
      return true;
    }
    const itemMatch = route.match(/^\/api\/studies\/([a-z]+)(?:\/([A-Za-z0-9._-]{1,80}))?$/);
    if (itemMatch && COLLECTIONS.includes(itemMatch[1])) {
      const collection = itemMatch[1], id = itemMatch[2] || null;
      if (!id && req.method === 'GET') {
        const subjectId = clean(url.searchParams.get('subjectId'), 80);
        const formationId = clean(url.searchParams.get('formationId'), 80);
        let list = s[collection];
        if (subjectId) list = list.filter(x => x.subjectId === subjectId);
        if (formationId) list = list.filter(x => x.formationId === formationId);
        sendJson(req, res, 200, { ok: true, [collection]: list.map(i => publicItem(collection, i)) });
        return true;
      }
      if (writeLimited()) { tooMany(); return true; }
      if (!id && req.method === 'POST') {
        if (s[collection].length >= LIMITS[collection]) {
          sendJson(req, res, 413, { ok: false, erro: 'Limite de ' + LIMITS[collection] + ' itens em ' + collection + ' nesta conta.' });
          return true;
        }
        const b = await readBody(req, collection === 'materials' ? 16 * 1024 * 1024 : 2 * 1024 * 1024);
        const existing = ID_RE.test(clean(b.id, 80)) ? s[collection].find(x => x.id === b.id) || null : null;
        const item = sanitizeItem(collection, b, existing);
        if (!item) { sendJson(req, res, 400, { ok: false, erro: 'Dados inválidos ou faltando campo obrigatório em ' + collection + '.' }); return true; }
        if (collection === 'materials') {
          const kind = item.kind.toLowerCase();
          if ((kind.includes('grava') || kind.includes('áudio') || kind.includes('audio')) && b.file && item.authorized !== true) {
            sendJson(req, res, 400, { ok: false, erro: 'Gravação de aula só com autorização: confirma authorized=true (permissão do professor/instituição) pra guardar o arquivo.' });
            return true;
          }
          if (b.file) {
            if (rateLimited('studies-upload:' + user.id, 60, 10 * 60e3)) { tooMany(); return true; }
            try { storeMaterialFile(user, s, item, b.file); }
            catch (e) { sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); return true; }
          } else if (!item.storageState) {
            item.storageState = item.url ? 'link' : item.extractedText ? 'texto' : 'metadados';
            if (!item.extractedText && !item.url) {
              item.limitation = item.limitation || 'Só metadados guardados: sem arquivo, link ou texto, a AXIA não tem o conteúdo pra interpretar.';
            }
            item.textState = item.extractedText ? 'extraido' : 'sem-texto';
          }
          if (!item.title) item.title = item.originalName || 'Material sem título';
        }
        if (existing) Object.assign(existing, item); else s[collection].push(item);
        touch(user);
        sendJson(req, res, existing ? 200 : 201, { ok: true, item: publicItem(collection, existing || item) });
        return true;
      }
      if (id) {
        const existing = s[collection].find(x => x.id === id);
        if (!existing) { sendJson(req, res, 404, { ok: false, erro: 'Não encontrado nesta conta.' }); return true; }
        if (req.method === 'GET') { sendJson(req, res, 200, { ok: true, item: publicItem(collection, existing) }); return true; }
        if (req.method === 'PUT' || req.method === 'PATCH') {
          const b = await readBody(req, collection === 'materials' ? 16 * 1024 * 1024 : 2 * 1024 * 1024);
          const item = sanitizeItem(collection, { ...b, id }, existing);
          if (!item) { sendJson(req, res, 400, { ok: false, erro: 'Dados inválidos.' }); return true; }
          if (collection === 'materials' && b.file) {
            if ((item.kind.toLowerCase().includes('grava')) && item.authorized !== true) {
              sendJson(req, res, 400, { ok: false, erro: 'Gravação só com autorização confirmada (authorized=true).' }); return true;
            }
            try { storeMaterialFile(user, s, item, b.file); }
            catch (e) { sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); return true; }
          }
          Object.assign(existing, item);
          touch(user);
          sendJson(req, res, 200, { ok: true, item: publicItem(collection, existing) });
          return true;
        }
        if (req.method === 'DELETE') {
          if (collection === 'materials') removeFile(user, existing);
          s[collection] = s[collection].filter(x => x.id !== id);
          addTombstone(s, collection, id, now());
          touch(user);
          sendJson(req, res, 200, { ok: true, deleted: id });
          return true;
        }
      }
    }
    sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho em Meus Estudos.' });
    return true;
  }

  /* Reuso pela Parte 2 (anexos de projeto): mesmo upload/limites/extração
     dos materiais de Meus Estudos, sem duplicar sistema de arquivos. */
  function getMaterial(user, id) {
    const s = ensureStudies(user);
    const material = s.materials.find(m => m.id === clean(id, 80));
    return material ? publicItem('materials', material) : null;
  }
  function createMaterial(user, input) {
    const s = ensureStudies(user);
    if (s.materials.length >= LIMITS.materials) {
      const e = new Error('Limite de ' + LIMITS.materials + ' materiais nesta conta.');
      e.status = 413; throw e;
    }
    const item = sanitizeItem('materials', input || {}, null);
    if (!item) {
      const e = new Error('Material inválido: título, arquivo, link ou texto é obrigatório.');
      e.status = 400; throw e;
    }
    if (input && input.file) {
      storeMaterialFile(user, s, item, input.file);
    } else if (!item.storageState) {
      item.storageState = item.url ? 'link' : item.extractedText ? 'texto' : 'metadados';
      item.textState = item.extractedText ? 'extraido' : 'sem-texto';
      if (!item.extractedText && !item.url) {
        item.limitation = item.limitation || 'Só metadados guardados: sem arquivo, link ou texto, a AXIA não tem o conteúdo pra interpretar.';
      }
    }
    if (!item.title) item.title = item.originalName || 'Material sem título';
    s.materials.push(item);
    touch(user);
    return publicItem('materials', item);
  }

  return {
    COLLECTIONS, LIMITS, emptyStudies, ensureStudies, publicStudies, publicLimits,
    mergeStudies, dashboard, generatePlan, calculateGrades, sourceLinks, handle,
    getMaterial, createMaterial,
  };
}

module.exports = { createStudies, COLLECTIONS, LIMITS, MAX_FILE_BYTES, USER_QUOTA_BYTES };
