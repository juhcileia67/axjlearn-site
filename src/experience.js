'use strict';
/* AXJLearn — experiência inicial e contínua (backend, sem dependências).
   Onboarding por motivos, home configurável, memória EDUCACIONAL com
   consentimento explícito e curiosidades transformáveis/relacionáveis.

   Fronteiras importantes:
   - user.experience.educationalMemory é separada de user.memory (memória
     pessoal) e do histórico de conversas: este módulo nunca lê nem escreve
     nessas duas coisas.
   - A AXIA só recebe memória educacional se enabled E useInAxia forem true
     (consentimento explícito) e o item estiver enabled.
   - Merge de sync por id/updatedAt + tombstones (educationalMemory e
     curiosities); onboarding/home/consentimento: a versão mais nova vence,
     campo ausente nunca apaga. Limite estourado ou dado inválido = erro 400,
     nunca corte silencioso. Sem pagamento, como o resto do AXJLearn. */
const crypto = require('crypto');

const REASONS = [
  { id: 'aprender-novo', label: 'Quero aprender algo novo' },
  { id: 'ja-estudo', label: 'Já estudo e preciso de acompanhamento' },
  { id: 'profissional', label: 'Quero me preparar profissionalmente' },
  { id: 'fazendo', label: 'Quero aprender fazendo' },
  { id: 'curiosidades', label: 'Tenho algumas curiosidades' },
  { id: 'prova', label: 'Quero me preparar para uma prova' },
  { id: 'conversar-axia', label: 'Quero conversar com a AXIA' },
  { id: 'explorar', label: 'Ainda não sei, quero explorar' },
];
const SECTIONS = [
  { id: 'continuar', label: 'Continuar de onde parei' },
  { id: 'recomendacoes', label: 'Recomendações pra você' },
  { id: 'curiosidades', label: 'Minhas curiosidades' },
  { id: 'memoria', label: 'Memória educacional' },
  { id: 'explorar', label: 'Explorar assuntos' },
  { id: 'praticas', label: 'Aprender fazendo' },
  { id: 'vida', label: 'Vida prática' },
  { id: 'comunidades', label: 'Comunidades' },
  { id: 'objetivos', label: 'Meus objetivos' },
  { id: 'caminho', label: 'Meu caminho' },
];
const LIMITS = {
  educationalMemory: 300,
  curiosities: 500,
  deleted: 1000,
  shortcuts: 24,
  tagsPerCuriosity: 20,
  transformationsPerCuriosity: 50,
  relationsPerCuriosity: 100,
  attachmentDataUrlChars: 1500000, /* teto do dataUrl de um anexo */
  attachmentTotalChars: 20000000, /* teto somado dos anexos da conta */
  recommendations: 12,
  relationSuggestions: 20,
};
const MEMORY_KINDS = ['conhecimento', 'dificuldade', 'reforco', 'erro', 'estrategia',
  'interesse', 'objetivo', 'projeto', 'pratica', 'revisao'];
const CURIOSITY_KINDS = ['texto', 'link', 'imagem', 'print', 'documento', 'audio', 'trecho'];
const CURIOSITY_STATUS = ['nova', 'explorando', 'transformada', 'concluida', 'arquivada'];
const TRANSFORM_TYPES = ['resposta', 'aula', 'minicurso', 'curso', 'pesquisa', 'pratica', 'projeto', 'trilha'];
const ONBOARDING_STATUS = ['novo', 'concluido', 'pulado'];
const COLLECTIONS = ['educationalMemory', 'curiosities'];
const ID_RE = /^[A-Za-z0-9._:-]{1,100}$/;
/* anexo: só imagem, áudio, texto puro ou PDF, sempre em dataUrl base64 */
const DATA_URL_RE = /^data:(image\/[a-z0-9.+-]+|audio\/[a-z0-9.+-]+|text\/plain|application\/pdf);base64,[A-Za-z0-9+/=\s]+$/i;
const ATTACHMENT_TYPE_RE = /^(image\/[a-z0-9.+-]+|audio\/[a-z0-9.+-]+|text\/plain|application\/pdf)$/i;

