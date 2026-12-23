'use strict';
/* AXJLearn — Parte A (site): modalidades de aprendizagem + catálogo honesto
   + aula real. Carregado depois de app/estudos/expansao/parte2: estende
   Explorar/Curso/Aula sem mudar identidade (tinta+papel+acento, claro/
   escuro), contas, Partes 1 e 2, Meus Estudos nem a bolha. Sem pagamento,
   logo exata. Modalidade muda COMO ensina (estrutura, ritmo, tarefa e
   avaliação), não só a aparência; trocar no meio mantém progresso,
   objetivos, histórico e avaliações (mesma aula, mesmo registro local e
   mesmo progresso sincronizado em state.progress).

   CONTRATO CONSUMIDO (banco de conteúdo canônico, outra frente; tudo
   autenticado pela sessão, erros {ok:false,erro}):
   - GET  /api/content/catalog -> {ok, courses:[{id,title,area,level,
     status:'publicado'|'em-desenvolvimento'|'rascunho',description,
     lessonsCount,cover:{icon,accent}|null,objectives[]}]}
   - GET  /api/content/courses/:id -> {ok, course:{...catalogo,objectives,
     modules:[{id,title,description,lessons:[{id,title,minutes,
     status,objectives[]}]}], progress:{lessonsDone:[],percent},
     modality:{current,combined[]}|null}}
   - GET  /api/content/courses/:id/lessons/:lessonId -> {ok, lesson:{id,
     courseId,moduleTitle,title,minutes,objectives[],sections:[{heading,
     body}],examples[],diagram:{title,nodes:[{id,label,detail}],
     edges:[{from,to,label}]}|null,commonMistakes[],glossary:[{term,
     definition}],exercises:[{id,type:'multipla'|'texto'|'verdadeiro-falso',
     prompt,options[],hint}],summary,references:[{title,url}],
     project:{title,steps[],checklist[]}|null,analogy,simpleVersion,
     deepVersion,audioText,transcript}}
     (exercícios SEM gabarito; correção é do servidor)
   - POST /api/content/courses/:id/lessons/:lessonId/exercises/grade
     {answers:{exerciseId:resposta}} -> {ok,score,passed,
     results:[{id,correct,feedback,hint}]}
   - PUT  /api/content/courses/:id/progress {lessonId,status:'feita'|
     'em-andamento',percent,modality} -> {ok,progress}
   - PUT  /api/content/courses/:id/modality {modality,combined[]}
     -> {ok,modality}
   - POST /api/content/courses/:id/lessons/:lessonId/submissions
     {kind:'print'|'arquivo'|'texto',name,size,text,checklist[]}
     -> {ok,submission,feedback}
   Normalização tolerante a aliases PT/EN. Sem esses endpoints (404),
   o site NÃO finge: catálogo local aparece todo como "em
   desenvolvimento", curso sem conteúdo real não abre aula inventada, e
   aula de curso criado pela AXIA (plano salvo) renderiza o conteúdo
   real que já existe. Sem IA: aula, exercício (correção do servidor ou
   local quando há gabarito no plano), narração TTS do aparelho e
   revisão funcionam; AXIA professora usa a bolha com contexto da aula
   e guia sem resposta na lata. */
