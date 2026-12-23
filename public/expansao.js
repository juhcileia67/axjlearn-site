'use strict';
/* AXJLearn — Expansão Parte 1 (site): diagnóstico inicial opcional em
   conversa natural, perfil inteligente com memórias controláveis, mapa de
   aprendizagem visual interativo e radar de dificuldades (geral + Meus
   Estudos). Carregado depois de app.js/estudos.js: estende as telas
   existentes sem mudar identidade, apresentação/conta/Google, bolha,
   Meus Estudos nem a regra da AXIA. Sem pagamento.
   Sincroniza em GET/PUT /api/expansion com debounce e merge local;
   se o servidor ainda não responder, guarda neste aparelho e diz isso —
   nunca finge que sincronizou. */
(function () {
  if (window.__AXJ_EXPANSAO_PARTE1__) return;
  window.__AXJ_EXPANSAO_PARTE1__ = true;

  /* ---------- ícones próprios no mesmo traço do app ---------- */
  const EXP_ICONES = {
    mapa: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/><path d="M12 12 18.5 5.5"/>',
    memoria: '<path d="M12 4a4 4 0 0 1 4 4c1.8.6 3 2.2 3 4.2 0 1-.4 1.9-1 2.6V17a3 3 0 0 1-3 3h-1V8.5A4.5 4.5 0 0 0 12 4z"/><path d="M12 4a4 4 0 0 0-4 4C6.2 8.6 5 10.2 5 12.2c0 1 .4 1.9 1 2.6V17a3 3 0 0 0 3 3h1V8.5A4.5 4.5 0 0 1 12 4z"/>',
    conversa: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9A1.5 1.5 0 0 1 18.5 16H9l-5 4.5z"/><path d="M8 9h8M8 12.5h5"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    pausa: '<path d="M9 5v14M15 5v14"/>',
    descoberta: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.8-4.8M11 8v6M8 11h6"/>'
  };
  const expIcone = (nome, cls) => '<svg class="icone ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (EXP_ICONES[nome] || ICONES[nome] || ICONES.faisca) + '</svg>';
  const expAgora = () => Date.now();
  const expId = p => uid(p || 'exp');
  const expData = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
  const expLista = v => Array.isArray(v) ? v : [];

  /* ---------- estado da expansão (contrato /api/expansion) ---------- */
  function expVazio() {
    return {
      profile: { memories: [], memoryEnabled: false, profileEnabled: true, traits: {}, history: [], updatedAt: null },
      diagnostic: { status: 'novo', step: 0, answers: {}, updatedAt: null, finishedAt: null },
      map: { nodes: [], selectedId: null, updatedAt: null },
      radar: { items: [], overrides: {}, updatedAt: null },
      deleted: [], updatedAt: null
    };
  }
  function expNormalizar(bruto) {
    const base = expVazio();
    if (!bruto || typeof bruto !== 'object') return base;
    const saida = { ...bruto }; /* preserva chaves de outras frentes do contrato */
    saida.profile = { ...base.profile, ...(bruto.profile || {}) };
    saida.profile.memories = expLista(saida.profile.memories);
    saida.profile.history = expLista(saida.profile.history);
    saida.profile.traits = saida.profile.traits || {};
    saida.diagnostic = { ...base.diagnostic, ...(bruto.diagnostic || {}) };
    saida.diagnostic.answers = saida.diagnostic.answers || {};
    saida.map = { ...base.map, ...(bruto.map || {}) };
    saida.map.nodes = expLista(saida.map.nodes);
    saida.radar = { ...base.radar, ...(bruto.radar || {}) };
    saida.radar.items = expLista(saida.radar.items);
    saida.radar.overrides = saida.radar.overrides || {};
    saida.deleted = expLista(saida.deleted);
    return saida;
  }
  let exp = expVazio();
  try { exp = expNormalizar(JSON.parse(localStorage.getItem('axjlearn-expansion-v1') || 'null')); } catch { exp = expVazio(); }
  const expSync = { status: 'local', msg: 'Guardado neste aparelho por enquanto.', loadedFor: null, pending: false, timer: null, lastTry: 0, pulling: false };

  function expSalvarLocal() {
    try { localStorage.setItem('axjlearn-expansion-v1', JSON.stringify(exp)); } catch {}
  }
  function expUnirPorId(local, remoto) {
    const mapa = new Map();
    for (const item of [...expLista(remoto), ...expLista(local)]) {
      if (!item || !item.id) continue;
      const atual = mapa.get(item.id);
      if (!atual || (item.updatedAt || 0) >= (atual.updatedAt || 0)) mapa.set(item.id, item);
    }
    return [...mapa.values()];
  }
  function expMesclar(remotoBruto) {
    if (!remotoBruto || typeof remotoBruto !== 'object') return;
    const remoto = expNormalizar(remotoBruto);
    const local = exp;
    const mesclado = { ...remoto, ...local };
    /* chaves de outras frentes: o que só existe no servidor não se perde */
    for (const chave of Object.keys(remoto)) if (mesclado[chave] == null) mesclado[chave] = remoto[chave];
    const diagNovo = (remoto.diagnostic.updatedAt || 0) > (local.diagnostic.updatedAt || 0) ? remoto.diagnostic : local.diagnostic;
    const diagVelho = diagNovo === remoto.diagnostic ? local.diagnostic : remoto.diagnostic;
    mesclado.diagnostic = { ...diagVelho, ...diagNovo, answers: { ...(diagVelho.answers || {}), ...(diagNovo.answers || {}) } };
    const perfilNovo = (remoto.profile.updatedAt || 0) > (local.profile.updatedAt || 0) ? remoto.profile : local.profile;
    mesclado.profile = {
      ...remoto.profile, ...local.profile, ...perfilNovo,
      memories: expUnirPorId(local.profile.memories, remoto.profile.memories),
      history: expUnirPorId(local.profile.history, remoto.profile.history).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 60),
      traits: { ...(remoto.profile.traits || {}), ...(local.profile.traits || {}), ...(perfilNovo.traits || {}) }
    };
    mesclado.map = { ...remoto.map, ...local.map, nodes: expUnirPorId(local.map.nodes, remoto.map.nodes) };
    mesclado.radar = {
      ...remoto.radar, ...local.radar,
      items: expUnirPorId(local.radar.items, remoto.radar.items),
      overrides: { ...(remoto.radar.overrides || {}), ...(local.radar.overrides || {}) }
    };
    mesclado.deleted = expUnirPorId((local.deleted||[]).map(t=>({...t,id:t.collection+':'+t.id})),(remoto.deleted||[]).map(t=>({...t,id:t.collection+':'+t.id}))).map(t=>{const i=t.id.indexOf(':');return {collection:t.id.slice(0,i),id:t.id.slice(i+1),deletedAt:t.deletedAt};});
    mesclado.updatedAt = Math.max(local.updatedAt || 0, remoto.updatedAt || 0) || null;
    exp = expNormalizar(mesclado);
    expSalvarLocal();
    expAplicarAcessibilidade();
  }

  /* ---------- contrato do servidor (Parte 1) ----------
     Servidor: profile/diagnostic/learningMap{nodes,edges}/radarSignals/
     deleted + derived só leitura (nunca gravado de volta). A tela traduz
     pra esse formato ao enviar e de volta ao receber; merge por
     id/updatedAt/tombstone acontece dos dois lados. */
  let expDerived = null;
  let expPerguntasServidor = [];
  const EXP_STATUS_SERVIDOR = { aprendido: 'dominado', aprendendo: 'em-progresso', desenvolver: 'nao-iniciado' };
  const EXP_STATUS_TELA = { dominado: 'aprendido', 'em-progresso': 'aprendendo', revisar: 'desenvolver', bloqueado: 'desenvolver', 'nao-iniciado': 'desenvolver' };
  const expMinutos = texto => /10/.test(texto||'') ? 10 : /20|30/.test(texto||'') ? 25 : /1 hora|60/.test(texto||'') ? 60 : null;
  const expSeparar = texto => String(texto||'').split(/[;,\n]/).map(x=>x.trim()).filter(Boolean);
  function expDiagnosticoServidor() {
    const a = exp.diagnostic.answers || {};
    const txt = k => expRespostaTexto(k);
    const objetivo = txt('objetivo');
    return {
      status: exp.diagnostic.status === 'feito' ? 'concluido' : (Object.keys(a).length ? 'em-andamento' : 'nao-iniciado'),
      goal: objetivo, topic: objetivo.slice(0, 200), currentLevel: txt('nivel'),
      targetLevel: txt('meta'), learningModes: expLista((a.jeito||{}).opcoes),
      timeAvailable: txt('tempo'), dailyMinutes: expMinutos(txt('tempo')),
      strengths: expSeparar(txt('forca')), difficulties: expSeparar(txt('dificuldades')),
      priorKnowledge: expSeparar((a.nivel||{}).texto || ''), blockers: expSeparar(txt('dificuldades')),
      answers: EXP_PASSOS.filter(p => txt(p.key)).map(p => ({
        id: 'diag-' + p.key, question: p.pergunta, answer: txt(p.key), topic: objetivo.slice(0,200),
        updatedAt: (a[p.key]||{}).updatedAt || exp.diagnostic.updatedAt || expAgora()
      })),
      completedAt: exp.diagnostic.finishedAt || null,
      updatedAt: exp.diagnostic.updatedAt || expAgora()
    };
  }
  function expParaServidor() {
    const a = exp.diagnostic.answers || {};
    const txt = k => expRespostaTexto(k);
    const memoriaLigada = id => { const m = exp.profile.memories.find(x=>x.id===id); return !m || m.enabled !== false; };
    const nodes = expLista(exp.map.nodes).filter(n => !n.deleted).map(n => ({
      id: n.id, title: n.title, type: String(n.id).startsWith('custom:') ? 'habilidade' : 'topico',
      topic: n.area || n.path || '', courseId: n.courseId || '', parentId: expLista(n.prereqs)[0] || '',
      status: EXP_STATUS_SERVIDOR[n.status] || 'nao-iniciado', source: 'site', notes: n.desc || '',
      createdAt: n.createdAt || n.updatedAt || expAgora(), updatedAt: n.updatedAt || expAgora()
    }));
    const edges = expLista(exp.map.nodes).flatMap(n => expLista(n.prereqs).map(de => ({
      id: ('edge:' + de + ':' + n.id).replace(/[^A-Za-z0-9._:-]/g,'-'), from: de, to: n.id,
      label: 'pré-requisito', type: 'pre-requisito', source: 'site', updatedAt: n.updatedAt || expAgora()
    })));
    const signals = [
      ...expLista(exp.radar.items).filter(i => !i.deleted).map(i => ({
        id: i.id, topic: i.title, source: 'manual', severity: i.level || 3, score: (i.level||3)*20,
        status: i.status === 'resolvido' ? 'resolvido' : i.status === 'melhorando' ? 'observando' : 'ativo',
        evidence: i.note || '', recommendation: expRecomendacao(i),
        createdAt: i.createdAt || i.updatedAt || expAgora(), updatedAt: i.updatedAt || expAgora()
      })),
      ...Object.entries(exp.radar.overrides || {}).filter(([,o]) => o && o.title).map(([id,o]) => ({
        id, topic: o.title, source: o.source === 'Meus Estudos' ? 'meus-estudos' : 'site',
        severity: o.level || 3, score: (o.level||3)*20,
        status: o.status === 'resolvido' ? 'resolvido' : o.status === 'melhorando' ? 'observando' : 'ativo',
        evidence: o.note || '', recommendation: '', updatedAt: o.updatedAt || expAgora()
      }))
    ];
    return {
      profile: {
        displayName: user ? user.name : '',
        goals: memoriaLigada('diag-objetivo') && txt('objetivo') ? [txt('objetivo')] : [],
        interests: memoriaLigada('diag-interesses') ? expSeparar(txt('interesses')) : [],
        strengths: expSeparar(txt('forca')),
        difficulties: memoriaLigada('diag-dificuldades') ? expSeparar(txt('dificuldades')) : [],
        knowledge: expSeparar((a.nivel||{}).texto || '').map(topic => ({ topic, level: txt('nivel'), confidence: null })),
        learningModes: memoriaLigada('diag-jeito') ? expLista((a.jeito||{}).opcoes) : [],
        pace: txt('tempo'), dailyMinutes: expMinutos(txt('tempo')), sessionMinutes: expMinutos(txt('tempo')),
        preferredTimes: (a.tempo||{}).texto ? [(a.tempo||{}).texto] : [],
        accessibilityNeeds: memoriaLigada('diag-acessibilidade') ? expLista((a.acessibilidade||{}).opcoes) : [],
        language: 'pt-BR',
        contextNotes: [txt('instituicao') ? 'Instituição: ' + txt('instituicao') : '', txt('interesses')].filter(Boolean).join(' · ').slice(0,2000),
        memoryControl: { useProfileInAxia: exp.profile.profileEnabled !== false, useMemoryInAxia: exp.profile.memoryEnabled === true },
        updatedAt: exp.profile.updatedAt || expAgora()
      },
      diagnostic: expDiagnosticoServidor(),
      learningMap: { nodes, edges },
      radarSignals: signals,
      deleted: expLista(exp.deleted),
      updatedAt: exp.updatedAt || expAgora()
    };
  }
  function expDeServidor(servidor) {
    if (!servidor || typeof servidor !== 'object') return null;
    const interno = expVazio();
    const p = servidor.profile || {}, d = servidor.diagnostic || {};
    interno.profile.memoryEnabled = !!(p.memoryControl && p.memoryControl.useMemoryInAxia);
    interno.profile.profileEnabled = !(p.memoryControl && p.memoryControl.useProfileInAxia === false);
    interno.profile.updatedAt = p.updatedAt || null;
    const respostas = {};
    for (const r of expLista(d.answers)) {
      const key = String(r.id || '').replace(/^diag-/, '');
      if (expPasso(key) && r.answer) respostas[key] = { opcoes: [], texto: r.answer, updatedAt: r.updatedAt || null, servidor: true };
    }
    /* campos estruturados preenchem o que a resposta livre não trouxe */
    const preencher = (key, valor) => { if (valor && !respostas[key]) respostas[key] = { opcoes: Array.isArray(valor) ? valor : [], texto: Array.isArray(valor) ? '' : valor, updatedAt: d.updatedAt || null }; };
    preencher('objetivo', d.goal); preencher('nivel', d.currentLevel); preencher('jeito', d.learningModes);
    preencher('tempo', d.timeAvailable); preencher('dificuldades', expLista(d.difficulties).join(', '));
    preencher('forca', expLista(d.strengths).join(', ')); preencher('meta', d.targetLevel);
    preencher('interesses', expLista(p.interests).join(', ')); preencher('acessibilidade', p.accessibilityNeeds);
    interno.diagnostic = {
      status: d.status === 'concluido' ? 'feito' : d.status === 'em-andamento' ? 'fazendo' : (Object.keys(respostas).length ? 'fazendo' : 'novo'),
      step: Math.min(EXP_PASSOS.length - 1, Object.keys(respostas).length), answers: respostas,
      summary: d.summary || '', recommendations: expLista(d.recommendations),
      updatedAt: d.updatedAt || null, finishedAt: d.completedAt || null
    };
    const arestas = expLista(servidor.learningMap && servidor.learningMap.edges);
    interno.map.nodes = expLista(servidor.learningMap && servidor.learningMap.nodes).map(n => ({
      id: n.id, title: n.title, area: n.topic || 'Meu caminho', path: n.topic || 'Meu caminho',
      status: EXP_STATUS_TELA[n.status] || 'desenvolver', desc: n.notes || '', courseId: n.courseId || null,
      source: n.source === 'diagnostico' ? 'Diagnóstico inicial' : 'Você adicionou',
      prereqs: arestas.filter(e => e.to === n.id).map(e => e.from), related: [],
      createdAt: n.createdAt || null, updatedAt: n.updatedAt || null
    }));
    interno.radar.items = expLista(servidor.radarSignals).filter(s => s.source === 'manual').map(s => ({
      id: s.id, title: s.topic, area: 'Geral', level: s.severity || 3, note: s.evidence || '',
      source: 'Você marcou', status: s.status === 'resolvido' ? 'resolvido' : s.status === 'observando' ? 'melhorando' : 'ativo',
      createdAt: s.createdAt || null, updatedAt: s.updatedAt || null
    }));
    for (const s of expLista(servidor.radarSignals).filter(x => x.source !== 'manual')) {
      interno.radar.overrides[s.id] = { status: s.status === 'resolvido' ? 'resolvido' : s.status === 'observando' ? 'melhorando' : 'ativo',
        title: s.topic, level: s.severity || 3, note: s.evidence || '', source: s.source, updatedAt: s.updatedAt || null };
    }
    interno.deleted = expLista(servidor.deleted);
    interno.updatedAt = servidor.updatedAt || null;
    return interno;
  }
  function expReceberPayload(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.derived) expDerived = d.derived; /* só leitura: nunca volta no PUT */
    const interno = expDeServidor(d.expansion);
    if (!interno) return false;
    /* memórias/histórico locais sobrevivem ao merge (controle é da pessoa) */
    const memoriasLocais = exp.profile.memories, historicoLocal = exp.profile.history;
    const statusLocal = exp.diagnostic.status;
    expMesclar(interno);
    if (memoriasLocais.length) {
      const ids = new Set(exp.profile.memories.map(m => m.id));
      exp.profile.memories = [...exp.profile.memories, ...memoriasLocais.filter(m => !ids.has(m.id))];
    }
    if (historicoLocal.length && !exp.profile.history.length) exp.profile.history = historicoLocal;
    if (statusLocal === 'pulado' && exp.diagnostic.status === 'novo') exp.diagnostic.status = 'pulado';
    expAplicarDiagnosticoNasMemorias();
    if (memoriasLocais.length) for (const m of memoriasLocais) {
      const atual = exp.profile.memories.find(x => x.id === m.id);
      if (atual && m.enabled === false) atual.enabled = false;
    }
    expSalvarLocal();
    return true;
  }
  function expTombstone(collection, id) {
    exp.deleted = [...expLista(exp.deleted).filter(t => !(t.collection === collection && t.id === id)),
      { collection, id, deletedAt: expAgora() }].slice(-200);
  }
  async function expPush() {
    if (!user) return false;
    if (navigator.onLine === false) {
      expSync.status = 'local'; expSync.pending = true;
      expSync.msg = 'Offline: guardado neste aparelho e sobe quando a internet voltar.';
      return false;
    }
    expSync.status = 'salvando'; expSync.lastTry = expAgora();
    try {
      const d = await api('/api/expansion', { method: 'PUT', body: JSON.stringify({ expansion: expParaServidor() }) });
      expReceberPayload(d);
      const manuais = exp.profile.memories.filter(m => !String(m.id).startsWith('diag-') && m.enabled !== false).map(m => m.text);
      await api('/api/memory', { method: 'PUT', body: JSON.stringify({ enabled: exp.profile.memoryEnabled === true, items: manuais.slice(0, 100) }) });
      expSync.status = 'ok'; expSync.pending = false;
      expSync.msg = 'Sincronizado na sua conta (site e aplicativo).';
      return true;
    } catch (err) {
      expSync.status = 'local'; expSync.pending = true;
      expSync.msg = err && err.status === 404
        ? 'Guardado neste aparelho: o servidor ainda não confirmou a expansão. Nada foi fingido como sincronizado.'
        : 'Guardado neste aparelho: o servidor não confirmou agora (' + ((err && err.message) || 'sem resposta') + '). Tentamos de novo sozinhos.';
      return false;
    }
  }
  function expSalvar(imediato) {
    exp.updatedAt = expAgora();
    expSalvarLocal();
    if (!user) { expSync.status = 'local'; expSync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.'; return Promise.resolve(false); }
    clearTimeout(expSync.timer);
    if (imediato) return expPush();
    expSync.pending = true;
    expSync.timer = setTimeout(() => { expPush().then(() => expAtualizarSyncNaTela()); }, 700);
    return Promise.resolve(false);
  }
  async function expPull() {
    if (!user || expSync.pulling) return;
    expSync.pulling = true;
    try {
      const d = await api('/api/expansion');
      const tinhaLocal = !!(exp.updatedAt || exp.profile.memories.length || Object.keys(exp.diagnostic.answers || {}).length);
      expReceberPayload(d);
      try {
        const mem = await api('/api/memory');
        const itens = expLista(mem.items || (mem.memory && mem.memory.items));
        for (const texto of itens) {
          const id = 'mem-' + texto.toLowerCase().replace(/[^a-z0-9]+/gi,'-').slice(0, 60);
          if (!exp.profile.memories.some(m => m.id === id || m.text === texto)) {
            exp.profile.memories.push({ id, category: 'Memória autorizada', source: 'Memória da conta', text: texto, enabled: true, createdAt: expAgora(), updatedAt: expAgora() });
          }
        }
        if (typeof (mem.enabled != null ? mem.enabled : mem.memory && mem.memory.enabled) === 'boolean') {
          exp.profile.memoryEnabled = (mem.enabled != null ? mem.enabled : mem.memory.enabled) === true;
        }
        expSalvarLocal();
      } catch {}
      expSync.loadedFor = user.id || user.email;
      if (expSync.pending || (tinhaLocal && exp.updatedAt && exp.updatedAt > ((d.expansion && d.expansion.updatedAt) || 0))) {
        await expPush();
      } else {
        expSync.status = 'ok'; expSync.msg = 'Sincronizado na sua conta (site e aplicativo).';
      }
    } catch (err) {
      expSync.loadedFor = user.id || user.email;
      expSync.status = 'local'; expSync.pending = true;
      expSync.msg = err && err.status === 404
        ? 'Guardado neste aparelho: o servidor ainda não tem a expansão. Assim que ele responder, sobe sozinho.'
        : 'Guardado neste aparelho por enquanto: não consegui confirmar no servidor agora.';
    } finally {
      expSync.pulling = false;
      expAplicarAcessibilidade();
      if (['inicio', 'diagnostico', 'perfil', 'mapa', 'radar', 'espaco', 'configuracoes'].includes(view)) render();
    }
  }
  function expSyncHtml() {
    const rotulo = expSync.status === 'ok' ? 'Sincronizado' : expSync.status === 'salvando' ? 'Salvando…' : 'Neste aparelho';
    return '<div class="exp-sync exp-sync-' + expSync.status + '" role="status">' +
      '<span class="exp-sync-ponto" aria-hidden="true"></span><span><strong>' + rotulo + '.</strong> ' + esc(expSync.msg) + '</span>' +
      (expSync.status !== 'ok' && user ? '<button type="button" class="btn secundario pequeno" data-exp-sync-retry>' + icone('sincronizar') + ' Tentar sincronizar</button>' : '') +
      '</div>';
  }
  function expAtualizarSyncNaTela() {
    $$('.exp-sync').forEach(el => { const tmp = document.createElement('div'); tmp.innerHTML = expSyncHtml(); el.replaceWith(tmp.firstChild); });
    expLigarSyncRetry();
  }
  function expLigarSyncRetry() {
    $$('[data-exp-sync-retry]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      const ok = await expPush();
      toast(ok ? 'Expansão sincronizada na sua conta.' : 'Ainda não confirmou no servidor — continua guardado neste aparelho.');
      render();
    });
  }
  window.addEventListener('online', () => { if (user && expSync.pending) expPush().then(() => expAtualizarSyncNaTela()); });

  /* ---------- histórico do perfil (evolutivo, visível) ---------- */
  function expRegistrar(texto) {
    exp.profile.history = [{ id: expId('hist'), text: texto, at: expAgora() }, ...expLista(exp.profile.history)].slice(0, 60);
    exp.profile.updatedAt = expAgora();
  }

  /* ---------- diagnóstico em conversa natural ---------- */
  const EXP_PASSOS = [
    { key: 'objetivo', categoria: 'Objetivo', pergunta: 'Oi! Eu sou a AXIA. Antes de montar qualquer caminho, me conta: o que você quer aprender ou conquistar?',
      ajuda: 'Do seu jeito, sem termo técnico. Pode pular — nada aqui é prova.', tipo: 'texto',
      opcoes: ['Passar numa prova ou concurso', 'Aprender uma profissão', 'Melhorar no trabalho', 'Coisas da vida real', 'Um hobby que eu amo'],
      placeholder: 'Ex.: quero aprender violão do zero…' },
    { key: 'nivel', categoria: 'Ponto de partida', pergunta: 'E hoje, nesse assunto, você está mais ou menos onde?',
      ajuda: 'Sem vergonha: começar do zero é um ótimo começo.', tipo: 'single',
      opcoes: ['Do absoluto zero', 'Sei um pouquinho', 'Já estudo há um tempo', 'Quero revisar e avançar'], placeholder: 'Quer detalhar? (opcional)' },
    { key: 'jeito', categoria: 'Jeito de aprender', pergunta: 'Como você aprende melhor? Pode escolher mais de um — e trocar no meio da aula quando quiser.',
      ajuda: 'Eu adapto explicação, exemplo e exercício a esse jeito.', tipo: 'multi',
      opcoes: ['Lendo com calma', 'Ouvindo', 'Vendo imagens e diagramas', 'Praticando / fazendo', 'Conversando com a AXIA', 'Com exemplos da vida real'], placeholder: 'Outro jeito que funciona pra você? (opcional)' },
    { key: 'tempo', categoria: 'Tempo e rotina', pergunta: 'Quanto tempo você costuma ter pra aprender, num dia comum?',
      ajuda: 'Pouquinho todo dia vale mais que maratona rara. Eu monto sessões desse tamanho.', tipo: 'single',
      opcoes: ['Uns 10 minutos', 'Uns 20–30 minutos', 'Cerca de 1 hora', 'Varia muito'], placeholder: 'Ex.: só depois das 22h, no ônibus… (opcional)' },
    { key: 'instituicao', categoria: 'Onde você já estuda', pergunta: 'Você já estuda em algum lugar? Escola, faculdade, curso, trabalho…',
      ajuda: 'Se sim, eu ligo isso ao Meus Estudos e acompanho disciplinas e prazos com você.', tipo: 'single',
      opcoes: ['Não estudo em instituição', 'Escola', 'Faculdade', 'Curso técnico ou livre', 'Preparatório / concurso', 'Aprendo no trabalho'],
      placeholder: 'Nome da instituição e do curso, se quiser (opcional)' },
    { key: 'acessibilidade', categoria: 'Acessibilidade e conforto', pergunta: 'O que deixa aprender mais confortável pra você?',
      ajuda: 'Isso muda a tela e o meu jeito de explicar. Você pode mudar quando quiser no perfil.', tipo: 'multi',
      opcoes: ['Letra maior', 'Ouvir em vez de ler', 'Legendas e texto junto', 'Menos movimento e distração', 'Pausas frequentes', 'Explicação bem passo a passo', 'Nada específico por enquanto'],
      placeholder: 'Outra necessidade ou preferência? (opcional)' },
    { key: 'dificuldades', categoria: 'Pontos de atenção', pergunta: 'Tem alguma parte que costuma travar você? Isso entra no seu radar com carinho, sem constrangimento.',
      ajuda: 'Travar não é defeito: é informação pra eu explicar de outro jeito.', tipo: 'texto',
      opcoes: ['Matemática', 'Interpretar texto', 'Memorizar', 'Começar e manter o ritmo', 'Vergonha de perguntar'],
      placeholder: 'Ex.: frações, redação, inglês falado… (separe por vírgula)' },
    { key: 'forca', categoria: 'Pontos fortes', pergunta: 'No que você já é boa ou bom que pode ajudar nisso?',
      ajuda: 'Vale qualquer coisa: paciência, memória, jeito com gente, prática de outro assunto.', tipo: 'texto',
      opcoes: ['Sou paciente', 'Aprendo vendo fazer', 'Tenho boa memória', 'Sou persistente', 'Jeito com pessoas'],
      placeholder: 'Seus pontos fortes, do seu jeito (opcional)' },
    { key: 'meta', categoria: 'Meta', pergunta: 'Como você vai saber que aprendeu de verdade? O que quer demonstrar no final?',
      ajuda: 'Certificado aqui só sai demonstrando — essa meta vira seu norte, sem pressão.', tipo: 'texto',
      opcoes: ['Passar na prova', 'Fazer sozinha/o', 'Ensinar outra pessoa', 'Usar no trabalho', 'Criar um projeto'],
      placeholder: 'Ex.: tocar uma música inteira, passar no concurso… (opcional)' },
    { key: 'interesses', categoria: 'Interesses', pergunta: 'Por último: o que você curte? Uso seus interesses nos exemplos pra ficar mais fácil de lembrar.',
      ajuda: 'Música, futebol, cozinha, games, beleza, natureza… vale tudo.', tipo: 'texto',
      opcoes: ['Música', 'Games', 'Cozinha', 'Beleza', 'Esporte', 'Natureza', 'Tecnologia'],
      placeholder: 'Seus interesses, do seu jeito (opcional)' }
  ];
  const expPasso = key => EXP_PASSOS.find(p => p.key === key);
  function expRespostaTexto(key) {
    const r = (exp.diagnostic.answers || {})[key];
    if (!r) return '';
    const partes = [...expLista(r.opcoes), r.texto].filter(Boolean);
    return partes.join(' · ');
  }
  function expAplicarAcessibilidade() {
    const opcoes = expLista(((exp.diagnostic.answers || {}).acessibilidade || {}).opcoes);
    document.documentElement.classList.toggle('exp-fonte-grande', opcoes.includes('Letra maior'));
    document.documentElement.classList.toggle('exp-menos-movimento', opcoes.includes('Menos movimento e distração'));
  }
  function expAplicarDiagnosticoNasMemorias() {
    for (const passo of EXP_PASSOS) {
      const texto = expRespostaTexto(passo.key);
      const id = 'diag-' + passo.key;
      const existente = exp.profile.memories.find(m => m.id === id);
      if (!texto) { if (existente) exp.profile.memories = exp.profile.memories.filter(m => m.id !== id); continue; }
      const memoria = {
        id, category: passo.categoria, source: 'Diagnóstico inicial',
        text: passo.categoria + ': ' + texto,
        enabled: existente ? existente.enabled !== false : true,
        createdAt: existente ? existente.createdAt : expAgora(), updatedAt: expAgora()
      };
      if (existente) Object.assign(existente, memoria); else exp.profile.memories.push(memoria);
      exp.profile.traits[passo.key] = texto;
    }
    exp.profile.updatedAt = expAgora();
  }

  /* ---------- mapa de aprendizagem (nós derivados + seus nós) ---------- */
  const EXP_STATUS = {
    aprendido: { rotulo: 'Aprendido', icone: 'check' },
    aprendendo: { rotulo: 'Aprendendo', icone: 'play' },
    desenvolver: { rotulo: 'A desenvolver', icone: 'descoberta' }
  };
  function expEstudosDados() {
    try { return (typeof estudos !== 'undefined' && estudos) ? estudos : estudosLocal(); }
    catch { return { formations: [], subjects: [], grades: [], reviews: [], mastery: [] }; }
  }
  function expNosMapa() {
    const nos = new Map();
    const por = (no) => { if (no && no.id && !nos.has(no.id)) nos.set(no.id, { prereqs: [], related: [], ...no }); };
    for (const c of C.courses) {
      const feitas = Object.keys(state.progress || {}).filter(k => k.startsWith('aula:' + c.id + ':') && state.progress[k] === 'done').length;
      por({
        id: 'curso:' + c.id, title: c.title, area: c.area, courseId: c.id, source: 'Curso livre',
        status: certificadoDe(c.id) ? 'aprendido' : (feitas || state.saved.includes('curso:' + c.id)) ? 'aprendendo' : 'desenvolver',
        desc: c.desc, path: c.area,
        related: C.courses.filter(x => x.area === c.area && x.id !== c.id).slice(0, 3).map(x => 'curso:' + x.id)
      });
    }
    for (const c of (state.myCourses || [])) {
      const feitas = Object.values(c.progress || {}).filter(v => v === 'done').length;
      por({
        id: 'meu:' + c.id, title: c.title, area: c.area || 'Meu curso', courseId: c.id, source: 'Curso com a AXIA',
        status: certificadoDe(c.id) ? 'aprendido' : 'aprendendo', desc: c.desc || c.goal || '', path: 'Meu caminho com a AXIA',
        related: []
      });
      expLista(c.plano && c.plano.modulos).forEach((m, mi) => {
        por({
          id: 'mod:' + c.id + ':' + mi, title: m.titulo, area: c.title, courseId: c.id, source: 'Módulo do meu curso',
          status: feitas > mi ? 'aprendendo' : 'desenvolver', desc: m.descricao || '', path: c.title,
          prereqs: mi === 0 ? ['meu:' + c.id] : ['mod:' + c.id + ':' + (mi - 1)], related: ['meu:' + c.id]
        });
      });
    }
    for (const g of C.guides) {
      if (state.progress['guia:' + g.id] === 'done' || state.saved.includes('guia:' + g.id)) {
        por({ id: 'guia:' + g.id, title: g.title, area: g.area, guideId: g.id, source: 'Mãe, como faz?',
          status: state.progress['guia:' + g.id] === 'done' ? 'aprendido' : 'aprendendo', desc: 'Guia da vida real, passo a passo.', path: 'Vida real' });
      }
    }
    expLista(state.goals).forEach((g, i) => por({
      id: 'objetivo:' + i + ':' + String(g).slice(0, 40), title: String(g), area: 'Objetivo', source: 'Seu objetivo',
      status: 'aprendendo', desc: 'Objetivo que você guardou. A AXIA pode montar o plano dele.', path: 'Meus objetivos'
    }));
    const est = expEstudosDados();
    for (const s of expLista(est.subjects)) {
      por({ id: 'disciplina:' + s.id, title: s.name, area: 'Meus Estudos', source: 'Meus Estudos', status: 'aprendendo',
        desc: 'Disciplina da sua formação' + (s.teacher ? ' · ' + s.teacher : '') + '.', path: 'Meus Estudos' });
      for (const t of expLista(est.mastery).filter(m => m.subjectId === s.id)) {
        por({ id: 'topico:' + t.id, title: t.topic, area: s.name, source: 'Meus Estudos',
          status: t.status === 'dominado' ? 'aprendido' : t.status === 'nao-compreendeu' ? 'desenvolver' : 'aprendendo',
          desc: t.status === 'dominado' ? 'Você marcou como dominado.' : t.status === 'nao-compreendeu' ? 'Ponto de atenção no radar, sem constrangimento.' : 'Pra revisar com calma.',
          path: s.name, prereqs: ['disciplina:' + s.id], related: ['disciplina:' + s.id] });
      }
    }
    const objetivo = expRespostaTexto('objetivo');
    if (objetivo) por({ id: 'diag-objetivo', title: objetivo, area: 'Diagnóstico', source: 'Diagnóstico inicial', status: 'aprendendo',
      desc: 'O que você contou pra AXIA no diagnóstico. Edita quando quiser no perfil.', path: 'Meu caminho' });
    /* derived do servidor (só leitura): disciplinas/tópicos/cursos reais */
    if (expDerived && expDerived.combinedLearningMap) {
      const arestasD = expLista(expDerived.combinedLearningMap.edges);
      for (const n of expLista(expDerived.combinedLearningMap.nodes)) {
        if (nos.has(n.id) || expLista(exp.map.nodes).some(x => x.id === n.id)) continue;
        por({ id: n.id, title: n.title, area: n.topic || (n.source === 'meus-estudos' ? 'Meus Estudos' : 'Cursos'),
          courseId: n.courseId || null, source: n.source === 'meus-estudos' ? 'Meus Estudos' : 'Cursos',
          status: EXP_STATUS_TELA[n.status] || 'desenvolver',
          desc: n.type === 'disciplina' ? 'Disciplina da sua formação.' : 'Vindo do seu progresso real.',
          path: n.topic || 'Meu caminho',
          prereqs: arestasD.filter(e => e.to === n.id).map(e => e.from),
          related: arestasD.filter(e => e.from === n.id).map(e => e.to) });
      }
    }
    /* nós seus / ajustes de status vencem o derivado */
    for (const salvo of expLista(exp.map.nodes)) {
      if (!salvo || !salvo.id) continue;
      const derivado = nos.get(salvo.id);
      nos.set(salvo.id, { prereqs: [], related: [], ...(derivado || {}), ...salvo });
    }
    return [...nos.values()].filter(n => !n.deleted);
  }
  function expSalvarNo(no) {
    const i = exp.map.nodes.findIndex(n => n.id === no.id);
    const registro = { ...no, updatedAt: expAgora() };
    if (i >= 0) exp.map.nodes[i] = { ...exp.map.nodes[i], ...registro }; else exp.map.nodes.push(registro);
    exp.map.updatedAt = expAgora();
  }

  /* ---------- radar de dificuldades (geral + Meus Estudos) ---------- */
  function expRecomendacao(item) {
    if (item.source === 'Meus Estudos') return 'Revisão espaçada curtinha + um exercício guiado com a AXIA (ela guia, sem dar a resposta). Depois, marca como você se sentiu.';
    if (item.source === 'Avaliação') return 'Volta um passo: revisa o módulo ligado a isso com outro exemplo, pratica 2 exercícios e tenta demonstrar de novo quando estiver pronta.';
    if (item.source === 'Diagnóstico inicial') return 'Começa pelo menor passo possível, no seu jeito de aprender. A AXIA muda o exemplo até fazer sentido.';
    return 'Sessão curta e concreta: um exemplo guiado, uma prática pequena e uma anotação do que destravou.';
  }
  function expItensRadar() {
    const itens = [];
    const est = expEstudosDados();
    const derivadoServidor = expDerived && expLista(expDerived.radar).length ? expDerived.radar : null;
    if (derivadoServidor) {
      for (const sinal of derivadoServidor) {
        if (expLista(exp.radar.items).some(i => i.id === sinal.id)) continue;
        itens.push({ id: sinal.id, title: sinal.subjectName && sinal.topic !== sinal.subjectName ? sinal.topic + ' · ' + sinal.subjectName : sinal.topic,
          area: sinal.source === 'meus-estudos' ? 'Meus Estudos' : 'Diagnóstico',
          source: sinal.source === 'meus-estudos' ? 'Meus Estudos' : sinal.source === 'diagnostico' ? 'Diagnóstico inicial' : 'Você marcou',
          level: sinal.severity || 3, note: sinal.evidence || '', recomendacaoServidor: sinal.recommendation || '',
          status: sinal.status === 'resolvido' ? 'resolvido' : sinal.status === 'observando' ? 'melhorando' : 'ativo' });
      }
    }
    for (const s of (derivadoServidor ? [] : expLista(est.subjects))) {
      const topicos = expLista(est.mastery).filter(m => m.subjectId === s.id);
      const fracos = topicos.filter(m => m.status === 'nao-compreendeu');
      const revisar = topicos.filter(m => m.status === 'revisar' || m.status === 'em-progresso');
      const vencidas = expLista(est.reviews).filter(r => r.subjectId === s.id && r.status === 'pendente' && r.dueAt && r.dueAt < expAgora());
      let media = null;
      try { media = (typeof mediaDisciplina === 'function' && typeof estudos !== 'undefined' && estudos) ? mediaDisciplina(s.id) : null; } catch { media = null; }
      if (!media) {
        const notas = expLista(est.grades).filter(g => g.subjectId === s.id && g.score != null && g.maxScore > 0);
        if (notas.length) media = { media: Math.round(notas.reduce((n, g) => n + g.score / g.maxScore, 0) / notas.length * 100) / 10, scale: 10, count: notas.length };
      }
      const nivel = Math.min(5, Math.max(1,
        (fracos.length ? 2 + Math.min(2, fracos.length) : 0) +
        (revisar.length ? 1 : 0) + (vencidas.length ? 1 : 0) +
        (media && media.media < (media.scale || 10) * 0.6 ? 2 : media && media.media < (media.scale || 10) * 0.75 ? 1 : 0)));
      if (fracos.length || revisar.length || vencidas.length || (media && media.media < (media.scale || 10) * 0.75)) {
        itens.push({
          id: 'radar-estudos:' + s.id, title: s.name, area: 'Meus Estudos', source: 'Meus Estudos', level: nivel || 2,
          note: [media ? 'Média ' + media.media + ' de ' + (media.scale || 10) : 'Sem notas lançadas',
            fracos.length + ' tópico(s) não compreendido(s)', revisar.length + ' pra revisar',
            vencidas.length + ' revisão(ões) vencida(s)'].join(' · '),
          detalhes: [...fracos.map(t => 'Entender: ' + t.topic), ...revisar.map(t => 'Reforçar: ' + t.topic)]
        });
      }
    }
    for (const [courseId, reg] of Object.entries(state.assessments || {})) {
      if (reg && reg.bestScore != null && reg.bestScore < 70 && !certificadoDe(courseId)) {
        const c = qualquerCurso(courseId);
        itens.push({ id: 'radar-avaliacao:' + courseId, title: c ? c.title : courseId, area: c ? c.area : 'Curso',
          source: 'Avaliação', level: reg.bestScore < 40 ? 5 : reg.bestScore < 55 ? 4 : 3,
          note: 'Melhor domínio até agora: ' + reg.bestScore + '/100 em ' + (reg.attempts || 1) + ' tentativa(s). Certificado sai demonstrando 70+ — com ajuda pra chegar lá.',
          courseId });
      }
    }
    const dif = expRespostaTexto('dificuldades');
    if (dif) dif.split(/[;,]/).map(x => x.trim()).filter(Boolean).slice(0, 6).forEach((parte, i) => {
      itens.push({ id: 'radar-diag:' + i + ':' + parte.slice(0, 30), title: parte.replace(/^Pontos de atenção: /, ''),
        area: 'Diagnóstico', source: 'Diagnóstico inicial', level: 3,
        note: 'Você contou isso no diagnóstico. A AXIA adapta os exemplos a partir daqui.' });
    });
    for (const manual of expLista(exp.radar.items)) if (manual && !manual.deleted) itens.push({ ...manual, source: manual.source || 'Você marcou' });
    return itens.map(item => {
      const ajuste = (exp.radar.overrides || {})[item.id];
      return { ...item, status: ajuste ? ajuste.status : (item.status || 'ativo') };
    }).sort((a, b) => (a.status === 'resolvido') - (b.status === 'resolvido') || (b.level || 0) - (a.level || 0));
  }
  const expNivelRadar = n => ['bem leve', 'leve', 'merece carinho', 'ponto de atenção', 'prioridade gentil'][Math.min(5, Math.max(1, n || 1)) - 1];

  /* ---------- conversa com a AXIA a partir da expansão ---------- */
  function expConversarAxia(texto, ctx) {
    setContexto(ctx || { modo: 'cotidiano', tela: view });
    abrirBolha(ctx || { modo: 'cotidiano', tela: view });
    const campo = $('#bolhaInput');
    if (campo) { campo.value = texto; campo.focus(); campo.dispatchEvent(new Event('input', { bubbles: true })); }
    toast('Preparei a conversa na bolha da AXIA — é só enviar.');
  }

  /* ---------- tela: diagnóstico ---------- */
  let expDiagEditando = false;
  views.diagnostico = function () {
    const diag = exp.diagnostic;
    const passoIdx = Math.min(EXP_PASSOS.length - 1, Math.max(0, diag.step || 0));
    const passo = EXP_PASSOS[passoIdx];
    const resposta = (diag.answers || {})[passo.key] || { opcoes: [], texto: '' };
    const respondidos = EXP_PASSOS.filter(p => expRespostaTexto(p.key));
    if (diag.status === 'feito' && !expDiagEditando) {
      return pageHead('Diagnóstico inicial', 'Seu ponto de <em>partida</em>',
        'Isso aqui é seu: edita, apaga ou refaz quando quiser. A AXIA usa só o que estiver ligado no seu perfil.') +
        expSyncHtml() +
        (diag.summary ? '<div class="aviso info"><strong>Resumo do seu diagnóstico:</strong> ' + esc(diag.summary) + '</div>' : '') +
        (expLista(diag.recommendations).length ? '<section class="exp-painel"><span class="eyebrow"><i></i> Recomendações</span><ul class="exp-lista">' +
          diag.recommendations.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></section>' : '') +
        '<section class="exp-resumo">' + EXP_PASSOS.map(p => {
          const texto = expRespostaTexto(p.key);
          return '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(p.categoria) + '</span>' +
            (texto ? '<span class="selo">respondido</span>' : '<span class="selo exp-selo-suave">pulado</span>') + '</div>' +
            '<p style="color:var(--tinta)">' + esc(texto || 'Você pulou essa parte — tudo bem.') + '</p>' +
            '<div class="acoes"><button type="button" class="btn secundario" data-exp-diag-editar="' + p.key + '">' + icone('lapis') + ' Editar</button></div></article>';
        }).join('') + '</section>' +
        '<div class="acoes"><button type="button" class="btn grande" data-exp-nav="mapa">' + expIcone('mapa') + ' Ver meu mapa</button>' +
        '<button type="button" class="btn secundario grande" data-exp-nav="radar">' + expIcone('radar') + ' Ver meu radar</button>' +
        '<button type="button" class="btn secundario grande" data-exp-nav="perfil">' + expIcone('memoria') + ' Perfil e memórias</button></div>' + footer();
    }
    const historico = EXP_PASSOS.slice(0, passoIdx).filter(p => expRespostaTexto(p.key)).map(p =>
      '<div class="exp-bolha eu"><small>' + esc(p.categoria) + '</small>' + esc(expRespostaTexto(p.key)) + '</div>').join('');
    return pageHead('Diagnóstico inicial · opcional', 'Uma conversa, <em>sem prova</em>',
      'A AXIA pergunta uma coisinha de cada vez pra montar seu caminho do seu jeito. Pula o que quiser, volta quando quiser, edita depois.') +
      expSyncHtml() +
      '<section class="exp-conversa" aria-label="Diagnóstico com a AXIA">' +
      '<div class="exp-progresso" role="progressbar" aria-valuenow="' + (passoIdx + 1) + '" aria-valuemin="1" aria-valuemax="' + EXP_PASSOS.length + '" aria-label="Pergunta ' + (passoIdx + 1) + ' de ' + EXP_PASSOS.length + '">' +
      '<i style="width:' + Math.round((passoIdx + 1) / EXP_PASSOS.length * 100) + '%"></i></div>' +
      '<p class="sub">Pergunta ' + (passoIdx + 1) + ' de ' + EXP_PASSOS.length + ' · ' + respondidos.length + ' respondida(s) · dá pra pular tudo</p>' +
      (historico ? '<div class="exp-historico" aria-label="O que você já contou">' + historico + '</div>' : '') +
      '<div class="exp-bolha axia"><span class="placa-logo mini"><img src="/assets/logo-axjlearn.jpg" alt=""></span><div><strong>AXIA</strong><p>' + esc(passo.pergunta) + '</p><small>' + esc(passo.ajuda) + '</small></div></div>' +
      '<form id="expDiagForm" class="exp-diag-form">' +
      '<div class="filtros exp-opcoes" role="group" aria-label="Opções rápidas">' + passo.opcoes.map(op =>
        '<button type="button" data-exp-diag-opcao="' + esc(op) + '" class="' + (expLista(resposta.opcoes).includes(op) ? 'ativo' : '') + '" aria-pressed="' + expLista(resposta.opcoes).includes(op) + '">' + esc(op) + '</button>').join('') + '</div>' +
      '<label for="expDiagTexto">' + (passo.tipo === 'texto' ? 'Conta do seu jeito' : 'Quer detalhar? (opcional)') + '</label>' +
      '<textarea id="expDiagTexto" rows="2" placeholder="' + esc(passo.placeholder || '') + '">' + esc(resposta.texto || '') + '</textarea>' +
      '<div class="acoes">' +
      (passoIdx > 0 ? '<button type="button" class="btn secundario" data-exp-diag-voltar>' + icone('voltar') + ' Voltar</button>' : '') +
      '<button type="submit" class="btn grande">' + (passoIdx === EXP_PASSOS.length - 1 ? 'Terminar e ver meu caminho' : 'Continuar') + ' ' + icone('seta') + '</button>' +
      '<button type="button" class="btn secundario" data-exp-diag-pular>Pular esta</button>' +
      '<button type="button" class="btn secundario" data-exp-diag-pular-tudo>Pular o diagnóstico</button>' +
      '</div></form></section>' + footer();
  };

  /* ---------- tela: perfil inteligente e memórias ---------- */
  let expMemBusca = '', expMemEditando = null;
  views.perfil = function () {
    const memorias = expLista(exp.profile.memories);
    const ligadas = memorias.filter(m => m.enabled !== false);
    const filtradas = memorias.filter(m => !expMemBusca ||
      (m.text + ' ' + m.category + ' ' + m.source).toLowerCase().includes(expMemBusca.toLowerCase()));
    const tracos = EXP_PASSOS.map(p => ({ passo: p, texto: expRespostaTexto(p.key) || exp.profile.traits[p.key] || '' })).filter(t => t.texto);
    return pageHead('Perfil inteligente', 'O que a AXIA <em>sabe de você</em>',
      'Nada escondido: você vê, corrige, desativa ou exclui cada memória. Memória desativada não é usada pra adaptar suas aulas.') +
      expSyncHtml() +
      '<section class="exp-painel"><div class="config-item" style="border:0;padding:0;background:transparent">' +
      '<div><h3>Memória da AXIA ' + (exp.profile.memoryEnabled === true ? 'ligada' : 'desligada') + '</h3>' +
      '<p>' + ligadas.length + ' de ' + memorias.length + ' memória(s) ativa(s). Desligar aqui desliga também a preferência geral da conta.</p></div>' +
      '<label class="interruptor" aria-label="Memória da AXIA ligada"><input type="checkbox" id="expMemoriaGeral" ' +
      (exp.profile.memoryEnabled === true ? 'checked' : '') + '><i></i></label></div>' +
      '<div class="config-item" style="border:0;padding:14px 0 0;background:transparent">' +
      '<div><h3>Perfil na AXIA ' + (exp.profile.profileEnabled === false ? 'desligado' : 'ligado') + '</h3>' +
      '<p>Objetivo, jeito de aprender, dificuldades e acessibilidade adaptando ritmo e exemplos. Desligado, a AXIA não recebe esse perfil.</p></div>' +
      '<label class="interruptor" aria-label="Perfil na AXIA ligado"><input type="checkbox" id="expPerfilGeral" ' +
      (exp.profile.profileEnabled === false ? '' : 'checked') + '><i></i></label></div></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seu jeito</span><h2>Resumo evolutivo</h2></div>' +
      '<button type="button" class="link-seta" data-exp-nav="diagnostico">Refazer diagnóstico ' + icone('seta') + '</button></div>' +
      (tracos.length ? '<div class="diagnostico">' + tracos.map(t =>
        '<article><h3>' + esc(t.passo.categoria) + '</h3><p>' + esc(t.texto) + '</p>' +
        '<div class="acoes"><button type="button" class="btn secundario pequeno" data-exp-diag-editar="' + t.passo.key + '">' + icone('lapis') + ' Corrigir</button></div></article>').join('') + '</div>'
        : vazioHtml('conversa' in EXP_ICONES ? 'faisca' : 'faisca', 'Perfil ainda em branco', 'Faz o diagnóstico rapidinho (ou pula) e a AXIA passa a adaptar tudo ao seu jeito.',
          '<button type="button" class="btn" data-exp-nav="diagnostico">Começar o diagnóstico</button>')) + '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Memórias</span><h2>Ver, corrigir, desativar, excluir</h2></div></div>' +
      '<input class="busca" id="expMemBusca" type="text" placeholder="Buscar nas suas memórias…" value="' + esc(expMemBusca) + '" aria-label="Buscar memórias">' +
      '<form id="expMemNova" class="exp-form-linha"><label class="sr" for="expMemTexto">Nova memória pra AXIA lembrar</label>' +
      '<input type="text" id="expMemTexto" placeholder="Ex.: prefiro exemplos com música; estudo depois das 22h…">' +
      '<button type="submit" class="btn">' + icone('mais') + ' Guardar memória</button></form>' +
      (filtradas.length ? '<div class="exp-memorias">' + filtradas.map(m =>
        '<article class="cartao exp-memoria' + (m.enabled === false ? ' desligada' : '') + '">' +
        '<div class="cartao-topo"><span class="area">' + esc(m.category || 'Memória') + '</span>' +
        '<span class="selo' + (m.enabled === false ? ' exp-selo-suave' : '') + '">' + (m.enabled === false ? 'desativada' : 'ativa') + '</span></div>' +
        (expMemEditando === m.id
          ? '<form data-exp-mem-form="' + esc(m.id) + '"><label for="expMemEdit-' + esc(m.id) + '">Corrigir memória</label>' +
            '<textarea id="expMemEdit-' + esc(m.id) + '" rows="2">' + esc(m.text) + '</textarea>' +
            '<div class="acoes"><button type="submit" class="btn">' + icone('check') + ' Salvar correção</button>' +
            '<button type="button" class="btn secundario" data-exp-mem-cancelar>Cancelar</button></div></form>'
          : '<p style="color:var(--tinta)">' + esc(m.text) + '</p>') +
        '<details class="exp-detalhes"><summary>' + expIcone('olho') + ' Ver de onde veio</summary>' +
        '<p class="sub">Fonte: ' + esc(m.source || 'Você') + ' · guardada em ' + expData(m.createdAt) +
        (m.updatedAt && m.updatedAt !== m.createdAt ? ' · corrigida em ' + expData(m.updatedAt) : '') + '</p></details>' +
        '<div class="acoes">' +
        '<button type="button" class="btn secundario pequeno" data-exp-mem-editar="' + esc(m.id) + '">' + icone('lapis') + ' Corrigir</button>' +
        '<button type="button" class="btn secundario pequeno" data-exp-mem-alternar="' + esc(m.id) + '">' + expIcone('pausa') + ' ' + (m.enabled === false ? 'Ativar' : 'Desativar') + '</button>' +
        '<button type="button" class="btn secundario pequeno" data-exp-mem-excluir="' + esc(m.id) + '">' + icone('lixo') + ' Excluir</button>' +
        '</div></article>').join('') + '</div>'
        : vazioHtml('nota', expMemBusca ? 'Nada com esse nome' : 'Nenhuma memória ainda', 'Memórias nascem do diagnóstico ou do que você guardar aqui em cima.')) +
      (memorias.length ? '<div class="acoes"><button type="button" class="btn secundario" data-exp-mem-apagar-todas>' + icone('lixo') + ' Excluir todas as memórias</button></div>' : '') +
      '</section>' +
      (expLista(exp.profile.history).length ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Evolução</span><h2>Como seu perfil mudou</h2></div></div>' +
        '<div class="mapa-lista">' + exp.profile.history.slice(0, 10).map(h =>
          '<div>' + icone('relogio') + '<span>' + esc(h.text) + ' <small class="sub">· ' + expData(h.at) + '</small></span></div>').join('') + '</div></section>' : '') +
      footer();
  };

  /* ---------- tela: mapa de aprendizagem ---------- */
  let expMapaFiltro = 'todos', expMapaBusca = '', expMapaZoom = 1;
  function expMapaSvg(nos) {
    const prioridade = n => n.status === 'aprendendo' ? 0 : n.status === 'aprendido' ? 1 : 2;
    const visiveis = [...nos].sort((a, b) => prioridade(a) - prioridade(b)).slice(0, 36);
    const ids = new Set(visiveis.map(n => n.id));
    const profundidade = {};
    const calc = (no, vistos) => {
      if (profundidade[no.id] != null) return profundidade[no.id];
      if (vistos.has(no.id)) return 0;
      vistos.add(no.id);
      const pres = expLista(no.prereqs).filter(id => ids.has(id));
      profundidade[no.id] = pres.length ? Math.min(5, 1 + Math.max(...pres.map(id => calc(visiveis.find(n => n.id === id), vistos)))) : 0;
      return profundidade[no.id];
    };
    visiveis.forEach(n => calc(n, new Set()));
    const colunas = {};
    visiveis.forEach(n => { const d = profundidade[n.id] || 0; (colunas[d] = colunas[d] || []).push(n); });
    const larguraNo = 168, alturaNo = 52, gapX = 56, gapY = 18;
    const maxCol = Math.max(0, ...Object.keys(colunas).map(Number));
    const maxLinhas = Math.max(1, ...Object.values(colunas).map(c => c.length));
    const largura = (maxCol + 1) * (larguraNo + gapX) + 24;
    const altura = maxLinhas * (alturaNo + gapY) + 24;
    const pos = {};
    Object.entries(colunas).forEach(([d, lista]) => lista.forEach((n, i) => {
      pos[n.id] = { x: 12 + Number(d) * (larguraNo + gapX), y: 12 + i * (alturaNo + gapY) };
    }));
    const arestas = visiveis.flatMap(n => expLista(n.prereqs).filter(id => pos[id]).map(id => {
      const a = pos[id], b = pos[n.id];
      const x1 = a.x + larguraNo, y1 = a.y + alturaNo / 2, x2 = b.x, y2 = b.y + alturaNo / 2;
      return '<path class="exp-aresta" d="M' + x1 + ' ' + y1 + ' C ' + (x1 + 28) + ' ' + y1 + ', ' + (x2 - 28) + ' ' + y2 + ', ' + x2 + ' ' + y2 + '"/>';
    })).join('');
    const caixas = visiveis.map(n => {
      const p = pos[n.id];
      const titulo = n.title.length > 24 ? n.title.slice(0, 23) + '…' : n.title;
      const sel = exp.map.selectedId === n.id;
      return '<g class="exp-no exp-no-' + n.status + (sel ? ' selecionado' : '') + '" data-exp-no="' + esc(n.id) + '" tabindex="0" role="button" aria-label="' + esc(n.title + ' — ' + EXP_STATUS[n.status].rotulo) + '">' +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + larguraNo + '" height="' + alturaNo + '" rx="16"/>' +
        '<circle cx="' + (p.x + 20) + '" cy="' + (p.y + alturaNo / 2) + '" r="7"/>' +
        '<text x="' + (p.x + 36) + '" y="' + (p.y + 24) + '">' + esc(titulo) + '</text>' +
        '<text class="exp-no-sub" x="' + (p.x + 36) + '" y="' + (p.y + 41) + '">' + esc(EXP_STATUS[n.status].rotulo + ' · ' + (n.area || '')) + '</text></g>';
    }).join('');
    return '<div class="exp-mapa-rolagem" tabindex="0" aria-label="Árvore de habilidades — arrasta ou usa a lista abaixo">' +
      '<svg class="exp-mapa-svg" viewBox="0 0 ' + largura + ' ' + altura + '" style="width:' + Math.round(largura * expMapaZoom) + 'px;max-width:none" role="group" aria-label="Mapa visual de habilidades">' +
      arestas + caixas + '</svg></div>' +
      (nos.length > visiveis.length ? '<p class="sub">Mostrando ' + visiveis.length + ' de ' + nos.length + ' habilidades na árvore (aprendendo primeiro). A lista abaixo tem todas, com busca e filtros.</p>' : '');
  }
  views.mapa = function () {
    const todos = expNosMapa();
    const filtrados = todos.filter(n =>
      (expMapaFiltro === 'todos' || n.status === expMapaFiltro) &&
      (!expMapaBusca || (n.title + ' ' + n.area + ' ' + n.path).toLowerCase().includes(expMapaBusca.toLowerCase())));
    const contagem = s => todos.filter(n => n.status === s).length;
    const selecionado = todos.find(n => n.id === exp.map.selectedId) || filtrados[0] || null;
    const nomeNo = id => { const n = todos.find(x => x.id === id); return n ? n.title : id; };
    const descobrir = todos.filter(n => n.status === 'desenvolver' && n.courseId).slice(0, 4);
    return pageHead('Mapa de aprendizagem', 'Sua árvore de <em>habilidades</em>',
      'O que você já aprendeu, o que está aprendendo e o que vem depois — com pré-requisitos, relacionados e caminhos. Toca numa habilidade pra explorar.') +
      expSyncHtml() +
      '<div class="stats">' +
      '<div class="stat"><strong>' + contagem('aprendido') + '</strong><span>aprendidas</span></div>' +
      '<div class="stat"><strong>' + contagem('aprendendo') + '</strong><span>aprendendo</span></div>' +
      '<div class="stat"><strong>' + contagem('desenvolver') + '</strong><span>a desenvolver</span></div>' +
      '<div class="stat"><strong>' + new Set(todos.map(n => n.path || n.area)).size + '</strong><span>caminhos</span></div></div>' +
      '<div class="filtros" role="group" aria-label="Filtrar por estado">' +
      [['todos', 'Tudo'], ['aprendido', 'Aprendido'], ['aprendendo', 'Aprendendo'], ['desenvolver', 'A desenvolver']].map(([v, r]) =>
        '<button type="button" data-exp-mapa-filtro="' + v + '" class="' + (expMapaFiltro === v ? 'ativo' : '') + '" aria-pressed="' + (expMapaFiltro === v) + '">' + r + '</button>').join('') +
      '<span class="exp-zoom"><button type="button" data-exp-mapa-zoom="-" aria-label="Diminuir a árvore">−</button>' +
      '<button type="button" data-exp-mapa-zoom="0" aria-label="Voltar ao tamanho normal">100%</button>' +
      '<button type="button" data-exp-mapa-zoom="+" aria-label="Aumentar a árvore">+</button></span></div>' +
      '<input class="busca" id="expMapaBusca" type="text" placeholder="Buscar habilidade, área ou caminho…" value="' + esc(expMapaBusca) + '" aria-label="Buscar no mapa">' +
      '<div class="exp-legenda" aria-label="Legenda">' + Object.entries(EXP_STATUS).map(([k, v]) =>
        '<span><i class="exp-ponto exp-ponto-' + k + '"></i>' + v.rotulo + '</span>').join('') +
      '<span>Seta = pré-requisito</span></div>' +
      (filtrados.length ? expMapaSvg(filtrados) : vazioHtml('alvo', 'Nada com esse filtro', 'Limpa a busca ou escolhe outro estado pra ver sua árvore.')) +
      (selecionado ? '<section class="exp-painel exp-no-detalhe" aria-live="polite">' +
        '<div class="cartao-topo"><span class="area">' + esc(selecionado.area || 'Habilidade') + ' · ' + esc(selecionado.source || '') + '</span>' +
        '<span class="selo">' + EXP_STATUS[selecionado.status].rotulo + '</span></div>' +
        '<h2 style="font-size:1.5rem;margin:6px 0">' + esc(selecionado.title) + '</h2>' +
        '<p class="sub">' + esc(selecionado.desc || 'Habilidade do seu caminho de aprendizagem.') + '</p>' +
        '<p class="sub" style="margin-top:8px"><strong>Caminho:</strong> ' + esc(selecionado.path || selecionado.area || 'Meu caminho') + '</p>' +
        (expLista(selecionado.prereqs).length ? '<p class="sub"><strong>Pré-requisitos:</strong> ' + selecionado.prereqs.map(id =>
          '<button type="button" class="exp-chip-link" data-exp-no="' + esc(id) + '">' + esc(nomeNo(id)) + '</button>').join(' ') + '</p>' : '<p class="sub"><strong>Pré-requisitos:</strong> nenhum — dá pra começar por aqui.</p>') +
        (expLista(selecionado.related).length ? '<p class="sub"><strong>Relacionados:</strong> ' + selecionado.related.map(id =>
          '<button type="button" class="exp-chip-link" data-exp-no="' + esc(id) + '">' + esc(nomeNo(id)) + '</button>').join(' ') + '</p>' : '') +
        '<div class="filtros" role="group" aria-label="Mudar estado desta habilidade">' + Object.entries(EXP_STATUS).map(([k, v]) =>
          '<button type="button" data-exp-no-status="' + k + '" data-exp-no-id="' + esc(selecionado.id) + '" class="' + (selecionado.status === k ? 'ativo' : '') + '" aria-pressed="' + (selecionado.status === k) + '">' + v.rotulo + '</button>').join('') + '</div>' +
        /* Explicação ilustrada contextual da habilidade selecionada no mapa. */
        (window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
          titulo: selecionado.title,
          texto: [selecionado.area, selecionado.title, selecionado.desc, selecionado.path].filter(Boolean).join(' '),
          labels: [selecionado.area, selecionado.path].filter(Boolean),
          passos: expLista(selecionado.prereqs).map(id => 'Pré-requisito: ' + nomeNo(id))
            .concat(['Aprender: ' + selecionado.title])
            .concat(expLista(selecionado.related).map(id => 'Relacionado: ' + nomeNo(id))),
        }) : '') +
        '<div class="acoes">' +
        (selecionado.courseId ? '<button type="button" class="btn" data-course="' + esc(selecionado.courseId) + '">' + icone('livro') + ' Abrir curso</button>' : '') +
        (selecionado.guideId ? '<button type="button" class="btn" data-guide="' + esc(selecionado.guideId) + '">' + icone('coracao') + ' Abrir guia</button>' : '') +
        '<button type="button" class="btn secundario" data-exp-no-axia="' + esc(selecionado.id) + '">' + icone('faisca') + ' Estudar isso com a AXIA</button>' +
        (String(selecionado.id).startsWith('custom:') ? '<button type="button" class="btn secundario" data-exp-no-excluir="' + esc(selecionado.id) + '">' + icone('lixo') + ' Excluir habilidade</button>' : '') +
        '</div></section>' : '') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Lista do mapa</span><h2>Todas as habilidades</h2></div></div>' +
      ['aprendendo', 'aprendido', 'desenvolver'].map(status => {
        const lista = filtrados.filter(n => n.status === status);
        if (!lista.length) return '';
        return '<h3 class="exp-grupo-titulo"><i class="exp-ponto exp-ponto-' + status + '"></i> ' + EXP_STATUS[status].rotulo + ' (' + lista.length + ')</h3>' +
          '<div class="grade">' + lista.slice(0, 24).map(n =>
            '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(n.area || '') + '</span><span class="selo">' + esc(n.source || '') + '</span></div>' +
            '<h3>' + esc(n.title) + '</h3><p>' + esc(n.desc || n.path || '') + '</p>' +
            '<div class="acoes"><button type="button" class="btn secundario" data-exp-no="' + esc(n.id) + '">Explorar</button></div></article>').join('') + '</div>';
      }).join('') + '</section>' +
      (descobrir.length ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Descobrir</span><h2>Caminhos pra explorar</h2></div></div>' +
        '<div class="grade">' + descobrir.map(n =>
          '<article class="cartao ' + acento(n.title) + '"><div class="cartao-arte" aria-hidden="true">' + icone(iconeDaArea((n.area || '') + ' ' + n.title)) +
          '<span class="cartao-arte-num">NOVO</span></div><h3>' + esc(n.title) + '</h3><p>' + esc(n.desc || '') + '</p>' +
          '<div class="acoes"><button type="button" class="btn" data-exp-no-quero="' + esc(n.id) + '">' + expIcone('descoberta') + ' Quero aprender</button></div></article>').join('') + '</div></section>' : '') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Sua árvore</span><h2>Adicionar habilidade</h2></div></div>' +
      '<form id="expNoNovo" class="exp-painel">' +
      '<label for="expNoTitulo">Habilidade</label><input type="text" id="expNoTitulo" placeholder="Ex.: tocar acordes básicos, regra de três…" required>' +
      '<div class="exp-form-duas"><div><label for="expNoArea">Área / caminho</label><input type="text" id="expNoArea" placeholder="Ex.: Música"></div>' +
      '<div><label for="expNoStatus">Estado</label><select id="expNoStatus">' +
      Object.entries(EXP_STATUS).map(([k, v]) => '<option value="' + k + '"' + (k === 'desenvolver' ? ' selected' : '') + '>' + v.rotulo + '</option>').join('') + '</select></div></div>' +
      '<label for="expNoPre">Pré-requisito (opcional)</label><select id="expNoPre"><option value="">Nenhum</option>' +
      todos.slice(0, 60).map(n => '<option value="' + esc(n.id) + '">' + esc(n.title) + '</option>').join('') + '</select>' +
      '<div class="acoes"><button type="submit" class="btn">' + icone('mais') + ' Adicionar ao mapa</button></div></form></section>' +
      footer();
  };

  /* ---------- tela: radar de dificuldades ---------- */
  let expRadarFiltro = 'todos';
  function expRadarGrafico(itens) {
    const porArea = {};
    itens.filter(i => i.status !== 'resolvido').forEach(i => {
      const area = i.area || 'Geral';
      porArea[area] = Math.max(porArea[area] || 0, i.level || 1);
    });
    const areas = Object.entries(porArea).slice(0, 8);
    if (areas.length < 3) {
      return '<div class="exp-barras">' + areas.map(([area, nivel]) =>
        '<div class="exp-barra-linha"><span>' + esc(area) + '</span><div class="barra-progresso" role="img" aria-label="' + esc(area) + ': ' + expNivelRadar(nivel) + '"><i style="width:' + nivel * 20 + '%"></i></div><small>' + expNivelRadar(nivel) + '</small></div>').join('') + '</div>';
    }
    const cx = 160, cy = 150, raio = 105;
    const ponto = (i, frac) => {
      const ang = -Math.PI / 2 + i * 2 * Math.PI / areas.length;
      return (cx + Math.cos(ang) * raio * frac).toFixed(1) + ',' + (cy + Math.sin(ang) * raio * frac).toFixed(1);
    };
    const aneis = [0.25, 0.5, 0.75, 1].map(f =>
      '<polygon class="exp-radar-anel" points="' + areas.map((_, i) => ponto(i, f)).join(' ') + '"/>').join('');
    const eixos = areas.map((_, i) => {
      const [x, y] = ponto(i, 1).split(',');
      return '<line class="exp-radar-eixo" x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '"/>';
    }).join('');
    const forma = '<polygon class="exp-radar-forma" points="' + areas.map(([, nivel], i) => ponto(i, nivel / 5)).join(' ') + '"/>';
    const rotulos = areas.map(([area, nivel], i) => {
      const [x, y] = ponto(i, 1.18).split(',');
      const nome = area.length > 16 ? area.slice(0, 15) + '…' : area;
      return '<text class="exp-radar-rotulo" x="' + x + '" y="' + y + '" text-anchor="middle">' + esc(nome) + ' · ' + nivel + '/5</text>';
    }).join('');
    return '<svg class="exp-radar-svg" viewBox="0 0 320 300" role="img" aria-label="Radar por área: ' +
      esc(areas.map(([a, n]) => a + ' ' + expNivelRadar(n)).join(', ')) + '">' + aneis + eixos + forma + rotulos + '</svg>';
  }
  views.radar = function () {
    const todos = expItensRadar();
    const ativos = todos.filter(i => i.status !== 'resolvido');
    const filtrados = todos.filter(i =>
      expRadarFiltro === 'todos' ? true :
      expRadarFiltro === 'estudos' ? i.source === 'Meus Estudos' : i.source !== 'Meus Estudos');
    const tempo = expRespostaTexto('tempo');
    const proximos = ativos.slice(0, 3);
    return pageHead('Radar de dificuldades', 'Pontos de atenção, <em>sem constrangimento</em>',
      'Aqui dificuldade não é nota nem vergonha: é o mapa de onde um carinho a mais destrava tudo. Junta seus cursos, o diagnóstico e o Meus Estudos.') +
      expSyncHtml() +
      '<div class="filtros" role="group" aria-label="Filtrar radar">' +
      [['todos', 'Tudo'], ['geral', 'Cursos e vida'], ['estudos', 'Meus Estudos']].map(([v, r]) =>
        '<button type="button" data-exp-radar-filtro="' + v + '" class="' + (expRadarFiltro === v ? 'ativo' : '') + '" aria-pressed="' + (expRadarFiltro === v) + '">' + r + '</button>').join('') + '</div>' +
      (ativos.length
        ? '<section class="exp-painel exp-radar-topo"><div>' + expRadarGrafico(ativos) + '</div><div>' +
          '<span class="eyebrow"><i></i> Próximos passos gentis</span><h2 style="margin:6px 0">Começa por um só</h2>' +
          '<p class="sub">' + (tempo ? 'No seu ritmo (' + esc(tempo) + '), uma sessão curtinha já move o radar.' : 'Uma sessão curtinha já move o radar. Faz o diagnóstico pra AXIA ajustar o tamanho das sessões.') + '</p>' +
          '<ol class="exp-passos">' + proximos.map(i => '<li><strong>' + esc(i.title) + '</strong> — ' + esc(expRecomendacao(i)) + '</li>').join('') + '</ol>' +
          '<div class="acoes"><button type="button" class="btn" data-exp-radar-axia="' + esc(proximos[0].id) + '">' + icone('faisca') + ' Começar com a AXIA</button>' +
          '<button type="button" class="btn secundario" data-exp-nav="mapa">' + expIcone('mapa') + ' Ver no mapa</button></div></div></section>'
        : vazioHtml('check', 'Radar tranquilo por aqui', 'Nenhum ponto de atenção ativo agora. Quando algo travar, marca aqui ou conta pra AXIA — sem vergonha.',
            '<button type="button" class="btn" data-exp-nav="mapa">Explorar meu mapa</button>')) +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Detalhes</span><h2>Cada ponto, com recomendação</h2></div></div>' +
      (filtrados.length ? '<div class="grade">' + filtrados.map(i =>
        '<article class="cartao exp-radar-card' + (i.status === 'resolvido' ? ' resolvido' : '') + '">' +
        '<div class="cartao-topo"><span class="area">' + esc(i.source) + ' · ' + esc(i.area || '') + '</span>' +
        '<span class="selo' + (i.status === 'resolvido' ? '' : ' exp-selo-suave') + '">' + (i.status === 'resolvido' ? 'resolvido' : i.status === 'melhorando' ? 'melhorando' : expNivelRadar(i.level)) + '</span></div>' +
        '<h3>' + esc(i.title) + '</h3><p>' + esc(i.note || '') + '</p>' +
        (expLista(i.detalhes).length ? '<ul class="exp-lista">' + i.detalhes.slice(0, 5).map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>' : '') +
        '<div class="barra-progresso" role="img" aria-label="Intensidade ' + (i.level || 1) + ' de 5 — ' + expNivelRadar(i.level) + '"><i style="width:' + (i.level || 1) * 20 + '%"></i></div>' +
        '<p class="sub"><strong>Recomendação:</strong> ' + esc(i.recomendacaoServidor || expRecomendacao(i)) + '</p>' +
        /* Ver o ponto de atenção desenhado, mesmo já entendendo onde trava. */
        (window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
          titulo: i.title,
          texto: [i.area, i.title, i.note, expLista(i.detalhes).join('. ')].filter(Boolean).join(' '),
          labels: [i.area].filter(Boolean),
          passos: expLista(i.detalhes),
        }, ['exemplo', 'desenhos', 'passo-a-passo']) : '') +
        '<div class="acoes">' +
        '<button type="button" class="btn secundario pequeno" data-exp-radar-axia="' + esc(i.id) + '">' + icone('faisca') + ' Estudar com a AXIA</button>' +
        (i.courseId ? '<button type="button" class="btn secundario pequeno" data-course="' + esc(i.courseId) + '">Abrir curso</button>' : '') +
        (i.source === 'Meus Estudos' ? '<button type="button" class="btn secundario pequeno" data-nav="estudos">Meus Estudos</button>' : '') +
        (i.status !== 'melhorando' && i.status !== 'resolvido' ? '<button type="button" class="btn secundario pequeno" data-exp-radar-status="melhorando" data-exp-radar-id="' + esc(i.id) + '">Estou melhorando</button>' : '') +
        (i.status !== 'resolvido' ? '<button type="button" class="btn secundario pequeno" data-exp-radar-status="resolvido" data-exp-radar-id="' + esc(i.id) + '">' + icone('check') + ' Resolvi</button>'
          : '<button type="button" class="btn secundario pequeno" data-exp-radar-status="ativo" data-exp-radar-id="' + esc(i.id) + '">Reabrir</button>') +
        (String(i.id).startsWith('manual:') ? '<button type="button" class="btn secundario pequeno" data-exp-radar-excluir="' + esc(i.id) + '">' + icone('lixo') + ' Excluir</button>' : '') +
        '</div></article>').join('') + '</div>'
        : '<p class="sub">Nada neste filtro por enquanto.</p>') + '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Travou em algo?</span><h2>Marcar um ponto de atenção</h2></div></div>' +
      '<form id="expRadarNovo" class="exp-painel">' +
      '<label for="expRadarTitulo">O que está travando?</label><input type="text" id="expRadarTitulo" placeholder="Ex.: frações, concordância, inglês falado…" required>' +
      '<div class="exp-form-duas"><div><label for="expRadarArea">Área</label><input type="text" id="expRadarArea" placeholder="Ex.: Matemática"></div>' +
      '<div><label for="expRadarNivel">Quanto trava?</label><select id="expRadarNivel">' +
      [1, 2, 3, 4, 5].map(n => '<option value="' + n + '"' + (n === 3 ? ' selected' : '') + '>' + n + ' — ' + expNivelRadar(n) + '</option>').join('') + '</select></div></div>' +
      '<label for="expRadarNota">Detalhe (opcional)</label><textarea id="expRadarNota" rows="2" placeholder="Onde exatamente você trava?"></textarea>' +
      '<div class="acoes"><button type="submit" class="btn">' + expIcone('radar') + ' Adicionar ao radar</button></div></form></section>' +
      footer();
  };

  /* ---------- entradas nas telas existentes (sem mudar o aprovado) ---------- */
  function expCartaoDiagnostico() {
    const diag = exp.diagnostic;
    if (diag.status === 'feito') return '';
    const pulado = diag.status === 'pulado';
    const respondidos = EXP_PASSOS.filter(p => expRespostaTexto(p.key)).length;
    return '<section class="exp-convite" aria-label="Diagnóstico inicial">' +
      '<span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt=""></span><div>' +
      '<span class="area">Diagnóstico inicial · opcional</span>' +
      '<h2>' + (pulado ? 'Quando quiser, a gente se conhece melhor' : respondidos ? 'Continua nossa conversa rapidinha?' : 'Me conta como você aprende?') + '</h2>' +
      '<p>' + (pulado
        ? 'Você pulou o diagnóstico — tudo bem, nada fica bloqueado. Se um dia quiser, são 10 perguntinhas em conversa, puláveis e editáveis, pra AXIA adaptar tudo ao seu jeito.'
        : '10 perguntinhas em conversa natural — objetivo, jeito de aprender, tempo, instituição e acessibilidade. Pula o que quiser; edita depois no perfil.') + '</p>' +
      '<div class="acoes"><button type="button" class="btn" data-exp-nav="diagnostico">' + expIcone('conversa') + ' ' +
      (pulado ? 'Fazer agora' : respondidos ? 'Continuar (' + respondidos + ' de ' + EXP_PASSOS.length + ')' : 'Começar a conversa') + '</button>' +
      (!pulado ? '<button type="button" class="btn secundario" data-exp-diag-pular-tudo>Agora não</button>' : '') +
      '</div></div></section>';
  }
  function expSecaoCaminho() {
    const nos = expNosMapa();
    const radar = expItensRadar().filter(i => i.status !== 'resolvido');
    const aprendendo = nos.filter(n => n.status === 'aprendendo').length;
    const aprendido = nos.filter(n => n.status === 'aprendido').length;
    const memorias = expLista(exp.profile.memories).filter(m => m.enabled !== false).length;
    const cartao = (nav, ic, area, titulo, texto) =>
      '<article class="continuar-card exp-card-' + nav + '"><span class="area">' + area + '</span><h3>' + expIcone(ic) + ' ' + titulo + '</h3><p>' + texto + '</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-exp-nav="' + nav + '">Abrir ' + titulo.toLowerCase() + '</button></div></article>';
    return '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seu caminho</span><h2>Mapa, radar e perfil</h2></div></div>' +
      '<div class="continuar-grade">' +
      cartao('mapa', 'mapa', 'Mapa de aprendizagem', 'Meu mapa', aprendido + ' habilidade(s) aprendida(s), ' + aprendendo + ' em andamento — árvore com pré-requisitos e caminhos pra descobrir.') +
      cartao('radar', 'radar', 'Radar de dificuldades', 'Meu radar', radar.length
        ? radar.length + ' ponto(s) de atenção com recomendação gentil. Primeiro: ' + esc(radar[0].title) + '.'
        : 'Nenhum ponto de atenção ativo. Quando algo travar, ele aparece aqui sem constrangimento.') +
      cartao('perfil', 'memoria', 'Perfil inteligente', 'Meu perfil', memorias
        ? memorias + ' memória(s) ativa(s) adaptando suas aulas. Você vê, corrige, desativa ou exclui cada uma.'
        : 'Veja e controle o que a AXIA sabe de você — nada escondido.') +
      '</div>' + expSyncHtml() + '</section>';
  }
  const expInserirAntesRodape = (html, bloco) => {
    const i = html.lastIndexOf('<footer class="rodape-site">');
    return i >= 0 ? html.slice(0, i) + bloco + html.slice(i) : html + bloco;
  };
  const expInicioOriginal = views.inicio;
  views.inicio = function () {
    let html = expInicioOriginal();
    const convite = expCartaoDiagnostico();
    if (convite) {
      const fimHero = html.indexOf('</section>');
      html = fimHero >= 0 ? html.slice(0, fimHero + 10) + convite + html.slice(fimHero + 10) : convite + html;
    }
    return expInserirAntesRodape(html, expSecaoCaminho());
  };
  const expEspacoOriginal = views.espaco;
  views.espaco = function () { return expInserirAntesRodape(expEspacoOriginal(), expSecaoCaminho()); };
  const expConfigOriginal = views.configuracoes;
  views.configuracoes = function () {
    return expInserirAntesRodape(expConfigOriginal(),
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Perfil inteligente</span><h2>Diagnóstico e memórias</h2></div></div>' +
      '<div class="continuar-grade">' +
      '<article class="continuar-card exp-card-perfil"><span class="area">Memórias da AXIA</span><h3>' + expIcone('memoria') + ' Meu perfil</h3>' +
      '<p>Ver, corrigir, desativar ou excluir cada memória — e refazer o diagnóstico quando sua vida mudar.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-exp-nav="perfil">Abrir meu perfil</button>' +
      '<button type="button" class="btn secundario" data-exp-nav="diagnostico">Diagnóstico</button></div></article>' +
      '<article class="continuar-card exp-card-mapa"><span class="area">Mapa e radar</span><h3>' + expIcone('mapa') + ' Meu caminho</h3>' +
      '<p>Árvore de habilidades e radar de dificuldades, geral e do Meus Estudos.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-exp-nav="mapa">Mapa</button>' +
      '<button type="button" class="btn secundario" data-exp-nav="radar">Radar</button></div></article></div>' + expSyncHtml() + '</section>');
  };
  if (typeof views.estudos === 'function') {
    const expEstudosOriginal = views.estudos;
    views.estudos = function () {
      const radarEstudos = expItensRadar().filter(i => i.source === 'Meus Estudos' && i.status !== 'resolvido');
      const bloco = '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Radar completo</span><h2>Dificuldades sem constrangimento</h2></div></div>' +
        '<article class="continuar-card exp-card-radar"><span class="area">Meus Estudos + cursos + diagnóstico</span>' +
        '<h3>' + expIcone('radar') + ' Meu radar</h3><p>' + (radarEstudos.length
          ? radarEstudos.length + ' disciplina(s) pedindo carinho agora — a primeira é ' + esc(radarEstudos[0].title) + '. No radar completo tem recomendação gentil pra cada uma, junto com seus cursos.'
          : 'Nenhuma disciplina em ponto de atenção agora. O radar completo junta Meus Estudos, cursos e diagnóstico num lugar só.') + '</p>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-exp-nav="radar">Abrir meu radar</button>' +
        '<button type="button" class="btn secundario" data-exp-nav="mapa">Ver disciplinas no mapa</button></div></article></section>';
      return expInserirAntesRodape(expEstudosOriginal(), bloco);
    };
  }

  /* ---------- ligações da expansão ---------- */
  function expConfirmar(titulo, texto, aoConfirmar) {
    modal('<h2 style="margin-top:0">' + esc(titulo) + '</h2><p class="sub">' + esc(texto) + '</p>' +
      '<div class="acoes"><button type="button" class="btn" id="expConfirmarSim">Sim, pode</button>' +
      '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
    $('#expConfirmarSim').onclick = () => { closeModal(); aoConfirmar(); };
  }
  function expDiagSalvarPasso() {
    const passo = EXP_PASSOS[Math.min(EXP_PASSOS.length - 1, exp.diagnostic.step || 0)];
    const opcoes = $$('#expDiagForm [data-exp-diag-opcao].ativo').map(b => b.dataset.expDiagOpcao);
    const texto = ($('#expDiagTexto') ? $('#expDiagTexto').value : '').trim();
    if (opcoes.length || texto) exp.diagnostic.answers[passo.key] = { opcoes, texto, updatedAt: expAgora() };
    else delete exp.diagnostic.answers[passo.key];
    exp.diagnostic.updatedAt = expAgora();
    if (exp.diagnostic.status === 'novo' || exp.diagnostic.status === 'pulado') exp.diagnostic.status = 'fazendo';
    expAplicarDiagnosticoNasMemorias();
    expAplicarAcessibilidade();
  }
  async function expDiagTerminar() {
    exp.diagnostic.status = 'feito';
    exp.diagnostic.finishedAt = expAgora();
    exp.diagnostic.updatedAt = expAgora();
    expDiagEditando = false;
    expAplicarDiagnosticoNasMemorias();
    expRegistrar('Diagnóstico inicial concluído ou atualizado.');
    expSalvarLocal();
    let ok = false;
    if (user && navigator.onLine !== false) {
      try {
        const d = await api('/api/expansion/diagnostic', { method: 'POST', body: JSON.stringify({ diagnostic: expDiagnosticoServidor() }) });
        expReceberPayload(d);
        exp.diagnostic.status = 'feito';
        ok = await expPush();
      } catch { ok = await expPush(); }
    } else { expSync.pending = true; }
    toast(ok
      ? 'Diagnóstico guardado e sincronizado. Seu mapa e radar já usam isso.'
      : 'Diagnóstico guardado neste aparelho — sincroniza quando o servidor confirmar.');
    go('diagnostico');
  }
  function bindExpansao() {
    expLigarSyncRetry();
    $$('[data-exp-nav]').forEach(b => b.onclick = () => {
      if (b.dataset.expNav === 'diagnostico') {
        expDiagEditando = exp.diagnostic.status !== 'feito';
        if (user && !expPerguntasServidor.length) {
          const objetivo = encodeURIComponent(expRespostaTexto('objetivo') || '');
          api('/api/expansion/diagnostic/questions?goal=' + objetivo + '&topic=' + objetivo)
            .then(d => { expPerguntasServidor = expLista(d.questions); }).catch(() => {});
        }
      }
      go(b.dataset.expNav);
    });
    /* diagnóstico */
    $$('[data-exp-diag-opcao]').forEach(b => b.onclick = () => {
      const passo = EXP_PASSOS[exp.diagnostic.step || 0];
      if (passo && passo.tipo === 'single') $$('[data-exp-diag-opcao]').forEach(x => { if (x !== b) { x.classList.remove('ativo'); x.setAttribute('aria-pressed', 'false'); } });
      b.classList.toggle('ativo');
      b.setAttribute('aria-pressed', b.classList.contains('ativo'));
    });
    const formDiag = $('#expDiagForm');
    if (formDiag) formDiag.onsubmit = e => {
      e.preventDefault();
      expDiagSalvarPasso();
      if ((exp.diagnostic.step || 0) >= EXP_PASSOS.length - 1) { expDiagTerminar(); return; }
      exp.diagnostic.step = (exp.diagnostic.step || 0) + 1;
      expSalvar();
      render();
    };
    $$('[data-exp-diag-voltar]').forEach(b => b.onclick = () => {
      expDiagSalvarPasso();
      exp.diagnostic.step = Math.max(0, (exp.diagnostic.step || 0) - 1);
      expSalvar(); render();
    });
    $$('[data-exp-diag-pular]').forEach(b => b.onclick = () => {
      const passo = EXP_PASSOS[exp.diagnostic.step || 0];
      if (passo) delete exp.diagnostic.answers[passo.key];
      exp.diagnostic.updatedAt = expAgora();
      if ((exp.diagnostic.step || 0) >= EXP_PASSOS.length - 1) { expDiagTerminar(); return; }
      exp.diagnostic.step = (exp.diagnostic.step || 0) + 1;
      expAplicarDiagnosticoNasMemorias(); expSalvar(); render();
    });
    $$('[data-exp-diag-pular-tudo]').forEach(b => b.onclick = () => {
      if (formDiag) expDiagSalvarPasso();
      exp.diagnostic.status = 'pulado';
      exp.diagnostic.updatedAt = expAgora();
      expDiagEditando = false;
      expRegistrar('Diagnóstico pulado por enquanto (dá pra fazer quando quiser).');
      expSalvar();
      toast('Tudo bem pular. Nada fica bloqueado — o diagnóstico te espera no perfil.');
      go('inicio');
    });
    $$('[data-exp-diag-editar]').forEach(b => b.onclick = () => {
      const i = EXP_PASSOS.findIndex(p => p.key === b.dataset.expDiagEditar);
      exp.diagnostic.step = i >= 0 ? i : 0;
      expDiagEditando = true;
      go('diagnostico');
    });
    /* perfil e memórias */
    const geral = $('#expMemoriaGeral');
    if (geral) geral.onchange = async () => {
      exp.profile.memoryEnabled = geral.checked;
      exp.profile.updatedAt = expAgora();
      expRegistrar(geral.checked ? 'Memória da AXIA ligada.' : 'Memória da AXIA desligada.');
      if (typeof definirMemoria === 'function') await definirMemoria(geral.checked);
      await expSalvar(true);
      toast(geral.checked ? 'Memória da AXIA ligada.' : 'Memória da AXIA desligada. Suas memórias continuam aqui pra você ver e excluir.');
      render();
    };
    const perfilGeral = $('#expPerfilGeral');
    if (perfilGeral) perfilGeral.onchange = async () => {
      exp.profile.profileEnabled = perfilGeral.checked;
      exp.profile.updatedAt = expAgora();
      expRegistrar(perfilGeral.checked ? 'Perfil na AXIA ligado.' : 'Perfil na AXIA desligado.');
      await expSalvar(true);
      toast(perfilGeral.checked ? 'Perfil ligado na AXIA.' : 'Perfil desligado: a AXIA não recebe seu perfil.');
      render();
    };
    const buscaMem = $('#expMemBusca');
    if (buscaMem) buscaMem.addEventListener('input', () => {
      expMemBusca = buscaMem.value;
      const pos = buscaMem.selectionStart;
      render();
      const novo = $('#expMemBusca');
      if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch {} }
    });
    const formMem = $('#expMemNova');
    if (formMem) formMem.onsubmit = e => {
      e.preventDefault();
      const texto = $('#expMemTexto').value.trim();
      if (!texto) return;
      exp.profile.memories.unshift({ id: expId('mem'), category: 'Você contou', source: 'Você, no perfil', text: texto, enabled: true, createdAt: expAgora(), updatedAt: expAgora() });
      expRegistrar('Nova memória guardada por você.');
      expSalvar(); render();
      toast('Memória guardada. Você pode desativar ou excluir quando quiser.');
    };
    $$('[data-exp-mem-editar]').forEach(b => b.onclick = () => { expMemEditando = b.dataset.expMemEditar; render(); });
    $$('[data-exp-mem-cancelar]').forEach(b => b.onclick = () => { expMemEditando = null; render(); });
    $$('[data-exp-mem-form]').forEach(f => f.onsubmit = e => {
      e.preventDefault();
      const m = exp.profile.memories.find(x => x.id === f.dataset.expMemForm);
      const texto = f.querySelector('textarea').value.trim();
      if (m && texto) {
        m.text = texto; m.updatedAt = expAgora();
        expRegistrar('Memória corrigida: ' + texto.slice(0, 60));
        expSalvar();
      }
      expMemEditando = null; render();
      toast('Memória corrigida.');
    });
    $$('[data-exp-mem-alternar]').forEach(b => b.onclick = () => {
      const m = exp.profile.memories.find(x => x.id === b.dataset.expMemAlternar);
      if (!m) return;
      m.enabled = m.enabled === false;
      m.updatedAt = expAgora();
      expRegistrar((m.enabled ? 'Memória ativada: ' : 'Memória desativada: ') + m.text.slice(0, 60));
      expSalvar(); render();
    });
    $$('[data-exp-mem-excluir]').forEach(b => b.onclick = () => {
      const m = exp.profile.memories.find(x => x.id === b.dataset.expMemExcluir);
      if (!m) return;
      expConfirmar('Excluir esta memória?', '“' + m.text + '” sai do seu perfil e a AXIA não usa mais. Se veio do diagnóstico, refazer o diagnóstico pode recriar.', () => {
        exp.profile.memories = exp.profile.memories.filter(x => x.id !== m.id);
        if (String(m.id).startsWith('diag-')) expTombstone('diagnosticAnswers', m.id);
        expRegistrar('Memória excluída por você.');
        expSalvar(true); render();
        toast('Memória excluída.');
      });
    });
    $$('[data-exp-mem-apagar-todas]').forEach(b => b.onclick = () =>
      expConfirmar('Excluir todas as memórias?', 'A AXIA esquece o que está guardado aqui. Seu progresso, cursos e certificados não são apagados.', () => {
        exp.profile.memories = [];
        exp.profile.traits = {};
        expRegistrar('Todas as memórias excluídas por você.');
        expSalvar(true); render();
        toast('Memórias excluídas.');
      }));
    /* mapa */
    $$('[data-exp-mapa-filtro]').forEach(b => b.onclick = () => { expMapaFiltro = b.dataset.expMapaFiltro; render(); });
    const buscaMapa = $('#expMapaBusca');
    if (buscaMapa) buscaMapa.addEventListener('input', () => {
      expMapaBusca = buscaMapa.value;
      const pos = buscaMapa.selectionStart;
      render();
      const novo = $('#expMapaBusca');
      if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch {} }
    });
    $$('[data-exp-mapa-zoom]').forEach(b => b.onclick = () => {
      const z = b.dataset.expMapaZoom;
      expMapaZoom = z === '0' ? 1 : Math.min(1.8, Math.max(0.55, expMapaZoom + (z === '+' ? 0.2 : -0.2)));
      render();
    });
    const selecionarNo = id => { exp.map.selectedId = id; exp.map.updatedAt = expAgora(); expSalvar(); render(); };
    $$('[data-exp-no]').forEach(el => {
      el.addEventListener('click', () => selecionarNo(el.dataset.expNo));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selecionarNo(el.dataset.expNo); } });
    });
    $$('[data-exp-no-status]').forEach(b => b.onclick = () => {
      const no = expNosMapa().find(n => n.id === b.dataset.expNoId);
      if (!no) return;
      expSalvarNo({ ...no, status: b.dataset.expNoStatus });
      expRegistrar('Mapa: “' + no.title + '” agora está como ' + EXP_STATUS[b.dataset.expNoStatus].rotulo.toLowerCase() + '.');
      expSalvar(); render();
    });
    $$('[data-exp-no-quero]').forEach(b => b.onclick = () => {
      const no = expNosMapa().find(n => n.id === b.dataset.expNoQuero);
      if (!no) return;
      expSalvarNo({ ...no, status: 'aprendendo' });
      exp.map.selectedId = no.id;
      expRegistrar('Mapa: você quer aprender “' + no.title + '”.');
      expSalvar(); render();
      toast('“' + no.title + '” entrou no seu caminho como aprendendo.');
    });
    $$('[data-exp-no-excluir]').forEach(b => b.onclick = () =>
      expConfirmar('Excluir esta habilidade?', 'Ela sai da sua árvore. Cursos e progresso não são apagados.', () => {
        exp.map.nodes = exp.map.nodes.filter(n => n.id !== b.dataset.expNoExcluir);
        expTombstone('learningMapNodes', b.dataset.expNoExcluir);
        if (exp.map.selectedId === b.dataset.expNoExcluir) exp.map.selectedId = null;
        expSalvar(); render();
      }));
    $$('[data-exp-no-axia]').forEach(b => b.onclick = () => {
      const no = expNosMapa().find(n => n.id === b.dataset.expNoAxia);
      if (!no) return;
      const emEstudos = no.source === 'Meus Estudos';
      expConversarAxia('Quero estudar “' + no.title + '” (' + (no.area || '') + '). Me guia no meu jeito, um passo de cada vez, sem dar a resposta pronta.',
        emEstudos ? { modo: 'estudo', tela: 'mapa', disciplina: no.area } : { modo: 'curso', tela: 'mapa', curso: no.title });
    });
    const formNo = $('#expNoNovo');
    if (formNo) formNo.onsubmit = e => {
      e.preventDefault();
      const titulo = $('#expNoTitulo').value.trim();
      if (!titulo) return;
      const area = $('#expNoArea').value.trim() || 'Meu caminho';
      const no = { id: 'custom:' + expId('no'), title: titulo, area, path: area, source: 'Você adicionou',
        status: $('#expNoStatus').value, desc: 'Habilidade que você colocou na sua árvore.',
        prereqs: $('#expNoPre').value ? [$('#expNoPre').value] : [], related: [] };
      expSalvarNo(no);
      exp.map.selectedId = no.id;
      expRegistrar('Mapa: habilidade “' + titulo + '” adicionada por você.');
      expSalvar(); render();
      toast('Habilidade adicionada à sua árvore.');
    };
    /* radar */
    $$('[data-exp-radar-filtro]').forEach(b => b.onclick = () => { expRadarFiltro = b.dataset.expRadarFiltro; render(); });
    $$('[data-exp-radar-status]').forEach(b => b.onclick = () => {
      const itemRadar = expItensRadar().find(i => i.id === b.dataset.expRadarId) || {};
      exp.radar.overrides[b.dataset.expRadarId] = { status: b.dataset.expRadarStatus, title: itemRadar.title || '',
        level: itemRadar.level || 3, note: itemRadar.note || '', source: itemRadar.source || '', updatedAt: expAgora() };
      exp.radar.updatedAt = expAgora();
      expSalvar(); render();
      toast(b.dataset.expRadarStatus === 'resolvido' ? 'Que vitória! Ponto marcado como resolvido.' : 'Registrado. Um passo de cada vez.');
    });
    $$('[data-exp-radar-excluir]').forEach(b => b.onclick = () =>
      expConfirmar('Excluir este ponto do radar?', 'Ele sai do seu radar. Você pode marcar de novo quando quiser.', () => {
        exp.radar.items = exp.radar.items.filter(i => i.id !== b.dataset.expRadarExcluir);
        expTombstone('radarSignals', b.dataset.expRadarExcluir);
        expSalvar(); render();
      }));
    $$('[data-exp-radar-axia]').forEach(b => b.onclick = () => {
      const item = expItensRadar().find(i => i.id === b.dataset.expRadarAxia);
      if (!item) return;
      const emEstudos = item.source === 'Meus Estudos';
      expConversarAxia('Estou travando em “' + item.title + '”. ' + (item.note || '') + ' Me ajuda com um passo pequeno, no meu jeito, sem dar a resposta pronta.',
        emEstudos ? { modo: 'estudo', tela: 'radar', disciplina: item.title } : { modo: 'curso', tela: 'radar', curso: item.title });
    });
    const formRadar = $('#expRadarNovo');
    if (formRadar) formRadar.onsubmit = e => {
      e.preventDefault();
      const titulo = $('#expRadarTitulo').value.trim();
      if (!titulo) return;
      exp.radar.items.unshift({ id: 'manual:' + expId('radar'), title: titulo,
        area: $('#expRadarArea').value.trim() || 'Geral', level: Number($('#expRadarNivel').value) || 3,
        note: $('#expRadarNota').value.trim() || 'Você marcou esse ponto de atenção.', source: 'Você marcou',
        createdAt: expAgora(), updatedAt: expAgora() });
      exp.radar.updatedAt = expAgora();
      expSalvar(); render();
      toast('Ponto adicionado ao radar, com recomendação gentil.');
    };
  }

  /* ---------- integração com navegação/render existentes ---------- */
  const expBindViewOriginal = bindView;
  bindView = function () { expBindViewOriginal(); bindExpansao(); };
  const expRenderOriginal = render;
  render = function () {
    expRenderOriginal();
    const mais = $$('#menuInferior button').find(b => b.dataset.nav === 'mais');
    if (mais && ['diagnostico', 'perfil', 'mapa', 'radar'].includes(view)) mais.classList.add('ativo');
    $$('#topoLinks button').forEach(b => { if (b.dataset.expNav) b.classList.toggle('ativo', b.dataset.expNav === view); });
  };
  const expAbrirMaisOriginal = abrirMais;
  abrirMais = function () {
    expAbrirMaisOriginal();
    const caixa = $('#modalCaixa .folha-itens');
    if (!caixa) return;
    const item = (nav, ic, titulo, sub) => '<button type="button" class="folha-item" data-exp-nav="' + nav + '">' +
      '<span class="folha-icone">' + expIcone(ic) + '</span><span>' + titulo + '<small>' + sub + '</small></span>' + icone('seta', 'seta') + '</button>';
    caixa.insertAdjacentHTML('beforeend',
      item('diagnostico', 'conversa', 'Diagnóstico inicial', 'Conversa opcional, pulável e editável') +
      item('perfil', 'memoria', 'Perfil inteligente', 'Memórias: ver, corrigir, desativar, excluir') +
      item('mapa', 'mapa', 'Mapa de aprendizagem', 'Árvore de habilidades e caminhos') +
      item('radar', 'radar', 'Radar de dificuldades', 'Geral + Meus Estudos, sem constrangimento'));
    $$('#modalCaixa [data-exp-nav]').forEach(b => b.onclick = () => go(b.dataset.expNav));
  };
  const topoLinks = $('#topoLinks');
  if (topoLinks && !topoLinks.querySelector('[data-exp-nav="mapa"]')) {
    topoLinks.insertAdjacentHTML('beforeend',
      '<button type="button" data-exp-nav="mapa">Mapa</button><button type="button" data-exp-nav="radar">Radar</button>');
    $$('#topoLinks [data-exp-nav]').forEach(b => b.onclick = () => go(b.dataset.expNav));
  }
  const expAfterLoginOriginal = afterLogin;
  afterLogin = async function (d) {
    await expAfterLoginOriginal(d);
    expSync.loadedFor = null;
    expPull();
  };
  const expSairOriginal = sairDaConta;
  sairDaConta = async function () {
    expSync.loadedFor = null; expSync.status = 'local';
    expSync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.';
    await expSairOriginal();
  };

  /* boot: quando a conta aparecer (boot assíncrono), puxa a expansão;
     se ficou pendente, tenta de novo com calma, sem martelar o servidor. */
  expAplicarAcessibilidade();
  setInterval(() => {
    if (!user) return;
    const chave = user.id || user.email;
    if (expSync.loadedFor !== chave && !expSync.pulling) { expPull(); return; }
    if (expSync.pending && navigator.onLine !== false && expAgora() - expSync.lastTry > 30000) {
      expPush().then(() => expAtualizarSyncNaTela());
    }
  }, 900);
})();
