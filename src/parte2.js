'use strict';
/* AXJLearn — Expansão Parte 2: modos de aula, Aprender Fazendo (projetos
   reais) e trilhas inteligentes. Integrado ao existente, sem duplicar:
   - fonte da aula pode ser curso pronto, curso criado, material de Meus
     Estudos, guia, projeto, nó de trilha ou assunto livre (texto livre:
     exemplos nunca são lista fechada, vale qualquer assunto);
   - anexos de projeto são materiais de Meus Estudos (mesmo upload/limites);
   - perfil/radar da Parte 1 adaptam modo preferido, reforços e trilhas;
   - bolha/prática universal recebem contexto {mode:'curso'|'projeto'|
     'trilha', ...} pra AXIA guiar sem resposta na lata;
   - exercícios/verificação: gabarito (answerIndex/acceptedAnswers/criteria)
     fica SÓ no servidor, nunca sai no payload público; correção é aqui.
   Sem pagamento. Certificado continua só demonstrando (fluxo existente);
   verificar um projeto não emite certificado. Com AXIA_API_KEY+AXIA_MODEL
   gera pela IA (JSON validado); sem IA, gerador estrutural local marcado
   provider:'fallback-local' com limitation honesta — nunca finge IA.
   Merge por id/updatedAt + tombstones; campos do servidor (modos gerados,
   gabaritos, notas de correção/verificação) não são forjáveis via sync. */
const crypto = require('crypto');

const COLLECTIONS = ['lessons', 'projects', 'trails'];
const LIMITS = { lessons: 200, projects: 100, trails: 100, projectSteps: 60, projectEntries: 300, trailNodes: 120 };
const ID_RE = /^[A-Za-z0-9._:-]{1,100}$/;

/* Os 12 modos da mesma aula. Trocar de modo mantém contexto e progresso. */
const MODES = [
  { id: 'leitura-completa', label: 'Leitura completa', desc: 'Texto inteiro, por seções, com exemplos e conferências.' },
  { id: 'leitura-rapida', label: 'Leitura rápida', desc: 'Resumo direto: ideias centrais e o que guardar.' },
  { id: 'imagens-diagrama', label: 'Imagens e diagrama', desc: 'Diagrama do servidor (SVG) + descrições visuais e textos alternativos.' },
  { id: 'visual-interativo', label: 'Visual interativo', desc: 'Cartões/pontos tocáveis que revelam cada parte.' },
  { id: 'narracao', label: 'Narração', desc: 'Roteiro de áudio segmentado pra voz (TTS) do aparelho/navegador.' },
  { id: 'conversa', label: 'Conversa', desc: 'Aula conversando com a AXIA, uma pergunta de cada vez.' },
  { id: 'demonstracao-pratica', label: 'Demonstração prática', desc: 'Passo a passo pra fazer junto, conferindo cada etapa.' },
  { id: 'exercicios', label: 'Exercícios interativos', desc: 'Exercícios corrigidos no servidor, sem gabarito no cliente.' },
  { id: 'projeto-orientado', label: 'Projeto orientado', desc: 'Mini-projeto guiado aplicando a aula.' },
  { id: 'mapa-mental', label: 'Mapa mental', desc: 'Nós e ligações da aula, com SVG do servidor.' },
  { id: 'flashcards', label: 'Flashcards', desc: 'Cartões de memória: tenta lembrar antes de virar.' },
  { id: 'simulacao', label: 'Simulação', desc: 'Cenário com variáveis e decisões pra explorar consequências.' },
];
const MODE_IDS = MODES.map(m => m.id);
const SOURCE_KINDS = ['curso-pronto', 'curso-criado', 'material-estudos', 'guia', 'projeto', 'trilha-no', 'livre'];
const NODE_TYPES = ['curso', 'conhecimento', 'atividade', 'projeto', 'pratica', 'revisao', 'avaliacao'];
const NODE_STATUS = ['nao-iniciado', 'em-progresso', 'concluido', 'revisar', 'bloqueado', 'pulado'];
const STEP_STATUS = ['pendente', 'fazendo', 'feito', 'bloqueado', 'pulado'];
const ENTRY_KINDS = ['execucao', 'resultado', 'erro', 'melhoria', 'conceito', 'nota', 'feedback-axia', 'verificacao', 'evolucao'];

