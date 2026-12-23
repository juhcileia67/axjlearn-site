'use strict';
/* AXJLearn — Expansão Parte 2 (site): modos de aula alternáveis durante a
   aula, Aprender Fazendo (projetos com etapas, registro, resultado,
   feedback e verificação de compreensão) e trilhas personalizáveis.
   Carregado depois de app.js/estudos.js/expansao.js: estende as telas
   existentes (aula, guia Mãe como faz?, Meus Estudos, início, Meu espaço)
   sem duplicar telas e sem mudar a identidade aprovada. Sem pagamento,
   logo exata, certificado continua só demonstrando (fora desta parte).
   Regra da AXIA preservada: em curso/guia/estudo/projeto/trilha ela guia
   com perguntas e dicas, sem resposta na lata antes da tentativa;
   conversa do dia a dia continua direta (bolha existente).

   CONTRATO REAL DO SERVIDOR (src/parte2.js, já no disco e ligado no
   server.js) — tudo sob /api/parte2, mesma sessão, erros {ok:false,erro}:
   - GET  /api/parte2 -> {ok, parte2:{lessons,projects,trails,deleted,
     updatedAt,modes,limits}, serverTime}
   - PUT  /api/parte2 {parte2:{lessons,projects,trails,deleted}} merge
     por id/updatedAt + tombstones (lessons|projects|trails); campos do
     servidor (modos gerados, gabaritos, verificação) não são forjáveis.
   - POST /api/parte2/lessons {id?, source:{kind,refId,courseId,
     materialId,subjectId,projectId,trailId,nodeId,courseTitle}, title,
     topic, goal, contentText, mode} -> {ok, lesson, generated, modes}
     kind: curso-pronto|curso-criado|material-estudos|guia|projeto|
     trilha-no|livre. Modos: leitura-completa, leitura-rapida,
     imagens-diagrama, visual-interativo, narracao, conversa,
     demonstracao-pratica, exercicios, projeto-orientado, mapa-mental,
     flashcards, simulacao.
   - POST /api/parte2/lessons/:id/modes/:mode {regenerate?} ->
     {ok, lesson, generated:{mode,provider,limitation,content,
     exercises[]}} content: {title,intro,objectives,concepts,sections,
     items,steps,cards,nodes,edges,flashcards,script,questions,
     simulation,estimatedMinutes,svg}; exercises públicos SEM gabarito.
   - PUT  /api/parte2/lessons/:id/progress {mode,percent,status,position}
   - POST /api/parte2/lessons/:id/exercises/grade {mode,answers:{id:resp}}
     -> {ok,score,passScore,passed,results[{id,correct,feedback}],progress}
   - POST /api/parte2/projects {goal,title,level,constraints,
     materialsAvailable[]} -> 201 {ok, project} (plano gerado: provider
     axia|fallback-local + limitation honesta). Projeto: steps[{id,title,
     description,status:pendente|fazendo|feito|bloqueado|pulado,concepts,
     materials,check,notes,order}], entries[{kind:execucao|resultado|
     erro|melhoria|conceito|nota|feedback-axia|verificacao|evolucao,text,
     stepId}], attachments[{materialId,title,url,fileUrl,stepId,note}],
     verification{status,score,attempts,questions[{id,prompt,hint}]},
     evolution, progressPercent, provider, limitation, status.
   - POST /api/parte2/projects/:id/feedback {stepId,question} ->
     {ok, entry, provider, limitation, project}
   - POST /api/parte2/projects/:id/attachments {file:{name,mime,dataUrl},
     title, stepId, note} -> 201 {ok, attachment, material, project}
     (anexo = material de Meus Estudos, mesmos limites)
   - POST /api/parte2/projects/:id/verify/start -> {ok, verification}
     POST /api/parte2/projects/:id/verify {answers:[{id,answer}]} ->
     {ok, score, passed, results, verification, project}
   - POST /api/parte2/trails {goal,title,level,timeAvailable} -> 201
     {ok, trail} nós: {id,title,type,topic,description,status:nao-iniciado|
     em-progresso|concluido|revisar|bloqueado|pulado,percent,order,
     dependsOn,alternativeGroup,ref{courseId,lessonId,projectId,
     materialId},estimatedMinutes,source}; adaptations[{at,reason,
     changes[]}], progressPercent, nextNodeId, provider, limitation.
   - POST /api/parte2/trails/:id/adapt {reason} -> {ok, adaptation, trail}
   Sem servidor respondendo: tudo funciona guardado neste aparelho nas
   mesmas formas, marcado "guardado neste aparelho", e sobe sozinho
   quando o servidor confirmar — nunca fingido como sincronizado/IA.
   Detalhe só de tela (checkpoints, flashcards marcadas etc.) vive em
   item.ui, preservado no merge local; o servidor guarda percent/status
   por modo em lesson.progress.modes. */