function createExperience(deps) {
  deps = deps || {};
  const clean = typeof deps.clean === 'function'
    ? deps.clean
    : (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
  const saveDb = typeof deps.saveDb === 'function' ? deps.saveDb : () => {};
  const expansionApi = deps.expansionApi || null;
  const contentApi = deps.contentApi || null;
  const now = () => Date.now();
  const bad = msg => { const e = new Error(msg); e.status = 400; return e; };
  const notFound = msg => { const e = new Error(msg); e.status = 404; return e; };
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
  const isObj = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const clone = v => JSON.parse(JSON.stringify(v));
  const stableId = (prefix, text) =>
    prefix + '-' + crypto.createHash('sha1').update(String(text).toLowerCase().trim()).digest('hex').slice(0, 16);
  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function checkList(raw, field) {
    if (raw[field] !== undefined && !Array.isArray(raw[field])) throw bad(field + ' precisa ser uma lista.');
  }
  function checkBool(raw, field, label) {
    if (raw[field] !== undefined && typeof raw[field] !== 'boolean')
      throw bad((label || field) + ' precisa ser true ou false (consentimento explícito, sem meio-termo).');
  }
  function idOf(raw, existing) {
    if (existing) return existing.id;
    const id = clean(raw && raw.id, 100);
    if (id && !ID_RE.test(id)) throw bad('id inválido: usa letras, números, ponto, hífen, sublinhado ou dois-pontos (até 100).');
    return id || crypto.randomUUID();
  }
  function idList(v, max, field) {
    if (v === undefined) return undefined;
    if (!Array.isArray(v)) throw bad(field + ' precisa ser uma lista de ids.');
    const out = [];
    for (const x of v.slice(0, max)) {
      const id = clean(x, 100);
      if (!id) continue;
      if (!ID_RE.test(id)) throw bad(field + ' tem um id inválido.');
      if (!out.includes(id)) out.push(id);
    }
    return out;
  }
  const strList = (v, maxItems, maxLen) =>
    (Array.isArray(v) ? v : []).slice(0, maxItems).map(x => clean(x, maxLen)).filter(Boolean);

  /* ---------- estruturas vazias / ensure ---------- */
  function emptyExperience() {
    return {
      onboarding: { status: 'novo', reasons: [], note: '', completedAt: null, skippedAt: null, updatedAt: null },
      home: {
        sections: SECTIONS.map((s, i) => ({ id: s.id, visible: true, order: i })),
        shortcuts: [], updatedAt: null,
      },
      educationalMemory: { enabled: false, useInAxia: false, items: [], updatedAt: null },
      curiosities: [], deleted: [], updatedAt: null,
    };
  }
  function ensureExperience(user) {
    if (!user.experience || typeof user.experience !== 'object' || Array.isArray(user.experience))
      user.experience = emptyExperience();
    const e = user.experience, base = emptyExperience();
    if (!isObj(e.onboarding)) e.onboarding = base.onboarding;
    e.onboarding = { ...base.onboarding, ...e.onboarding };
    if (!ONBOARDING_STATUS.includes(e.onboarding.status)) e.onboarding.status = 'novo';
    if (!Array.isArray(e.onboarding.reasons)) e.onboarding.reasons = [];
    e.onboarding.reasons = e.onboarding.reasons.filter(r => REASONS.some(x => x.id === r));
    if (!isObj(e.home)) e.home = base.home;
    e.home = { ...base.home, ...e.home };
    if (!Array.isArray(e.home.sections)) e.home.sections = base.home.sections;
    const seen = new Set();
    e.home.sections = e.home.sections.filter(s => isObj(s) && SECTIONS.some(x => x.id === s.id) && !seen.has(s.id) && seen.add(s.id))
      .map(s => ({ id: s.id, visible: s.visible !== false, order: Number.isFinite(Number(s.order)) ? Number(s.order) : 99 }));
    for (const s of SECTIONS)
      if (!seen.has(s.id)) e.home.sections.push({ id: s.id, visible: true, order: e.home.sections.length });
    e.home.sections.sort((a, b) => a.order - b.order);
    e.home.sections.forEach((s, i) => { s.order = i; });
    if (!Array.isArray(e.home.shortcuts)) e.home.shortcuts = [];
    if (!isObj(e.educationalMemory)) e.educationalMemory = base.educationalMemory;
    e.educationalMemory = { ...base.educationalMemory, ...e.educationalMemory };
    e.educationalMemory.enabled = e.educationalMemory.enabled === true;
    e.educationalMemory.useInAxia = e.educationalMemory.useInAxia === true;
    if (!Array.isArray(e.educationalMemory.items)) e.educationalMemory.items = [];
    if (!Array.isArray(e.curiosities)) e.curiosities = [];
    if (!Array.isArray(e.deleted)) e.deleted = [];
    return e;
  }

  /* ---------- sanitização (inválido = 400, não silêncio) ---------- */
  function sanitizeOnboarding(raw, existing) {
    if (!isObj(raw)) throw bad('onboarding inválido: manda um objeto.');
    checkList(raw, 'reasons');
    const base = existing || emptyExperience().onboarding;
    let status = base.status;
    if (raw.status !== undefined) {
      status = clean(raw.status, 20);
      if (!ONBOARDING_STATUS.includes(status))
        throw bad('onboarding.status precisa ser novo, concluido ou pulado.');
    }
    let reasons = base.reasons;
    if (raw.reasons !== undefined) {
      reasons = [];
      for (const r of raw.reasons) {
        const id = clean(r, 40);
        if (!REASONS.some(x => x.id === id)) throw bad('motivo desconhecido no onboarding: ' + (id || '(vazio)'));
        if (!reasons.includes(id)) reasons.push(id);
      }
    }
    const at = dateMs(raw.updatedAt) || now();
    return {
      status, reasons,
      note: raw.note !== undefined ? clean(raw.note, 1000) : base.note,
      completedAt: status === 'concluido'
        ? (dateMs(raw.completedAt) || base.completedAt || at)
        : (raw.completedAt !== undefined ? dateMs(raw.completedAt) : base.completedAt),
      skippedAt: status === 'pulado'
        ? (dateMs(raw.skippedAt) || base.skippedAt || at)
        : (raw.skippedAt !== undefined ? dateMs(raw.skippedAt) : base.skippedAt),
      updatedAt: at,
    };
  }
  function sanitizeShortcut(raw) {
    if (typeof raw === 'string') {
      const view = clean(raw, 60);
      if (!view) return null;
      return { id: stableId('atalho', view), label: view, view };
    }
    if (!isObj(raw)) throw bad('home.shortcuts precisa ser uma lista de atalhos.');
    const view = clean(raw.view || raw.id, 60);
    if (!view) return null;
    const out = {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : stableId('atalho', view + '|' + clean(raw.param, 200)),
      label: clean(raw.label, 80) || view, view,
    };
    const param = clean(raw.param, 300);
    if (param) out.param = param;
    return out;
  }
  function sanitizeHome(raw, existing) {
    if (!isObj(raw)) throw bad('home inválido: manda um objeto.');
    checkList(raw, 'sections'); checkList(raw, 'shortcuts');
    const base = existing || emptyExperience().home;
    let sections = clone(base.sections);
    if (raw.sections !== undefined) {
      const byId = new Map(sections.map(s => [s.id, s]));
      for (const s of raw.sections) {
        if (!isObj(s)) throw bad('home.sections precisa ser uma lista de {id, visible, order}.');
        const id = clean(s.id, 40);
        if (!SECTIONS.some(x => x.id === id)) throw bad('seção desconhecida da home: ' + (id || '(vazia)'));
        checkBool(s, 'visible', 'home.sections.visible');
        const cur = byId.get(id);
        if (s.visible !== undefined) cur.visible = s.visible;
        if (s.order !== undefined) {
          if (!Number.isFinite(Number(s.order))) throw bad('home.sections.order precisa ser um número.');
          cur.order = Number(s.order);
        }
      }
      sections = [...byId.values()].sort((a, b) => a.order - b.order);
      sections.forEach((s, i) => { s.order = i; });
    }
    let shortcuts = base.shortcuts;
    if (raw.shortcuts !== undefined) {
      if (raw.shortcuts.length > LIMITS.shortcuts)
        throw bad('home.shortcuts grande demais (máximo ' + LIMITS.shortcuts + ' atalhos).');
      shortcuts = raw.shortcuts.map(sanitizeShortcut).filter(Boolean);
    }
    return { sections, shortcuts, updatedAt: dateMs(raw.updatedAt) || now() };
  }
  function sanitizeMemoryItem(raw, existing) {
    if (!isObj(raw)) throw bad('item de memória educacional inválido: manda um objeto.');
    checkBool(raw, 'enabled', 'memória educacional: enabled do item');
    const m = existing ? { ...existing, ...raw } : raw;
    const kind = clean(m.kind, 30) || 'conhecimento';
    if (!MEMORY_KINDS.includes(kind))
      throw bad('kind de memória educacional desconhecido: ' + kind + ' (vale: ' + MEMORY_KINDS.join(', ') + ').');
    const title = clean(m.title, 240) || clean(m.topic, 240) || clean(m.detail, 240);
    if (!title) throw bad('item de memória educacional precisa de title (ou topic/detail).');
    return {
      id: idOf(raw, existing), kind, title,
      detail: clean(m.detail, 4000), topic: clean(m.topic, 240),
      source: clean(m.source, 80) || 'manual', evidence: clean(m.evidence, 1000),
      confidence: m.confidence == null ? null : Math.round(clampNum(m.confidence, 0, 100, 0)),
      enabled: m.enabled === undefined ? true : m.enabled === true,
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeAttachment(raw, existing) {
    if (raw === undefined) return existing || null;
    if (raw === null) return null;
    if (!isObj(raw)) throw bad('attachment da curiosidade inválido: manda {name, type, size, dataUrl} ou null.');
    const m = existing ? { ...existing, ...raw } : raw;
    const type = clean(m.type, 80).toLowerCase();
    if (type && !ATTACHMENT_TYPE_RE.test(type))
      throw bad('attachment.type não aceito: só imagem, áudio, text/plain ou application/pdf.');
    const dataUrl = m.dataUrl == null ? '' : String(m.dataUrl);
    if (dataUrl) {
      if (dataUrl.length > LIMITS.attachmentDataUrlChars)
        throw bad('anexo grande demais: dataUrl passa de ' + LIMITS.attachmentDataUrlChars + ' caracteres. Reduz o arquivo e tenta de novo.');
      if (!DATA_URL_RE.test(dataUrl))
        throw bad('attachment.dataUrl inválido: precisa ser data:image/…, data:audio/…, data:text/plain ou data:application/pdf em base64.');
      const mime = dataUrl.slice(5, dataUrl.indexOf(';')).toLowerCase();
      if (type && mime !== type) throw bad('attachment.type não bate com o mime do dataUrl.');
    }
    return {
      name: clean(m.name, 160) || 'anexo', type: type || (dataUrl ? dataUrl.slice(5, dataUrl.indexOf(';')).toLowerCase() : ''),
      size: Math.max(0, Math.round(clampNum(m.size, 0, 50 * 1024 * 1024, 0))),
      dataUrl,
    };
  }
  function sanitizeTransformation(raw, existing) {
    if (!isObj(raw)) throw bad('transformation da curiosidade inválida.');
    const m = existing ? { ...existing, ...raw } : raw;
    const type = clean(m.type, 30);
    if (!TRANSFORM_TYPES.includes(type))
      throw bad('tipo de transformação desconhecido: ' + (type || '(vazio)') + ' (vale: ' + TRANSFORM_TYPES.join(', ') + ').');
    checkList(m, 'steps');
    const status = clean(m.status, 30) || 'preparado';
    if (!['preparado', 'em-andamento', 'concluido', 'arquivado'].includes(status))
      throw bad('status de transformação desconhecido: ' + status);
    return {
      id: idOf(raw, existing), type,
      title: clean(m.title, 240) || type, prompt: clean(m.prompt, 4000),
      steps: strList(m.steps, 30, 500), status,
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeCuriosity(raw, existing) {
    if (!isObj(raw)) throw bad('curiosidade inválida: manda um objeto.');
    checkList(raw, 'tags'); checkList(raw, 'transformations');
    checkList(raw, 'relatedAccepted'); checkList(raw, 'relatedDismissed');
    checkBool(raw, 'favorite', 'curiosidade: favorite');
    const m = existing ? { ...existing, ...raw } : raw;
    const kind = clean(m.kind, 30) || 'texto';
    if (!CURIOSITY_KINDS.includes(kind))
      throw bad('kind de curiosidade desconhecido: ' + kind + ' (vale: ' + CURIOSITY_KINDS.join(', ') + ').');
    const status = clean(m.status, 30) || 'nova';
    if (!CURIOSITY_STATUS.includes(status)) throw bad('status de curiosidade desconhecido: ' + status);
    let url = clean(m.url, 2000);
    if (url) {
      let parsed;
      try { parsed = new URL(url); } catch { throw bad('url da curiosidade inválida.'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:')
        throw bad('url da curiosidade precisa começar com http:// ou https://.');
      url = parsed.toString();
    }
    if (kind === 'link' && !url && !clean(m.body, 10) && !clean(m.title, 10))
      throw bad('curiosidade do tipo link precisa de url (ou título/texto).');
    const title = clean(m.title, 240) || clean(m.body, 240) || clean(m.category, 240) || url;
    if (!title) throw bad('curiosidade precisa de title, body, url ou anexo com nome.');
    if (Array.isArray(m.tags) && m.tags.length > LIMITS.tagsPerCuriosity)
      throw bad('tags demais numa curiosidade (máximo ' + LIMITS.tagsPerCuriosity + ').');
    if (Array.isArray(m.transformations) && m.transformations.length > LIMITS.transformationsPerCuriosity)
      throw bad('transformações demais numa curiosidade (máximo ' + LIMITS.transformationsPerCuriosity + ').');
    /* transformações e relações mesclam por união, nunca somem num sync parcial */
    const transf = new Map(((existing && existing.transformations) || []).map(t => [t.id, t]));
    for (const t of m.transformations || []) {
      const ex = isObj(t) && ID_RE.test(clean(t.id, 100)) ? transf.get(clean(t.id, 100)) : null;
      if (ex && dateMs(t.updatedAt) && dateMs(t.updatedAt) < (ex.updatedAt || 0)) continue;
      const item = sanitizeTransformation(t, ex || null);
      transf.set(item.id, item);
    }
    const accepted = new Set([...((existing && existing.relatedAccepted) || []),
      ...(idList(m.relatedAccepted, LIMITS.relationsPerCuriosity, 'relatedAccepted') || [])]);
    const dismissed = new Set([...((existing && existing.relatedDismissed) || []),
      ...(idList(m.relatedDismissed, LIMITS.relationsPerCuriosity, 'relatedDismissed') || [])]);
    /* decisão explícita neste envio vence o lado contrário guardado */
    for (const id of idList(raw.relatedAccepted, LIMITS.relationsPerCuriosity, 'relatedAccepted') || []) dismissed.delete(id);
    for (const id of idList(raw.relatedDismissed, LIMITS.relationsPerCuriosity, 'relatedDismissed') || []) accepted.delete(id);
    return {
      id: idOf(raw, existing), kind, title,
      body: clean(m.body, 8000), url, category: clean(m.category, 120),
      tags: [...new Set(strList(m.tags, LIMITS.tagsPerCuriosity, 60))],
      favorite: m.favorite === true, status,
      attachment: sanitizeAttachment(raw.attachment, existing ? existing.attachment : null),
      transformations: [...transf.values()]
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, LIMITS.transformationsPerCuriosity),
      relatedAccepted: [...accepted].slice(0, LIMITS.relationsPerCuriosity),
      relatedDismissed: [...dismissed].slice(0, LIMITS.relationsPerCuriosity),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }

  /* ---------- merge de sync: união por id/updatedAt + tombstones ---------- */
  const SANITIZERS = { educationalMemory: sanitizeMemoryItem, curiosities: sanitizeCuriosity };
  const collectionOf = (e, name) => name === 'educationalMemory' ? e.educationalMemory.items : e.curiosities;
  const setCollection = (e, name, list) => {
    if (name === 'educationalMemory') e.educationalMemory.items = list; else e.curiosities = list;
  };
  /* mais novo vence; sem updatedAt no envio = edição explícita de agora */
  const isNewerOrExplicit = (incomingAt, currentAt) => !incomingAt || !currentAt || incomingAt >= currentAt;

  function mergeExperience(user, incomingRaw) {
    /* atômico: erro 400 no meio não deixa meia alteração na conta */
    const snapshot = clone(ensureExperience(user));
    try { return mergeExperienceInner(user, incomingRaw); }
    catch (err) { user.experience = snapshot; throw err; }
  }
  function mergeExperienceInner(user, incomingRaw) {
    const e = ensureExperience(user);
    const incoming = isObj(incomingRaw) && isObj(incomingRaw.experience) ? incomingRaw.experience : incomingRaw;
    if (!isObj(incoming)) throw bad('experience inválido: manda um objeto.');

    const tomb = new Map(e.deleted.map(t => [t.collection + ':' + t.id, t.deletedAt]));
    const addTomb = (collection, id, at) => {
      const col = collection === 'memory' || collection === 'educationalMemoryItems' ? 'educationalMemory' : collection;
      if (!COLLECTIONS.includes(col)) throw bad('deleted.collection desconhecida: ' + clean(collection, 60) + ' (vale: educationalMemory, curiosities).');
      const cleanId = clean(id, 100);
      if (!ID_RE.test(cleanId)) throw bad('deleted.id inválido.');
      const key = col + ':' + cleanId, when = dateMs(at) || now();
      if (!tomb.has(key) || when > tomb.get(key)) tomb.set(key, when);
    };
    if (incoming.deleted !== undefined && !Array.isArray(incoming.deleted)) throw bad('deleted precisa ser uma lista.');
    for (const t of incoming.deleted || []) {
      if (!isObj(t)) throw bad('deleted precisa ser uma lista de {collection, id, deletedAt}.');
      addTomb(t.collection, t.id, t.deletedAt);
    }

    if (incoming.onboarding !== undefined) {
      const incAt = isObj(incoming.onboarding) ? dateMs(incoming.onboarding.updatedAt) : null;
      const sanitized = sanitizeOnboarding(incoming.onboarding, e.onboarding); /* valida mesmo perdendo */
      if (isNewerOrExplicit(incAt, e.onboarding.updatedAt)) e.onboarding = sanitized;
    }
    if (incoming.home !== undefined) {
      const incAt = isObj(incoming.home) ? dateMs(incoming.home.updatedAt) : null;
      const sanitized = sanitizeHome(incoming.home, e.home);
      if (isNewerOrExplicit(incAt, e.home.updatedAt)) e.home = sanitized;
    }

    let memoryItemsIncoming;
    if (incoming.educationalMemory !== undefined) {
      const em = incoming.educationalMemory;
      if (!isObj(em)) throw bad('educationalMemory inválido: manda um objeto.');
      checkList(em, 'items');
      checkBool(em, 'enabled', 'educationalMemory.enabled');
      checkBool(em, 'useInAxia', 'educationalMemory.useInAxia');
      memoryItemsIncoming = em.items;
      /* consentimento: só a versão mais nova (ou edição explícita) muda */
      if (isNewerOrExplicit(dateMs(em.updatedAt), e.educationalMemory.updatedAt)) {
        if (em.enabled !== undefined) e.educationalMemory.enabled = em.enabled;
        if (em.useInAxia !== undefined) e.educationalMemory.useInAxia = em.useInAxia;
        e.educationalMemory.updatedAt = dateMs(em.updatedAt) || now();
      }
    }

    const incomingCollections = { educationalMemory: memoryItemsIncoming, curiosities: incoming.curiosities };
    if (incoming.curiosities !== undefined && !Array.isArray(incoming.curiosities))
      throw bad('curiosities precisa ser uma lista.');
    for (const name of COLLECTIONS) {
      const list = incomingCollections[name];
      if (list !== undefined) {
        if (list.length > LIMITS[name])
          throw bad(name + ' grande demais (máximo ' + LIMITS[name] + ' itens por conta).');
        const map = new Map(collectionOf(e, name).map(i => [i.id, i]));
        for (const raw of list) {
          if (!isObj(raw)) throw bad(name + ' precisa ser uma lista de objetos.');
          if (raw.deleted === true) { addTomb(name, raw.id, raw.deletedAt || raw.updatedAt); continue; }
          const existing = ID_RE.test(clean(raw.id, 100)) ? map.get(clean(raw.id, 100)) || null : null;
          if (existing && dateMs(raw.updatedAt) && dateMs(raw.updatedAt) < (existing.updatedAt || 0)) {
            SANITIZERS[name](raw, existing); /* valida mesmo perdendo o conflito */
            continue;
          }
          const item = SANITIZERS[name](raw, existing);
          map.set(item.id, item);
        }
        if (map.size > LIMITS[name])
          throw bad(name + ' passaria do limite de ' + LIMITS[name] + ' itens por conta. Apaga algo antes de sincronizar mais.');
        setCollection(e, name, [...map.values()]);
      }
      /* tombstones valem mesmo pra coleção que não veio neste envio;
         item mais novo que a exclusão ressuscita de propósito */
      let items = collectionOf(e, name);
      for (const item of items) {
        const at = tomb.get(name + ':' + item.id);
        if (at && at >= (item.updatedAt || 0)) items = items.filter(x => x.id !== item.id);
        else if (at) tomb.delete(name + ':' + item.id);
      }
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setCollection(e, name, items);
    }
    const attachmentChars = e.curiosities.reduce((sum, c) =>
      sum + (c.attachment && c.attachment.dataUrl ? c.attachment.dataUrl.length : 0), 0);
    if (attachmentChars > LIMITS.attachmentTotalChars)
      throw bad('anexos das curiosidades somam demais nesta conta (teto de ' + LIMITS.attachmentTotalChars + ' caracteres de dataUrl).');
    e.deleted = [...tomb.entries()].map(([key, deletedAt]) => {
      const i = key.indexOf(':');
      return { collection: key.slice(0, i), id: key.slice(i + 1), deletedAt };
    }).slice(-LIMITS.deleted);
    e.updatedAt = now();
    saveDb();
    return e;
  }

  function publicExperience(user) {
    const e = ensureExperience(user);
    return {
      ...clone(e),
      catalog: { reasons: clone(REASONS), sections: clone(SECTIONS) },
      limits: { ...LIMITS, note: 'Limites por conta; acima disso o servidor recusa (400) em vez de apagar em silêncio.' },
    };
  }

  /* Contexto pra AXIA: SÓ memória educacional com consentimento duplo
     (enabled + useInAxia) e item enabled. Nunca user.memory nem conversas. */
  function axiaContext(user) {
    if (!user) return null;
    const em = ensureExperience(user).educationalMemory;
    if (em.enabled !== true || em.useInAxia !== true) return null;
    const items = em.items.filter(i => i.enabled !== false).slice(0, 50);
    if (!items.length) return null;
    const lines = items.map(i => {
      const parts = ['[' + i.kind + '] ' + i.title];
      if (i.topic && i.topic !== i.title) parts.push('assunto: ' + i.topic);
      if (i.detail) parts.push(i.detail);
      if (i.evidence) parts.push('evidência: ' + i.evidence);
      if (i.confidence != null) parts.push('confiança: ' + i.confidence + '%');
      return '- ' + parts.join(' — ');
    });
    return 'Memória educacional autorizada pela pessoa (separada da memória pessoal e das conversas; ' +
      'use só pra personalizar ritmo, exemplos, reforço e revisão, sem expor como vigilância):\n' + lines.join('\n');
  }

  /* ---------- derivado (calcula na leitura, não grava) ---------- */
  const STOPWORDS = new Set(('para com uma uns umas dos das que nao por mais como isso esse essa este esta ' +
    'sobre quando onde porque quero saber fazer aprender coisa coisas meu minha teu tua dele dela eles elas ' +
    'muito pouco tambem ainda ja foi ser ter vai vou pode podem fica ficar assim entao depois antes').split(' '));
  function significantWords(text) {
    return [...new Set(semAcento(text).split(/[^a-z0-9]+/)
      .filter(w => w.length >= 4 && !STOPWORDS.has(w)))];
  }
  function relationSuggestions(curiosities) {
    const active = curiosities.filter(c => c.status !== 'arquivada');
    const out = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i], b = active[j];
        const decided = (x, y) =>
          (x.relatedAccepted || []).includes(y.id) || (x.relatedDismissed || []).includes(y.id);
        if (decided(a, b) || decided(b, a)) continue; /* já aceita ou dispensada: não sugere de novo */
        const tagsA = new Set((a.tags || []).map(t => semAcento(t)));
        const sharedTags = (b.tags || []).filter(t => tagsA.has(semAcento(t)));
        const sameCategory = a.category && b.category && semAcento(a.category) === semAcento(b.category);
        const wordsA = new Set(significantWords(a.title + ' ' + a.body));
        const sharedWords = significantWords(b.title + ' ' + b.body).filter(w => wordsA.has(w));
        const score = sharedTags.length * 3 + (sameCategory ? 2 : 0) + Math.min(sharedWords.length, 4);
        if (score < 2) continue;
        const reasons = [
          ...(sharedTags.length ? ['tags em comum: ' + sharedTags.join(', ')] : []),
          ...(sameCategory ? ['mesma categoria: ' + a.category] : []),
          ...(sharedWords.length ? ['palavras em comum: ' + sharedWords.slice(0, 4).join(', ')] : []),
        ];
        out.push({
          id: stableId('rel', [a.id, b.id].sort().join('|')),
          fromId: a.id, toId: b.id, curiosityIds: [a.id, b.id],
          titles: [a.title, b.title], score, reasons, sharedTags, sharedWords: sharedWords.slice(0, 6),
          ...(sameCategory ? { category: a.category } : {}),
          note: 'Sugestão apenas: nada é juntado sozinho; a pessoa aceita ou dispensa.',
        });
      }
    }
    return out.sort((x, y) => y.score - x.score).slice(0, LIMITS.relationSuggestions);
  }

  function expansionSignals(user) {
    /* expansionApi.derived/profile/diagnostic se disponível; senão o que
       estiver gravado em user.expansion. Falha aqui nunca quebra a home. */
    const out = { derived: null, profile: null, diagnostic: null };
    try { if (expansionApi && typeof expansionApi.derived === 'function') out.derived = expansionApi.derived(user); } catch { out.derived = null; }
    const fromApi = key => {
      try {
        const v = expansionApi && expansionApi[key];
        return typeof v === 'function' ? v(user) : (isObj(v) ? v : null);
      } catch { return null; }
    };
    out.profile = fromApi('profile');
    out.diagnostic = fromApi('diagnostic');
    const stored = isObj(user.expansion) ? user.expansion : {};
    if (!out.profile && isObj(stored.profile)) out.profile = stored.profile;
    if (!out.diagnostic && isObj(stored.diagnostic)) out.diagnostic = stored.diagnostic;
    return out;
  }
  const REASON_RECS = {
    'aprender-novo': { title: 'Escolhe um assunto pra começar do zero', detail: 'Diz o que tu quer aprender e a AXIA monta o caminho no teu ritmo.', view: 'explorar' },
    'ja-estudo': { title: 'Organiza o que tu já estuda', detail: 'Disciplinas, prazos, revisões e radar de dificuldades num lugar só.', view: 'estudos' },
    'profissional': { title: 'Monta tua preparação profissional', detail: 'Um caminho com prática e demonstração do que tu aprendeu, sem promessa vazia.', view: 'caminho' },
    'fazendo': { title: 'Aprende fazendo um projeto', detail: 'Menos teoria solta: um projeto guiado, passo a passo, com a AXIA do lado.', view: 'praticas' },
    'curiosidades': { title: 'Guarda tuas curiosidades', detail: 'Texto, link, print, áudio ou trecho: guarda aqui e transforma em aula quando quiser.', view: 'curiosidades' },
    'prova': { title: 'Prepara a prova com revisão espaçada', detail: 'Diagnóstico do que tu já sabe, reforço no que trava e simulado demonstrando.', view: 'estudos' },
    'conversar-axia': { title: 'Conversa com a AXIA', detail: 'Pergunta qualquer coisa, do teu jeito: ela guia sem dar resposta na lata nos estudos.', view: 'axia' },
    'explorar': { title: 'Explora sem compromisso', detail: 'Passeia pelos assuntos e guarda o que chamar tua atenção como curiosidade.', view: 'explorar' },
  };

  function derived(user) {
    const e = ensureExperience(user);
    const state = isObj(user.state) ? user.state : {};
    const sig = expansionSignals(user);
    const profile = sig.profile || {}, diagnostic = sig.diagnostic || {};
    const recommendations = [];
    const seenRec = new Set();
    const addRec = (id, title, detail, evidence, action, priority) => {
      const key = semAcento(title);
      if (!title || seenRec.has(id) || seenRec.has(key)) return;
      seenRec.add(id); seenRec.add(key);
      recommendations.push({ id, title, detail, evidence, action, priority: priority || 50 });
    };

    if (e.onboarding.status === 'novo')
      addRec('onboarding', 'Conta pra gente por que tu veio', 'Trinta segundos escolhendo teus motivos e a home já nasce do teu jeito. Dá pra pular.',
        'Onboarding ainda não respondido nem pulado.', { view: 'inicio', param: 'onboarding' }, 100);
    for (const reasonId of e.onboarding.reasons) {
      const r = REASON_RECS[reasonId];
      if (r) addRec('motivo:' + reasonId, r.title, r.detail,
        'Tu marcou no começo: “' + REASONS.find(x => x.id === reasonId).label + '”.' +
        (e.onboarding.note ? ' Tua nota: ' + e.onboarding.note : ''),
        { view: r.view }, 80);
    }

    /* continuar: progresso real gravado, com título do catálogo se der */
    const progress = isObj(state.progress) ? state.progress : {};
    const certs = new Set((Array.isArray(state.certificates) ? state.certificates : []).map(c => c && c.courseId));
    for (const [key, value] of Object.entries(progress).slice(0, 30)) {
      if (!key.startsWith('curso:') || value === 'done') continue;
      const courseId = key.slice(6);
      if (certs.has(courseId)) continue;
      let title = courseId;
      try { const c = contentApi && contentApi.byId && contentApi.byId(courseId); if (c && c.title) title = c.title; } catch {}
      addRec('continuar:' + courseId, 'Continua: ' + title, 'Retoma de onde tu parou, sem recomeçar do zero.',
        'Há progresso gravado neste curso e ele ainda não foi concluído/demonstrado.',
        { view: 'continuar', param: courseId }, 95);
      break;
    }
    for (const c of (Array.isArray(state.createdCourses) ? state.createdCourses : []).slice(0, 3)) {
      if (!isObj(c) || !clean(c.title || c.goal, 10)) continue;
      addRec('meu-curso:' + clean(c.id, 80), 'Segue teu curso: ' + clean(c.title || c.goal, 160),
        'Teu curso criado continua aqui, no teu ritmo.', 'Curso criado por ti e ainda em andamento.',
        { view: 'continuar', param: clean(c.id, 80) }, 70);
    }

    /* diagnóstico/perfil/radar da expansão */
    if (diagnostic.status && diagnostic.status !== 'concluido' && (diagnostic.topic || diagnostic.goal))
      addRec('diagnostico', 'Termina o diagnóstico de ' + (diagnostic.topic || diagnostic.goal),
        'Com o diagnóstico completo, a AXIA acerta ritmo, exemplos e reforço.',
        'Diagnóstico iniciado (' + diagnostic.status + ') e ainda não concluído.', { view: 'caminho' }, 85);
    const radar = (sig.derived && Array.isArray(sig.derived.radar)) ? sig.derived.radar : [];
    for (const s of radar.slice(0, 3)) {
      if (!s || !s.topic) continue;
      addRec('radar:' + clean(s.id || s.topic, 100), 'Reforça: ' + clean(s.topic, 160),
        clean(s.recommendation, 300) || 'Prática guiada e revisão espaçada até demonstrar domínio.',
        clean(s.evidence, 300) || 'Sinal ativo no radar de dificuldades.', { view: 'estudos', param: clean(s.topic, 160) }, 90);
    }
    const difficulties = [...new Set([...(profile.difficulties || []), ...(diagnostic.difficulties || [])])];
    for (const d of difficulties.slice(0, 2))
      addRec('dificuldade:' + stableId('dif', d), 'Destrava: ' + clean(d, 160),
        'Prática guiada com a AXIA, sem resposta na lata, até ficar leve.',
        'Dificuldade registrada no teu perfil/diagnóstico.', { view: 'axia', param: clean(d, 160) }, 75);
    const goals = [...new Set([
      ...(Array.isArray(state.goals) ? state.goals.map(g => typeof g === 'string' ? g : g && (g.title || g.goal)) : []),
      ...(profile.goals || []), ...(diagnostic.goal ? [diagnostic.goal] : []),
    ].map(g => clean(g, 240)).filter(Boolean))];
    for (const g of goals.slice(0, 2))
      addRec('objetivo:' + stableId('obj', g), 'Teu objetivo: ' + g,
        'Um próximo passo pequeno e demonstrável vale mais que plano gigante parado.',
        'Objetivo registrado na tua conta.', { view: 'objetivos', param: g }, 72);

    /* memória educacional: recomenda só se a pessoa ligou (enabled);
       pra AXIA o consentimento é duplo, aqui é a própria home dela */
    if (e.educationalMemory.enabled) {
      const items = e.educationalMemory.items.filter(i => i.enabled !== false);
      const reinforce = items.filter(i => ['dificuldade', 'erro', 'reforco', 'revisao'].includes(i.kind));
      for (const i of reinforce.slice(0, 2))
        addRec('memoria:' + i.id, 'Revisa: ' + i.title,
          i.detail || 'Reforço guiado a partir do que ficou registrado.',
          'Memória educacional (' + i.kind + (i.topic ? ', ' + i.topic : '') + ')' +
          (i.evidence ? ': ' + i.evidence : '.'),
          { view: 'memoria', param: i.id }, 78);
      const pursue = items.filter(i => ['objetivo', 'projeto', 'interesse', 'pratica'].includes(i.kind));
      for (const i of pursue.slice(0, 1))
        addRec('memoria:' + i.id, 'Segue: ' + i.title, i.detail || 'Próximo passo do que tu registrou.',
          'Memória educacional (' + i.kind + ') registrada por ti.', { view: 'memoria', param: i.id }, 68);
    }

    /* curiosidades favoritas/recentes viram próximo passo */
    const curiosities = e.curiosities.filter(c => c.status !== 'arquivada');
    const fav = curiosities.find(c => c.favorite && c.status !== 'concluida');
    if (fav)
      addRec('curiosidade:' + fav.id, 'Explora tua curiosidade favorita: ' + fav.title,
        'Transforma em resposta, aula, prática ou projeto quando quiser.',
        'Curiosidade marcada como favorita' + (fav.category ? ' em ' + fav.category : '') + '.',
        { view: 'curiosidades', param: fav.id }, 74);
    const fresh = curiosities.find(c => c.status === 'nova' && (!fav || c.id !== fav.id));
    if (fresh)
      addRec('curiosidade:' + fresh.id, 'Olha essa curiosidade guardada: ' + fresh.title,
        'Ela está esperando virar aprendizado: uma resposta rápida já destrava.',
        'Curiosidade recente ainda no estado “nova”.', { view: 'curiosidades', param: fresh.id }, 60);

    /* curso do catálogo que conversa com interesses/objetivos (se houver) */
    try {
      const courses = contentApi && Array.isArray(contentApi.COURSES) ? contentApi.COURSES : [];
      const wanted = significantWords([...(profile.interests || []), ...goals,
        ...curiosities.flatMap(c => c.tags || [])].join(' '));
      if (courses.length && wanted.length) {
        let best = null;
        for (const c of courses) {
          if (!c || (c.status && c.status !== 'publicado')) continue;
          const hay = semAcento([c.title, c.area, c.desc || c.description].join(' '));
          const hits = wanted.filter(w => hay.includes(w));
          if (hits.length && (!best || hits.length > best.hits.length)) best = { c, hits };
        }
        if (best)
          addRec('curso:' + best.c.id, 'Curso pra ti: ' + clean(best.c.title, 160),
            clean(best.c.desc || best.c.description, 300) || 'Curso completo do catálogo, do zero ao avançado.',
            'Combina com teus interesses/objetivos: ' + best.hits.slice(0, 4).join(', ') + '.',
            { view: 'cursos', param: clean(best.c.id, 100) }, 65);
      }
    } catch {}

    if (!recommendations.length)
      addRec('explorar', 'Explora um assunto novo', 'Qualquer assunto vale: escolhe um e a AXIA monta o caminho contigo.',
        'Ainda não há motivos, progresso nem curiosidades pra recomendar algo específico.', { view: 'explorar' }, 40);
    recommendations.sort((a, b) => b.priority - a.priority);

    /* plano: passos curtos e demonstráveis, na ordem de fazer */
    const steps = [];
    const addStep = (id, title, detail, evidence, action) => {
      if (steps.some(s => s.id === id) || steps.length >= 7) return;
      steps.push({ id, title, detail, evidence, action, status: 'sugerido' });
    };
    if (e.onboarding.status === 'novo')
      addStep('passo:onboarding', 'Responder (ou pular) o começo', 'Escolhe teus motivos pra home nascer do teu jeito.',
        'Onboarding pendente.', { view: 'inicio', param: 'onboarding' });
    if (diagnostic.topic || diagnostic.goal)
      addStep('passo:diagnostico', 'Diagnóstico de ' + (diagnostic.topic || diagnostic.goal),
        diagnostic.status === 'concluido' ? 'Já concluído: usa o resumo pra guiar o ritmo.' : 'Completa pra AXIA saber teu ponto de partida.',
        'Objetivo/assunto registrado no diagnóstico.', { view: 'caminho' });
    for (const r of recommendations.slice(0, 4))
      addStep('passo:' + r.id, r.title, r.detail, r.evidence, r.action);
    addStep('passo:demonstrar', 'Demonstrar o que aprendeu', 'Certificado só depois de demonstrar na avaliação — abrir telas não conta.',
      'Regra do AXJLearn pra qualquer curso.', { view: 'caminho' });

    /* atalhos: os da pessoa mandam; sem eles, derivados dos motivos */
    let shortcuts = (e.home.shortcuts || []).map(s => sanitizeShortcut(s)).filter(Boolean);
    if (!shortcuts.length) {
      const base = [
        { id: 'continuar', label: 'Continuar', view: 'continuar' },
        { id: 'curiosidades', label: 'Curiosidades', view: 'curiosidades' },
        { id: 'axia', label: 'AXIA', view: 'axia' },
        { id: 'explorar', label: 'Explorar', view: 'explorar' },
      ];
      const byReason = {
        'ja-estudo': { id: 'estudos', label: 'Meus Estudos', view: 'estudos' },
        'prova': { id: 'estudos', label: 'Meus Estudos', view: 'estudos' },
        'fazendo': { id: 'praticas', label: 'Aprender fazendo', view: 'praticas' },
        'profissional': { id: 'caminho', label: 'Meu caminho', view: 'caminho' },
        'aprender-novo': { id: 'cursos', label: 'Cursos', view: 'cursos' },
      };
      const extra = e.onboarding.reasons.map(r => byReason[r]).filter(Boolean);
      const seen = new Set();
      shortcuts = [...extra, ...base].filter(s => !seen.has(s.id) && seen.add(s.id)).slice(0, 8);
    }

    const relations = relationSuggestions(e.curiosities);
    return {
      recommendations: recommendations.slice(0, LIMITS.recommendations),
      plan: { title: 'Teu próximo caminho', steps },
      planSteps: steps,
      shortcuts,
      relationSuggestions: relations,
      homeSections: clone(e.home.sections),
      summary: {
        onboardingStatus: e.onboarding.status,
        reasons: [...e.onboarding.reasons],
        educationalMemory: {
          enabled: e.educationalMemory.enabled, useInAxia: e.educationalMemory.useInAxia,
          itemCount: e.educationalMemory.items.length,
          axiaCanUse: e.educationalMemory.enabled && e.educationalMemory.useInAxia,
        },
        curiosities: {
          total: e.curiosities.length,
          favorites: e.curiosities.filter(c => c.favorite).length,
          fresh: e.curiosities.filter(c => c.status === 'nova').length,
          relationSuggestions: relations.length,
        },
      },
    };
  }

  function payload(user) {
    return { ok: true, experience: publicExperience(user), derived: derived(user), serverTime: now() };
  }

  /* ---------- transformar curiosidade (prepara, não finge ter feito) ---------- */
  const TRANSFORM_PLANS = {
    resposta: { label: 'Resposta', steps: ['Ler o que foi guardado e separar a pergunta central', 'Responder direto, com um exemplo do dia a dia', 'Fechar com uma pergunta pra conferir se fez sentido'] },
    aula: { label: 'Aula', steps: ['Abrir com a dúvida que originou a curiosidade', 'Explicar a ideia central com exemplos, no jeito de aprender da pessoa', 'Prática guiada curta, sem resposta na lata', 'Resumo do que foi aprendido e próximo passo'] },
    minicurso: { label: 'Minicurso', steps: ['Mapear o que já se sabe sobre o assunto', 'Três a cinco aulas curtas, do básico ao uso real', 'Prática em cada aula', 'Demonstração final do que aprendeu'] },
    curso: { label: 'Curso', steps: ['Diagnóstico do ponto de partida', 'Módulos do zero ao avançado, com fontes verificáveis', 'Práticas e projetos ao longo do caminho', 'Avaliação demonstrando aprendizagem antes de qualquer certificado'] },
    pesquisa: { label: 'Pesquisa', steps: ['Formular a pergunta de pesquisa', 'Buscar fontes confiáveis e registrar de onde veio cada ideia', 'Comparar o que as fontes dizem e onde discordam', 'Concluir com o que dá pra afirmar e o que segue em aberto'] },
    pratica: { label: 'Prática', steps: ['Escolher um exercício pequeno e seguro pra começar', 'Fazer acompanhando o passo a passo', 'Registrar o que travou e o que funcionou', 'Repetir variando um pouco, até ficar leve'] },
    projeto: { label: 'Projeto', steps: ['Definir o que vai ser construído e pra quem', 'Quebrar em etapas pequenas e demonstráveis', 'Construir etapa por etapa com a AXIA do lado', 'Mostrar o resultado e registrar o que aprendeu'] },
    trilha: { label: 'Trilha', steps: ['Desenhar o caminho do ponto atual até o objetivo', 'Ordenar assuntos, práticas e revisões', 'Marcar o que já foi demonstrado e o que falta', 'Revisar a trilha conforme o ritmo real'] },
  };
  function buildTransformation(curiosity, type) {
    const plan = TRANSFORM_PLANS[type];
    const base = curiosity.body || curiosity.url || curiosity.title;
    return sanitizeTransformation({
      type,
      title: plan.label + ': ' + curiosity.title,
      prompt: 'Transforma esta curiosidade em ' + plan.label.toLowerCase() + ' no AXJLearn, guiando sem dar ' +
        'resposta na lata quando for estudo e adaptando ao jeito de aprender da pessoa. Curiosidade (' +
        curiosity.kind + '): ' + curiosity.title +
        (curiosity.category ? ' | categoria: ' + curiosity.category : '') +
        (curiosity.tags.length ? ' | tags: ' + curiosity.tags.join(', ') : '') +
        ' | conteúdo: ' + clean(base, 2000),
      steps: plan.steps, status: 'preparado', createdAt: now(), updatedAt: now(),
    }, null);
  }

  /* ---------- rotas autenticadas ---------- */
  async function handle(req, res, url, user, helpers) {
    const { sendJson, readBody, rateLimited } = helpers || {};
    const route = url.pathname;
    if (route !== '/api/experience' && !route.startsWith('/api/experience/')) return false;
    if (!user) {
      sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro. Onboarding, memória educacional e curiosidades ficam na mesma conta do site e do aplicativo.' });
      return true;
    }
    const writeLimited = () => typeof rateLimited === 'function' &&
      rateLimited('experience:' + user.id, 600, 10 * 60e3);
    const tooMany = () => sendJson(req, res, 429, { ok: false, erro: 'Muitas alterações de uma vez. Espera um pouquinho.' });
    const findMemory = id => ensureExperience(user).educationalMemory.items.find(i => i.id === id);
    const findCuriosity = id => ensureExperience(user).curiosities.find(c => c.id === id);
    try {
      if (route === '/api/experience' && req.method === 'GET') {
        sendJson(req, res, 200, payload(user));
        return true;
      }
      if (req.method !== 'GET' && writeLimited()) { tooMany(); return true; }

      if (route === '/api/experience' && req.method === 'PUT') {
        const b = await readBody(req, 24 * 1024 * 1024);
        mergeExperience(user, b);
        sendJson(req, res, 200, payload(user));
        return true;
      }
      if (route === '/api/experience/onboarding' && req.method === 'PUT') {
        const b = await readBody(req, 512 * 1024);
        mergeExperience(user, { onboarding: isObj(b) && isObj(b.onboarding) ? b.onboarding : b });
        sendJson(req, res, 200, payload(user));
        return true;
      }
      if (route === '/api/experience/home' && req.method === 'PUT') {
        const b = await readBody(req, 512 * 1024);
        mergeExperience(user, { home: isObj(b) && isObj(b.home) ? b.home : b });
        sendJson(req, res, 200, payload(user));
        return true;
      }

      /* memória educacional: consentimento e/ou item num POST só */
      if (route === '/api/experience/memory' && req.method === 'POST') {
        const b = await readBody(req, 1024 * 1024);
        if (!isObj(b)) throw bad('memory inválido: manda um objeto.');
        const consent = isObj(b.consent) ? b.consent : b;
        const hasConsent = consent.enabled !== undefined || consent.useInAxia !== undefined;
        const itemRaw = isObj(b.item) ? b.item
          : (b.title !== undefined || b.kind !== undefined || b.detail !== undefined || b.topic !== undefined ? b : null);
        if (!hasConsent && !itemRaw)
          throw bad('manda o consentimento ({enabled, useInAxia}) e/ou um item de memória educacional.');
        const em = {};
        if (hasConsent) {
          checkBool(consent, 'enabled', 'educationalMemory.enabled');
          checkBool(consent, 'useInAxia', 'educationalMemory.useInAxia');
          if (consent.enabled !== undefined) em.enabled = consent.enabled;
          if (consent.useInAxia !== undefined) em.useInAxia = consent.useInAxia;
          em.updatedAt = now();
        }
        let item = null;
        if (itemRaw) {
          item = sanitizeMemoryItem(itemRaw, itemRaw.id ? findMemory(clean(itemRaw.id, 100)) || null : null);
          em.items = [item];
        }
        mergeExperience(user, { educationalMemory: em });
        sendJson(req, res, item ? 201 : 200, { ...payload(user), ...(item ? { item: findMemory(item.id) } : {}) });
        return true;
      }
      const memoryMatch = route.match(/^\/api\/experience\/memory\/([^/]+)$/);
      if (memoryMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
        const id = decodeURIComponent(memoryMatch[1]);
        if (!findMemory(id)) throw notFound('Item de memória educacional não encontrado nesta conta.');
        if (req.method === 'DELETE') {
          mergeExperience(user, { deleted: [{ collection: 'educationalMemory', id, deletedAt: now() }] });
          sendJson(req, res, 200, { ...payload(user), deleted: id });
          return true;
        }
        const b = await readBody(req, 1024 * 1024);
        const raw = isObj(b) && isObj(b.item) ? b.item : b;
        if (!isObj(raw)) throw bad('item de memória educacional inválido.');
        const item = sanitizeMemoryItem({ ...raw, id, updatedAt: now() }, findMemory(id));
        mergeExperience(user, { educationalMemory: { items: [item] } });
        sendJson(req, res, 200, { ...payload(user), item: findMemory(id) });
        return true;
      }

      if (route === '/api/experience/curiosities' && req.method === 'POST') {
        const b = await readBody(req, 3 * 1024 * 1024);
        const raw = isObj(b) && isObj(b.curiosity) ? b.curiosity : b;
        if (!isObj(raw)) throw bad('curiosidade inválida: manda um objeto.');
        const curiosity = sanitizeCuriosity(raw, raw.id ? findCuriosity(clean(raw.id, 100)) || null : null);
        mergeExperience(user, { curiosities: [curiosity] });
        sendJson(req, res, 201, { ...payload(user), curiosity: findCuriosity(curiosity.id) });
        return true;
      }
      const transformMatch = route.match(/^\/api\/experience\/curiosities\/([^/]+)\/transform$/);
      if (transformMatch && req.method === 'POST') {
        const id = decodeURIComponent(transformMatch[1]);
        const curiosity = findCuriosity(id);
        if (!curiosity) throw notFound('Curiosidade não encontrada nesta conta.');
        const b = await readBody(req, 512 * 1024);
        const type = clean(isObj(b) ? b.type : '', 30);
        if (!TRANSFORM_TYPES.includes(type))
          throw bad('type de transformação desconhecido: ' + (type || '(vazio)') + ' (vale: ' + TRANSFORM_TYPES.join(', ') + ').');
        if ((curiosity.transformations || []).length >= LIMITS.transformationsPerCuriosity)
          throw bad('transformações demais nesta curiosidade (máximo ' + LIMITS.transformationsPerCuriosity + ').');
        const transformation = buildTransformation(curiosity, type);
        mergeExperience(user, {
          curiosities: [{ ...clone(curiosity), status: 'transformada', transformations: [transformation], updatedAt: now() }],
        });
        sendJson(req, res, 201, {
          ...payload(user), transformation,
          curiosity: findCuriosity(id),
        });
        return true;
      }
      const relationsMatch = route.match(/^\/api\/experience\/curiosities\/([^/]+)\/relations$/);
      if (relationsMatch && req.method === 'POST') {
        const id = decodeURIComponent(relationsMatch[1]);
        const curiosity = findCuriosity(id);
        if (!curiosity) throw notFound('Curiosidade não encontrada nesta conta.');
        const b = await readBody(req, 512 * 1024);
        if (!isObj(b)) throw bad('relations inválido: manda {relatedId, decision}.');
        const relatedId = clean(b.relatedId, 100);
        if (!relatedId || relatedId === id) throw bad('relatedId precisa ser outra curiosidade desta conta.');
        const related = findCuriosity(relatedId);
        if (!related) throw notFound('Curiosidade relacionada não encontrada nesta conta.');
        const decisionRaw = semAcento(clean(b.decision, 30));
        const decision = ['accepted', 'accept', 'aceita', 'aceitar', 'relacionada', 'relacionar'].includes(decisionRaw)
          ? 'accepted'
          : ['dismissed', 'dismiss', 'dispensada', 'dispensar', 'ignorada', 'ignorar'].includes(decisionRaw)
            ? 'dismissed' : null;
        if (!decision) throw bad('decision precisa ser accepted ou dismissed.');
        const patch = (c, otherId) => ({
          ...clone(c), updatedAt: now(),
          relatedAccepted: decision === 'accepted' ? [otherId] : [],
          relatedDismissed: decision === 'dismissed' ? [otherId] : [],
        });
        /* a decisão vale dos dois lados e nunca junta os conteúdos */
        const a = patch(curiosity, relatedId), other = patch(related, id);
        if (decision === 'accepted') {
          a.relatedDismissed = (curiosity.relatedDismissed || []).filter(x => x !== relatedId);
          other.relatedDismissed = (related.relatedDismissed || []).filter(x => x !== id);
        } else {
          a.relatedAccepted = (curiosity.relatedAccepted || []).filter(x => x !== relatedId);
          other.relatedAccepted = (related.relatedAccepted || []).filter(x => x !== id);
        }
        mergeExperience(user, { curiosities: [a, other] });
        sendJson(req, res, 200, { ...payload(user), curiosity: findCuriosity(id), related: findCuriosity(relatedId), decision });
        return true;
      }
      const curiosityMatch = route.match(/^\/api\/experience\/curiosities\/([^/]+)$/);
      if (curiosityMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
        const id = decodeURIComponent(curiosityMatch[1]);
        if (!findCuriosity(id)) throw notFound('Curiosidade não encontrada nesta conta.');
        if (req.method === 'DELETE') {
          mergeExperience(user, { deleted: [{ collection: 'curiosities', id, deletedAt: now() }] });
          sendJson(req, res, 200, { ...payload(user), deleted: id });
          return true;
        }
        const b = await readBody(req, 3 * 1024 * 1024);
        const raw = isObj(b) && isObj(b.curiosity) ? b.curiosity : b;
        if (!isObj(raw)) throw bad('curiosidade inválida.');
        const curiosity = sanitizeCuriosity({ ...raw, id, updatedAt: now() }, findCuriosity(id));
        mergeExperience(user, { curiosities: [curiosity] });
        sendJson(req, res, 200, { ...payload(user), curiosity: findCuriosity(id) });
        return true;
      }
    } catch (err) {
      sendJson(req, res, err.status || 400, { ok: false, erro: err.message || 'Pedido inválido.' });
      return true;
    }
    sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho na experiência (/api/experience, /onboarding, /home, /memory, /curiosities).' });
    return true;
  }

  return {
    REASONS, SECTIONS, LIMITS, emptyExperience, ensureExperience, mergeExperience,
    publicExperience, derived, payload, axiaContext, handle,
  };
}

module.exports = { createExperience, REASONS, SECTIONS, LIMITS };
