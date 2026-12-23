'use strict';
/* AXJLearn — Experiência: boas-vindas ("O que te trouxe até aqui?"),
   início adaptativo/personalizado, memória educacional com consentimento
   e Caixa de Curiosidades. Carregado depois de app/estudos/expansao/
   parte2/modalidades/fontes: estende as telas existentes sem mudar
   identidade, conta/Google, bolha nem a regra da AXIA. Sem pagamento.
   Contrato: GET/PUT /api/experience -> {experience, derived};
   POST /api/experience/curiosities/:id/transform ao transformar.
   Guarda em localStorage (axjlearn-experience-v1), sincroniza com
   debounce e merge sem perder o local; o status diz a verdade:
   offline, só neste aparelho ou sincronizado — nunca finge. */
(function () {
  if (window.__AXJ_EXPERIENCIA__) return;
  window.__AXJ_EXPERIENCIA__ = true;

  /* ---------- ícones próprios no mesmo traço do app ---------- */
  const XP_ICONES = {
    lampada: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1.1 2.1h-4.8c-.1-.9-.4-1.6-1.1-2.1A6 6 0 0 1 12 3z"/>',
    caixa: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>',
    memoria: '<path d="M12 4a4 4 0 0 1 4 4c1.8.6 3 2.2 3 4.2 0 1-.4 1.9-1 2.6V17a3 3 0 0 1-3 3h-1V8.5A4.5 4.5 0 0 0 12 4z"/><path d="M12 4a4 4 0 0 0-4 4C6.2 8.6 5 10.2 5 12.2c0 1 .4 1.9 1 2.6V17a3 3 0 0 0 3 3h1V8.5A4.5 4.5 0 0 1 12 4z"/>',
    ajustes: '<path d="M4 8h10M18 8h2M4 16h4M12 16h8"/><circle cx="16" cy="8" r="2.2"/><circle cx="10" cy="16" r="2.2"/>',
    mao: '<path d="M8 12V6a1.6 1.6 0 0 1 3.2 0V5a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2 0v6.5c0 4-2.6 7.5-6.6 7.5S5.6 17.6 4 14.6L2.6 12a1.7 1.7 0 0 1 2.9-1.7L8 13"/>',
    link: '<path d="M10 14a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7-7.1L11 6"/><path d="M14 10a5 5 0 0 0-7.1 0L4.5 12.4a5 5 0 0 0 7 7.1L13 18"/>',
    audio: '<path d="M4 10v4h3.5L12 18.5v-13L7.5 10z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>',
    documento: '<path d="M6 3.5h9L19.5 8v12.5h-13.5z"/><path d="M14.5 3.5V8.5h5M9 13h6M9 16.5h6"/>',
    trecho: '<path d="M5 5h14M5 10h14M5 15h9"/><path d="M15.5 20.5 19 17l-1.8-1.8-3.5 3.5-.5 2.3z"/>',
    subir: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    descer: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    oculto: '<path d="M4 4l16 16"/><path d="M9.9 6.2A9.4 9.4 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.3 3.7M6 8.5A16.6 16.6 0 0 0 2.5 12S6 18 12 18c1.4 0 2.7-.3 3.9-.9"/>',
    relacao: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.2 8.2 15.8 15.8"/>'
  };
  const xpIcone = (nome, cls) => '<svg class="icone ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (XP_ICONES[nome] || (typeof ICONES !== 'undefined' && ICONES[nome]) || (typeof ICONES !== 'undefined' && ICONES.faisca) || '') + '</svg>';

  /* ---------- catálogos (ids do contrato) ---------- */
  const XP_RAZOES = [
    { id: 'aprender-novo', icone: 'faisca', titulo: 'Quero aprender algo novo', desc: 'Um assunto do zero, no meu ritmo.' },
    { id: 'ja-estudo', icone: 'calendario', titulo: 'Já estudo e preciso de acompanhamento', desc: 'Escola, faculdade ou curso em andamento.' },
    { id: 'profissional', icone: 'alvo', titulo: 'Quero me preparar profissionalmente', desc: 'Profissão, renda e novas oportunidades.' },
    { id: 'fazendo', icone: 'ferramentas', titulo: 'Aprender fazendo', desc: 'Projetos e prática, mão na massa.' },
    { id: 'curiosidades', icone: 'lampada', titulo: 'Tenho algumas curiosidades', desc: 'Coisas que vi e quero entender depois.' },
    { id: 'prova', icone: 'premio', titulo: 'Quero me preparar para uma prova', desc: 'ENEM, vestibular ou concurso público.' },
    { id: 'conversar-axia', icone: 'faisca', titulo: 'Conversar com a AXIA', desc: 'Tirar dúvidas e pensar junto.' },
    { id: 'explorar', icone: 'bussola', titulo: 'Ainda não sei, quero explorar', desc: 'Olhar em volta, sem compromisso.' }
  ];
  const XP_SECOES = [
    { id: 'continuar', titulo: 'Continuar aprendendo', desc: 'Seu próximo passo', h2: ['seu proximo passo'] },
    { id: 'recomendacoes', titulo: 'Recomendações pra você', desc: 'Com o porquê de cada uma', h2: ['combinam com voce'] },
    { id: 'curiosidades', titulo: 'Curiosidades recentes', desc: 'Sua Caixa de Curiosidades', h2: [] },
    { id: 'memoria', titulo: 'Memória educacional', desc: 'O que a AXIA pode lembrar', h2: [] },
    { id: 'explorar', titulo: 'Pra explorar hoje', desc: 'Cursos pra descobrir', h2: ['pra explorar hoje'] },
    { id: 'praticas', titulo: 'Aprender fazendo', desc: 'Práticas, projetos e trilhas', h2: ['aprender fazendo', 'modos de aula, projetos e trilhas'] },
    { id: 'vida', titulo: 'Vida real', desc: 'Mãe, como faz?', h2: ['mae, como faz?'] },
    { id: 'comunidades', titulo: 'Comunidades', desc: 'Aprender junto', h2: ['aprender junto'] },
    { id: 'objetivos', titulo: 'Seus objetivos', desc: 'Onde você quer chegar', h2: ['onde voce quer chegar'] },
    { id: 'caminho', titulo: 'Seu caminho', desc: 'Mapa, radar e perfil', h2: ['mapa, radar e perfil'] }
  ];
  const XP_ATALHOS = [
    { id: 'axia', nav: 'axia', icone: 'faisca', titulo: 'Conversar com a AXIA' },
    { id: 'explorar', nav: 'explorar', icone: 'bussola', titulo: 'Explorar cursos' },
    { id: 'estudos', nav: 'estudos', icone: 'calendario', titulo: 'Meus Estudos' },
    { id: 'curiosidades', nav: 'curiosidades', icone: 'caixa', titulo: 'Caixa de Curiosidades' },
    { id: 'vida', nav: 'vida', icone: 'coracao', titulo: 'Mãe, como faz?' },
    { id: 'fazendo', nav: 'fazendo', icone: 'ferramentas', titulo: 'Aprender Fazendo' },
    { id: 'trilhas', nav: 'trilhas', icone: 'camadas', titulo: 'Minhas trilhas' },
    { id: 'mapa', nav: 'mapa', icone: 'bussola', titulo: 'Mapa de aprendizagem' },
    { id: 'radar', nav: 'radar', icone: 'alvo', titulo: 'Radar de dificuldades' },
    { id: 'memoria-educacional', nav: 'memoria-educacional', icone: 'memoria', titulo: 'Memória educacional' },
    { id: 'comunidade', nav: 'comunidade', icone: 'pessoas', titulo: 'Comunidades' },
    { id: 'espaco', nav: 'espaco', icone: 'usuario', titulo: 'Meu espaço' },
    { id: 'biblioteca', nav: 'biblioteca', icone: 'livro', titulo: 'Biblioteca' },
    { id: 'certificados', nav: 'certificados', icone: 'premio', titulo: 'Certificados' },
    { id: 'personalizar-inicio', nav: 'personalizar-inicio', icone: 'ajustes', titulo: 'Personalizar início' },
    { id: 'boas-vindas', nav: 'boas-vindas', icone: 'mao', titulo: 'O que te trouxe até aqui' }
  ];
  const XP_TIPOS_CURIOSIDADE = [
    { id: 'texto', icone: 'nota', titulo: 'Texto', ajuda: 'Uma ideia, pergunta ou anotação sua.' },
    { id: 'link', icone: 'link', titulo: 'Link', ajuda: 'Um endereço http ou https pra rever depois.' },
    { id: 'imagem', icone: 'imagem', titulo: 'Imagem', ajuda: 'Foto ou imagem que despertou a curiosidade.' },
    { id: 'print', icone: 'celular', titulo: 'Print', ajuda: 'Captura de tela de algo que você viu.' },
    { id: 'documento', icone: 'documento', titulo: 'Documento', ajuda: 'PDF ou documento pra estudar depois.' },
    { id: 'audio', icone: 'audio', titulo: 'Áudio', ajuda: 'Um áudio curto pra ouvir e entender.' },
    { id: 'trecho', icone: 'trecho', titulo: 'Trecho', ajuda: 'Um pedaço de texto copiado de algum lugar.' }
  ];
  const XP_TRANSFORMAR = [
    { id: 'resposta', titulo: 'Resposta da AXIA', via: 'axia' },
    { id: 'aula', titulo: 'Aula', via: 'plano' },
    { id: 'minicurso', titulo: 'Minicurso', via: 'plano' },
    { id: 'curso', titulo: 'Curso completo', via: 'plano' },
    { id: 'pesquisa', titulo: 'Pesquisa guiada', via: 'axia' },
    { id: 'pratica', titulo: 'Prática', via: 'axia' },
    { id: 'projeto', titulo: 'Projeto', via: 'axia' },
    { id: 'trilha', titulo: 'Trilha', via: 'plano' }
  ];
  const XP_KINDS_MEMORIA = [
    { id: 'conhecimento', titulo: 'Conhecimento adquirido' },
    { id: 'dificuldade', titulo: 'Dificuldade' },
    { id: 'reforco', titulo: 'Precisa de reforço' },
    { id: 'erro', titulo: 'Erro recorrente' },
    { id: 'estrategia', titulo: 'Estratégia que funciona' },
    { id: 'interesse', titulo: 'Interesse' },
    { id: 'objetivo', titulo: 'Objetivo' },
    { id: 'projeto', titulo: 'Projeto em desenvolvimento' },
    { id: 'pratica', titulo: 'Demonstrado na prática' },
    { id: 'revisao', titulo: 'Precisa revisar' }
  ];
  const XP_LIMITE_ARQUIVO = Math.round(1.1 * 1024 * 1024); /* ~1,1 MB por arquivo */
  const XP_CHAVE_LOCAL = 'axjlearn-experience-v1';

  /* ---------- utilidades ---------- */
  const xpLista = v => Array.isArray(v) ? v : [];
  const xpTexto = v => String(v == null ? '' : v).trim();
  const xpAgora = () => Date.now();
  const xpUid = p => (p || 'xp') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const xpCorta = (s, n) => { s = xpTexto(s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; };
  const xpData = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
  const xpSemAcento = s => xpTexto(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const xpUrlSegura = u => /^https?:\/\/[^\s]+$/i.test(xpTexto(u)) ? xpTexto(u) : '';
  const xpRazao = id => XP_RAZOES.find(r => r.id === id) || null;
  const xpSecaoDef = id => XP_SECOES.find(s => s.id === id) || null;
  const xpAtalhoDef = id => XP_ATALHOS.find(a => a.id === id) || null;
  const xpTipoCur = id => XP_TIPOS_CURIOSIDADE.find(t => t.id === id) || XP_TIPOS_CURIOSIDADE[0];
  const xpKindTitulo = id => { const k = XP_KINDS_MEMORIA.find(x => x.id === id); return k ? k.titulo : xpTexto(id) || 'Outro'; };
  const xpTamanho = bytes => !bytes ? '' : bytes < 1024 ? bytes + ' B' : bytes < 1024 * 1024 ? Math.round(bytes / 1024) + ' KB' : (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  const xpIlustradas = (titulo, texto, passos) => {
    try {
      if (!window.AXJ_ILUSTRADAS || typeof window.AXJ_ILUSTRADAS.opcoes !== 'function') return '';
      return '<div class="xp-ilustradas">' + window.AXJ_ILUSTRADAS.opcoes({
        titulo: xpCorta(titulo, 80), texto: xpTexto(texto), passos: xpLista(passos).filter(Boolean)
      }) + '</div>';
    } catch { return ''; }
  };

  /* ---------- normalização (aceita apelidos, preserva extras) ---------- */
  function xpStatusOnboarding(v) {
    const s = xpSemAcento(v);
    if (['concluido', 'concluida', 'done', 'completed', 'complete', 'finished', 'feito', 'respondido'].includes(s)) return 'concluido';
    if (['pulado', 'pulada', 'skipped', 'skip', 'adiado', 'depois'].includes(s)) return 'pulado';
    return 'novo';
  }
  function xpSecoesNorm(bruto) {
    const recebidas = xpLista(bruto).filter(s => s && xpSecaoDef(s.id));
    const ordenadas = recebidas.slice().sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
    const ids = ordenadas.map(s => s.id);
    for (const def of XP_SECOES) if (!ids.includes(def.id)) ids.push(def.id);
    return ids.map((id, i) => {
      const s = recebidas.find(x => x.id === id) || {};
      return { ...s, id, visible: s.visible !== false && s.visivel !== false, order: i };
    });
  }
  function xpAtalhosNorm(bruto) {
    const vistos = new Set(); const saida = [];
    for (const item of xpLista(bruto)) {
      const id = typeof item === 'string' ? item : item && (item.id || item.nav || item.view);
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      saida.push(typeof item === 'string' ? id : { ...item, id });
    }
    return saida;
  }
  function xpMemoriaItemNorm(m) {
    if (!m || typeof m !== 'object') return null;
    const texto = xpTexto(m.text || m.texto || m.content || m.value || m.title || m.titulo || m.detail || m.detalhe);
    if (!texto && !m.id) return null;
    const ativa = m.enabled !== false && m.ativo !== false && !['desativado', 'desativada', 'disabled', 'off', 'inativo'].includes(xpSemAcento(m.status));
    return {
      ...m,
      id: xpTexto(m.id) || xpUid('mem'),
      kind: XP_KINDS_MEMORIA.some(k => k.id === xpTexto(m.kind || m.tipo || m.category || m.categoria)) ? xpTexto(m.kind || m.tipo || m.category || m.categoria) : 'conhecimento',
      text: texto, title: xpTexto(m.title || m.titulo) || texto.slice(0, 240),
      detail: xpTexto(m.detail || m.detalhe), topic: xpTexto(m.topic || m.assunto),
      source: xpTexto(m.source || m.fonte || m.origem),
      evidence: xpTexto(m.evidence || m.evidencia || m.reason || m.motivo),
      enabled: ativa,
      status: ativa ? 'ativa' : 'desativada',
      createdAt: Number(m.createdAt) || Number(m.updatedAt) || null,
      updatedAt: Number(m.updatedAt) || Number(m.createdAt) || null
    };
  }
  function xpArquivoNorm(f) {
    if (!f || typeof f !== 'object') return null;
    const dataUrl = xpTexto(f.dataUrl || f.dataURL || f.url);
    return {
      name: xpTexto(f.name || f.nome) || 'arquivo',
      mime: xpTexto(f.mime || f.type || f.tipo), type: xpTexto(f.type || f.mime || f.tipo),
      size: Number(f.size || f.tamanho) || 0,
      dataUrl: /^data:(image|audio|application|text)\//i.test(dataUrl) ? dataUrl : ''
    };
  }
  function xpCuriosidadeNorm(c) {
    if (!c || typeof c !== 'object') return null;
    const tipoBruto = xpSemAcento(c.type || c.kind || c.tipo) || 'texto';
    const tipo = XP_TIPOS_CURIOSIDADE.some(t => t.id === tipoBruto) ? tipoBruto : 'texto';
    const etiquetas = Array.isArray(c.tags || c.etiquetas)
      ? (c.tags || c.etiquetas).map(xpTexto).filter(Boolean)
      : xpTexto(c.tags || c.etiquetas).split(/[,;]/).map(xpTexto).filter(Boolean);
    return {
      ...c,
      id: xpTexto(c.id) || xpUid('cur'),
      type: tipo, kind: tipo,
      title: xpTexto(c.title || c.titulo),
      text: xpTexto(c.text || c.texto || c.content || c.note || c.nota || c.body || c.corpo),
      body: xpTexto(c.body || c.corpo || c.text || c.texto || c.content || c.note || c.nota),
      url: xpUrlSegura(c.url || c.link),
      category: xpTexto(c.category || c.categoria),
      tags: [...new Set(etiquetas)].slice(0, 12),
      favorite: !!(c.favorite || c.favorito || c.favorita),
      file: xpArquivoNorm(c.file || c.arquivo || c.attachment),
      attachment: (() => { const f = xpArquivoNorm(c.attachment || c.file || c.arquivo); return f ? { name: f.name, type: f.type || f.mime, size: f.size, dataUrl: f.dataUrl } : null; })(),
      status: xpTexto(c.status) || 'nova',
      relatedAccepted: xpLista(c.relatedAccepted).map(xpTexto).filter(Boolean),
      relatedDismissed: xpLista(c.relatedDismissed).map(xpTexto).filter(Boolean),
      relatedIds: xpLista(c.relatedIds || c.relacionadas).map(xpTexto).filter(Boolean),
      transformations: xpLista(c.transformations || c.transformacoes),
      createdAt: Number(c.createdAt) || Number(c.updatedAt) || null,
      updatedAt: Number(c.updatedAt) || Number(c.createdAt) || null
    };
  }
  function xpDeletedNorm(bruto) {
    const mapa = new Map();
    for (const d of xpLista(bruto)) {
      if (!d || typeof d !== 'object') continue;
      const collection = xpTexto(d.collection || d.colecao || d.type || d.tipo);
      const id = xpTexto(d.id || d.itemId);
      if (!collection || !id) continue;
      const chave = collection + ':' + id;
      const atual = mapa.get(chave);
      const deletedAt = Number(d.deletedAt || d.at) || 0;
      if (!atual || deletedAt >= atual.deletedAt) mapa.set(chave, { collection, id, deletedAt });
    }
    return [...mapa.values()];
  }
  function xpVazio() {
    return {
      onboarding: { status: 'novo', reasons: [], note: '', updatedAt: null },
      home: { sections: xpSecoesNorm([]), shortcuts: [], updatedAt: null },
      educationalMemory: { enabled: false, useInAxia: false, items: [], updatedAt: null },
      curiosities: [],
      relations: [],
      deleted: [],
      updatedAt: null
    };
  }
  function xpNormalizar(bruto) {
    const base = xpVazio();
    if (!bruto || typeof bruto !== 'object') return base;
    const saida = { ...bruto }; /* chaves de outras frentes não se perdem */
    const ob = bruto.onboarding || bruto.boasVindas || {};
    saida.onboarding = {
      ...ob,
      status: xpStatusOnboarding(ob.status),
      reasons: [...new Set(xpLista(ob.reasons || ob.razoes || ob.motivos).map(xpTexto).filter(id => xpRazao(id)))],
      note: xpTexto(ob.note || ob.nota || ob.texto),
      updatedAt: Number(ob.updatedAt) || null
    };
    const home = bruto.home || bruto.inicio || {};
    saida.home = {
      ...home,
      sections: xpSecoesNorm(home.sections || home.secoes),
      shortcuts: xpAtalhosNorm(home.shortcuts || home.atalhos),
      updatedAt: Number(home.updatedAt) || null
    };
    const mem = bruto.educationalMemory || bruto.memoriaEducacional || {};
    saida.educationalMemory = {
      ...mem,
      enabled: !!(mem.enabled || mem.ativada || mem.ativo),
      useInAxia: !!(mem.useInAxia || mem.usarNaAxia || mem.useInAXIA),
      items: xpLista(mem.items || mem.itens).map(xpMemoriaItemNorm).filter(Boolean),
      updatedAt: Number(mem.updatedAt) || null
    };
    saida.curiosities = xpLista(bruto.curiosities || bruto.curiosidades).map(xpCuriosidadeNorm).filter(Boolean);
    saida.relations = xpLista(bruto.relations || bruto.relacoes).filter(r => r && typeof r === 'object');
    saida.deleted = xpDeletedNorm(bruto.deleted || bruto.excluidos);
    saida.updatedAt = Number(bruto.updatedAt) || null;
    for (const c of saida.curiosities) {
      for (const id of c.relatedAccepted) if (!saida.relations.some(r => [r.fromId, r.toId].sort().join('>') === [c.id, id].sort().join('>')))
        saida.relations.push({ id: c.id + '>' + id, fromId: c.id, toId: id, status: 'aceita', updatedAt: c.updatedAt });
      for (const id of c.relatedDismissed) if (!saida.relations.some(r => [r.fromId, r.toId].sort().join('>') === [c.id, id].sort().join('>')))
        saida.relations.push({ id: c.id + '>' + id, fromId: c.id, toId: id, status: 'recusada', updatedAt: c.updatedAt });
    }
    return xpAplicarTombstones(saida);
  }
  function xpAplicarTombstones(exp) {
    const mortos = new Map(exp.deleted.map(d => [d.collection + ':' + d.id, d.deletedAt || 0]));
    const vivo = (colecoes, item) => !colecoes.some(col => {
      const quando = mortos.get(col + ':' + item.id);
      return quando != null && quando >= (item.updatedAt || 0);
    });
    exp.curiosities = exp.curiosities.filter(c => vivo(['curiosities', 'curiosidades'], c));
    exp.educationalMemory.items = exp.educationalMemory.items.filter(m => vivo(['educationalMemory', 'memory', 'memoriaEducacional', 'memoria'], m));
    return exp;
  }
  function xpDerivedNorm(bruto) {
    if (!bruto || typeof bruto !== 'object') return null;
    return {
      recommendations: xpLista(bruto.recommendations || bruto.recomendacoes),
      plan: bruto.plan || bruto.plano || null,
      shortcuts: xpAtalhosNorm(bruto.shortcuts || bruto.atalhos),
      relationSuggestions: xpLista(bruto.relationSuggestions || bruto.relacoesSugeridas || bruto.suggestedRelations)
    };
  }

  /* ---------- estado local + sincronização honesta ---------- */
  let xp = xpVazio();
  try { xp = xpNormalizar(JSON.parse(localStorage.getItem(XP_CHAVE_LOCAL) || 'null')); } catch { xp = xpVazio(); }
  let xpDerived = null;
  const xpSync = { status: 'local', msg: 'Guardado neste aparelho por enquanto.', loadedFor: null, pending: false, timer: null, lastTry: 0, pulling: false, pushing: false };
  const xpUi = {
    draftReasons: null, draftNote: null, draftDirty: false,
    busca: '', tipoFiltro: 'todos', categoriaFiltro: 'todas', soFavoritos: false, tagFiltro: '',
    editandoCuriosidade: null, arquivoPendente: undefined, arquivoErro: '',
    editandoMemoria: null, focoSeletor: null, focoTitulo: false, recAtual: []
  };

  function xpSalvarLocal() {
    try { localStorage.setItem(XP_CHAVE_LOCAL, JSON.stringify(xp)); return true; }
    catch {
      xpSync.status = navigator.onLine === false ? 'offline' : 'local';
      xpSync.msg = 'Não coube tudo neste aparelho (arquivos grandes ocupam espaço). O que der, sincroniza com a conta.';
      return false;
    }
  }
  function xpStatusPadrao() {
    if (navigator.onLine === false) { xpSync.status = 'offline'; xpSync.msg = 'Offline agora: guardado neste aparelho e sobe quando a internet voltar.'; }
    else if (!user) { xpSync.status = 'local'; xpSync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.'; }
  }
  function xpAlterou() {
    xp.updatedAt = xpAgora();
    xpSalvarLocal();
    xpSync.pending = true;
    if (!user || navigator.onLine === false) { xpStatusPadrao(); xpAtualizarSyncNaTela(); return; }
    xpSync.status = 'local'; xpSync.msg = 'Guardado neste aparelho, sincronizando já já…';
    xpAtualizarSyncNaTela();
    clearTimeout(xpSync.timer);
    xpSync.timer = setTimeout(() => { xpPush(); }, 700);
  }
  function xpUnirPorId(local, remoto) {
    const mapa = new Map();
    for (const item of [...xpLista(remoto), ...xpLista(local)]) {
      if (!item || !item.id) continue;
      const atual = mapa.get(item.id);
      if (!atual || (item.updatedAt || 0) >= (atual.updatedAt || 0)) mapa.set(item.id, item);
    }
    return [...mapa.values()];
  }
  function xpMesclar(remotoBruto) {
    if (!remotoBruto || typeof remotoBruto !== 'object') return false;
    const remoto = xpNormalizar(remotoBruto);
    const local = xp;
    const mesclado = { ...remoto, ...local };
    for (const chave of Object.keys(remoto)) if (mesclado[chave] == null) mesclado[chave] = remoto[chave];

    const obRemotoMaisNovo = (remoto.onboarding.updatedAt || 0) > (local.onboarding.updatedAt || 0) ||
      ((remoto.onboarding.updatedAt || 0) === (local.onboarding.updatedAt || 0) &&
        local.onboarding.status === 'novo' && remoto.onboarding.status !== 'novo');
    const obNovo = obRemotoMaisNovo ? remoto.onboarding : local.onboarding;
    const obVelho = obNovo === remoto.onboarding ? local.onboarding : remoto.onboarding;
    mesclado.onboarding = { ...obVelho, ...obNovo };
    if (!obNovo.reasons.length && obVelho.reasons.length && obNovo.status === 'novo') mesclado.onboarding.reasons = obVelho.reasons;

    /* empate de relógio: se o local nunca personalizou, vale o servidor */
    const homeRemotoMaisNovo = (remoto.home.updatedAt || 0) > (local.home.updatedAt || 0) ||
      ((remoto.home.updatedAt || 0) === (local.home.updatedAt || 0) && !local.home.updatedAt);
    const homeNovo = homeRemotoMaisNovo ? remoto.home : local.home;
    const homeVelho = homeNovo === remoto.home ? local.home : remoto.home;
    mesclado.home = {
      ...homeVelho, ...homeNovo,
      sections: xpSecoesNorm(homeNovo.sections && homeNovo.sections.length ? homeNovo.sections : homeVelho.sections),
      shortcuts: xpAtalhosNorm(homeNovo.shortcuts && homeNovo.shortcuts.length ? homeNovo.shortcuts : homeVelho.shortcuts)
    };

    const memRemotoMaisNovo = (remoto.educationalMemory.updatedAt || 0) > (local.educationalMemory.updatedAt || 0) ||
      ((remoto.educationalMemory.updatedAt || 0) === (local.educationalMemory.updatedAt || 0) && !local.educationalMemory.updatedAt);
    const memNovo = memRemotoMaisNovo ? remoto.educationalMemory : local.educationalMemory;
    const memVelho = memNovo === remoto.educationalMemory ? local.educationalMemory : remoto.educationalMemory;
    mesclado.educationalMemory = {
      ...memVelho, ...memNovo,
      items: xpUnirPorId(local.educationalMemory.items, remoto.educationalMemory.items)
    };

    mesclado.curiosities = xpUnirPorId(local.curiosities, remoto.curiosities)
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    mesclado.relations = xpUnirPorId(
      xpLista(local.relations).map(r => ({ ...r, id: r.id || (r.fromId + '>' + r.toId) })),
      xpLista(remoto.relations).map(r => ({ ...r, id: r.id || (r.fromId + '>' + r.toId) })));
    mesclado.deleted = xpDeletedNorm([...local.deleted, ...remoto.deleted]);
    mesclado.updatedAt = Math.max(local.updatedAt || 0, remoto.updatedAt || 0) || null;

    xp = xpNormalizar(mesclado);
    if (!xpUi.draftDirty) { xpUi.draftReasons = null; xpUi.draftNote = null; }
    xpSalvarLocal();
    return JSON.stringify(xp) !== JSON.stringify(remoto);
  }
  function xpAplicarPayload(d) {
    if (!d || typeof d !== 'object') return false;
    const derivado = xpDerivedNorm(d.derived || d.derivedExperience);
    if (derivado) xpDerived = derivado;
    const experiencia = d.experience || (d.onboarding || d.curiosities || d.educationalMemory ? d : null);
    return experiencia ? xpMesclar(experiencia) : false;
  }
  async function xpPull() {
    if (!user) { xpStatusPadrao(); xpAtualizarSyncNaTela(); return xp; }
    if (xpSync.pulling) return xp;
    if (navigator.onLine === false) { xpStatusPadrao(); xpAtualizarSyncNaTela(); return xp; }
    xpSync.pulling = true; xpSync.lastTry = xpAgora();
    try {
      const d = await api('/api/experience');
      const diferenteDoServidor = xpAplicarPayload(d);
      xpSync.loadedFor = user.id || user.email;
      if (diferenteDoServidor || xpSync.pending) {
        xpSync.pending = true;
        clearTimeout(xpSync.timer);
        xpSync.timer = setTimeout(() => { xpPush(); }, 500);
        xpSync.status = 'local'; xpSync.msg = 'Juntei o que estava aqui com o da sua conta, sem perder nada. Sincronizando…';
      } else {
        xpSync.status = 'sincronizado'; xpSync.msg = 'Sincronizado com a sua conta.';
      }
      xpRepintarSeSeguro();
    } catch {
      /* não martela: marca como tentado e o retry calmo tenta o push */
      xpSync.loadedFor = user.id || user.email;
      xpSync.pending = true;
      xpSync.status = navigator.onLine === false ? 'offline' : 'local';
      xpSync.msg = navigator.onLine === false
        ? 'Offline agora: guardado neste aparelho e sobe quando a internet voltar.'
        : 'Ainda não consegui sincronizar com o servidor. Está guardado neste aparelho, sem fingir que subiu.';
    } finally {
      xpSync.pulling = false;
      xpAtualizarSyncNaTela();
    }
    return xp;
  }
  async function xpPush() {
    if (!user) { xpStatusPadrao(); xpAtualizarSyncNaTela(); return xp; }
    if (navigator.onLine === false) { xpStatusPadrao(); xpAtualizarSyncNaTela(); return xp; }
    if (xpSync.pushing) { xpSync.pending = true; return xp; }
    xpSync.pushing = true; xpSync.lastTry = xpAgora();
    xpSync.status = 'salvando'; xpSync.msg = 'Sincronizando com a sua conta…';
    xpAtualizarSyncNaTela();
    try {
      const d = await api('/api/experience', { method: 'PUT', body: JSON.stringify({ experience: xp }) });
      xpAplicarPayload(d);
      xpSync.loadedFor = user.id || user.email;
      xpSync.pending = false;
      xpSync.status = 'sincronizado'; xpSync.msg = 'Sincronizado com a sua conta.';
    } catch {
      xpSync.pending = true;
      xpSync.status = navigator.onLine === false ? 'offline' : 'local';
      xpSync.msg = navigator.onLine === false
        ? 'Offline agora: guardado neste aparelho e sobe quando a internet voltar.'
        : 'Ainda não consegui sincronizar com o servidor. Está guardado neste aparelho, sem fingir que subiu.';
    } finally {
      xpSync.pushing = false;
      xpAtualizarSyncNaTela();
    }
    return xp;
  }
  function xpSyncHtml() {
    const rotulo = xpSync.status === 'sincronizado' ? 'Sincronizado'
      : xpSync.status === 'offline' ? 'Offline · neste aparelho'
      : xpSync.status === 'salvando' ? 'Sincronizando…' : 'Neste aparelho';
    return '<div class="xp-sync xp-sync-' + esc(xpSync.status) + '" data-xp-sync role="status">' +
      '<span class="xp-sync-ponto" aria-hidden="true"></span>' +
      '<span><strong>' + esc(rotulo) + '.</strong> ' + esc(xpSync.msg) + '</span>' +
      (user && xpSync.status !== 'sincronizado' && xpSync.status !== 'salvando'
        ? '<button type="button" class="btn secundario pequeno" data-xp-sincronizar>Tentar sincronizar</button>' : '') +
      '</div>';
  }
  function xpAtualizarSyncNaTela() {
    $$('[data-xp-sync]').forEach(el => { const tmp = document.createElement('div'); tmp.innerHTML = xpSyncHtml(); const novo = tmp.firstElementChild; if (novo) { el.replaceWith(novo); xpLigarSync(novo); } });
  }
  function xpLigarSync(raiz) {
    (raiz ? [raiz] : $$('[data-xp-sync]')).forEach(el => {
      const btn = el.querySelector('[data-xp-sincronizar]');
      if (btn) btn.onclick = () => { xpPull().then(() => xpPush()); };
    });
  }
  function xpRepintarSeSeguro() {
    const ativo = document.activeElement;
    const digitando = ativo && /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName) && ativo.closest && ativo.closest('#app');
    if (digitando || xpUi.draftDirty) return;
    if (['inicio', 'boas-vindas', 'curiosidades', 'memoria-educacional', 'personalizar-inicio'].includes(view)) render();
  }
  function xpConfirmar(titulo, texto, aoConfirmar) {
    modal('<h2 style="margin-top:0">' + esc(titulo) + '</h2><p class="sub">' + esc(texto) + '</p>' +
      '<div class="acoes"><button type="button" class="btn" id="xpConfirmarSim">Sim, pode</button>' +
      '<button type="button" class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
    const sim = $('#xpConfirmarSim');
    if (sim) { sim.onclick = () => { closeModal(); aoConfirmar(); }; sim.focus(); }
  }

  /* ---------- boas-vindas: razões (múltipla escolha) ---------- */
  const xpDraftRazoes = () => xpUi.draftReasons ? xpUi.draftReasons.slice() : xp.onboarding.reasons.slice();
  const xpDraftNota = () => xpUi.draftNote != null ? xpUi.draftNote : xp.onboarding.note;
  function xpRazoesHtml(contexto, selecionadas) {
    return '<div class="xp-razoes" role="group" aria-label="O que te trouxe até aqui? Pode marcar mais de um">' +
      XP_RAZOES.map(r => {
        const ativa = selecionadas.includes(r.id);
        return '<button type="button" class="xp-razao' + (ativa ? ' ativa' : '') + '" data-xp-razao="' + r.id + '" data-xp-contexto="' + contexto + '" aria-pressed="' + ativa + '">' +
          '<span class="xp-razao-icone">' + xpIcone(r.icone) + '</span>' +
          '<span class="xp-razao-texto"><strong>' + esc(r.titulo) + '</strong><small>' + esc(r.desc) + '</small></span>' +
          '<span class="xp-razao-check" aria-hidden="true">' + xpIcone('check') + '</span></button>';
      }).join('') + '</div>';
  }
  function xpOnboardingFormHtml(contexto, compacto) {
    const selecionadas = xpDraftRazoes();
    return '<div class="xp-onboarding' + (compacto ? ' compacto' : '') + '" data-xp-onboarding="' + contexto + '">' +
      xpRazoesHtml(contexto, selecionadas) +
      '<label for="xpNota-' + contexto + '">Quer contar mais alguma coisa? <span class="xp-opcional">(opcional)</span></label>' +
      '<textarea id="xpNota-' + contexto + '" data-xp-nota="' + contexto + '" rows="2" maxlength="600" placeholder="Ex.: quero aprender no meu tempo, sem vergonha de perguntar…">' + esc(xpDraftNota()) + '</textarea>' +
      '<div class="acoes">' +
      '<button type="button" class="btn grande" data-xp-onboarding-salvar="' + contexto + '">' + xpIcone('check') + ' Salvar e adaptar meu início</button>' +
      '<button type="button" class="btn secundario grande" data-xp-onboarding-pular="' + contexto + '">Pular por agora</button>' +
      '</div>' +
      '<p class="xp-miudo">Pode marcar mais de um, mudar quando quiser e pular sem bloquear nada. Isso só ajuda a AXIA a montar seu início do seu jeito.</p>' +
      '</div>';
  }
  function xpSalvarOnboarding(status) {
    xp.onboarding = {
      ...xp.onboarding,
      status,
      reasons: xpDraftRazoes(),
      note: xpTexto(xpDraftNota()).slice(0, 600),
      updatedAt: xpAgora()
    };
    xpUi.draftReasons = null; xpUi.draftNote = null; xpUi.draftDirty = false;
    xpAlterou();
  }

  /* ---------- atalhos ---------- */
  function xpAtalhosEfetivos() {
    const resolver = lista => xpAtalhosNorm(lista).map(item => {
      const id = typeof item === 'string' ? item : item.id;
      const def = xpAtalhoDef(id);
      if (def) return def;
      const nav = typeof item === 'object' ? xpTexto(item.nav || item.view || item.route) : '';
      const titulo = typeof item === 'object' ? xpTexto(item.title || item.titulo || item.label) : '';
      return nav && titulo ? { id, nav, icone: 'faisca', titulo } : null;
    }).filter(Boolean);
    const proprios = resolver(xp.home.shortcuts);
    if (proprios.length) return proprios;
    const derivados = resolver(xpDerived && xpDerived.shortcuts);
    if (derivados.length) return derivados;
    const porRazao = {
      'aprender-novo': ['explorar', 'axia'], 'ja-estudo': ['estudos', 'axia'],
      'profissional': ['explorar', 'fazendo'], 'fazendo': ['fazendo', 'trilhas'],
      'curiosidades': ['curiosidades', 'axia'], 'prova': ['estudos', 'explorar'],
      'conversar-axia': ['axia', 'curiosidades'], 'explorar': ['explorar', 'vida']
    };
    const ids = [];
    for (const r of xp.onboarding.reasons) for (const id of (porRazao[r] || [])) if (!ids.includes(id)) ids.push(id);
    for (const id of ['axia', 'explorar', 'curiosidades', 'estudos']) if (!ids.includes(id)) ids.push(id);
    return ids.slice(0, 6).map(xpAtalhoDef).filter(Boolean);
  }
  function xpAtalhosHtml() {
    const atalhos = xpAtalhosEfetivos();
    if (!atalhos.length) return '';
    return '<nav class="xp-atalhos" aria-label="Atalhos do seu início">' +
      atalhos.map(a => '<button type="button" class="xp-atalho" data-xp-nav="' + esc(a.nav) + '">' +
        '<span class="xp-atalho-icone">' + xpIcone(a.icone) + '</span><span>' + esc(a.titulo) + '</span></button>').join('') +
      '<button type="button" class="xp-atalho xp-atalho-ajustar" data-xp-nav="personalizar-inicio">' +
      '<span class="xp-atalho-icone">' + xpIcone('ajustes') + '</span><span>Ajustar atalhos</span></button></nav>';
  }

  /* ---------- recomendações fundamentadas + plano ---------- */
  function xpEvidenciaTexto(ev) {
    if (!ev) return '';
    if (typeof ev === 'string') return ev;
    if (Array.isArray(ev)) return ev.map(xpEvidenciaTexto).filter(Boolean).join(' · ');
    if (typeof ev === 'object') return xpTexto(ev.text || ev.texto || ev.label || ev.title || ev.titulo || ev.source || ev.fonte);
    return String(ev);
  }
  function xpRecomendacoesEfetivas() {
    const doServidor = xpLista(xpDerived && xpDerived.recommendations).map(r => {
      if (!r || typeof r !== 'object') return null;
      const titulo = xpTexto(r.title || r.titulo || r.text || r.texto || r.name);
      if (!titulo) return null;
      return {
        id: xpTexto(r.id) || xpUid('rec'),
        titulo,
        texto: xpTexto(r.desc || r.description || r.descricao || r.subtitle || r.subtitulo),
        porque: xpTexto(r.reason || r.porque || r.why || r.motivo),
        evidencia: xpEvidenciaTexto(r.evidence || r.evidencia || r.basedOn || r.baseadoEm || r.source || r.fonte),
        nav: ({ caminho: 'mapa', praticas: 'fazendo', continuar: 'inicio', objetivos: 'espaco', memoria: 'memoria-educacional', cursos: 'explorar' })[xpTexto(r.nav || r.view || r.route || (r.action && (r.action.nav || r.action.view)))] || xpTexto(r.nav || r.view || r.route || (r.action && (r.action.nav || r.action.view))),
        param: xpTexto(r.param || (r.action && r.action.param)),
        courseId: xpTexto(r.courseId || (r.action && r.action.courseId)),
        guideId: xpTexto(r.guideId || (r.action && r.action.guideId)),
        url: xpUrlSegura(r.url || (r.action && r.action.url)),
        prompt: xpTexto(r.prompt || (r.action && r.action.prompt)),
        fonte: 'servidor'
      };
    }).filter(Boolean);
    if (doServidor.length) return doServidor.slice(0, 6);

    /* Sem derived do servidor: recomendações locais honestas, cada uma
       dizendo de onde saiu — nada de fingir que a AXIA calculou. */
    const locais = [];
    const navPorRazao = {
      'aprender-novo': 'explorar', 'ja-estudo': 'estudos', 'profissional': 'explorar',
      'fazendo': 'fazendo', 'curiosidades': 'curiosidades', 'prova': 'estudos',
      'conversar-axia': 'axia', 'explorar': 'explorar'
    };
    for (const id of xp.onboarding.reasons.slice(0, 3)) {
      const r = xpRazao(id); if (!r) continue;
      locais.push({
        id: 'local-razao-' + id, titulo: r.titulo, texto: r.desc,
        porque: 'É um dos motivos que você marcou pra estar aqui.',
        evidencia: 'Você marcou “' + r.titulo + '” em O que te trouxe até aqui.',
        nav: navPorRazao[id] || 'explorar', fonte: 'local'
      });
    }
    const cur = xp.curiosities.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
    if (cur) locais.push({
      id: 'local-curiosidade', titulo: 'Retomar: ' + (cur.title || xpCorta(cur.text, 60) || 'sua curiosidade'),
      texto: 'Transforma essa curiosidade guardada em resposta, aula ou projeto.',
      porque: 'Foi a última coisa que você guardou na Caixa de Curiosidades.',
      evidencia: 'Curiosidade guardada em ' + xpData(cur.createdAt || cur.updatedAt) + (cur.category ? ' · ' + cur.category : '') + '.',
      nav: 'curiosidades', fonte: 'local'
    });
    const mem = xp.educationalMemory.items.find(m => m.enabled);
    if (mem && xp.educationalMemory.enabled) locais.push({
      id: 'local-memoria', titulo: 'A partir da sua memória educacional',
      texto: xpCorta(mem.text, 140),
      porque: 'Você autorizou guardar isso pra adaptar seu aprendizado.',
      evidencia: 'Memória de ' + xpKindTitulo(mem.kind).toLowerCase() + ' que você aprovou' + (mem.source ? ' · fonte: ' + mem.source : '') + '.',
      nav: 'memoria-educacional', fonte: 'local'
    });
    const objetivo = (typeof state !== 'undefined' && xpLista(state.goals)[0]) || '';
    if (objetivo) locais.push({
      id: 'local-objetivo', titulo: 'Seu objetivo: ' + xpCorta(objetivo, 70),
      texto: 'Pede pra AXIA montar o próximo passo desse objetivo.',
      porque: 'Está nos seus objetivos guardados.',
      evidencia: 'Objetivo que você escreveu no seu espaço.',
      prompt: 'Quero avançar neste objetivo: ' + objetivo + '. Qual é o próximo passo, do meu jeito?', fonte: 'local'
    });
    if (!locais.length) locais.push({
      id: 'local-comecar', titulo: 'Conta o que te trouxe até aqui',
      texto: 'Marcando seus motivos, seu início e as recomendações se adaptam a você.',
      porque: 'Ainda não sei o que você procura — e não vou adivinhar.',
      evidencia: 'Nenhum motivo marcado ainda nas boas-vindas.',
      nav: 'boas-vindas', fonte: 'local'
    });
    return locais.slice(0, 4);
  }
  function xpPlanoEfetivo() {
    const bruto = xpDerived && xpDerived.plan;
    const passoNorm = p => typeof p === 'string' ? { titulo: p, texto: '' }
      : p && typeof p === 'object' ? {
          titulo: xpTexto(p.title || p.titulo || p.text || p.texto || p.name),
          texto: xpTexto(p.desc || p.description || p.descricao || p.detail || p.detalhe),
          feito: !!(p.done || p.feito || p.completed)
        } : null;
    if (typeof bruto === 'string' && xpTexto(bruto)) return { titulo: 'Seu plano', passos: [{ titulo: bruto, texto: '' }], fonte: 'servidor' };
    if (Array.isArray(bruto) && bruto.length) return { titulo: 'Seu plano', passos: bruto.map(passoNorm).filter(p => p && p.titulo), fonte: 'servidor' };
    if (bruto && typeof bruto === 'object') {
      const passos = xpLista(bruto.steps || bruto.passos || bruto.items || bruto.etapas).map(passoNorm).filter(p => p && p.titulo);
      const proximo = xpTexto(bruto.nextStep || bruto.proximoPasso);
      if (proximo && !passos.length) passos.push({ titulo: proximo, texto: '' });
      if (passos.length) return { titulo: xpTexto(bruto.title || bruto.titulo) || 'Seu plano', passos, fonte: 'servidor' };
    }
    const passos = [];
    if (xp.onboarding.status === 'novo') passos.push({ titulo: 'Contar o que te trouxe até aqui', texto: 'Um minutinho pra adaptar tudo a você — ou pula, sem problema.' });
    if (xp.onboarding.reasons.includes('ja-estudo') || xp.onboarding.reasons.includes('prova'))
      passos.push({ titulo: 'Abrir Meus Estudos', texto: 'Cadastra sua formação e disciplinas pra AXIA acompanhar de verdade.' });
    if (xp.curiosities.length) passos.push({ titulo: 'Transformar uma curiosidade', texto: 'Você tem ' + xp.curiosities.length + ' guardada(s): vira resposta, aula, prática ou projeto.' });
    else passos.push({ titulo: 'Guardar a primeira curiosidade', texto: 'Texto, link, print, documento ou áudio — pra entender depois, sem perder.' });
    if (!xp.educationalMemory.enabled) passos.push({ titulo: 'Decidir sobre a memória educacional', texto: 'Você escolhe se a AXIA pode lembrar do seu jeito de aprender. Nada é ligado sem você.' });
    passos.push({ titulo: 'Perguntar qualquer coisa pra AXIA', texto: 'Na pergunta aqui de cima ou na bolha, do seu jeito.' });
    return { titulo: 'Um caminho pra começar', passos: passos.slice(0, 4), fonte: 'local' };
  }
  function xpRecomendacoesHtml(compacto) {
    const recs = xpRecomendacoesEfetivas();
    xpUi.recAtual = recs;
    const plano = xpPlanoEfetivo();
    const primeira = recs[0];
    return '<div class="xp-bloco" data-xp-bloco="recomendacoes">' +
      '<div class="xp-bloco-cabeca"><div><span class="eyebrow"><i></i> Recomendações pra você</span>' +
      '<h3>Com o porquê de cada uma</h3></div>' +
      '<button type="button" class="link-seta" data-xp-nav="personalizar-inicio">Personalizar ' + xpIcone('seta') + '</button></div>' +
      '<div class="xp-rec-grade">' + recs.map((r, i) =>
        '<article class="xp-rec">' +
        '<span class="area">' + (r.fonte === 'servidor' ? 'Recomendação da AXIA' : 'Baseado no que você contou') + '</span>' +
        '<h4>' + esc(r.titulo) + '</h4>' +
        (r.texto ? '<p>' + esc(r.texto) + '</p>' : '') +
        (r.porque ? '<p class="xp-rec-porque"><strong>Por quê:</strong> ' + esc(r.porque) + '</p>' : '') +
        (r.evidencia ? '<p class="xp-rec-evidencia">' + xpIcone('olho') + '<span><strong>Evidência:</strong> ' + esc(r.evidencia) + '</span></p>' : '') +
        '<div class="acoes"><button type="button" class="btn secundario pequeno" data-xp-rec="' + i + '">Abrir ' + xpIcone('seta') + '</button></div>' +
        '</article>').join('') + '</div>' +
      (primeira ? xpIlustradas(primeira.titulo, [primeira.texto, primeira.porque, primeira.evidencia].filter(Boolean).join(' '),
        recs.map(r => r.titulo)) : '') +
      '<div class="xp-plano"><h4>' + xpIcone('camadas') + ' ' + esc(plano.titulo) + '</h4>' +
      '<ol class="xp-plano-passos">' + plano.passos.map(p =>
        '<li' + (p.feito ? ' class="feito"' : '') + '><span><strong>' + esc(p.titulo) + '</strong>' +
        (p.texto ? '<small>' + esc(p.texto) + '</small>' : '') + '</span></li>').join('') + '</ol>' +
      (plano.fonte === 'local' ? '<p class="xp-miudo">Plano montado aqui no seu aparelho a partir do que você já contou. Quando o servidor responder, ele traz o plano completo.</p>' : '') +
      '</div></div>';
  }
  function xpAbrirRecomendacao(i) {
    const r = xpUi.recAtual[Number(i)];
    if (!r) return;
    if (r.courseId) { go('curso', r.courseId); return; }
    if (r.guideId) { go('guia', r.guideId); return; }
    if (r.url) { window.open(r.url, '_blank', 'noopener,noreferrer'); return; }
    if (r.prompt) { go('axia'); enviarMensagem(r.prompt, []); return; }
    if (r.nav && views[r.nav]) { xpUi.focoTitulo = true; go(r.nav, r.param || undefined); return; }
    go('axia');
    enviarMensagem('Quero saber mais sobre: ' + r.titulo + (r.texto ? '. ' + r.texto : ''), []);
  }

  /* ---------- painel adaptativo da home ---------- */
  function xpSecaoVisivel(id) {
    const s = xp.home.sections.find(x => x.id === id);
    return !s || s.visible !== false;
  }
  function xpOrdemSecao(id) {
    const s = xp.home.sections.find(x => x.id === id);
    return s ? s.order : 99;
  }
  function xpCuriosidadesRecentesHtml() {
    const recentes = xp.curiosities.slice().sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)).slice(0, 3);
    return '<div class="xp-bloco" data-xp-bloco="curiosidades">' +
      '<div class="xp-bloco-cabeca"><div><span class="eyebrow"><i></i> Caixa de Curiosidades</span><h3>Suas curiosidades recentes</h3></div>' +
      '<button type="button" class="link-seta" data-xp-nav="curiosidades">Ver todas ' + xpIcone('seta') + '</button></div>' +
      (recentes.length
        ? '<div class="xp-mini-grade">' + recentes.map(c =>
            '<article class="xp-mini"><span class="area">' + xpIcone(xpTipoCur(c.type).icone) + ' ' + esc(xpTipoCur(c.type).titulo) + (c.category ? ' · ' + esc(c.category) : '') + '</span>' +
            '<h4>' + esc(c.title || xpCorta(c.text, 70) || (c.file && c.file.name) || 'Curiosidade guardada') + '</h4>' +
            (c.text && c.title ? '<p>' + esc(xpCorta(c.text, 120)) + '</p>' : '') +
            '<small class="xp-miudo">' + esc(xpData(c.createdAt || c.updatedAt)) + (c.favorite ? ' · favorita' : '') + '</small></article>').join('') + '</div>'
        : '<p class="sub">Nada guardado ainda. Viu algo e pensou “quero entender isso”? Guarda aqui: texto, link, print, documento ou áudio.</p>') +
      '<div class="acoes"><button type="button" class="btn secundario" data-xp-nova-curiosidade>' + xpIcone('mais') + ' Guardar uma curiosidade</button></div></div>';
  }
  function xpMemoriaResumoHtml() {
    const mem = xp.educationalMemory;
    const ativas = mem.items.filter(m => m.enabled);
    return '<div class="xp-bloco" data-xp-bloco="memoria">' +
      '<div class="xp-bloco-cabeca"><div><span class="eyebrow"><i></i> Memória educacional</span><h3>' +
      (mem.enabled ? 'A AXIA lembra do seu jeito de aprender' : 'Desligada, do seu jeito') + '</h3></div>' +
      '<button type="button" class="link-seta" data-xp-nav="memoria-educacional">Ver e controlar ' + xpIcone('seta') + '</button></div>' +
      (mem.enabled
        ? '<p class="sub">' + ativas.length + ' memória(s) ativa(s)' + (mem.useInAxia ? ', usadas nas conversas com a AXIA porque você autorizou.' : ', guardadas mas <strong>não</strong> usadas nas conversas — você não autorizou esse uso.') + '</p>' +
          (ativas.length ? '<ul class="xp-memoria-mini">' + ativas.slice(0, 2).map(m =>
            '<li>' + xpIcone('memoria') + '<span><strong>' + esc(xpKindTitulo(m.kind)) + ':</strong> ' + esc(xpCorta(m.text, 110)) + '</span></li>').join('') + '</ul>' : '')
        : '<p class="sub">Nada é lembrado sem você ligar. Se ligar, você vê, corrige, desativa ou exclui cada memória — e decide se a AXIA pode usar nas conversas.</p>' +
          '<div class="acoes"><button type="button" class="btn secundario" data-xp-ativar-memoria>Ativar memória educacional</button></div>') +
      '</div>';
  }
  function xpPainelHomeHtml() {
    if (!user) return '';
    const ob = xp.onboarding;
    const nome = user.name ? user.name.split(' ')[0] : '';
    let topo;
    if (ob.status === 'novo') {
      topo = '<div class="xp-painel-cabeca"><span class="eyebrow"><i></i> Boas-vindas</span>' +
        '<h2>O que te trouxe até aqui' + (nome ? ', ' + esc(nome) : '') + '?</h2>' +
        '<p>Marca tudo que combina com você. Seu início, seus atalhos e as recomendações se adaptam — e você muda quando quiser.</p></div>' +
        xpOnboardingFormHtml('home', true) +
        xpIlustradas('O que te trouxe até aqui', 'Marcar seus motivos ajuda a AXIA a montar seu início: atalhos, recomendações com o porquê e um plano no seu ritmo. Pode pular e mudar depois.',
          ['Marcar um ou mais motivos', 'Salvar ou pular, sem bloquear nada', 'Ver o início adaptado a você', 'Mudar quando quiser em Personalizar início']);
    } else {
      const rotulos = ob.reasons.map(id => xpRazao(id)).filter(Boolean);
      topo = '<div class="xp-compacto">' +
        '<div><span class="eyebrow"><i></i> Seu início, do seu jeito</span>' +
        '<h2>' + (ob.status === 'pulado' && !rotulos.length ? 'Quando quiser, me conta o que te trouxe' : 'Adaptado pra você') + '</h2>' +
        (rotulos.length
          ? '<div class="xp-chips" aria-label="Seus motivos">' + rotulos.map(r => '<span class="xp-chip">' + xpIcone(r.icone) + esc(r.titulo) + '</span>').join('') + '</div>'
          : '<p class="sub">Você pulou as boas-vindas — tudo bem, nada fica bloqueado.</p>') +
        (ob.note ? '<p class="xp-nota">“' + esc(ob.note) + '”</p>' : '') + '</div>' +
        '<div class="acoes xp-compacto-acoes">' +
        '<button type="button" class="btn secundario" data-xp-nav="boas-vindas">Alterar motivos</button>' +
        '<button type="button" class="btn secundario" data-xp-nav="personalizar-inicio">' + xpIcone('ajustes') + ' Personalizar início</button>' +
        '</div></div>';
    }
    const blocos = [
      { id: 'recomendacoes', html: () => xpRecomendacoesHtml(true) },
      { id: 'curiosidades', html: xpCuriosidadesRecentesHtml },
      { id: 'memoria', html: xpMemoriaResumoHtml }
    ].filter(b => xpSecaoVisivel(b.id)).sort((a, b) => xpOrdemSecao(a.id) - xpOrdemSecao(b.id));
    return '<section class="xp-painel" data-xp-painel aria-label="Seu início adaptativo">' +
      topo + xpAtalhosHtml() +
      blocos.map(b => b.html()).join('') +
      xpSyncHtml() + '</section>';
  }

  /* ---------- Caixa de Curiosidades ---------- */
  function xpCategoriasCuriosidades() {
    return [...new Set(xp.curiosities.map(c => c.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  function xpCuriosidadesFiltradas() {
    const q = xpSemAcento(xpUi.busca);
    return xp.curiosities.filter(c => {
      if (xpUi.tipoFiltro !== 'todos' && c.type !== xpUi.tipoFiltro) return false;
      if (xpUi.categoriaFiltro !== 'todas' && c.category !== xpUi.categoriaFiltro) return false;
      if (xpUi.soFavoritos && !c.favorite) return false;
      if (xpUi.tagFiltro && !c.tags.includes(xpUi.tagFiltro)) return false;
      if (!q) return true;
      const texto = xpSemAcento([c.title, c.text, c.category, c.tags.join(' '), c.url, c.file && c.file.name].filter(Boolean).join(' '));
      return texto.includes(q);
    }).sort((a, b) => (b.favorite - a.favorite) || ((b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)));
  }
  function xpArquivoHtml(c) {
    const f = c.file;
    if (!f) return '';
    const meta = '<p class="xp-arquivo-meta">' + xpIcone(xpTipoCur(c.type).icone) + '<span>' + esc(f.name) +
      (f.size ? ' · ' + esc(xpTamanho(f.size)) : '') + (f.mime ? ' · ' + esc(f.mime) : '') + '</span></p>';
    if (f.dataUrl && /^data:image\//i.test(f.dataUrl))
      return '<figure class="xp-arquivo"><img src="' + esc(f.dataUrl) + '" alt="Imagem guardada: ' + esc(f.name) + '" loading="lazy">' + meta + '</figure>';
    if (f.dataUrl && /^data:audio\//i.test(f.dataUrl))
      return '<div class="xp-arquivo"><audio controls preload="metadata" src="' + esc(f.dataUrl) + '" aria-label="Áudio guardado: ' + esc(f.name) + '"></audio>' + meta + '</div>';
    return '<div class="xp-arquivo">' + meta +
      (f.dataUrl ? '' : '<p class="xp-miudo">Só os dados do arquivo ficaram guardados (sem o conteúdo).</p>') + '</div>';
  }
  function xpCuriosidadeCardHtml(c) {
    const tipo = xpTipoCur(c.type);
    const relacionadas = xpLista(c.relatedIds).map(id => xp.curiosities.find(x => x.id === id)).filter(Boolean);
    const titulo = c.title || xpCorta(c.text, 80) || (c.file && c.file.name) || 'Curiosidade guardada';
    return '<article class="xp-curiosidade" data-xp-curiosidade="' + esc(c.id) + '">' +
      '<div class="cartao-topo"><span class="area">' + xpIcone(tipo.icone) + ' ' + esc(tipo.titulo) + (c.category ? ' · ' + esc(c.category) : '') + '</span>' +
      '<button type="button" class="xp-favorito' + (c.favorite ? ' ativo' : '') + '" data-xp-favorito="' + esc(c.id) + '" aria-pressed="' + !!c.favorite + '" aria-label="' + (c.favorite ? 'Desfavoritar' : 'Favoritar') + ' curiosidade: ' + esc(titulo) + '">' + xpIcone('estrela') + '</button></div>' +
      '<h3>' + esc(titulo) + '</h3>' +
      (c.text && c.text !== titulo ? '<p class="xp-curiosidade-texto">' + esc(c.text) + '</p>' : '') +
      (c.url ? '<p class="xp-curiosidade-link">' + xpIcone('link') + '<a href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">' + esc(xpCorta(c.url, 90)) + '</a></p>' : '') +
      xpArquivoHtml(c) +
      (c.tags.length ? '<div class="xp-chips">' + c.tags.map(t =>
        '<button type="button" class="xp-chip xp-chip-botao" data-xp-tag="' + esc(t) + '" aria-pressed="' + (xpUi.tagFiltro === t) + '">#' + esc(t) + '</button>').join('') + '</div>' : '') +
      (relacionadas.length ? '<p class="xp-relacionadas">' + xpIcone('relacao') + '<span>Relacionada com: ' +
        relacionadas.map(r => esc(r.title || xpCorta(r.text, 50) || 'outra curiosidade')).join(' · ') + '</span></p>' : '') +
      (c.transformations.length ? '<p class="xp-miudo">Já virou: ' + c.transformations.map(t => {
        const def = XP_TRANSFORMAR.find(x => x.id === (t.target || t.tipo || t.type));
        return esc(def ? def.titulo : xpTexto(t.target || t.tipo || t.type));
      }).filter(Boolean).join(' · ') + '</p>' : '') +
      '<p class="xp-miudo">Guardada em ' + esc(xpData(c.createdAt || c.updatedAt)) + '</p>' +
      xpIlustradas(titulo, [c.text, c.category, c.tags.join(' ')].filter(Boolean).join(' '),
        ['Guardar a curiosidade', 'Escolher no que transformar', 'Aprender com a AXIA no seu ritmo']) +
      '<details class="xp-transformar"><summary>Transformar em…</summary>' +
      '<div class="xp-transformar-grade" role="group" aria-label="Transformar curiosidade: ' + esc(titulo) + '">' +
      XP_TRANSFORMAR.map(t => '<button type="button" class="btn secundario pequeno" data-xp-transformar="' + esc(c.id) + '|' + t.id + '">' + esc(t.titulo) + '</button>').join('') +
      '</div></details>' +
      '<div class="acoes">' +
      '<button type="button" class="btn secundario pequeno" data-xp-editar-curiosidade="' + esc(c.id) + '">' + xpIcone('lapis') + ' Editar</button>' +
      '<button type="button" class="btn secundario pequeno" data-xp-excluir-curiosidade="' + esc(c.id) + '">' + xpIcone('lixo') + ' Excluir</button>' +
      '</div></article>';
  }
  function xpRelacoesSugeridas() {
    const decididas = new Set(xpLista(xp.relations).map(r => [r.fromId, r.toId].sort().join('>')));
    return xpLista(xpDerived && xpDerived.relationSuggestions).map(s => {
      if (!s || typeof s !== 'object') return null;
      const ids = xpLista(s.curiosityIds || s.ids || s.items).map(xpTexto).filter(Boolean);
      const aId = xpTexto(s.fromId || s.aId || s.sourceId || ids[0]);
      const bId = xpTexto(s.toId || s.bId || s.targetId || ids[1]);
      const a = xp.curiosities.find(c => c.id === aId);
      const b = xp.curiosities.find(c => c.id === bId);
      if (!a || !b || aId === bId) return null;
      if (decididas.has([aId, bId].sort().join('>'))) return null;
      if (xpLista(a.relatedIds).includes(bId)) return null;
      return { id: xpTexto(s.id) || (aId + '>' + bId), a, b, motivo: xpTexto(s.reason || s.motivo || s.text || s.texto) };
    }).filter(Boolean);
  }
  function xpRelacoesHtml() {
    const sugestoes = xpRelacoesSugeridas();
    if (!sugestoes.length) return '';
    const nome = c => esc(c.title || xpCorta(c.text, 60) || 'curiosidade guardada');
    return '<section class="xp-relacoes" aria-label="Relações sugeridas entre curiosidades">' +
      '<h2>' + xpIcone('relacao') + ' Essas duas conversam?</h2>' +
      '<p class="sub">Sugestões de relação entre suas curiosidades. Aceitar só marca que elas se relacionam — <strong>nada é juntado, apagado ou misturado automaticamente</strong>. Você decide, uma por uma.</p>' +
      sugestoes.map(s =>
        '<article class="xp-relacao"><p><strong>' + nome(s.a) + '</strong> ' + xpIcone('relacao') + ' <strong>' + nome(s.b) + '</strong></p>' +
        (s.motivo ? '<p class="sub">' + esc(s.motivo) + '</p>' : '') +
        '<div class="acoes"><button type="button" class="btn pequeno" data-xp-relacao-aceitar="' + esc(s.a.id) + '|' + esc(s.b.id) + '">Aceitar relação</button>' +
        '<button type="button" class="btn secundario pequeno" data-xp-relacao-recusar="' + esc(s.a.id) + '|' + esc(s.b.id) + '">Não tem relação</button></div></article>').join('') +
      '</section>';
  }
  function xpListaCuriosidadesHtml() {
    const lista = xpCuriosidadesFiltradas();
    if (!xp.curiosities.length)
      return '<div class="vazio">' + xpIcone('caixa') + '<h3>Sua caixa está vazia — por enquanto</h3>' +
        '<p>Guarda a primeira curiosidade aqui em cima: um texto, link, print, documento ou áudio que você quer entender depois.</p></div>';
    if (!lista.length)
      return '<div class="vazio">' + xpIcone('bussola') + '<h3>Nada com esse filtro</h3>' +
        '<p>Limpa a busca ou troca o filtro pra ver suas outras curiosidades.</p>' +
        '<button type="button" class="btn secundario" data-xp-limpar-filtros>Limpar filtros</button></div>';
    return '<div class="xp-curiosidades-grade">' + lista.map(xpCuriosidadeCardHtml).join('') + '</div>';
  }
  function xpFormCuriosidadeHtml() {
    const editando = xpUi.editandoCuriosidade ? xp.curiosities.find(c => c.id === xpUi.editandoCuriosidade) : null;
    const c = editando || { type: 'texto', title: '', text: '', url: '', category: '', tags: [], favorite: false, file: null };
    const arquivo = xpUi.arquivoPendente !== undefined ? xpUi.arquivoPendente : c.file;
    return '<form id="xpFormCuriosidade" class="xp-form" aria-label="' + (editando ? 'Editar curiosidade' : 'Guardar uma curiosidade nova') + '">' +
      '<h2>' + (editando ? 'Editar curiosidade' : 'Guardar uma curiosidade') + '</h2>' +
      '<div class="xp-form-grade">' +
      '<div><label for="xpCurTipo">Tipo</label><select id="xpCurTipo" name="tipo">' +
      XP_TIPOS_CURIOSIDADE.map(t => '<option value="' + t.id + '"' + (c.type === t.id ? ' selected' : '') + '>' + esc(t.titulo) + '</option>').join('') +
      '</select><p class="xp-miudo" id="xpCurTipoAjuda">' + esc(xpTipoCur(c.type).ajuda) + '</p></div>' +
      '<div><label for="xpCurTitulo">Título</label><input type="text" id="xpCurTitulo" name="titulo" maxlength="160" value="' + esc(c.title) + '" placeholder="Ex.: por que o céu muda de cor?"></div>' +
      '</div>' +
      '<label for="xpCurTexto">Texto, pergunta ou trecho</label>' +
      '<textarea id="xpCurTexto" name="texto" rows="3" maxlength="4000" placeholder="Escreve do seu jeito…">' + esc(c.text) + '</textarea>' +
      '<div class="xp-form-grade">' +
      '<div><label for="xpCurUrl">Link (só http ou https)</label><input type="text" id="xpCurUrl" name="url" inputmode="url" value="' + esc(c.url) + '" placeholder="https://…"></div>' +
      '<div><label for="xpCurCategoria">Categoria</label><input type="text" id="xpCurCategoria" name="categoria" maxlength="60" list="xpCategorias" value="' + esc(c.category) + '" placeholder="Ex.: ciência, trabalho, casa">' +
      '<datalist id="xpCategorias">' + xpCategoriasCuriosidades().map(cat => '<option value="' + esc(cat) + '"></option>').join('') + '</datalist></div>' +
      '<div><label for="xpCurEtiquetas">Etiquetas (separadas por vírgula)</label><input type="text" id="xpCurEtiquetas" name="etiquetas" maxlength="200" value="' + esc(c.tags.join(', ')) + '" placeholder="Ex.: céu, cores, física"></div>' +
      '<div><label for="xpCurArquivo">Arquivo (imagem, print, documento ou áudio · até ~1,1 MB)</label>' +
      '<input type="file" id="xpCurArquivo" name="arquivo" accept="image/*,audio/*,.pdf,.doc,.docx,.txt,.md,.csv">' +
      '<p class="xp-miudo" id="xpCurArquivoInfo" role="status">' +
      (xpUi.arquivoErro ? esc(xpUi.arquivoErro) : arquivo ? 'Arquivo: ' + esc(arquivo.name) + (arquivo.size ? ' · ' + esc(xpTamanho(arquivo.size)) : '') : 'Nenhum arquivo escolhido.') + '</p>' +
      (arquivo ? '<button type="button" class="btn secundario pequeno" data-xp-remover-arquivo>Remover arquivo</button>' : '') + '</div>' +
      '</div>' +
      '<label class="xp-check"><input type="checkbox" id="xpCurFavorito" name="favorito"' + (c.favorite ? ' checked' : '') + '> <span>Marcar como favorita</span></label>' +
      '<div id="xpCurErro" role="alert"></div>' +
      '<div class="acoes"><button type="submit" class="btn grande">' + xpIcone('check') + ' ' + (editando ? 'Salvar alterações' : 'Guardar na caixa') + '</button>' +
      (editando ? '<button type="button" class="btn secundario grande" data-xp-cancelar-edicao>Cancelar edição</button>' : '') +
      '</div></form>';
  }

  /* ---------- memória educacional ---------- */
  function xpMemoriaSugestoes() {
    const existentes = xpSemAcento(xp.educationalMemory.items.map(m => m.text).join(' | '));
    return xp.onboarding.reasons.map(id => {
      const r = xpRazao(id); if (!r) return null;
      const texto = 'Veio pro AXJLearn pra: ' + r.titulo.toLowerCase() + '.';
      if (existentes.includes(xpSemAcento(r.titulo))) return null;
      return { kind: id === 'profissional' || id === 'prova' ? 'objetivo' : 'interesse', text: texto, source: 'Boas-vindas — motivo que você marcou' };
    }).filter(Boolean);
  }
  function xpMemoriaItemHtml(m) {
    return '<article class="xp-memoria-item' + (m.enabled ? '' : ' desligada') + '">' +
      '<div class="cartao-topo"><span class="area">' + esc(xpKindTitulo(m.kind)) + '</span>' +
      '<span class="selo' + (m.enabled ? '' : ' xp-selo-suave') + '">' + (m.enabled ? 'ATIVA' : 'DESATIVADA') + '</span></div>' +
      '<p class="xp-memoria-texto">' + esc(m.text) + '</p>' +
      (m.source ? '<p class="xp-miudo">Fonte: ' + esc(m.source) + '</p>' : '') +
      (m.evidence ? '<p class="xp-miudo">Evidência: ' + esc(m.evidence) + '</p>' : '') +
      '<p class="xp-miudo">Guardada em ' + esc(xpData(m.createdAt || m.updatedAt)) + '</p>' +
      '<div class="acoes">' +
      '<button type="button" class="btn secundario pequeno" data-xp-memoria-ver="' + esc(m.id) + '">' + xpIcone('olho') + ' Ver</button>' +
      '<button type="button" class="btn secundario pequeno" data-xp-memoria-corrigir="' + esc(m.id) + '">' + xpIcone('lapis') + ' Corrigir</button>' +
      '<button type="button" class="btn secundario pequeno" data-xp-memoria-alternar="' + esc(m.id) + '" aria-pressed="' + !!m.enabled + '">' + (m.enabled ? 'Desativar' : 'Ativar') + '</button>' +
      '<button type="button" class="btn secundario pequeno" data-xp-memoria-excluir="' + esc(m.id) + '">' + xpIcone('lixo') + ' Excluir</button>' +
      '</div></article>';
  }

  /* ---------- telas ---------- */
  views['boas-vindas'] = function () {
    const ob = xp.onboarding;
    return pageHead('Boas-vindas', 'O que te trouxe <em>até aqui?</em>',
      'Marca tudo que combina com você — pode ser mais de um. Seu início, atalhos e recomendações se adaptam, e você altera quando quiser. Pular também pode: nada fica bloqueado.') +
      (ob.status !== 'novo'
        ? '<div class="aviso info">' + xpIcone('check') + ' <strong>' +
          (ob.status === 'pulado' ? 'Você pulou antes — sem problema.' : 'Você já respondeu.') +
          '</strong> Se sua vida ou seus planos mudaram, marca de novo aqui embaixo e salva.</div>' : '') +
      '<section class="xp-painel xp-painel-tela" aria-label="Seus motivos">' +
      xpOnboardingFormHtml('boas', false) +
      xpIlustradas('O que te trouxe até aqui', 'Seus motivos viram atalhos, recomendações com evidência e um plano no seu ritmo. Você pode pular, voltar e mudar tudo depois.',
        ['Marcar um ou mais motivos', 'Contar mais alguma coisa, se quiser', 'Salvar e ver o início adaptado', 'Alterar quando a vida mudar']) +
      xpSyncHtml() + '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Depois de salvar</span><h2>Seu início se adapta</h2></div></div>' +
      '<div class="continuar-grade">' +
      '<article class="continuar-card axia-card"><span class="area">Início</span><h3>Atalhos e recomendações</h3><p>Com o porquê e a evidência de cada recomendação — nada de caixa-preta.</p><div class="acoes"><button type="button" class="btn" data-xp-nav="inicio">Ver meu início</button></div></article>' +
      '<article class="continuar-card curso-card"><span class="area">Do seu jeito</span><h3>Personalizar início</h3><p>Ordem e visibilidade das seções, atalhos e motivos — tudo nas suas mãos.</p><div class="acoes"><button type="button" class="btn secundario" data-xp-nav="personalizar-inicio">Personalizar</button></div></article>' +
      '<article class="continuar-card mae-card"><span class="area">Curiosidades</span><h3>Caixa de Curiosidades</h3><p>Guarda o que você viu e transforma em resposta, aula ou projeto depois.</p><div class="acoes"><button type="button" class="btn escuro" data-xp-nav="curiosidades">Abrir a caixa</button></div></article>' +
      '</div></section>' + footer();
  };

  views['curiosidades'] = function () {
    const categorias = xpCategoriasCuriosidades();
    return pageHead('Caixa de Curiosidades', 'Guarda agora, <em>entende depois</em>',
      'Texto, link, imagem, print, documento, áudio ou trecho: tudo que despertou sua curiosidade fica aqui, organizado do seu jeito — e pode virar resposta, aula, minicurso, curso, pesquisa, prática, projeto ou trilha.') +
      xpSyncHtml() +
      '<section class="xp-painel xp-painel-tela">' + xpFormCuriosidadeHtml() + '</section>' +
      '<div data-xp-relacoes>' + xpRelacoesHtml() + '</div>' +
      '<section class="secao" aria-label="Suas curiosidades guardadas">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Guardadas</span><h2>Suas curiosidades (' + xp.curiosities.length + ')</h2></div></div>' +
      '<div class="xp-filtros">' +
      '<div class="xp-filtro-busca"><label for="xpBuscaCuriosidade">Buscar nas curiosidades</label>' +
      '<input type="text" id="xpBuscaCuriosidade" class="busca" placeholder="Buscar por título, texto, etiqueta…" value="' + esc(xpUi.busca) + '"></div>' +
      '<div><label for="xpFiltroCategoria">Categoria</label><select id="xpFiltroCategoria">' +
      '<option value="todas"' + (xpUi.categoriaFiltro === 'todas' ? ' selected' : '') + '>Todas</option>' +
      categorias.map(cat => '<option value="' + esc(cat) + '"' + (xpUi.categoriaFiltro === cat ? ' selected' : '') + '>' + esc(cat) + '</option>').join('') +
      '</select></div>' +
      '<button type="button" class="xp-chip-botao xp-filtro-favoritos' + (xpUi.soFavoritos ? ' ativo' : '') + '" data-xp-so-favoritos aria-pressed="' + xpUi.soFavoritos + '">' + xpIcone('estrela') + ' Só favoritas</button>' +
      (xpUi.tagFiltro ? '<button type="button" class="xp-chip-botao ativo" data-xp-tag="' + esc(xpUi.tagFiltro) + '" aria-pressed="true">#' + esc(xpUi.tagFiltro) + ' ×</button>' : '') +
      '</div>' +
      '<div class="filtros" role="group" aria-label="Filtrar por tipo">' +
      '<button type="button" data-xp-tipo-filtro="todos" class="' + (xpUi.tipoFiltro === 'todos' ? 'ativo' : '') + '" aria-pressed="' + (xpUi.tipoFiltro === 'todos') + '">Todos</button>' +
      XP_TIPOS_CURIOSIDADE.map(t => '<button type="button" data-xp-tipo-filtro="' + t.id + '" class="' + (xpUi.tipoFiltro === t.id ? 'ativo' : '') + '" aria-pressed="' + (xpUi.tipoFiltro === t.id) + '">' + esc(t.titulo) + '</button>').join('') +
      '</div>' +
      '<div data-xp-lista-curiosidades>' + xpListaCuriosidadesHtml() + '</div>' +
      '</section>' + footer();
  };

  views['memoria-educacional'] = function () {
    const mem = xp.educationalMemory;
    const editando = xpUi.editandoMemoria ? mem.items.find(m => m.id === xpUi.editandoMemoria) : null;
    const sugestoes = xpMemoriaSugestoes();
    const recs = xpRecomendacoesEfetivas().slice(0, 3);
    xpUi.recAtual = recs;
    return pageHead('Memória educacional', 'O que a AXIA pode <em>lembrar de você</em>',
      'Só entra aqui o que você aprovar, item por item. Você vê, corrige, desativa ou exclui cada memória — e decide separadamente se a AXIA pode usar isso nas conversas.') +
      xpSyncHtml() +
      '<section class="xp-painel xp-painel-tela" aria-label="Consentimento da memória educacional">' +
      '<h2>Seu consentimento, em duas decisões</h2>' +
      '<div class="xp-consentimento">' +
      '<div class="xp-consentimento-item"><div><h3>Guardar memória educacional</h3>' +
      '<p class="sub">Permite guardar os itens desta tela pra adaptar seu aprendizado. Desligado, nada novo é usado — e os itens guardados ficam pausados, sob seu controle.</p></div>' +
      '<label class="interruptor"><span class="sr">Guardar memória educacional</span>' +
      '<input type="checkbox" id="xpMemEnabled"' + (mem.enabled ? ' checked' : '') + '><i aria-hidden="true"></i></label></div>' +
      '<div class="xp-consentimento-item"><div><h3>Usar nas conversas com a AXIA</h3>' +
      '<p class="sub">' + (mem.enabled
        ? 'Se ligado, a AXIA pode levar suas memórias ativas em conta ao conversar e ensinar. Se desligado, elas ficam só guardadas pra você.'
        : 'Primeiro ligue “Guardar memória educacional” — sem isso, nada é usado nas conversas.') + '</p></div>' +
      '<label class="interruptor"><span class="sr">Usar memória educacional nas conversas com a AXIA</span>' +
      '<input type="checkbox" id="xpMemUseInAxia"' + (mem.useInAxia && mem.enabled ? ' checked' : '') + (mem.enabled ? '' : ' disabled') + '><i aria-hidden="true"></i></label></div>' +
      '</div>' +
      '<div class="xp-separacao" role="group" aria-label="O que é cada memória">' +
      '<article><h3>' + xpIcone('memoria') + ' Memória educacional (esta tela)</h3><p>Objetivos, interesses, dificuldades e seu jeito de aprender — aprovados por você, pra adaptar aulas e recomendações.</p></article>' +
      '<article><h3>' + xpIcone('usuario') + ' Memória pessoal / perfil</h3><p>É outra coisa: o perfil inteligente do diagnóstico. Fica separado, com os controles dele — mexer aqui não mexe lá.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario pequeno" data-xp-nav="perfil">Ver meu perfil</button></div></article>' +
      '<article><h3>' + xpIcone('nota') + ' Histórico de conversas</h3><p>Suas conversas com a AXIA são o histórico delas, não memória educacional. Apagar uma memória aqui não apaga conversa nenhuma — e vice-versa.</p></article>' +
      '</div>' +
      xpIlustradas('Memória educacional sob seu controle', 'Você liga ou desliga guardar, decide se a AXIA usa nas conversas e controla cada item: ver, corrigir, desativar ou excluir. Memória educacional, memória pessoal e histórico são separados.',
        ['Ligar guardar, se quiser', 'Decidir o uso nas conversas', 'Aprovar cada memória', 'Corrigir ou excluir quando quiser']) +
      '</section>' +
      '<section class="secao" aria-label="Suas memórias educacionais">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Suas memórias</span><h2>Ver, corrigir, desativar, excluir</h2></div></div>' +
      (mem.enabled ? '' : '<div class="aviso info">A memória educacional está <strong>desligada</strong>: os itens abaixo estão pausados e não são usados. Você pode revisar, corrigir ou excluir mesmo assim.</div>') +
      '<form id="xpFormMemoria" class="xp-form" aria-label="' + (editando ? 'Corrigir memória' : 'Adicionar memória educacional') + '">' +
      '<h3>' + (editando ? 'Corrigir memória' : 'Adicionar uma memória') + '</h3>' +
      '<div class="xp-form-grade">' +
      '<div><label for="xpMemKind">Tipo de memória</label><select id="xpMemKind" name="kind">' +
      XP_KINDS_MEMORIA.map(k => '<option value="' + k.id + '"' + (editando && editando.kind === k.id ? ' selected' : '') + '>' + esc(k.titulo) + '</option>').join('') +
      '</select></div>' +
      '<div><label for="xpMemSource">Fonte (de onde veio)</label><input type="text" id="xpMemSource" name="source" maxlength="120" value="' + esc(editando ? editando.source : 'Você contou') + '" placeholder="Ex.: você contou, diagnóstico, uma aula"></div>' +
      '</div>' +
      '<label for="xpMemText">Memória</label>' +
      '<textarea id="xpMemText" name="text" rows="3" maxlength="800" required placeholder="Ex.: aprendo melhor praticando com exemplos da minha vida…">' + esc(editando ? editando.text : '') + '</textarea>' +
      '<div class="acoes"><button type="submit" class="btn">' + xpIcone('check') + ' ' + (editando ? 'Salvar correção' : 'Guardar memória') + '</button>' +
      (editando ? '<button type="button" class="btn secundario" data-xp-memoria-cancelar>Cancelar</button>' : '') + '</div></form>' +
      (sugestoes.length ? '<div class="xp-sugestoes-memoria"><h3>Sugestões a partir dos seus motivos</h3>' +
        '<p class="sub">Nada entra sozinho: só vira memória se você tocar em adicionar.</p>' +
        sugestoes.map((s, i) => '<article class="xp-sugestao"><p><strong>' + esc(xpKindTitulo(s.kind)) + ':</strong> ' + esc(s.text) + '</p>' +
          '<button type="button" class="btn secundario pequeno" data-xp-memoria-sugerida="' + i + '">Adicionar esta memória</button></article>').join('') + '</div>' : '') +
      (mem.items.length
        ? '<div class="xp-memorias-grade">' + mem.items.slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(xpMemoriaItemHtml).join('') + '</div>'
        : '<div class="vazio">' + xpIcone('memoria') + '<h3>Nenhuma memória guardada</h3><p>Quando você aprovar uma, ela aparece aqui — visível e controlável, nunca escondida.</p></div>') +
      '</section>' +
      '<section class="secao" aria-label="Recomendações ligadas à memória">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Recomendações</span><h2>Pra onde isso te leva</h2></div></div>' +
      '<div class="xp-rec-grade">' + recs.map((r, i) =>
        '<article class="xp-rec"><span class="area">' + (r.fonte === 'servidor' ? 'Recomendação da AXIA' : 'Baseado no que você contou') + '</span>' +
        '<h4>' + esc(r.titulo) + '</h4>' + (r.texto ? '<p>' + esc(r.texto) + '</p>' : '') +
        (r.evidencia ? '<p class="xp-rec-evidencia">' + xpIcone('olho') + '<span><strong>Evidência:</strong> ' + esc(r.evidencia) + '</span></p>' : '') +
        '<div class="acoes"><button type="button" class="btn secundario pequeno" data-xp-rec="' + i + '">Abrir ' + xpIcone('seta') + '</button></div></article>').join('') +
      '</div></section>' + footer();
  };

  views['personalizar-inicio'] = function () {
    const secoes = xp.home.sections.slice().sort((a, b) => a.order - b.order);
    const atalhosAtivos = xpAtalhosEfetivos().map(a => a.id);
    return pageHead('Personalizar início', 'Seu início, <em>na sua ordem</em>',
      'Sobe, desce, mostra ou oculta as seções da tela inicial, escolhe os atalhos e altera seus motivos. Vale na hora e fica guardado na sua conta.') +
      xpSyncHtml() +
      '<section class="secao" aria-label="Seções da tela inicial">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seções</span><h2>Ordem e visibilidade</h2></div>' +
      '<button type="button" class="btn secundario pequeno" data-xp-restaurar-secoes>Restaurar padrão</button></div>' +
      '<ol class="xp-secoes-lista">' + secoes.map((s, i) => {
        const def = xpSecaoDef(s.id);
        return '<li class="xp-secao-linha' + (s.visible ? '' : ' oculta') + '">' +
          '<span class="xp-secao-num" aria-hidden="true">' + String(i + 1).padStart(2, '0') + '</span>' +
          '<span class="xp-secao-texto"><strong>' + esc(def.titulo) + '</strong><small>' + esc(def.desc) + (s.visible ? '' : ' · oculta no início') + '</small></span>' +
          '<span class="xp-secao-acoes">' +
          '<button type="button" class="icone-btn pequeno" data-xp-mover-secao="' + s.id + '|-1" aria-label="Subir seção ' + esc(def.titulo) + '"' + (i === 0 ? ' disabled' : '') + '>' + xpIcone('subir') + '</button>' +
          '<button type="button" class="icone-btn pequeno" data-xp-mover-secao="' + s.id + '|1" aria-label="Descer seção ' + esc(def.titulo) + '"' + (i === secoes.length - 1 ? ' disabled' : '') + '>' + xpIcone('descer') + '</button>' +
          '<button type="button" class="btn secundario pequeno" data-xp-alternar-secao="' + s.id + '" aria-pressed="' + !!s.visible + '" aria-label="' + (s.visible ? 'Ocultar' : 'Mostrar') + ' seção ' + esc(def.titulo) + ' no início">' +
          xpIcone(s.visible ? 'olho' : 'oculto') + ' ' + (s.visible ? 'Mostrando' : 'Oculta') + '</button>' +
          '</span></li>';
      }).join('') + '</ol>' +
      '<p class="xp-miudo">O painel adaptativo fica logo depois da pergunta inicial; as outras seções seguem a ordem daqui quando aparecem na tela inicial.</p>' +
      '</section>' +
      '<section class="secao" aria-label="Atalhos do início">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Atalhos</span><h2>O que fica à mão</h2></div></div>' +
      '<div class="xp-atalhos-escolha" role="group" aria-label="Escolher atalhos do início">' +
      XP_ATALHOS.map(a => {
        const ativo = atalhosAtivos.includes(a.id);
        return '<button type="button" class="xp-atalho-escolha' + (ativo ? ' ativa' : '') + '" data-xp-atalho="' + a.id + '" aria-pressed="' + ativo + '">' +
          xpIcone(a.icone) + '<span>' + esc(a.titulo) + '</span>' + xpIcone('check', 'xp-atalho-check') + '</button>';
      }).join('') + '</div></section>' +
      '<section class="secao" aria-label="Alterar seus motivos">' +
      '<div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seus motivos</span><h2>O que te trouxe até aqui</h2></div></div>' +
      '<p class="sub" style="margin-bottom:12px">Tocar marca ou desmarca na hora. Os atalhos e recomendações se ajustam.</p>' +
      xpRazoesHtml('personalizar', xp.onboarding.reasons) +
      '<label for="xpNota-personalizar">Quer contar mais alguma coisa? <span class="xp-opcional">(opcional)</span></label>' +
      '<textarea id="xpNota-personalizar" data-xp-nota="personalizar" rows="2" maxlength="600" placeholder="Ex.: quero aprender no meu tempo…">' + esc(xp.onboarding.note) + '</textarea>' +
      '<div class="acoes"><button type="button" class="btn" data-xp-salvar-nota>Salvar nota</button>' +
      '<button type="button" class="btn secundario" data-xp-nav="inicio">Ver meu início</button></div>' +
      '</section>' + footer();
  };

  /* ---------- transformar curiosidade (ação real) ---------- */
  function xpPromptTransformacao(c, alvo) {
    const titulo = c.title || xpCorta(c.text, 90) || (c.file && c.file.name) || 'minha curiosidade';
    const base = 'Guardei esta curiosidade na minha Caixa de Curiosidades: “' + titulo + '”' +
      (c.text && c.text !== titulo ? '\nTexto/trecho: ' + c.text : '') +
      (c.url ? '\nLink: ' + c.url : '') +
      (c.category ? '\nCategoria: ' + c.category : '') +
      (c.tags.length ? '\nEtiquetas: ' + c.tags.join(', ') : '') +
      (c.file ? '\nArquivo guardado: ' + c.file.name + (c.file.mime ? ' (' + c.file.mime + ')' : '') : '');
    const pedidos = {
      resposta: 'Me explica isso do meu jeito, com exemplo da vida real, e me pergunta no fim se entendi.',
      aula: 'Monta uma aula completa sobre isso, do zero, no meu jeito de aprender, com exercício no fim.',
      minicurso: 'Monta um minicurso curto e fechado sobre isso, com poucas aulas e uma prática final.',
      curso: 'Monta um curso completo sobre isso, do zero ao avançado, com módulos, aulas, exercício, projeto e demonstração final.',
      pesquisa: 'Me guia numa pesquisa sobre isso: o que procurar, onde olhar, como saber se a fonte é confiável e como organizar o que eu achar.',
      pratica: 'Monta uma prática guiada sobre isso, passo a passo, pra eu fazer agora e te contar como foi.',
      projeto: 'Monta um projeto sobre isso, com etapas, o que eu preciso e como mostrar o resultado no fim.',
      trilha: 'Monta uma trilha de aprendizagem sobre isso, com etapas em ordem e caminhos alternativos se eu travar.'
    };
    return base + '\n\n' + (pedidos[alvo] || pedidos.resposta);
  }
  async function xpTransformarCuriosidade(id, alvo, botao) {
    const c = xp.curiosities.find(x => x.id === id);
    const def = XP_TRANSFORMAR.find(t => t.id === alvo);
    if (!c || !def) return;
    const prompt = xpPromptTransformacao(c, alvo);
    if (botao) { botao.disabled = true; botao.textContent = 'Preparando…'; }
    let registradoNoServidor = false;
    if (user && navigator.onLine !== false) {
      const corpo = JSON.stringify({ target: alvo, type: alvo, kind: alvo, transform: alvo, curiosityId: id, prompt });
      try {
        const d = await api('/api/experience/curiosities/' + encodeURIComponent(id) + '/transform', { method: 'POST', body: corpo });
        xpAplicarPayload(d); registradoNoServidor = true;
      } catch (e) {
        if (e && e.status === 404) {
          try {
            const d = await api('/api/experience/transform', { method: 'POST', body: corpo });
            xpAplicarPayload(d); registradoNoServidor = true;
          } catch { /* segue local, sem fingir */ }
        }
      }
    }
    const atual = xp.curiosities.find(x => x.id === id) || c;
    atual.transformations = [...xpLista(atual.transformations), { id: xpUid('trans'), type: alvo, target: alvo, title: def.titulo, steps: [], status: 'preparado', createdAt: xpAgora(), at: xpAgora(), prompt, servidor: registradoNoServidor }];
    atual.updatedAt = xpAgora();
    xpAlterou();
    const anexos = atual.file && atual.file.dataUrl && /^data:(image|audio)\//i.test(atual.file.dataUrl)
      ? [{ name: atual.file.name, dataUrl: atual.file.dataUrl }] : [];
    toast(registradoNoServidor
      ? 'Transformando em ' + def.titulo.toLowerCase() + '…'
      : 'Transformando em ' + def.titulo.toLowerCase() + ' aqui mesmo — o registro fica neste aparelho até sincronizar.');
    if (def.via === 'plano') gerarPlano(prompt, anexos);
    else { go('axia'); enviarMensagem(prompt, anexos); }
  }

  /* ---------- ordem/visibilidade nas seções existentes da home ---------- */
  function xpAplicarSecoesHome() {
    if (view !== 'inicio') return;
    const app = $('#app');
    if (!app) return;
    const casadas = [];
    $$('#app section').forEach(sec => {
      if (sec.closest('[data-xp-painel]') || sec.classList.contains('pergunta-hero')) return;
      const h2 = sec.querySelector(':scope h2, h2');
      if (!h2) return;
      const titulo = xpSemAcento(h2.textContent);
      const def = XP_SECOES.find(s => s.h2.some(padrao => titulo === padrao || titulo.startsWith(padrao)));
      if (!def || casadas.some(x => x.def.id === def.id)) return;
      sec.dataset.xpSecaoExistente = def.id;
      sec.hidden = !xpSecaoVisivel(def.id);
      casadas.push({ sec, def });
    });
    if (casadas.length < 2) return;
    const rodape = app.querySelector(':scope > footer.rodape-site, footer.rodape-site');
    casadas.sort((a, b) => xpOrdemSecao(a.def.id) - xpOrdemSecao(b.def.id));
    for (const { sec } of casadas) {
      if (rodape && rodape.parentNode === app && sec.parentNode === app) app.insertBefore(sec, rodape);
      else if (sec.parentNode) sec.parentNode.appendChild(sec);
    }
  }

  /* ---------- ligações ---------- */
  function xpIrPara(nav) {
    xpUi.focoTitulo = true;
    go(nav);
  }
  function xpLigarComum() {
    $$('[data-xp-nav]').forEach(b => b.onclick = () => xpIrPara(b.dataset.xpNav));
    $$('[data-xp-rec]').forEach(b => b.onclick = () => xpAbrirRecomendacao(b.dataset.xpRec));
    xpLigarSync();
    const nova = $('[data-xp-nova-curiosidade]');
    if (nova) nova.onclick = () => { xpUi.focoSeletor = '#xpCurTitulo'; go('curiosidades'); };
    const ativar = $('[data-xp-ativar-memoria]');
    if (ativar) ativar.onclick = () => {
      xp.educationalMemory.enabled = true;
      xp.educationalMemory.updatedAt = xpAgora();
      xpAlterou();
      toast('Memória educacional ativada. Você controla cada item e o uso nas conversas.');
      xpIrPara('memoria-educacional');
    };
    /* razões: rascunho nas boas-vindas/home; direto no personalizar */
    $$('[data-xp-razao]').forEach(b => b.onclick = () => {
      const id = b.dataset.xpRazao, contexto = b.dataset.xpContexto;
      if (contexto === 'personalizar') {
        const lista = xp.onboarding.reasons.includes(id)
          ? xp.onboarding.reasons.filter(r => r !== id)
          : [...xp.onboarding.reasons, id];
        xp.onboarding = { ...xp.onboarding, reasons: lista, status: lista.length ? 'concluido' : xp.onboarding.status, updatedAt: xpAgora() };
        xpUi.draftReasons = null; xpUi.draftDirty = false;
        xpAlterou();
        xpUi.focoSeletor = '[data-xp-razao="' + id + '"][data-xp-contexto="personalizar"]';
        render();
        return;
      }
      const atual = xpDraftRazoes();
      xpUi.draftReasons = atual.includes(id) ? atual.filter(r => r !== id) : [...atual, id];
      xpUi.draftDirty = true;
      const ativa = xpUi.draftReasons.includes(id);
      b.classList.toggle('ativa', ativa);
      b.setAttribute('aria-pressed', String(ativa));
    });
    $$('[data-xp-nota]').forEach(campo => campo.addEventListener('input', () => {
      if (campo.dataset.xpNota !== 'personalizar') { xpUi.draftNote = campo.value; xpUi.draftDirty = true; }
    }));
    $$('[data-xp-onboarding-salvar]').forEach(b => b.onclick = () => {
      const campo = $('[data-xp-nota="' + b.dataset.xpOnboardingSalvar + '"]');
      if (campo) xpUi.draftNote = campo.value;
      xpSalvarOnboarding('concluido');
      toast('Pronto! Seu início foi adaptado aos seus motivos.');
      if (view !== 'inicio') go('inicio'); else render();
    });
    $$('[data-xp-onboarding-pular]').forEach(b => b.onclick = () => {
      const campo = $('[data-xp-nota="' + b.dataset.xpOnboardingPular + '"]');
      if (campo) xpUi.draftNote = campo.value;
      xpSalvarOnboarding('pulado');
      toast('Tudo bem pular. Quando quiser, está em “O que te trouxe até aqui”, no menu Mais.');
      if (view !== 'inicio') go('inicio'); else render();
    });
  }

  function xpLigarCuriosidades() {
    const form = $('#xpFormCuriosidade');
    if (!form) return;
    const tipoSel = $('#xpCurTipo');
    if (tipoSel) tipoSel.onchange = () => {
      const ajuda = $('#xpCurTipoAjuda');
      if (ajuda) ajuda.textContent = xpTipoCur(tipoSel.value).ajuda;
    };
    const arquivoInput = $('#xpCurArquivo');
    if (arquivoInput) arquivoInput.onchange = () => {
      const arquivo = arquivoInput.files && arquivoInput.files[0];
      const info = $('#xpCurArquivoInfo');
      xpUi.arquivoErro = '';
      if (!arquivo) return;
      if (arquivo.size > XP_LIMITE_ARQUIVO) {
        xpUi.arquivoPendente = null;
        xpUi.arquivoErro = 'Esse arquivo tem ' + xpTamanho(arquivo.size) + ' e o limite é ~1,1 MB. Escolhe um menor ou guarda só o texto/link.';
        if (info) info.textContent = xpUi.arquivoErro;
        arquivoInput.value = '';
        toast('Arquivo grande demais pra guardar aqui (limite ~1,1 MB).');
        return;
      }
      const leitor = new FileReader();
      leitor.onload = () => {
        xpUi.arquivoPendente = { name: arquivo.name, mime: arquivo.type || '', size: arquivo.size, dataUrl: String(leitor.result || '') };
        if (/^image\//.test(arquivo.type) && tipoSel && !['imagem', 'print'].includes(tipoSel.value)) tipoSel.value = 'imagem';
        if (/^audio\//.test(arquivo.type) && tipoSel) tipoSel.value = 'audio';
        if (info) info.textContent = 'Arquivo: ' + arquivo.name + ' · ' + xpTamanho(arquivo.size);
        const remover = document.createElement('button');
        remover.type = 'button'; remover.className = 'btn secundario pequeno'; remover.textContent = 'Remover arquivo';
        remover.onclick = () => { xpUi.arquivoPendente = null; render(); };
        if (info && !form.querySelector('[data-xp-remover-arquivo]')) info.after(remover);
      };
      leitor.onerror = () => { if (info) info.textContent = 'Não consegui ler esse arquivo. Tenta outro.'; };
      leitor.readAsDataURL(arquivo);
    };
    const removerArquivo = $('[data-xp-remover-arquivo]');
    if (removerArquivo) removerArquivo.onclick = () => { xpUi.arquivoPendente = null; xpUi.focoSeletor = '#xpCurArquivo'; render(); };
    const cancelar = $('[data-xp-cancelar-edicao]');
    if (cancelar) cancelar.onclick = () => {
      xpUi.editandoCuriosidade = null; xpUi.arquivoPendente = undefined; xpUi.arquivoErro = '';
      xpUi.focoSeletor = '#xpCurTitulo'; render();
    };
    form.onsubmit = e => {
      e.preventDefault();
      const erro = $('#xpCurErro');
      const mostrarErro = msg => { if (erro) erro.innerHTML = '<div class="aviso erro">' + esc(msg) + '</div>'; };
      const tipo = tipoSel ? tipoSel.value : 'texto';
      const titulo = xpTexto($('#xpCurTitulo').value).slice(0, 160);
      const texto = xpTexto($('#xpCurTexto').value).slice(0, 4000);
      const urlBruta = xpTexto($('#xpCurUrl').value);
      const url = xpUrlSegura(urlBruta);
      const categoria = xpTexto($('#xpCurCategoria').value).slice(0, 60);
      const tags = [...new Set(xpTexto($('#xpCurEtiquetas').value).split(/[,;]/).map(xpTexto).filter(Boolean))].slice(0, 12);
      const favorito = !!($('#xpCurFavorito') && $('#xpCurFavorito').checked);
      const editando = xpUi.editandoCuriosidade ? xp.curiosities.find(c => c.id === xpUi.editandoCuriosidade) : null;
      const arquivo = xpUi.arquivoPendente !== undefined ? xpUi.arquivoPendente : (editando ? editando.file : null);
      if (urlBruta && !url) { mostrarErro('Esse link não vale: só aceito endereço começando com http:// ou https://.'); $('#xpCurUrl').focus(); return; }
      if (tipo === 'link' && !url) { mostrarErro('Curiosidade do tipo link precisa de um endereço http ou https.'); $('#xpCurUrl').focus(); return; }
      if (!titulo && !texto && !url && !arquivo) { mostrarErro('Escreve um título ou texto, cola um link ou escolhe um arquivo pra guardar.'); $('#xpCurTitulo').focus(); return; }
      if (arquivo && arquivo.size > XP_LIMITE_ARQUIVO) { mostrarErro('Esse arquivo passa de ~1,1 MB. Escolhe um menor.'); return; }
      const dados = {
        type: tipo, kind: tipo, title: titulo, text: texto, body: texto, url, category: categoria, tags,
        favorite: favorito, file: arquivo || null,
        attachment: arquivo ? { name: arquivo.name, type: arquivo.type || arquivo.mime, size: arquivo.size, dataUrl: arquivo.dataUrl } : null,
        updatedAt: xpAgora()
      };
      if (editando) Object.assign(editando, dados);
      else xp.curiosities.unshift({ id: xpUid('cur'), relatedIds: [], transformations: [], createdAt: xpAgora(), ...dados });
      xpUi.editandoCuriosidade = null; xpUi.arquivoPendente = undefined; xpUi.arquivoErro = '';
      xpAlterou();
      toast(editando ? 'Curiosidade atualizada.' : 'Guardada na sua Caixa de Curiosidades.');
      xpUi.focoSeletor = '#xpBuscaCuriosidade';
      render();
    };

    const repintarLista = () => {
      const caixa = $('[data-xp-lista-curiosidades]');
      if (caixa) { caixa.innerHTML = xpListaCuriosidadesHtml(); xpLigarListaCuriosidades(); }
      const rel = $('[data-xp-relacoes]');
      if (rel) { rel.innerHTML = xpRelacoesHtml(); xpLigarRelacoes(); }
    };
    xpUi.repintarCuriosidades = repintarLista;
    const busca = $('#xpBuscaCuriosidade');
    if (busca) busca.addEventListener('input', () => { xpUi.busca = busca.value; repintarLista(); });
    const filtroCat = $('#xpFiltroCategoria');
    if (filtroCat) filtroCat.onchange = () => { xpUi.categoriaFiltro = filtroCat.value; repintarLista(); };
    $$('[data-xp-tipo-filtro]').forEach(b => b.onclick = () => {
      xpUi.tipoFiltro = b.dataset.xpTipoFiltro;
      $$('[data-xp-tipo-filtro]').forEach(x => {
        const ativa = x === b;
        x.classList.toggle('ativo', ativa); x.setAttribute('aria-pressed', String(ativa));
      });
      repintarLista();
    });
    const soFav = $('[data-xp-so-favoritos]');
    if (soFav) soFav.onclick = () => {
      xpUi.soFavoritos = !xpUi.soFavoritos;
      soFav.classList.toggle('ativo', xpUi.soFavoritos);
      soFav.setAttribute('aria-pressed', String(xpUi.soFavoritos));
      repintarLista();
    };
    xpLigarListaCuriosidades();
    xpLigarRelacoes();
  }
  function xpLigarListaCuriosidades() {
    $$('[data-xp-favorito]').forEach(b => b.onclick = () => {
      const c = xp.curiosities.find(x => x.id === b.dataset.xpFavorito);
      if (!c) return;
      c.favorite = !c.favorite; c.updatedAt = xpAgora();
      xpAlterou();
      b.classList.toggle('ativo', c.favorite);
      b.setAttribute('aria-pressed', String(c.favorite));
      if (xpUi.soFavoritos && !c.favorite && xpUi.repintarCuriosidades) xpUi.repintarCuriosidades();
    });
    $$('[data-xp-tag]').forEach(b => b.onclick = () => {
      xpUi.tagFiltro = xpUi.tagFiltro === b.dataset.xpTag ? '' : b.dataset.xpTag;
      render();
    });
    $$('[data-xp-editar-curiosidade]').forEach(b => b.onclick = () => {
      xpUi.editandoCuriosidade = b.dataset.xpEditarCuriosidade;
      xpUi.arquivoPendente = undefined; xpUi.arquivoErro = '';
      xpUi.focoSeletor = '#xpCurTitulo';
      render();
      const form = $('#xpFormCuriosidade');
      if (form) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $$('[data-xp-excluir-curiosidade]').forEach(b => b.onclick = () => {
      const c = xp.curiosities.find(x => x.id === b.dataset.xpExcluirCuriosidade);
      if (!c) return;
      xpConfirmar('Excluir esta curiosidade?', '“' + (c.title || xpCorta(c.text, 70) || 'Curiosidade guardada') + '” sai da sua caixa e da sua conta. Não tem desfazer.', () => {
        xp.curiosities = xp.curiosities.filter(x => x.id !== c.id);
        xp.curiosities.forEach(x => { x.relatedIds = xpLista(x.relatedIds).filter(id => id !== c.id); });
        xp.deleted = xpDeletedNorm([...xp.deleted, { collection: 'curiosities', id: c.id, deletedAt: xpAgora() }]);
        if (xpUi.editandoCuriosidade === c.id) xpUi.editandoCuriosidade = null;
        xpAlterou();
        toast('Curiosidade excluída.');
        render();
      });
    });
    $$('[data-xp-transformar]').forEach(b => b.onclick = () => {
      const [id, alvo] = b.dataset.xpTransformar.split('|');
      xpTransformarCuriosidade(id, alvo, b);
    });
    const limpar = $('[data-xp-limpar-filtros]');
    if (limpar) limpar.onclick = () => {
      xpUi.busca = ''; xpUi.tipoFiltro = 'todos'; xpUi.categoriaFiltro = 'todas'; xpUi.soFavoritos = false; xpUi.tagFiltro = '';
      render();
    };
  }
  function xpLigarRelacoes() {
    const decidir = (valor, aceitar) => {
      const [aId, bId] = valor.split('|');
      xp.relations = [...xpLista(xp.relations).filter(r => [r.fromId, r.toId].sort().join('>') !== [aId, bId].sort().join('>')),
        { id: aId + '>' + bId, fromId: aId, toId: bId, status: aceitar ? 'aceita' : 'recusada', updatedAt: xpAgora() }];
      for (const [de, para] of [[aId, bId], [bId, aId]]) {
        const c = xp.curiosities.find(x => x.id === de);
        if (!c) continue;
        const campo = aceitar ? 'relatedAccepted' : 'relatedDismissed';
        const outro = aceitar ? 'relatedDismissed' : 'relatedAccepted';
        c[campo] = [...new Set([...xpLista(c[campo]), para])];
        c[outro] = xpLista(c[outro]).filter(id => id !== para);
        if (aceitar && !xpLista(c.relatedIds).includes(para)) c.relatedIds = [...xpLista(c.relatedIds), para];
        c.updatedAt = xpAgora();
      }
      xpAlterou();
      toast(aceitar ? 'Relação marcada. As duas curiosidades continuam separadas, do seu jeito.' : 'Entendido: sem relação entre elas.');
      if (xpUi.repintarCuriosidades) xpUi.repintarCuriosidades(); else render();
    };
    $$('[data-xp-relacao-aceitar]').forEach(b => b.onclick = () => decidir(b.dataset.xpRelacaoAceitar, true));
    $$('[data-xp-relacao-recusar]').forEach(b => b.onclick = () => decidir(b.dataset.xpRelacaoRecusar, false));
  }

  function xpLigarMemoria() {
    const enabled = $('#xpMemEnabled');
    if (enabled) enabled.onchange = () => {
      xp.educationalMemory.enabled = enabled.checked;
      xp.educationalMemory.updatedAt = xpAgora();
      xpAlterou();
      toast(enabled.checked
        ? 'Memória educacional ligada. O uso nas conversas é uma decisão separada, aqui embaixo.'
        : 'Memória educacional desligada e pausada. Nada é usado até você religar.');
      xpUi.focoSeletor = '#xpMemEnabled';
      render();
    };
    const useInAxia = $('#xpMemUseInAxia');
    if (useInAxia) useInAxia.onchange = () => {
      xp.educationalMemory.useInAxia = useInAxia.checked;
      if (useInAxia.checked) xp.educationalMemory.enabled = true;
      xp.educationalMemory.updatedAt = xpAgora();
      xpAlterou();
      toast(useInAxia.checked
        ? 'Autorizado: a AXIA pode usar suas memórias ativas nas conversas.'
        : 'Uso nas conversas desligado. Suas memórias ficam só guardadas pra você.');
      xpUi.focoSeletor = '#xpMemUseInAxia';
      render();
    };
    const form = $('#xpFormMemoria');
    if (form) form.onsubmit = e => {
      e.preventDefault();
      const texto = xpTexto($('#xpMemText').value).slice(0, 800);
      if (!texto) { $('#xpMemText').focus(); return; }
      const kind = $('#xpMemKind').value;
      const source = xpTexto($('#xpMemSource').value).slice(0, 120);
      const editando = xpUi.editandoMemoria ? xp.educationalMemory.items.find(m => m.id === xpUi.editandoMemoria) : null;
      if (editando) Object.assign(editando, { kind, text: texto, title: texto.slice(0, 240), source, updatedAt: xpAgora() });
      else xp.educationalMemory.items.unshift({
        id: xpUid('mem'), kind, text: texto, title: texto.slice(0, 240), source, evidence: 'Você aprovou guardar nesta tela.',
        enabled: true, status: 'ativa', createdAt: xpAgora(), updatedAt: xpAgora()
      });
      xpUi.editandoMemoria = null;
      xpAlterou();
      toast(editando ? 'Memória corrigida.' : 'Memória guardada — visível e controlável aqui.');
      render();
    };
    const cancelar = $('[data-xp-memoria-cancelar]');
    if (cancelar) cancelar.onclick = () => { xpUi.editandoMemoria = null; render(); };
    $$('[data-xp-memoria-sugerida]').forEach(b => b.onclick = () => {
      const s = xpMemoriaSugestoes()[Number(b.dataset.xpMemoriaSugerida)];
      if (!s) return;
      xp.educationalMemory.items.unshift({
        id: xpUid('mem'), kind: s.kind, text: s.text, title: s.text.slice(0, 240), source: s.source,
        evidence: 'Sugestão aceita por você nesta tela.', enabled: true, status: 'ativa',
        createdAt: xpAgora(), updatedAt: xpAgora()
      });
      xpAlterou();
      toast('Memória adicionada porque você aceitou a sugestão.');
      render();
    });
    $$('[data-xp-memoria-ver]').forEach(b => b.onclick = () => {
      const m = xp.educationalMemory.items.find(x => x.id === b.dataset.xpMemoriaVer);
      if (!m) return;
      modal('<span class="area">Memória educacional · ' + esc(xpKindTitulo(m.kind)) + '</span>' +
        '<h2 style="margin-top:6px">' + (m.enabled ? 'Memória ativa' : 'Memória desativada') + '</h2>' +
        '<p style="color:var(--tinta);font-size:1.08rem">' + esc(m.text) + '</p>' +
        '<p class="sub" style="margin-top:12px">' +
        (m.source ? 'Fonte: ' + esc(m.source) + '<br>' : '') +
        (m.evidence ? 'Evidência: ' + esc(m.evidence) + '<br>' : '') +
        'Guardada em ' + esc(xpData(m.createdAt || m.updatedAt)) + '.<br>' +
        (xp.educationalMemory.enabled && xp.educationalMemory.useInAxia && m.enabled
          ? 'A AXIA pode usar esta memória nas conversas, porque você autorizou.'
          : 'Esta memória não está sendo usada nas conversas agora.') + '</p>' +
        xpIlustradas(xpKindTitulo(m.kind) + ': ' + xpCorta(m.text, 60), m.text,
          ['Memória aprovada por você', m.enabled ? 'Ativa e visível aqui' : 'Desativada por você', 'Corrigir ou excluir quando quiser']) +
        '<div class="acoes"><button type="button" class="btn" onclick="closeModal()">Fechar</button></div>');
    });
    $$('[data-xp-memoria-corrigir]').forEach(b => b.onclick = () => {
      xpUi.editandoMemoria = b.dataset.xpMemoriaCorrigir;
      xpUi.focoSeletor = '#xpMemText';
      render();
      const f = $('#xpFormMemoria');
      if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $$('[data-xp-memoria-alternar]').forEach(b => b.onclick = () => {
      const m = xp.educationalMemory.items.find(x => x.id === b.dataset.xpMemoriaAlternar);
      if (!m) return;
      m.enabled = !m.enabled;
      m.status = m.enabled ? 'ativa' : 'desativada';
      m.updatedAt = xpAgora();
      xpAlterou();
      toast(m.enabled ? 'Memória ativada.' : 'Memória desativada. Ela continua guardada, mas pausada.');
      xpUi.focoSeletor = '[data-xp-memoria-alternar="' + m.id + '"]';
      render();
    });
    $$('[data-xp-memoria-excluir]').forEach(b => b.onclick = () => {
      const m = xp.educationalMemory.items.find(x => x.id === b.dataset.xpMemoriaExcluir);
      if (!m) return;
      xpConfirmar('Excluir esta memória?', '“' + xpCorta(m.text, 90) + '” sai da memória educacional e da sua conta. Suas conversas não são apagadas.', () => {
        xp.educationalMemory.items = xp.educationalMemory.items.filter(x => x.id !== m.id);
        xp.deleted = xpDeletedNorm([...xp.deleted, { collection: 'educationalMemory', id: m.id, deletedAt: xpAgora() }]);
        if (xpUi.editandoMemoria === m.id) xpUi.editandoMemoria = null;
        xpAlterou();
        toast('Memória excluída.');
        render();
      });
    });
  }

  function xpLigarPersonalizar() {
    $$('[data-xp-mover-secao]').forEach(b => b.onclick = () => {
      const [id, dirS] = b.dataset.xpMoverSecao.split('|');
      const dir = Number(dirS);
      const secoes = xp.home.sections.slice().sort((a, b2) => a.order - b2.order);
      const i = secoes.findIndex(s => s.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= secoes.length) return;
      [secoes[i], secoes[j]] = [secoes[j], secoes[i]];
      secoes.forEach((s, idx) => { s.order = idx; });
      xp.home.sections = secoes;
      xp.home.updatedAt = xpAgora();
      xpAlterou();
      xpUi.focoSeletor = '[data-xp-mover-secao="' + id + '|' + dir + '"]';
      render();
    });
    $$('[data-xp-alternar-secao]').forEach(b => b.onclick = () => {
      const s = xp.home.sections.find(x => x.id === b.dataset.xpAlternarSecao);
      if (!s) return;
      s.visible = !s.visible;
      xp.home.updatedAt = xpAgora();
      xpAlterou();
      const def = xpSecaoDef(s.id);
      toast(s.visible ? '“' + def.titulo + '” volta a aparecer no início.' : '“' + def.titulo + '” oculta no início. Dá pra mostrar de novo aqui.');
      xpUi.focoSeletor = '[data-xp-alternar-secao="' + s.id + '"]';
      render();
    });
    const restaurar = $('[data-xp-restaurar-secoes]');
    if (restaurar) restaurar.onclick = () => {
      xp.home.sections = xpSecoesNorm([]);
      xp.home.updatedAt = xpAgora();
      xpAlterou();
      toast('Seções de volta à ordem padrão, todas visíveis.');
      render();
    };
    $$('[data-xp-atalho]').forEach(b => b.onclick = () => {
      const id = b.dataset.xpAtalho;
      const atuais = xpAtalhosEfetivos().map(a => a.id);
      const novos = atuais.includes(id) ? atuais.filter(x => x !== id) : [...atuais, id];
      xp.home.shortcuts = novos;
      xp.home.updatedAt = xpAgora();
      xpAlterou();
      xpUi.focoSeletor = '[data-xp-atalho="' + id + '"]';
      render();
    });
    const salvarNota = $('[data-xp-salvar-nota]');
    if (salvarNota) salvarNota.onclick = () => {
      const campo = $('[data-xp-nota="personalizar"]');
      xp.onboarding = { ...xp.onboarding, note: xpTexto(campo && campo.value).slice(0, 600), updatedAt: xpAgora() };
      xpUi.draftNote = null;
      xpAlterou();
      toast('Nota guardada.');
      render();
    };
  }

  function xpBindExperiencia() {
    xpLigarComum();
    if (view === 'inicio') xpAplicarSecoesHome();
    if (view === 'curiosidades') xpLigarCuriosidades();
    if (view === 'memoria-educacional') xpLigarMemoria();
    if (view === 'personalizar-inicio') xpLigarPersonalizar();
    if (xpUi.focoSeletor) {
      const alvo = document.querySelector(xpUi.focoSeletor);
      xpUi.focoSeletor = null;
      if (alvo) { alvo.focus(); return; }
    }
    if (xpUi.focoTitulo && ['boas-vindas', 'curiosidades', 'memoria-educacional', 'personalizar-inicio'].includes(view)) {
      xpUi.focoTitulo = false;
      const h1 = $('#app h1');
      if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    }
  }

  /* ---------- integração com navegação/render existentes ---------- */
  const xpInicioOriginal = views.inicio;
  views.inicio = function () {
    let html = xpInicioOriginal();
    const painel = xpPainelHomeHtml();
    if (!painel) return html;
    const fimHero = html.indexOf('</section>');
    html = fimHero >= 0 ? html.slice(0, fimHero + 10) + painel + html.slice(fimHero + 10) : painel + html;
    return html;
  };
  const xpBindViewOriginal = bindView;
  bindView = function () { xpBindViewOriginal(); xpBindExperiencia(); };
  const xpRenderOriginal = render;
  render = function () {
    xpRenderOriginal();
    const mais = $$('#menuInferior button').find(b => b.dataset.nav === 'mais');
    if (mais && ['boas-vindas', 'curiosidades', 'memoria-educacional', 'personalizar-inicio'].includes(view)) mais.classList.add('ativo');
  };
  const xpAbrirMaisOriginal = abrirMais;
  abrirMais = function () {
    xpAbrirMaisOriginal();
    const caixa = $('#modalCaixa .folha-itens');
    if (!caixa || caixa.querySelector('[data-xp-nav="curiosidades"]')) return;
    const item = (nav, ic, titulo, sub) => '<button type="button" class="folha-item" data-xp-nav="' + nav + '">' +
      '<span class="folha-icone">' + xpIcone(ic) + '</span><span>' + titulo + '<small>' + sub + '</small></span>' + xpIcone('seta', 'seta') + '</button>';
    caixa.insertAdjacentHTML('beforeend',
      item('curiosidades', 'caixa', 'Caixa de Curiosidades', 'Guarda texto, link, print, documento ou áudio pra entender depois') +
      item('memoria-educacional', 'memoria', 'Memória educacional', 'O que a AXIA pode lembrar — só com seu consentimento') +
      item('personalizar-inicio', 'ajustes', 'Personalizar início', 'Ordem, seções visíveis e atalhos da tela inicial') +
      item('boas-vindas', 'mao', 'O que te trouxe até aqui', 'Seus motivos, pra adaptar seu início'));
    $$('#modalCaixa [data-xp-nav]').forEach(b => b.onclick = () => xpIrPara(b.dataset.xpNav));
  };
  const xpAfterLoginOriginal = afterLogin;
  afterLogin = async function (d) {
    await xpAfterLoginOriginal(d);
    xpSync.loadedFor = null;
    xpPull();
  };
  const xpSairOriginal = sairDaConta;
  sairDaConta = async function () {
    clearTimeout(xpSync.timer);
    xpSync.loadedFor = null; xpSync.pending = false; xpDerived = null;
    xpSync.status = 'local';
    xpSync.msg = 'Guardado neste aparelho. Entra na conta pra sincronizar.';
    xpUi.draftReasons = null; xpUi.draftNote = null; xpUi.draftDirty = false;
    await xpSairOriginal();
  };
  window.addEventListener('online', () => { if (user) { xpPull(); } else { xpStatusPadrao(); xpAtualizarSyncNaTela(); } });
  window.addEventListener('offline', () => { xpStatusPadrao(); xpAtualizarSyncNaTela(); });

  /* boot: quando a conta aparecer (boot assíncrono), puxa a experiência;
     pendente tenta de novo com calma, sem martelar o servidor. */
  xpStatusPadrao();
  setInterval(() => {
    if (!user) return;
    const chave = user.id || user.email;
    if (xpSync.loadedFor !== chave && !xpSync.pulling) { xpPull(); return; }
    if (xpSync.pending && !xpSync.pushing && navigator.onLine !== false && xpAgora() - xpSync.lastTry > 30000) xpPush();
  }, 1300);

  /* API pública da experiência (testes e outras frentes) */
  window.AXJ_EXPERIENCE = {
    state: () => {
      const copia = JSON.parse(JSON.stringify(xp));
      return { ...copia, experience: JSON.parse(JSON.stringify(xp)), derived: xpDerived ? JSON.parse(JSON.stringify(xpDerived)) : null, syncStatus: xpSync.status };
    },
    sync: xpSync,
    pull: xpPull,
    push: xpPush,
    normalizar: xpNormalizar,
    mesclar: xpMesclar
  };
})();