(function () {
  if (window.__AXJ_PARTE2__) return;
  window.__AXJ_PARTE2__ = true;

  /* ---------- ícones próprios no mesmo traço do app ---------- */
  const P2_ICONES = {
    raio: '<path d="M13 2.5 4.5 13.5H11L9.5 21.5 19 10h-6.5z"/>',
    conversa: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9A1.5 1.5 0 0 1 18.5 16H9l-5 4.5z"/><path d="M8 9h8M8 12.5h5"/>',
    mapaMental: '<circle cx="12" cy="12" r="3.2"/><circle cx="5" cy="5.5" r="2"/><circle cx="19" cy="5.5" r="2"/><circle cx="5" cy="18.5" r="2"/><circle cx="19" cy="18.5" r="2"/><path d="m9.6 9.8-2.8-2.5M14.4 9.8l2.8-2.5M9.6 14.2l-2.8 2.5M14.4 14.2l2.8 2.5"/>',
    trilha: '<circle cx="5.5" cy="19" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="18.5" cy="5" r="2.3"/><path d="M7 17.3 10.4 14M13.6 10.2 17 6.8" stroke-dasharray="3 3"/>',
    pausa: '<path d="M9 5v14M15 5v14"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    bandeira: '<path d="M5.5 21V4"/><path d="M5.5 4.5c4-2.2 7 2 12.5 0v8c-5.5 2-8.5-2.2-12.5 0"/>',
    dado: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="8.8" cy="8.8" r="1.3"/><circle cx="15.2" cy="15.2" r="1.3"/><circle cx="15.2" cy="8.8" r="1.3"/><circle cx="8.8" cy="15.2" r="1.3"/>'
  };
  const p2Icone = (nome, cls) => '<svg class="icone ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P2_ICONES[nome] || ICONES[nome] || ICONES.faisca) + '</svg>';
  const p2Agora = () => Date.now();
  const p2Lista = v => Array.isArray(v) ? v : [];
  const p2Data = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
  const p2Corta = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  const p2PrimeiraFrase = s => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    const m = t.match(/^[^.!?…]+[.!?…]?/);
    return p2Corta(m ? m[0].trim() : t, 220);
  };
  const p2Hash = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

  /* ---------- estado da Parte 2 (contrato /api/parte2) ---------- */
  function p2Vazio() {
    return { lessons: [], projects: [], trails: [], deleted: [], updatedAt: null };
  }
  function p2Normalizar(bruto) {
    const base = p2Vazio();
    if (!bruto || typeof bruto !== 'object') return base;
    const saida = { ...bruto }; /* preserva chaves de outras frentes */
    saida.lessons = p2Lista(bruto.lessons);
    saida.projects = p2Lista(bruto.projects);
    saida.trails = p2Lista(bruto.trails);
    saida.deleted = p2Lista(bruto.deleted);
    saida.updatedAt = bruto.updatedAt || null;
    return saida;
  }
  let p2 = p2Vazio();
  try { p2 = p2Normalizar(JSON.parse(localStorage.getItem('axjlearn-parte2-v1') || 'null')); } catch { p2 = p2Vazio(); }
  const p2Sync = { status: 'local', msg: 'Guardado neste aparelho por enquanto.', loadedFor: null, pending: false, timer: null, lastTry: 0, pulling: false, serverMissing: false };

  function p2SalvarLocal() {
    try { localStorage.setItem('axjlearn-parte2-v1', JSON.stringify(p2)); return true; }
    catch {
      /* cota cheia (anexo grande): tenta sem dataUrl dos anexos, avisando */
      try {
        const copia = JSON.parse(JSON.stringify(p2));
        for (const proj of copia.projects)
          for (const a of p2Lista(proj.ui && proj.ui.anexosLocais)) if (a.dataUrl) { a.dataUrl = null; a.note = 'Arquivo grande: ficou guardado só o nome neste aparelho.'; }
        localStorage.setItem('axjlearn-parte2-v1', JSON.stringify(copia));
        p2 = copia;
        toast('Espaço do aparelho apertado: anexos grandes ficaram só com o nome guardado.');
        return true;
      } catch { toast('Não consegui guardar neste aparelho agora (espaço cheio).'); return false; }
    }
  }
  function p2UnirPorId(local, remoto, tombstones) {
    const mapa = new Map();
    for (const item of [...p2Lista(remoto), ...p2Lista(local)]) {
      if (!item || !item.id) continue;
      const atual = mapa.get(item.id);
      if (!atual) mapa.set(item.id, item);
      else if ((item.updatedAt || 0) >= (atual.updatedAt || 0))
        mapa.set(item.id, { ...atual, ...item, ui: item.ui || atual.ui });
      else if (!atual.ui && item.ui) mapa.set(item.id, { ...atual, ui: item.ui });
    }
    for (const t of p2Lista(tombstones)) {
      const item = mapa.get(t.id);
      if (item && (t.deletedAt || 0) >= (item.updatedAt || 0)) mapa.delete(t.id);
    }
    return [...mapa.values()];
  }
  function p2Mesclar(remotoBruto) {
    const remoto = p2Normalizar(remotoBruto);
    const deleted = p2UnirPorId(
      p2.deleted.map(t => ({ ...t, id: t.collection + ':' + t.id, updatedAt: t.deletedAt })),
      remoto.deleted.map(t => ({ ...t, id: t.collection + ':' + t.id, updatedAt: t.deletedAt })), []
    ).map(t => { const i = t.id.indexOf(':'); return { collection: t.id.slice(0, i), id: t.id.slice(i + 1), deletedAt: t.deletedAt }; }).slice(-300);
    const tumba = col => deleted.filter(t => t.collection === col);
    p2 = {
      ...remoto, ...p2,
      lessons: p2UnirPorId(p2.lessons, remoto.lessons, tumba('lessons')),
      projects: p2UnirPorId(p2.projects, remoto.projects, tumba('projects')),
      trails: p2UnirPorId(p2.trails, remoto.trails, tumba('trails')),
      deleted,
      updatedAt: Math.max(p2.updatedAt || 0, remoto.updatedAt || 0) || null
    };
    p2SalvarLocal();
  }
  function p2Tombstone(collection, id) {
    p2.deleted = [...p2.deleted.filter(t => !(t.collection === collection && t.id === id)),
      { collection, id, deletedAt: p2Agora() }].slice(-300);
  }
  function p2ReceberPayload(d) {
    const bruto = (d && (d.parte2 || d.data)) || d;
    if (bruto && (bruto.lessons || bruto.projects || bruto.trails || bruto.deleted)) p2Mesclar(bruto);
  }
  async function p2Push() {
    if (!user) return false;
    if (navigator.onLine === false) {
      p2Sync.status = 'local'; p2Sync.pending = true;
      p2Sync.msg = 'Offline: guardado neste aparelho e sobe quando a internet voltar.';
      return false;
    }
    p2Sync.status = 'salvando'; p2Sync.lastTry = p2Agora();
    try {
      const d = await api('/api/parte2', { method: 'PUT', body: JSON.stringify({ parte2: p2 }) });
      p2ReceberPayload(d);
      p2Sync.status = 'ok'; p2Sync.pending = false; p2Sync.serverMissing = false;
      p2Sync.msg = 'Sincronizado na sua conta (site e aplicativo).';
      p2EnviarAnexosPendentes();
      return true;
    } catch (err) {
      p2Sync.status = 'local'; p2Sync.pending = true;
      p2Sync.serverMissing = !!(err && err.status === 404);
      p2Sync.msg = p2Sync.serverMissing
        ? 'Guardado neste aparelho: o servidor ainda não confirmou a Parte 2. Nada foi fingido como sincronizado.'
        : 'Guardado neste aparelho: o servidor não confirmou agora (' + ((err && err.message) || 'sem resposta') + '). Tentamos de novo sozinhos.';
      return false;
    }
  }
  function p2Salvar(imediato) {
    p2.updatedAt = p2Agora();
    p2SalvarLocal();
    if (!user) { p2Sync.status = 'local'; p2Sync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.'; return Promise.resolve(false); }
    clearTimeout(p2Sync.timer);
    if (imediato) return p2Push();
    p2Sync.pending = true;
    p2Sync.timer = setTimeout(() => { p2Push().then(() => p2AtualizarSyncNaTela()); }, 700);
    return Promise.resolve(false);
  }
  async function p2Pull() {
    if (!user || p2Sync.pulling) return;
    p2Sync.pulling = true;
    try {
      const d = await api('/api/parte2');
      const tinhaLocal = !!(p2.updatedAt || p2.projects.length || p2.trails.length || p2.lessons.length);
      p2ReceberPayload(d);
      p2Sync.loadedFor = user.id || user.email;
      p2Sync.serverMissing = false;
      if (p2Sync.pending || (tinhaLocal && p2.updatedAt && p2.updatedAt > (((d.parte2 || d).updatedAt) || 0))) {
        await p2Push();
      } else {
        p2Sync.status = 'ok'; p2Sync.msg = 'Sincronizado na sua conta (site e aplicativo).';
      }
    } catch (err) {
      p2Sync.loadedFor = user.id || user.email;
      p2Sync.status = 'local'; p2Sync.pending = true;
      p2Sync.serverMissing = !!(err && err.status === 404);
      p2Sync.msg = p2Sync.serverMissing
        ? 'Guardado neste aparelho: o servidor ainda não tem a Parte 2. Assim que ele responder, sobe sozinho.'
        : 'Guardado neste aparelho por enquanto: não consegui confirmar no servidor agora.';
    } finally {
      p2Sync.pulling = false;
      if (['inicio', 'fazendo', 'projeto', 'trilhas', 'trilha', 'espaco', 'aula', 'guia', 'aula-modos'].includes(view)) render();
    }
  }
  function p2SyncHtml() {
    const rotulo = p2Sync.status === 'ok' ? 'Sincronizado' : p2Sync.status === 'salvando' ? 'Salvando…' : 'Neste aparelho';
    return '<div class="exp-sync exp-sync-' + p2Sync.status + ' p2-sync" role="status">' +
      '<span class="exp-sync-ponto" aria-hidden="true"></span><span><strong>' + rotulo + '.</strong> ' + esc(p2Sync.msg) + '</span>' +
      (p2Sync.status !== 'ok' && user ? '<button type="button" class="btn secundario" data-p2-sync-retry>' + icone('sincronizar') + ' Tentar sincronizar</button>' : '') +
      '</div>';
  }
  function p2AtualizarSyncNaTela() {
    $$('.p2-sync').forEach(el => { const tmp = document.createElement('div'); tmp.innerHTML = p2SyncHtml(); el.replaceWith(tmp.firstChild); });
    p2LigarSyncRetry();
  }
  function p2LigarSyncRetry() {
    $$('[data-p2-sync-retry]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      const ok = await p2Push();
      toast(ok ? 'Parte 2 sincronizada na sua conta.' : 'Ainda não confirmou no servidor — continua guardado neste aparelho.');
      render();
    });
  }
  window.addEventListener('online', () => { if (user && p2Sync.pending) p2Push().then(() => p2AtualizarSyncNaTela()); });

  function p2Confirmar(titulo, texto, aoConfirmar) {
    modal('<h2 style="margin-top:0">' + esc(titulo) + '</h2><p class="sub">' + esc(texto) + '</p>' +
      '<div class="acoes"><button type="button" class="btn" id="p2ConfirmarSim">Sim, pode</button>' +
      '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
    $('#p2ConfirmarSim').onclick = () => { closeModal(); aoConfirmar(); };
  }
  function p2ConversarAxia(texto, ctx) {
    setContexto(ctx);
    abrirBolha(ctx);
    const campo = $('#bolhaInput');
    if (campo) { campo.value = texto; campo.focus(); campo.dispatchEvent(new Event('input', { bubbles: true })); }
    toast('Preparei a conversa na bolha da AXIA — é só enviar.');
  }

  /* ---------- modos de aula ---------- */
  const P2_MODOS = [
    ['leitura-completa', 'Leitura completa', 'livro'],
    ['leitura-rapida', 'Leitura rápida', 'raio'],
    ['imagens-diagrama', 'Imagens e diagrama', 'imagem'],
    ['visual-interativo', 'Visual interativo', 'grafico'],
    ['narracao', 'Narração em áudio', 'som'],
    ['conversa', 'Conversa com a AXIA', 'conversa'],
    ['demonstracao-pratica', 'Demonstração prática', 'play'],
    ['exercicios', 'Exercícios', 'alvo'],
    ['projeto-orientado', 'Projeto orientado', 'pasta'],
    ['mapa-mental', 'Mapa mental', 'mapaMental'],
    ['flashcards', 'Flashcards', 'camadas'],
    ['simulacao', 'Simulação', 'dado']
  ];
  const p2ModoNome = id => (P2_MODOS.find(m => m[0] === id) || [id, id])[1];

  /* Conteúdo da aula a partir do que já existe (curso, guia ou disciplina).
     Sem conteúdo real (aula de catálogo), monta um roteiro honesto a partir
     do título/módulo/curso e marca a origem — nunca inventa texto de IA. */
  function p2BlocosDeTexto(texto, tituloBase) {
    const partes = String(texto || '').split(/\n{2,}|\n(?=[-•]\s)/).map(s => s.trim()).filter(Boolean);
    return partes.map((p, i) => ({
      id: 'b' + i,
      heading: p2Corta(p.replace(/^[-•]\s*/, '').split(/[.:—-]/)[0].trim() || (tituloBase + ' · parte ' + (i + 1)), 64),
      text: p.replace(/^[-•]\s*/, '')
    }));
  }
  function p2BlocosRoteiro(titulo, contexto) {
    const t = titulo || 'este assunto';
    return [
      { id: 'b0', heading: 'O que é', text: 'Nesta aula você entende o que é ' + t + (contexto ? ', dentro de ' + contexto : '') + ', com as palavras do dia a dia primeiro e o termo certo depois. Pergunta pra AXIA na conversa se alguma palavra travar.' },
      { id: 'b1', heading: 'Por que importa', text: 'Antes de decorar, vale saber onde ' + t + ' aparece na vida real e o que muda quando você domina isso. É essa ligação que faz o conteúdo ficar.' },
      { id: 'b2', heading: 'Como funciona, passo a passo', text: 'A ideia central de ' + t + ' se divide em passos pequenos. Na demonstração prática você faz um de cada vez, com a AXIA esperando você dizer "já fiz".' },
      { id: 'b3', heading: 'Exemplo guiado', text: 'Um exemplo resolvido devagar mostra o raciocínio, não só o resultado. Nos exercícios você tenta antes de ver a correção — é assim que aprende de verdade.' },
      { id: 'b4', heading: 'Erros comuns', text: 'Quase todo mundo tropeça nos mesmos pontos em ' + t + '. Reconhecer o tropeço antes evita travar no meio e mostra onde pedir dica.' },
      { id: 'b5', heading: 'Resumo pra guardar', text: 'Fecha a aula explicando ' + t + ' com suas palavras, nos flashcards ou na conversa. Se conseguir explicar simples, aprendeu.' }
    ];
  }
  function p2CtxCurso(courseId, mi, ai) {
    const c = qualquerCurso(courseId);
    if (!c) return null;
    const meu = !!meuCurso(courseId);
    const modulos = meu ? c.plano.modulos : trilhaCatalogo(c);
    const modulo = modulos[mi], aula = modulo && modulo.aulas[ai];
    if (!aula) return null;
    const temConteudo = !!(aula.conteudo && String(aula.conteudo).trim().length > 40);
    let blocks = temConteudo ? p2BlocosDeTexto(aula.conteudo, aula.titulo) : [];
    if (blocks.length < 3) blocks = [...blocks, ...p2BlocosRoteiro(aula.titulo, c.title)].slice(0, 6)
      .map((b, i) => ({ ...b, id: 'b' + i }));
    return {
      id: 'curso:' + courseId + ':' + mi + ':' + ai, kind: 'curso',
      sourceKind: meu ? 'curso-criado' : 'curso-pronto', refId: courseId,
      topic: aula.titulo, goal: 'Aprender ' + aula.titulo + ' em ' + c.title,
      contentText: temConteudo ? String(aula.conteudo) : '',
      title: aula.titulo, courseTitle: c.title, moduleTitle: modulo.titulo,
      subtitle: c.title + ' · Módulo ' + (mi + 1) + ' · ' + modulo.titulo,
      blocks, temOriginal: temConteudo,
      origem: temConteudo ? 'Conteúdo da aula' : 'Roteiro montado neste aparelho a partir do título da aula — a explicação completa acontece com a AXIA na conversa.',
      steps: blocks.map(b => b.heading + ': ' + p2PrimeiraFrase(b.text)),
      axiaCtx: { modo: 'curso', tela: 'aula', curso: c.title, aula: aula.titulo }
    };
  }
  function p2CtxGuia(guideId) {
    const g = C.guides.find(x => x.id === guideId);
    if (!g) return null;
    const blocks = [
      { id: 'b0', heading: 'Separa antes', text: g.prepare.join(' · ') + '.' },
      ...g.steps.map((s, i) => ({ id: 'b' + (i + 1), heading: 'Passo ' + (i + 1), text: s })),
      { id: 'b' + (g.steps.length + 1), heading: 'Cuidado', text: g.care },
      { id: 'b' + (g.steps.length + 2), heading: 'Erros comuns', text: g.mistakes.join(' ') }
    ];
    return {
      id: 'guia:' + guideId, kind: 'guia', title: g.title,
      sourceKind: 'guia', refId: guideId, topic: g.title,
      goal: 'Aprender: ' + g.title,
      contentText: [g.title, 'Separa antes: ' + g.prepare.join(', '), ...g.steps, 'Cuidado: ' + g.care, ...g.mistakes].join('\n'),
      courseTitle: 'Mãe, como faz?', moduleTitle: g.area,
      subtitle: 'Mãe, como faz? · ' + g.area + ' · uns ' + g.minutes + ' min',
      blocks, temOriginal: true, origem: 'Conteúdo do guia',
      steps: g.steps.slice(),
      axiaCtx: { modo: 'guia', tela: 'guia', guia: g.title }
    };
  }
  function p2CtxEstudos(subjectId) {
    const est = (typeof estudos !== 'undefined' && estudos) ? estudos : null;
    const s = est && p2Lista(est.subjects).find(x => x.id === subjectId);
    if (!s) return null;
    const materiais = p2Lista(est.materials).filter(m => m.subjectId === subjectId);
    const topicos = p2Lista(est.mastery).filter(m => m.subjectId === subjectId);
    let blocks = [];
    for (const m of materiais) {
      if (m.extractedText) blocks.push(...p2BlocosDeTexto(m.extractedText, m.title));
      else blocks.push({ id: 'm' + blocks.length, heading: m.title, text: 'Material guardado em Meus Estudos' + (m.tags && m.tags.length ? ' (' + m.tags.join(', ') + ')' : '') + '. Pede pra AXIA interpretar ou montar uma aula a partir dele.' });
    }
    for (const t of topicos) blocks.push({ id: 't' + blocks.length, heading: t.topic, text: 'Domínio atual: ' + ({ dominado: 'dominado', revisar: 'pra revisar', 'em-progresso': 'em progresso', 'nao-compreendeu': 'ainda não compreendido' }[t.status] || t.status || 'em progresso') + '. Revisa este tópico no modo que funcionar melhor pra você.' });
    const temReal = blocks.length > 0;
    if (blocks.length < 3) blocks = [...blocks, ...p2BlocosRoteiro(s.name, 'Meus Estudos')].slice(0, 6);
    blocks = blocks.slice(0, 8).map((b, i) => ({ ...b, id: 'b' + i }));
    return {
      id: 'estudos:' + subjectId, kind: 'estudos', title: s.name,
      sourceKind: 'livre', refId: subjectId, topic: s.name,
      goal: 'Estudar ' + s.name + ' em Meus Estudos',
      contentText: materiais.map(m => m.extractedText || '').filter(Boolean).join('\n\n'),
      courseTitle: 'Meus Estudos', moduleTitle: s.teacher ? 'com ' + s.teacher : 'disciplina',
      subtitle: 'Meus Estudos · ' + (materiais.length ? materiais.length + ' material(is)' : 'sem material ainda'),
      blocks, temOriginal: false,
      origem: temReal ? 'Montado dos seus materiais e tópicos de Meus Estudos' : 'Roteiro montado neste aparelho — cadastra um material em Meus Estudos pra aula usar o seu conteúdo.',
      steps: blocks.map(b => b.heading + ': ' + p2PrimeiraFrase(b.text)),
      axiaCtx: { modo: 'estudo', tela: 'estudos', disciplina: s.name }
    };
  }

  function p2UiAula(reg) {
    reg.ui = reg.ui || {};
    reg.ui.visitedModes = p2Lista(reg.ui.visitedModes);
    return reg.ui;
  }
  function p2RegistroAula(ctx) {
    let reg = p2.lessons.find(l => l.id === ctx.id);
    if (!reg) {
      reg = { id: ctx.id, title: ctx.title, topic: ctx.topic || ctx.title, goal: ctx.goal || '',
        level: '', source: { kind: ctx.sourceKind || 'livre', refId: ctx.refId || '', courseId: ctx.kind === 'curso' ? ctx.refId : '', courseTitle: ctx.courseTitle || '' },
        modes: {}, progress: { currentMode: 'leitura-completa', context: {}, modes: {}, overallPercent: 0, status: 'nao-iniciado', updatedAt: null },
        ui: { visitedModes: [], serverKnown: false }, createdAt: p2Agora(), updatedAt: p2Agora() };
      p2.lessons.push(reg);
    }
    reg.modes = reg.modes || {};
    reg.progress = reg.progress || { currentMode: 'leitura-completa', context: {}, modes: {} };
    reg.progress.modes = reg.progress.modes || {};
    if (!P2_MODOS.some(m => m[0] === reg.progress.currentMode)) reg.progress.currentMode = 'leitura-completa';
    p2UiAula(reg);
    return reg;
  }
  /* Conteúdo do modo: servidor (content canônico) ou roteiro deste aparelho. */
  function p2RecServidor(reg, modo) {
    const rec = reg.modes && reg.modes[modo];
    return rec && rec.content ? rec : null;
  }
  function p2BlocosDoModo(ctx, reg, modo) {
    const rec = p2RecServidor(reg, modo);
    if (rec) {
      const c = rec.content;
      let blocks = [];
      if (p2Lista(c.sections).length) blocks = c.sections.map((sec, i) => ({
        id: 'b' + i, heading: sec.heading || ('Parte ' + (i + 1)),
        text: [...p2Lista(sec.paragraphs), ...p2Lista(sec.bullets).map(b => '• ' + b)].join('\n') +
          (sec.checkQuestion ? '\n\nConfere: ' + sec.checkQuestion : '')
      }));
      else if (p2Lista(c.items).length) blocks = c.items.map((t, i) => ({ id: 'b' + i, heading: 'Ideia ' + (i + 1), text: t }));
      else if (p2Lista(c.cards).length) blocks = c.cards.map((x, i) => ({ id: x.id || 'b' + i, heading: x.title || ('Cartão ' + (i + 1)), text: x.detail || x.altText || '' }));
      else if (p2Lista(c.nodes).length) blocks = c.nodes.map((n, i) => ({ id: n.id || 'b' + i, heading: n.label || ('Nó ' + (i + 1)), text: n.detail || p2Lista(n.children).join(' · ') }));
      else if (p2Lista(c.steps).length) blocks = c.steps.map((st, i) => ({ id: st.id || 'b' + i, heading: st.title || ('Passo ' + (i + 1)), text: st.instruction || '' }));
      else if (p2Lista(c.script).length) blocks = c.script.map((t, i) => ({ id: t.id || 'b' + i, heading: t.emphasis || ('Trecho ' + (i + 1)), text: t.text }));
      else if (c.intro) blocks = [{ id: 'b0', heading: c.title || ctx.title, text: c.intro }];
      if (blocks.length) return { blocks, rec,
        origem: rec.provider === 'axia' ? 'Versão montada pela AXIA pra este modo'
          : rec.provider === 'fallback-local' ? 'Versão estrutural do servidor (sem IA agora)' + (rec.limitation ? ' — ' + rec.limitation : '')
          : 'Versão sincronizada da sua conta' };
    }
    return { blocks: ctx.blocks, rec: null, origem: ctx.origem };
  }
  function p2PassosDoModo(ctx, reg, modo) {
    const rec = p2RecServidor(reg, modo);
    if (rec && p2Lista(rec.content.steps).length)
      return rec.content.steps.map(st => [st.title, st.instruction, st.observe ? 'Observa: ' + st.observe : '', st.check ? 'Confere: ' + st.check : '', st.caution ? 'Cuidado: ' + st.caution : ''].filter(Boolean).join(' — '));
    return ctx.steps;
  }
  function p2Flashcards(ctx, reg) {
    const rec = p2RecServidor(reg, 'flashcards');
    if (rec && p2Lista(rec.content.flashcards).length)
      return rec.content.flashcards.map(f => ({ id: f.id, front: f.front, back: f.back }));
    return ctx.blocks.map(b => ({ id: b.id, front: 'O que você lembra de “' + b.heading + '”?', back: p2PrimeiraFrase(b.text) }));
  }
  function p2ProgressoAula(ctx, reg) {
    const ui = p2UiAula(reg);
    const totalBlocos = Math.max(1, ctx.blocks.length);
    const exercicios = p2Exercicios(ctx);
    const acertos = exercicios.filter(e => ui.exercicios && ui.exercicios[e.id] && ui.exercicios[e.id].correct).length;
    const notaServidor = ui.exerciciosServidor && ui.exerciciosServidor.score != null ? ui.exerciciosServidor.score / 100 : null;
    const demoTotal = Math.max(1, p2PassosDoModo(ctx, reg, 'demonstracao-pratica').length);
    const pct = Math.round(
      (ui.visitedModes.length / P2_MODOS.length) * 35 +
      (p2Lista(ui.checkpoints).length / totalBlocos) * 20 +
      (notaServidor != null ? notaServidor : (exercicios.length ? acertos / exercicios.length : 0)) * 20 +
      (p2Lista(ui.flashSei).length / totalBlocos) * 10 +
      (p2Lista(ui.demoDone).length / demoTotal) * 15
    );
    return Math.min(100, pct);
  }
  function p2SalvarAula(ctx, reg) {
    const ui = p2UiAula(reg);
    const totalBlocos = Math.max(1, ctx.blocks.length);
    const percentPorModo = {
      'leitura-completa': Math.round(p2Lista(ui.checkpoints).length / totalBlocos * 100),
      'visual-interativo': Math.round(p2Lista(ui.visualVisited).length / totalBlocos * 100),
      'demonstracao-pratica': Math.round(p2Lista(ui.demoDone).length / Math.max(1, p2PassosDoModo(ctx, reg, 'demonstracao-pratica').length) * 100),
      'flashcards': Math.round(p2Lista(ui.flashSei).length / totalBlocos * 100),
      'exercicios': ui.exerciciosServidor && ui.exerciciosServidor.score != null ? ui.exerciciosServidor.score : undefined,
      'narracao': ui.narracaoFeita ? 100 : undefined,
      'simulacao': ui.simulacao && ui.simulacao.fim ? 100 : undefined
    };
    for (const [modo, percent] of Object.entries(percentPorModo)) {
      if (percent == null) continue;
      const prev = reg.progress.modes[modo] || {};
      reg.progress.modes[modo] = { ...prev, percent: Math.max(prev.percent || 0, percent),
        status: percent >= 100 ? 'concluido' : percent > 0 ? 'em-progresso' : (prev.status || 'nao-iniciado'),
        position: prev.position || '', updatedAt: p2Agora() };
    }
    reg.progress.updatedAt = p2Agora();
    reg.updatedAt = p2Agora();
    p2Salvar();
  }

  /* exercícios/flashcards/simulação derivados do conteúdo real da aula */
  function p2Exercicios(ctx) {
    const blocks = ctx.blocks;
    const mc = blocks.slice(0, 5).map((b, i) => {
      const certa = p2PrimeiraFrase(b.text);
      const outras = blocks.filter((_, j) => j !== i).map(x => p2PrimeiraFrase(x.text));
      const opcoes = [certa, ...outras.slice(0, 2)];
      const giro = p2Hash(ctx.id + b.id) % opcoes.length;
      const embaralhadas = opcoes.slice(giro).concat(opcoes.slice(0, giro));
      return { id: 'mc' + i, tipo: 'escolha', blockId: b.id,
        pergunta: 'Qual ideia combina com “' + b.heading + '” nesta aula?',
        opcoes: embaralhadas, certa: embaralhadas.indexOf(certa),
        explicacao: 'É a ideia central de “' + b.heading + '”: ' + certa };
    });
    const aberta = { id: 'aberta', tipo: 'aberta', blockId: blocks[0].id,
      pergunta: 'Explica com suas palavras, como se fosse pra uma amiga: o que é ' + ctx.title + '?',
      pista: 'Começa por “' + p2Corta(blocks[0].text, 60) + '…” e continua do seu jeito.',
      ideiaCentral: p2PrimeiraFrase(blocks[0].text) + ' ' + p2PrimeiraFrase((blocks[1] || blocks[0]).text) };
    return [...mc, aberta];
  }
  function p2CorrigirExercicio(exercicio, resposta) {
    if (!exercicio || exercicio.tipo !== 'escolha') return { correct: null, feedback: 'Resposta registrada. Compara com a ideia central e marca como foi.' };
    const correct = Number(resposta) === exercicio.certa;
    return { correct, feedback: correct
      ? 'Isso! ' + exercicio.explicacao
      : 'Quase — sem vergonha, errar aqui é o caminho. ' + exercicio.explicacao + ' Tenta de novo ou volta na leitura rápida.' };
  }
  function p2Simulacao(ctx) {
    const b = ctx.blocks;
    return [
      { id: 's0', situacao: 'Você está numa situação real que pede ' + ctx.title + '. O primeiro passo é “' + b[0].heading + '”. O que você faz?',
        opcoes: [
          { texto: 'Começo pelo primeiro passo, com calma', efeito: 'Boa. ' + p2PrimeiraFrase(b[0].text) + ' Um passo de cada vez evita travar.', pontos: 2 },
          { texto: 'Pulo direto pro fim pra ganhar tempo', efeito: 'Arriscado: pular a base costuma cobrar depois. Volta um passo e confere “' + b[0].heading + '”.', pontos: 0 },
          { texto: 'Peço uma dica pra AXIA antes', efeito: 'Vale muito. Dica não é resposta pronta: ela te guia e você continua no comando.', pontos: 1 }
        ] },
      { id: 's1', situacao: 'No meio do caminho aparece um tropeço ligado a “' + (b[Math.min(2, b.length - 1)].heading) + '”. E agora?',
        opcoes: [
          { texto: 'Paro, releio essa parte e tento menor', efeito: 'Isso. Diminuir o passo é estratégia, não derrota. ' + p2PrimeiraFrase(b[Math.min(2, b.length - 1)].text), pontos: 2 },
          { texto: 'Insisto do mesmo jeito, mais rápido', efeito: 'Pressa aqui costuma repetir o erro. Respira, volta uma casa e muda uma coisinha só.', pontos: 0 },
          { texto: 'Anoto a dúvida e sigo pra próxima parte', efeito: 'Funciona pra não travar tudo — só não esquece de voltar na anotação depois.', pontos: 1 }
        ] },
      { id: 's2', situacao: 'Você chegou ao fim e alguém te pergunta como fez. Como você fecha?',
        opcoes: [
          { texto: 'Explico com minhas palavras, simples', efeito: 'Perfeito: explicar simples é a prova de que aprendeu. É assim que o certificado é conquistado: demonstrando.', pontos: 2 },
          { texto: 'Digo que só segui os passos', efeito: 'Seguir passos é começo. Tenta explicar o porquê de um deles — aí vira conhecimento seu.', pontos: 1 },
          { texto: 'Não sei explicar ainda', efeito: 'Tudo bem saber disso. Volta nos flashcards e na conversa com a AXIA e tenta de novo.', pontos: 0 }
        ] }
    ];
  }

  function p2EtapasSimulacao(ctx, reg) {
    const rec = p2RecServidor(reg, 'simulacao');
    if (rec && rec.content.simulation && p2Lista(rec.content.simulation.decisions).length)
      return rec.content.simulation.decisions.map(d => ({ situacao: d.prompt,
        opcoes: d.choices.map(ch => ({ texto: ch.label, efeito: [ch.consequence, ch.reflection].filter(Boolean).join(' '), pontos: 0 })) }));
    return p2Simulacao(ctx);
  }
  /* ---------- painel de modos (dentro da aula/guia/disciplina) ---------- */
  const p2Ui = { lessonCtx: null, visualIdx: 0, flashIdx: 0, flashVirado: false, mapaSel: null, carregandoModo: '', modoTentado: new Set() };
  function p2PainelModosHtml(ctx) {
    const reg = p2RegistroAula(ctx);
    if (!reg.ui.visitedModes.includes(reg.progress.currentMode)) reg.ui.visitedModes.push(reg.progress.currentMode);
    const pct = p2ProgressoAula(ctx, reg);
    const { origem } = p2BlocosDoModo(ctx, reg, reg.progress.currentMode);
    return '<section class="p2-modos" id="p2Modos" aria-label="Modos de aula">' +
      '<div class="p2-modos-cabeca"><div><span class="eyebrow"><i></i> Aprende do seu jeito</span>' +
      '<h2>Modos desta aula</h2><p class="sub">Troca quando quiser, no meio da aula: conteúdo, contexto e progresso ficam. ' + esc(origem) + '.</p></div>' +
      '<div class="p2-progresso-caixa"><strong>' + pct + '%</strong><small>da aula explorada</small>' +
      '<div class="barra-progresso" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da aula"><i style="width:' + pct + '%"></i></div>' +
      '<small>' + reg.ui.visitedModes.length + ' de ' + P2_MODOS.length + ' modos visitados</small></div></div>' +
      '<div class="p2-chips" role="group" aria-label="Escolher modo de aula">' +
      P2_MODOS.map(([id, nome, ic]) => '<button type="button" data-p2-modo="' + id + '" class="' + (reg.progress.currentMode === id ? 'ativo' : '') + '" aria-pressed="' + (reg.progress.currentMode === id) + '">' +
        p2Icone(ic) + '<span>' + nome + '</span>' + (reg.ui.visitedModes.includes(id) && reg.progress.currentMode !== id ? '<i class="p2-visitado" aria-label="já visitado"></i>' : '') + '</button>').join('') +
      '</div>' +
      /* Explicações ilustradas contextuais dentro da aula/disciplina.
         No guia Mãe, quem coloca a barra é o mae.js (sem duplicar). */
      (ctx.kind !== 'guia' && window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
        contexto: 'aula',
        titulo: ctx.title,
        texto: [ctx.courseTitle, ctx.title, ctx.blocks.map(b => b.heading + '. ' + b.text).join(' ').slice(0, 1500)].filter(Boolean).join(' '),
        labels: ctx.blocks.map(b => b.heading),
        exemplos: ctx.blocks.map(b => b.text),
        passos: p2PassosDoModo(ctx, reg, 'demonstracao-pratica'),
      }) : '') +
      (p2Ui.carregandoModo === reg.progress.currentMode ? '<p class="sub" role="status">Pedindo a versão da AXIA pra este modo… se ela não responder, fica o roteiro deste aparelho.</p>' : '') +
      '<div class="p2-modo-corpo" id="p2ModoCorpo">' + p2ModoCorpoHtml(ctx, reg) + '</div>' +
      p2SyncHtml() +
      '</section>';
  }
  function p2ModoCorpoHtml(ctx, reg) {
    const modo = reg.progress.currentMode;
    const { blocks, rec } = p2BlocosDoModo(ctx, reg, modo);
    const ui = reg.ui;
    const intro = rec && rec.content.intro ? '<p class="p2-intro">' + esc(rec.content.intro) + '</p>' : '';
    const objetivos = rec && p2Lista(rec.content.objectives).length
      ? '<ul class="exp-lista">' + rec.content.objectives.map(o => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '';
    if (modo === 'leitura-completa') {
      const feitos = p2Lista(ui.checkpoints);
      return '<h3>' + p2Icone('livro') + ' Leitura completa</h3>' + intro + objetivos +
        (ctx.temOriginal && !rec ? '<p class="sub">O texto completo está logo abaixo. Marca cada parte quando entender — sem pressa.</p>' : '') +
        '<div class="p2-blocos">' + blocks.map(b =>
          '<article class="p2-bloco"><h4>' + esc(b.heading) + '</h4>' +
          (ctx.temOriginal && !rec ? '' : '<p>' + formatarTexto(b.text) + '</p>') +
          '<label class="p2-check"><input type="checkbox" data-p2-checkpoint="' + b.id + '"' + (feitos.includes(b.id) ? ' checked' : '') + '> Entendi esta parte</label></article>').join('') + '</div>' +
        '<p class="sub" role="status">' + feitos.length + ' de ' + blocks.length + ' partes entendidas.</p>';
    }
    if (modo === 'leitura-rapida') {
      const minutos = (rec && rec.content.estimatedMinutes) || Math.max(1, Math.round(blocks.map(b => b.text).join(' ').split(/\s+/).length / 160));
      return '<h3>' + p2Icone('raio') + ' Leitura rápida</h3><p class="sub">O essencial em uns ' + minutos + ' min. Depois, se quiser, volta na leitura completa.</p>' + intro +
        '<ol class="p2-rapida">' + blocks.map(b => '<li><strong>' + esc(b.heading) + '.</strong> ' + esc(p2PrimeiraFrase(b.text)) + '</li>').join('') + '</ol>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-modo-ir="leitura-completa">Ler completo</button>' +
        '<button type="button" class="btn secundario" data-p2-modo-ir="flashcards">Fixar nos flashcards</button></div>';
    }
    if (modo === 'imagens-diagrama') {
      const icones = ['olho', 'alvo', 'camadas', 'estrela', 'coracao', 'bandeira', 'livro', 'faisca'];
      const cards = rec && p2Lista(rec.content.cards).length ? rec.content.cards : null;
      return '<h3>' + p2Icone('imagem') + ' Imagens e diagrama</h3><p class="sub">Cada ideia vira um quadro visual pra guardar na memória. São ilustrações esquemáticas, não fotos.</p>' + intro +
        (rec && rec.content.svg ? '<div class="p2-svg" role="img" aria-label="Diagrama de ' + esc(ctx.title) + '">' + rec.content.svg + '</div>' : '') +
        '<div class="p2-imagens">' + blocks.map((b, i) => {
          const card = cards && cards[i];
          /* Desenho combinado do assunto real do bloco (personagem, objeto,
             cenário e cena do tema), não ícone genérico de decoração. */
          const arte = window.AXJ_ILUSTRADAS
            ? window.AXJ_ILUSTRADAS.svgCombinado({ titulo: b.heading,
                texto: ctx.title + ' ' + b.heading + ' ' + b.text,
                labels: [b.heading],
                alt: (card && card.altText) || ('Ilustração de ' + b.heading + ': ' + p2PrimeiraFrase(b.text)) })
            : p2Icone(icones[i % icones.length]) + '<span>' + String(i + 1).padStart(2, '0') + '</span>';
          return '<figure class="p2-quadro acento-' + (i % 5) + '"><div class="p2-quadro-arte">' + arte +
            '</div><figcaption><strong>' + esc(b.heading) + '</strong><p>' +
            esc(card && card.altText ? card.altText : p2PrimeiraFrase(b.text)) + '</p>' +
            '<small>Ilustração própria do AXJLearn (SVG leve, não é foto).</small></figcaption></figure>';
        }).join('') + '</div>';
    }
    if (modo === 'visual-interativo') {
      const idx = Math.min(p2Ui.visualIdx, blocks.length - 1);
      const visitados = p2Lista(ui.visualVisited);
      const b = blocks[idx];
      return '<h3>' + p2Icone('grafico') + ' Visual interativo</h3><p class="sub">Toca em cada etapa do caminho pra ver a ideia. ' + visitados.length + ' de ' + blocks.length + ' etapas exploradas.</p>' + intro +
        '<div class="p2-fluxo" role="group" aria-label="Etapas da aula">' + blocks.map((x, i) =>
          (i ? '<span class="p2-fluxo-seta" aria-hidden="true">' + icone('seta') + '</span>' : '') +
          '<button type="button" data-p2-visual="' + i + '" class="' + (i === idx ? 'ativo' : '') + (visitados.includes(x.id) ? ' visitado' : '') + '" aria-pressed="' + (i === idx) + '"><b>' + (i + 1) + '</b><span>' + esc(p2Corta(x.heading, 34)) + '</span></button>').join('') + '</div>' +
        '<article class="p2-detalhe" aria-live="polite"><h4>' + esc(b.heading) + '</h4><p>' + formatarTexto(b.text) + '</p>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-visual-nav="-1"' + (idx === 0 ? ' disabled' : '') + '>' + icone('voltar') + ' Anterior</button>' +
        '<button type="button" class="btn" data-p2-visual-nav="1"' + (idx >= blocks.length - 1 ? ' disabled' : '') + '>Próxima etapa ' + icone('seta') + '</button></div></article>';
    }
    if (modo === 'narracao') {
      const temVoz = typeof window.speechSynthesis !== 'undefined' && !!window.speechSynthesis;
      return '<h3>' + p2Icone('som') + ' Narração em áudio</h3>' +
        (temVoz ? '<p class="sub">A voz do seu aparelho lê a aula parte por parte' + (rec ? ' (roteiro montado pra narração)' : '') + '. Dá pra pausar e continuar de onde parou.</p>' +
          '<div class="p2-tts-controles"><button type="button" class="btn grande" data-p2-tts="ouvir">' + icone('play') + ' Ouvir a aula</button>' +
          '<button type="button" class="btn secundario grande" data-p2-tts="pausar">' + p2Icone('pausa') + ' Pausar</button>' +
          '<button type="button" class="btn secundario grande" data-p2-tts="continuar">' + icone('play') + ' Continuar</button>' +
          '<button type="button" class="btn secundario grande" data-p2-tts="parar">' + icone('fechar') + ' Parar</button>' +
          '<label class="p2-tts-velocidade">Velocidade <select id="p2TtsVelocidade" aria-label="Velocidade da narração">' +
          [['0.8', 'Devagar'], ['1', 'Normal'], ['1.25', 'Rápida']].map(([v, r]) => '<option value="' + v + '"' + ((ui.ttsRate || '1') === v ? ' selected' : '') + '>' + r + '</option>').join('') +
          '</select></label></div><p class="sub" id="p2TtsEstado" role="status">Pronta pra ouvir.</p>'
          : '<div class="aviso">Narração não está disponível neste aparelho/navegador. A leitura rápida e os flashcards funcionam igual de bem.</div>') +
        '<ol class="p2-rapida">' + blocks.map((b, i) => '<li data-p2-tts-parte="' + i + '"><strong>' + esc(b.heading) + '.</strong> ' + esc(p2PrimeiraFrase(b.text)) + '</li>').join('') + '</ol>';
    }
    if (modo === 'conversa') {
      const perguntasServidor = rec && p2Lista(rec.content.questions).length ? rec.content.questions.map(q => q.prompt) : null;
      const sugestoes = perguntasServidor || [
        'Me explica ' + ctx.title + ' com um exemplo da vida real, sem dar a resposta pronta dos exercícios.',
        'Travei em ' + ctx.title + '. Me faz uma pergunta de cada vez pra eu destravar.',
        'Quero praticar ' + ctx.title + ': me guia um passo de cada vez e espera eu dizer "já fiz".',
        'Me testa sobre ' + ctx.title + ' com perguntas, uma por vez, e só corrige depois da minha tentativa.'
      ];
      p2Ui.conversaSugestoes = sugestoes;
      return '<h3>' + p2Icone('conversa') + ' Conversa com a AXIA</h3>' + intro +
        '<p class="sub">A conversa abre na bolha, já sabendo que você está nesta aula. Em curso ela guia com perguntas e dicas — sem resposta na lata, pra você aprender de verdade.</p>' +
        '<div class="p2-sugestoes">' + sugestoes.map((s, i) => '<button type="button" data-p2-conversa="' + i + '">' + esc(s) + '</button>').join('') + '</div>' +
        '<div class="acoes"><button type="button" class="btn grande" data-p2-conversa-abrir>' + icone('faisca') + ' Abrir a bolha da AXIA</button></div>';
    }
    if (modo === 'demonstracao-pratica') {
      const passos = p2PassosDoModo(ctx, reg, modo);
      const feitos = p2Lista(ui.demoDone);
      const atual = Math.min(ui.demoStep || 0, passos.length - 1);
      return '<h3>' + p2Icone('play') + ' Demonstração prática</h3><p class="sub">Um passo de cada vez, fazendo junto. Marca “já fiz” pra avançar — a AXIA espera você.</p>' + intro +
        '<div class="barra-progresso" role="progressbar" aria-valuenow="' + feitos.length + '" aria-valuemin="0" aria-valuemax="' + passos.length + '" aria-label="Passos da demonstração"><i style="width:' + Math.round(feitos.length / Math.max(1, passos.length) * 100) + '%"></i></div>' +
        '<ol class="passos p2-demo">' + passos.map((s, i) =>
          '<li class="' + (feitos.includes(i) ? 'feito' : '') + (i === atual ? ' atual' : '') + '">' +
          '<span class="passo-num">' + (i + 1) + '.</span><span class="passo-texto">' + esc(s) + '</span>' +
          (feitos.includes(i) ? '<span class="feito-tag">' + icone('check') + ' feito</span>'
            : i === atual ? '<button type="button" class="btn" data-p2-demo-feito="' + i + '">Já fiz</button>' : '') +
          '</li>').join('') + '</ol>' +
        (feitos.length >= passos.length ? '<div class="aviso ok"><strong>Demonstração completa.</strong> Agora tenta sozinha nos exercícios ou no projeto orientado.</div>' : '') +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-demo-recomecar>' + icone('sincronizar') + ' Recomeçar demonstração</button></div>';
    }
    if (modo === 'exercicios') {
      const doServidor = rec && p2Lista(rec.exercises).length ? rec.exercises : null;
      if (doServidor) {
        const resultado = ui.exerciciosServidor || {};
        const porId = {};
        p2Lista(resultado.results).forEach(r => { porId[r.id] = r; });
        return '<h3>' + p2Icone('alvo') + ' Exercícios com correção</h3>' +
          '<p class="sub">Tenta primeiro, corrige depois — a correção é do servidor e o gabarito não fica no seu aparelho. ' +
          (resultado.score != null ? 'Última nota: ' + resultado.score + '/100' + (resultado.passed ? ' · demonstrado' : ' · revisar e tentar de novo') + '.' : 'Nota mínima pra demonstrar: 70.') + '</p>' + intro +
          doServidor.map(e => {
            const r = porId[e.id];
            const resposta = (ui.exerciciosRespostas || {})[e.id];
            return '<fieldset class="aval-q p2-exercicio"><legend>' + esc(e.prompt) + (e.points ? ' <small>(' + e.points + ' pts)</small>' : '') + '</legend>' +
              (e.type === 'multipla-escolha'
                ? p2Lista(e.options).map((op, i) => '<label class="aval-op"><input type="radio" name="p2exs-' + e.id + '" value="' + i + '"' + (Number(resposta) === i && resposta !== '' && resposta != null ? ' checked' : '') + '> <span>' + esc(op) + '</span></label>').join('')
                : '<label for="p2exs-' + e.id + '">Sua resposta</label><textarea id="p2exs-' + e.id + '" rows="3" placeholder="Com suas palavras…">' + esc(resposta || '') + '</textarea>') +
              (e.hint ? '<div class="acoes"><button type="button" class="btn secundario" data-p2-ex-dica="' + e.id + '">Pedir uma dica</button></div>' +
                ((ui.exerciciosDicas || {})[e.id] ? '<div class="aviso info">Dica: ' + esc(e.hint) + '</div>' : '') : '') +
              (r ? '<div class="aviso ' + (r.correct ? 'ok' : '') + '" role="status">' + esc(r.feedback) + '</div>' : '') +
              '</fieldset>';
          }).join('') +
          (resultado.feedback ? '<div class="aviso ' + (resultado.passed ? 'ok' : 'info') + '" role="status"><strong>' + esc(resultado.feedback) + '</strong></div>' : '') +
          '<div class="acoes"><button type="button" class="btn grande" data-p2-ex-grade>' + icone('check') + ' Corrigir exercícios</button></div>';
      }
      const exercicios = p2Exercicios(ctx);
      const respostas = ui.exercicios || {};
      const acertos = exercicios.filter(e => respostas[e.id] && respostas[e.id].correct).length;
      return '<h3>' + p2Icone('alvo') + ' Exercícios com correção</h3><p class="sub">Tenta primeiro, corrige depois. ' + acertos + ' de ' + exercicios.length + ' dominados. Errar aqui não tira ponto de nada — mostra onde revisar. (Correção neste aparelho; quando o servidor responder, os exercícios vêm dele, sem gabarito no aparelho.)</p>' +
        exercicios.map(e => {
          const r = respostas[e.id] || {};
          if (e.tipo === 'escolha') return '<fieldset class="aval-q p2-exercicio"><legend>' + esc(e.pergunta) + '</legend>' +
            e.opcoes.map((op, i) => '<label class="aval-op"><input type="radio" name="p2ex-' + e.id + '" value="' + i + '"' + (r.resposta === i ? ' checked' : '') + '> <span>' + esc(op) + '</span></label>').join('') +
            '<div class="acoes"><button type="button" class="btn" data-p2-ex-corrigir="' + e.id + '">Corrigir</button></div>' +
            (r.feedback ? '<div class="aviso ' + (r.correct ? 'ok' : '') + '" role="status">' + esc(r.feedback) + '</div>' : '') + '</fieldset>';
          return '<div class="aval-q p2-exercicio"><p><strong>' + esc(e.pergunta) + '</strong></p>' +
            '<label for="p2ex-aberta">Sua explicação</label><textarea id="p2ex-aberta" rows="3" placeholder="Do seu jeito, sem copiar o texto da aula">' + esc(r.texto || '') + '</textarea>' +
            '<div class="acoes"><button type="button" class="btn secundario" data-p2-ex-pista>Pedir uma pista</button>' +
            '<button type="button" class="btn" data-p2-ex-conferir>Conferir com a ideia central</button></div>' +
            (r.pista ? '<div class="aviso info">Pista: ' + esc(e.pista) + '</div>' : '') +
            (r.conferido ? '<div class="aviso" role="status"><strong>Ideia central:</strong> ' + esc(e.ideiaCentral) + '<br>Compara com a sua explicação e marca com honestidade:' +
              '<div class="acoes"><button type="button" class="btn" data-p2-ex-auto="acertei">Expliquei bem</button>' +
              '<button type="button" class="btn secundario" data-p2-ex-auto="quase">Quase lá</button>' +
              '<button type="button" class="btn secundario" data-p2-ex-auto="ainda-nao">Ainda não</button></div></div>' : '') +
            (r.auto ? '<p class="sub" role="status">Você marcou: ' + esc({ acertei: 'expliquei bem', quase: 'quase lá', 'ainda-nao': 'ainda não' }[r.auto]) + '. ' + (r.auto === 'acertei' ? 'Isso é demonstrar aprendizagem.' : 'Volta na leitura rápida ou pede dica na conversa e tenta de novo.') + '</p>' : '') +
            '</div>';
        }).join('');
    }
    if (modo === 'projeto-orientado') {
      const passosServidor = rec && p2Lista(rec.content.steps).length ? p2PassosDoModo(ctx, reg, modo) : null;
      const etapas = passosServidor || ['Escolhe um resultado pequeno usando ' + ctx.title, 'Separa o que você precisa antes de começar', 'Faz a primeira versão, mesmo simples', 'Mostra pra alguém ou testa de verdade', 'Ajusta o que não funcionou', 'Explica o que aprendeu fazendo'];
      const feitos = p2Lista(ui.projetoDone);
      return '<h3>' + p2Icone('pasta') + ' Projeto orientado</h3><p class="sub">Aprende fazendo um resultado de verdade a partir desta aula. Marca cada etapa e anota o que aconteceu.</p>' + intro +
        '<ol class="passos">' + etapas.map((s, i) =>
          '<li class="' + (feitos.includes(i) ? 'feito' : '') + '"><input type="checkbox" data-p2-projeto-etapa="' + i + '" id="p2proj-' + i + '"' + (feitos.includes(i) ? ' checked' : '') + ' aria-label="Etapa ' + (i + 1) + ' feita">' +
          '<label for="p2proj-' + i + '" style="margin:0;font-weight:560"><span class="passo-num">' + (i + 1) + '.</span> <span class="passo-texto">' + esc(s) + '</span></label></li>').join('') + '</ol>' +
        '<label for="p2ProjetoNota">Registro do projeto</label><textarea id="p2ProjetoNota" rows="2" placeholder="O que você fez, o que travou, o que mudou…">' + esc(ui.projetoNota || '') + '</textarea>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-projeto-salvar-nota>' + icone('nota') + ' Guardar registro</button>' +
        '<button type="button" class="btn" data-p2-projeto-criar>' + icone('seta') + ' Continuar no Aprender Fazendo</button></div>';
    }
    if (modo === 'mapa-mental') {
      const sel = blocks.find(b => b.id === p2Ui.mapaSel) || blocks[0];
      const cx = 360, cy = 210;
      const nos = blocks.map((b, i) => {
        const ang = (i / blocks.length) * Math.PI * 2 - Math.PI / 2;
        return { b, x: cx + Math.cos(ang) * 245, y: cy + Math.sin(ang) * 145 };
      });
      return '<h3>' + p2Icone('mapaMental') + ' Mapa mental</h3><p class="sub">A aula inteira num desenho só. Toca num ramo pra ver a ideia dele.</p>' + intro +
        (rec && rec.content.svg ? '<div class="p2-svg" role="img" aria-label="Mapa mental de ' + esc(ctx.title) + '">' + rec.content.svg + '</div>' : '') +
        '<div class="p2-mapa-rolagem"><svg class="p2-mapa-svg" viewBox="0 0 720 420" role="group" aria-label="Mapa mental interativo de ' + esc(ctx.title) + '">' +
        nos.map(n => '<path class="p2-mapa-linha" d="M' + cx + ' ' + cy + ' Q' + ((cx + n.x) / 2) + ' ' + ((cy + n.y) / 2 - 24) + ' ' + n.x + ' ' + n.y + '"/>').join('') +
        nos.map(n => '<g class="p2-mapa-no' + (sel.id === n.b.id ? ' selecionado' : '') + '" data-p2-mapa-no="' + n.b.id + '" tabindex="0" role="button" aria-label="' + esc(n.b.heading) + '">' +
          '<rect x="' + (n.x - 82) + '" y="' + (n.y - 27) + '" width="164" height="54" rx="16"></rect>' +
          '<text x="' + n.x + '" y="' + (n.y + 5) + '" text-anchor="middle">' + esc(p2Corta(n.b.heading, 24)) + '</text></g>').join('') +
        '<g class="p2-mapa-centro"><rect x="' + (cx - 105) + '" y="' + (cy - 34) + '" width="210" height="68" rx="20"></rect>' +
        '<text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle">' + esc(p2Corta(ctx.title, 28)) + '</text></g></svg></div>' +
        '<div class="p2-chips" role="group" aria-label="Ramos do mapa">' + blocks.map(b =>
          '<button type="button" data-p2-mapa-no="' + b.id + '" class="' + (sel.id === b.id ? 'ativo' : '') + '" aria-pressed="' + (sel.id === b.id) + '"><span>' + esc(p2Corta(b.heading, 36)) + '</span></button>').join('') + '</div>' +
        '<article class="p2-detalhe" aria-live="polite"><h4>' + esc(sel.heading) + '</h4><p>' + formatarTexto(sel.text) + '</p></article>';
    }
    if (modo === 'flashcards') {
      const cartoes = p2Flashcards(ctx, reg);
      const idx = Math.min(p2Ui.flashIdx, cartoes.length - 1);
      const cartao = cartoes[idx];
      const sei = p2Lista(ui.flashSei), revisar = p2Lista(ui.flashRevisar);
      return '<h3>' + p2Icone('camadas') + ' Flashcards</h3><p class="sub">Cartão ' + (idx + 1) + ' de ' + cartoes.length + ' · ' + sei.length + ' que você já sabe · ' + revisar.length + ' pra revisar.</p>' +
        '<button type="button" class="p2-flash' + (p2Ui.flashVirado ? ' virado' : '') + '" data-p2-flash-virar aria-label="' + (p2Ui.flashVirado ? 'Ver a pergunta de novo' : 'Virar o cartão e ver a resposta') + '">' +
        (p2Ui.flashVirado
          ? '<small>Resposta</small><strong>' + esc(cartao.back) + '</strong><span>Toca pra voltar</span>'
          : '<small>Pergunta</small><strong>' + esc(cartao.front) + '</strong><p>Responde na cabeça ou em voz alta antes de virar.</p><span>Toca pra virar</span>') +
        '</button>' +
        '<div class="acoes p2-flash-acoes"><button type="button" class="btn secundario" data-p2-flash-nav="-1"' + (idx === 0 ? ' disabled' : '') + '>' + icone('voltar') + ' Anterior</button>' +
        '<button type="button" class="btn escuro" data-p2-flash-marcar="revisar">Revisar depois</button>' +
        '<button type="button" class="btn" data-p2-flash-marcar="sei">' + icone('check') + ' Já sei</button>' +
        '<button type="button" class="btn secundario" data-p2-flash-nav="1"' + (idx >= cartoes.length - 1 ? ' disabled' : '') + '>Próximo ' + icone('seta') + '</button></div>';
    }
    if (modo === 'simulacao') {
      const simServidor = rec && rec.content.simulation && p2Lista(rec.content.simulation.decisions).length ? rec.content.simulation : null;
      const etapas = p2EtapasSimulacao(ctx, reg);
      const sim = ui.simulacao || { etapa: 0, escolhas: [], pontos: 0, fim: false };
      const cabecaSim = simServidor
        ? (simServidor.scenario ? '<p class="p2-intro">' + esc(simServidor.scenario) + '</p>' : '') +
          (p2Lista(simServidor.variables).length ? '<div class="p2-variaveis">' + simServidor.variables.map(v =>
            '<article class="p2-variavel"><strong>' + esc(v.name) + '</strong>' + (v.description ? '<p>' + esc(v.description) + '</p>' : '') +
            p2Lista(v.options).map(o => '<p class="sub">• ' + esc(o.label) + (o.effect ? ' — ' + esc(o.effect) : '') + '</p>').join('') + '</article>').join('') + '</div>' : '')
        : '';
      if (sim.fim) return '<h3>' + p2Icone('dado') + ' Simulação</h3>' + cabecaSim +
        '<div class="aviso ok"><strong>Simulação concluída' + (simServidor ? '' : ': ' + sim.pontos + ' de ' + (etapas.length * 2) + ' pontos de decisão') + '.</strong><br>' +
        (simServidor && p2Lista(simServidor.reflectionQuestions).length
          ? 'Pra refletir: ' + simServidor.reflectionQuestions.map(esc).join(' ')
          : sim.pontos >= 5 ? 'Você decidiu como quem domina o caminho. Que tal demonstrar de verdade no projeto orientado?' : 'Bom treino. Volta na demonstração prática e simula de novo — cada tentativa ensina.') + '</div>' +
        '<div class="acoes"><button type="button" class="btn" data-p2-sim-recomecar>' + icone('sincronizar') + ' Simular de novo</button>' +
        '<button type="button" class="btn secundario" data-p2-modo-ir="demonstracao-pratica">Ir pra demonstração prática</button></div>';
      const etapa = etapas[Math.min(sim.etapa, etapas.length - 1)];
      const ultima = sim.escolhas[sim.escolhas.length - 1];
      return '<h3>' + p2Icone('dado') + ' Simulação</h3><p class="sub">Situação ' + (sim.etapa + 1) + ' de ' + etapas.length + (simServidor ? '' : ' · ' + sim.pontos + ' ponto(s) de decisão') + '. Sem risco: aqui pode errar.</p>' + cabecaSim +
        (ultima ? '<div class="aviso info" role="status"><strong>Consequência:</strong> ' + esc(ultima.efeito) + '</div>' : '') +
        '<article class="p2-detalhe"><h4>' + esc(etapa.situacao) + '</h4>' +
        '<div class="p2-sim-opcoes">' + etapa.opcoes.map((op, i) =>
          '<button type="button" data-p2-sim-escolha="' + i + '">' + esc(op.texto) + '</button>').join('') + '</div></article>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-sim-recomecar>Recomeçar simulação</button></div>';
    }
    return '<p class="sub">Modo não encontrado. Escolhe outro aqui em cima.</p>';
  }
  function p2AtualizarPainel() {
    const ctx = p2Ui.lessonCtx;
    const caixa = $('#p2Modos');
    if (!ctx || !caixa) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = p2PainelModosHtml(ctx);
    caixa.replaceWith(tmp.firstChild);
    p2AplicarOriginal(ctx);
    bindParte2();
  }
  function p2AplicarOriginal(ctx) {
    const reg = p2RegistroAula(ctx);
    $$('[data-p2-original]').forEach(el => { el.hidden = reg.progress.currentMode !== 'leitura-completa'; });
  }
  async function p2GarantirModoServidor(ctx, reg, modo) {
    if (!user || p2Sync.serverMissing || navigator.onLine === false) return;
    if (modo === 'leitura-completa' && ctx.temOriginal) return; /* texto já está na tela */
    if (p2RecServidor(reg, modo)) return;
    const chave = ctx.id + ':' + modo;
    if (p2Ui.modoTentado.has(chave)) return;
    p2Ui.modoTentado.add(chave);
    p2Ui.carregandoModo = modo;
    p2AtualizarPainel();
    try {
      let d;
      if (!reg.ui.serverKnown) {
        d = await api('/api/parte2/lessons', { method: 'POST', body: JSON.stringify({
          id: ctx.id,
          source: { kind: ctx.sourceKind || 'livre', refId: ctx.refId || '', title: ctx.courseTitle || ctx.title,
            topic: ctx.topic || ctx.title, goal: ctx.goal || '', lessonTitle: ctx.title },
          contentText: ctx.contentText || undefined, mode: modo }) });
      } else {
        d = await api('/api/parte2/lessons/' + ctx.id + '/modes/' + modo,
          { method: 'POST', body: '{}' });
      }
      if (d.lesson) {
        const uiLocal = reg.ui;
        Object.assign(reg, d.lesson);
        reg.ui = { ...uiLocal, serverKnown: true };
        reg.updatedAt = Math.max(reg.updatedAt || 0, p2Agora());
        p2SalvarLocal();
      }
    } catch (err) {
      if (err && err.status === 404 && reg.ui.serverKnown) {
        /* aula sumiu no servidor (apagada em outro aparelho): recria na próxima */
        reg.ui.serverKnown = false;
        p2Ui.modoTentado.delete(chave);
      }
      /* sem servidor: fica o roteiro deste aparelho, marcado na origem */
    }
    p2Ui.carregandoModo = '';
    if (p2Ui.lessonCtx && p2Ui.lessonCtx.id === ctx.id) p2AtualizarPainel();
  }
  function p2TrocarModo(ctx, modo) {
    const reg = p2RegistroAula(ctx);
    p2PararNarracao();
    reg.progress.currentMode = modo;
    if (!reg.ui.visitedModes.includes(modo)) reg.ui.visitedModes.push(modo);
    p2Ui.flashVirado = false;
    p2SalvarAula(ctx, reg);
    p2AtualizarPainel();
    p2GarantirModoServidor(ctx, reg, modo);
    if (user && reg.ui.serverKnown && navigator.onLine !== false) {
      const pm = reg.progress.modes[modo] || {};
      api('/api/parte2/lessons/' + ctx.id + '/progress', { method: 'PUT',
        body: JSON.stringify({ mode: modo, percent: pm.percent || 0, status: pm.status || 'em-progresso' }) }).catch(() => {});
    }
  }
  /* ---------- narração (TTS do navegador) ---------- */
  const p2Tts = { ativo: false, idx: 0, ctxId: null };
  function p2PararNarracao() {
    p2Tts.ativo = false;
    if (typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  }
  function p2NarrarParte(ctx, reg, idx) {
    if (typeof window.speechSynthesis === 'undefined' || !window.speechSynthesis) { toast('Narração não está disponível neste aparelho.'); return; }
    const { blocks } = p2BlocosDoModo(ctx, reg, 'narracao');
    if (idx >= blocks.length) {
      p2Tts.ativo = false;
      const estado = $('#p2TtsEstado'); if (estado) estado.textContent = 'Narração concluída. Quer fixar nos flashcards?';
      reg.ui.narracaoFeita = true; p2SalvarAula(ctx, reg);
      return;
    }
    p2Tts.ativo = true; p2Tts.idx = idx; p2Tts.ctxId = ctx.id;
    $$('[data-p2-tts-parte]').forEach(el => el.classList.toggle('p2-tts-atual', +el.dataset.p2TtsParte === idx));
    const estado = $('#p2TtsEstado'); if (estado) estado.textContent = 'Ouvindo parte ' + (idx + 1) + ' de ' + blocks.length + ': ' + blocks[idx].heading;
    const u = new SpeechSynthesisUtterance(blocks[idx].heading + '. ' + String(blocks[idx].text).replace(/[*#_>`]/g, ''));
    u.lang = 'pt-BR';
    u.rate = Number(reg.ui.ttsRate || 1) || 1;
    u.onend = () => { if (p2Tts.ativo && p2Tts.ctxId === ctx.id) p2NarrarParte(ctx, reg, idx + 1); };
    u.onerror = () => { if (p2Tts.ativo) { p2Tts.ativo = false; const e2 = $('#p2TtsEstado'); if (e2) e2.textContent = 'A narração parou neste aparelho. Toca em Ouvir pra tentar de novo.'; } };
    window.speechSynthesis.speak(u);
  }

  /* ---------- Aprender Fazendo: projetos (forma canônica do servidor) ---------- */
  const P2_LIMITACAO_LOCAL = 'Roteiro inicial montado neste aparelho: o servidor ainda não respondeu pra gerar o plano. Edita as etapas do seu jeito — nada aqui é fingido como IA.';
  function p2EtapasProjetoLocal(goal) {
    const g = goal || 'seu projeto';
    return [
      { title: 'Definir o resultado', description: 'Descreve como fica pronto: ' + g + '. Quem vai usar/ver, tamanho, prazo e o que é “bom o bastante” pra primeira versão.', check: 'Você consegue mostrar o resultado esperado em uma frase?' },
      { title: 'Levantar o que já sabe e o que falta', description: 'Lista o que você já tem, o que falta aprender e os materiais/ferramentas disponíveis pra ' + g + '.', check: 'A lista de faltas virou perguntas concretas?' },
      { title: 'Primeira versão pequena', description: 'A menor versão que já funciona de ' + g + '. Simples e funcionando ensina mais que perfeito e parado.', check: 'Existe algo concreto pra olhar, usar ou mostrar?' },
      { title: 'Registrar erros e melhorar', description: 'Anota cada erro com causa provável, muda uma coisa de cada vez e anexa o resultado intermediário.', check: 'Cada melhoria tem registro do antes/depois?' },
      { title: 'Versão caprichada', description: 'Com o que aprendeu, faz a versão boa de ' + g + ', cuidando de acabamento e segurança.', check: 'Você mostraria isso pra outra pessoa sem vergonha?' },
      { title: 'Demonstrar e explicar', description: 'Mostra o resultado e explica as escolhas. Depois faz a verificação de compreensão do projeto.', check: 'Você explica o porquê de cada escolha sem ler roteiro?' }
    ].map((s, i) => ({ id: uid('etapa'), ...s, status: i === 0 ? 'fazendo' : 'pendente',
      concepts: [], materials: [], notes: '', order: i, completedAt: null, updatedAt: p2Agora() }));
  }
  function p2NormalizarProjeto(bruto, goal, origem) {
    const p = (bruto && (bruto.project || bruto.projeto)) || bruto || {};
    const steps = p2Lista(p.steps || p.etapas).map((s, i) => ({
      id: (s && s.id) || uid('etapa'),
      title: (s && (s.title || s.titulo)) || ('Etapa ' + (i + 1)),
      description: (s && (s.description || s.descricao || s.desc)) || '',
      status: ['pendente', 'fazendo', 'feito', 'bloqueado', 'pulado'].includes(s && s.status) ? s.status : (i === 0 ? 'fazendo' : 'pendente'),
      concepts: p2Lista(s && s.concepts), materials: p2Lista(s && s.materials),
      check: (s && s.check) || '', notes: (s && (s.notes || s.note)) || '',
      order: s && s.order != null ? s.order : i,
      completedAt: (s && s.completedAt) || null, updatedAt: (s && s.updatedAt) || p2Agora()
    })).sort((a, b) => a.order - b.order);
    return {
      id: p.id || uid('projeto'),
      title: p.title || p.titulo || ('Projeto: ' + goal),
      goal: p.goal || p.objetivo || goal,
      area: p.area || '', level: p.level || p.nivel || '',
      deadline: typeof p.deadline === 'number' ? p.deadline : null,
      constraints: p.constraints || '',
      materialsAvailable: p2Lista(p.materialsAvailable),
      status: ['planejando', 'fazendo', 'pausado', 'concluido', 'arquivado'].includes(p.status) ? p.status : 'fazendo',
      provider: p.provider || origem, limitation: p.limitation || (origem === 'local' ? P2_LIMITACAO_LOCAL : ''),
      steps: steps.length ? steps : p2EtapasProjetoLocal(goal),
      entries: p2Lista(p.entries), attachments: p2Lista(p.attachments),
      deletedStepIds: p2Lista(p.deletedStepIds), deletedEntryIds: p2Lista(p.deletedEntryIds),
      concepts: p2Lista(p.concepts),
      progressPercent: p.progressPercent != null ? p.progressPercent : 0,
      verification: p.verification || { status: 'nao-verificado', score: null, attempts: 0, lastAt: null, questions: [] },
      evolution: p2Lista(p.evolution),
      ui: p.ui || {},
      createdAt: p.createdAt || p2Agora(), updatedAt: p.updatedAt || p2Agora()
    };
  }
  function p2ProjetoProgresso(proj) {
    const total = Math.max(1, proj.steps.length);
    const feitas = proj.steps.filter(s => s.status === 'feito').length;
    return { feitas, total, pct: proj.progressPercent != null && proj.steps.length ? Math.round(feitas / total * 100) : Math.round(feitas / total * 100) };
  }
  function p2RegistrarEntrada(proj, kind, text, stepId) {
    const entry = { id: uid('registro'), kind, text, stepId: stepId || '', provider: 'local', limitation: '', createdAt: p2Agora(), updatedAt: p2Agora() };
    proj.entries = [...p2Lista(proj.entries), entry].slice(-300);
    return entry;
  }
  const p2Projeto = id => p2.projects.find(p => p.id === id);
  const p2RotuloProvider = provider => provider === 'axia' ? 'montado pela AXIA'
    : provider === 'fallback-local' ? 'roteiro estrutural do servidor (sem IA agora)'
    : provider === 'local' || provider === 'cliente' ? 'roteiro deste aparelho' : '';

  views.fazendo = function () {
    const projetos = [...p2.projects].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return pageHead('Aprender Fazendo', 'O que você quer <em>criar de verdade?</em>',
      'Conta o que quer construir, realizar ou tirar do papel. Você recebe etapas, registra a execução, anexa o resultado, pede feedback e demonstra o que aprendeu fazendo.') +
      p2SyncHtml() +
      '<section class="exp-painel"><h2>Começar um projeto</h2>' +
      '<form id="p2FormProjeto"><label for="p2ProjetoObjetivo">O que você quer criar, construir ou realizar?</label>' +
      '<textarea id="p2ProjetoObjetivo" rows="2" required placeholder="Ex.: montar minha vitrine de afiliados, fazer um bolo de aniversário, criar um joguinho pro celular…"></textarea>' +
      '<div class="exp-form-duas"><div><label for="p2ProjetoContexto">Pra quem / pra quê? (opcional)</label>' +
      '<input type="text" id="p2ProjetoContexto" placeholder="Ex.: pra vender, pra minha família, pro trabalho"></div>' +
      '<div><label for="p2ProjetoMateriais">O que você já tem? (opcional, separa por vírgula)</label>' +
      '<input type="text" id="p2ProjetoMateriais" placeholder="Ex.: celular, panela, tecido, conta no Canva"></div></div>' +
      '<div class="exp-form-duas"><div><label for="p2ProjetoNivel">Seu ponto de partida</label>' +
      '<select id="p2ProjetoNivel"><option value="comecando">Começando do zero</option><option value="ja-sei-um-pouco">Já sei um pouco</option><option value="quero-avancar">Quero avançar</option></select></div>' +
      '<div><label for="p2ProjetoPrazo">Prazo ou ritmo (opcional)</label>' +
      '<input type="text" id="p2ProjetoPrazo" placeholder="Ex.: até sábado, 30 min por dia"></div></div>' +
      '<div class="acoes"><button type="submit" class="btn grande" id="p2ProjetoCriar">' + p2Icone('ferramentas') + ' Montar minhas etapas</button></div>' +
      '<p class="sub">Se o servidor não responder, montamos um roteiro inicial neste aparelho e marcamos isso — você edita tudo.</p></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seus projetos</span><h2>Em andamento e concluídos</h2></div></div>' +
      (projetos.length ? '<div class="grade">' + projetos.map(proj => {
        const pr = p2ProjetoProgresso(proj);
        return '<article class="cartao"><div class="cartao-topo"><span class="area">Projeto</span>' +
          '<span class="selo">' + (proj.status === 'concluido' ? 'CONCLUÍDO' : pr.pct + '%') + '</span></div>' +
          '<h3>' + esc(proj.title) + '</h3><p>' + esc(p2Corta(proj.goal, 140)) + '</p>' +
          '<div class="barra-progresso" role="progressbar" aria-valuenow="' + pr.pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso do projeto"><i style="width:' + pr.pct + '%"></i></div>' +
          '<p class="sub">' + pr.feitas + ' de ' + pr.total + ' etapas · atualizado em ' + p2Data(proj.updatedAt) +
          (p2RotuloProvider(proj.provider) ? ' · ' + p2RotuloProvider(proj.provider) : '') + '</p>' +
          '<div class="acoes"><button type="button" class="btn" data-p2-abrir-projeto="' + proj.id + '">Continuar projeto</button></div></article>';
      }).join('') + '</div>'
        : vazioHtml('pasta', 'Nenhum projeto ainda', 'Escreve aqui em cima o que você quer criar — pode ser qualquer coisa, do bolo ao aplicativo.')) +
      '</section>' + footer();
  };

  views.projeto = function (id) {
    const proj = p2Projeto(id);
    if (!proj) return vazioHtml('pasta', 'Projeto não encontrado', 'Ele pode ter sido apagado neste aparelho.', '<button class="btn" data-p2-nav="fazendo">Aprender Fazendo</button>') + footer();
    return '<div id="p2Detalhe">' + p2ProjetoDetalheHtml(proj) + '</div>' + footer();
  };
  function p2ProjetoDetalheHtml(proj) {
    const pr = p2ProjetoProgresso(proj);
    const ver = proj.verification || {};
    const ui = proj.ui || {};
    const evolucao = p2Lista(proj.entries).filter(e => ['execucao', 'resultado', 'erro', 'melhoria', 'conceito', 'verificacao', 'evolucao'].includes(e.kind)).slice().reverse();
    const feedbacks = p2Lista(proj.entries).filter(e => e.kind === 'feedback-axia' || (e.kind === 'nota' && e.provider === 'local'));
    const anexosLocais = p2Lista(ui.anexosLocais);
    return '<button class="link-seta" data-p2-nav="fazendo">' + icone('voltar') + ' Aprender Fazendo</button>' +
      '<header class="pagina-cabeca" style="padding-top:14px"><span class="eyebrow"><i></i> Projeto orientado' + (ui.prazoTexto ? ' · ' + esc(ui.prazoTexto) : '') + '</span>' +
      '<h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">' + esc(proj.title) + '</h1><p>' + esc(proj.goal) + '</p>' +
      (proj.constraints || proj.materialsAvailable.length ? '<p class="sub">' +
        (proj.constraints ? esc(proj.constraints) : '') +
        (proj.materialsAvailable.length ? ' · Já tenho: ' + esc(proj.materialsAvailable.join(', ')) : '') + '</p>' : '') +
      '</header>' + p2SyncHtml() +
      (proj.limitation ? '<div class="aviso info">' + esc(proj.limitation) + '</div>' : '') +
      '<div class="progresso-linha"><div class="anel" style="--pct:' + pr.pct + '" role="img" aria-label="' + pr.pct + '% do projeto"><div><div><strong>' + pr.pct + '%</strong><br><small>DO PROJETO</small></div></div></div>' +
      '<div><h3>' + pr.feitas + ' de ' + pr.total + ' etapas feitas</h3><p class="sub">' +
      (proj.status === 'concluido' ? 'Projeto concluído — com compreensão demonstrada.'
        : ver.status === 'demonstrado' ? 'Compreensão demonstrada. Termina as etapas pra concluir o projeto.'
        : 'Marca cada etapa, registra como foi e anexa o resultado. Feedback guia, não faz por você.') + '</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-p2-proj-axia>' + icone('faisca') + ' Conversar com a AXIA sobre o projeto</button>' +
      '<button type="button" class="btn secundario" data-p2-proj-editar>' + icone('lapis') + ' Editar</button>' +
      '<button type="button" class="btn secundario" data-p2-proj-apagar>' + icone('lixo') + ' Apagar</button></div></div></div>' +
      '<section class="secao" style="margin-top:30px"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Etapas</span><h2>Um passo de cada vez</h2></div></div>' +
      proj.steps.map((s, i) => {
        const anexosEtapa = p2Lista(proj.attachments).filter(a => a.stepId === s.id);
        const locaisEtapa = anexosLocais.filter(a => a.stepId === s.id);
        const feedbackEtapa = feedbacks.filter(f => f.stepId === s.id).slice(-1)[0];
        return '<article class="modulo p2-etapa' + (s.status === 'feito' ? ' feita' : '') + '"><h3><span class="mod-num">' + String(i + 1).padStart(2, '0') + '</span> ' + esc(s.title) +
        ' <span class="selo' + (s.status === 'feito' ? '' : ' exp-selo-suave') + '">' + ({ feito: 'FEITO', fazendo: 'FAZENDO', pendente: 'A FAZER', bloqueado: 'BLOQUEADO', pulado: 'PULADO' }[s.status] || s.status) + '</span></h3>' +
        (s.description ? '<p>' + esc(s.description) + '</p>' : '') +
        (p2Lista(s.concepts).length ? '<p class="sub">Conceitos: ' + esc(s.concepts.join(' · ')) + '</p>' : '') +
        (s.check ? '<p class="sub"><strong>Confere:</strong> ' + esc(s.check) + '</p>' : '') +
        '<div class="acoes" role="group" aria-label="Estado da etapa ' + (i + 1) + '">' +
        [['pendente', 'A fazer'], ['fazendo', 'Estou fazendo'], ['feito', 'Já fiz']].map(([v, r]) =>
          '<button type="button" class="btn ' + (s.status === v ? '' : 'secundario') + '" data-p2-etapa-status="' + s.id + '|' + v + '" aria-pressed="' + (s.status === v) + '">' + r + '</button>').join('') + '</div>' +
        '<label for="p2-etapa-nota-' + s.id + '">Registro da execução</label>' +
        '<textarea id="p2-etapa-nota-' + s.id + '" rows="2" placeholder="O que você fez, o que travou, o que descobriu…">' + esc(s.notes || '') + '</textarea>' +
        (anexosEtapa.length || locaisEtapa.length ? '<div class="p2-anexos">' +
          anexosEtapa.map(a => '<span class="anexo-chip"><span class="anexo-icone">' + icone('clipe') + '</span><span>' +
            (a.fileUrl ? '<a href="' + esc(a.fileUrl) + '" target="_blank" rel="noopener">' + esc(a.title || 'Resultado anexado') + '</a>' : esc(a.title || 'Resultado anexado')) +
            (a.note ? '<br><small>' + esc(a.note) + '</small>' : '') + '<br><small>guardado nos seus materiais</small></span></span>').join('') +
          locaisEtapa.map(a => '<span class="anexo-chip">' + (a.dataUrl && String(a.type).startsWith('image/')
            ? '<img src="' + a.dataUrl + '" alt="Resultado anexado: ' + esc(a.name) + '">'
            : '<span class="anexo-icone">' + icone('clipe') + '</span>') +
            '<span>' + esc(a.name) + '<br><small>' + esc(a.note || 'guardado neste aparelho, sobe quando o servidor confirmar') + '</small></span></span>').join('') +
          '</div>' : '') +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-etapa-salvar="' + s.id + '">' + icone('nota') + ' Guardar registro</button>' +
        '<label class="btn secundario p2-anexar-rotulo">' + icone('clipe') + ' Anexar resultado<input type="file" class="sr" data-p2-etapa-anexo="' + s.id + '" accept="image/*,.txt,.md,.pdf" aria-label="Anexar resultado da etapa ' + (i + 1) + '"></label>' +
        '<button type="button" class="btn secundario" data-p2-etapa-feedback="' + s.id + '">' + icone('faisca') + ' Pedir feedback</button></div>' +
        (feedbackEtapa ? '<div class="aviso info" role="status"><strong>Feedback' + (feedbackEtapa.provider === 'axia' ? ' da AXIA' : '') + ':</strong> ' + esc(feedbackEtapa.text) +
          (feedbackEtapa.limitation ? '<br><small>' + esc(feedbackEtapa.limitation) + '</small>' : '') + '</div>' : '') +
        '</article>';
      }).join('') +
      '<form id="p2FormEtapa" class="exp-form-linha"><input type="text" id="p2NovaEtapa" placeholder="Adicionar uma etapa sua…" aria-label="Nova etapa do projeto">' +
      '<button type="submit" class="btn secundario">' + icone('mais') + ' Adicionar etapa</button></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Evolução</span><h2>O que já mudou</h2></div></div>' +
      (evolucao.length ? '<ul class="exp-lista">' + evolucao.map(e =>
        '<li><strong>' + p2Data(e.createdAt) + ':</strong> ' + esc(e.text) + '</li>').join('') + '</ul>'
        : '<p class="sub">Sua evolução aparece aqui conforme você marca etapas e registra o caminho.</p>') +
      '<form id="p2FormEvolucao" class="exp-form-linha"><input type="text" id="p2NovaEvolucao" placeholder="Registrar uma evolução… ex.: hoje consegui sozinha" aria-label="Registrar evolução">' +
      '<button type="submit" class="btn secundario">' + icone('grafico') + ' Registrar</button></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Verificação de compreensão</span><h2>Demonstra o que aprendeu</h2></div></div>' +
      '<div class="exp-painel">' + p2VerificacaoHtml(proj) + '</div></section>';
  }
  function p2VerificacaoHtml(proj) {
    const ver = proj.verification || {};
    const ui = proj.ui || {};
    const perguntas = p2Lista(ver.questions).length ? ver.questions : p2Lista(ui.verificacaoPerguntas);
    const respostas = ui.verificacaoRespostas || {};
    const resultado = ui.verificacaoResultado;
    let html = '<p class="sub">Sem resposta na lata: quem explica é você, com suas palavras e exemplos do seu processo. A verificação registra compreensão demonstrada — certificado de curso continua no fluxo de avaliação.</p>';
    if (ver.status === 'demonstrado')
      html += '<div class="aviso ok" role="status"><strong>Compreensão demonstrada' + (ver.score != null ? ' (' + ver.score + '/100)' : '') + '.</strong> Isso é aprender de verdade.</div>';
    else if (ver.status === 'revisar')
      html += '<div class="aviso" role="status"><strong>Ainda revisar' + (ver.score != null ? ' (' + ver.score + '/100)' : '') + '.</strong> Desenvolve as respostas com exemplos concretos e tenta de novo.</div>';
    if (!perguntas.length) {
      html += '<div class="acoes"><button type="button" class="btn grande" data-p2-verify-start>' + icone('premio') + ' Começar verificação</button></div>';
      return html;
    }
    html += perguntas.map((q, i) =>
      '<label for="p2-ver-' + q.id + '">' + (i + 1) + '. ' + esc(q.prompt) + '</label>' +
      '<textarea id="p2-ver-' + q.id + '" rows="3" placeholder="Com suas palavras, com exemplo do que você fez…">' + esc(respostas[q.id] || '') + '</textarea>' +
      (q.hint ? '<p class="sub">Dica: ' + esc(q.hint) + '</p>' : '') +
      (resultado && resultado.porId && resultado.porId[q.id]
        ? '<div class="aviso ' + (resultado.porId[q.id].demonstrated ? 'ok' : '') + '" role="status">' + esc(resultado.porId[q.id].feedback) + '</div>' : '')
    ).join('') +
      '<div class="acoes"><button type="button" class="btn grande" data-p2-verify-enviar>' + icone('premio') + ' Enviar pra verificação</button></div>' +
      (resultado && resultado.local
        ? '<div class="aviso info" role="status"><strong>Respostas registradas neste aparelho.</strong> A verificação do servidor ainda não respondeu; quando responder, você envia de novo e ela corrige. Confere você mesma: explicou como fez, o erro e a correção, e o que faria diferente?</div>' : '');
    return html;
  }
  function p2AtualizarDetalhe() {
    const caixa = $('#p2Detalhe');
    if (!caixa) { render(); return; }
    if (view === 'projeto') { const proj = p2Projeto(param); if (proj) caixa.innerHTML = p2ProjetoDetalheHtml(proj); }
    else if (view === 'trilha') { const tr = p2Trilha(param); if (tr) caixa.innerHTML = p2TrilhaDetalheHtml(tr); }
    bindParte2();
  }

  /* ---------- trilhas (forma canônica do servidor) ---------- */
  function p2NosTrilhaLocal(goal) {
    const g = goal || 'seu objetivo';
    const base = [
      ['Diagnóstico e mapa de ' + p2Corta(g, 48), 'atividade', 'Confere seu ponto de partida: o que já sabe, dificuldades e tempo. A trilha se adapta a isso.', '', 20],
      ['Fundamentos de ' + p2Corta(g, 48), 'conhecimento', 'Ideias-base e vocabulário de ' + g + ', trocando de modo de aula quando travar.', '', 120],
      ['Primeira prática guiada', 'pratica', 'A menor prática real possível em ' + g + ', com a AXIA acompanhando passo a passo.', '', 60],
      ['Aprofundar com aulas em modos', 'curso', 'Aulas sobre os temas que a prática revelar, em leitura, conversa, exercícios e simulação.', '', 240],
      ['Projeto real: ' + p2Corta(g, 48), 'projeto', 'Aprender Fazendo: um projeto seu aplicando ' + g + ', com registros, anexos, feedback e verificação.', '', 300],
      ['Caminho alternativo: aprender ensinando', 'atividade', 'Alternativa ao aprofundamento formal: ensina ' + g + ' pra alguém ou grava explicando; as dúvidas viram revisão.', 'aprofundamento', 90],
      ['Caminho alternativo: imersão prática', 'pratica', 'Alternativa: sessões curtas e frequentes de prática real em ' + g + ', registrando erros e melhorias.', 'aprofundamento', 90],
      ['Demonstração final', 'avaliacao', 'Demonstra o que aprendeu. Certificado só com aprendizagem demonstrada, no fluxo existente.', '', 60]
    ];
    return base.map(([title, type, description, alternativeGroup, estimatedMinutes], i) => ({
      id: uid('no'), title, type, topic: g, description,
      status: i === 0 ? 'em-progresso' : 'nao-iniciado', percent: 0, order: i,
      dependsOn: [], alternativeGroup, ref: { courseId: '', lessonId: '', projectId: '', materialId: '' },
      estimatedMinutes, source: 'local', updatedAt: p2Agora()
    }));
  }
  function p2NormalizarTrilha(bruto, goal, origem) {
    const t = (bruto && (bruto.trail || bruto.trilha)) || bruto || {};
    const nodes = p2Lista(t.nodes || t.nos).map((n, i) => ({
      id: (n && n.id) || uid('no'),
      title: (n && (n.title || n.titulo)) || ('Etapa ' + (i + 1)),
      type: (n && n.type) || 'conhecimento', topic: (n && n.topic) || goal,
      description: (n && (n.description || n.descricao || n.desc)) || '',
      status: ['nao-iniciado', 'em-progresso', 'concluido', 'revisar', 'bloqueado', 'pulado'].includes(n && n.status) ? n.status : 'nao-iniciado',
      percent: n && n.percent != null ? n.percent : (n && n.status === 'concluido' ? 100 : 0),
      order: n && n.order != null ? n.order : i,
      dependsOn: p2Lista(n && n.dependsOn), alternativeGroup: (n && n.alternativeGroup) || '',
      ref: (n && n.ref) || { courseId: (n && n.courseId) || '', lessonId: '', projectId: '', materialId: '' },
      estimatedMinutes: (n && n.estimatedMinutes) || null,
      source: (n && n.source) || origem, updatedAt: (n && n.updatedAt) || p2Agora()
    })).sort((a, b) => a.order - b.order);
    return {
      id: t.id || uid('trilha'),
      title: t.title || t.titulo || ('Trilha: ' + goal),
      goal: t.goal || t.objetivo || goal,
      level: t.level || t.nivel || '', timeAvailable: t.timeAvailable || '',
      interests: p2Lista(t.interests),
      status: ['ativa', 'pausada', 'concluida', 'arquivada'].includes(t.status) ? t.status : 'ativa',
      provider: t.provider || origem, limitation: t.limitation || (origem === 'local' ? P2_LIMITACAO_LOCAL : ''),
      nodes: nodes.length ? nodes : p2NosTrilhaLocal(goal),
      deletedNodeIds: p2Lista(t.deletedNodeIds),
      adaptations: p2Lista(t.adaptations),
      progressPercent: t.progressPercent != null ? t.progressPercent : 0,
      nextNodeId: t.nextNodeId || null,
      ui: t.ui || {},
      createdAt: t.createdAt || p2Agora(), updatedAt: t.updatedAt || p2Agora()
    };
  }
  function p2TrilhaProgresso(tr) {
    const ativos = tr.nodes.filter(n => n.status !== 'pulado');
    const total = Math.max(1, ativos.length);
    const feitos = ativos.filter(n => n.status === 'concluido').length;
    const pct = ativos.length ? Math.round(ativos.reduce((soma, n) => soma + (n.percent || 0), 0) / ativos.length) : 0;
    return { feitos, total, pct, pulados: tr.nodes.length - ativos.length };
  }
  const p2Trilha = id => p2.trails.find(t => t.id === id);
  function p2AdaptarNota(tr, texto, mudancas) {
    tr.adaptations = [...p2Lista(tr.adaptations), { at: p2Agora(), reason: texto, changes: mudancas || [] }].slice(-50);
  }

  views.trilhas = function () {
    const trilhas = [...p2.trails].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return pageHead('Trilhas', 'Um caminho pro <em>objetivo grande</em>',
      'Conta um objetivo amplo — passar num concurso, mudar de profissão, dominar um assunto — e a trilha organiza as etapas com caminhos alternativos. Você reorganiza, pula, volta e personaliza quando quiser.') +
      p2SyncHtml() +
      '<section class="exp-painel"><h2>Criar uma trilha</h2>' +
      '<form id="p2FormTrilha"><label for="p2TrilhaObjetivo">Qual é o objetivo grande?</label>' +
      '<textarea id="p2TrilhaObjetivo" rows="2" required placeholder="Ex.: passar no concurso da prefeitura, aprender inglês pra viajar, virar designer de sobrancelhas…"></textarea>' +
      '<div class="exp-form-duas"><div><label for="p2TrilhaNivel">Seu ponto de partida</label>' +
      '<select id="p2TrilhaNivel"><option value="comecando">Começando do zero</option><option value="ja-sei-um-pouco">Já sei um pouco</option><option value="revisao">Revisão / já estudei</option></select></div>' +
      '<div><label for="p2TrilhaTempo">Tempo por dia</label>' +
      '<select id="p2TrilhaTempo"><option value="15">Uns 15 min</option><option value="30" selected>Uns 30 min</option><option value="60">Uns 60 min</option><option value="120">2 horas ou mais</option></select></div></div>' +
      '<label for="p2TrilhaPrazo">Prazo ou data importante (opcional)</label>' +
      '<input type="text" id="p2TrilhaPrazo" placeholder="Ex.: prova em novembro, sem pressa, até meu aniversário">' +
      '<div class="acoes"><button type="submit" class="btn grande" id="p2TrilhaCriar">' + p2Icone('trilha') + ' Montar minha trilha</button></div>' +
      '<p class="sub">Se o servidor não responder, montamos um roteiro inicial neste aparelho e marcamos isso.</p></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Suas trilhas</span><h2>Caminhos em andamento</h2></div></div>' +
      (trilhas.length ? '<div class="grade">' + trilhas.map(tr => {
        const pr = p2TrilhaProgresso(tr);
        const proximo = tr.nodes.find(n => n.id === tr.nextNodeId) || tr.nodes.find(n => ['em-progresso', 'nao-iniciado', 'revisar'].includes(n.status));
        return '<article class="cartao"><div class="cartao-topo"><span class="area">Trilha</span><span class="selo">' + pr.pct + '%</span></div>' +
          '<h3>' + esc(tr.title) + '</h3><p>' + esc(p2Corta(tr.goal, 140)) + '</p>' +
          '<div class="barra-progresso" role="progressbar" aria-valuenow="' + pr.pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da trilha"><i style="width:' + pr.pct + '%"></i></div>' +
          '<p class="sub">' + pr.feitos + ' de ' + pr.total + ' etapas' + (proximo ? ' · próximo: ' + esc(p2Corta(proximo.title, 60)) : ' · trilha completa') +
          (p2RotuloProvider(tr.provider) ? ' · ' + p2RotuloProvider(tr.provider) : '') + '</p>' +
          '<div class="acoes"><button type="button" class="btn" data-p2-abrir-trilha="' + tr.id + '">Ver trilha</button></div></article>';
      }).join('') + '</div>'
        : vazioHtml('bussola', 'Nenhuma trilha ainda', 'Escreve aqui em cima seu objetivo grande — a trilha quebra ele em etapas que cabem no seu dia.')) +
      '</section>' + footer();
  };

  views.trilha = function (id) {
    const tr = p2Trilha(id);
    if (!tr) return vazioHtml('bussola', 'Trilha não encontrada', 'Ela pode ter sido apagada neste aparelho.', '<button class="btn" data-p2-nav="trilhas">Minhas trilhas</button>') + footer();
    return '<div id="p2Detalhe">' + p2TrilhaDetalheHtml(tr) + '</div>' + footer();
  };
  function p2TrilhaDetalheHtml(tr) {
    const pr = p2TrilhaProgresso(tr);
    const rotuloStatus = { concluido: 'FEITO', 'em-progresso': 'VOCÊ ESTÁ AQUI', 'nao-iniciado': 'A CAMINHO', pulado: 'PULADO POR ENQUANTO', revisar: 'REVISAR', bloqueado: 'BLOQUEADO' };
    const grupos = {};
    tr.nodes.forEach(n => { if (n.alternativeGroup) (grupos[n.alternativeGroup] = grupos[n.alternativeGroup] || []).push(n); });
    return '<button class="link-seta" data-p2-nav="trilhas">' + icone('voltar') + ' Minhas trilhas</button>' +
      '<header class="pagina-cabeca" style="padding-top:14px"><span class="eyebrow"><i></i> Trilha personalizável' +
      (tr.timeAvailable ? ' · ' + esc(tr.timeAvailable) : '') + ((tr.ui && tr.ui.prazoTexto) ? ' · ' + esc(tr.ui.prazoTexto) : '') + '</span>' +
      '<h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">' + esc(tr.title) + '</h1><p>' + esc(tr.goal) + '</p></header>' +
      p2SyncHtml() +
      (tr.limitation ? '<div class="aviso info">' + esc(tr.limitation) + '</div>' : '') +
      '<div class="progresso-linha"><div class="anel" style="--pct:' + pr.pct + '" role="img" aria-label="' + pr.pct + '% da trilha"><div><div><strong>' + pr.pct + '%</strong><br><small>DA TRILHA</small></div></div></div>' +
      '<div><h3>' + pr.feitos + ' de ' + pr.total + ' etapas feitas' + (pr.pulados ? ' · ' + pr.pulados + ' pulada(s) por enquanto' : '') + '</h3>' +
      '<p class="sub">Reorganiza, edita, pula e volta quando quiser: a trilha se adapta a você, não o contrário.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-p2-trilha-adaptar>' + icone('faisca') + ' Adaptar trilha ao meu progresso</button>' +
      '<button type="button" class="btn secundario" data-p2-trilha-editar>' + icone('lapis') + ' Editar trilha</button>' +
      '<button type="button" class="btn secundario" data-p2-trilha-apagar>' + icone('lixo') + ' Apagar</button></div></div></div>' +
      '<section class="secao" style="margin-top:30px"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> O caminho</span><h2>Etapa por etapa</h2></div></div>' +
      '<ol class="p2-trilha">' + tr.nodes.map((n, i) => {
        const irmaos = n.alternativeGroup ? grupos[n.alternativeGroup] : [];
        const escolhido = irmaos.length > 1 && n.status !== 'pulado' && irmaos.some(x => x.id !== n.id && x.status === 'pulado');
        return '<li class="p2-no p2-no-' + n.status + '"><span class="p2-no-ponto" aria-hidden="true">' + (n.status === 'concluido' ? icone('check') : '<b>' + (i + 1) + '</b>') + '</span>' +
        '<article class="p2-no-cartao"><div class="cartao-topo"><span class="area">' + esc(n.type || 'etapa') +
        (n.estimatedMinutes ? ' · uns ' + n.estimatedMinutes + ' min' : '') + '</span>' +
        '<span class="selo' + (n.status === 'concluido' || n.status === 'em-progresso' ? '' : ' exp-selo-suave') + '">' + (rotuloStatus[n.status] || n.status) + '</span></div>' +
        '<h3>' + esc(n.title) + '</h3>' + (n.description ? '<p>' + esc(n.description) + '</p>' : '') +
        (n.percent > 0 && n.status !== 'concluido' ? '<div class="barra-progresso" role="progressbar" aria-valuenow="' + n.percent + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da etapa"><i style="width:' + n.percent + '%"></i></div>' : '') +
        (irmaos.length > 1 ? '<p class="sub">' + icone('bussola') + ' Caminho alternativo: escolhe um entre ' + irmaos.length + ' jeitos' + (escolhido ? ' — este é o seu escolhido.' : '.') + '</p>' : '') +
        '<div class="acoes">' +
        (n.ref && n.ref.courseId ? '<button type="button" class="btn" data-course="' + esc(n.ref.courseId) + '">Abrir curso</button>' : '') +
        (n.ref && n.ref.projectId ? '<button type="button" class="btn" data-p2-abrir-projeto="' + esc(n.ref.projectId) + '">Abrir projeto</button>' : '') +
        (irmaos.length > 1 && n.status === 'pulado' ? '<button type="button" class="btn" data-p2-alt-escolher="' + n.id + '">Escolher este caminho</button>' : '') +
        (n.status !== 'concluido' ? '<button type="button" class="btn" data-p2-no-status="' + n.id + '|concluido">' + icone('check') + ' Marcar feita</button>' : '') +
        (n.status !== 'em-progresso' && n.status !== 'concluido' ? '<button type="button" class="btn secundario" data-p2-no-status="' + n.id + '|em-progresso">Começar aqui</button>' : '') +
        (n.status === 'concluido' ? '<button type="button" class="btn secundario" data-p2-no-status="' + n.id + '|em-progresso">Reabrir etapa</button>' : '') +
        (n.status !== 'pulado' && n.status !== 'concluido' ? '<button type="button" class="btn secundario" data-p2-no-status="' + n.id + '|pulado">Pular por enquanto</button>' : '') +
        '<button type="button" class="btn secundario" data-p2-no-editar="' + n.id + '">' + icone('lapis') + ' Editar</button>' +
        '<button type="button" class="btn secundario" data-p2-no-mover="' + n.id + '|-1" aria-label="Mover etapa pra cima"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="btn secundario" data-p2-no-mover="' + n.id + '|1" aria-label="Mover etapa pra baixo"' + (i === tr.nodes.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="btn secundario" data-p2-no-apagar="' + n.id + '" aria-label="Apagar etapa ' + esc(n.title) + '">' + icone('lixo') + '</button>' +
        '</div></article></li>';
      }).join('') + '</ol>' +
      '<form id="p2FormNo" class="exp-form-linha"><input type="text" id="p2NovoNo" placeholder="Adicionar uma etapa sua na trilha…" aria-label="Nova etapa da trilha">' +
      '<button type="submit" class="btn secundario">' + icone('mais') + ' Adicionar etapa</button></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Adaptação visível</span><h2>Como a trilha mudou com você</h2></div></div>' +
      (p2Lista(tr.adaptations).length ? '<ul class="exp-lista">' + [...tr.adaptations].reverse().map(a =>
        '<li><strong>' + p2Data(a.at) + ':</strong> ' + esc(a.reason) +
        (p2Lista(a.changes).length ? '<br>' + a.changes.map(c => '• ' + esc(c)).join('<br>') : '') + '</li>').join('') + '</ul>'
        : '<p class="sub">Conforme você conclui, pula ou reorganiza etapas, as adaptações ficam registradas aqui — nada muda escondido.</p>') +
      '</section>';
  }
  /* ---------- ações: criar projeto/trilha (servidor ou local honesto) ---------- */
  async function p2CriarProjeto(dados) {
    let proj = null;
    if (user && navigator.onLine !== false && !p2Sync.serverMissing) {
      try {
        const d = await api('/api/parte2/projects', { method: 'POST', body: JSON.stringify({
          goal: dados.goal, title: 'Projeto: ' + p2Corta(dados.goal, 70), level: dados.level,
          constraints: [dados.context, dados.deadline].filter(Boolean).join(' · '),
          materialsAvailable: String(dados.materials || '').split(',').map(x => x.trim()).filter(Boolean)
        }) });
        if (d.project) { proj = p2NormalizarProjeto(d, dados.goal, d.project.provider || 'axia'); proj.ui = { serverKnown: true, prazoTexto: dados.deadline || '' }; }
      } catch { proj = null; }
    }
    if (!proj) {
      proj = p2NormalizarProjeto({ title: 'Projeto: ' + p2Corta(dados.goal, 70),
        constraints: dados.context || '', level: dados.level,
        materialsAvailable: String(dados.materials || '').split(',').map(x => x.trim()).filter(Boolean) }, dados.goal, 'local');
      proj.ui = { serverKnown: false, prazoTexto: dados.deadline || '' };
      p2RegistrarEntrada(proj, 'evolucao', 'Projeto criado com roteiro inicial deste aparelho.');
    }
    p2.projects = [proj, ...p2.projects.filter(p => p.id !== proj.id)];
    await p2Salvar(true);
    toast(proj.provider === 'local' ? 'Projeto criado neste aparelho — sincroniza quando o servidor confirmar.'
      : proj.provider === 'fallback-local' ? 'Projeto criado com roteiro estrutural do servidor (sem IA agora).'
      : 'Projeto criado com a AXIA. Bora fazer!');
    go('projeto', proj.id);
  }
  async function p2CriarTrilha(dados) {
    let tr = null;
    if (user && navigator.onLine !== false && !p2Sync.serverMissing) {
      try {
        const d = await api('/api/parte2/trails', { method: 'POST', body: JSON.stringify({
          goal: dados.goal, title: 'Trilha: ' + p2Corta(dados.goal, 70), level: dados.level,
          timeAvailable: 'uns ' + (dados.dailyMinutes || 30) + ' min por dia' + (dados.deadline ? ' · ' + dados.deadline : '')
        }) });
        if (d.trail) { tr = p2NormalizarTrilha(d, dados.goal, d.trail.provider || 'axia'); tr.ui = { serverKnown: true, prazoTexto: dados.deadline || '' }; }
      } catch { tr = null; }
    }
    if (!tr) {
      tr = p2NormalizarTrilha({ title: 'Trilha: ' + p2Corta(dados.goal, 70), level: dados.level,
        timeAvailable: 'uns ' + (dados.dailyMinutes || 30) + ' min por dia' }, dados.goal, 'local');
      tr.ui = { serverKnown: false, prazoTexto: dados.deadline || '' };
      p2AdaptarNota(tr, 'Trilha criada com roteiro inicial deste aparelho. Ritmo: uns ' + (dados.dailyMinutes || 30) + ' min/dia.');
    }
    p2.trails = [tr, ...p2.trails.filter(t => t.id !== tr.id)];
    await p2Salvar(true);
    toast(tr.provider === 'local' ? 'Trilha criada neste aparelho — sincroniza quando o servidor confirmar.'
      : tr.provider === 'fallback-local' ? 'Trilha criada com roteiro estrutural do servidor (sem IA agora).'
      : 'Trilha criada com a AXIA.');
    go('trilha', tr.id);
  }
  function p2LerAnexo(file, aoTerminar) {
    const anexo = { id: uid('anexo'), name: file.name, type: file.type || '', size: file.size, dataUrl: null, note: '', at: p2Agora() };
    if (file.size > 8 * 1024 * 1024) {
      anexo.note = 'Arquivo grande: ficou guardado só o nome neste aparelho (limite do servidor é 10 MB por arquivo).';
      aoTerminar(anexo); return;
    }
    const leitor = new FileReader();
    leitor.onload = () => { anexo.dataUrl = String(leitor.result || ''); aoTerminar(anexo); };
    leitor.onerror = () => { anexo.note = 'Não consegui ler o arquivo; ficou guardado só o nome.'; aoTerminar(anexo); };
    leitor.readAsDataURL(file);
  }
  /* Anexos locais sobem como material de Meus Estudos quando o servidor confirma. */
  async function p2EnviarAnexosPendentes() {
    if (!user || navigator.onLine === false || p2Sync.serverMissing) return;
    for (const proj of p2.projects) {
      const pendentes = p2Lista(proj.ui && proj.ui.anexosLocais).filter(a => a.dataUrl);
      for (const anexo of pendentes) {
        try {
          const d = await api('/api/parte2/projects/' + encodeURIComponent(proj.id) + '/attachments', { method: 'POST',
            body: JSON.stringify({ file: { name: anexo.name, mime: anexo.type, dataUrl: anexo.dataUrl },
              title: anexo.name, stepId: anexo.stepId || '', note: '' }) });
          if (d.project) {
            const uiLocal = proj.ui;
            Object.assign(proj, p2NormalizarProjeto(d, proj.goal, proj.provider));
            proj.ui = { ...uiLocal, anexosLocais: p2Lista(uiLocal.anexosLocais).filter(a => a.id !== anexo.id), serverKnown: true };
            p2SalvarLocal();
          }
        } catch { return; /* tenta de novo no próximo sync, sem martelar */ }
      }
    }
  }
  function p2FeedbackLocal(proj, etapa) {
    const registro = (etapa.notes || '').trim();
    const temAnexo = p2Lista(proj.attachments).some(a => a.stepId === etapa.id) ||
      p2Lista(proj.ui && proj.ui.anexosLocais).some(a => a.stepId === etapa.id);
    return 'Feedback deste aparelho (o servidor ainda não respondeu): ' +
      (registro ? 'você registrou a execução — isso já é aprender fazendo. ' : 'registra em duas linhas o que você fez, mesmo que tenha travado; é esse registro que mostra a evolução. ') +
      (temAnexo ? 'Resultado anexado: compara com o que você imaginou no começo e anota uma diferença. ' : 'Quando tiver um resultado, anexa foto ou arquivo aqui pra comparar depois. ') +
      'Pergunta pra você pensar: qual foi a parte mais difícil de “' + etapa.title + '” e o que você mudaria na próxima tentativa?';
  }
  function p2PerguntasVerificacaoLocal(proj) {
    const conceitos = p2Lista(proj.concepts).slice(0, 3);
    return [
      { id: 'ver-1', prompt: 'Explica com suas palavras o que você construiu/fez em “' + proj.title + '” e pra que serve.', hint: 'Resultado + finalidade, sem copiar o objetivo.' },
      { id: 'ver-2', prompt: 'Qual foi o maior erro/trava do projeto, qual era a causa e como você corrigiu?', hint: 'Erro, causa e correção — os três.' },
      ...conceitos.map((c, i) => ({ id: 'ver-' + (i + 3), prompt: 'Como o conceito “' + c + '” apareceu no seu projeto? Dá um exemplo concreto do que você fez.', hint: 'Exemplo do seu processo, não definição decorada.' })),
      { id: 'ver-final', prompt: 'Se você fosse refazer “' + proj.title + '” amanhã, o que faria diferente e por quê?', hint: 'Uma mudança concreta com motivo.' }
    ];
  }

  /* ---------- ligações da Parte 2 ---------- */
  function bindParte2() {
    p2LigarSyncRetry();
    $$('[data-p2-nav]').forEach(b => b.onclick = () => go(b.dataset.p2Nav));
    $$('[data-p2-abrir-projeto]').forEach(b => b.onclick = () => go('projeto', b.dataset.p2AbrirProjeto));
    $$('[data-p2-abrir-trilha]').forEach(b => b.onclick = () => go('trilha', b.dataset.p2AbrirTrilha));
    $$('[data-p2-estudo]').forEach(b => b.onclick = () => go('aula-modos', 'estudos|' + b.dataset.p2Estudo));
    $$('[data-p2-criar-projeto-curso]').forEach(b => b.onclick = () => {
      const c = qualquerCurso(b.dataset.p2CriarProjetoCurso);
      if (c) p2CriarProjeto({ goal: 'Aplicar o que aprendi em ' + c.title + ' num resultado de verdade', context: 'Projeto do curso ' + c.title, materials: '', level: 'ja-sei-um-pouco', deadline: '' });
    });
    $$('[data-p2-criar-trilha-curso]').forEach(b => b.onclick = () => {
      const c = qualquerCurso(b.dataset.p2CriarTrilhaCurso);
      if (c) p2CriarTrilha({ goal: 'Dominar ' + c.title + ' e demonstrar o que aprendi', level: 'comecando', dailyMinutes: 30, deadline: '' });
    });

    /* --- modos de aula --- */
    const ctx = p2Ui.lessonCtx;
    if (ctx && $('#p2Modos')) {
      const reg = p2RegistroAula(ctx);
      if (reg.progress.currentMode !== 'leitura-completa') p2GarantirModoServidor(ctx, reg, reg.progress.currentMode);
      p2AplicarOriginal(ctx);
      $$('[data-p2-modo]').forEach(b => b.onclick = () => p2TrocarModo(ctx, b.dataset.p2Modo));
      $$('[data-p2-modo-ir]').forEach(b => b.onclick = () => p2TrocarModo(ctx, b.dataset.p2ModoIr));
      $$('[data-p2-checkpoint]').forEach(ch => ch.onchange = () => {
        const feitos = new Set(p2Lista(reg.ui.checkpoints));
        if (ch.checked) feitos.add(ch.dataset.p2Checkpoint); else feitos.delete(ch.dataset.p2Checkpoint);
        reg.ui.checkpoints = [...feitos];
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-visual]').forEach(b => b.onclick = () => {
        p2Ui.visualIdx = +b.dataset.p2Visual;
        const visitados = new Set(p2Lista(reg.ui.visualVisited));
        visitados.add(ctx.blocks[p2Ui.visualIdx].id);
        reg.ui.visualVisited = [...visitados];
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-visual-nav]').forEach(b => b.onclick = () => {
        p2Ui.visualIdx = Math.min(ctx.blocks.length - 1, Math.max(0, p2Ui.visualIdx + (+b.dataset.p2VisualNav)));
        const visitados = new Set(p2Lista(reg.ui.visualVisited));
        visitados.add(ctx.blocks[p2Ui.visualIdx].id);
        reg.ui.visualVisited = [...visitados];
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-tts]').forEach(b => b.onclick = () => {
        const acao = b.dataset.p2Tts;
        const synth = typeof window.speechSynthesis !== 'undefined' ? window.speechSynthesis : null;
        if (!synth) { toast('Narração não está disponível neste aparelho.'); return; }
        if (acao === 'ouvir') { synth.cancel(); p2NarrarParte(ctx, reg, 0); }
        else if (acao === 'pausar') { synth.pause(); const e = $('#p2TtsEstado'); if (e) e.textContent = 'Narração pausada.'; }
        else if (acao === 'continuar') { synth.resume(); const e = $('#p2TtsEstado'); if (e) e.textContent = 'Continuando a narração…'; }
        else if (acao === 'parar') { p2PararNarracao(); const e = $('#p2TtsEstado'); if (e) e.textContent = 'Narração parada.'; $$('[data-p2-tts-parte]').forEach(el => el.classList.remove('p2-tts-atual')); }
      });
      const vel = $('#p2TtsVelocidade');
      if (vel) vel.onchange = () => { reg.ui.ttsRate = vel.value; p2SalvarAula(ctx, reg); toast('Velocidade guardada pra próxima narração.'); };
      $$('[data-p2-conversa]').forEach(b => b.onclick = () => {
        const textos = p2Ui.conversaSugestoes || [];
        p2ConversarAxia(textos[+b.dataset.p2Conversa] || ('Me ajuda com ' + ctx.title + ', guiando sem dar resposta pronta.'), ctx.axiaCtx);
      });
      $$('[data-p2-conversa-abrir]').forEach(b => b.onclick = () => { setContexto(ctx.axiaCtx); abrirBolha(ctx.axiaCtx); });
      $$('[data-p2-demo-feito]').forEach(b => b.onclick = () => {
        const i = +b.dataset.p2DemoFeito;
        const feitos = new Set(p2Lista(reg.ui.demoDone)); feitos.add(i);
        reg.ui.demoDone = [...feitos];
        reg.ui.demoStep = Math.min(ctx.steps.length - 1, i + 1);
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
        if (feitos.size >= ctx.steps.length) toast('Demonstração completa. Mandou bem!');
      });
      $$('[data-p2-demo-recomecar]').forEach(b => b.onclick = () => {
        reg.ui.demoDone = []; reg.ui.demoStep = 0;
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-ex-corrigir]').forEach(b => b.onclick = () => {
        const exercicio = p2Exercicios(ctx).find(e => e.id === b.dataset.p2ExCorrigir);
        const marcado = document.querySelector('input[name="p2ex-' + exercicio.id + '"]:checked');
        if (!marcado) { toast('Escolhe uma opção primeiro — tentar faz parte.'); return; }
        const resultado = p2CorrigirExercicio(exercicio, marcado.value);
        reg.ui.exercicios = { ...(reg.ui.exercicios || {}),
          [exercicio.id]: { resposta: +marcado.value, correct: resultado.correct, feedback: resultado.feedback, at: p2Agora() } };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      const exPista = $('[data-p2-ex-pista]');
      if (exPista) exPista.onclick = () => {
        reg.ui.exercicios = { ...(reg.ui.exercicios || {}),
          aberta: { ...(reg.ui.exercicios || {}).aberta, texto: ($('#p2ex-aberta') || {}).value || '', pista: true } };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      };
      const exConferir = $('[data-p2-ex-conferir]');
      if (exConferir) exConferir.onclick = () => {
        const texto = (($('#p2ex-aberta') || {}).value || '').trim();
        if (texto.length < 10) { toast('Escreve sua explicação primeiro, do seu jeito — depois a gente confere.'); return; }
        reg.ui.exercicios = { ...(reg.ui.exercicios || {}),
          aberta: { ...(reg.ui.exercicios || {}).aberta, texto, conferido: true } };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      };
      $$('[data-p2-ex-auto]').forEach(b => b.onclick = () => {
        reg.ui.exercicios = { ...(reg.ui.exercicios || {}),
          aberta: { ...(reg.ui.exercicios || {}).aberta, auto: b.dataset.p2ExAuto, correct: b.dataset.p2ExAuto === 'acertei', at: p2Agora() } };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-projeto-etapa]').forEach(ch => ch.onchange = () => {
        const feitos = new Set(p2Lista(reg.ui.projetoDone));
        if (ch.checked) feitos.add(+ch.dataset.p2ProjetoEtapa); else feitos.delete(+ch.dataset.p2ProjetoEtapa);
        reg.ui.projetoDone = [...feitos];
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      const projNota = $('[data-p2-projeto-salvar-nota]');
      if (projNota) projNota.onclick = () => {
        reg.ui.projetoNota = (($('#p2ProjetoNota') || {}).value || '').trim();
        p2SalvarAula(ctx, reg); toast('Registro do projeto guardado.');
      };
      const projCriar = $('[data-p2-projeto-criar]');
      if (projCriar) projCriar.onclick = () => p2CriarProjeto({
        goal: 'Fazer um projeto usando ' + ctx.title, context: 'Projeto orientado da aula ' + ctx.title + ' (' + ctx.courseTitle + ')',
        materials: '', level: 'ja-sei-um-pouco', deadline: '' });
      $$('[data-p2-mapa-no]').forEach(el => {
        const escolher = () => { p2Ui.mapaSel = el.dataset.p2MapaNo; p2AtualizarPainel(); };
        el.onclick = escolher;
        el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(); } };
      });
      $$('[data-p2-ex-dica]').forEach(b => b.onclick = () => {
        reg.ui.exerciciosDicas = { ...(reg.ui.exerciciosDicas || {}), [b.dataset.p2ExDica]: true };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      const exGrade = $('[data-p2-ex-grade]');
      if (exGrade) exGrade.onclick = async () => {
        const rec = p2RecServidor(reg, 'exercicios');
        if (!rec) return;
        const answers = {};
        for (const e of rec.exercises) {
          if (e.type === 'multipla-escolha') {
            const marcado = document.querySelector('input[name="p2exs-' + e.id + '"]:checked');
            if (marcado) answers[e.id] = +marcado.value;
          } else {
            const campo = $('#p2exs-' + e.id);
            if (campo && campo.value.trim()) answers[e.id] = campo.value.trim();
          }
        }
        if (!Object.keys(answers).length) { toast('Responde pelo menos um exercício primeiro — tentar faz parte.'); return; }
        reg.ui.exerciciosRespostas = answers;
        exGrade.disabled = true; exGrade.textContent = 'Corrigindo no servidor…';
        try {
          const d = await api('/api/parte2/lessons/' + ctx.id + '/exercises/grade',
            { method: 'POST', body: JSON.stringify({ mode: 'exercicios', answers }) });
          reg.ui.exerciciosServidor = { score: d.score, passed: d.passed, results: d.results, feedback: d.feedback, at: p2Agora() };
          if (d.progress) reg.progress = { ...reg.progress, ...d.progress, currentMode: 'exercicios' };
          toast(d.passed ? 'Exercícios demonstrados: ' + d.score + '/100.' : 'Nota ' + d.score + '/100 — revisa em outro modo e tenta de novo.');
        } catch (err) {
          toast('Não consegui corrigir no servidor agora (' + err.message + '). Suas respostas ficaram guardadas neste aparelho.');
        }
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      };
      const flashVirar = $('[data-p2-flash-virar]');
      if (flashVirar) flashVirar.onclick = () => { p2Ui.flashVirado = !p2Ui.flashVirado; p2AtualizarPainel(); };
      $$('[data-p2-flash-nav]').forEach(b => b.onclick = () => {
        p2Ui.flashIdx = Math.min(p2Flashcards(ctx, reg).length - 1, Math.max(0, p2Ui.flashIdx + (+b.dataset.p2FlashNav)));
        p2Ui.flashVirado = false; p2AtualizarPainel();
      });
      $$('[data-p2-flash-marcar]').forEach(b => b.onclick = () => {
        const bloco = p2Flashcards(ctx, reg)[Math.min(p2Ui.flashIdx, p2Flashcards(ctx, reg).length - 1)];
        const sei = new Set(p2Lista(reg.ui.flashSei));
        const revisar = new Set(p2Lista(reg.ui.flashRevisar));
        if (b.dataset.p2FlashMarcar === 'sei') { sei.add(bloco.id); revisar.delete(bloco.id); }
        else { revisar.add(bloco.id); sei.delete(bloco.id); }
        reg.ui.flashSei = [...sei]; reg.ui.flashRevisar = [...revisar];
        p2SalvarAula(ctx, reg);
        if (p2Ui.flashIdx < p2Flashcards(ctx, reg).length - 1) p2Ui.flashIdx++;
        p2Ui.flashVirado = false;
        p2AtualizarPainel();
      });
      $$('[data-p2-sim-escolha]').forEach(b => b.onclick = () => {
        const etapas = p2EtapasSimulacao(ctx, reg);
        const sim = reg.ui.simulacao || { etapa: 0, escolhas: [], pontos: 0, fim: false };
        const opcao = etapas[sim.etapa].opcoes[+b.dataset.p2SimEscolha];
        sim.escolhas = [...sim.escolhas, { etapa: sim.etapa, texto: opcao.texto, efeito: opcao.efeito, pontos: opcao.pontos }];
        sim.pontos += opcao.pontos;
        sim.etapa++;
        if (sim.etapa >= etapas.length) sim.fim = true;
        reg.ui.simulacao = sim;
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
      $$('[data-p2-sim-recomecar]').forEach(b => b.onclick = () => {
        reg.ui.simulacao = { etapa: 0, escolhas: [], pontos: 0, fim: false };
        p2SalvarAula(ctx, reg); p2AtualizarPainel();
      });
    }

    /* --- Aprender Fazendo --- */
    const formProjeto = $('#p2FormProjeto');
    if (formProjeto) formProjeto.onsubmit = async e => {
      e.preventDefault();
      const goal = $('#p2ProjetoObjetivo').value.trim();
      if (!goal) return;
      const btn = $('#p2ProjetoCriar'); if (btn) { btn.disabled = true; btn.textContent = 'Montando suas etapas…'; }
      await p2CriarProjeto({ goal, context: $('#p2ProjetoContexto').value.trim(),
        materials: $('#p2ProjetoMateriais').value.trim(), level: $('#p2ProjetoNivel').value,
        deadline: $('#p2ProjetoPrazo').value.trim() });
    };
    if (view === 'projeto') {
      const proj = p2Projeto(param);
      if (proj) {
        proj.ui = proj.ui || {};
        setContexto({ modo: 'pratica', tela: 'projeto', projeto: proj.title });
        const salvarProj = () => {
          proj.updatedAt = p2Agora();
          proj.progressPercent = p2ProjetoProgresso(proj).pct;
          p2Salvar();
        };
        const mesclarProjetoServidor = d => {
          if (!d || !d.project) return;
          const uiLocal = proj.ui;
          Object.assign(proj, p2NormalizarProjeto(d, proj.goal, proj.provider));
          proj.ui = { ...uiLocal, serverKnown: true };
        };
        $$('[data-p2-etapa-status]').forEach(b => b.onclick = () => {
          const [id, status] = b.dataset.p2EtapaStatus.split('|');
          const etapa = proj.steps.find(s => s.id === id);
          if (!etapa) return;
          const nota = $('#p2-etapa-nota-' + id);
          if (nota) etapa.notes = nota.value.trim();
          etapa.status = status; etapa.updatedAt = p2Agora();
          etapa.completedAt = status === 'feito' ? p2Agora() : null;
          if (status === 'feito') p2RegistrarEntrada(proj, 'evolucao', 'Etapa concluída: ' + etapa.title + '.', etapa.id);
          if (proj.steps.every(s => s.status === 'feito') && proj.verification && proj.verification.status === 'demonstrado') proj.status = 'concluido';
          else if (proj.status === 'planejando') proj.status = 'fazendo';
          salvarProj(); p2AtualizarDetalhe();
        });
        $$('[data-p2-etapa-salvar]').forEach(b => b.onclick = () => {
          const etapa = proj.steps.find(s => s.id === b.dataset.p2EtapaSalvar);
          const nota = $('#p2-etapa-nota-' + etapa.id);
          etapa.notes = nota ? nota.value.trim() : etapa.notes;
          etapa.updatedAt = p2Agora();
          if (etapa.notes) p2RegistrarEntrada(proj, 'execucao', etapa.notes, etapa.id);
          salvarProj(); toast('Registro guardado' + (p2Sync.status === 'ok' ? ' e sincronizado.' : ' neste aparelho.'));
        });
        $$('[data-p2-etapa-anexo]').forEach(input => input.onchange = () => {
          const file = input.files && input.files[0];
          if (!file) return;
          const etapa = proj.steps.find(s => s.id === input.dataset.p2EtapaAnexo);
          p2LerAnexo(file, async anexo => {
            anexo.stepId = etapa.id;
            let subiu = false;
            if (user && navigator.onLine !== false && !p2Sync.serverMissing && anexo.dataUrl) {
              try {
                const d = await api('/api/parte2/projects/' + encodeURIComponent(proj.id) + '/attachments', { method: 'POST',
                  body: JSON.stringify({ file: { name: anexo.name, mime: anexo.type, dataUrl: anexo.dataUrl },
                    title: anexo.name, stepId: etapa.id, note: '' }) });
                mesclarProjetoServidor(d);
                subiu = true;
              } catch { subiu = false; }
            }
            if (!subiu) {
              proj.ui.anexosLocais = [...p2Lista(proj.ui.anexosLocais), anexo].slice(-12);
              p2RegistrarEntrada(proj, 'resultado', 'Resultado anexado neste aparelho: ' + anexo.name + '.', etapa.id);
            }
            salvarProj(); p2AtualizarDetalhe();
            toast(subiu ? 'Resultado anexado e guardado nos seus materiais.' : (anexo.note || 'Resultado guardado neste aparelho — sobe quando o servidor confirmar.'));
          });
        });
        $$('[data-p2-etapa-feedback]').forEach(b => b.onclick = async () => {
          const etapa = proj.steps.find(s => s.id === b.dataset.p2EtapaFeedback);
          const nota = $('#p2-etapa-nota-' + etapa.id);
          if (nota && nota.value.trim() && nota.value.trim() !== etapa.notes) {
            etapa.notes = nota.value.trim();
            p2RegistrarEntrada(proj, 'execucao', etapa.notes, etapa.id);
          }
          b.disabled = true; b.textContent = 'Pedindo feedback…';
          let respondeu = false;
          if (user && navigator.onLine !== false && !p2Sync.serverMissing) {
            try {
              await p2Salvar(true); /* garante registros no servidor antes do feedback */
              const d = await api('/api/parte2/projects/' + encodeURIComponent(proj.id) + '/feedback', { method: 'POST',
                body: JSON.stringify({ stepId: etapa.id, question: etapa.notes || '' }) });
              mesclarProjetoServidor(d);
              respondeu = true;
            } catch { respondeu = false; }
          }
          if (!respondeu) {
            const entry = p2RegistrarEntrada(proj, 'nota', p2FeedbackLocal(proj, etapa), etapa.id);
            entry.provider = 'local';
          }
          salvarProj(); p2AtualizarDetalhe();
        });
        const formEtapa = $('#p2FormEtapa');
        if (formEtapa) formEtapa.onsubmit = e => {
          e.preventDefault();
          const titulo = $('#p2NovaEtapa').value.trim(); if (!titulo) return;
          proj.steps.push({ id: uid('etapa'), title: titulo, description: '', status: 'pendente',
            concepts: [], materials: [], check: '', notes: '', order: proj.steps.length, completedAt: null, updatedAt: p2Agora() });
          salvarProj(); p2AtualizarDetalhe();
        };
        const formEvo = $('#p2FormEvolucao');
        if (formEvo) formEvo.onsubmit = e => {
          e.preventDefault();
          const texto = $('#p2NovaEvolucao').value.trim(); if (!texto) return;
          p2RegistrarEntrada(proj, 'evolucao', texto);
          salvarProj(); p2AtualizarDetalhe();
        };
        $$('[data-p2-verify-start]').forEach(b => b.onclick = async () => {
          b.disabled = true; b.textContent = 'Preparando perguntas…';
          let perguntas = null;
          if (user && navigator.onLine !== false && !p2Sync.serverMissing) {
            try {
              await p2Salvar(true);
              const d = await api('/api/parte2/projects/' + encodeURIComponent(proj.id) + '/verify/start', { method: 'POST', body: '{}' });
              if (d.verification) { proj.verification = d.verification; perguntas = d.verification.questions; proj.ui.serverKnown = true; }
            } catch { perguntas = null; }
          }
          if (!perguntas || !perguntas.length) {
            proj.ui.verificacaoPerguntas = p2PerguntasVerificacaoLocal(proj);
            toast('Perguntas montadas neste aparelho — a verificação do servidor acontece quando ele responder.');
          } else {
            proj.ui.verificacaoPerguntas = null;
          }
          proj.ui.verificacaoResultado = null;
          salvarProj(); p2AtualizarDetalhe();
        });
        $$('[data-p2-verify-enviar]').forEach(b => b.onclick = async () => {
          const perguntas = p2Lista(proj.verification && proj.verification.questions).length
            ? proj.verification.questions : p2Lista(proj.ui.verificacaoPerguntas);
          const answers = perguntas.map(q => ({ id: q.id, answer: (($('#p2-ver-' + q.id) || {}).value || '').trim() }));
          if (answers.some(a => a.answer.length < 20)) { toast('Desenvolve cada resposta um pouquinho mais, com exemplo do seu processo — é isso que demonstra.'); return; }
          proj.ui.verificacaoRespostas = Object.fromEntries(answers.map(a => [a.id, a.answer]));
          b.disabled = true; b.textContent = 'Verificando…';
          let resultado = null;
          if (user && navigator.onLine !== false && !p2Sync.serverMissing && p2Lista(proj.verification && proj.verification.questions).length) {
            try {
              const d = await api('/api/parte2/projects/' + encodeURIComponent(proj.id) + '/verify', { method: 'POST',
                body: JSON.stringify({ answers }) });
              mesclarProjetoServidor(d);
              resultado = { score: d.score, passed: d.passed,
                porId: Object.fromEntries(p2Lista(d.results).map(r => [r.id, r])) };
              toast(d.passed ? 'Compreensão demonstrada: ' + d.score + '/100.' : 'Verificação: ' + d.score + '/100 — desenvolve e tenta de novo.');
            } catch { resultado = null; }
          }
          proj.ui.verificacaoResultado = resultado || { local: true, porId: {} };
          if (!resultado) p2RegistrarEntrada(proj, 'nota', 'Respostas da verificação registradas neste aparelho (servidor ainda não confirmou).');
          salvarProj(); p2AtualizarDetalhe();
        });
        $$('[data-p2-proj-axia]').forEach(b => b.onclick = () =>
          p2ConversarAxia('Estou fazendo o projeto "' + proj.title + '" (' + proj.goal + '). Me guia um passo de cada vez, sem fazer por mim: pergunta o que já tentei e me dá a próxima dica.',
            { modo: 'pratica', tela: 'projeto', projeto: proj.title }));
        $$('[data-p2-proj-editar]').forEach(b => b.onclick = () => {
          modal('<h2 style="margin-top:0">Editar projeto</h2>' +
            '<label for="p2EditTitulo">Nome do projeto</label><input type="text" id="p2EditTitulo" value="' + esc(proj.title) + '">' +
            '<label for="p2EditObjetivo">Objetivo</label><textarea id="p2EditObjetivo" rows="2">' + esc(proj.goal) + '</textarea>' +
            '<label for="p2EditPrazo">Prazo ou ritmo</label><input type="text" id="p2EditPrazo" value="' + esc(proj.ui.prazoTexto || '') + '">' +
            '<div class="acoes"><button type="button" class="btn" id="p2EditSalvar">Guardar</button>' +
            '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
          $('#p2EditSalvar').onclick = () => {
            proj.title = $('#p2EditTitulo').value.trim() || proj.title;
            proj.goal = $('#p2EditObjetivo').value.trim() || proj.goal;
            proj.ui.prazoTexto = $('#p2EditPrazo').value.trim();
            salvarProj(); closeModal(); p2AtualizarDetalhe();
          };
        });
        $$('[data-p2-proj-apagar]').forEach(b => b.onclick = () =>
          p2Confirmar('Apagar este projeto?', '“' + proj.title + '” sai deste aparelho e da sua conta quando sincronizar. Não tem desfazer.', () => {
            p2.projects = p2.projects.filter(p => p.id !== proj.id);
            p2Tombstone('projects', proj.id);
            p2Salvar(true); toast('Projeto apagado.'); go('fazendo');
          }));
      }
    }

    /* --- trilhas --- */
    const formTrilha = $('#p2FormTrilha');
    if (formTrilha) formTrilha.onsubmit = async e => {
      e.preventDefault();
      const goal = $('#p2TrilhaObjetivo').value.trim();
      if (!goal) return;
      const btn = $('#p2TrilhaCriar'); if (btn) { btn.disabled = true; btn.textContent = 'Montando sua trilha…'; }
      await p2CriarTrilha({ goal, level: $('#p2TrilhaNivel').value,
        dailyMinutes: +$('#p2TrilhaTempo').value || 30, deadline: $('#p2TrilhaPrazo').value.trim() });
    };
    if (view === 'trilha') {
      const tr = p2Trilha(param);
      if (tr) {
        tr.ui = tr.ui || {};
        setContexto({ modo: 'curso', tela: 'trilha', curso: tr.title });
        const salvarTr = () => {
          tr.nodes.forEach((n, i) => { n.order = i; });
          tr.progressPercent = p2TrilhaProgresso(tr).pct;
          tr.nextNodeId = (tr.nodes.find(n => ['nao-iniciado', 'em-progresso', 'revisar'].includes(n.status)) || {}).id || null;
          tr.updatedAt = p2Agora();
          p2Salvar();
        };
        $$('[data-p2-no-status]').forEach(b => b.onclick = () => {
          const [id, status] = b.dataset.p2NoStatus.split('|');
          const no = tr.nodes.find(n => n.id === id);
          if (!no) return;
          no.status = status;
          no.percent = status === 'concluido' ? 100 : status === 'em-progresso' ? Math.max(no.percent || 0, 10) : no.percent || 0;
          no.updatedAt = p2Agora();
          if (status === 'concluido') {
            const proximo = tr.nodes.find(n => n.status === 'nao-iniciado');
            if (proximo) proximo.status = 'em-progresso';
            p2AdaptarNota(tr, 'Etapa concluída: ' + no.title + '.' + (proximo ? ' Próxima sugerida: ' + proximo.title + '.' : ' Trilha completa — hora de demonstrar!'));
          } else if (status === 'pulado') {
            p2AdaptarNota(tr, 'Etapa pulada por enquanto: ' + no.title + '. Ela continua na trilha pra quando fizer sentido voltar.');
          } else if (status === 'em-progresso') {
            p2AdaptarNota(tr, 'Você escolheu começar/retomar por: ' + no.title + '.');
          }
          salvarTr(); p2AtualizarDetalhe();
        });
        $$('[data-p2-alt-escolher]').forEach(b => b.onclick = () => {
          const no = tr.nodes.find(n => n.id === b.dataset.p2AltEscolher);
          if (!no || !no.alternativeGroup) return;
          tr.nodes.forEach(n => {
            if (n.alternativeGroup !== no.alternativeGroup) return;
            n.status = n.id === no.id ? 'em-progresso' : 'pulado';
            n.updatedAt = p2Agora();
          });
          p2AdaptarNota(tr, 'Caminho alternativo escolhido: ' + no.title + ' (os outros jeitos ficaram pulados, dá pra trocar).');
          salvarTr(); p2AtualizarDetalhe();
        });
        $$('[data-p2-no-mover]').forEach(b => b.onclick = () => {
          const [id, delta] = b.dataset.p2NoMover.split('|');
          const i = tr.nodes.findIndex(n => n.id === id);
          const j = i + (+delta);
          if (i < 0 || j < 0 || j >= tr.nodes.length) return;
          [tr.nodes[i], tr.nodes[j]] = [tr.nodes[j], tr.nodes[i]];
          tr.nodes.forEach(n => { n.updatedAt = p2Agora(); });
          p2AdaptarNota(tr, 'Trilha reorganizada por você: “' + tr.nodes[j].title + '” mudou de lugar.');
          salvarTr(); p2AtualizarDetalhe();
        });
        $$('[data-p2-no-editar]').forEach(b => b.onclick = () => {
          const no = tr.nodes.find(n => n.id === b.dataset.p2NoEditar);
          if (!no) return;
          modal('<h2 style="margin-top:0">Editar etapa</h2>' +
            '<label for="p2NoTitulo">Nome da etapa</label><input type="text" id="p2NoTitulo" value="' + esc(no.title) + '">' +
            '<label for="p2NoDesc">Descrição</label><textarea id="p2NoDesc" rows="3">' + esc(no.description || '') + '</textarea>' +
            '<div class="acoes"><button type="button" class="btn" id="p2NoSalvar">Guardar</button>' +
            '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
          $('#p2NoSalvar').onclick = () => {
            no.title = $('#p2NoTitulo').value.trim() || no.title;
            no.description = $('#p2NoDesc').value.trim();
            no.updatedAt = p2Agora();
            p2AdaptarNota(tr, 'Etapa personalizada por você: ' + no.title + '.');
            salvarTr(); closeModal(); p2AtualizarDetalhe();
          };
        });
        $$('[data-p2-no-apagar]').forEach(b => b.onclick = () => {
          const no = tr.nodes.find(n => n.id === b.dataset.p2NoApagar);
          if (!no) return;
          p2Confirmar('Apagar esta etapa?', '“' + no.title + '” sai da trilha. Dá pra adicionar de novo quando quiser.', () => {
            tr.nodes = tr.nodes.filter(n => n.id !== no.id);
            tr.deletedNodeIds = [...p2Lista(tr.deletedNodeIds), no.id].slice(-300);
            p2AdaptarNota(tr, 'Etapa removida por você: ' + no.title + '.');
            salvarTr(); p2AtualizarDetalhe();
          });
        });
        const formNo = $('#p2FormNo');
        if (formNo) formNo.onsubmit = e => {
          e.preventDefault();
          const titulo = $('#p2NovoNo').value.trim(); if (!titulo) return;
          tr.nodes.push({ id: uid('no'), title: titulo, type: 'atividade', topic: tr.goal, description: '',
            status: 'nao-iniciado', percent: 0, order: tr.nodes.length, dependsOn: [], alternativeGroup: '',
            ref: { courseId: '', lessonId: '', projectId: '', materialId: '' }, estimatedMinutes: null,
            source: 'manual', updatedAt: p2Agora() });
          p2AdaptarNota(tr, 'Etapa sua adicionada: ' + titulo + '.');
          salvarTr(); p2AtualizarDetalhe();
        };
        $$('[data-p2-trilha-adaptar]').forEach(b => b.onclick = async () => {
          b.disabled = true; b.textContent = 'Adaptando…';
          let adaptou = false;
          if (user && navigator.onLine !== false && !p2Sync.serverMissing) {
            try {
              await p2Salvar(true);
              const pr = p2TrilhaProgresso(tr);
              const d = await api('/api/parte2/trails/' + encodeURIComponent(tr.id) + '/adapt', { method: 'POST',
                body: JSON.stringify({ reason: 'progresso ' + pr.pct + '%, ' + pr.pulados + ' etapa(s) pulada(s)' }) });
              if (d.trail) {
                const uiLocal = tr.ui;
                Object.assign(tr, p2NormalizarTrilha(d, tr.goal, tr.provider));
                tr.ui = { ...uiLocal, serverKnown: true };
                adaptou = true;
                const mudancas = d.adaptation && p2Lista(d.adaptation.changes);
                toast(mudancas && mudancas.length ? 'Trilha adaptada: ' + mudancas[0] : 'Trilha conferida — nenhuma mudança necessária agora.');
              }
            } catch { adaptou = false; }
          }
          if (!adaptou) {
            p2AdaptarNota(tr, 'Adaptação pedida: o servidor ainda não respondeu, então a trilha ficou como está — você pode reorganizar, pular e editar aqui mesmo.');
            salvarTr(); p2AtualizarDetalhe();
            p2ConversarAxia('Minha trilha é "' + tr.title + '" (' + tr.goal + '). Como você adaptaria as próximas etapas pro meu ritmo, sem apagar o que já fiz?',
              { modo: 'curso', tela: 'trilha', curso: tr.title });
            return;
          }
          tr.updatedAt = p2Agora(); p2SalvarLocal(); p2AtualizarDetalhe();
        });
        $$('[data-p2-trilha-editar]').forEach(b => b.onclick = () => {
          modal('<h2 style="margin-top:0">Editar trilha</h2>' +
            '<label for="p2TrTitulo">Nome da trilha</label><input type="text" id="p2TrTitulo" value="' + esc(tr.title) + '">' +
            '<label for="p2TrObjetivo">Objetivo grande</label><textarea id="p2TrObjetivo" rows="2">' + esc(tr.goal) + '</textarea>' +
            '<label for="p2TrTempo">Tempo disponível</label><input type="text" id="p2TrTempo" value="' + esc(tr.timeAvailable || '') + '">' +
            '<label for="p2TrPrazo">Prazo ou data importante</label><input type="text" id="p2TrPrazo" value="' + esc(tr.ui.prazoTexto || '') + '">' +
            '<div class="acoes"><button type="button" class="btn" id="p2TrSalvar">Guardar</button>' +
            '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
          $('#p2TrSalvar').onclick = () => {
            tr.title = $('#p2TrTitulo').value.trim() || tr.title;
            tr.goal = $('#p2TrObjetivo').value.trim() || tr.goal;
            tr.timeAvailable = $('#p2TrTempo').value.trim();
            tr.ui.prazoTexto = $('#p2TrPrazo').value.trim();
            p2AdaptarNota(tr, 'Trilha personalizada por você (nome, objetivo ou ritmo).');
            salvarTr(); closeModal(); p2AtualizarDetalhe();
          };
        });
        $$('[data-p2-trilha-apagar]').forEach(b => b.onclick = () =>
          p2Confirmar('Apagar esta trilha?', '“' + tr.title + '” sai deste aparelho e da sua conta quando sincronizar. Não tem desfazer.', () => {
            p2.trails = p2.trails.filter(t => t.id !== tr.id);
            p2Tombstone('trails', tr.id);
            p2Salvar(true); toast('Trilha apagada.'); go('trilhas');
          }));
      }
    }
  }
  /* ---------- integração com as telas existentes (sem duplicar) ---------- */
  const p2InserirAntesRodape = (html, bloco) => {
    const i = html.lastIndexOf('<footer class="rodape-site">');
    return i >= 0 ? html.slice(0, i) + bloco + html.slice(i) : html + bloco;
  };
  function p2SecaoInicio() {
    const projetos = p2.projects.filter(p => p.status !== 'concluido');
    const trilhas = p2.trails;
    const proximoProjeto = [...projetos].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    const proximaTrilha = [...trilhas].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    return '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Aprender do seu jeito</span>' +
      '<h2>Modos de aula, projetos e trilhas</h2></div></div><div class="continuar-grade">' +
      '<article class="continuar-card axia-card"><span class="area">Modos de aula</span><h3>' + p2Icone('camadas') + ' Troca no meio da aula</h3>' +
      '<p>Leitura, imagens, narração, conversa, demonstração, exercícios, mapa mental, flashcards, simulação e mais — dentro de qualquer aula ou guia, sem perder o progresso.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-nav="explorar">Abrir um curso</button></div></article>' +
      '<article class="continuar-card curso-card"><span class="area">Aprender Fazendo</span><h3>' + p2Icone('ferramentas') + ' Criar de verdade</h3>' +
      '<p>' + (proximoProjeto ? 'Continua “' + esc(p2Corta(proximoProjeto.title, 60)) + '” — ' + p2ProjetoProgresso(proximoProjeto).pct + '% feito, com registro e feedback.'
        : 'Conta o que quer construir e recebe etapas com registro, resultado anexado e feedback.') + '</p>' +
      '<div class="acoes"><button type="button" class="btn" data-p2-nav="fazendo">' + (proximoProjeto ? 'Continuar projeto' : 'Começar um projeto') + '</button></div></article>' +
      '<article class="continuar-card mae-card"><span class="area">Trilhas</span><h3>' + p2Icone('trilha') + ' Objetivo grande, passo a passo</h3>' +
      '<p>' + (proximaTrilha ? 'Sua trilha “' + esc(p2Corta(proximaTrilha.title, 60)) + '” está em ' + p2TrilhaProgresso(proximaTrilha).pct + '% — com caminhos alternativos.'
        : 'Um caminho com etapas e alternativas pro objetivo que não cabe numa aula só.') + '</p>' +
      '<div class="acoes"><button type="button" class="btn escuro" data-p2-nav="trilhas">' + (proximaTrilha ? 'Ver minha trilha' : 'Criar uma trilha') + '</button></div></article>' +
      '</div>' + p2SyncHtml() + '</section>';
  }
  const p2InicioOriginal = views.inicio;
  views.inicio = function () { return p2InserirAntesRodape(p2InicioOriginal(), p2SecaoInicio()); };
  const p2EspacoOriginal = views.espaco;
  views.espaco = function () { return p2InserirAntesRodape(p2EspacoOriginal(), p2SecaoInicio()); };

  const p2AulaOriginal = views.aula;
  views.aula = function (chave) {
    const [id, miS, aiS] = String(chave || '').split('|');
    const ctx = p2CtxCurso(id, +miS, +aiS);
    let html = p2AulaOriginal(chave);
    if (!ctx) { p2Ui.lessonCtx = null; return html; }
    p2Ui.lessonCtx = ctx;
    p2Ui.visualIdx = 0; p2Ui.flashIdx = 0; p2Ui.flashVirado = false; p2Ui.mapaSel = null;
    const painel = p2PainelModosHtml(ctx);
    if (html.includes('<div class="conteudo">'))
      html = html.replace('<div class="conteudo">', painel + '<div class="conteudo" data-p2-original>');
    else html = p2InserirAntesRodape(html, painel);
    return html;
  };
  const p2GuiaOriginal = views.guia;
  views.guia = function (id) {
    const ctx = p2CtxGuia(id);
    let html = p2GuiaOriginal(id);
    if (!ctx) { p2Ui.lessonCtx = null; return html; }
    p2Ui.lessonCtx = ctx;
    p2Ui.visualIdx = 0; p2Ui.flashIdx = 0; p2Ui.flashVirado = false; p2Ui.mapaSel = null;
    const painel = p2PainelModosHtml(ctx);
    if (html.includes('<ol class="passos">'))
      html = html.replace('<ol class="passos">', painel + '<ol class="passos" data-p2-original>');
    else html = p2InserirAntesRodape(html, painel);
    return html;
  };
  views['aula-modos'] = function (chave) {
    const [tipo, id] = String(chave || '').split('|');
    const ctx = tipo === 'estudos' ? p2CtxEstudos(id) : null;
    if (!ctx) return vazioHtml('livro', 'Disciplina não encontrada', 'Volta pra Meus Estudos e escolhe de novo.', '<button class="btn" data-nav="estudos">Meus Estudos</button>') + footer();
    p2Ui.lessonCtx = ctx;
    p2Ui.visualIdx = 0; p2Ui.flashIdx = 0; p2Ui.flashVirado = false; p2Ui.mapaSel = null;
    return '<div class="aula-corpo"><button class="link-seta" data-nav="estudos">' + icone('voltar') + ' Meus Estudos</button>' +
      '<header class="pagina-cabeca" style="padding-top:14px"><span class="eyebrow"><i></i> ' + esc(ctx.subtitle) + '</span>' +
      '<h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">' + esc(ctx.title) + '</h1>' +
      '<p>Estuda esta disciplina do seu jeito: troca o modo quando quiser, sem perder o progresso. Em estudo a AXIA guia sem resposta na lata.</p></header>' +
      p2PainelModosHtml(ctx) + '</div>' + footer();
  };
  const p2CursoOriginal = views.curso;
  views.curso = function (id) {
    const c = qualquerCurso(id);
    let html = p2CursoOriginal(id);
    if (!c) return html;
    const bloco = '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Aprender do seu jeito</span>' +
      '<h2>Modos, projeto e trilha deste curso</h2></div></div><div class="continuar-grade">' +
      '<article class="continuar-card axia-card"><span class="area">Modos de aula</span><h3>' + p2Icone('camadas') + ' 12 jeitos de estudar</h3>' +
      '<p>Abre qualquer aula aqui em cima e troca o modo no meio: leitura, narração, exercícios, flashcards, simulação e mais, com progresso guardado.</p></article>' +
      '<article class="continuar-card curso-card"><span class="area">Aprender Fazendo</span><h3>' + p2Icone('ferramentas') + ' Projeto deste curso</h3>' +
      '<p>Transforma o curso num resultado de verdade, com etapas, registro, resultado anexado e feedback.</p>' +
      '<div class="acoes"><button type="button" class="btn" data-p2-criar-projeto-curso="' + esc(id) + '">Criar projeto do curso</button></div></article>' +
      '<article class="continuar-card mae-card"><span class="area">Trilha</span><h3>' + p2Icone('trilha') + ' Caminho até dominar</h3>' +
      '<p>Etapas com caminhos alternativos até demonstrar o que aprendeu em ' + esc(c.title) + '.</p>' +
      '<div class="acoes"><button type="button" class="btn escuro" data-p2-criar-trilha-curso="' + esc(id) + '">Criar trilha do curso</button></div></article>' +
      '</div></section>';
    return p2InserirAntesRodape(html, bloco);
  };
  if (typeof views.estudos === 'function') {
    const p2EstudosOriginal = views.estudos;
    views.estudos = function () {
      const est = (typeof estudos !== 'undefined' && estudos) ? estudos : null;
      const disciplinas = est ? p2Lista(est.subjects) : [];
      const bloco = '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Modos de aula</span>' +
        '<h2>Estudar cada disciplina do seu jeito</h2></div></div>' +
        (disciplinas.length
          ? '<p class="sub" style="margin-bottom:12px">Leitura, narração, exercícios com correção, mapa mental, flashcards, simulação e mais — montados dos seus materiais e tópicos, com progresso guardado.</p>' +
            '<div class="p2-chips" role="group" aria-label="Disciplina pra estudar nos modos de aula">' +
            disciplinas.map(s => '<button type="button" data-p2-estudo="' + esc(s.id) + '">' + p2Icone('camadas') + '<span>' + esc(s.name) + '</span></button>').join('') + '</div>'
          : '<p class="sub">Cadastra uma disciplina aqui em Meus Estudos e ela ganha os 12 modos de aula, montados dos seus materiais.</p>') +
        '<div class="acoes"><button type="button" class="btn secundario" data-p2-nav="fazendo">' + p2Icone('ferramentas') + ' Aprender Fazendo</button>' +
        '<button type="button" class="btn secundario" data-p2-nav="trilhas">' + p2Icone('trilha') + ' Minhas trilhas</button></div></section>';
      return p2InserirAntesRodape(p2EstudosOriginal(), bloco);
    };
  }

  const p2BindViewOriginal = bindView;
  bindView = function () { p2BindViewOriginal(); bindParte2(); };
  const p2RenderOriginal = render;
  render = function () {
    if (!['aula', 'guia', 'aula-modos'].includes(view)) { p2PararNarracao(); p2Ui.lessonCtx = null; }
    p2RenderOriginal();
    const mais = $$('#menuInferior button').find(b => b.dataset.nav === 'mais');
    if (mais && ['fazendo', 'projeto', 'trilhas', 'trilha'].includes(view)) mais.classList.add('ativo');
  };
  const p2AbrirMaisOriginal = abrirMais;
  abrirMais = function () {
    p2AbrirMaisOriginal();
    const caixa = $('#modalCaixa .folha-itens');
    if (!caixa) return;
    const item = (nav, ic, titulo, sub) => '<button type="button" class="folha-item" data-p2-nav="' + nav + '">' +
      '<span class="folha-icone">' + p2Icone(ic) + '</span><span>' + titulo + '<small>' + sub + '</small></span>' + icone('seta', 'seta') + '</button>';
    caixa.insertAdjacentHTML('beforeend',
      item('fazendo', 'ferramentas', 'Aprender Fazendo', 'Projetos com etapas, resultado e feedback') +
      item('trilhas', 'trilha', 'Trilhas', 'Objetivo grande com etapas e caminhos alternativos'));
    $$('#modalCaixa [data-p2-nav]').forEach(b => b.onclick = () => go(b.dataset.p2Nav));
  };
  const p2AfterLoginOriginal = afterLogin;
  afterLogin = async function (d) {
    await p2AfterLoginOriginal(d);
    p2Sync.loadedFor = null;
    p2Pull();
  };
  const p2SairOriginal = sairDaConta;
  sairDaConta = async function () {
    p2PararNarracao();
    p2Sync.loadedFor = null; p2Sync.status = 'local';
    p2Sync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.';
    await p2SairOriginal();
  };

  /* boot: quando a conta aparecer, puxa a Parte 2; pendente tenta de novo
     com calma, sem martelar o servidor. */
  setInterval(() => {
    if (!user) return;
    const chave = user.id || user.email;
    if (p2Sync.loadedFor !== chave && !p2Sync.pulling) { p2Pull(); return; }
    if (p2Sync.pending && navigator.onLine !== false && p2Agora() - p2Sync.lastTry > 30000) {
      p2Push().then(() => p2AtualizarSyncNaTela());
    }
  }, 1100);

  /* API pública da Parte 2 (testes e outras frentes) */
  window.AXJParte2 = {
    MODOS: P2_MODOS, estado: () => p2, sync: p2Sync,
    mesclar: p2Mesclar, normalizar: p2Normalizar,
    ctxCurso: p2CtxCurso, ctxGuia: p2CtxGuia, ctxEstudos: p2CtxEstudos,
    exercicios: p2Exercicios, corrigirExercicio: p2CorrigirExercicio, simulacao: p2Simulacao,
    progressoAula: p2ProgressoAula, registroAula: p2RegistroAula,
    normalizarProjeto: p2NormalizarProjeto, etapasProjetoLocal: p2EtapasProjetoLocal,
    progressoProjeto: p2ProjetoProgresso, feedbackLocal: p2FeedbackLocal,
    normalizarTrilha: p2NormalizarTrilha, nosTrilhaLocal: p2NosTrilhaLocal, progressoTrilha: p2TrilhaProgresso
  };
})();