(function () {
  if (window.__AXJ_MODALIDADES__) return;
  window.__AXJ_MODALIDADES__ = true;

  const lista = v => Array.isArray(v) ? v : [];
  const txt = v => typeof v === 'string' ? v : (v && (v.titulo || v.title || v.nome || v.name || v.texto || v.text || v.descricao || v.description)) || '';
  const corta = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  const paragrafos = s => String(s || '').split(/\n{2,}/).map(x => x.trim()).filter(Boolean);

  /* ---------- modalidades ---------- */
  const MODALIDADES = [
    { id: 'dinamico', nome: 'Dinâmico / Visual', icone: 'camadas', resumo: 'Etapas curtas, diagrama, cards e desafios um de cada vez.',
      como: 'A aula vira passos pequenos: você avança, responde um desafio e só então o próximo passo abre.' },
    { id: 'leitura', nome: 'Leitura / Aprofundamento', icone: 'livro', resumo: 'Texto completo com subtítulos, glossário, marca-texto e referências.',
      como: 'A aula inteira em texto pra ler no seu ritmo, marcar trechos, anotar e consultar as fontes.' },
    { id: 'fazendo', nome: 'Aprender Fazendo', icone: 'ferramentas', resumo: 'Construir algo de verdade, etapa por etapa, com envio e feedback.',
      como: 'Você produz um resultado nesta aula, marca cada etapa, envia print/arquivo e recebe feedback.' },
    { id: 'professora', nome: 'Professora Particular', icone: 'faisca', resumo: 'A AXIA conduz a aula conversando, no seu ritmo.',
      como: 'Conversa guiada com a AXIA: ela pergunta, espera sua tentativa e dá a próxima dica — sem resposta na lata.' },
    { id: 'audio', nome: 'Áudio', icone: 'som', resumo: 'Narração do conteúdo real, com velocidade, pausa e transcrição.',
      como: 'Ouça a aula narrada pelo aparelho enquanto acompanha a transcrição; pause e continue quando quiser.' },
    { id: 'imersao', nome: 'Imersão Acadêmica', icone: 'calendario', resumo: 'Liga o curso ao Meus Estudos: disciplina, prazos e revisão.',
      como: 'O curso entra na sua rotina de estudo com disciplina, planejamento, materiais e revisão espaçada.' },
    { id: 'personalizado', nome: 'Personalizado', icone: 'engrenagem', resumo: 'Combine modalidades: ex. leitura + áudio + fazendo.',
      como: 'Você monta seu jeito: uma modalidade principal e os reforços que quiser junto, na mesma aula.' },
  ];
  const MOD = Object.fromEntries(MODALIDADES.map(m => [m.id, m]));
  const ACOES = [
    ['simples', 'Explique mais simples'], ['imagens', 'Mostre com imagens'],
    ['pratica', 'Demonstre na prática'], ['analogia', 'Me dê uma analogia'],
    ['aprofunde', 'Aprofunde'], ['iniciante', 'Como iniciante'],
    ['audio', 'Transforme em áudio'], ['sozinho', 'Quero tentar sozinho'],
    ['conversar', 'Conversar com a AXIA'],
  ];

  /* ---------- preferências e registro por aula (local + sync) ---------- */
  function mdVazio() { return { porCurso: {}, aulas: {}, audioRate: 1 }; }
  let mdPref = mdVazio();
  try { mdPref = { ...mdVazio(), ...JSON.parse(localStorage.getItem('axjlearn-modalidades') || '{}') }; } catch {}
  mdPref.porCurso = mdPref.porCurso || {}; mdPref.aulas = mdPref.aulas || {};
  function mdSalvar() {
    try { localStorage.setItem('axjlearn-modalidades', JSON.stringify(mdPref)); } catch {}
    if (typeof state !== 'undefined' && state.prefs) { state.prefs.modalidades = mdPref.porCurso; saveState(); }
  }
  const mdEscolha = cursoId => mdPref.porCurso[cursoId] || null;
  function mdRegistro(chave) {
    if (!mdPref.aulas[chave]) mdPref.aulas[chave] = { marcas: [], nota: '', respostas: {}, resultados: {}, tentativas: 0, envios: [], etapasFeitas: [] };
    return mdPref.aulas[chave];
  }
  async function mdDefinirModalidade(cursoId, modalidade, combinadas) {
    mdPref.porCurso[cursoId] = { modalidade, combinadas: lista(combinadas).filter(x => MOD[x] && x !== modalidade), escolhidaEm: Date.now() };
    mdSalvar();
    /* contrato do servidor; sem endpoint, fica guardado neste aparelho */
    try { await api('/api/content/courses/' + encodeURIComponent(cursoId) + '/modality',
      { method: 'PUT', body: JSON.stringify({ modality: modalidade, combined: mdPref.porCurso[cursoId].combinadas }) }); }
    catch { /* honesto no relatório; a escolha local vale já */ }
  }

  /* ---------- dados do conteúdo canônico ---------- */
  const mdDados = {
    catalogo: { status: 'idle', cursos: null, erro: null },
    cursos: {}, aulas: {},
    filtro: { q: '', area: 'Todas', nivel: 'Todos', etapa: 'Todas' },
    passo: {}, versao: {}, sozinho: {}, recomendacaoRecusada: {},
    audio: { tocando: false, pausado: false, idx: 0, partes: [], chave: '' },
  };
  function mdStatus(bruto) {
    const s = String(bruto || '').toLowerCase();
    if (/public|pronto|ready|published|ativo/.test(s)) return 'publicado';
    if (/rascunho|draft/.test(s)) return 'rascunho';
    return 'em-desenvolvimento';
  }
  function mdNormCurso(c) {
    if (!c || typeof c !== 'object') return null;
    const id = String(c.id || c.slug || c.courseId || '');
    if (!id) return null;
    const local = (typeof cursoCatalogo === 'function' && cursoCatalogo(id)) || {};
    return {
      id, title: txt(c) || local.title || id,
      area: c.area || c.categoria || c.category || local.area || 'Curso',
      level: c.level || c.nivel || local.level || 'Começando',
      desc: c.description || c.descricao || c.desc || c.syllabus || c.ementa || local.desc || '',
      status: mdStatus(c.status || c.estado || c.state),
      lessons: Number(c.lessonsCount != null ? c.lessonsCount : (c.totalLessons != null ? c.totalLessons : (c.aulas != null && !Array.isArray(c.aulas) ? c.aulas : local.lessons))) || null,
      objectives: lista(c.objectives || c.objetivos).map(txt).filter(Boolean),
      cover: c.cover || c.capa || null,
      modules: lista(c.modules || c.modulos).map((m, mi) => ({
        id: String(m.id || ('m' + mi)), title: txt(m) || ('Módulo ' + (mi + 1)),
        description: m.description || m.descricao || '',
        lessons: lista(m.lessons || m.aulas).map((a, ai) => ({
          id: String(a.id || a.lessonId || (mi + '-' + ai)), title: txt(a) || ('Aula ' + (ai + 1)),
          minutes: Number(a.minutes || a.minutos || a.duracaoMin) || null,
          status: a.status ? mdStatus(a.status) : 'publicado',
          objectives: lista(a.objectives || a.objetivos).map(txt).filter(Boolean),
        })),
      })).filter(m => m.lessons.length),
      formato: c.formato || null, formatoRotulo: c.formatoRotulo || null, validacao: !!c.validacao,
      etapa: Number(c.etapa || local.etapa) || 7, etapaRotulo: c.etapaRotulo || local.etapaRotulo || '',
      workloadHours: c.workloadHours || null, syllabus: c.syllabus || c.ementa || '',
      prerequisites: lista(c.prerequisites || c.preRequisitos).map(txt).filter(Boolean),
      references: lista(c.references || c.referencias),
      progress: c.progress || c.progresso || null,
      modality: c.modality || c.modalidade || null,
      doServidor: true,
    };
  }
  function mdCatalogoLocal() {
    return lista(window.AXJ_CATALOG && window.AXJ_CATALOG.courses).map(c => ({
      id: c.id, title: c.title, area: c.area, level: c.level, desc: c.desc || '', etapa: Number(c.etapa) || 7,
      status: mdStatus(c.status), lessons: c.lessons || null, objectives: [], cover: null,
      modules: [], progress: null, modality: null, doServidor: false,
    }));
  }
  const ETAPA_ROTULOS = { 1: 'Etapa 1 · Fundamentos', 2: 'Etapa 2 · Educação básica', 3: 'Etapa 3 · Intermediária e avançada', 4: 'Etapa 4 · Idiomas', 5: 'Etapa 5 · Vida prática', 6: 'Etapa 6 · Profissional', 7: 'Etapa 7 · Especializados' };
  function mdCursos() {
    const listaCursos = mdDados.catalogo.cursos || mdCatalogoLocal();
    return [...listaCursos].sort((a, b) => (a.etapa || 7) - (b.etapa || 7) || a.title.localeCompare(b.title, 'pt-BR'));
  }
  const mdCursoCatalogo = id => mdCursos().find(c => c.id === id) || null;
  async function mdCarregarCatalogo(forcar) {
    if (!user) return;
    if (mdDados.catalogo.status === 'loading') return;
    if (!forcar && ['ok', 'sem-servidor'].includes(mdDados.catalogo.status)) return;
    mdDados.catalogo.status = 'loading';
    try {
      let d;
      try { d = await api('/api/content/catalog'); }
      catch (e1) {
        if (e1.status !== 404) throw e1;
        try { d = await api('/api/content/courses'); }
        catch (e2) { if (e2.status !== 404) throw e2; d = await api('/api/catalog'); }
      }
      const bruto = d.courses || d.cursos || d.items ||
        (d.catalog && (d.catalog.courses || d.catalog.cursos)) || d.catalog;
      const doServidor = lista(bruto).map(mdNormCurso).filter(Boolean);
      const porId = new Map(mdCatalogoLocal().map(c => [c.id, c]));
      doServidor.forEach(c => porId.set(c.id, { ...porId.get(c.id), ...c }));
      mdDados.catalogo = { status: 'ok', cursos: [...porId.values()], erro: null };
    } catch (e) {
      mdDados.catalogo = e.status === 404
        ? { status: 'sem-servidor', cursos: null, erro: null }
        : { status: 'erro', cursos: null, erro: e.message || 'Não consegui carregar o catálogo agora.' };
    }
    if (['explorar', 'inicio', 'curso'].includes(view)) render();
  }
  async function mdCarregarCurso(id, forcar) {
    const atual = mdDados.cursos[id];
    if (atual && (atual.status === 'loading' || (!forcar && atual.status !== 'erro'))) return;
    mdDados.cursos[id] = { status: 'loading' };
    try {
      const d = await api('/api/content/courses/' + encodeURIComponent(id));
      const curso = mdNormCurso(d.course || d.curso || d);
      if (!curso) throw new Error('O servidor respondeu sem o curso.');
      mdDados.cursos[id] = { status: 'ok', curso };
      const feitasServidor = lista(curso.progress && (curso.progress.lessonsDone || curso.progress.aulasFeitas));
      if (feitasServidor.length) {
        curso.modules.forEach((m, mi) => m.lessons.forEach((a, ai) => {
          if (feitasServidor.includes(a.id)) state.progress['aula:' + id + ':' + mi + ':' + ai] = 'done';
        }));
        saveState();
      }
      if (curso.modality && curso.modality.current && MOD[curso.modality.current] && !mdEscolha(id)) {
        mdPref.porCurso[id] = { modalidade: curso.modality.current, combinadas: lista(curso.modality.combined), escolhidaEm: Date.now() };
        mdSalvar();
      }
    } catch (e) {
      mdDados.cursos[id] = e.status === 404 ? { status: 'sem-servidor' } : { status: 'erro', erro: e.message };
    }
    if (view === 'curso' && param === id) render();
  }
  function mdNormAula(bruto, curso, mi, ai) {
    const a = (bruto && (bruto.lesson || bruto.aula)) || bruto || {};
    /* schema canônico do servidor (src/content/builder.js) + aliases */
    const teoria = a.theory || a.teoria || {};
    const secoesBrutas = lista(teoria.sections || teoria.secoes || a.sections || a.secoes || a.content || a.conteudo);
    const secoes = secoesBrutas.map(s =>
      typeof s === 'string' ? { heading: '', body: s }
        : { heading: s.heading || s.titulo || s.title || '',
            body: lista(s.paragraphs || s.paragrafos).join('\n\n') || s.body || s.texto || s.text || s.conteudo || '' }
    ).filter(s => s.body || s.heading);
    if (!secoes.length && typeof (a.body || a.texto) === 'string') secoes.push({ heading: '', body: a.body || a.texto });
    if (a.everydayApplication || a.cotidiano)
      secoes.push({ heading: 'Na vida real', body: a.everydayApplication || a.cotidiano });
    const dg = a.diagram || a.diagrama || null;
    const demo = a.demonstration || a.demonstracao || null;
    const erros = lista(a.commonErrors || a.commonMistakes || a.errosComuns || a.erros).map(e =>
      typeof e === 'string' ? e : (e.error || e.erro || '') + (e.correction || e.correcao ? ' → ' + (e.correction || e.correcao) : '')
    ).filter(Boolean);
    return {
      id: String(a.id || a.lessonId || (mi + '-' + ai)),
      title: txt(a) || 'Aula', moduleTitle: a.moduleTitle || a.modulo || '',
      minutes: Number(a.minutes || a.minutos) || null,
      objectives: lista(a.objectives || a.objetivos).map(txt).filter(Boolean)
        .concat(a.objective || a.objetivo ? [a.objective || a.objetivo] : []),
      sections: secoes,
      examples: lista(a.examples || a.exemplos).map(x => typeof x === 'string' ? x
        : ((x.title || x.titulo) ? (x.title || x.titulo) + ': ' : '') + (x.body || x.texto || x.text || txt(x))).filter(Boolean),
      diagram: dg ? { title: dg.title || dg.titulo || 'Diagrama da aula',
        nodes: lista(dg.nodes || dg.nos || dg.etapas).map((n, i) => typeof n === 'string'
          ? { id: String(i), label: n, detail: '' }
          : { id: String(n.id || i), label: txt(n) || ('Etapa ' + (i + 1)), detail: n.detail || n.detalhe || n.descricao || '' }),
        edges: lista(dg.edges || dg.ligacoes).map(e => ({ from: String(e.from || e.de || ''), to: String(e.to || e.para || ''), label: e.label || e.rotulo || '' })) } : null,
      commonMistakes: erros,
      glossary: lista(a.glossary || a.glossario || a.concepts || a.conceitos)
        .map(g => ({ term: g.term || g.termo || '', definition: g.definition || g.definicao || '' })).filter(g => g.term),
      exercises: lista(a.exercises || a.exercicios).map((e, i) => ({
        id: String(e.id || ('ex' + i)),
        type: /multipla/.test(e.type || e.tipo || '') ? 'multipla'
          : (e.type || e.tipo || (lista(e.options || e.opcoes).length ? 'multipla' : 'texto')),
        prompt: e.prompt || e.pergunta || e.enunciado || txt(e), options: lista(e.options || e.opcoes).map(txt),
        hint: e.hint || e.dica || '', answer: e.answer != null ? e.answer : (e.gabarito != null ? e.gabarito : undefined),
        explanation: e.explanation || e.explicacao || '',
      })).filter(e => e.prompt),
      summary: a.summary || a.resumo || '',
      references: lista(a.references || a.referencias || a.fontes).map(r =>
        typeof r === 'string' ? { title: r, url: '' }
          : { title: txt(r) + (r.author ? ' — ' + r.author : '') + (r.license ? ' (' + r.license + ')' : ''), url: r.url || r.link || '' }).filter(r => r.title),
      project: (a.project || a.projeto || demo) ? {
        title: txt(a.project || a.projeto) || (demo && demo.title) || 'Projeto desta aula',
        steps: lista((a.project || a.projeto || {}).steps || (a.project || a.projeto || {}).etapas || (demo && demo.steps)).map(txt).filter(Boolean),
        checklist: lista((a.project || a.projeto || {}).checklist || (a.project || a.projeto || {}).conferencia).map(txt).filter(Boolean) } : null,
      analogy: a.analogy || a.analogia || '', simpleVersion: a.simpleVersion || a.versaoSimples || '',
      deepVersion: a.deepVersion || a.aprofundamento || '',
      audioText: a.audioText || a.textoAudio || '', transcript: a.transcript || a.transcricao || '',
      cursoTitulo: curso ? curso.title : '',
    };
  }
  async function mdCarregarAula(cursoId, lessonId, mi, ai, forcar) {
    const chave = cursoId + '|' + mi + '|' + ai;
    const atual = mdDados.aulas[chave];
    if (atual && (atual.status === 'loading' || (!forcar && atual.status !== 'erro'))) return;
    mdDados.aulas[chave] = { status: 'loading' };
    try {
      const d = await api('/api/content/courses/' + encodeURIComponent(cursoId) + '/lessons/' + encodeURIComponent(lessonId));
      const aula = mdNormAula(d, mdCursoCatalogo(cursoId), mi, ai);
      if (!aula.sections.length && !aula.exercises.length) throw new Error('O servidor respondeu sem conteúdo desta aula.');
      mdDados.aulas[chave] = { status: 'ok', aula };
    } catch (e) {
      mdDados.aulas[chave] = e.status === 404 ? { status: 'sem-servidor' } : { status: 'erro', erro: e.message };
    }
    if (view === 'aula' && param === chave) render();
  }
  /* aula de curso criado com a AXIA: conteúdo real do plano salvo */
  function mdAulaDoPlano(curso, mi, ai) {
    const modulo = curso.plano.modulos[mi]; if (!modulo) return null;
    const a = modulo.aulas[ai]; if (!a) return null;
    return mdNormAula({
      id: mi + '-' + ai, title: a.titulo, moduleTitle: modulo.titulo,
      objectives: a.objetivo ? [a.objetivo] : [],
      sections: a.conteudo ? [{ heading: '', body: a.conteudo }] : [],
      exercises: a.exercicio ? [{ id: 'ex-plano', type: 'texto', prompt: a.exercicio }] : [],
      project: curso.plano.projeto ? { title: 'Projeto do curso', steps: [curso.plano.projeto] } : null,
    }, curso, mi, ai);
  }

  /* ---------- capas/personalidade por área ---------- */
  const MD_AREAS = [
    [/intelig|ia\b|prompt/, 'faisca', 'md-capa-violeta'], [/program|tecnolog|celular|planilha|site/, 'codigo', 'md-capa-azul'],
    [/design|cria/, 'camadas', 'md-capa-rosa'], [/marketing|rede|venda/, 'grafico', 'md-capa-laranja'],
    [/finan|dinheiro|banco/, 'alvo', 'md-capa-verde'], [/psicolog|saúde|saude|beleza|sobrancelha|cílio|maquiagem/, 'coracao', 'md-capa-rosa'],
    [/histór|histor/, 'livro', 'md-capa-terra'], [/matem|enem|concurso/, 'grafico', 'md-capa-azul'],
    [/portugu|idioma|ingl|espanhol|escrita|estudo|escolar|redação/, 'livro', 'md-capa-violeta'],
    [/arte|desenho|música|violão/, 'estrela', 'md-capa-rosa'], [/gastronom|culin|cozinha|confeitaria/, 'casa', 'md-capa-laranja'],
    [/fotograf|vídeo|video/, 'imagem', 'md-capa-azul'], [/game|jogo|mobile legends/, 'play', 'md-capa-violeta'],
    [/stream|live/, 'som', 'md-capa-rosa'], [/cotidiano|vida|documento|casa/, 'casa', 'md-capa-verde'],
    [/profiss/, 'ferramentas', 'md-capa-terra'],
  ];
  function mdCapa(curso) {
    const alvo = ((curso.area || '') + ' ' + (curso.title || '')).toLowerCase();
    const achou = MD_AREAS.find(([re]) => re.test(alvo));
    const ic = (curso.cover && curso.cover.icon) || (achou && achou[1]) || 'faisca';
    const cls = (curso.cover && curso.cover.accent) || (achou && achou[2]) || 'md-capa-violeta';
    return { icone: ICONES[ic] ? ic : 'faisca', cls: /^md-capa-[a-z]+$/.test(cls) ? cls : 'md-capa-violeta' };
  }
  const mdSeloStatus = c => c.status === 'publicado'
    ? '<span class="md-selo md-selo-ok">' + icone('check') + ' Conteúdo real disponível</span>'
    : c.status === 'rascunho'
      ? '<span class="md-selo md-selo-rascunho">' + icone('lapis') + ' Rascunho</span>'
      : '<span class="md-selo md-selo-dev">' + icone('ferramentas') + ' Em desenvolvimento</span>';
  function mdCartaoCurso(c) {
    const capa = mdCapa(c);
    const salvo = state.saved.includes('curso:' + c.id);
    const escolha = mdEscolha(c.id);
    return '<article class="cartao md-cartao">' +
      '<div class="md-capa ' + capa.cls + '" aria-hidden="true">' + icone(capa.icone) +
      '<span class="md-capa-area">' + esc(c.area) + '</span></div>' +
      '<div class="cartao-topo"><span class="area">' + esc(ETAPA_ROTULOS[c.etapa || 7] || '') + ' · ' + esc(c.level) + '</span><span class="selo">GRÁTIS</span></div>' +
      '<h3>' + esc(c.title) + '</h3><p>' + esc(c.desc) + '</p>' + mdSeloStatus(c) +
       '<div class="rodape"><span>' + (c.lessons ? c.lessons + ' aulas' : 'aulas em preparação') + (c.formatoRotulo ? ' · ' + esc(c.formatoRotulo) : '') + (c.workloadHours ? ' · ' + c.workloadHours + 'h' : '') + '</span>' +
      (escolha ? '<span class="ponto"></span><span>' + esc(MOD[escolha.modalidade].nome) + '</span>' : '') + '</div>' +
      '<div class="acoes"><button type="button" class="btn" data-course="' + esc(c.id) + '">' +
      (c.status === 'publicado' ? (escolha ? 'Continuar' : 'Começar grátis') : 'Ver o curso') + '</button>' +
      '<button type="button" class="btn secundario" data-save="curso:' + esc(c.id) + '" aria-pressed="' + salvo + '">' + (salvo ? 'Salvo' : 'Salvar') + '</button></div></article>';
  }

  /* ---------- Explorar: catálogo completo e honesto ---------- */
  const mdExplorarOriginal = views.explorar;
  views.explorar = function () {
    mdCarregarCatalogo();
    const cursos = mdCursos();
    const areas = ['Todas', ...new Set(cursos.map(c => c.area))];
    const niveis = ['Todos', ...new Set(cursos.map(c => c.level))];
    const etapas = ['Todas', ...new Set(cursos.map(c => String(c.etapa || 7)))].sort((a,b)=>a==='Todas'?-1:b==='Todas'?1:+a-+b);
    const f = mdDados.filtro;
    const filtrados = cursos.filter(c =>
      (f.area === 'Todas' || c.area === f.area) && (f.nivel === 'Todos' || c.level === f.nivel) && (f.etapa === 'Todas' || String(c.etapa || 7) === f.etapa) &&
      (c.title + ' ' + c.desc + ' ' + c.area + ' ' + c.level + ' ' + (ETAPA_ROTULOS[c.etapa || 7] || '')).toLowerCase().includes(f.q.toLowerCase()));
    const publicados = filtrados.filter(c => c.status === 'publicado');
    const carregando = mdDados.catalogo.status === 'loading' || mdDados.catalogo.status === 'idle';
    return pageHead('Explorar · tudo gratuito', 'Descobre seu <em>próximo assunto</em>',
      'Cursos de várias áreas e níveis, cada um no seu jeito de aprender. Curso com conteúdo real ganha destaque; o que ainda está sendo construído aparece marcado, sem fingir que está pronto.') +
    ((state.myCourses || []).length ? '<section><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Criados pra você</span><h2>Meus cursos</h2></div></div>' +
      '<div class="grade">' + state.myCourses.map(courseCard).join('') + '</div></section>' : '') +
    (mdDados.catalogo.status === 'erro'
      ? '<div class="aviso erro" role="alert">' + icone('sincronizar') + ' <strong>Não consegui carregar o catálogo do servidor.</strong> ' + esc(mdDados.catalogo.erro || '') +
        ' Mostro abaixo os cursos planejados, marcados como em desenvolvimento. <div class="acoes"><button type="button" class="btn secundario" data-md-retry-catalogo>Tentar de novo</button></div></div>' : '') +
    (mdDados.catalogo.status === 'sem-servidor'
      ? '<div class="aviso info">' + icone('ferramentas') + ' O banco de conteúdo ainda não respondeu neste servidor: nenhum curso é mostrado como pronto sem conteúdo real confirmado. Os cursos abaixo estão <strong>em desenvolvimento</strong> — e você já pode pedir qualquer assunto pra AXIA na tela inicial.</div>' : '') +
    '<div class="aviso info">' + icone('livro') + ' <strong>De onde vem o conteúdo?</strong> Fontes, autoria, licença e como a curadoria aprova cada aula estão abertos pra você conferir. <button type="button" class="link-seta" data-nav="fontes">Ver fontes e curadoria ' + icone('seta') + '</button></div>' +
    '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Prontos pra estudar</span><h2>Com conteúdo real</h2></div></div>' +
    (carregando
      ? '<div class="grade" aria-busy="true" aria-label="Carregando cursos"><div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div></div>'
      : publicados.length
        ? '<div class="grade">' + publicados.map(mdCartaoCurso).join('') + '</div>'
        : vazioHtml('livro', 'Nenhum curso publicado ainda', 'Assim que um curso tiver aulas reais completas, ele aparece aqui em destaque. Enquanto isso, escolhe um em desenvolvimento pra acompanhar ou pede um assunto pra AXIA.')) +
    '</section>' +
    '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Catálogo completo</span><h2>Todas as áreas e níveis</h2></div></div>' +
    '<div class="md-filtros"><label class="sr" for="mdBusca">Buscar curso</label>' +
    '<input class="busca" id="mdBusca" type="search" placeholder="Buscar curso… ex.: IA, sobrancelha, história" value="' + esc(f.q) + '">' +
    '<label class="sr" for="mdNivel">Nível</label><select id="mdNivel" class="md-select">' +
    niveis.map(n => '<option value="' + esc(n) + '"' + (f.nivel === n ? ' selected' : '') + '>' + (n === 'Todos' ? 'Todos os níveis' : esc(n)) + '</option>').join('') + '</select></div>' +
    '<div class="filtros" role="group" aria-label="Filtrar por etapa">' +
    etapas.map(e => '<button type="button" data-md-etapa="' + esc(e) + '" class="' + (f.etapa === e ? 'ativo' : '') + '" aria-pressed="' + (f.etapa === e) + '">' + (e === 'Todas' ? 'Todas as etapas' : esc(ETAPA_ROTULOS[e] || e)) + '</button>').join('') + '</div>' +
    '<div class="filtros" role="group" aria-label="Filtrar por área">' +
    areas.map(a => '<button type="button" data-md-area="' + esc(a) + '" class="' + (f.area === a ? 'ativo' : '') + '" aria-pressed="' + (f.area === a) + '">' + esc(a) + '</button>').join('') + '</div>' +
    '<p class="sub" role="status">' + filtrados.length + ' curso(s) encontrado(s)' + (f.area !== 'Todas' ? ' em ' + esc(f.area) : '') + (f.nivel !== 'Todos' ? ' · nível ' + esc(f.nivel) : '') + '.</p>' +
    (filtrados.length
      ? '<div class="grade" id="mdGradeCursos">' + filtrados.map(mdCartaoCurso).join('') + '</div>'
      : vazioHtml('bussola', 'Nada com esse filtro ainda', 'Limpa a busca ou pergunta na tela inicial que a AXIA cria esse curso pra você.', '<button type="button" class="btn" data-md-limpar-filtro>Limpar filtros</button>')) +
    '</section>' +
    '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Vida real</span><h2>Mãe, como faz?</h2></div>' +
    '<button type="button" class="link-seta" data-nav="vida">Todos os guias ' + icone('seta') + '</button></div>' +
    '<div class="trilho">' + C.guides.slice(0, 8).map(guideCard).join('') + '</div></section>' + footer();
  };

  /* ---------- prévia do mesmo conteúdo em cada modalidade ---------- */
  function mdAmostra(curso, aula) {
    const texto = (aula && aula.sections[0] && aula.sections[0].body) || curso.desc || '';
    return { titulo: (aula && aula.title) || curso.title, texto: corta(texto.replace(/\s+/g, ' '), 220),
      objetivo: (aula && aula.objectives[0]) || curso.objectives[0] || 'Entender a ideia central e conseguir usar.' };
  }
  function mdPrevia(modalidade, amostra) {
    const t = esc(amostra.texto), tit = esc(amostra.titulo);
    if (modalidade === 'dinamico') return '<div class="md-previa"><span class="md-passo-mini">1 · Ideia</span><span class="md-seta-mini" aria-hidden="true">→</span><span class="md-passo-mini">2 · Exemplo</span><span class="md-seta-mini" aria-hidden="true">→</span><span class="md-passo-mini">3 · Desafio</span><p><strong>' + tit + '</strong> em passos curtos, com diagrama e pergunta no fim de cada um.</p></div>';
    if (modalidade === 'leitura') return '<div class="md-previa md-previa-texto"><h4>' + tit + '</h4><p>' + t + '</p><p class="sub">+ glossário, marca-texto, anotações e referências.</p></div>';
    if (modalidade === 'fazendo') return '<div class="md-previa"><p><strong>Você constrói:</strong> um resultado de “' + tit + '”.</p><ul class="md-check-mini"><li>Etapa 1 · preparar</li><li>Etapa 2 · fazer</li><li>Etapa 3 · enviar print e receber feedback</li></ul></div>';
    if (modalidade === 'professora') return '<div class="md-previa"><div class="msg axia">Vamos por “' + tit + '” juntas? Primeiro me diz: o que você já imagina sobre isso? Eu guio a partir da sua tentativa.</div></div>';
    if (modalidade === 'audio') return '<div class="md-previa"><p>' + icone('som') + ' <strong>Ouvir “' + tit + '”</strong> · velocidade ajustável, pausar e continuar.</p><p class="sub">Transcrição: “' + t + '”</p></div>';
    if (modalidade === 'imersao') return '<div class="md-previa"><p>' + icone('calendario') + ' “' + tit + '” entra no <strong>Meus Estudos</strong>: disciplina, horário, materiais e revisão espaçada.</p></div>';
    return '<div class="md-previa"><p>Combine do seu jeito, por exemplo:</p><span class="md-passo-mini">Leitura</span> <span class="md-passo-mini">+ Áudio</span> <span class="md-passo-mini">+ Fazendo</span><p class="sub">A mesma aula, com os reforços que você escolher.</p></div>';
  }
  function mdRecomendacao(cursoId) {
    const escolha = mdEscolha(cursoId);
    if (mdDados.recomendacaoRecusada[cursoId]) return null;
    const tentativas = Object.entries(mdPref.aulas)
      .filter(([k]) => k.startsWith(cursoId + '|')).reduce((n, [, r]) => n + (r.tentativas || 0), 0);
    const erradas = Object.entries(mdPref.aulas)
      .filter(([k]) => k.startsWith(cursoId + '|'))
      .reduce((n, [, r]) => n + Object.values(r.resultados || {}).filter(x => x && x.correct === false).length, 0);
    let alvo = null, motivo = '';
    if (erradas >= 2 && (!escolha || escolha.modalidade !== 'professora')) { alvo = 'professora'; motivo = 'você travou em alguns exercícios — conversar com a AXIA guiando pode destravar sem entregar a resposta'; }
    else if (!escolha && state.prefs.mode === 'ouvir') { alvo = 'audio'; motivo = 'você costuma preferir ouvir'; }
    else if (!escolha && state.prefs.mode === 'ler') { alvo = 'leitura'; motivo = 'você costuma preferir ler com calma'; }
    else if (!escolha && state.prefs.mode === 'conversar') { alvo = 'professora'; motivo = 'você costuma preferir conversar'; }
    else if (!escolha && state.prefs.mode === 'praticar') { alvo = 'fazendo'; motivo = 'você costuma preferir praticar fazendo'; }
    else if (tentativas >= 3 && escolha && escolha.modalidade === 'leitura') { alvo = 'dinamico'; motivo = 'depois de ler, passos curtos com desafio fixam melhor'; }
    return alvo && MOD[alvo] ? { modalidade: alvo, motivo } : null;
  }
  function mdEscolhaHtml(curso, aula, obrigatoria) {
    const amostra = mdAmostra(curso, aula);
    const escolha = mdEscolha(curso.id);
    const rec = mdRecomendacao(curso.id);
    return '<section class="secao md-escolha" aria-labelledby="mdEscolhaTitulo">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> ' + esc(curso.title) + '</span>' +
      '<h2 id="mdEscolhaTitulo">Como você prefere aprender?</h2></div></div>' +
      '<p class="sub">A prévia usa o mesmo conteúdo — “' + esc(amostra.titulo) + '” — em cada jeito. A modalidade muda como a aula ensina, e você pode trocar a qualquer momento, inclusive no meio da aula, sem perder progresso.</p>' +
      (rec ? '<div class="aviso info md-recomendacao" role="status">' + icone('faisca') +
        ' <span><strong>Sugestão da AXIA:</strong> ' + esc(MOD[rec.modalidade].nome) + ', porque ' + esc(rec.motivo) + '. Você decide.</span>' +
        '<span class="acoes"><button type="button" class="btn secundario" data-md-escolher="' + rec.modalidade + '" data-md-curso="' + esc(curso.id) + '">Aceitar sugestão</button>' +
        '<button type="button" class="btn secundario" data-md-recusar-rec="' + esc(curso.id) + '">Agora não</button></span></div>' : '') +
      '<div class="md-grade-modalidades" role="radiogroup" aria-label="Modalidade de aprendizagem">' +
      MODALIDADES.map(m => '<article class="md-modalidade' + (escolha && escolha.modalidade === m.id ? ' ativa' : '') + '">' +
        '<h3>' + icone(m.icone) + ' ' + esc(m.nome) + '</h3><p>' + esc(m.resumo) + '</p>' +
        mdPrevia(m.id, amostra) +
        (m.id === 'personalizado'
          ? '<fieldset class="md-combinar"><legend>Combinar com (opcional)</legend>' +
            MODALIDADES.filter(x => x.id !== 'personalizado').map(x =>
              '<label><input type="checkbox" data-md-combinada value="' + x.id + '"' +
              (escolha && escolha.combinadas.includes(x.id) ? ' checked' : '') + '> ' + esc(x.nome) + '</label>').join('') + '</fieldset>'
          : '') +
        '<button type="button" class="btn' + (escolha && escolha.modalidade === m.id ? ' secundario' : '') + '" role="radio" aria-checked="' + !!(escolha && escolha.modalidade === m.id) + '" data-md-escolher="' + m.id + '" data-md-curso="' + esc(curso.id) + '">' +
        (escolha && escolha.modalidade === m.id ? 'Modalidade atual' : 'Aprender assim') + '</button></article>').join('') +
      '</div>' +
      (obrigatoria && !escolha ? '<p class="sub">Escolhe um jeito pra começar — dá pra trocar depois, quantas vezes quiser.</p>' : '') +
      '</section>';
  }

  /* ---------- tela do curso ---------- */
  function mdProgressoCurso(curso) {
    const feitas = Object.keys(state.progress || {}).filter(k => k.startsWith('aula:' + curso.id + ':') && state.progress[k] === 'done').length;
    const total = curso.modules.length ? curso.modules.reduce((n, m) => n + m.lessons.length, 0) : (curso.lessons || 0);
    return { feitas, total, pct: total ? Math.min(100, Math.round(feitas / total * 100)) : 0 };
  }
  function mdCabecaCurso(curso) {
    const capa = mdCapa(curso);
    const prog = mdProgressoCurso(curso);
    const cert = certificadoDe(curso.id);
    return '<button type="button" class="link-seta" data-nav="explorar">' + icone('voltar') + ' Explorar</button>' +
    '<header class="curso-cabeca"><div>' +
    '<div class="md-capa md-capa-grande ' + capa.cls + '" aria-hidden="true">' + icone(capa.icone) + '<span class="md-capa-area">' + esc(curso.area) + '</span></div>' +
    '<span class="eyebrow"><i></i> ' + esc(curso.area) + ' · curso livre</span><h1>' + esc(curso.title) + '</h1>' +
    '<p class="sub" style="font-size:1.08rem;max-width:62ch">' + esc(curso.desc) + '</p>' +
    '<div class="meta-linha"><span>' + icone('livro') + ' ' + (prog.total ? prog.total + ' aulas' : 'aulas em preparação') + '</span>' +
    '<span>' + icone('grafico') + ' ' + esc(curso.level) + '</span><span>' + icone('check') + ' Grátis, sem pagamento</span>' +
    (cert ? '<span>' + icone('premio') + ' Certificado demonstrado · ' + cert.score + '/100</span>' : '') + '</div>' +
    mdSeloStatus(curso) +
    (curso.formatoRotulo ? '<p class="sub"><strong>' + esc(curso.formatoRotulo) + '</strong>' + (curso.workloadHours ? ' · ' + curso.workloadHours + 'h de carga' : '') + (curso.validacao ? ' · curso completo em validação da qualidade' : '') + '</p>' : '') +
    (curso.syllabus ? '<h3 class="md-objetivos-titulo">Ementa</h3><p class="sub">' + esc(curso.syllabus) + '</p>' : '') +
    (curso.prerequisites && curso.prerequisites.length ? '<p class="sub"><strong>Pré-requisitos:</strong> ' + esc(curso.prerequisites.join('; ')) + '</p>' : '') +
    (curso.objectives.length ? '<h3 class="md-objetivos-titulo">Você vai conseguir</h3><ul class="md-objetivos">' +
      curso.objectives.map(o => '<li>' + icone('check') + ' ' + esc(o) + '</li>').join('') + '</ul>' : '') +
    '<div class="acoes"><button type="button" class="btn secundario grande" data-save="curso:' + esc(curso.id) + '" aria-pressed="' + state.saved.includes('curso:' + curso.id) + '">' +
    (state.saved.includes('curso:' + curso.id) ? 'Salvo' : 'Salvar curso') + '</button>' +
    '<button type="button" class="btn secundario grande" data-p2-nav="fazendo">' + icone('ferramentas') + ' Aprender Fazendo</button>' +
    '<button type="button" class="btn secundario grande" data-p2-nav="trilhas">Trilhas</button></div></div>' +
    '<div class="progresso-linha" style="min-width:min(320px,100%)"><div class="anel" style="--pct:' + prog.pct + '"><div><div><strong>' + prog.pct + '%</strong><br><small>DO CURSO</small></div></div></div>' +
    '<div><h3>' + prog.feitas + ' de ' + prog.total + ' aulas</h3><p class="sub">Certificado só depois de demonstrar que aprendeu.</p></div></div></header>' +
    mdIlustradasCursoHtml(curso);
  }
  const mdCursoOriginal = views.curso;
  views.curso = function (id) {
    const meu = meuCurso(id);
    if (meu) {
      /* curso criado com a AXIA: escolha de modalidade antes das aulas */
      const curso = { id: meu.id, title: meu.title, desc: meu.desc, area: meu.area || 'Meu curso',
        level: meu.level || '', status: 'publicado', lessons: meu.lessons, objectives: [], modules: [] };
      const primeira = meu.plano.modulos[0] ? mdAulaDoPlano(meu, 0, 0) : null;
      if (!mdEscolha(id)) return mdCabecaCurso(curso) + mdEscolhaHtml(curso, primeira, true) + footer();
      return mdBarraModalidade(curso) + mdCursoOriginal(id);
    }
    const base = mdCursoCatalogo(id) || cursoCatalogo(id);
    if (!base) return mdCursoOriginal(id);
    mdCarregarCatalogo();
    const detalhe = mdDados.cursos[id];
    const catalogoOk = mdDados.catalogo.status === 'ok';
    const publicadoCatalogo = base.status === 'publicado';
    if (publicadoCatalogo && !detalhe) mdCarregarCurso(id);
    const curso = (detalhe && detalhe.curso) ? { ...base, ...detalhe.curso } : { ...base, modules: base.modules || [], objectives: base.objectives || [] };
    let corpo = '';
    if (detalhe && detalhe.status === 'loading') {
      corpo = '<section class="secao" aria-busy="true" aria-label="Carregando o curso"><div class="esqueleto"></div><div class="esqueleto" style="margin-top:12px"></div><p class="sub">Carregando módulos e aulas reais…</p></section>';
    } else if (detalhe && detalhe.status === 'erro') {
      corpo = '<div class="aviso erro" role="alert">' + icone('sincronizar') + ' <strong>Não consegui carregar este curso.</strong> ' + esc(detalhe.erro || '') +
        '<div class="acoes"><button type="button" class="btn" data-md-retry-curso="' + esc(id) + '">Tentar de novo</button></div></div>';
    } else if (curso.status !== 'publicado' || !curso.modules.length) {
      corpo = '<section class="secao">' + vazioHtml('ferramentas',
        curso.status === 'rascunho' ? 'Este curso ainda é um rascunho' : 'Este curso está em desenvolvimento',
        'Ainda não há aulas reais completas aqui — e a gente não finge que há. Salva o curso pra acompanhar, ou pede esse assunto pra AXIA agora: ela monta um plano seu, no seu jeito, enquanto o curso oficial não fica pronto.',
        '<div class="acoes"><button type="button" class="btn grande" data-md-pedir-axia="' + esc(curso.title) + '">' + icone('faisca') + ' Pedir pra AXIA montar pra mim</button></div>') + '</section>' +
        mdEscolhaHtml(curso, null, false);
    } else if (!mdEscolha(id)) {
      const primeiraRef = curso.modules[0] && curso.modules[0].lessons[0];
      corpo = mdEscolhaHtml(curso, primeiraRef ? { title: primeiraRef.title, sections: [{ body: curso.desc }], objectives: primeiraRef.objectives } : null, true);
    } else {
      corpo = mdBarraModalidade(curso) +
      '<section class="secao" style="margin-top:30px"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Módulos e aulas</span><h2>Seu caminho</h2></div></div>' +
      curso.modules.map((m, mi) => '<article class="modulo"><h3><span class="mod-num">' + String(mi + 1).padStart(2, '0') + '</span> ' + esc(m.title) + '</h3>' +
        (m.description ? '<p>' + esc(m.description) + '</p>' : '') + '<div>' +
        m.lessons.map((a, ai) => {
          const feita = state.progress['aula:' + id + ':' + mi + ':' + ai] === 'done';
          return '<button type="button" class="aula-linha ' + (feita ? 'feita' : '') + '" data-aula="' + esc(id) + '|' + mi + '|' + ai + '">' +
            '<span class="aula-icone">' + icone(feita ? 'check' : 'play') + '</span>' +
            '<span><b>' + esc(a.title) + '</b><small>' + (a.minutes ? a.minutes + ' min · ' : '') + esc(MOD[mdEscolha(id).modalidade].nome) + (feita ? ' · feita' : '') + '</small></span>' +
            icone('seta', 'seta') + '</button>';
        }).join('') + '</div></article>').join('') + '</section>' +
      (id === 'lingua-portuguesa'
        ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Prática com teu texto</span>' +
          '<h2>Enviar meu texto pra análise</h2></div></div>' +
          '<p class="sub">Cola um texto teu e recebe análise individual dos padrões de escrita, com o motivo de cada correção e respeito ao teu estilo. Sem IA: análise por regras e rubrica; a AXIA complementa na bolha quando estiver ligada.</p>' +
          '<form data-md-texto-analise><label class="sr" for="mdTextoProprio">Teu texto</label>' +
          '<textarea id="mdTextoProprio" rows="7" placeholder="Escreve ou cola aqui um texto teu…"></textarea>' +
          '<div class="acoes"><button type="submit" class="btn grande">' + icone('lapis') + ' Analisar meu texto</button>' +
          '<span class="sub" data-md-texto-status role="status"></span></div>' +
          '<div data-md-texto-resultado></div></form></section>'
        : '') +
      '<section class="secao"><div class="aviso info">' + icone('cadeado') +
      ' <strong>Certificado só com aprendizagem demonstrada.</strong> Nada de certificado só por abrir telas: no fim tem avaliação e desafio, com a AXIA guiando sem dar resposta pronta.</div></section>';
    }
    return mdCabecaCurso(curso) + corpo + footer();
  };
  function mdBarraModalidade(curso) {
    const escolha = mdEscolha(curso.id);
    if (!escolha) return '';
    const rec = mdRecomendacao(curso.id);
    return '<div class="md-barra" role="region" aria-label="Sua modalidade neste curso">' +
      '<span>' + icone(MOD[escolha.modalidade].icone) + ' <strong>' + esc(MOD[escolha.modalidade].nome) + '</strong>' +
      (escolha.combinadas.length ? ' <span class="sub">+ ' + escolha.combinadas.map(x => esc(MOD[x].nome)).join(' + ') + '</span>' : '') + '</span>' +
      '<button type="button" class="btn secundario" data-md-trocar="' + esc(curso.id) + '">Trocar modalidade</button>' +
      (rec ? '<span class="md-barra-rec">' + icone('faisca') + ' AXIA sugere ' + esc(MOD[rec.modalidade].nome) + ' (' + esc(rec.motivo) + ').' +
        ' <button type="button" class="link-seta" data-md-escolher="' + rec.modalidade + '" data-md-curso="' + esc(curso.id) + '">Aceitar</button>' +
        ' <button type="button" class="link-seta" data-md-recusar-rec="' + esc(curso.id) + '">Recusar</button></span>' : '') +
      '</div><div data-md-trocar-area></div>';
  }

  /* Explicações ilustradas contextuais: dentro do curso/aula, por vontade
     da pessoa (mesmo já compreendendo) — sem seção separada no menu. */
  function mdIlustradasCursoHtml(curso) {
    if (!window.AXJ_ILUSTRADAS) return '';
    return window.AXJ_ILUSTRADAS.opcoes({
      contexto: 'curso',
      titulo: curso.title,
      texto: [curso.area, curso.desc, lista(curso.objectives).join('. ')].filter(Boolean).join(' '),
      labels: lista(curso.objectives).map(o => corta(o, 26)),
      passos: lista(curso.modules).map(m => m.title),
    }, ['exemplo', 'desenhos', 'passo-a-passo']);
  }
  function mdIlustradasAulaHtml(aula, curso) {
    if (!window.AXJ_ILUSTRADAS) return '';
    const passos = (aula.project && lista(aula.project.steps).length) ? aula.project.steps
      : (aula.diagram && lista(aula.diagram.nodes).length)
        ? aula.diagram.nodes.map(n => [n.label, n.detail].filter(Boolean).join(' — '))
        : lista(aula.sections).map(s => [s.heading, corta(String(s.body || '').replace(/\s+/g, ' '), 140)].filter(Boolean).join(' — '));
    return window.AXJ_ILUSTRADAS.opcoes({
      contexto: 'aula',
      titulo: aula.title,
      texto: [curso && curso.title, aula.title, lista(aula.objectives).join('. '),
        lista(aula.sections).map(s => s.heading).join(' ')].filter(Boolean).join(' '),
      labels: lista(aula.glossary).map(g => g.term).filter(Boolean),
      exemplos: lista(aula.examples),
      passos,
    });
  }

  /* ---------- peças da aula real ---------- */
  function mdDiagramaHtml(aula) {
    const dg = aula.diagram;
    const nos = dg && dg.nodes.length ? dg.nodes
      : aula.sections.map((s, i) => ({ id: String(i), label: s.heading || ('Parte ' + (i + 1)), detail: corta(s.body.replace(/\s+/g, ' '), 90) }));
    if (!nos.length) return '';
    const rotulo = (dg ? dg.title : 'Mapa da aula') + ': ' + nos.map(n => n.label).join(', depois ');
    return '<figure class="md-diagrama"><figcaption><strong>' + esc(dg ? dg.title : 'Mapa da aula') + '</strong></figcaption>' +
      '<div class="md-fluxo" role="img" aria-label="' + esc(rotulo) + '">' +
      nos.map((n, i) => (i ? '<span class="md-fluxo-seta" aria-hidden="true">→</span>' : '') +
        '<span class="md-no"><b>' + esc(n.label) + '</b>' + (n.detail ? '<small>' + esc(n.detail) + '</small>' : '') + '</span>').join('') +
      '</div>' +
      (dg && dg.edges.length ? '<ul class="md-ligacoes">' + dg.edges.map(e => {
        const de = nos.find(n => n.id === e.from), para = nos.find(n => n.id === e.to);
        return '<li>' + esc(de ? de.label : e.from) + ' → ' + esc(para ? para.label : e.to) + (e.label ? ' (' + esc(e.label) + ')' : '') + '</li>';
      }).join('') + '</ul>' : '') + '</figure>';
  }
  function mdErrosHtml(aula) {
    return aula.commonMistakes.length
      ? '<section class="md-bloco md-erros"><h3>' + icone('alvo') + ' Erros comuns (pra não cair neles)</h3><ul>' +
        aula.commonMistakes.map(e => '<li>' + esc(e) + '</li>').join('') + '</ul></section>' : '';
  }
  function mdExemplosHtml(aula) {
    return aula.examples.length
      ? '<section class="md-bloco"><h3>' + icone('estrela') + ' Exemplos</h3>' +
        aula.examples.map(e => '<p>' + formatarTexto(e) + '</p>').join('') + '</section>' : '';
  }
  function mdResumoHtml(aula, chave) {
    if (mdDados.sozinho[chave]) return '';
    return (aula.summary ? '<section class="md-bloco md-resumo"><h3>' + icone('check') + ' Resumo pra guardar</h3><p>' + formatarTexto(aula.summary) + '</p></section>' : '') +
      (aula.references.length ? '<section class="md-bloco"><h3>' + icone('livro') + ' Referências</h3><ul class="md-refs">' +
        aula.references.map(r => '<li>' + (r.url && /^https?:\/\//.test(r.url)
          ? '<a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.title) + '</a>' : esc(r.title)) + '</li>').join('') + '</ul></section>' : '');
  }
  function mdExerciciosHtml(aula, chave) {
    if (!aula.exercises.length) return '';
    const reg = mdRegistro(chave);
    return '<section class="md-bloco md-exercicios" aria-labelledby="mdExTitulo"><h3 id="mdExTitulo">' + icone('alvo') + ' Exercícios — tenta primeiro, dica depois</h3>' +
      '<form data-md-exercicios>' + aula.exercises.map((e, i) => {
        const res = reg.resultados[e.id];
        const resp = reg.respostas[e.id];
        let campo = '';
        if (e.type === 'multipla' || e.options.length) {
          campo = '<div class="md-opcoes" role="radiogroup" aria-label="Opções do exercício ' + (i + 1) + '">' +
            e.options.map((op, oi) => '<label class="md-opcao"><input type="radio" name="md-ex-' + esc(e.id) + '" value="' + oi + '"' +
              (String(resp) === String(oi) ? ' checked' : '') + '> <span>' + esc(op) + '</span></label>').join('') + '</div>';
        } else if (e.type === 'verdadeiro-falso') {
          campo = '<div class="md-opcoes">' + [['true', 'Verdadeiro'], ['false', 'Falso']].map(([v, r]) =>
            '<label class="md-opcao"><input type="radio" name="md-ex-' + esc(e.id) + '" value="' + v + '"' +
            (String(resp) === v ? ' checked' : '') + '> <span>' + r + '</span></label>').join('') + '</div>';
        } else {
          campo = '<label class="sr" for="md-ex-' + esc(e.id) + '">Sua resposta do exercício ' + (i + 1) + '</label>' +
            '<textarea id="md-ex-' + esc(e.id) + '" name="md-ex-' + esc(e.id) + '" rows="3" placeholder="Responde com suas palavras…">' + esc(resp || '') + '</textarea>';
        }
        return '<fieldset class="md-exercicio"><legend><strong>' + (i + 1) + '.</strong> ' + esc(e.prompt) + '</legend>' + campo +
          (e.hint && !mdDados.sozinho[chave] ? '<details class="md-dica"><summary>Preciso de uma dica</summary><p>' + esc(e.hint) + '</p></details>' : '') +
          /* Exemplo ilustrado do conceito do exercício (desenho de apoio, sem entregar a resposta) */
          (!mdDados.sozinho[chave] && window.AXJ_VISUAL ? window.AXJ_VISUAL.botao({ contexto: 'exercicio', chave: 'ex-' + e.id, titulo: aula.title, texto: e.prompt }) : '') +
          (res ? '<p class="md-resultado ' + (res.correct ? 'certo' : 'revisar') + '" role="status">' + icone(res.correct ? 'check' : 'sincronizar') +
            ' ' + esc(res.feedback || (res.correct ? 'Isso aí — acertou.' : 'Ainda não. Revisa a parte da aula e tenta de novo.')) + '</p>' : '') +
          '</fieldset>';
      }).join('') +
      '<div class="acoes"><button type="submit" class="btn grande">' + icone('check') + ' Corrigir meus exercícios</button>' +
      '<span class="sub" data-md-ex-status role="status"></span></div></form></section>';
  }
  function mdTextoAula(aula) {
    if (aula.audioText) return aula.audioText;
    const partes = [aula.title + '.'];
    if (aula.objectives.length) partes.push('Nesta aula você vai: ' + aula.objectives.join('; ') + '.');
    aula.sections.forEach(s => { if (s.heading) partes.push(s.heading + '.'); partes.push(s.body); });
    aula.examples.forEach(e => partes.push('Exemplo. ' + e));
    if (aula.summary) partes.push('Resumo. ' + aula.summary);
    return partes.join('\n\n');
  }
  function mdAudioHtml(aula, chave) {
    const texto = aula.transcript || mdTextoAula(aula);
    const partes = paragrafos(texto);
    const temTts = 'speechSynthesis' in window;
    return '<section class="md-bloco md-audio" aria-labelledby="mdAudioTitulo"><h3 id="mdAudioTitulo">' + icone('som') + ' Ouvir esta aula</h3>' +
      (temTts ? '' : '<div class="aviso info">A narração por voz não está disponível neste aparelho. A transcrição completa está logo abaixo — o conteúdo é o mesmo.</div>') +
      '<div class="md-audio-controles">' +
      '<button type="button" class="btn grande" data-md-audio="tocar"' + (temTts ? '' : ' disabled') + '>' + icone('play') + ' Ouvir</button>' +
      '<button type="button" class="btn secundario grande" data-md-audio="pausar"' + (temTts ? '' : ' disabled') + '>Pausar</button>' +
      '<button type="button" class="btn secundario grande" data-md-audio="continuar"' + (temTts ? '' : ' disabled') + '>Continuar</button>' +
      '<button type="button" class="btn secundario grande" data-md-audio="parar"' + (temTts ? '' : ' disabled') + '>Parar</button>' +
      '<label class="md-velocidade">Velocidade <select data-md-audio-vel aria-label="Velocidade da narração">' +
      [0.75, 1, 1.25, 1.5, 2].map(v => '<option value="' + v + '"' + (Number(mdPref.audioRate) === v ? ' selected' : '') + '>' + String(v).replace('.', ',') + '×</option>').join('') +
      '</select></label></div>' +
      '<p class="sub" data-md-audio-status role="status">' + (temTts ? 'Narração do conteúdo real desta aula, pela voz do aparelho.' : '') + '</p>' +
      '<details class="md-transcricao" open><summary>Transcrição da aula</summary><div>' +
      partes.map((p, i) => '<p data-md-parte="' + i + '">' + formatarTexto(p) + '</p>').join('') + '</div></details></section>';
  }
  function mdFazendoHtml(aula, chave) {
    const reg = mdRegistro(chave);
    const projeto = aula.project || { title: 'Prática desta aula',
      steps: ['Relê o objetivo da aula e decide o que você vai produzir.',
        'Faz a primeira versão, mesmo simples, usando o conteúdo da aula.',
        'Confere contra os erros comuns e ajusta uma coisa de cada vez.',
        'Envia um print, arquivo ou texto do resultado pra receber feedback.'],
      checklist: ['Usei a ideia central da aula', 'Testei/confere o resultado', 'Consigo explicar o que fiz'] };
    return '<section class="md-bloco md-fazendo"><h3>' + icone('ferramentas') + ' ' + esc(projeto.title) + '</h3>' +
      '<ol class="md-etapas">' + projeto.steps.map((s, i) =>
        '<li><label><input type="checkbox" data-md-etapa="' + i + '"' + (reg.etapasFeitas.includes(i) ? ' checked' : '') + '> <span>' + esc(s) + '</span></label></li>').join('') + '</ol>' +
      (projeto.checklist.length ? '<h4>Antes de enviar, confere:</h4><ul class="md-check-mini">' +
        projeto.checklist.map(c => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '') +
      '<form data-md-envio><label for="mdEnvioTexto">Conta o que você fez (ou cola seu resultado)</label>' +
      '<textarea id="mdEnvioTexto" rows="3" placeholder="Ex.: fiz assim, travei nessa parte…"></textarea>' +
      '<label for="mdEnvioArquivo">Print ou arquivo do resultado (opcional)</label>' +
      '<input id="mdEnvioArquivo" type="file" accept="image/*,.txt,.md,.pdf,.zip,.html,.js,.css">' +
      '<div class="acoes"><button type="submit" class="btn grande">' + icone('enviar') + ' Enviar e receber feedback</button>' +
      '<button type="button" class="btn secundario grande" data-md-acao="conversar">' + icone('faisca') + ' Mostrar pra AXIA</button></div>' +
      '<p class="sub" data-md-envio-status role="status"></p></form>' +
      (reg.envios.length ? '<h4>Seus envios nesta aula</h4><ul class="md-envios">' +
        reg.envios.slice().reverse().map(e => '<li><strong>' + esc(e.name || 'Texto enviado') + '</strong> · ' +
          new Date(e.at).toLocaleString('pt-BR') + (e.feedback ? '<br>' + esc(e.feedback) : '') + '</li>').join('') + '</ul>' : '') +
      '</section>';
  }
  function mdProfessoraHtml(aula, curso) {
    return '<section class="md-bloco md-professora"><h3>' + icone('faisca') + ' AXIA, sua professora nesta aula</h3>' +
      '<p>Ela já sabe em que aula você está (“' + esc(aula.title) + '”, de ' + esc(curso.title) + ') e conduz a conversa a partir daqui: pergunta, espera sua tentativa e dá a próxima dica. Em curso ela <strong>não entrega resposta pronta</strong> — é assim que aprende de verdade. O conteúdo completo da aula continua aqui embaixo, sem precisar conversar.</p>' +
      '<div class="acoes"><button type="button" class="btn grande" data-md-acao="conversar">' + icone('faisca') + ' Começar a conversa guiada</button>' +
      '<button type="button" class="btn secundario grande" data-md-acao="simples">Travou? Explique mais simples</button></div></section>';
  }
  function mdImersaoHtml(aula, curso) {
    return '<section class="md-bloco md-imersao"><h3>' + icone('calendario') + ' Imersão Acadêmica</h3>' +
      '<p>Este curso entra na sua rotina do <strong>Meus Estudos</strong>: vira disciplina com planejamento, materiais, prazos e revisão espaçada — do mesmo jeito que uma formação que você já faz.</p>' +
      '<div class="acoes"><button type="button" class="btn grande" data-md-imersao="' + esc(curso.id) + '">' + icone('mais') + ' Adicionar “' + esc(curso.title) + '” ao Meus Estudos</button>' +
      '<button type="button" class="btn secundario grande" data-nav="estudos">Abrir Meus Estudos</button></div>' +
      '<p class="sub" data-md-imersao-status role="status"></p></section>';
  }
  function mdLeituraHtml(aula, chave) {
    const reg = mdRegistro(chave);
    let idx = 0;
    const corpo = aula.sections.map(s =>
      (s.heading ? '<h3>' + esc(s.heading) + '</h3>' : '') +
      paragrafos(s.body).map(p => {
        const i = idx++;
        return '<p class="md-paragrafo' + (reg.marcas.includes(i) ? ' marcado' : '') + '" data-md-marca="' + i + '" tabindex="0" role="button" aria-pressed="' + reg.marcas.includes(i) + '" title="Toca pra marcar/desmarcar este trecho">' + formatarTexto(p) + '</p>';
      }).join('')).join('');
    return '<div class="md-leitura"><p class="sub">Toca num parágrafo pra passar o marca-texto. Suas marcas e anotações ficam guardadas nesta aula.</p>' +
      corpo + mdExemplosHtml(aula) + mdErrosHtml(aula) +
      (aula.glossary.length ? '<section class="md-bloco"><h3>' + icone('livro') + ' Glossário</h3><dl class="md-glossario">' +
        aula.glossary.map(g => '<div><dt>' + esc(g.term) + '</dt><dd>' + esc(g.definition) + '</dd></div>').join('') + '</dl></section>' : '') +
      '<form data-md-nota><label for="mdNota">Suas anotações desta aula</label>' +
      '<textarea id="mdNota" rows="3" placeholder="Escreve o que você não quer esquecer…">' + esc(reg.nota || '') + '</textarea>' +
      '<div class="acoes"><button type="submit" class="btn secundario">' + icone('nota') + ' Guardar anotação</button></div></form></div>';
  }
  function mdDinamicoHtml(aula, chave) {
    const passos = [];
    if (aula.objectives.length) passos.push({ titulo: 'Pra onde vamos', corpo: '<ul class="md-objetivos">' + aula.objectives.map(o => '<li>' + icone('alvo') + ' ' + esc(o) + '</li>').join('') + '</ul>' + mdDiagramaHtml(aula) });
    aula.sections.forEach((s, i) => passos.push({ titulo: s.heading || ('Parte ' + (i + 1)),
      corpo: paragrafos(s.body).map(p => '<p>' + formatarTexto(p) + '</p>').join('') +
        '' }));
    if (aula.examples.length) passos.push({ titulo: 'Vendo na prática', corpo: mdExemplosHtml(aula) });
    if (aula.commonMistakes.length) passos.push({ titulo: 'Não caia nisso', corpo: mdErrosHtml(aula) });
    if (aula.summary) passos.push({ titulo: 'Guardando a ideia', corpo: '<p>' + formatarTexto(aula.summary) + '</p>' });
    const atual = Math.min(mdDados.passo[chave] || 0, Math.max(0, passos.length - 1));
    mdDados.passo[chave] = atual;
    const passo = passos[atual] || { titulo: aula.title, corpo: '' };
    return '<div class="md-dinamico"><div class="md-progresso-passos" role="progressbar" aria-valuenow="' + (atual + 1) + '" aria-valuemin="1" aria-valuemax="' + passos.length + '" aria-label="Passo ' + (atual + 1) + ' de ' + passos.length + '">' +
      passos.map((_, i) => '<i class="' + (i <= atual ? 'feito' : '') + '"></i>').join('') + '</div>' +
      '<p class="sub">Passo ' + (atual + 1) + ' de ' + passos.length + '</p>' +
      '<article class="md-card-passo"><h3>' + esc(passo.titulo) + '</h3>' + passo.corpo + '</article>' +
      '<div class="acoes md-nav-passos">' +
      '<button type="button" class="btn secundario grande" data-md-passo="-1"' + (atual === 0 ? ' disabled' : '') + '>' + icone('voltar') + ' Anterior</button>' +
      (atual < passos.length - 1
        ? '<button type="button" class="btn grande" data-md-passo="1">Entendi, próximo ' + icone('seta') + '</button>'
        : '<span class="md-selo md-selo-ok">' + icone('check') + ' Você passou por toda a aula — agora o desafio abaixo.</span>') +
      '</div></div>';
  }
  function mdCorpoModalidade(modalidade, aula, curso, chave) {
    if (modalidade === 'dinamico') return mdDinamicoHtml(aula, chave);
    if (modalidade === 'leitura') return mdLeituraHtml(aula, chave);
    if (modalidade === 'fazendo') return mdFazendoHtml(aula, chave) + mdLeituraHtml(aula, chave);
    if (modalidade === 'professora') return mdProfessoraHtml(aula, curso) + mdDinamicoHtml(aula, chave);
    if (modalidade === 'audio') return mdAudioHtml(aula, chave);
    if (modalidade === 'imersao') return mdImersaoHtml(aula, curso) + mdLeituraHtml(aula, chave);
    return mdDinamicoHtml(aula, chave);
  }
  function mdExtraCombinado(modalidade, aula, curso, chave) {
    if (modalidade === 'audio') return mdAudioHtml(aula, chave);
    if (modalidade === 'fazendo') return mdFazendoHtml(aula, chave);
    if (modalidade === 'professora') return mdProfessoraHtml(aula, curso);
    if (modalidade === 'imersao') return mdImersaoHtml(aula, curso);
    if (modalidade === 'dinamico') return '<section class="md-bloco"><h3>' + icone('camadas') + ' Visão dinâmica</h3>' + mdDiagramaHtml(aula) + '</section>';
    if (modalidade === 'leitura') return mdLeituraHtml(aula, chave);
    return '';
  }

  /* ---------- tela da aula real ---------- */
  function mdVersaoHtml(aula, chave) {
    const v = mdDados.versao[chave];
    if (!v) return '';
    let corpo = '';
    if (v === 'simples') corpo = '<p>' + formatarTexto(aula.simpleVersion || aula.summary || (aula.sections[0] && aula.sections[0].body) || '') + '</p>' +
      (aula.glossary.length ? '<dl class="md-glossario">' + aula.glossary.map(g => '<div><dt>' + esc(g.term) + '</dt><dd>' + esc(g.definition) + '</dd></div>').join('') + '</dl>' : '');
    else if (v === 'analogia') corpo = aula.analogy ? '<p>' + formatarTexto(aula.analogy) + '</p>'
      : '<p>Chamei a AXIA na bolha pra criar uma analogia do seu mundo pra esta aula — ela guia a partir do que você já conhece.</p>';
    else if (v === 'aprofunde') corpo = aula.deepVersion ? '<p>' + formatarTexto(aula.deepVersion) + '</p>'
      : '<p>Aprofundamento: relê a aula no modo Leitura, confere as referências abaixo e pede pra AXIA um caso mais difícil na bolha.</p>' + mdResumoHtml(aula, chave);
    else if (v === 'iniciante') corpo = '<p>Sem pressa e sem presumir nada: objetivo desta aula é <strong>' + esc(aula.objectives[0] || aula.title) + '</strong>. Começa pelo passo 1 do modo Dinâmico e só avança quando fizer sentido.</p>';
    else if (v === 'imagens') corpo = (window.AXJ_IMAGENS ? window.AXJ_IMAGENS.aula(aula, null) : '') + mdDiagramaHtml(aula) || '<p>Esta aula não tem diagrama próprio; o mapa de partes está no modo Dinâmico.</p>';
    else if (v === 'pratica') corpo = mdFazendoHtml(aula, chave);
    if (!corpo) return '';
    const rotulo = (ACOES.find(([id]) => id === v) || [])[1] || v;
    return '<section class="md-bloco md-versao" aria-live="polite"><h3>' + icone('faisca') + ' ' + esc(rotulo) + '</h3>' + corpo +
      '<div class="acoes"><button type="button" class="btn secundario" data-md-fechar-versao>Voltar à aula</button></div></section>';
  }
  function mdAulaHtml(curso, aula, mi, ai, proxima) {
    const chave = curso.id + '|' + mi + '|' + ai;
    const escolha = mdEscolha(curso.id) || { modalidade: 'dinamico', combinadas: [] };
    const feita = state.progress['aula:' + curso.id + ':' + mi + ':' + ai] === 'done' ||
      (meuCurso(curso.id) && (meuCurso(curso.id).progress || {})[mi + ':' + ai] === 'done');
    const principal = escolha.modalidade === 'personalizado'
      ? (escolha.combinadas[0] || 'dinamico') : escolha.modalidade;
    const extras = escolha.modalidade === 'personalizado' ? escolha.combinadas.slice(1) : escolha.combinadas;
    contextoAtual = { modo: 'curso', tela: 'aula', curso: curso.title, aula: aula.title,
      objetivos: aula.objectives, modalidade: MOD[escolha.modalidade].nome };
    return '<div class="aula-corpo md-aula">' +
    '<button type="button" class="link-seta" data-course="' + esc(curso.id) + '">' + icone('voltar') + ' ' + esc(curso.title) + '</button>' +
    '<header class="pagina-cabeca" style="padding-top:14px"><span class="eyebrow"><i></i> Módulo ' + (mi + 1) +
    (aula.moduleTitle ? ' · ' + esc(aula.moduleTitle) : '') + ' · aula ' + (ai + 1) + '</span>' +
    '<h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">' + esc(aula.title) + '</h1>' +
    '<p>' + (aula.minutes ? aula.minutes + ' min · ' : '') + esc(MOD[escolha.modalidade].nome) + (feita ? ' · já feita' : '') + '</p>' +
    (aula.objectives.length ? '<ul class="md-objetivos">' + aula.objectives.map(o => '<li>' + icone('alvo') + ' ' + esc(o) + '</li>').join('') + '</ul>' : '') +
    '</header>' + mdBarraModalidade(curso) +
    '<nav class="md-acoes-aula" aria-label="Jeitos de ver esta aula agora">' +
    ACOES.map(([id, rotulo]) => '<button type="button" class="md-chip" data-md-acao="' + id + '">' + esc(rotulo) + '</button>').join('') + '</nav>' +
    (mdDados.sozinho[chave] ? '<div class="aviso info" role="status">' + icone('alvo') + ' <strong>Modo tentar sozinho:</strong> dicas e resumo escondidos. Quando quiser, toca em “Explique mais simples” ou chama a AXIA. <button type="button" class="link-seta" data-md-sair-sozinho>Mostrar ajuda de novo</button></div>' : '') +
    (window.AXJ_IMAGENS ? window.AXJ_IMAGENS.aula(aula, curso) : '') +
    mdIlustradasAulaHtml(aula, curso) +
    mdVersaoHtml(aula, chave) +
    mdCorpoModalidade(principal, aula, curso, chave) +
    extras.map(x => mdExtraCombinado(x, aula, curso, chave)).join('') +
    (principal !== 'leitura' && principal !== 'fazendo' && principal !== 'imersao' ? mdErrosHtml(aula) : '') +
    mdExerciciosHtml(aula, chave) +
    (principal !== 'dinamico' ? mdResumoHtml(aula, chave) : mdResumoHtml(aula, chave)) +
    '<section class="md-bloco md-axia-aula"><h3>' + icone('faisca') + ' AXIA nesta aula</h3>' +
    '<p>Travou em alguma parte? A bolha da AXIA já está com o contexto desta aula e guia com perguntas e dicas, sem resposta na lata. A aula completa está aqui — conversar é opcional.</p>' +
    '<div class="acoes"><button type="button" class="btn" data-md-acao="conversar">' + icone('faisca') + ' Conversar sobre esta aula</button></div></section>' +
    '<div class="acoes" style="margin-top:26px">' +
    '<button type="button" class="btn ' + (feita ? 'secundario' : 'escuro') + ' grande" data-md-feita>' + icone('check') + ' ' + (feita ? 'Feita — desfazer' : 'Marcar como feita') + '</button>' +
    (proxima ? '<button type="button" class="btn secundario grande" data-aula="' + esc(proxima) + '">Próxima aula ' + icone('seta') + '</button>'
      : '<button type="button" class="btn secundario grande" data-course="' + esc(curso.id) + '">Voltar ao curso</button>') +
    '</div></div>' + footer();
  }
  const mdAulaOriginal = views.aula;
  views.aula = function (chave) {
    const [id, miS, aiS] = String(chave || '').split('|');
    const mi = +miS, ai = +aiS;
    const meu = meuCurso(id);
    if (meu) {
      const aula = mdAulaDoPlano(meu, mi, ai);
      if (!aula || !aula.sections.length) return mdAulaOriginal(chave);
      const curso = { id: meu.id, title: meu.title, desc: meu.desc, area: meu.area || 'Meu curso', level: meu.level || '', status: 'publicado', objectives: [], modules: meu.plano.modulos.map(m => ({ title: m.titulo, lessons: m.aulas })) };
      if (!mdEscolha(id)) return mdCabecaCurso(curso) + mdEscolhaHtml(curso, aula, true) + footer();
      const proxima = meu.plano.modulos[mi].aulas[ai + 1] ? id + '|' + mi + '|' + (ai + 1)
        : meu.plano.modulos[mi + 1] ? id + '|' + (mi + 1) + '|0' : null;
      return mdAulaHtml(curso, aula, mi, ai, proxima);
    }
    const base = mdCursoCatalogo(id);
    if (!base) return mdAulaOriginal(chave);
    mdCarregarCatalogo();
    const detalhe = mdDados.cursos[id];
    if (!detalhe && base.status === 'publicado') mdCarregarCurso(id);
    const curso = (detalhe && detalhe.curso) ? { ...base, ...detalhe.curso } : base;
    if (curso.status !== 'publicado' || !(curso.modules || []).length) {
      if (detalhe && detalhe.status === 'loading')
        return '<div class="aula-corpo" aria-busy="true"><div class="esqueleto"></div><p class="sub">Carregando a aula real…</p></div>' + footer();
      return '<div class="aula-corpo"><button type="button" class="link-seta" data-course="' + esc(id) + '">' + icone('voltar') + ' ' + esc(curso.title) + '</button>' +
        vazioHtml('ferramentas', 'Esta aula ainda não existe de verdade',
          'O curso “' + esc(curso.title) + '” está em desenvolvimento: não vou inventar uma aula fingindo que é o conteúdo oficial. Pede esse assunto pra AXIA e ela monta um plano seu agora.',
          '<div class="acoes"><button type="button" class="btn grande" data-md-pedir-axia="' + esc(curso.title) + '">' + icone('faisca') + ' Pedir pra AXIA</button></div>') +
        '</div>' + footer();
    }
    const modulo = curso.modules[mi], ref = modulo && modulo.lessons[ai];
    if (!ref) return vazioHtml('livro', 'Aula não encontrada', 'Volta pro curso e escolhe de novo.', '<button type="button" class="btn" data-course="' + esc(id) + '">Voltar ao curso</button>') + footer();
    if (!mdEscolha(id)) return mdCabecaCurso(curso) + mdEscolhaHtml(curso, { title: ref.title, sections: [{ body: curso.desc }], objectives: ref.objectives }, true) + footer();
    const reg = mdDados.aulas[chave];
    if (!reg) mdCarregarAula(id, ref.id, mi, ai);
    if (!reg || reg.status === 'loading')
      return '<div class="aula-corpo" aria-busy="true" aria-label="Carregando aula"><button type="button" class="link-seta" data-course="' + esc(id) + '">' + icone('voltar') + ' ' + esc(curso.title) + '</button>' +
        '<div class="esqueleto"></div><div class="esqueleto" style="margin-top:12px"></div><p class="sub">Carregando teoria, exemplos e exercícios desta aula…</p></div>' + footer();
    if (reg.status === 'erro')
      return '<div class="aula-corpo"><div class="aviso erro" role="alert">' + icone('sincronizar') + ' <strong>Não consegui carregar esta aula.</strong> ' + esc(reg.erro || '') +
        '<div class="acoes"><button type="button" class="btn" data-md-retry-aula="' + esc(chave) + '">Tentar de novo</button>' +
        '<button type="button" class="btn secundario" data-course="' + esc(id) + '">Voltar ao curso</button></div></div></div>' + footer();
    if (reg.status === 'sem-servidor')
      return '<div class="aula-corpo">' + vazioHtml('ferramentas', 'Conteúdo ainda não publicado',
        'O servidor ainda não entregou esta aula. Nada foi inventado aqui — volta daqui a pouco ou pede o assunto pra AXIA.',
        '<div class="acoes"><button type="button" class="btn" data-course="' + esc(id) + '">Voltar ao curso</button></div>') + '</div>' + footer();
    const proxima = modulo.lessons[ai + 1] ? id + '|' + mi + '|' + (ai + 1)
      : curso.modules[mi + 1] ? id + '|' + (mi + 1) + '|0' : null;
    return mdAulaHtml(curso, reg.aula, mi, ai, proxima);
  };

  /* ---------- áudio (TTS do aparelho, conteúdo real) ---------- */
  function mdPararAudio() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    mdDados.audio = { tocando: false, pausado: false, idx: 0, partes: [], chave: '' };
  }
  function mdFalarParte() {
    const a = mdDados.audio;
    if (!a.tocando || a.idx >= a.partes.length) { mdPararAudio(); mdAudioStatus('Narração terminada.'); return; }
    $$('[data-md-parte]').forEach(el => el.classList.toggle('ouvindo', +el.dataset.mdParte === a.idx));
    const u = new SpeechSynthesisUtterance(a.partes[a.idx].replace(/[*#_>`]/g, ''));
    u.lang = 'pt-BR'; u.rate = Number(mdPref.audioRate) || 1;
    u.onend = () => { if (mdDados.audio.tocando && !mdDados.audio.pausado) { mdDados.audio.idx++; mdFalarParte(); } };
    u.onerror = () => { if (mdDados.audio.tocando) { mdDados.audio.idx++; mdFalarParte(); } };
    speechSynthesis.speak(u);
  }
  function mdAudioStatus(msg) { const el = $('[data-md-audio-status]'); if (el) el.textContent = msg; }
  function mdAudioAcao(acao, aula) {
    if (!('speechSynthesis' in window)) { toast('Narração não disponível neste aparelho — a transcrição está na tela.'); return; }
    if (acao === 'tocar') {
      mdPararAudio();
      mdDados.audio = { tocando: true, pausado: false, idx: 0, partes: paragrafos(aula.transcript || mdTextoAula(aula)), chave: param };
      mdAudioStatus('Narrando a aula… acompanha na transcrição.');
      mdFalarParte();
    } else if (acao === 'pausar') { speechSynthesis.pause(); mdDados.audio.pausado = true; mdAudioStatus('Pausado. Toca em Continuar quando quiser.'); }
    else if (acao === 'continuar') { speechSynthesis.resume(); mdDados.audio.pausado = false; mdAudioStatus('Continuando a narração…'); }
    else if (acao === 'parar') { mdPararAudio(); $$('[data-md-parte]').forEach(el => el.classList.remove('ouvindo')); mdAudioStatus('Narração parada.'); }
  }

  /* ---------- ações, correção, envio, progresso ---------- */
  function mdAulaAtual() {
    const [id, miS, aiS] = String(param || '').split('|');
    const meu = meuCurso(id);
    if (meu) return { curso: { id, title: meu.title }, aula: mdAulaDoPlano(meu, +miS, +aiS), mi: +miS, ai: +aiS };
    const detalhe = mdDados.cursos[id];
    const curso = (detalhe && detalhe.curso) || mdCursoCatalogo(id) || { id, title: id };
    const reg = mdDados.aulas[param];
    return { curso, aula: reg && reg.aula, mi: +miS, ai: +aiS };
  }
  function mdConversar(prompt) {
    const { curso, aula } = mdAulaAtual();
    contextoAtual = { modo: 'curso', tela: 'aula', curso: curso.title, aula: aula ? aula.title : '',
      objetivos: aula ? aula.objectives : [] };
    abrirBolha(contextoAtual);
    const campo = $('#bolhaInput');
    if (campo) { campo.value = prompt; campo.focus(); }
  }
  async function mdAcao(acao) {
    const chave = param;
    const { curso, aula } = mdAulaAtual();
    if (!aula) return;
    if (acao === 'conversar') { mdConversar('Estou na aula "' + aula.title + '" do curso "' + curso.title + '". Me conduz como professora: pergunta primeiro, espera minha tentativa e dá a próxima dica, sem resposta pronta.'); return; }
    if (acao === 'audio') { await mdDefinirModalidade(curso.id, 'audio', []); render(); setTimeout(() => mdAudioAcao('tocar', aula), 80); return; }
    if (acao === 'imagens') { mdDados.versao[chave] = 'imagens'; render(); return; }
    if (acao === 'pratica') { mdDados.versao[chave] = 'pratica'; render(); return; }
    if (acao === 'sozinho') { mdDados.sozinho[chave] = true; mdDados.versao[chave] = null; render(); toast('Modo tentar sozinho: dicas e resumo escondidos.'); return; }
    if (acao === 'iniciante') { await mdDefinirModalidade(curso.id, 'dinamico', []); mdDados.passo[chave] = 0; mdDados.versao[chave] = 'iniciante'; render(); return; }
    if (acao === 'analogia' && !aula.analogy) {
      mdDados.versao[chave] = 'analogia'; render();
      mdConversar('Me dá uma analogia do dia a dia pra ideia central da aula "' + aula.title + '" e depois me pergunta se fez sentido, sem entregar exercício pronto.');
      return;
    }
    mdDados.versao[chave] = acao; render();
  }
  function mdCorrigirLocal(aula, respostas) {
    let corrigiveis = 0;
    const results = aula.exercises.map(e => {
      if (e.answer === undefined) return null;
      corrigiveis++;
      const dada = respostas[e.id];
      const certa = String(dada == null ? '' : dada).trim().toLowerCase() === String(e.answer).trim().toLowerCase();
      return { id: e.id, correct: certa,
        feedback: certa ? (e.explanation || 'Isso aí — acertou.') : (e.hint ? 'Ainda não. Dica: ' + e.hint : 'Ainda não. Revisa a aula e tenta de novo.') };
    }).filter(Boolean);
    return corrigiveis ? results : null;
  }
  async function mdCorrigir(form) {
    const { curso, aula, mi, ai } = mdAulaAtual();
    if (!aula) return;
    const chave = param, reg = mdRegistro(chave), respostas = {};
    aula.exercises.forEach(e => {
      const campo = form.querySelector('[name="md-ex-' + e.id + '"]:checked') || form.querySelector('[name="md-ex-' + e.id + '"]');
      respostas[e.id] = campo ? campo.value : '';
    });
    reg.respostas = { ...reg.respostas, ...respostas };
    reg.tentativas = (reg.tentativas || 0) + 1;
    mdSalvar();
    const status = form.querySelector('[data-md-ex-status]');
    if (status) status.textContent = 'Corrigindo…';
    let results = null, origem = '';
    try {
      const d = await api('/api/content/courses/' + encodeURIComponent(curso.id) + '/lessons/' +
        encodeURIComponent(aula.id) + '/exercises/grade',
        { method: 'POST', body: JSON.stringify({ answers: respostas }) });
      results = lista(d.results || d.resultados).map(r => ({ id: String(r.id), correct: !!(r.correct != null ? r.correct : r.correto),
        feedback: r.feedback || r.dica || r.hint || '' }));
      origem = 'servidor';
    } catch { results = mdCorrigirLocal(aula, respostas); origem = results ? 'local' : ''; }
    if (!results || !results.length) {
      if (status) status.textContent = 'A correção automática não respondeu agora. Suas respostas ficaram guardadas — tenta de novo em instantes ou mostra pra AXIA na bolha.';
      return;
    }
    results.forEach(r => { reg.resultados[r.id] = r; });
    mdSalvar();
    const acertos = results.filter(r => r.correct).length;
    toast('Correção (' + origem + '): ' + acertos + ' de ' + results.length + ' certo(s).');
    if (acertos === results.length) mdMarcarFeita(curso, aula, mi, ai, true);
    render();
  }
  async function mdMarcarFeita(curso, aula, mi, ai, forcarFeita) {
    const meu = meuCurso(curso.id);
    const chaveProg = 'aula:' + curso.id + ':' + mi + ':' + ai;
    const jaFeita = state.progress[chaveProg] === 'done';
    const feita = forcarFeita ? true : !jaFeita;
    if (feita) state.progress[chaveProg] = 'done'; else delete state.progress[chaveProg];
    if (meu) { meu.progress = meu.progress || {}; if (feita) meu.progress[mi + ':' + ai] = 'done'; else delete meu.progress[mi + ':' + ai]; }
    await saveState(true);
    try {
      await api('/api/content/courses/' + encodeURIComponent(curso.id) + '/progress',
        { method: 'PUT', body: JSON.stringify({ lessonId: aula.id, status: feita ? 'feita' : 'em-andamento',
          modality: (mdEscolha(curso.id) || {}).modalidade || null }) });
    } catch { /* progresso local/sync já guardado; servidor de conteúdo pode não existir ainda */ }
    return feita;
  }

  /* ---------- ligações ---------- */
  function bindModalidades() {
    /* explorar: busca/filtros/retry */
    const busca = $('#mdBusca');
    if (busca) busca.addEventListener('input', () => {
      mdDados.filtro.q = busca.value;
      const pos = busca.selectionStart;
      render();
      const novo = $('#mdBusca'); if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch {} }
    });
    const nivel = $('#mdNivel');
    if (nivel) nivel.onchange = () => { mdDados.filtro.nivel = nivel.value; render(); };
    $$('[data-md-area]').forEach(b => b.onclick = () => { mdDados.filtro.area = b.dataset.mdArea; render(); });
    $$('[data-md-etapa]').forEach(b => b.onclick = () => { mdDados.filtro.etapa = b.dataset.mdEtapa; render(); });
    $$('[data-md-limpar-filtro]').forEach(b => b.onclick = () => { mdDados.filtro = { q: '', area: 'Todas', nivel: 'Todos', etapa: 'Todas' }; render(); });
    $$('[data-md-retry-catalogo]').forEach(b => b.onclick = () => { mdDados.catalogo.status = 'idle'; mdCarregarCatalogo(true); render(); });
    $$('[data-md-retry-curso]').forEach(b => b.onclick = () => { delete mdDados.cursos[b.dataset.mdRetryCurso]; mdCarregarCurso(b.dataset.mdRetryCurso, true); render(); });
    $$('[data-md-retry-aula]').forEach(b => b.onclick = () => {
      const [id, mi, ai] = b.dataset.mdRetryAula.split('|');
      const detalhe = mdDados.cursos[id];
      const ref = detalhe && detalhe.curso.modules[+mi].lessons[+ai];
      delete mdDados.aulas[b.dataset.mdRetryAula];
      if (ref) mdCarregarAula(id, ref.id, +mi, +ai, true);
      render();
    });
    $$('[data-md-pedir-axia]').forEach(b => b.onclick = () => gerarPlano('Quero aprender: ' + b.dataset.mdPedirAxia, []));
    /* escolha/troca de modalidade */
    $$('[data-md-escolher]').forEach(b => b.onclick = async () => {
      const cursoId = b.dataset.mdCurso, modalidade = b.dataset.mdEscolher;
      let combinadas = [];
      if (modalidade === 'personalizado')
        combinadas = $$('[data-md-combinada]:checked').map(x => x.value);
      await mdDefinirModalidade(cursoId, modalidade, combinadas);
      toast('Modalidade: ' + MOD[modalidade].nome + '. Progresso e histórico continuam os mesmos.');
      render();
    });
    $$('[data-md-recusar-rec]').forEach(b => b.onclick = () => { mdDados.recomendacaoRecusada[b.dataset.mdRecusarRec] = true; render(); });
    $$('[data-md-trocar]').forEach(b => b.onclick = () => {
      const area = $('[data-md-trocar-area]');
      const cursoId = b.dataset.mdTrocar;
      const curso = mdCursoCatalogo(cursoId) || meuCurso(cursoId) || { id: cursoId, title: cursoId, desc: '', objectives: [] };
      if (area) { area.innerHTML = mdEscolhaHtml({ ...curso, objectives: curso.objectives || [] }, null, false); bindModalidades(); area.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
    /* aula: ações, passos, marcas, nota, etapas */
    $$('[data-md-acao]').forEach(b => b.onclick = () => mdAcao(b.dataset.mdAcao));
    $$('[data-md-fechar-versao]').forEach(b => b.onclick = () => { mdDados.versao[param] = null; render(); });
    $$('[data-md-sair-sozinho]').forEach(b => b.onclick = () => { mdDados.sozinho[param] = false; render(); });
    $$('[data-md-passo]').forEach(b => b.onclick = () => {
      mdDados.passo[param] = Math.max(0, (mdDados.passo[param] || 0) + Number(b.dataset.mdPasso));
      render();
    });
    $$('[data-md-marca]').forEach(el => {
      const alternar = () => {
        const reg = mdRegistro(param), i = +el.dataset.mdMarca;
        reg.marcas = reg.marcas.includes(i) ? reg.marcas.filter(x => x !== i) : [...reg.marcas, i];
        mdSalvar(); render();
      };
      el.onclick = alternar;
      el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } };
    });
    $$('form[data-md-nota]').forEach(form => form.onsubmit = e => {
      e.preventDefault();
      const campo = form.querySelector('#mdNota');
      const reg = mdRegistro(param);
      reg.nota = campo ? campo.value : '';
      if (reg.nota.trim()) state.notes = [reg.nota.trim(), ...(state.notes || [])].slice(0, 100);
      mdSalvar(); saveState(true); toast('Anotação guardada nesta aula.');
    });
    $$('[data-md-etapa]').forEach(ch => ch.onchange = () => {
      const reg = mdRegistro(param), i = +ch.dataset.mdEtapa;
      reg.etapasFeitas = ch.checked ? [...new Set([...reg.etapasFeitas, i])] : reg.etapasFeitas.filter(x => x !== i);
      mdSalvar();
    });
    /* exercícios */
    $$('form[data-md-exercicios]').forEach(form => form.onsubmit = e => { e.preventDefault(); mdCorrigir(form); });
    /* feita */
    $$('[data-md-feita]').forEach(b => b.onclick = async () => {
      const { curso, aula, mi, ai } = mdAulaAtual();
      if (!aula) return;
      const feita = await mdMarcarFeita(curso, aula, mi, ai, false);
      toast(feita ? 'Aula marcada como feita. Boa!' : 'Aula desmarcada.');
      render();
    });
    /* áudio */
    $$('[data-md-audio]').forEach(b => b.onclick = () => { const { aula } = mdAulaAtual(); if (aula) mdAudioAcao(b.dataset.mdAudio, aula); });
    $$('[data-md-audio-vel]').forEach(sel => sel.onchange = () => {
      mdPref.audioRate = Number(sel.value) || 1; mdSalvar();
      if (mdDados.audio.tocando) { const { aula } = mdAulaAtual(); if (aula) mdAudioAcao('tocar', aula); }
    });
    /* envio do Aprender Fazendo */
    $$('form[data-md-envio]').forEach(form => form.onsubmit = async e => {
      e.preventDefault();
      const { curso, aula } = mdAulaAtual();
      if (!aula) return;
      const texto = (form.querySelector('#mdEnvioTexto') || {}).value || '';
      const arquivo = (form.querySelector('#mdEnvioArquivo') || {}).files;
      const file = arquivo && arquivo[0];
      const reg = mdRegistro(param);
      const status = form.querySelector('[data-md-envio-status]');
      if (!texto.trim() && !file) { if (status) status.textContent = 'Escreve o que você fez ou anexa um print/arquivo antes de enviar.'; return; }
      if (status) status.textContent = 'Enviando…';
      let feedback = '';
      try {
        const d = await api('/api/content/courses/' + encodeURIComponent(curso.id) + '/lessons/' +
          encodeURIComponent(aula.id) + '/submissions',
          { method: 'POST', body: JSON.stringify({ kind: file ? (file.type.startsWith('image/') ? 'print' : 'arquivo') : 'texto',
            name: file ? file.name : 'Texto enviado', size: file ? file.size : texto.length, text: texto,
            checklist: reg.etapasFeitas }) });
        feedback = (d && (d.feedback || (d.submission && d.submission.feedback))) || 'Envio recebido pelo servidor. A AXIA pode comentar na bolha.';
      } catch {
        feedback = 'Guardado neste aparelho (o servidor de conteúdo ainda não confirmou). Feedback automático local: ' +
          (reg.etapasFeitas.length ? 'você marcou ' + reg.etapasFeitas.length + ' etapa(s) como feitas — ' : 'marca as etapas que já fez pra acompanhar — ') +
          'confere se usou a ideia central da aula e mostra pra AXIA na bolha pra um retorno guiado.';
      }
      reg.envios = [...reg.envios, { name: file ? file.name : 'Texto enviado', text: corta(texto, 500), at: Date.now(), feedback }];
      mdSalvar(); render(); toast('Resultado enviado e guardado nesta aula.');
    });
    /* análise de texto próprio (Português), sem IA */
    $$('form[data-md-texto-analise]').forEach(form => form.onsubmit = async e => {
      e.preventDefault();
      const campo = form.querySelector('#mdTextoProprio');
      const status = form.querySelector('[data-md-texto-status]');
      const caixa = form.querySelector('[data-md-texto-resultado]');
      const texto = campo ? campo.value : '';
      if (!texto.trim()) { if (status) status.textContent = 'Escreve ou cola teu texto primeiro.'; return; }
      if (status) status.textContent = 'Analisando padrões…';
      try {
        const d = await api('/api/content/text-analysis', { method: 'POST', body: JSON.stringify({ text: texto }) });
        if (status) status.textContent = '';
        if (caixa) caixa.innerHTML = '<div class="md-bloco"><h3>Teus padrões de escrita</h3>' +
          '<p class="sub">' + d.metricas.palavras + ' palavras · ' + d.metricas.frases + ' frases · ' +
          d.metricas.paragrafos + ' parágrafo(s) · ritmo: ' + esc(d.padroes.ritmo) + ' · coesão: ' + esc(d.padroes.coesao) + '</p>' +
          lista(d.apontamentos).map(a => '<p><strong>' + esc(a.titulo) + '.</strong> ' + esc(a.motivo) +
            '<br><span class="sub">Como ajustar: ' + esc(a.sugestao) + '</span></p>').join('') +
          '<p class="sub">' + esc(d.preservaEstilo) + ' ' + esc(d.limitacao) + '</p></div>';
      } catch (err) { if (status) status.textContent = 'Não consegui analisar agora: ' + err.message; }
    });
    /* imersão -> Meus Estudos */
    $$('[data-md-imersao]').forEach(b => b.onclick = async () => {
      const curso = mdCursoCatalogo(b.dataset.mdImersao) || meuCurso(b.dataset.mdImersao);
      const status = $('[data-md-imersao-status]');
      if (!curso) return;
      try {
        if (typeof carregarEstudos === 'function') await carregarEstudos();
        if (typeof estudosCriar === 'function' && typeof estudos !== 'undefined' && estudos) {
          const ja = lista(estudos.subjects).find(s => s.name === curso.title);
          if (!ja) await estudosCriar('subjects', { name: curso.title, formationId: '', teacher: 'AXIA · AXJLearn', notes: 'Curso AXJLearn em Imersão Acadêmica (' + (curso.area || '') + ').' });
          if (status) status.textContent = ja ? 'Já está no seu Meus Estudos.' : 'Adicionado ao Meus Estudos como disciplina.';
          toast('Imersão ligada: curso no Meus Estudos.');
        } else if (status) status.textContent = 'Meus Estudos ainda não carregou — abre a aba Estudos e tenta de novo.';
      } catch (err) { if (status) status.textContent = 'Não consegui adicionar agora: ' + err.message; }
    });
  }
  const mdBindViewOriginal = bindView;
  bindView = function () { mdBindViewOriginal(); bindModalidades(); };
  const mdRenderOriginal = render;
  render = function () {
    if (view !== 'aula' && mdDados.audio.tocando) mdPararAudio();
    mdRenderOriginal();
  };
  const mdAfterLoginOriginal = afterLogin;
  afterLogin = async function (d) {
    await mdAfterLoginOriginal(d);
    mdDados.catalogo = { status: 'idle', cursos: null, erro: null };
    mdDados.cursos = {}; mdDados.aulas = {};
    mdCarregarCatalogo(true);
  };
  const mdSairOriginal = sairDaConta;
  sairDaConta = async function () {
    mdPararAudio();
    mdDados.catalogo = { status: 'idle', cursos: null, erro: null };
    mdDados.cursos = {}; mdDados.aulas = {};
    await mdSairOriginal();
  };
  /* quando a conta já está aberta no boot, carrega o catálogo uma vez */
  setInterval(() => {
    if (user && mdDados.catalogo.status === 'idle') mdCarregarCatalogo();
  }, 1500);

  /* API pública (testes e outras frentes) */
  window.AXJModalidades = {
    MODALIDADES, ACOES, dados: mdDados, prefs: () => mdPref,
    cursos: mdCursos, normCurso: mdNormCurso, normAula: mdNormAula,
    escolhaHtml: mdEscolhaHtml, previa: mdPrevia, recomendacao: mdRecomendacao,
    definirModalidade: mdDefinirModalidade, escolha: mdEscolha,
    corrigirLocal: mdCorrigirLocal, textoAula: mdTextoAula, capa: mdCapa,
    carregarCatalogo: mdCarregarCatalogo, carregarCurso: mdCarregarCurso, carregarAula: mdCarregarAula,
  };
})();