function createParte2(deps) {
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
  const strList = (v, maxItems = 30, maxLen = 300) =>
    (Array.isArray(v) ? v : []).slice(0, maxItems).map(x => clean(x, maxLen)).filter(Boolean);
  const stableId = (prefix, text) =>
    prefix + '-' + crypto.createHash('sha1').update(String(text).toLowerCase().trim()).digest('hex').slice(0, 16);
  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function bad(msg, status = 400) { const e = new Error(msg); e.status = status; return e; }

  function emptyParte2() { return { lessons: [], projects: [], trails: [], deleted: [], updatedAt: null }; }
  function ensureParte2(user) {
    if (!user.parte2 || typeof user.parte2 !== 'object') user.parte2 = emptyParte2();
    const p = user.parte2;
    for (const c of COLLECTIONS) if (!Array.isArray(p[c])) p[c] = [];
    if (!Array.isArray(p.deleted)) p.deleted = [];
    return p;
  }
  function touch(user) { const p = ensureParte2(user); p.updatedAt = now(); deps.saveDb(); return p; }

  /* ---------- texto local (estrutura a partir do conteúdo, sem fingir IA) ---------- */
  const STOP = new Set('para com uma uns umas dos das que não nao por pelo pela pelos pelas como mais muito sobre entre quando onde isso esse essa este esta são sao foi foram ser ter seu sua seus suas ao aos à às de do da em no na nos nas e o a os as um'.split(' '));
  function sentencesOf(text) {
    return String(text || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)
      .map(x => x.trim()).filter(x => x.length >= 25 && x.length <= 600).slice(0, 300);
  }
  function keywordsOf(text, max = 12) {
    const freq = new Map();
    for (const w of semAcento(text).split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !STOP.has(w))) {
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
  function buildSvg(title, nodes) {
    const labels = (nodes && nodes.length ? nodes.map(n => n.label || n.title) : [title]).filter(Boolean).slice(0, 9);
    const w = 720, h = Math.max(240, 90 + labels.length * 52);
    const cx = 180, cy = h / 2;
    const parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + escXml(title) + '">'];
    labels.forEach((label, i) => {
      const y = 60 + i * 52;
      parts.push('<line x1="' + (cx + 90) + '" y1="' + cy + '" x2="430" y2="' + y + '" stroke="#e4572e" stroke-width="2" opacity=".65"/>');
      parts.push('<rect x="430" y="' + (y - 20) + '" width="262" height="42" rx="14" fill="#efeaff" stroke="#6c4bd8"/>');
      parts.push('<text x="446" y="' + (y + 5) + '" font-family="system-ui,sans-serif" font-size="15" fill="#1c1a24">' + escXml(String(label).slice(0, 34)) + '</text>');
    });
    parts.push('<rect x="' + (cx - 105) + '" y="' + (cy - 34) + '" width="210" height="68" rx="20" fill="#e4572e"/>');
    parts.push('<text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#ffffff">' + escXml(String(title).slice(0, 26)) + '</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  /* ---------- perfil/radar da Parte 1 (adaptação, sem duplicar) ---------- */
  function profileOf(user) {
    try { return deps.expansionApi.ensureExpansion(user).profile; } catch { return null; }
  }
  function radarOf(user) {
    try { return deps.expansionApi.derived(user).radar || []; } catch { return []; }
  }
  function preferredMode(user) {
    const p = profileOf(user);
    const modes = (p && p.learningModes) || [];
    const map = { ler: 'leitura-completa', ouvir: 'narracao', assistir: 'visual-interativo', praticar: 'demonstracao-pratica', conversar: 'conversa' };
    for (const m of modes) { const hit = map[semAcento(m).trim()]; if (hit) return hit; }
    return 'leitura-rapida';
  }
  function difficultiesFor(user, topic) {
    const p = profileOf(user);
    const all = [...((p && p.difficulties) || []), ...radarOf(user).map(r => r.topic)];
    const t = semAcento(topic);
    return [...new Set(all.filter(d => {
      const dd = semAcento(d);
      return dd && (t.includes(dd) || dd.split(/\s+/).some(w => w.length >= 5 && t.includes(w)));
    }))].slice(0, 5);
  }

  /* ---------- sanitização de conteúdo de modo (público x gabarito) ---------- */
  function sanitizeExercise(raw, i) {
    if (!raw || typeof raw !== 'object') return null;
    const prompt = clean(raw.prompt, 1000);
    if (!prompt) return null;
    const options = strList(raw.options, 6, 300);
    const type = ['multipla-escolha', 'completar', 'aberta'].includes(clean(raw.type, 30))
      ? clean(raw.type, 30) : (options.length >= 2 ? 'multipla-escolha' : 'aberta');
    const ex = {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : 'ex-' + (i + 1),
      type, prompt, options: type === 'multipla-escolha' ? options : [],
      hint: clean(raw.hint, 600), topic: clean(raw.topic, 200),
      points: Math.round(clampNum(raw.points, 1, 100, 10)),
    };
    /* Gabarito: só no servidor. Sem gabarito válido, o exercício não entra
       (corrigir sem critério seria fingir). */
    if (type === 'multipla-escolha') {
      const ai = Number(raw.answerIndex);
      if (!Number.isInteger(ai) || ai < 0 || ai >= ex.options.length) return null;
      ex.answerIndex = ai;
    } else {
      const accepted = strList(raw.acceptedAnswers || raw.criteria, 12, 120);
      if (!accepted.length) return null;
      ex.acceptedAnswers = accepted;
    }
    return ex;
  }
  const publicExercise = ex => {
    const { answerIndex, acceptedAnswers, ...pub } = ex;
    return pub;
  };
  function sanitizeModeContent(raw, mode, title) {
    const c = raw && typeof raw === 'object' ? raw : {};
    const sections = (Array.isArray(c.sections) ? c.sections : []).slice(0, 16).map(s => s && typeof s === 'object' ? {
      heading: clean(s.heading, 240),
      paragraphs: strList(s.paragraphs, 12, 3000),
      bullets: strList(s.bullets, 16, 600),
      checkQuestion: clean(s.checkQuestion, 600),
    } : null).filter(s => s && (s.heading || s.paragraphs.length || s.bullets.length));
    const steps = (Array.isArray(c.steps) ? c.steps : []).slice(0, 24).map((s, i) => s && typeof s === 'object' ? {
      id: ID_RE.test(clean(s.id, 100)) ? clean(s.id, 100) : 'passo-' + (i + 1),
      title: clean(s.title, 240), instruction: clean(s.instruction || s.text, 2000),
      observe: clean(s.observe, 800), check: clean(s.check, 800),
      caution: clean(s.caution, 800), minutes: s.minutes == null ? null : Math.round(clampNum(s.minutes, 1, 600, 10)),
    } : { id: 'passo-' + (i + 1), title: clean(s, 240), instruction: '', observe: '', check: '', caution: '', minutes: null })
      .filter(s => s.title || s.instruction);
    const cards = (Array.isArray(c.cards) ? c.cards : []).slice(0, 40).map((x, i) => x && typeof x === 'object' ? {
      id: ID_RE.test(clean(x.id, 100)) ? clean(x.id, 100) : 'cartao-' + (i + 1),
      title: clean(x.title || x.label, 240), detail: clean(x.detail || x.text, 2000),
      x: x.x == null ? null : clampNum(x.x, 0, 1, null), y: x.y == null ? null : clampNum(x.y, 0, 1, null),
      imagePrompt: clean(x.imagePrompt, 600), altText: clean(x.altText, 400),
    } : null).filter(x => x && (x.title || x.detail));
    const nodes = (Array.isArray(c.nodes) ? c.nodes : []).slice(0, 40).map((n, i) => n && typeof n === 'object' ? {
      id: ID_RE.test(clean(n.id, 100)) ? clean(n.id, 100) : 'no-' + (i + 1),
      label: clean(n.label || n.title, 200), detail: clean(n.detail, 800),
      children: strList(n.children, 12, 240),
    } : { id: 'no-' + (i + 1), label: clean(n, 200), detail: '', children: [] }).filter(n => n.label);
    const edges = (Array.isArray(c.edges) ? c.edges : []).slice(0, 60).map(e => e && typeof e === 'object' ? {
      from: clean(e.from, 200), to: clean(e.to, 200), label: clean(e.label, 160),
    } : null).filter(e => e && e.from && e.to);
    const flashcards = (Array.isArray(c.flashcards) ? c.flashcards : []).slice(0, 40).map((f, i) => f && typeof f === 'object' ? {
      id: ID_RE.test(clean(f.id, 100)) ? clean(f.id, 100) : 'flash-' + (i + 1),
      front: clean(f.front, 600), back: clean(f.back, 1500), topic: clean(f.topic, 200),
    } : null).filter(f => f && f.front && f.back);
    const script = (Array.isArray(c.script) ? c.script : []).slice(0, 60).map((s, i) => s && typeof s === 'object' ? {
      id: ID_RE.test(clean(s.id, 100)) ? clean(s.id, 100) : 'trecho-' + (i + 1),
      text: clean(s.text, 2000), pauseMs: Math.round(clampNum(s.pauseMs, 0, 5000, 600)),
      emphasis: clean(s.emphasis, 200),
    } : { id: 'trecho-' + (i + 1), text: clean(s, 2000), pauseMs: 600, emphasis: '' }).filter(s => s.text);
    const questions = (Array.isArray(c.questions) ? c.questions : []).slice(0, 24).map((q, i) => q && typeof q === 'object' ? {
      id: ID_RE.test(clean(q.id, 100)) ? clean(q.id, 100) : 'pergunta-' + (i + 1),
      prompt: clean(q.prompt, 1000), hint: clean(q.hint, 600),
    } : { id: 'pergunta-' + (i + 1), prompt: clean(q, 1000), hint: '' }).filter(q => q.prompt);
    const simulation = c.simulation && typeof c.simulation === 'object' ? {
      scenario: clean(c.simulation.scenario, 3000),
      variables: (Array.isArray(c.simulation.variables) ? c.simulation.variables : []).slice(0, 10).map((v, i) => v && typeof v === 'object' ? {
        id: ID_RE.test(clean(v.id, 100)) ? clean(v.id, 100) : 'var-' + (i + 1),
        name: clean(v.name, 200), description: clean(v.description, 800),
        options: (Array.isArray(v.options) ? v.options : []).slice(0, 6).map(o => o && typeof o === 'object'
          ? { label: clean(o.label, 240), effect: clean(o.effect, 1000) }
          : { label: clean(o, 240), effect: '' }).filter(o => o.label),
      } : null).filter(v => v && v.name),
      decisions: (Array.isArray(c.simulation.decisions) ? c.simulation.decisions : []).slice(0, 10).map((d, i) => d && typeof d === 'object' ? {
        id: ID_RE.test(clean(d.id, 100)) ? clean(d.id, 100) : 'decisao-' + (i + 1),
        prompt: clean(d.prompt, 1000),
        choices: (Array.isArray(d.choices) ? d.choices : []).slice(0, 6).map(ch => ch && typeof ch === 'object'
          ? { label: clean(ch.label, 300), consequence: clean(ch.consequence, 1200), reflection: clean(ch.reflection, 800) }
          : { label: clean(ch, 300), consequence: '', reflection: '' }).filter(ch => ch.label),
      } : null).filter(d => d && d.prompt),
      reflectionQuestions: strList(c.simulation.reflectionQuestions, 10, 600),
    } : null;
    const exercises = (Array.isArray(c.exercises) ? c.exercises : []).slice(0, 24)
      .map((ex, i) => sanitizeExercise(ex, i)).filter(Boolean);
    const content = {
      title: clean(c.title, 240) || title,
      intro: clean(c.intro, 3000),
      objectives: strList(c.objectives, 12, 400),
      concepts: strList(c.concepts, 24, 200),
      sections, items: strList(c.items, 40, 800), steps, cards, nodes, edges,
      flashcards, script, questions, simulation,
      estimatedMinutes: c.estimatedMinutes == null ? null : Math.round(clampNum(c.estimatedMinutes, 1, 600, 15)),
      svg: '', /* SVG só gerado no servidor, nunca aceito do cliente/IA */
    };
    if (['imagens-diagrama', 'mapa-mental'].includes(mode) && nodes.length) {
      content.svg = buildSvg(content.title, nodes);
    }
    return { content, exercises };
  }
  function modeHasSubstance(mode, content, exercises) {
    if (mode === 'exercicios') return exercises.length > 0;
    if (mode === 'flashcards') return content.flashcards.length > 0;
    if (mode === 'narracao') return content.script.length > 0;
    if (mode === 'simulacao') return Boolean(content.simulation && (content.simulation.variables.length || content.simulation.decisions.length));
    if (['imagens-diagrama', 'mapa-mental']) return content.nodes.length > 0;
    if (mode === 'visual-interativo') return content.cards.length > 0;
    if (['demonstracao-pratica', 'projeto-orientado'].includes(mode)) return content.steps.length > 0;
    if (mode === 'conversa') return content.questions.length > 0 || Boolean(content.intro);
    return content.sections.length > 0 || content.items.length > 0 || Boolean(content.intro);
  }

  /* ---------- aula: fonte (curso pronto/criado, material, guia, projeto…) ---------- */
  function resolveSource(user, input) {
    const src = input && input.source && typeof input.source === 'object' ? input.source : {};
    const kindRaw = clean(src.kind || input.kind, 40).toLowerCase();
    const kind = SOURCE_KINDS.includes(kindRaw) ? kindRaw : 'livre';
    const refId = clean(src.refId || src.id || input.refId || input.courseId || input.materialId || input.projectId || input.guideId, 100);
    let title = clean(src.title || input.title, 240);
    let topic = clean(src.topic || input.topic, 300);
    let goal = clean(src.goal || input.goal, 400);
    let contentText = clean(src.contentText || input.contentText || input.text, 30000);
    const extra = {};
    const state = user.state && typeof user.state === 'object' ? user.state : {};
    if (kind === 'curso-pronto' && refId) {
      extra.courseId = refId;
      if (!title && deps.courseTitle) title = clean(deps.courseTitle(refId), 240);
    }
    if (kind === 'curso-criado' && refId) {
      const course = [...(state.createdCourses || []), ...(state.myCourses || [])]
        .find(c => c && String(c.id) === refId);
      if (course) {
        extra.courseId = refId;
        title = title || clean(course.title || course.goal, 240);
        topic = topic || clean(course.goal || course.title, 300);
        if (!contentText) {
          const plano = course.plano || course.plan || {};
          contentText = clean([course.desc, plano.descricao || plano.description,
            ...(plano.modulos || plano.modules || []).flatMap(m => [m.titulo || m.title,
              ...((m.aulas || m.lessons || []).map(a => (a.titulo || a.title || '') + '. ' + (a.conteudo || a.content || '')))])].filter(Boolean).join('\n'), 30000);
        }
      }
    }
    if (kind === 'material-estudos' && refId) {
      const material = deps.studiesApi.getMaterial ? deps.studiesApi.getMaterial(user, refId) : null;
      if (!material) throw bad('Material de Meus Estudos não encontrado nesta conta.', 404);
      extra.materialId = refId; extra.subjectId = material.subjectId || '';
      title = title || clean(material.title, 240);
      contentText = contentText || clean(material.extractedText, 30000);
      if (!contentText && !topic) {
        /* Sem texto legível não fingimos que lemos o material. */
        throw bad('Este material ainda não tem texto legível guardado (só metadados/arquivo). Cola o texto em contentText ou descreve o assunto em topic pra montar a aula sem fingir que li o arquivo.');
      }
    }
    if (kind === 'projeto' && refId) {
      const project = ensureParte2(user).projects.find(p => p.id === refId);
      if (project) {
        extra.projectId = refId;
        title = title || project.title; topic = topic || project.goal;
        contentText = contentText || clean([project.goal, ...project.steps.map(s => s.title + '. ' + s.description)].join('\n'), 30000);
      }
    }
    if (kind === 'trilha-no' && refId) {
      for (const trail of ensureParte2(user).trails) {
        const node = trail.nodes.find(n => n.id === refId);
        if (node) {
          extra.trailId = trail.id; extra.nodeId = node.id;
          title = title || node.title; topic = topic || node.topic || trail.goal;
          goal = goal || trail.goal;
          contentText = contentText || clean(node.description, 30000);
          break;
        }
      }
    }
    topic = topic || title || goal;
    title = title || topic;
    if (!title && !contentText) throw bad('Diz o assunto da aula (title/topic/goal) ou manda o conteúdo (contentText). Vale qualquer assunto.');
    if (!title) title = 'Aula sobre ' + (keywordsOf(contentText, 3).join(', ') || 'teu material');
    if (!topic) topic = title;
    const lessonTitle = clean(src.lessonTitle || input.lessonTitle, 240);
    const sourceKey = [kind, refId, lessonTitle, title, topic].join('|');
    return {
      kind, refId, ...extra, title: lessonTitle || title, courseTitle: title,
      topic, goal, contentText, sourceKey,
      level: clean(src.level || input.level, 80),
    };
  }
  function emptyProgress() {
    return { currentMode: null, context: {}, modes: {}, overallPercent: 0, status: 'nao-iniciado', updatedAt: null };
  }
  function sanitizeProgress(raw, existing) {
    const base = existing && typeof existing === 'object' ? existing : emptyProgress();
    const modes = { ...(base.modes || {}) };
    if (raw && raw.modes && typeof raw.modes === 'object') {
      for (const [mode, v] of Object.entries(raw.modes)) {
        if (!MODE_IDS.includes(mode) || !v || typeof v !== 'object') continue;
        const prev = modes[mode] || {};
        modes[mode] = {
          status: ['nao-iniciado', 'em-progresso', 'concluido', 'revisar'].includes(clean(v.status, 20)) ? clean(v.status, 20) : (prev.status || 'nao-iniciado'),
          percent: Math.round(clampNum(v.percent, 0, 100, prev.percent || 0)),
          position: clean(v.position, 200) || prev.position || '',
          /* Correção é do servidor: sync não forja nota/tentativas. */
          attempts: prev.attempts || 0, bestScore: prev.bestScore != null ? prev.bestScore : null,
          lastScore: prev.lastScore != null ? prev.lastScore : null,
          completedAt: clean(v.status, 20) === 'concluido' ? (prev.completedAt || now()) : (prev.completedAt || null),
          updatedAt: dateMs(v.updatedAt) || now(),
        };
      }
    }
    const percents = Object.values(modes).map(m => m.percent || 0);
    const overallPercent = percents.length ? Math.max(...percents) : 0;
    return {
      currentMode: MODE_IDS.includes(clean(raw && raw.currentMode, 40)) ? clean(raw.currentMode, 40) : base.currentMode,
      context: raw && raw.context && typeof raw.context === 'object'
        ? { ...(base.context || {}), position: clean(raw.context.position, 200), note: clean(raw.context.note, 1000), stepId: clean(raw.context.stepId, 100) }
        : (base.context || {}),
      modes, overallPercent,
      status: overallPercent >= 100 ? 'concluido' : overallPercent > 0 ? 'em-progresso' : 'nao-iniciado',
      updatedAt: now(),
    };
  }
  function sanitizeLesson(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const title = clean(m.title, 240);
    if (!title) return null;
    /* Modos gerados são do servidor: sync preserva os existentes e só
       aceita modo novo de aula nova, rebaixando o provider pra não fingir. */
    const modes = {};
    const incomingModes = raw.modes && typeof raw.modes === 'object' ? raw.modes : {};
    const existingModes = existing && existing.modes ? existing.modes : {};
    for (const mode of MODE_IDS) {
      if (existingModes[mode]) { modes[mode] = existingModes[mode]; continue; }
      const rec = incomingModes[mode];
      if (!rec || typeof rec !== 'object' || !rec.content) continue;
      const { content, exercises } = sanitizeModeContent({ ...rec.content, exercises: rec.exercises || rec.content.exercises }, mode, title);
      if (!modeHasSubstance(mode, content, exercises)) continue;
      modes[mode] = {
        mode, provider: rec.provider === 'fallback-local' ? 'fallback-local' : 'sincronizado',
        limitation: clean(rec.limitation, 800), generatedAt: dateMs(rec.generatedAt) || now(),
        updatedAt: dateMs(rec.updatedAt) || now(), content, exercises,
      };
    }
    const source = m.source && typeof m.source === 'object' ? {
      kind: SOURCE_KINDS.includes(clean(m.source.kind, 40)) ? clean(m.source.kind, 40) : 'livre',
      refId: clean(m.source.refId, 100), courseId: clean(m.source.courseId, 100),
      materialId: clean(m.source.materialId, 100), subjectId: clean(m.source.subjectId, 100),
      projectId: clean(m.source.projectId, 100), trailId: clean(m.source.trailId, 100),
      nodeId: clean(m.source.nodeId, 100), courseTitle: clean(m.source.courseTitle, 240),
    } : { kind: 'livre', refId: '', courseTitle: '' };
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      title, topic: clean(m.topic, 300) || title, goal: clean(m.goal, 400), level: clean(m.level, 80),
      source, sourceKey: clean(m.sourceKey, 500),
      contentText: clean(existing ? existing.contentText : m.contentText, 30000),
      contentHash: clean(m.contentHash, 64),
      modes, progress: sanitizeProgress(raw.progress, existing ? existing.progress : null),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function publicLesson(lesson) {
    const modes = {};
    for (const [mode, rec] of Object.entries(lesson.modes || {})) {
      modes[mode] = {
        mode, provider: rec.provider, limitation: rec.limitation || '',
        generatedAt: rec.generatedAt, updatedAt: rec.updatedAt,
        content: rec.content,
        exercises: (rec.exercises || []).map(publicExercise),
      };
    }
    const { contentText, ...rest } = lesson;
    return {
      ...rest, modes,
      availableModes: MODES.map(m => ({ ...m, generated: Boolean(modes[m.id]) })),
      bubbleContext: {
        mode: 'curso', courseTitle: lesson.source.courseTitle || lesson.title,
        lessonTitle: lesson.title, goal: lesson.goal || lesson.topic,
        activity: 'aula em modos: ' + lesson.title,
        step: lesson.progress.currentMode || '',
      },
    };
  }

  /* ---------- gerador estrutural local (fallback honesto) ---------- */
  function lessonBase(lesson, user) {
    const text = lesson.contentText || '';
    const sentences = sentencesOf(text);
    const keywords = keywordsOf(text + ' ' + lesson.topic, 12);
    const headings = headingsOf(text);
    const concepts = (headings.length ? headings : keywords.slice(0, 6).map(k => k[0].toUpperCase() + k.slice(1))).slice(0, 8);
    const scored = sentences.map((s, i) => ({
      s, i, score: keywords.reduce((n, k) => n + (semAcento(s).includes(k) ? 1 : 0), 0),
    })).sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 8).sort((a, b) => a.i - b.i).map(x => x.s);
    const difficulties = difficultiesFor(user, lesson.topic + ' ' + lesson.title);
    return { text, sentences, keywords, headings, concepts, top, difficulties, hasContent: text.trim().length >= 80 };
  }
  function fallbackExercises(lesson, base) {
    const exercises = [];
    for (const s of base.sentences) {
      if (exercises.length >= 6) break;
      const kw = base.keywords.find(k => semAcento(s).includes(k) && k.length >= 5);
      if (!kw) continue;
      const distractors = base.keywords.filter(k => k !== kw).slice(0, 3);
      if (distractors.length < 2) continue;
      const options = [kw, ...distractors];
      /* Embaralha de forma determinística pelo texto (gabarito no servidor). */
      const seed = crypto.createHash('sha1').update(s).digest()[0] % options.length;
      const rotated = options.slice(seed).concat(options.slice(0, seed));
      exercises.push({
        id: 'ex-' + (exercises.length + 1), type: 'multipla-escolha',
        prompt: 'Completa com o termo certo e justifica pra ti mesma: ' + s.replace(new RegExp(kw, 'i'), '_____'),
        options: rotated, answerIndex: rotated.indexOf(kw),
        hint: 'O termo é um dos conceitos centrais da aula e começa com “' + kw[0] + '”. Tenta antes de voltar ao texto.',
        topic: lesson.topic, points: 10,
      });
    }
    if (!exercises.length) {
      const terms = base.keywords.slice(0, 4);
      exercises.push(
        { id: 'ex-1', type: 'aberta', prompt: 'Explica com tuas palavras o que é ' + lesson.topic + ' e pra que serve, sem copiar definição pronta.',
          hint: 'Pensa num exemplo da tua vida ligado a ' + lesson.topic + '.', topic: lesson.topic, points: 10,
          acceptedAnswers: terms.length ? terms : [semAcento(lesson.topic).split(/\s+/)[0]] },
        { id: 'ex-2', type: 'aberta', prompt: 'Qual é o primeiro passo prático em ' + lesson.topic + ' e como tu saberia que deu certo?',
          hint: 'O passo menor possível, que dá pra testar hoje.', topic: lesson.topic, points: 10,
          acceptedAnswers: ['primeiro', 'passo', 'testar', 'conferir', ...terms.slice(0, 2)] },
        { id: 'ex-3', type: 'aberta', prompt: 'Que erro comum em ' + lesson.topic + ' tu quer evitar, e o que faria se ele acontecesse?',
          hint: 'Erro bom é o que ensina: conta a causa e a saída.', topic: lesson.topic, points: 10,
          acceptedAnswers: ['erro', 'evitar', 'corrigir', ...terms.slice(0, 2)] },
      );
    }
    return exercises;
  }
  function fallbackModeContent(lesson, user, mode) {
    const base = lessonBase(lesson, user);
    const T = lesson.title, topic = lesson.topic;
    const semConteudo = 'Sem a IA ligada e sem texto de material nesta aula, este modo é uma estrutura guiada a partir do assunto — não é uma aula de conteúdo completa inventada. Com AXIA_API_KEY + AXIA_MODEL no servidor, a AXIA gera o conteúdo de verdade; ou cola um material/texto na aula que eu monto a partir dele.';
    const introBase = base.hasContent
      ? 'Aula montada a partir do teu conteúdo (organização local, sem IA): ' + T + '.'
      : 'Aula estruturada sobre ' + topic + ' (organização local, sem IA). ' + semConteudo;
    const reinforcement = base.difficulties.map(d =>
      'Reforço do teu radar/perfil: cuidado especial com “' + d + '” — pratica devagar, com a AXIA guiando, sem resposta na lata.');
    const parts = base.concepts.length ? base.concepts : ['O mapa de ' + topic, 'Ideias-base', 'Primeiro contato prático', 'Erros comuns', 'Autonomia'];
    const content = { title: T, intro: introBase, objectives: [
      'Entender ' + topic + ' com tuas palavras, sem decorar.',
      'Aplicar o essencial de ' + topic + ' numa situação real ou simulada.',
      'Reconhecer onde tu trava e saber o próximo passo.',
    ], concepts: base.concepts, estimatedMinutes: 15 };
    if (mode === 'leitura-completa') {
      content.sections = parts.map((p, i) => ({
        heading: (i + 1) + '. ' + p,
        paragraphs: base.hasContent
          ? [base.top[i % Math.max(1, base.top.length)] || '', base.sentences[i + parts.length] || ''].filter(Boolean)
          : ['Nesta parte, o objetivo é dominar “' + p + '” dentro de ' + topic + '. ' +
             'Pergunta-guia: o que é, pra que serve e como aparece na prática? Responde com um exemplo teu antes de seguir — é assim que fixa.'],
        bullets: [...reinforcement.slice(0, 1)],
        checkQuestion: 'Sem olhar: explica “' + p + '” com um exemplo teu.',
      }));
    } else if (mode === 'leitura-rapida') {
      content.items = [
        ...(base.hasContent ? base.top.slice(0, 6) : [
          'O que é: ' + topic + ' — define com tuas palavras em uma frase.',
          'Pra que serve: liga ' + topic + ' ao teu objetivo' + (lesson.goal ? ' (' + lesson.goal + ')' : '') + '.',
          'Conceitos centrais: ' + parts.join('; ') + '.',
          'Primeiro passo: a menor ação prática possível, hoje.',
          'Erro a evitar: pular a base e tentar o avançado sem testar o simples.',
        ]),
        ...reinforcement,
      ];
      content.sections = [{ heading: 'Pra guardar', paragraphs: [], bullets: content.items.slice(0, 5), checkQuestion: 'Qual dessas ideias tu ainda não saberia explicar pra outra pessoa?' }];
    } else if (mode === 'imagens-diagrama' || mode === 'mapa-mental') {
      content.nodes = parts.map((p, i) => ({
        id: 'no-' + (i + 1), label: p,
        detail: base.hasContent ? (base.top[i % Math.max(1, base.top.length)] || '') : 'Parte de ' + topic + ': entende, pratica e confere.',
        children: base.keywords.slice(i * 2, i * 2 + 2),
      }));
      content.edges = parts.slice(1).map((p, i) => ({ from: parts[i], to: p, label: 'leva a' }));
      content.cards = content.nodes.map(n => ({
        id: 'img-' + n.id, title: n.label, detail: n.detail,
        imagePrompt: 'Ilustração clara e simples de “' + n.label + '” dentro de ' + topic + ', sem texto na imagem.',
        altText: 'Diagrama de ' + n.label + ' ligado a ' + T + '.',
      }));
      content.items = ['O diagrama (SVG) foi gerado no servidor a partir da estrutura da aula. Imagem fotográfica/arte nova não é gerada aqui sem IA de imagem — os imagePrompt/altText ficam prontos pra UI usar.'];
    } else if (mode === 'visual-interativo') {
      content.cards = parts.map((p, i) => ({
        id: 'cartao-' + (i + 1), title: p,
        detail: (base.hasContent ? (base.top[i % Math.max(1, base.top.length)] || '') : 'Toca, pensa num exemplo teu de “' + p + '” e só depois revela/conferir com a AXIA.') +
          ' Conferência: explica “' + p + '” em voz alta, sem olhar.',
        x: parts.length > 1 ? i / (parts.length - 1) : 0.5, y: 0.5,
        altText: 'Cartão interativo: ' + p,
      }));
    } else if (mode === 'narracao') {
      const linhas = base.hasContent ? base.top.slice(0, 10) : [
        'Hoje a gente vai estudar ' + topic + ', no teu ritmo.',
        'Primeiro, o mapa: ' + parts.join(', ') + '.',
        ...parts.map(p => 'Parte: ' + p + '. Pensa num exemplo teu antes de continuar.'),
        'Pra fechar: explica ' + topic + ' com tuas palavras, em voz alta. Se travar, volta um trecho — sem vergonha.',
      ];
      content.script = linhas.map((text, i) => ({ id: 'trecho-' + (i + 1), text, pauseMs: i === 0 ? 400 : 700, emphasis: '' }));
      content.items = ['Roteiro pra voz (TTS) do navegador/aparelho: o servidor não gera arquivo de áudio aqui. A UI lê script[].text em ordem, respeitando pauseMs.'];
    } else if (mode === 'conversa') {
      content.questions = [
        { id: 'pergunta-1', prompt: 'O que tu já sabe ou já tentou sobre ' + topic + ', mesmo incompleto?', hint: 'Vale chute fundamentado: a AXIA guia a partir daí.' },
        ...parts.slice(0, 5).map((p, i) => ({
          id: 'pergunta-' + (i + 2), prompt: 'Como tu explicaria “' + p + '” pra alguém que nunca viu ' + topic + '?',
          hint: 'Um exemplo concreto vale mais que definição decorada.',
        })),
        { id: 'pergunta-final', prompt: 'O que ainda ficou confuso em ' + topic + '? Me mostra tua tentativa que eu guio com dica, sem resposta na lata.', hint: '' },
      ];
      content.items = ['Usa o bubbleContext da aula no POST /api/axia/chat (mode:"curso"): a AXIA conversa guiando, sem entregar resposta pronta.'];
    } else if (mode === 'demonstracao-pratica' || mode === 'projeto-orientado') {
      const projeto = mode === 'projeto-orientado';
      content.steps = [
        { id: 'passo-1', title: projeto ? 'Define o mini-projeto' : 'Prepara o terreno',
          instruction: projeto
            ? 'Escolhe um resultado pequeno e real aplicando ' + topic + (lesson.goal ? ' ao teu objetivo: ' + lesson.goal : '') + '. Escreve o que vai existir no final.'
            : 'Separa o que tu precisa pra praticar ' + topic + ' com segurança e sem pressa. Se algo envolver risco, para e pede orientação antes.',
          observe: 'O que tu já tem e o que falta.', check: 'Tu consegue dizer, em uma frase, o que vai fazer?', caution: '', minutes: 5 },
        ...parts.slice(0, 4).map((p, i) => ({
          id: 'passo-' + (i + 2), title: (projeto ? 'Constrói: ' : 'Faz junto: ') + p,
          instruction: 'Aplica “' + p + '” na prática, um pedaço de cada vez. Se travar, chama a bolha da AXIA com o bubbleContext da aula e mostra onde parou — ela guia sem fazer por ti.',
          observe: 'O que mudou depois deste passo?', check: 'Consegue repetir sem olhar o passo a passo?', caution: reinforcement[0] || '', minutes: 10,
        })),
        { id: 'passo-final', title: 'Confere e registra',
          instruction: 'Compara o resultado com o objetivo, anota um erro e uma melhoria, e marca teu progresso na aula.',
          observe: 'O que ficou bom e o que ainda não?', check: 'Tu demonstraria isso pra outra pessoa?', caution: '', minutes: 5 },
      ];
      if (projeto) content.items = ['Pra virar projeto de verdade (etapas, anexos, feedback e verificação), cria em Aprender Fazendo: POST /api/parte2/projects com o mesmo objetivo.'];
    } else if (mode === 'flashcards') {
      const cards = [];
      for (const s of base.sentences) {
        const def = s.match(/^([^.:;]{3,60}?)\s+(?:é|são|significa|consiste em)\s+(.+)$/i);
        if (def && cards.length < 16) cards.push({ front: 'O que é ' + def[1].trim() + '?', back: s, topic });
      }
      for (const p of parts) {
        if (cards.length >= 16) break;
        cards.push({ front: 'Explica “' + p + '” dentro de ' + topic + ', com um exemplo.', back: base.hasContent ? (base.top[cards.length % Math.max(1, base.top.length)] || p) : 'Resposta esperada: definição com tuas palavras + exemplo concreto + pra que serve. Confere com a AXIA na conversa da aula.', topic });
      }
      content.flashcards = cards.map((c, i) => ({ id: 'flash-' + (i + 1), ...c }));
    } else if (mode === 'simulacao') {
      content.simulation = {
        scenario: 'Simulação guiada de ' + topic + ': tu decide, observa a consequência e reflete antes de fazer de verdade. ' +
          (base.hasContent ? base.top[0] || '' : 'Sem IA, o cenário é estrutural: as decisões são as típicas de quem está começando em ' + topic + '.'),
        variables: parts.slice(0, 3).map((p, i) => ({
          id: 'var-' + (i + 1), name: p, description: 'Como “' + p + '” está nesta rodada da simulação.',
          options: [
            { label: 'Começar simples', effect: 'Tu testa a base de “' + p + '” com pouco risco e aprende rápido onde trava.' },
            { label: 'Pular pra parte difícil', effect: 'Pode travar sem saber se o problema é base ou avanço — volta um passo e isola a causa.' },
            { label: 'Pedir dica à AXIA', effect: 'A AXIA guia com pergunta/dica (sem resposta na lata) e tu continua no comando.' },
          ],
        })),
        decisions: [
          { id: 'decisao-1', prompt: 'Primeira tentativa em ' + topic + ' não saiu como esperado. O que tu faz?',
            choices: [
              { label: 'Repete igual, com mais força', consequence: 'Sem mudar nada, o resultado tende a repetir — e a frustração cresce.', reflection: 'O que exatamente tu mudaria na segunda tentativa?' },
              { label: 'Isola uma parte e testa só ela', consequence: 'Tu descobre onde está o problema e corrige com critério.', reflection: 'Qual parte tu isolou e o que ela te mostrou?' },
              { label: 'Desiste por hoje e não registra nada', consequence: 'Descansar é válido; sem registro, amanhã tu recomeça do zero.', reflection: 'Anota uma linha do que aprendeu antes de parar.' },
            ] },
          { id: 'decisao-2', prompt: 'Deu certo uma vez. Como tu consolida ' + topic + '?',
            choices: [
              { label: 'Repete variando uma condição', consequence: 'Variação mostra se tu entendeu ou só decorou o caminho.', reflection: 'O que mudou e o que ficou igual?' },
              { label: 'Ensina outra pessoa', consequence: 'Ensinar revela as lacunas que a prática sozinha esconde.', reflection: 'Que pergunta te fizeram que tu não soube responder?' },
            ] },
        ],
        reflectionQuestions: ['Que decisão tu tomaria diferente na vida real?', 'O que a simulação não mostra sobre ' + topic + ' de verdade?'],
      };
    }
    const exercises = mode === 'exercicios' ? fallbackExercises(lesson, base) : [];
    if (mode === 'exercicios') {
      content.items = ['Tenta tudo primeiro, usa as dicas e só depois manda corrigir: POST /api/parte2/lessons/:id/exercises/grade. O gabarito fica no servidor; a correção mostra acerto/erro e dica, sem entregar a resposta.'];
      content.questions = exercises.map(ex => ({ id: ex.id, prompt: ex.prompt, hint: ex.hint }));
    }
    const { content: sanitized, exercises: cleanEx } = sanitizeModeContent({ ...content, exercises }, mode, T);
    return { content: sanitized, exercises: cleanEx };
  }

  /* ---------- geração com IA (JSON validado) ou fallback honesto ---------- */
  async function generateMode(user, lesson, mode, regenerate) {
    const existing = lesson.modes[mode];
    if (existing && !regenerate) return { record: existing, cached: true };
    let content, exercises, provider, limitation = '';
    if (!deps.axiaConfigured()) {
      ({ content, exercises } = fallbackModeContent(lesson, user, mode));
      provider = 'fallback-local';
      limitation = deps.axiaLimitation() + ' Este modo foi montado pelo gerador estrutural local a partir do assunto/conteúdo da aula.';
    } else {
      const base = lessonBase(lesson, user);
      const prompt =
        'PARTE2_AULA mode=' + mode + ' — Monte a MESMA aula no modo "' + mode + '" (' +
        (MODES.find(m => m.id === mode) || {}).label + '). Aula: "' + lesson.title + '". Assunto: ' + lesson.topic +
        (lesson.goal ? '. Objetivo da pessoa: ' + lesson.goal : '') +
        (lesson.level ? '. Nível: ' + lesson.level : '') +
        (base.difficulties.length ? '. Dificuldades conhecidas a reforçar com cuidado: ' + base.difficulties.join('; ') : '') +
        '. Vale qualquer assunto; exemplos são só exemplos. Em exercício, NUNCA exponha gabarito fora do campo answerIndex/acceptedAnswers (o servidor remove antes de entregar). ' +
        'Responda SOMENTE com JSON válido: {"title":"...","intro":"...","objectives":["..."],"concepts":["..."],"estimatedMinutes":15,' +
        '"sections":[{"heading":"...","paragraphs":["..."],"bullets":["..."],"checkQuestion":"..."}],' +
        '"items":["..."],"steps":[{"title":"...","instruction":"...","observe":"...","check":"...","caution":"...","minutes":10}],' +
        '"cards":[{"title":"...","detail":"...","x":0.5,"y":0.5,"imagePrompt":"...","altText":"..."}],' +
        '"nodes":[{"id":"no-1","label":"...","detail":"...","children":["..."]}],"edges":[{"from":"...","to":"...","label":"..."}],' +
        '"flashcards":[{"front":"...","back":"...","topic":"..."}],' +
        '"script":[{"text":"...","pauseMs":700,"emphasis":"..."}],' +
        '"questions":[{"prompt":"...","hint":"..."}],' +
        '"exercises":[{"id":"ex-1","type":"multipla-escolha|completar|aberta","prompt":"...","options":["..."],"answerIndex":0,"acceptedAnswers":["termo"],"hint":"...","topic":"...","points":10}],' +
        '"simulation":{"scenario":"...","variables":[{"name":"...","description":"...","options":[{"label":"...","effect":"..."}]}],' +
        '"decisions":[{"prompt":"...","choices":[{"label":"...","consequence":"...","reflection":"..."}]}],"reflectionQuestions":["..."]}}. ' +
        'Preencha com substância os campos do modo pedido (exercicios: exercises com gabarito; narracao: script; simulacao: simulation; ' +
        'flashcards: flashcards; mapa-mental/imagens-diagrama: nodes/edges; visual-interativo: cards; demonstracao-pratica/projeto-orientado: steps; ' +
        'conversa: questions; leitura: sections/items). Admita incerteza; não invente fonte/citação.' +
        (lesson.contentText ? '\n\n[CONTEÚDO DA AULA]\n' + lesson.contentText.slice(0, 24000) + '\n[FIM DO CONTEÚDO]' : '');
      try {
        const raw = await deps.axiaProviderChat([
          ...deps.axiaSystemMessages({ mode: 'curso', courseTitle: lesson.source.courseTitle || lesson.title, lessonTitle: lesson.title, goal: lesson.goal }, user),
          { role: 'user', content: prompt },
        ], { temperature: 0.4, json: true });
        const parsed = deps.parseJsonObject(raw);
        if (!parsed || typeof parsed !== 'object') throw new Error('formato');
        ({ content, exercises } = sanitizeModeContent(parsed, mode, lesson.title));
        if (!modeHasSubstance(mode, content, exercises)) throw new Error('sem substância');
        provider = 'axia';
      } catch (e) {
        ({ content, exercises } = fallbackModeContent(lesson, user, mode));
        provider = 'fallback-local';
        limitation = 'A IA não entregou este modo em formato válido agora (' + clean(e && e.message, 200) +
          '); montei pelo gerador estrutural local em vez de fingir.';
      }
    }
    const record = { mode, provider, limitation, generatedAt: now(), updatedAt: now(), content, exercises };
    lesson.modes[mode] = record;
    lesson.updatedAt = now();
    return { record, cached: false };
  }
  function gradeExercises(user, lesson, mode, answersRaw) {
    const record = lesson.modes[mode];
    if (!record || !record.exercises.length) {
      throw bad('Este modo ainda não tem exercícios corrigíveis. Gera o modo "exercicios" primeiro (POST /api/parte2/lessons/:id/modes/exercicios).', 409);
    }
    const answers = {};
    if (Array.isArray(answersRaw)) {
      for (const a of answersRaw.slice(0, 50)) if (a && typeof a === 'object') answers[clean(a.id, 100)] = a.answer;
    } else if (answersRaw && typeof answersRaw === 'object') {
      for (const [k, v] of Object.entries(answersRaw).slice(0, 50)) answers[clean(k, 100)] = v;
    } else throw bad('Manda answers como objeto {exercicioId: resposta} ou lista [{id, answer}].');
    let earned = 0, total = 0;
    const results = record.exercises.map(ex => {
      total += ex.points;
      const given = answers[ex.id];
      let correct = false;
      if (ex.type === 'multipla-escolha') correct = Number(given) === ex.answerIndex;
      else {
        const text = semAcento(clean(given, 4000));
        const hits = (ex.acceptedAnswers || []).filter(term => text.includes(semAcento(term))).length;
        correct = text.length >= 12 && hits >= Math.max(1, Math.ceil((ex.acceptedAnswers || []).length / 3));
      }
      if (correct) earned += ex.points;
      return {
        id: ex.id, correct, points: correct ? ex.points : 0, maxPoints: ex.points, topic: ex.topic,
        feedback: correct
          ? 'Isso aí 💜 Tu demonstrou esse ponto.'
          : 'Ainda não foi — e tá tudo bem. Dica: ' + (ex.hint || 'volta à parte da aula sobre ' + (ex.topic || lesson.topic) + ' e tenta de novo com tuas palavras.') +
            ' (A resposta certa não é entregue aqui: tenta de novo ou pede uma dica maior pra AXIA na conversa da aula.)',
      };
    });
    const score = total ? Math.round(earned / total * 100) : 0;
    const prev = lesson.progress.modes[mode] || {};
    lesson.progress.modes[mode] = {
      ...prev, status: score >= 70 ? 'concluido' : 'revisar',
      percent: Math.max(prev.percent || 0, score),
      attempts: (prev.attempts || 0) + 1, bestScore: Math.max(prev.bestScore || 0, score),
      lastScore: score, completedAt: score >= 70 ? (prev.completedAt || now()) : (prev.completedAt || null),
      updatedAt: now(),
    };
    lesson.progress = sanitizeProgress({ currentMode: mode }, lesson.progress);
    /* Preserva os campos de correção recém-gravados (sanitize não os forja,
       mas também não apaga os do servidor). */
    lesson.updatedAt = now();
    /* Radar da Parte 1: dificuldade demonstrada vira sinal; domínio resolve. */
    try {
      const signalId = stableId('radar-parte2', lesson.topic);
      deps.expansionApi.mergeExpansion(user, {
        radarSignals: [{
          id: signalId, topic: lesson.topic, source: 'parte2-exercicios',
          severity: score < 40 ? 4 : score < 70 ? 3 : 1, score: 100 - score,
          status: score >= 70 ? 'resolvido' : 'ativo',
          evidence: 'Exercícios da aula “' + lesson.title + '”: ' + score + ' pontos na última correção do servidor.',
          recommendation: score >= 70 ? 'Dominado nesta rodada; revisão espaçada pra manter.'
            : 'Revisar a aula em outro modo e tentar de novo com dicas da AXIA, sem resposta na lata.',
          updatedAt: now(),
        }],
      });
    } catch { /* radar é integração, nunca derruba a correção */ }
    touch(user);
    return {
      ok: true, lessonId: lesson.id, mode, score, passScore: 70, passed: score >= 70,
      results, progress: lesson.progress,
      feedback: score >= 70
        ? 'Tu demonstrou que entendeu esta parte 💜'
        : 'Ainda não demonstrou tudo — revisa em outro modo (trocar de modo mantém teu progresso) e tenta de novo.',
    };
  }

  /* ---------- Aprender Fazendo: projetos reais ---------- */
  function sanitizeStep(raw, i) {
    if (!raw || typeof raw !== 'object') {
      const title = clean(raw, 240);
      return title ? { id: 'etapa-' + (i + 1), title, description: '', status: 'pendente', concepts: [], materials: [], check: '', notes: '', order: i, updatedAt: now() } : null;
    }
    const title = clean(raw.title, 240);
    if (!title) return null;
    return {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID(),
      title, description: clean(raw.description || raw.instruction, 3000),
      status: STEP_STATUS.includes(clean(raw.status, 20)) ? clean(raw.status, 20) : 'pendente',
      concepts: strList(raw.concepts, 16, 200), materials: strList(raw.materials, 16, 300),
      check: clean(raw.check, 1000), notes: clean(raw.notes, 2000),
      order: Math.round(clampNum(raw.order, 0, 1000, i)),
      completedAt: clean(raw.status, 20) === 'feito' ? (dateMs(raw.completedAt) || now()) : null,
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const text = clean(raw.text, 8000);
    if (!text) return null;
    return {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID(),
      kind: ENTRY_KINDS.includes(clean(raw.kind, 30)) ? clean(raw.kind, 30) : 'nota',
      text, stepId: clean(raw.stepId, 100),
      minutes: raw.minutes == null ? null : Math.round(clampNum(raw.minutes, 0, 1440, 0)),
      provider: clean(raw.provider, 40), limitation: clean(raw.limitation, 800),
      createdAt: dateMs(raw.createdAt) || now(), updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeProject(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const goal = clean(m.goal, 600), title = clean(m.title, 240) || goal;
    if (!title) return null;
    /* Etapas/registros/anexos: união por id no merge (sync antigo não apaga
       execução registrada em outro aparelho); exclusões via deleted*Ids. */
    const unionById = (oldList, newList, deletedIds, sanitize) => {
      const map = new Map((oldList || []).map(x => [x.id, x]));
      (Array.isArray(newList) ? newList : []).slice(0, 400).forEach((item, i) => {
        const cleanItem = sanitize(item, i);
        if (!cleanItem) return;
        const prev = map.get(cleanItem.id);
        if (prev && cleanItem.updatedAt < (prev.updatedAt || 0)) return;
        /* Feedback da AXIA é do servidor: cliente não forja autoria. */
        if (!prev && cleanItem.kind === 'feedback-axia') cleanItem.kind = 'nota';
        map.set(cleanItem.id, prev ? { ...prev, ...cleanItem } : cleanItem);
      });
      for (const id of deletedIds || []) map.delete(id);
      return [...map.values()];
    };
    const deletedStepIds = [...new Set([...(existing ? existing.deletedStepIds || [] : []), ...strList(raw.deletedStepIds, 200, 100)])].slice(-200);
    const deletedEntryIds = [...new Set([...(existing ? existing.deletedEntryIds || [] : []), ...strList(raw.deletedEntryIds, 200, 100)])].slice(-200);
    const steps = unionById(existing ? existing.steps : [], raw.steps !== undefined ? raw.steps : (existing ? [] : m.steps),
      deletedStepIds, sanitizeStep).sort((a, b) => a.order - b.order).slice(0, LIMITS.projectSteps);
    const entries = unionById(existing ? existing.entries : [], raw.entries !== undefined ? raw.entries : (existing ? [] : m.entries),
      deletedEntryIds, sanitizeEntry).sort((a, b) => a.createdAt - b.createdAt).slice(-LIMITS.projectEntries);
    const attachments = unionById(existing ? existing.attachments : [],
      raw.attachments !== undefined ? raw.attachments : (existing ? [] : m.attachments), [],
      a => a && typeof a === 'object' && (clean(a.materialId, 100) || clean(a.url, 1000)) ? {
        id: ID_RE.test(clean(a.id, 100)) ? clean(a.id, 100) : crypto.randomUUID(),
        materialId: clean(a.materialId, 100), title: clean(a.title, 240),
        url: /^https?:\/\//.test(clean(a.url, 1000)) ? clean(a.url, 1000) : '',
        stepId: clean(a.stepId, 100), note: clean(a.note, 1000),
        fileUrl: clean(a.materialId, 100) ? '/api/studies/materials/' + clean(a.materialId, 100) + '/file' : null,
        createdAt: dateMs(a.createdAt) || now(), updatedAt: dateMs(a.updatedAt) || now(),
      } : null).slice(0, 200);
    const doneSteps = steps.filter(s => s.status === 'feito').length;
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      title, goal: goal || title, area: clean(m.area, 120), level: clean(m.level, 80),
      deadline: dateMs(m.deadline), constraints: clean(m.constraints, 2000),
      materialsAvailable: strList(m.materialsAvailable, 30, 300),
      status: ['planejando', 'fazendo', 'pausado', 'concluido', 'arquivado'].includes(clean(m.status, 20))
        ? clean(m.status, 20) : (existing ? existing.status : 'planejando'),
      provider: existing ? existing.provider : (clean(m.provider, 40) || 'cliente'),
      limitation: clean(existing ? existing.limitation : m.limitation, 800),
      steps, entries, attachments, deletedStepIds, deletedEntryIds,
      concepts: [...new Set([...strList(m.concepts, 40, 200), ...steps.flatMap(s => s.concepts)])].slice(0, 40),
      progressPercent: steps.length ? Math.round(doneSteps / steps.length * 100) : 0,
      /* Verificação é do servidor: sync não forja compreensão demonstrada. */
      verification: existing ? existing.verification : { status: 'nao-verificado', score: null, attempts: 0, lastAt: null, questions: [] },
      evolution: entries.filter(e => ['execucao', 'resultado', 'erro', 'melhoria', 'conceito', 'verificacao', 'evolucao'].includes(e.kind))
        .map(e => ({ id: e.id, kind: e.kind, text: e.text.slice(0, 500), stepId: e.stepId, createdAt: e.createdAt })),
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function publicProject(project) {
    const { verification, ...rest } = project;
    return {
      ...rest,
      verification: {
        status: verification.status, score: verification.score,
        attempts: verification.attempts, lastAt: verification.lastAt,
        /* Perguntas públicas sem critérios/gabarito. */
        questions: (verification.questions || []).map(q => ({ id: q.id, prompt: q.prompt, hint: q.hint })),
      },
      bubbleContext: {
        mode: 'projeto', courseTitle: project.title, lessonTitle: project.goal,
        goal: project.goal, activity: 'projeto Aprender Fazendo: ' + project.title,
        step: (project.steps.find(s => s.status === 'fazendo') || project.steps.find(s => s.status === 'pendente') || {}).title || '',
      },
    };
  }
  function fallbackProjectSteps(project, user) {
    const g = project.goal;
    const difficulties = difficultiesFor(user, g);
    const mk = (title, description, concepts, check) => ({ title, description, concepts, check, status: 'pendente' });
    return [
      mk('Definir o resultado de “' + g + '”', 'Escreve o que vai existir no final, pra quem, e como tu vai saber que ficou bom. Pequeno e real vale mais que enorme e imaginário.', ['objetivo', 'critério de qualidade'], 'Tu consegue mostrar o resultado esperado em uma frase/foto de referência?'),
      mk('Levantar o que já sabe e o que falta', 'Lista o que tu já domina, o que precisa aprender e os materiais/ferramentas disponíveis' + (project.materialsAvailable.length ? ' (' + project.materialsAvailable.join(', ') + ')' : '') + '.' + (difficulties.length ? ' Cuidado do teu radar: ' + difficulties.join('; ') + '.' : ''), ['diagnóstico', 'materiais'], 'A lista de faltas virou perguntas concretas pra AXIA?'),
      mk('Protótipo/primeira versão pequena', 'Faz a menor versão possível de “' + g + '”, sem capricho: o objetivo é aprender com o material real, não acertar de primeira.', ['protótipo', 'teste'], 'Existe algo concreto pra olhar, usar ou mostrar?'),
      mk('Registrar erros e melhorar', 'Anota cada erro com causa provável, muda uma coisa de cada vez e registra o resultado intermediário (foto/texto nos anexos do projeto).', ['erro', 'iteração'], 'Cada melhoria tem um registro do antes/depois?'),
      mk('Versão caprichada', 'Com o que aprendeu, faz a versão boa de “' + g + '”, cuidando de acabamento, segurança e do critério que tu definiu no começo.', ['qualidade', 'acabamento'], 'Tu mostraria isso pra outra pessoa sem vergonha?'),
      mk('Demonstrar e explicar', 'Mostra o resultado e explica as escolhas: o que funcionou, o que falhou e o que faria diferente. Depois faz a verificação de compreensão do projeto.', ['demonstração', 'reflexão'], 'Tu explica o porquê de cada escolha sem ler roteiro?'),
    ];
  }
  async function generateProjectPlan(user, project) {
    if (!deps.axiaConfigured()) {
      project.steps = fallbackProjectSteps(project, user).map((s, i) => sanitizeStep({ ...s, order: i }, i));
      project.provider = 'fallback-local';
      project.limitation = deps.axiaLimitation() + ' As etapas foram montadas pelo gerador estrutural local a partir do teu objetivo.';
      return project;
    }
    const prompt =
      'PARTE2_PROJETO — Monte o plano de um projeto real de Aprender Fazendo. Objetivo: "' + project.goal + '"' +
      (project.area ? '. Área: ' + project.area : '') + (project.level ? '. Nível: ' + project.level : '') +
      (project.constraints ? '. Restrições: ' + project.constraints : '') +
      (project.materialsAvailable.length ? '. Materiais disponíveis: ' + project.materialsAvailable.join(', ') : '') +
      '. Vale qualquer área. Etapas executáveis no mundo real, com conceitos aprendidos em cada uma e conferência observável. ' +
      'Segurança primeiro: se houver risco (eletricidade, altura, químico, saúde etc.), a etapa manda parar e buscar orientação profissional. ' +
      'Responda SOMENTE com JSON válido: {"steps":[{"title":"...","description":"...","concepts":["..."],"materials":["..."],"check":"..."}],"concepts":["..."]}.';
    try {
      const raw = await deps.axiaProviderChat([
        ...deps.axiaSystemMessages({ mode: 'curso', courseTitle: project.title, goal: project.goal }, user),
        { role: 'user', content: prompt },
      ], { temperature: 0.4, json: true });
      const parsed = deps.parseJsonObject(raw);
      const steps = parsed && Array.isArray(parsed.steps)
        ? parsed.steps.slice(0, LIMITS.projectSteps).map((s, i) => sanitizeStep({ ...s, order: i }, i)).filter(Boolean) : [];
      if (steps.length < 2) throw new Error('formato');
      project.steps = steps;
      project.concepts = strList(parsed.concepts, 40, 200);
      project.provider = 'axia'; project.limitation = '';
    } catch (e) {
      project.steps = fallbackProjectSteps(project, user).map((s, i) => sanitizeStep({ ...s, order: i }, i));
      project.provider = 'fallback-local';
      project.limitation = 'A IA não entregou o plano em formato válido agora (' + clean(e && e.message, 200) + '); etapas estruturais locais em vez de fingir.';
    }
    return project;
  }
  async function projectFeedback(user, project, input) {
    const recent = project.entries.slice(-8);
    const question = clean(input && input.question, 2000);
    let text, provider, limitation = '';
    if (!deps.axiaConfigured()) {
      const erros = recent.filter(e => e.kind === 'erro');
      const resultados = recent.filter(e => ['resultado', 'execucao'].includes(e.kind));
      text = 'Vamos olhar teu projeto sem resposta na lata 💜 ' +
        (resultados.length ? 'Tu já registrou execução/resultado — me conta: o que saiu diferente do que tu esperava? ' : 'Ainda não vi registro de execução: qual foi a menor coisa que tu já fez de verdade neste projeto? ') +
        (erros.length ? 'Sobre o erro registrado (“' + erros[erros.length - 1].text.slice(0, 160) + '”): qual é tua hipótese da causa, e que teste pequeno confirmaria isso? ' : 'Que erro ou trava apareceu até aqui, mesmo pequeno? ') +
        'Próxima dica: escolhe UMA melhoria, muda só ela, registra o antes/depois nos anexos e me mostra. Eu guio; quem faz e aprende és tu.';
      provider = 'fallback-local';
      limitation = deps.axiaLimitation() + ' Este feedback foi estrutural local, a partir dos teus registros.';
    } else {
      const prompt =
        'PARTE2_FEEDBACK — Você é a AXIA acompanhando um projeto real (Aprender Fazendo). Projeto: "' + project.title +
        '". Objetivo: ' + project.goal + '. Progresso: ' + project.progressPercent + '% das etapas. ' +
        'Etapas: ' + project.steps.map(s => s.title + ' [' + s.status + ']').join('; ') + '. ' +
        'Registros recentes: ' + (recent.map(e => e.kind + ': ' + e.text.slice(0, 300)).join(' | ') || 'nenhum') + '. ' +
        (question ? 'Pergunta da pessoa: ' + question + '. ' : '') +
        'REGRA: não faça o projeto pela pessoa nem entregue a solução pronta. Acolha, aponte o que os registros mostram, ' +
        'faça 1–2 perguntas que destravem, sugira o próximo teste pequeno e um conceito pra revisar. Texto direto, sem JSON.';
      try {
        text = await deps.axiaProviderChat([
          ...deps.axiaSystemMessages({ mode: 'curso', courseTitle: project.title, goal: project.goal }, user),
          { role: 'user', content: prompt },
        ], { temperature: 0.6 });
        provider = 'axia';
      } catch (e) {
        text = 'Não consegui falar com a IA agora (' + clean(e && e.message, 200) + '). Enquanto isso: registra o que tu já fez, qual erro apareceu e tua hipótese da causa — quando eu voltar, a gente continua daí, sem resposta na lata.';
        provider = 'fallback-local';
        limitation = clean(e && e.message, 400);
      }
    }
    const entry = sanitizeEntry({ kind: 'feedback-axia', text, provider, limitation, stepId: clean(input && input.stepId, 100) });
    entry.kind = 'feedback-axia'; /* autoria do servidor, não do cliente */
    project.entries = [...project.entries, entry].slice(-LIMITS.projectEntries);
    project.updatedAt = now();
    touch(user);
    return { entry, provider, limitation };
  }
  function startVerification(user, project) {
    const concepts = project.concepts.length ? project.concepts : keywordsOf(project.goal, 6);
    const questions = [
      { id: 'ver-1', prompt: 'Explica com tuas palavras o que tu construiu/fez em “' + project.title + '” e pra que serve.',
        hint: 'Resultado + finalidade, sem copiar o objetivo.', criteria: keywordsOf(project.goal, 5) },
      { id: 'ver-2', prompt: 'Qual foi o maior erro/trava do projeto, qual era a causa e como tu corrigiu?',
        hint: 'Erro, causa e correção — os três.', criteria: ['erro', 'causa', 'corrigi', 'mudei', 'testei'] },
      ...concepts.slice(0, 3).map((c, i) => ({
        id: 'ver-' + (i + 3), prompt: 'Como o conceito “' + c + '” apareceu no teu projeto? Dá um exemplo concreto do que tu fez.',
        hint: 'Exemplo do teu processo, não definição decorada.', criteria: [semAcento(c).split(/\s+/)[0], 'exemplo', 'fiz', 'usei'],
      })),
      { id: 'ver-final', prompt: 'Se tu fosse refazer “' + project.title + '” amanhã, o que faria diferente e por quê?',
        hint: 'Uma mudança concreta com motivo.', criteria: ['diferente', 'porque', 'melhor', 'antes', 'depois'] },
    ].map(q => ({ ...q, criteria: [...new Set(q.criteria.filter(Boolean))].slice(0, 8) }));
    project.verification = {
      ...project.verification, status: 'em-verificacao', questions, startedAt: now(),
    };
    project.updatedAt = now();
    touch(user);
    return publicProject(project).verification;
  }
  function gradeVerification(user, project, answersRaw) {
    const questions = project.verification.questions || [];
    if (!questions.length) throw bad('Começa a verificação primeiro (POST /api/parte2/projects/:id/verify/start).', 409);
    const answers = {};
    if (Array.isArray(answersRaw)) for (const a of answersRaw.slice(0, 30)) if (a && typeof a === 'object') answers[clean(a.id, 100)] = clean(a.answer || a.text, 4000);
    else if (answersRaw && typeof answersRaw === 'object') for (const [k, v] of Object.entries(answersRaw).slice(0, 30)) answers[clean(k, 100)] = clean(v, 4000);
    else throw bad('Manda answers como [{id, answer}] ou {id: texto}.');
    const results = questions.map(q => {
      const text = semAcento(answers[q.id] || '');
      const hits = (q.criteria || []).filter(term => text.includes(semAcento(term))).length;
      const ok = text.length >= 40 && hits >= Math.max(1, Math.ceil((q.criteria || []).length / 3));
      return { id: q.id, demonstrated: ok,
        feedback: ok ? 'Demonstrou esse ponto com tuas palavras 💜'
          : 'Ainda não demonstrou: desenvolve mais (exemplo concreto do teu processo ajuda). Dica: ' + q.hint };
    });
    const score = Math.round(results.filter(r => r.demonstrated).length / questions.length * 100);
    const passed = score >= 70;
    project.verification = {
      status: passed ? 'demonstrado' : 'revisar', score,
      attempts: (project.verification.attempts || 0) + 1, lastAt: now(), questions,
    };
    const entry = sanitizeEntry({
      kind: 'verificacao',
      text: 'Verificação de compreensão do projeto: ' + score + ' pontos (' + (passed ? 'compreensão demonstrada' : 'ainda revisar') +
        '). Isto registra aprendizagem demonstrada no projeto; certificado de curso continua no fluxo de avaliação existente.',
    });
    project.entries = [...project.entries, entry].slice(-LIMITS.projectEntries);
    if (passed && project.progressPercent >= 100) project.status = 'concluido';
    project.updatedAt = now();
    touch(user);
    return { ok: true, projectId: project.id, score, passScore: 70, passed, results, verification: publicProject(project).verification, project: publicProject(project) };
  }

  /* ---------- trilhas inteligentes ---------- */
  function sanitizeTrailNode(raw, i) {
    if (!raw || typeof raw !== 'object') {
      const title = clean(raw, 240);
      return title ? { id: crypto.randomUUID(), title, type: 'conhecimento', topic: '', description: '', status: 'nao-iniciado', percent: 0, order: i, dependsOn: [], alternativeGroup: '', ref: {}, estimatedMinutes: null, source: 'manual', updatedAt: now() } : null;
    }
    const title = clean(raw.title, 240);
    if (!title) return null;
    const ref = raw.ref && typeof raw.ref === 'object' ? raw.ref : {};
    return {
      id: ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID(),
      title,
      type: NODE_TYPES.includes(clean(raw.type, 30)) ? clean(raw.type, 30) : 'conhecimento',
      topic: clean(raw.topic, 300), description: clean(raw.description, 3000),
      status: NODE_STATUS.includes(clean(raw.status, 20)) ? clean(raw.status, 20) : 'nao-iniciado',
      percent: Math.round(clampNum(raw.percent, 0, 100, clean(raw.status, 20) === 'concluido' ? 100 : 0)),
      order: Math.round(clampNum(raw.order, 0, 1000, i)),
      dependsOn: strList(raw.dependsOn, 20, 100),
      alternativeGroup: clean(raw.alternativeGroup, 80),
      ref: {
        courseId: clean(ref.courseId || raw.courseId, 100), lessonId: clean(ref.lessonId || raw.lessonId, 100),
        projectId: clean(ref.projectId || raw.projectId, 100), materialId: clean(ref.materialId || raw.materialId, 100),
      },
      estimatedMinutes: raw.estimatedMinutes == null ? null : Math.round(clampNum(raw.estimatedMinutes, 1, 10000, 60)),
      source: clean(raw.source, 40) || 'manual',
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function sanitizeTrail(raw, existing) {
    if (!raw || typeof raw !== 'object') return null;
    const m = existing ? { ...existing, ...raw } : raw;
    const goal = clean(m.goal, 600), title = clean(m.title, 240) || goal;
    if (!title) return null;
    const deletedNodeIds = [...new Set([...(existing ? existing.deletedNodeIds || [] : []), ...strList(raw.deletedNodeIds, 300, 100)])].slice(-300);
    let nodes;
    if (raw.nodes !== undefined && raw.replaceNodes === true) {
      /* CRUD explícito (reorganizar/personalizar): a lista enviada é a trilha. */
      nodes = (Array.isArray(raw.nodes) ? raw.nodes : []).slice(0, LIMITS.trailNodes)
        .map((n, i) => sanitizeTrailNode(n && typeof n === 'object' ? { ...n, order: i } : n, i)).filter(Boolean);
    } else {
      const map = new Map((existing ? existing.nodes : []).map(n => [n.id, n]));
      (Array.isArray(raw.nodes) ? raw.nodes : (existing ? [] : m.nodes || [])).slice(0, 300).forEach((n, i) => {
        const node = sanitizeTrailNode(n, i);
        if (!node) return;
        const prev = map.get(node.id);
        if (prev && node.updatedAt < (prev.updatedAt || 0)) return;
        map.set(node.id, prev ? { ...prev, ...node } : node);
      });
      nodes = [...map.values()];
    }
    nodes = nodes.filter(n => !deletedNodeIds.includes(n.id))
      .sort((a, b) => a.order - b.order).slice(0, LIMITS.trailNodes);
    nodes.forEach((n, i) => { if (raw.replaceNodes === true || !existing) n.order = i; });
    const active = nodes.filter(n => n.status !== 'pulado');
    const percent = active.length ? Math.round(active.reduce((sum, n) => sum + (n.percent || 0), 0) / active.length) : 0;
    return {
      id: existing ? existing.id : (ID_RE.test(clean(raw.id, 100)) ? clean(raw.id, 100) : crypto.randomUUID()),
      title, goal: goal || title, level: clean(m.level, 80),
      timeAvailable: clean(m.timeAvailable, 120), interests: strList(m.interests, 20, 120),
      status: ['ativa', 'pausada', 'concluida', 'arquivada'].includes(clean(m.status, 20)) ? clean(m.status, 20) : (existing ? existing.status : 'ativa'),
      provider: existing ? existing.provider : (clean(m.provider, 40) || 'cliente'),
      limitation: clean(existing ? existing.limitation : m.limitation, 800),
      nodes, deletedNodeIds,
      adaptations: (existing ? existing.adaptations : []).concat(
        Array.isArray(raw.adaptations) && (!existing || raw.adaptations !== existing.adaptations)
          ? raw.adaptations.slice(0, 20).map(a => ({
          at: dateMs(a && a.at) || now(), reason: clean(a && a.reason, 600),
          changes: strList(a && a.changes, 20, 400),
        })) : []).slice(-50),
      progressPercent: percent,
      nextNodeId: (nodes.find(n => ['nao-iniciado', 'em-progresso', 'revisar'].includes(n.status)) || {}).id || null,
      createdAt: existing ? existing.createdAt : (dateMs(raw.createdAt) || now()),
      updatedAt: dateMs(raw.updatedAt) || now(),
    };
  }
  function publicTrail(trail) {
    return {
      ...trail,
      bubbleContext: {
        mode: 'trilha', courseTitle: trail.title, goal: trail.goal,
        lessonTitle: (trail.nodes.find(n => n.id === trail.nextNodeId) || {}).title || '',
        activity: 'trilha: ' + trail.title,
        step: (trail.nodes.find(n => n.id === trail.nextNodeId) || {}).title || '',
      },
    };
  }
  function fallbackTrailNodes(trail, user) {
    const g = trail.goal;
    const difficulties = difficultiesFor(user, g);
    const profile = profileOf(user);
    const jeito = profile && profile.learningModes.length ? profile.learningModes.join(', ') : 'teu jeito';
    const mk = (title, type, description, extra = {}) => ({ title, type, topic: g, description, source: 'fallback-local', ...extra });
    const nodes = [
      mk('Diagnóstico e mapa de ' + g, 'atividade', 'Confere o diagnóstico/perfil (Parte 1): o que já sabe, dificuldades e tempo. A trilha se adapta a isso.', { estimatedMinutes: 20 }),
      mk('Fundamentos de ' + g, 'conhecimento', 'Ideias-base e vocabulário de ' + g + ', no teu jeito (' + jeito + '), trocando de modo de aula quando travar.', { estimatedMinutes: 120 }),
      ...difficulties.map(d => mk('Reforço: ' + d, 'revisao', 'Ponto do teu radar/perfil ligado a ' + g + ': prática guiada com a AXIA, sem resposta na lata, até demonstrar.', { estimatedMinutes: 60 })),
      mk('Primeira prática guiada em ' + g, 'pratica', 'A menor prática real possível, com a bolha da AXIA acompanhando passo a passo.', { estimatedMinutes: 60 }),
      mk('Curso/aulas de aprofundamento em ' + g, 'curso', 'Aulas em modos (leitura, conversa, exercícios, simulação…) sobre os temas que a prática revelar.', { estimatedMinutes: 240 }),
      mk('Projeto real: ' + g, 'projeto', 'Aprender Fazendo: um projeto teu aplicando ' + g + ', com registros, anexos, feedback e verificação.', { estimatedMinutes: 300 }),
      mk('Caminho alternativo: aprender ensinando', 'atividade', 'Alternativa ao aprofundamento formal: ensina ' + g + ' pra alguém ou grava explicando; as dúvidas viram revisão.', { alternativeGroup: 'aprofundamento', estimatedMinutes: 90 }),
      mk('Caminho alternativo: imersão prática', 'pratica', 'Alternativa: sessões curtas e frequentes de prática real em ' + g + ', registrando erros e melhorias.', { alternativeGroup: 'aprofundamento', estimatedMinutes: 90 }),
      mk('Demonstração final de ' + g, 'avaliacao', 'Demonstra o que aprendeu (avaliação/projeto). Certificado só com aprendizagem demonstrada, no fluxo existente.', { estimatedMinutes: 60 }),
    ];
    return nodes.map((n, i) => sanitizeTrailNode({ ...n, order: i, dependsOn: i ? [] : [] }, i));
  }
  async function generateTrail(user, trail) {
    if (!deps.axiaConfigured()) {
      trail.nodes = fallbackTrailNodes(trail, user);
      trail.provider = 'fallback-local';
      trail.limitation = deps.axiaLimitation() + ' A trilha foi montada pelo gerador estrutural local, usando teu perfil/radar quando disponíveis.';
      return trail;
    }
    const profile = profileOf(user);
    const radar = radarOf(user).slice(0, 8);
    const prompt =
      'PARTE2_TRILHA — Monte uma trilha inteligente de aprendizagem. Objetivo amplo: "' + trail.goal + '"' +
      (trail.level ? '. Nível: ' + trail.level : '') + (trail.timeAvailable ? '. Tempo: ' + trail.timeAvailable : '') +
      (trail.interests.length ? '. Interesses: ' + trail.interests.join(', ') : '') +
      (profile && profile.learningModes.length ? '. Aprende melhor: ' + profile.learningModes.join(', ') : '') +
      (profile && profile.difficulties.length ? '. Dificuldades conhecidas: ' + profile.difficulties.join('; ') : '') +
      (radar.length ? '. Radar de dificuldades: ' + radar.map(r => r.topic + ' (gravidade ' + r.severity + ')').join('; ') : '') +
      '. Nós de tipos variados (curso, conhecimento, atividade, projeto, pratica, revisao, avaliacao), com caminhos alternativos ' +
      '(mesmo alternativeGroup = escolher um) e reforço pras dificuldades. Vale qualquer objetivo. ' +
      'Responda SOMENTE com JSON válido: {"nodes":[{"title":"...","type":"conhecimento","topic":"...","description":"...","estimatedMinutes":60,"alternativeGroup":""}]}.';
    try {
      const raw = await deps.axiaProviderChat([
        ...deps.axiaSystemMessages({ mode: 'curso', goal: trail.goal }, user),
        { role: 'user', content: prompt },
      ], { temperature: 0.4, json: true });
      const parsed = deps.parseJsonObject(raw);
      const nodes = parsed && Array.isArray(parsed.nodes)
        ? parsed.nodes.slice(0, LIMITS.trailNodes).map((n, i) => sanitizeTrailNode({ ...n, order: i, source: 'axia' }, i)).filter(Boolean) : [];
      if (nodes.length < 3) throw new Error('formato');
      trail.nodes = nodes;
      trail.provider = 'axia'; trail.limitation = '';
    } catch (e) {
      trail.nodes = fallbackTrailNodes(trail, user);
      trail.provider = 'fallback-local';
      trail.limitation = 'A IA não entregou a trilha em formato válido agora (' + clean(e && e.message, 200) + '); trilha estrutural local em vez de fingir.';
    }
    return trail;
  }
  function adaptTrail(user, trail, reason) {
    /* Adaptação determinística por evolução/dificuldades (perfil+radar+
       progresso dos nós). Sem fingir IA: regras claras, mudanças listadas. */
    const changes = [];
    const radar = radarOf(user);
    const profile = profileOf(user);
    const knownDifficulties = [...new Set([
      ...((profile && profile.difficulties) || []),
      ...radar.filter(r => r.severity >= 3).map(r => r.topic),
    ])].slice(0, 6);
    for (const d of knownDifficulties) {
      const already = trail.nodes.some(n => semAcento(n.title).includes(semAcento(d)) || semAcento(n.topic).includes(semAcento(d)));
      if (!already && trail.nodes.length < LIMITS.trailNodes) {
        const nextIdx = trail.nodes.findIndex(n => n.id === trail.nextNodeId);
        const node = sanitizeTrailNode({
          title: 'Reforço adaptado: ' + d, type: 'revisao', topic: d,
          description: 'Inserido pela adaptação da trilha a partir do teu perfil/radar: prática guiada sem resposta na lata até demonstrar.',
          source: 'adaptacao', estimatedMinutes: 45,
        }, 0);
        trail.nodes.splice(nextIdx >= 0 ? nextIdx : trail.nodes.length, 0, node);
        changes.push('Nó de reforço inserido antes do próximo passo: ' + d);
      }
    }
    for (const node of trail.nodes) {
      if (node.status === 'em-progresso' && node.percent < 30) {
        node.description = (node.description + ' Adaptação: divide este nó em pedaços menores e troca o modo de aula (ex.: conversa ou demonstração) se travar.').slice(0, 3000);
        node.updatedAt = now();
        changes.push('Nó travado dividido em pedaços menores: ' + node.title);
      }
      if (node.status === 'concluido' && node.type !== 'revisao') {
        const hasReview = trail.nodes.some(n => n.type === 'revisao' && semAcento(n.title).includes(semAcento(node.title).slice(0, 24)));
        if (!hasReview && trail.nodes.length < LIMITS.trailNodes) {
          trail.nodes.push(sanitizeTrailNode({
            title: 'Revisão espaçada: ' + node.title, type: 'revisao', topic: node.topic || trail.goal,
            description: 'Revisar tentando lembrar antes de olhar (1, 3, 7 e 14 dias).', source: 'adaptacao', estimatedMinutes: 25,
          }, trail.nodes.length));
          changes.push('Revisão espaçada criada pra: ' + node.title);
        }
      }
    }
    if (!trail.nodes.some(n => n.alternativeGroup)) {
      trail.nodes.push(sanitizeTrailNode({
        title: 'Caminho alternativo: projeto antes da teoria', type: 'projeto', topic: trail.goal,
        description: 'Alternativa pra quem aprende fazendo: começa pelo projeto real e volta à teoria conforme a necessidade.',
        alternativeGroup: 'ordem', source: 'adaptacao', estimatedMinutes: 180,
      }, trail.nodes.length));
      trail.nodes.push(sanitizeTrailNode({
        title: 'Caminho alternativo: teoria guiada antes do projeto', type: 'curso', topic: trail.goal,
        description: 'Alternativa pra quem prefere base primeiro: aulas em modos e exercícios corrigidos antes do projeto.',
        alternativeGroup: 'ordem', source: 'adaptacao', estimatedMinutes: 180,
      }, trail.nodes.length));
      changes.push('Caminhos alternativos adicionados (projeto primeiro x teoria primeiro).');
    }
    trail.nodes.forEach((n, i) => { n.order = i; });
    const adaptation = { at: now(), reason: clean(reason, 600) || 'Adaptação por evolução, perfil e radar de dificuldades.', changes };
    trail.adaptations = [...(trail.adaptations || []), adaptation].slice(-50);
    const refreshed = sanitizeTrail({ ...trail, nodes: trail.nodes, replaceNodes: true }, trail);
    Object.assign(trail, refreshed);
    trail.updatedAt = now();
    touch(user);
    return { adaptation, trail: publicTrail(trail) };
  }

  /* ---------- merge de sincronização + payload público ---------- */
  const SANITIZERS = { lessons: sanitizeLesson, projects: sanitizeProject, trails: sanitizeTrail };
  function mergeParte2(user, incomingRaw) {
    const p = ensureParte2(user);
    const incoming = incomingRaw && incomingRaw.parte2 && typeof incomingRaw.parte2 === 'object'
      ? incomingRaw.parte2 : incomingRaw;
    if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw bad('parte2 inválido: manda um objeto.');
    const tomb = new Map(p.deleted.map(t => [t.collection + ':' + t.id, t.deletedAt]));
    const addTomb = (collection, id, at) => {
      if (!COLLECTIONS.includes(collection) || !ID_RE.test(clean(id, 100))) return;
      const key = collection + ':' + clean(id, 100);
      const when = dateMs(at) || now();
      if (!tomb.has(key) || when > tomb.get(key)) tomb.set(key, when);
    };
    if (incoming.deleted !== undefined && !Array.isArray(incoming.deleted)) throw bad('deleted precisa ser uma lista.');
    for (const t of incoming.deleted || []) if (t && typeof t === 'object') addTomb(t.collection, t.id, t.deletedAt);
    for (const name of COLLECTIONS) {
      const list = incoming[name];
      if (list !== undefined && !Array.isArray(list)) throw bad(name + ' precisa ser uma lista.');
      if (Array.isArray(list) && list.length > LIMITS[name] * 2) throw bad(name + ' grande demais (máximo ' + LIMITS[name] + ' por conta).');
      const map = new Map(p[name].map(i => [i.id, i]));
      for (const raw of list || []) {
        if (!raw || typeof raw !== 'object') continue;
        if (raw.deleted === true && ID_RE.test(clean(raw.id, 100))) { addTomb(name, raw.id, raw.deletedAt || raw.updatedAt); continue; }
        const existing = ID_RE.test(clean(raw.id, 100)) ? map.get(clean(raw.id, 100)) || null : null;
        /* Projeto/trilha mesclam subitens mesmo com updatedAt antigo (união);
           aula antiga não sobrescreve progresso/modos do servidor. */
        if (existing && name === 'lessons' && dateMs(raw.updatedAt) && dateMs(raw.updatedAt) < (existing.updatedAt || 0)) continue;
        const item = SANITIZERS[name](raw, existing);
        if (item) map.set(item.id, item);
      }
      let items = [...map.values()];
      for (const item of items) {
        const at = tomb.get(name + ':' + item.id);
        if (at && at >= (item.updatedAt || 0)) items = items.filter(x => x.id !== item.id);
        else if (at) tomb.delete(name + ':' + item.id);
      }
      items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      p[name] = items.slice(0, LIMITS[name]);
    }
    p.deleted = [...tomb.entries()].map(([key, deletedAt]) => {
      const i = key.indexOf(':');
      return { collection: key.slice(0, i), id: key.slice(i + 1), deletedAt };
    }).slice(-1000);
    p.updatedAt = now();
    deps.saveDb();
    return p;
  }
  function publicParte2(user) {
    const p = ensureParte2(user);
    return {
      lessons: p.lessons.map(publicLesson),
      projects: p.projects.map(publicProject),
      trails: p.trails.map(publicTrail),
      deleted: p.deleted, updatedAt: p.updatedAt,
      modes: MODES,
      limits: { ...LIMITS, note: 'Limites por conta. Anexos de projeto usam o upload de Meus Estudos (mesmos limites de arquivo/cota). Gabaritos e critérios de verificação nunca saem do servidor.' },
    };
  }
  function payload(user) {
    return { ok: true, parte2: publicParte2(user), serverTime: now() };
  }

  /* ---------- rotas /api/parte2/* (cookie ou Bearer, por conta) ---------- */
  async function handle(req, res, url, user, helpers) {
    const { sendJson, readBody, rateLimited } = helpers;
    const route = url.pathname;
    if (!route.startsWith('/api/parte2')) return false;
    if (!user) {
      sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro. Aulas em modos, projetos e trilhas ficam na mesma conta do site e do aplicativo.' });
      return true;
    }
    const p = ensureParte2(user);
    const writeLimited = () => rateLimited('parte2:' + user.id, 600, 10 * 60e3);
    const axiaLimited = () => rateLimited('parte2-axia:' + user.id, deps.axiaRateLimit || 60, 10 * 60e3);
    const tooMany = () => sendJson(req, res, 429, { ok: false, erro: 'Muitas alterações de uma vez. Espera um pouquinho.' });
    const notFound = what => sendJson(req, res, 404, { ok: false, erro: what + ' não encontrado nesta conta.' });
    try {
      if (route === '/api/parte2' && req.method === 'GET') { sendJson(req, res, 200, payload(user)); return true; }
      if (route === '/api/parte2' && req.method === 'PUT') {
        if (writeLimited()) { tooMany(); return true; }
        const b = await readBody(req, 4 * 1024 * 1024);
        mergeParte2(user, b);
        sendJson(req, res, 200, payload(user));
        return true;
      }

      /* ----- aulas em modos ----- */
      if (route === '/api/parte2/lessons' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, lessons: p.lessons.map(publicLesson), modes: MODES });
        return true;
      }
      if (route === '/api/parte2/lessons' && req.method === 'POST') {
        const b = await readBody(req, 1024 * 1024);
        const source = resolveSource(user, b);
        const id = ID_RE.test(clean(b.id, 100)) ? clean(b.id, 100) : stableId('aula', source.sourceKey);
        let lesson = p.lessons.find(l => l.id === id) || null;
        const contentHash = crypto.createHash('sha256').update(source.contentText || '').digest('hex');
        if (!lesson) {
          if (p.lessons.length >= LIMITS.lessons) { sendJson(req, res, 413, { ok: false, erro: 'Limite de ' + LIMITS.lessons + ' aulas nesta conta.' }); return true; }
          lesson = sanitizeLesson({
            id, title: source.title, topic: source.topic, goal: source.goal, level: source.level,
            source: { kind: source.kind, refId: source.refId, courseId: source.courseId, materialId: source.materialId,
              subjectId: source.subjectId, projectId: source.projectId, trailId: source.trailId, nodeId: source.nodeId,
              courseTitle: source.courseTitle },
            sourceKey: source.sourceKey, contentText: source.contentText, contentHash,
          }, null);
          p.lessons.unshift(lesson);
        } else if (source.contentText && contentHash !== lesson.contentHash) {
          /* Conteúdo mudou: modos antigos não representam mais a aula. */
          lesson.contentText = source.contentText;
          lesson.contentHash = contentHash;
          lesson.modes = {};
          lesson.updatedAt = now();
        }
        const requested = (Array.isArray(b.modes) ? b.modes : [b.mode || preferredMode(user)])
          .map(m => clean(m, 40)).filter(m => MODE_IDS.includes(m)).slice(0, MODES.length);
        if (!requested.length) throw bad('mode inválido. Modos: ' + MODE_IDS.join(', ') + '.');
        if (requested.some(m => !lesson.modes[m]) && axiaLimited()) { tooMany(); return true; }
        const generated = {};
        for (const mode of requested) {
          const { record, cached } = await generateMode(user, lesson, mode, b.regenerate === true);
          generated[mode] = { ...publicLesson(lesson).modes[mode], cached };
        }
        lesson.progress = sanitizeProgress({ currentMode: requested[0] }, lesson.progress);
        touch(user);
        sendJson(req, res, 200, { ok: true, lesson: publicLesson(lesson), generated, modes: MODES });
        return true;
      }
      const lessonMatch = route.match(/^\/api\/parte2\/lessons\/([A-Za-z0-9._:-]{1,100})(?:\/(modes|progress|exercises|bubble-context)(?:\/([a-z-]+))?)?$/);
      if (lessonMatch) {
        const lesson = p.lessons.find(l => l.id === lessonMatch[1]);
        if (!lesson) { notFound('Aula'); return true; }
        const sub = lessonMatch[2], arg = lessonMatch[3];
        if (!sub && req.method === 'GET') { sendJson(req, res, 200, { ok: true, lesson: publicLesson(lesson), modes: MODES }); return true; }
        if (!sub && req.method === 'DELETE') {
          if (writeLimited()) { tooMany(); return true; }
          p.lessons = p.lessons.filter(l => l.id !== lesson.id);
          p.deleted = [...p.deleted.filter(t => !(t.collection === 'lessons' && t.id === lesson.id)),
            { collection: 'lessons', id: lesson.id, deletedAt: now() }].slice(-1000);
          touch(user);
          sendJson(req, res, 200, { ok: true, deleted: lesson.id });
          return true;
        }
        if (sub === 'bubble-context' && req.method === 'GET') {
          sendJson(req, res, 200, { ok: true, bubbleContext: publicLesson(lesson).bubbleContext,
            note: 'Usa em POST /api/axia/chat como context: mode "curso" = AXIA guia sem resposta na lata.' });
          return true;
        }
        if (sub === 'modes' && arg) {
          if (!MODE_IDS.includes(arg)) throw bad('mode inválido. Modos: ' + MODE_IDS.join(', ') + '.');
          if (req.method === 'GET') {
            const rec = publicLesson(lesson).modes[arg];
            if (!rec) { sendJson(req, res, 404, { ok: false, erro: 'Este modo ainda não foi gerado pra esta aula. Gera com POST neste mesmo caminho.' }); return true; }
            sendJson(req, res, 200, { ok: true, lessonId: lesson.id, mode: arg, generated: rec, progress: lesson.progress });
            return true;
          }
          if (req.method === 'POST') {
            const b = await readBody(req);
            if (!lesson.modes[arg] || b.regenerate === true) {
              if (axiaLimited()) { tooMany(); return true; }
            }
            const { cached } = await generateMode(user, lesson, arg, b.regenerate === true);
            /* Trocar de modo mantém contexto/progresso: só muda o atual. */
            lesson.progress = sanitizeProgress({ currentMode: arg, context: b.context }, lesson.progress);
            touch(user);
            sendJson(req, res, 200, { ok: true, lesson: publicLesson(lesson), generated: { ...publicLesson(lesson).modes[arg], cached } });
            return true;
          }
        }
        if (sub === 'progress' && req.method === 'PUT') {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req);
          const mode = clean(b.mode || b.currentMode, 40);
          if (mode && !MODE_IDS.includes(mode)) throw bad('mode inválido. Modos: ' + MODE_IDS.join(', ') + '.');
          const incoming = { currentMode: mode || lesson.progress.currentMode, context: b.context, modes: {} };
          if (mode && (b.percent !== undefined || b.status !== undefined || b.position !== undefined)) {
            incoming.modes[mode] = { percent: b.percent, status: b.status, position: b.position, updatedAt: now() };
          }
          if (b.modes && typeof b.modes === 'object') incoming.modes = b.modes;
          lesson.progress = sanitizeProgress(incoming, lesson.progress);
          lesson.updatedAt = now();
          touch(user);
          sendJson(req, res, 200, { ok: true, lessonId: lesson.id, progress: lesson.progress });
          return true;
        }
        if (sub === 'exercises' && arg === 'grade' && req.method === 'POST') {
          if (rateLimited('parte2-grade:' + user.id, 120, 10 * 60e3)) { tooMany(); return true; }
          const b = await readBody(req, 512 * 1024);
          const mode = clean(b.mode, 40) || 'exercicios';
          if (!MODE_IDS.includes(mode)) throw bad('mode inválido. Modos: ' + MODE_IDS.join(', ') + '.');
          sendJson(req, res, 200, gradeExercises(user, lesson, mode, b.answers));
          return true;
        }
      }

      /* ----- Aprender Fazendo ----- */
      if (route === '/api/parte2/projects' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, projects: p.projects.map(publicProject) });
        return true;
      }
      if (route === '/api/parte2/projects' && req.method === 'POST') {
        const b = await readBody(req, 512 * 1024);
        const goal = clean(b.goal || b.title, 600);
        if (!goal) throw bad('Conta o objetivo do projeto (goal). Vale qualquer área: construir, cozinhar, programar, cultivar, consertar…');
        if (p.projects.length >= LIMITS.projects) { sendJson(req, res, 413, { ok: false, erro: 'Limite de ' + LIMITS.projects + ' projetos nesta conta.' }); return true; }
        let project = sanitizeProject({ ...b, goal, steps: [], entries: [], attachments: [] }, null);
        if (b.generatePlan !== false) {
          if (axiaLimited()) { tooMany(); return true; }
          project = await generateProjectPlan(user, project);
          project = sanitizeProject({ ...project, steps: project.steps, replaceSteps: true }, null);
          /* sanitizeProject sem existing mantém etapas; provider preservado: */
        }
        p.projects.unshift(project);
        touch(user);
        sendJson(req, res, 201, { ok: true, project: publicProject(project) });
        return true;
      }
      const projectMatch = route.match(/^\/api\/parte2\/projects\/([A-Za-z0-9._:-]{1,100})(?:\/(steps|entries|attachments|feedback|verify|bubble-context)(?:\/([A-Za-z0-9._:-]{1,100}))?)?$/);
      if (projectMatch) {
        const project = p.projects.find(x => x.id === projectMatch[1]);
        if (!project) { notFound('Projeto'); return true; }
        const sub = projectMatch[2], arg = projectMatch[3];
        const saveProject = () => {
          const refreshed = sanitizeProject({ ...project, steps: project.steps, entries: project.entries, attachments: project.attachments }, project);
          Object.assign(project, refreshed);
          project.updatedAt = now();
          touch(user);
          return publicProject(project);
        };
        if (!sub && req.method === 'GET') { sendJson(req, res, 200, { ok: true, project: publicProject(project) }); return true; }
        if (!sub && (req.method === 'PUT' || req.method === 'PATCH')) {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req, 1024 * 1024);
          const updated = sanitizeProject({ ...b, id: project.id }, project);
          if (!updated) throw bad('Projeto inválido: título/objetivo é obrigatório.');
          Object.assign(project, updated);
          project.updatedAt = now();
          touch(user);
          sendJson(req, res, 200, { ok: true, project: publicProject(project) });
          return true;
        }
        if (!sub && req.method === 'DELETE') {
          if (writeLimited()) { tooMany(); return true; }
          p.projects = p.projects.filter(x => x.id !== project.id);
          p.deleted = [...p.deleted.filter(t => !(t.collection === 'projects' && t.id === project.id)),
            { collection: 'projects', id: project.id, deletedAt: now() }].slice(-1000);
          touch(user);
          sendJson(req, res, 200, { ok: true, deleted: project.id });
          return true;
        }
        if (sub === 'bubble-context' && req.method === 'GET') {
          sendJson(req, res, 200, { ok: true, bubbleContext: publicProject(project).bubbleContext,
            note: 'Prática universal/bolha: usa como context em POST /api/axia/chat e /api/axia/vision (mode "projeto" guia sem resposta na lata, um passo de cada vez).' });
          return true;
        }
        if (sub === 'steps' && !arg && req.method === 'POST') {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req);
          const step = sanitizeStep({ ...b, order: project.steps.length }, project.steps.length);
          if (!step) throw bad('Etapa inválida: título é obrigatório.');
          if (project.steps.length >= LIMITS.projectSteps) { sendJson(req, res, 413, { ok: false, erro: 'Limite de etapas neste projeto.' }); return true; }
          project.steps.push(step);
          sendJson(req, res, 201, { ok: true, step, project: saveProject() });
          return true;
        }
        if (sub === 'steps' && arg) {
          const step = project.steps.find(s => s.id === arg);
          if (!step) { notFound('Etapa'); return true; }
          if (req.method === 'PUT' || req.method === 'PATCH') {
            if (writeLimited()) { tooMany(); return true; }
            const b = await readBody(req);
            const updated = sanitizeStep({ ...step, ...b, id: step.id }, step.order);
            if (!updated) throw bad('Etapa inválida: título é obrigatório.');
            Object.assign(step, updated, { updatedAt: now() });
            if (step.status === 'feito') {
              project.entries.push(sanitizeEntry({ kind: 'evolucao', stepId: step.id, text: 'Etapa concluída: ' + step.title }));
            }
            sendJson(req, res, 200, { ok: true, step, project: saveProject() });
            return true;
          }
          if (req.method === 'DELETE') {
            if (writeLimited()) { tooMany(); return true; }
            project.deletedStepIds = [...(project.deletedStepIds || []), step.id].slice(-200);
            project.steps = project.steps.filter(s => s.id !== step.id);
            sendJson(req, res, 200, { ok: true, deleted: step.id, project: saveProject() });
            return true;
          }
        }
        if (sub === 'entries' && !arg && req.method === 'POST') {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req, 512 * 1024);
          const entry = sanitizeEntry(b);
          if (!entry) throw bad('Registro inválido: text é obrigatório (kind: execucao|resultado|erro|melhoria|conceito|nota).');
          if (entry.kind === 'feedback-axia' || entry.kind === 'verificacao') entry.kind = 'nota';
          project.entries.push(entry);
          if (project.status === 'planejando') project.status = 'fazendo';
          sendJson(req, res, 201, { ok: true, entry, project: saveProject() });
          return true;
        }
        if (sub === 'entries' && arg && req.method === 'DELETE') {
          if (writeLimited()) { tooMany(); return true; }
          project.deletedEntryIds = [...(project.deletedEntryIds || []), arg].slice(-200);
          project.entries = project.entries.filter(e => e.id !== arg);
          sendJson(req, res, 200, { ok: true, deleted: arg, project: saveProject() });
          return true;
        }
        if (sub === 'attachments' && !arg && req.method === 'POST') {
          /* Anexo = material de Meus Estudos: mesmo upload, tipos e limites. */
          if (rateLimited('parte2-upload:' + user.id, 60, 10 * 60e3)) { tooMany(); return true; }
          const b = await readBody(req, 16 * 1024 * 1024);
          let material = null;
          if (b.materialId) {
            material = deps.studiesApi.getMaterial ? deps.studiesApi.getMaterial(user, clean(b.materialId, 100)) : null;
            if (!material) { notFound('Material'); return true; }
          } else if (b.file || b.url || b.text) {
            material = deps.studiesApi.createMaterial(user, {
              title: clean(b.title, 240) || ('Resultado do projeto: ' + project.title),
              kind: clean(b.kind, 60) || 'resultado-projeto',
              description: clean(b.note, 2000), url: b.url, extractedText: clean(b.text, 30000),
              tags: ['aprender-fazendo', project.id], file: b.file,
            });
          } else throw bad('Manda file {name,mime,dataUrl}, ou materialId de Meus Estudos, ou url/text do resultado.');
          const attachment = {
            id: crypto.randomUUID(), materialId: material.id,
            title: clean(b.title, 240) || material.title, url: material.url || '',
            stepId: clean(b.stepId, 100), note: clean(b.note, 1000),
            fileUrl: material.fileUrl || null, createdAt: now(), updatedAt: now(),
          };
          project.attachments.push(attachment);
          project.entries.push(sanitizeEntry({
            kind: 'resultado', stepId: attachment.stepId,
            text: 'Resultado intermediário anexado: ' + attachment.title + (attachment.note ? ' — ' + attachment.note : ''),
          }));
          sendJson(req, res, 201, { ok: true, attachment, material, project: saveProject() });
          return true;
        }
        if (sub === 'feedback' && !arg && req.method === 'POST') {
          if (axiaLimited()) { tooMany(); return true; }
          const b = await readBody(req);
          const result = await projectFeedback(user, project, b);
          sendJson(req, res, 200, { ok: true, ...result, project: publicProject(project),
            bubbleContext: publicProject(project).bubbleContext });
          return true;
        }
        if (sub === 'verify' && arg === 'start' && req.method === 'POST') {
          if (writeLimited()) { tooMany(); return true; }
          await readBody(req).catch(() => ({}));
          sendJson(req, res, 200, { ok: true, verification: startVerification(user, project),
            note: 'Responde com tuas palavras e manda em POST /api/parte2/projects/:id/verify {answers:[{id,answer}]}. Critérios ficam no servidor.' });
          return true;
        }
        if (sub === 'verify' && !arg && req.method === 'POST') {
          if (rateLimited('parte2-grade:' + user.id, 120, 10 * 60e3)) { tooMany(); return true; }
          const b = await readBody(req, 512 * 1024);
          sendJson(req, res, 200, gradeVerification(user, project, b.answers));
          return true;
        }
      }

      /* ----- trilhas inteligentes ----- */
      if (route === '/api/parte2/trails' && req.method === 'GET') {
        sendJson(req, res, 200, { ok: true, trails: p.trails.map(publicTrail) });
        return true;
      }
      if (route === '/api/parte2/trails' && req.method === 'POST') {
        const b = await readBody(req, 512 * 1024);
        const goal = clean(b.goal || b.title, 600);
        if (!goal) throw bad('Conta o objetivo amplo da trilha (goal). Vale qualquer objetivo.');
        if (p.trails.length >= LIMITS.trails) { sendJson(req, res, 413, { ok: false, erro: 'Limite de ' + LIMITS.trails + ' trilhas nesta conta.' }); return true; }
        let trail = sanitizeTrail({ ...b, goal, nodes: [] }, null);
        if (b.generate !== false) {
          if (axiaLimited()) { tooMany(); return true; }
          trail = await generateTrail(user, trail);
          trail = sanitizeTrail({ ...trail, nodes: trail.nodes, replaceNodes: true }, null);
        } else if (Array.isArray(b.nodes)) {
          trail = sanitizeTrail({ ...b, goal, replaceNodes: true }, null);
        }
        p.trails.unshift(trail);
        touch(user);
        sendJson(req, res, 201, { ok: true, trail: publicTrail(trail) });
        return true;
      }
      const trailMatch = route.match(/^\/api\/parte2\/trails\/([A-Za-z0-9._:-]{1,100})(?:\/(nodes|adapt|bubble-context)(?:\/([A-Za-z0-9._:-]{1,100}))?)?$/);
      if (trailMatch) {
        const trail = p.trails.find(x => x.id === trailMatch[1]);
        if (!trail) { notFound('Trilha'); return true; }
        const sub = trailMatch[2], arg = trailMatch[3];
        const saveTrail = () => {
          const refreshed = sanitizeTrail({ ...trail, nodes: trail.nodes, replaceNodes: true }, trail);
          Object.assign(trail, refreshed);
          trail.updatedAt = now();
          touch(user);
          return publicTrail(trail);
        };
        if (!sub && req.method === 'GET') { sendJson(req, res, 200, { ok: true, trail: publicTrail(trail) }); return true; }
        if (!sub && (req.method === 'PUT' || req.method === 'PATCH')) {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req, 1024 * 1024);
          /* PUT com nodes = reorganizar/personalizar (lista enviada vale);
             sem nodes, só edita campos e preserva os nós. */
          const updated = sanitizeTrail({ ...b, id: trail.id, replaceNodes: Array.isArray(b.nodes) }, trail);
          if (!updated) throw bad('Trilha inválida: título/objetivo é obrigatório.');
          Object.assign(trail, updated);
          trail.updatedAt = now();
          touch(user);
          sendJson(req, res, 200, { ok: true, trail: publicTrail(trail) });
          return true;
        }
        if (!sub && req.method === 'DELETE') {
          if (writeLimited()) { tooMany(); return true; }
          p.trails = p.trails.filter(x => x.id !== trail.id);
          p.deleted = [...p.deleted.filter(t => !(t.collection === 'trails' && t.id === trail.id)),
            { collection: 'trails', id: trail.id, deletedAt: now() }].slice(-1000);
          touch(user);
          sendJson(req, res, 200, { ok: true, deleted: trail.id });
          return true;
        }
        if (sub === 'bubble-context' && req.method === 'GET') {
          sendJson(req, res, 200, { ok: true, bubbleContext: publicTrail(trail).bubbleContext,
            note: 'Usa como context em POST /api/axia/chat (mode "trilha" guia sem resposta na lata).' });
          return true;
        }
        if (sub === 'adapt' && !arg && req.method === 'POST') {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req).catch(() => ({}));
          const result = adaptTrail(user, trail, b && b.reason);
          sendJson(req, res, 200, { ok: true, ...result,
            note: 'Adaptação determinística por evolução + perfil/radar da Parte 1 (sem fingir IA).' });
          return true;
        }
        if (sub === 'nodes' && !arg && req.method === 'POST') {
          if (writeLimited()) { tooMany(); return true; }
          const b = await readBody(req);
          const node = sanitizeTrailNode({ ...b, order: b.order != null ? b.order : trail.nodes.length }, trail.nodes.length);
          if (!node) throw bad('Nó inválido: título é obrigatório.');
          if (trail.nodes.length >= LIMITS.trailNodes) { sendJson(req, res, 413, { ok: false, erro: 'Limite de nós nesta trilha.' }); return true; }
          trail.nodes.push(node);
          sendJson(req, res, 201, { ok: true, node, trail: saveTrail() });
          return true;
        }
        if (sub === 'nodes' && arg) {
          const node = trail.nodes.find(n => n.id === arg);
          if (!node) { notFound('Nó da trilha'); return true; }
          if (req.method === 'PUT' || req.method === 'PATCH') {
            if (writeLimited()) { tooMany(); return true; }
            const b = await readBody(req);
            const updated = sanitizeTrailNode({ ...node, ...b, id: node.id }, node.order);
            if (!updated) throw bad('Nó inválido: título é obrigatório.');
            Object.assign(node, updated, { updatedAt: now() });
            sendJson(req, res, 200, { ok: true, node, trail: saveTrail() });
            return true;
          }
          if (req.method === 'DELETE') {
            if (writeLimited()) { tooMany(); return true; }
            trail.deletedNodeIds = [...(trail.deletedNodeIds || []), node.id].slice(-300);
            trail.nodes = trail.nodes.filter(n => n.id !== node.id);
            sendJson(req, res, 200, { ok: true, deleted: node.id, trail: saveTrail() });
            return true;
          }
        }
      }
    } catch (err) {
      sendJson(req, res, err.status || 400, { ok: false, erro: err.message || 'Pedido inválido.' });
      return true;
    }
    sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho na Parte 2 (/api/parte2, /lessons, /projects, /trails).' });
    return true;
  }

  return {
    COLLECTIONS, LIMITS, MODES, MODE_IDS, emptyParte2, ensureParte2, mergeParte2,
    publicParte2, payload, preferredMode, handle,
  };
}

module.exports = { createParte2, COLLECTIONS, LIMITS, MODES, MODE_IDS };
