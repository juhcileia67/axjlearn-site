'use strict';
/* ============================================================
   AXJLearn — Expansão 2 (frontend reconciliado com o backend
   real de src/social.js; ainda NÃO ligado no app.js)

   Telas: comunidade (grupos público/membros, posts por grupo,
   comentários, denúncia, bloqueio e moderação manter/remover),
   Estúdio de Criação de Cursos (módulos/aulas/referências/
   licença, submit/publish e leitura de publicados), Laboratório
   (attempts), Objetivos (goals/steps), Nível (diagnóstico de
   conhecimento prévio) e Professor (classes/assignments/
   submissions/feedback). Mais: conversa que vira aprendizagem
   (settings/analyze/transform/artifacts).

   O que o backend NÃO tem — e esta tela não promete:
   - privacidade de perfil, convites/menções, nome completo;
   - faixa etária/menor de idade (o servidor não recebe idade;
     a proteção é igual pra todo mundo: só o nome de exibição
     aparece, e-mail/telefone em texto público é recusado);
   - fixar post, aprovação prévia de publicação, mural geral
     (post é sempre dentro de um grupo), mensagem privada;
   - progresso oficial de curso da comunidade (a marca de
     "lida" na leitura é só neste aparelho, rotulada assim);
   - evidência do laboratório compartilhada (attempt é pessoal);
   - relatório de nível compartilhado, caminho montado por IA,
     metas/check-ins separados (meta e evidência vivem na etapa).
   Sem ranking. Sem pagamento em nada.

   INTEGRAÇÃO (depois, no app.js/index.html — não feito aqui):
   1) <link rel="stylesheet" href="/expansao2.css?v=...">
   2) <script defer src="/expansao2.js?v=..."></script> DEPOIS de
      app.js (usa esc/icone/pageHead/vazioHtml/toast/go/render/
      footer/modal globais quando existem; sem eles, usa reserva).
   3) Object.assign(views, window.AXJ_EXPANSAO2.views);
   4) Dentro de bindView(): window.AXJ_EXPANSAO2.bind(view);
   5) No menu "Mais" (abrirMais): acrescentar menuItems (o item
      comunidade substitui o antigo, não duplica).
   6) Sugestão de conversa: depois de uma mensagem da pessoa no
      chat/bolha, chamar
      AXJ_EXPANSAO2.montarSugestaoConversa(elemento, texto)
      — ela mesma decide se aparece (settings do servidor).

   CONTRATO REAL (src/social.js, conta logada, erro {erro}):
     GET    /api/social            {social:{displayName,
       chosenDisplayName,blocks:[{userId,author,createdAt}],lab,
       labSummary,goals,prior,conversationSettings,artifacts},
       counts,limits}
     GET|PUT /api/social/profile   {displayName}
     POST   /api/social/blocks {userId} · DELETE .../blocks/:userId
     GET    /api/social/groups?q=&mine=1&limit=  {groups:[{id,
       name,description,topic,privacy:'publico|membros',status,
       owner,moderators,memberCount,members?(só membro),
       isMember,isModerator,isOwner}]}
     POST   /api/social/groups {name,description,topic,privacy}
     PUT|DELETE /api/social/groups/:id
     POST   /api/social/groups/:id/join|leave
     POST   /api/social/groups/:id/moderators {userId,action}
     DELETE /api/social/groups/:id/members/:userId
     GET|POST /api/social/groups/:id/posts {title,body,tags[]}
       -> post {id,groupId,title,body,tags,author,status,
          commentCount,mine,canModerate,editedAt}
     PUT|DELETE /api/social/posts/:id
     GET|POST /api/social/posts/:id/comments {body}
     PUT|DELETE /api/social/comments/:id
     POST   /api/social/reports {targetType:'post|comment|
       group|course',targetId,reason,details}
       reason: spam|assedio|conteudo-inadequado|desinformacao|
       privacidade|outro
     GET    /api/social/moderation/reports {reports:[{id,
       targetType,targetId,group,reason,details,reporter,
       targetAuthor,targetStatus,targetTitle,targetExcerpt,
       distinctReporters,canKeep,canRemove}]}
     POST   /api/social/moderation/reports/:id
       {action:'manter|remover'}
     GET|POST /api/social/studio/courses {title,description,
       area,level:'comecando|intermediario|avancado|todos',
       license,references:[{title,author,origin,url,license,
       usage}],modules:[{title,description,lessons:[{title,
       objective,body,example,minutes,exercises:[{type:
       'multipla-escolha|aberta',prompt,options,answerIndex,
       acceptedCriteria,hint,explanation}]}]}]}
       status: rascunho|em-revisao|reprovado|publicado|oculto;
       editar (PUT) volta pra rascunho e despublica.
     POST   /api/social/studio/courses/:id/submit -> {course,
       review:{approved,checks:[{label,passed,detail}],errors}}
     POST   /api/social/studio/courses/:id/publish (só aprovado)
     GET    /api/social/studio/published?q= {courses:[resumo com
       modules[].lessons[] só metadados]}
     GET    /api/social/studio/published/:id/lessons/:lessonId
       {lesson:{body,example,exercises sem gabarito,references}}
     GET|POST /api/social/classes -> {teaching,enrolled} /
       {name,subject,description} -> {class:{code,memberCount,
       members?(só professor),assignments}}
     POST   /api/social/classes/join {code}
     GET|PUT|DELETE /api/social/classes/:id {name,description,
       subject,status:'ativa|encerrada'}
     POST   /api/social/classes/:id/leave|code
     DELETE /api/social/classes/:id/members/:userId
     POST   /api/social/classes/:id/assignments {title,
       instructions,dueAt,maxScore}
     PUT|DELETE /api/social/classes/:id/assignments/:aid
     GET|POST /api/social/classes/:id/assignments/:aid/
       submissions {text,link} -> submission {student,text,link,
       status,late,submittedAt,feedback,grade}
     PUT    /api/social/classes/:id/submissions/:sid/feedback
       {feedback,grade}
     GET|POST /api/social/lab/attempts {area,tool,title,input,
       result,evidence,reflection,score,durationSeconds}
       -> {attempts,summary:{areas,totalAttempts,note}}
     DELETE /api/social/lab/attempts/:id
     GET|POST /api/social/goals {title,description,deadline,
       steps} -> goal {steps:[{title,description,meta,
       targetDate,validation:{type,description},status:
       'pendente|em-progresso|concluida|bloqueada',evidence}],
       progress:{total,done,percent,status}}
     PUT    /api/social/goals/reorder {goalIds}
     PUT|DELETE /api/social/goals/:id
     POST   /api/social/goals/:id/steps · PUT|DELETE .../steps/:sid
     POST   /api/social/goals/:id/reorder {stepIds}
     GET    /api/social/prior {prior:{attempts,credits,note}}
     POST   /api/social/prior/diagnostic/start {query,
       maxLessons} -> {diagnostic:{id,courseTitle,questions:
       [{exerciseId,lessonTitle,type:'multipla|texto',prompt,
       options,points}]}}
     POST   /api/social/prior/diagnostic/:id/answers
       {answers:{exerciseId:indiceOuTexto}} -> {report:{score,
       lessons,strengths,review,credit,method}}
     DELETE /api/social/prior/diagnostic/:id
     GET|PUT /api/social/conversation/settings
       {suggestionsEnabled,discreet}
     POST   /api/social/conversation/analyze {messages:[{role,
       content}]} -> {enabled,analysis:{themes,phrases,
       questions,keySentences,suggestedTypes,method},suggestion}
     POST   /api/social/conversation/transform {messages,type:
       'resumo|material|mapa|curiosidades|aula|minicurso|curso|
       trilha|projeto',title?} -> {artifact,analysis}
     GET    /api/social/artifacts · GET|DELETE .../artifacts/:id
   ============================================================ */
(function () {
  if (window.__AXJ_EXPANSAO2__) return;
  window.__AXJ_EXPANSAO2__ = true;

  /* ---------- globais do app.js (com reserva, sem quebrar sozinho) ---------- */
  function globalX(nome) {
    if (nome === 'view') return window.__AXJ_VIEW__ ? window.__AXJ_VIEW__() : undefined;
    return window[nome];
  }
  const fnGlobal = nome => { const f = globalX(nome); return typeof f === 'function' ? f : null; };
  const esc = fnGlobal('esc') || (s => String(s == null ? '' : s)
    .replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const icone = fnGlobal('icone') || (() => '');
  const pageHead = fnGlobal('pageHead') || ((selo, titulo, sub) =>
    '<header class="pagina-cabeca"><span class="eyebrow"><i></i> ' + selo + '</span><h1>' + titulo + '</h1><p>' + sub + '</p></header>');
  const vazioHtml = fnGlobal('vazioHtml') || ((ic, titulo, texto, botao) =>
    '<div class="vazio"><h3>' + titulo + '</h3><p>' + texto + '</p>' + (botao || '') + '</div>');
  const footer = fnGlobal('footer') || (() => '');
  const toast = fnGlobal('toast') || (msg => { const el = document.getElementById('toast'); if (el) { el.textContent = msg; el.hidden = false; } });
  function goX(v, p) { const g = fnGlobal('go'); if (g) g(v, p); }
  function atualizar(viewNome) {
    const render = fnGlobal('render');
    if (!render) return;
    const atual = globalX('view');
    if (atual === viewNome || atual === undefined) render();
  }
  function abrirModal(html) {
    const m = fnGlobal('modal');
    if (m) { m(html); return true; }
    return false;
  }
  function fecharModal() { const f = fnGlobal('closeModal') || window.closeModal; if (f) f(); }

  /* ---------- utilidades ---------- */
  const lista = v => Array.isArray(v) ? v : [];
  const txt = v => String(v == null ? '' : v).trim();
  const idDe = o => (o && (o.id != null ? o.id : o._id)) || '';
  const enc = v => encodeURIComponent(String(v == null ? '' : v));
  const dataFmt = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
  const dataHoraFmt = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const dataInputFmt = ts => {
    if (!ts) return '';
    const d = new Date(ts);
    return isNaN(d) ? '' : d.toISOString().slice(0, 10);
  };
  const paragrafos = s => txt(s).split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  const iniciais = nome => txt(nome).split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
  const pct = (feito, total) => total > 0 ? Math.round(feito / total * 100) : 0;
  const $x = s => document.querySelector(s);
  const $$x = s => [...document.querySelectorAll(s)];
  const linhasDe = v => txt(v).split('\n').map(s => s.trim()).filter(Boolean);
  function autorDe(o) {
    const a = (o && o.author) || (o && o.owner) || (o && o.teacher) || (o && o.student) || {};
    return {
      id: a.id || (o && o.authorId) || '',
      name: a.displayName || a.name || 'Alguém da comunidade'
    };
  }
  function autorHtml(o, extra) {
    const a = autorDe(o);
    return '<span class="x2-autor"><span class="x2-avatar" aria-hidden="true">' + esc(iniciais(a.name)) + '</span>' +
      '<span><strong>' + esc(a.name) + '</strong>' +
      (extra ? '<small>' + esc(extra) + '</small>' : '') + '</span></span>';
  }
  function barraHtml(percent, rotulo) {
    const p = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    return '<div class="x2-barra" role="progressbar" aria-valuenow="' + p + '" aria-valuemin="0" aria-valuemax="100"' +
      (rotulo ? ' aria-label="' + esc(rotulo) + '"' : '') + '><i style="width:' + p + '%"></i></div>';
  }
  const ROTULOS_PRIVACIDADE_GRUPO = {
    publico: 'Público — qualquer conta logada lê; só membro posta',
    membros: 'Só membros — quem não é membro nem vê o grupo'
  };
  const seloPrivacidadeGrupo = v =>
    '<span class="selo x2-selo-vis">' + esc(v === 'membros' ? 'só membros' : 'público') + '</span>';

  /* ---------- API: fetch same-origin, erro honesto ---------- */
  async function x2Api(path, opts) {
    const o = opts || {};
    let r;
    try {
      r = await fetch(path, {
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...(o.headers || {}) },
        method: o.method || 'GET',
        body: o.body
      });
    } catch (e) {
      const err = new Error(navigator.onLine === false
        ? 'Você está offline. Nada foi enviado — tenta de novo quando a internet voltar.'
        : 'Não consegui falar com o servidor. Nada foi salvo; tenta de novo em instantes.');
      err.status = 0;
      throw err;
    }
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const doServidor = txt(data.erro || data.error || data.message);
      const padrao = r.status === 401 ? 'Entra na sua conta pra usar esta parte.'
        : r.status === 403 ? 'Sua conta não tem permissão pra isso.'
        : r.status === 404 ? 'Não encontrei isso no servidor (pode ter sido removido ou ser só de membros).'
        : r.status === 429 ? 'Muitas tentativas seguidas. Espera um pouquinho e tenta de novo.'
        : 'Algo deu errado no servidor. Nada foi salvo; tenta de novo.';
      const err = new Error(doServidor || padrao);
      err.status = r.status;
      err.data = data;
      throw err;
    }
    return data;
  }
  const post = (path, corpo) => x2Api(path, { method: 'POST', body: JSON.stringify(corpo || {}) });
  const put = (path, corpo) => x2Api(path, { method: 'PUT', body: JSON.stringify(corpo || {}) });
  const del = path => x2Api(path, { method: 'DELETE' });

  /* ---------- estado dos recursos (carregando/erro/ok, sem inventar) ---------- */
  const recurso = () => ({ status: 'idle', data: null, erro: '', statusHttp: 0 });
  const S = {
    me: recurso(), groups: recurso(), posts: recurso(), modReports: recurso(),
    studioMine: recurso(), studioPub: recurso(), labAttempts: recurso(),
    goals: recurso(), prior: recurso(), classes: recurso(),
    convSettings: recurso(), artifacts: recurso()
  };
  const ROTAS = {
    me: '/api/social',
    groups: () => '/api/social/groups?limit=100&q=' + enc(U.groupQuery),
    posts: () => '/api/social/groups/' + enc(U.postGroup) + '/posts?limit=100',
    modReports: '/api/social/moderation/reports',
    studioMine: '/api/social/studio/courses',
    studioPub: () => '/api/social/studio/published?limit=100&q=' + enc(U.pubQuery),
    labAttempts: '/api/social/lab/attempts?limit=100',
    goals: '/api/social/goals',
    prior: '/api/social/prior',
    classes: '/api/social/classes',
    convSettings: '/api/social/conversation/settings',
    artifacts: '/api/social/artifacts?limit=100'
  };
  async function carregar(chave, viewNome, forcar) {
    const r = S[chave];
    /* erro não tenta de novo sozinho a cada render (loop no servidor):
       só o botão "Tentar de novo" força uma nova chamada. */
    if (r.status === 'loading' || ((r.status === 'ok' || r.status === 'erro') && !forcar)) return r;
    r.status = 'loading'; r.erro = '';
    try {
      const rota = typeof ROTAS[chave] === 'function' ? ROTAS[chave]() : ROTAS[chave];
      r.data = await x2Api(rota);
      r.status = 'ok'; r.statusHttp = 200;
    } catch (e) {
      r.status = 'erro'; r.erro = e.message; r.statusHttp = e.status || 0; r.data = null;
    }
    if (viewNome) atualizar(viewNome);
    return r;
  }
  function estadoHtml(chave, textoCarregando) {
    const r = S[chave];
    if (r.status === 'loading' || r.status === 'idle')
      return '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">' + esc(textoCarregando || 'Carregando…') + '</p></section>';
    if (r.status === 'erro')
      return '<div class="aviso erro" role="alert"><strong>Não consegui abrir.</strong> ' + esc(r.erro) +
        '<div class="acoes"><button type="button" class="btn secundario" data-x2-retry="' + chave + '">Tentar de novo</button></div></div>';
    return '';
  }
  const pronto = chave => S[chave].status === 'ok' && S[chave].data;
  async function acao(btn, fn, msgOk) {
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    try {
      const r = await fn();
      if (msgOk) toast(typeof msgOk === 'function' ? msgOk(r) : msgOk);
      return r;
    } catch (e) {
      toast(e.message);
      return null;
    } finally {
      if (btn && document.contains(btn)) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
    }
  }

  /* ---------- estado da tela ---------- */
  const U = {
    comTab: 'grupos', groupQuery: '', groupFilter: '', postGroup: '',
    openPost: null, comments: {},
    estudioTab: 'meus', pubQuery: '', cursoEditId: null, cursoDetalhe: null,
    cursoDetalheErro: '', leitura: null, leituraErro: '', aulaIdx: 0,
    aulaLida: null, aulaLidaErro: '', aulaCarregando: false,
    labTool: 'codigo', labDraft: {}, labSaida: {},
    objetivoSel: null,
    nivelDiag: null, nivelReport: null, nivelErro: '',
    profTab: 'professor', turmaSel: null, turmaDetalhe: null, turmaErro: '',
    entregas: {}, alunoTurmaSel: null, alunoDetalhe: null, alunoErro: '',
    conversaAnalise: null, conversaErro: '', artefatoSel: null, artefatoErro: ''
  };
  try { U.labDraft = JSON.parse(localStorage.getItem('axjlearn-x2-lab-rascunho') || '{}') || {}; } catch (e) { U.labDraft = {}; }
  function salvarRascunhoLab() {
    try { localStorage.setItem('axjlearn-x2-lab-rascunho', JSON.stringify(U.labDraft)); } catch (e) {}
  }
  /* marca de leitura de curso da comunidade: SÓ neste aparelho,
     não é progresso oficial nem certificado (o servidor não
     guarda progresso de curso publicado). */
  const CHAVE_LEITURA_LOCAL = 'axjlearn-x2-leitura-local';
  function leituraLocal() {
    try { return JSON.parse(localStorage.getItem(CHAVE_LEITURA_LOCAL) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function aulasLidasLocais(cursoId) {
    return lista(leituraLocal()[cursoId]).map(String);
  }
  function alternarAulaLidaLocal(cursoId, aulaId) {
    const tudo = leituraLocal();
    const ids = lista(tudo[cursoId]).map(String);
    tudo[cursoId] = ids.includes(String(aulaId))
      ? ids.filter(x => x !== String(aulaId))
      : [...ids, String(aulaId)];
    try { localStorage.setItem(CHAVE_LEITURA_LOCAL, JSON.stringify(tudo)); } catch (e) {}
    return tudo[cursoId];
  }

  function tabsHtml(viewNome, atual, abas) {
    return '<div class="filtros x2-abas" role="tablist" aria-label="Partes desta tela">' +
      abas.map(([id, rotulo]) =>
        '<button type="button" role="tab" aria-selected="' + (atual === id) + '" data-x2-tab="' + viewNome + ':' + id + '"' +
        (atual === id ? ' class="ativo"' : '') + '>' + esc(rotulo) + '</button>').join('') + '</div>';
  }
  function raiz(viewNome, conteudo) {
    return '<div class="x2" data-x2-root="' + viewNome + '">' + conteudo + footer() + '</div>';
  }
  const socialMe = () => (pronto('me') && S.me.data.social) || null;
  function avisoSegurancaHtml() {
    /* sem dado de idade no servidor: a proteção é a mesma pra
       todo mundo, e a tela não finge saber quem é menor. */
    return '<div class="aviso info" role="note"><strong>Pra sua segurança:</strong> aqui só aparece seu nome de exibição — ' +
      'e-mail e telefone nunca aparecem, e o servidor recusa e-mail/telefone em texto que outras pessoas leem. ' +
      'Não existe mensagem privada nesta área. Nunca compartilhe endereço, escola, telefone ou rotina, nem em grupo só de membros.</div>';
  }

  /* ---------- denúncia / bloqueio / confirmação (modal do app) ---------- */
  let confirmarCallback = null;
  function confirmar(titulo, texto, rotuloBotao, fn) {
    confirmarCallback = fn;
    if (!abrirModal('<h2 style="margin-top:0">' + esc(titulo) + '</h2><p class="sub">' + esc(texto) + '</p>' +
      '<div class="acoes"><button type="button" class="btn" id="x2ConfirmarSim">' + esc(rotuloBotao) + '</button>' +
      '<button type="button" class="btn secundario" id="x2ConfirmarNao">Voltar</button></div>')) {
      if (window.confirm(titulo + '\n' + texto)) fn();
      return;
    }
    const sim = $x('#x2ConfirmarSim'), nao = $x('#x2ConfirmarNao');
    if (nao) nao.onclick = fecharModal;
    if (sim) sim.onclick = async () => { fecharModal(); if (confirmarCallback) await confirmarCallback(); };
  }
  /* motivos exatamente como o backend aceita */
  const MOTIVOS_DENUNCIA = [
    ['assedio', 'Assédio ou conversa inadequada'],
    ['conteudo-inadequado', 'Conteúdo inadequado pra comunidade'],
    ['privacidade', 'Expôs dados pessoais (endereço, telefone, escola…)'],
    ['spam', 'Spam, golpe ou venda disfarçada'],
    ['desinformacao', 'Informação errada que pode prejudicar'],
    ['outro', 'Outro motivo']
  ];
  const rotuloMotivo = v =>
    (MOTIVOS_DENUNCIA.find(m => m[0] === v) || [null, v || 'Denúncia'])[1];
  function abrirDenuncia(targetType, targetId, rotulo) {
    if (!abrirModal('<h2 style="margin-top:0">Denunciar ' + esc(rotulo) + '</h2>' +
      '<p class="sub">A denúncia vai pra fila da moderação do grupo (ou da autoria, se for curso), sem mostrar seu nome pra quem foi denunciado. ' +
      'Com 3 denunciantes diferentes, o conteúdo fica oculto até a moderação decidir manter ou remover.</p>' +
      '<form id="x2DenunciaForm"><label for="x2DenunciaMotivo">Motivo</label>' +
      '<select id="x2DenunciaMotivo" required>' +
      MOTIVOS_DENUNCIA.map(([v, l]) => '<option value="' + v + '">' + esc(l) + '</option>').join('') + '</select>' +
      '<label for="x2DenunciaDetalhes">Quer contar mais? (opcional)</label>' +
      '<textarea id="x2DenunciaDetalhes" rows="3" maxlength="1000" placeholder="Conta o que aconteceu, sem repetir dados pessoais"></textarea>' +
      '<div class="acoes"><button type="submit" class="btn">Enviar denúncia</button>' +
      '<button type="button" class="btn secundario" id="x2DenunciaCancelar">Cancelar</button></div></form>')) {
      toast('Não consegui abrir a denúncia agora.');
      return;
    }
    $x('#x2DenunciaCancelar').onclick = fecharModal;
    $x('#x2DenunciaForm').onsubmit = async e => {
      e.preventDefault();
      const btn = e.target.querySelector('[type="submit"]');
      const r = await acao(btn, () => post('/api/social/reports', {
        targetType, targetId,
        reason: $x('#x2DenunciaMotivo').value,
        details: txt($x('#x2DenunciaDetalhes').value)
      }), res => res && res.hidden
        ? 'Denúncia enviada — o conteúdo ficou oculto até a moderação revisar.'
        : 'Denúncia enviada. Obrigada por cuidar da comunidade.');
      if (r) fecharModal();
    };
  }
  function confirmarBloqueio(userId, nome, viewNome) {
    confirmar('Bloquear ' + (nome || 'esta pessoa') + '?',
      'O bloqueio é sem aviso: vocês deixam de ver e interagir com o conteúdo um do outro (posts, comentários, grupos, cursos publicados e turmas). Dá pra desfazer em Comunidade › Minha privacidade.',
      'Bloquear', async () => {
        const r = await acao(null, () => post('/api/social/blocks', { userId }), 'Pessoa bloqueada.');
        if (r) {
          await carregar('me', null, true);
          await carregar('groups', null, true);
          if (U.postGroup) await carregar('posts', null, true);
          atualizar(viewNome);
        }
      });
  }

  /* ============================================================
     COMUNIDADE — grupos público/membros, posts por grupo,
     comentários, denúncia, bloqueio e moderação manter/remover
     ============================================================ */
  function grupoAtual() {
    if (pronto('posts') && S.posts.data.group) return S.posts.data.group;
    if (pronto('groups'))
      return lista(S.groups.data.groups).find(g => String(idDe(g)) === String(U.postGroup)) || null;
    return null;
  }
  function grupoCardHtml(g) {
    const souDono = !!g.isOwner, souMod = !!g.isModerator;
    const moderadores = lista(g.moderators).map(m => m.displayName || m.name).filter(Boolean);
    return '<article class="cartao x2-grupo">' +
      '<div class="cartao-topo"><span class="area">' + esc(g.topic || 'Comunidade') + '</span>' + seloPrivacidadeGrupo(g.privacy) +
      (g.status === 'oculto' ? '<span class="selo">oculto pra revisão</span>' : '') + '</div>' +
      '<h3>' + esc(g.name) + '</h3><p>' + esc(g.description || '') + '</p>' +
      '<p class="sub">' + (Number(g.memberCount) || 0).toLocaleString('pt-BR') + ' pessoa(s)' +
      ' · dono(a): ' + esc(autorDe(g).name) +
      (moderadores.length ? ' · moderação: ' + esc(moderadores.join(', ')) : '') +
      (g.isMember ? ' · você está dentro' + (souMod ? ' (' + (souDono ? 'dono(a)' : 'moderação') + ')' : '') : '') + '</p>' +
      '<p class="sub">' + esc(ROTULOS_PRIVACIDADE_GRUPO[g.privacy] || '') + '</p>' +
      (g.isMember && lista(g.members).length
        ? '<details class="x2-detalhes"><summary>Membros (' + lista(g.members).length + ')</summary>' +
          '<ul class="x2-caminho">' + lista(g.members).map(m => {
            const ehDono = g.owner && String(m.id) === String(g.owner.id);
            const ehMod = lista(g.moderators).some(x => String(x.id) === String(m.id));
            return '<li class="x2-passo"><span>' + esc(m.displayName || m.name || 'Membro') +
              (ehDono ? ' <span class="selo">dono(a)</span>' : ehMod ? ' <span class="selo">moderação</span>' : '') + '</span>' +
              '<span class="x2-acoes-miudas">' +
              (souDono && !ehDono
                ? '<button type="button" data-x2-grupo-mod="' + esc(idDe(g)) + ':' + esc(m.id) + ':' + (ehMod ? 'remove' : 'add') + '">' +
                  (ehMod ? 'Tirar da moderação' : 'Tornar moderação') + '</button>' : '') +
              (souMod && !ehDono && (souDono || !ehMod)
                ? '<button type="button" data-x2-grupo-remover-membro="' + esc(idDe(g)) + ':' + esc(m.id) + '">Remover do grupo</button>' : '') +
              '</span></li>';
          }).join('') + '</ul></details>'
        : '') +
      (souMod ? '<details class="x2-detalhes"><summary>Editar grupo</summary>' +
        '<form data-x2-grupo-editar="' + esc(idDe(g)) + '">' +
        '<label for="x2gnome-' + esc(idDe(g)) + '">Nome</label>' +
        '<input type="text" id="x2gnome-' + esc(idDe(g)) + '" maxlength="90" required value="' + esc(g.name) + '">' +
        '<label for="x2gtema-' + esc(idDe(g)) + '">Tema</label>' +
        '<input type="text" id="x2gtema-' + esc(idDe(g)) + '" maxlength="80" value="' + esc(g.topic || '') + '">' +
        '<label for="x2gdesc-' + esc(idDe(g)) + '">Descrição</label>' +
        '<textarea id="x2gdesc-' + esc(idDe(g)) + '" rows="2" maxlength="1200">' + esc(g.description || '') + '</textarea>' +
        '<label for="x2gvis-' + esc(idDe(g)) + '">Privacidade</label>' +
        '<select id="x2gvis-' + esc(idDe(g)) + '"' + (souDono ? '' : ' disabled aria-describedby="x2gvisnota-' + esc(idDe(g)) + '"') + '>' +
        Object.entries(ROTULOS_PRIVACIDADE_GRUPO)
          .map(([v, l]) => '<option value="' + v + '"' + (g.privacy === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
        (souDono ? '' : '<p class="sub" id="x2gvisnota-' + esc(idDe(g)) + '">Só quem é dono(a) muda a privacidade.</p>') +
        '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar grupo</button></div></form></details>' : '') +
      '<div class="acoes">' +
      (g.isMember
        ? '<button type="button" class="btn" data-x2-ver-grupo="' + esc(idDe(g)) + '">Ver publicações</button>' +
          '<button type="button" class="btn secundario" data-x2-sair-grupo="' + esc(idDe(g)) + '">Sair do grupo</button>'
        : '<button type="button" class="btn" data-x2-entrar-grupo="' + esc(idDe(g)) + '">Entrar no grupo</button>' +
          '<button type="button" class="btn secundario" data-x2-ver-grupo="' + esc(idDe(g)) + '">Ler publicações</button>') +
      (!souDono ? '<button type="button" class="btn secundario" data-x2-denunciar="group:' + esc(idDe(g)) + ':este grupo">Denunciar</button>' : '') +
      (souDono ? '<button type="button" class="btn secundario" data-x2-apagar-grupo="' + esc(idDe(g)) + '">Apagar grupo</button>' : '') +
      '</div></article>';
  }
  function comentarioHtml(c) {
    const a = autorDe(c);
    return '<div class="x2-comentario">' + autorHtml(c, dataHoraFmt(c.createdAt) + (c.editedAt ? ' · editado' : '')) +
      (c.status === 'oculto' ? '<p class="sub"><span class="selo">oculto pra revisão</span> ' + esc(c.hiddenReason || '') + '</p>' : '') +
      '<div class="x2-texto">' + paragrafos(c.body) + '</div>' +
      '<div class="x2-acoes-miudas">' +
      (c.mine ? '<button type="button" data-x2-editar-comentario="' + esc(idDe(c)) + '">Editar</button>' : '') +
      (c.mine || c.canModerate ? '<button type="button" data-x2-apagar-comentario="' + esc(idDe(c)) + '">Apagar</button>' : '') +
      (!c.mine ? '<button type="button" data-x2-denunciar="comment:' + esc(idDe(c)) + ':este comentário">Denunciar</button>' : '') +
      (!c.mine && a.id ? '<button type="button" data-x2-bloquear="' + esc(a.id) + '" data-nome="' + esc(a.name) + '">Bloquear</button>' : '') +
      '</div></div>';
  }
  function postHtml(p) {
    const a = autorDe(p);
    const aberto = U.openPost === idDe(p);
    const com = U.comments[idDe(p)];
    const grupo = grupoAtual();
    const souMembro = !!(grupo && grupo.isMember);
    return '<article class="cartao x2-post">' +
      '<div class="cartao-topo">' + autorHtml(p, dataHoraFmt(p.createdAt) + (p.editedAt ? ' · editado' : '')) +
      '<span class="x2-selos">' + (p.status === 'oculto' ? '<span class="selo">oculto pra revisão</span>' : '') +
      lista(p.tags).map(t => '<span class="selo">' + esc(t) + '</span>').join('') + '</span></div>' +
      (grupo ? '<p class="sub">em <strong>' + esc(grupo.name) + '</strong></p>' : '') +
      (p.title ? '<h3>' + esc(p.title) + '</h3>' : '') +
      (p.status === 'oculto' && p.hiddenReason ? '<p class="sub">' + esc(p.hiddenReason) + '</p>' : '') +
      '<div class="x2-texto">' + paragrafos(p.body) + '</div>' +
      '<div class="acoes">' +
      '<button type="button" class="btn secundario pequeno" data-x2-comentarios="' + esc(idDe(p)) + '" aria-expanded="' + aberto + '">' +
      icone('pessoas') + ' Comentários' + (p.commentCount != null ? ' (' + p.commentCount + ')' : '') + '</button>' +
      (p.mine ? '<button type="button" class="btn secundario pequeno" data-x2-editar-post="' + esc(idDe(p)) + '">Editar</button>' : '') +
      (p.mine || p.canModerate ? '<button type="button" class="btn secundario pequeno" data-x2-apagar-post="' + esc(idDe(p)) + '">Apagar</button>' : '') +
      (!p.mine ? '<button type="button" class="btn secundario pequeno" data-x2-denunciar="post:' + esc(idDe(p)) + ':esta publicação">Denunciar</button>' : '') +
      (!p.mine && a.id ? '<button type="button" class="btn secundario pequeno" data-x2-bloquear="' + esc(a.id) + '" data-nome="' + esc(a.name) + '">Bloquear autor(a)</button>' : '') +
      '</div>' +
      (aberto ? '<section class="x2-comentarios" aria-label="Comentários">' +
        (!com || com.status === 'loading' ? '<p class="sub" role="status">Carregando comentários…</p>'
          : com.status === 'erro' ? '<div class="aviso erro" role="alert">' + esc(com.erro) +
            '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-comentarios="' + esc(idDe(p)) + '">Tentar de novo</button></div></div>'
          : (com.items.length ? com.items.map(comentarioHtml).join('')
            : '<p class="sub">Nenhum comentário ainda. Seja a primeira pessoa a responder com carinho.</p>')) +
        (souMembro && p.status === 'publicado'
          ? '<form data-x2-comentar="' + esc(idDe(p)) + '"><label for="x2com-' + esc(idDe(p)) + '">Seu comentário</label>' +
            '<textarea id="x2com-' + esc(idDe(p)) + '" rows="2" maxlength="3000" required placeholder="Responde ajudando, sem vergonha de perguntar de volta"></textarea>' +
            '<div class="acoes"><button type="submit" class="btn pequeno">Comentar</button></div></form>'
          : '<p class="sub">' + (p.status !== 'publicado'
              ? 'Comentários pausados enquanto este post está oculto pra revisão.'
              : 'Só membros comentam. Entra no grupo pra responder.') + '</p>') +
        '</section>' : '') +
      '</article>';
  }
  function comunidadeGruposHtml() {
    if (!pronto('groups')) return estadoHtml('groups', 'Abrindo os grupos…');
    const todos = lista(S.groups.data.groups);
    const grupos = U.groupFilter
      ? todos.filter(g => g.privacy === U.groupFilter)
      : todos;
    const meus = grupos.filter(g => g.isMember);
    return '<form id="x2BuscaGrupo" class="x2-busca-linha" role="search">' +
      '<label class="sr" for="x2GrupoQuery">Buscar grupo</label>' +
      '<input type="search" id="x2GrupoQuery" value="' + esc(U.groupQuery) + '" placeholder="Buscar grupo… ex.: matemática, ENEM, violão">' +
      '<label class="sr" for="x2GrupoFiltro">Privacidade</label>' +
      '<select id="x2GrupoFiltro">' +
      [['', 'Toda privacidade'], ['publico', 'Públicos'], ['membros', 'Só membros (os seus)']]
        .map(([v, l]) => '<option value="' + v + '"' + (U.groupFilter === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>' +
      '<button type="submit" class="btn secundario">Buscar</button></form>' +
      '<p class="sub">Grupo <strong>público</strong>: qualquer conta logada lê, só membro posta e comenta. ' +
      'Grupo <strong>só membros</strong>: quem não é membro nem vê o grupo na lista — entra pelo identificador que alguém do grupo te passar, aqui embaixo.</p>' +
      (meus.length ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seus grupos</span>' +
        '<h2>Onde você já está</h2></div></div><div class="grade">' + meus.map(grupoCardHtml).join('') + '</div></section>' : '') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Descobrir</span>' +
      '<h2>Grupos pra aprender junto</h2></div></div>' +
      (grupos.length ? '<div class="grade">' + grupos.map(grupoCardHtml).join('') + '</div>'
        : vazioHtml('pessoas', 'Nenhum grupo com esse nome ainda', 'Cria o primeiro aqui embaixo — pode ser pequenininho, com duas pessoas já é comunidade.')) +
      '</section>' +
      '<section class="x2-painel"><span class="eyebrow"><i></i> Entrar por convite</span>' +
      '<h2>Te passaram o identificador de um grupo?</h2>' +
      '<p class="sub">É assim que se entra num grupo só de membros: cola o identificador que alguém do grupo te passou.</p>' +
      '<form id="x2EntrarGrupoId" class="x2-busca-linha">' +
      '<label class="sr" for="x2GrupoIdConvite">Identificador do grupo</label>' +
      '<input type="text" id="x2GrupoIdConvite" maxlength="100" required placeholder="Identificador do grupo" autocomplete="off">' +
      '<button type="submit" class="btn secundario">Entrar</button></form></section>' +
      '<section class="secao x2-painel"><span class="eyebrow"><i></i> Criar grupo</span>' +
      '<h2>Um cantinho pro seu assunto</h2>' +
      '<form id="x2NovoGrupo">' +
      '<label for="x2GrupoNome">Nome do grupo</label><input type="text" id="x2GrupoNome" maxlength="90" required placeholder="Ex.: Matemática sem medo">' +
      '<label for="x2GrupoTema">Tema</label><input type="text" id="x2GrupoTema" maxlength="80" placeholder="Ex.: Matemática, Música, Vida real">' +
      '<label for="x2GrupoDesc">Pra que serve</label><textarea id="x2GrupoDesc" rows="2" maxlength="1200" placeholder="Quem pode vir, o que vocês fazem juntos… Sem e-mail nem telefone."></textarea>' +
      '<label for="x2GrupoVis">Privacidade</label><select id="x2GrupoVis">' +
      Object.entries(ROTULOS_PRIVACIDADE_GRUPO)
        .map(([v, l]) => '<option value="' + v + '">' + esc(l) + '</option>').join('') + '</select>' +
      '<div class="acoes"><button type="submit" class="btn">' + icone('mais') + ' Criar grupo</button></div></form></section>';
  }
  function comunidadeMuralHtml() {
    if (!pronto('groups')) return estadoHtml('groups', 'Abrindo seus grupos…');
    const grupos = lista(S.groups.data.groups);
    const meus = grupos.filter(g => g.isMember);
    const grupo = grupoAtual();
    if (!grupo) {
      return vazioHtml('pessoas', 'Escolhe um grupo pra ver as publicações',
        'Aqui não tem mural geral: toda publicação mora dentro de um grupo. Entra num grupo público ou cria o seu na aba Grupos.',
        '<button type="button" class="btn" data-x2-tab="comunidade:grupos">Ver grupos</button>');
    }
    let corpo = '';
    if (!pronto('posts')) corpo = estadoHtml('posts', 'Abrindo as publicações…');
    else {
      const posts = lista(S.posts.data.posts);
      corpo = posts.length ? '<div class="x2-lista-posts">' + posts.map(postHtml).join('') + '</div>'
        : vazioHtml('pessoas', 'Nenhuma publicação aqui ainda', 'Publica uma dúvida ou uma vitória — pode ser pequenininha, ela conta.');
    }
    return '<form id="x2FiltroMural" class="x2-busca-linha"><label for="x2MuralGrupo">Publicações de</label>' +
      '<select id="x2MuralGrupo">' +
      grupos.map(g => '<option value="' + esc(idDe(g)) + '"' + (U.postGroup === String(idDe(g)) ? ' selected' : '') + '>' +
        esc(g.name) + (g.isMember ? '' : ' (só leitura)') + '</option>').join('') +
      '</select><button type="submit" class="btn secundario">Ver</button></form>' +
      (grupo.isMember
        ? '<section class="x2-painel"><span class="eyebrow"><i></i> Publicar em ' + esc(grupo.name) + '</span>' +
          '<h2>Dúvida, vitória ou descoberta</h2>' +
          '<form id="x2NovoPost">' +
          '<label for="x2PostTitulo">Título (opcional)</label><input type="text" id="x2PostTitulo" maxlength="160" placeholder="Ex.: Travei em frações, alguém me ajuda?">' +
          '<label for="x2PostTexto">Sua publicação</label>' +
          '<textarea id="x2PostTexto" rows="4" maxlength="6000" required placeholder="Conta do seu jeito. Sem endereço, telefone, escola ou rotina — e-mail e telefone são recusados pelo servidor."></textarea>' +
          '<label for="x2PostTags">Etiquetas (opcional, separadas por vírgula)</label>' +
          '<input type="text" id="x2PostTags" maxlength="200" placeholder="Ex.: frações, dúvida">' +
          '<div class="acoes"><button type="submit" class="btn">' + icone('enviar') + ' Publicar no grupo</button></div></form></section>'
        : '<div class="aviso info" role="note">Você está lendo <strong>' + esc(grupo.name) + '</strong> como visita: ' +
          'grupo público qualquer conta logada lê, mas só membro posta e comenta.' +
          '<div class="acoes"><button type="button" class="btn" data-x2-entrar-grupo="' + esc(idDe(grupo)) + '">Entrar no grupo</button></div></div>') +
      corpo;
  }
  function comunidadePrivacidadeHtml() {
    if (!pronto('me')) return estadoHtml('me', 'Abrindo sua privacidade…');
    const s = socialMe() || {};
    const bloqueados = lista(s.blocks);
    const settings = (pronto('convSettings') && S.convSettings.data.settings) || s.conversationSettings || {};
    return '<section class="x2-painel"><span class="eyebrow"><i></i> Como você aparece</span>' +
      '<h2>Só o nome de exibição aparece</h2>' +
      '<p class="sub">Na comunidade você aparece como <strong>' + esc(s.displayName || 'você') + '</strong>. ' +
      'É o único dado pessoal que outras pessoas veem: e-mail e telefone nunca aparecem, e texto público com e-mail/telefone é recusado pelo servidor. ' +
      'Não existe mensagem privada nesta área, nem visibilidade de perfil pra configurar — o que existe é o nome de exibição, os bloqueios e a sugestão de conversa aqui embaixo.</p>' +
      '<form id="x2NomeExibicaoForm">' +
      '<label for="x2NomeExibicao">Nome de exibição</label>' +
      '<input type="text" id="x2NomeExibicao" maxlength="40" value="' + esc(s.chosenDisplayName || '') + '" ' +
      'placeholder="Ex.: Ju do violão (vazio usa seu primeiro nome)">' +
      '<div class="acoes"><button type="submit" class="btn">Salvar nome de exibição</button></div></form>' +
      '<form id="x2ConversaSettingsForm">' +
      '<h3>Sugestão de transformar conversa em aprendizagem</h3>' +
      '<label class="x2-check"><input type="checkbox" id="x2PrivSugestao"' + (settings.suggestionsEnabled !== false ? ' checked' : '') + '> Mostrar a sugestão discreta nas conversas</label>' +
      '<label class="x2-check"><input type="checkbox" id="x2PrivDiscreta"' + (settings.discreet !== false ? ' checked' : '') + '> Sugestão discreta (pequenininha, sem interromper)</label>' +
      '<div class="acoes"><button type="submit" class="btn secundario">Salvar sugestão de conversa</button></div></form></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Bloqueios</span>' +
      '<h2>Pessoas bloqueadas</h2></div></div>' +
      (bloqueados.length ? '<div class="grade">' + bloqueados.map(b =>
        '<article class="cartao"><h3>' + esc((b.author && (b.author.displayName || b.author.name)) || 'Pessoa bloqueada') + '</h3>' +
        '<p>Vocês não veem nem interagem com o conteúdo um do outro — posts, comentários, grupos, cursos publicados e turmas. A pessoa não é avisada.</p>' +
        '<div class="acoes"><button type="button" class="btn secundario" data-x2-desbloquear="' + esc(b.userId) + '">Desbloquear</button></div></article>').join('') + '</div>'
        : vazioHtml('cadeado', 'Ninguém bloqueado', 'Se alguém te incomodar, o botão Bloquear fica em cada publicação e comentário.')) +
      '</section>';
  }
  const ROTULO_TIPO_DENUNCIA = { post: 'publicação', comment: 'comentário', group: 'grupo', course: 'curso' };
  function comunidadeModeracaoHtml() {
    if (!pronto('modReports')) return estadoHtml('modReports', 'Abrindo denúncias…');
    const reps = lista(S.modReports.data.reports);
    return '<p class="sub">Esta fila só mostra denúncias dos grupos que você modera (e do seu curso, se você publicou um). ' +
      'Se você não modera nada, ela fica vazia — denunciar continua valendo pelo botão Denunciar em cada conteúdo. ' +
      'A decisão é <strong>manter</strong> ou <strong>remover</strong>; quem escreveu não mantém o próprio conteúdo denunciado.</p>' +
      (reps.length ? '<div class="x2-lista-posts">' + reps.map(r =>
        '<article class="cartao"><div class="cartao-topo"><span class="area">' +
        esc(ROTULO_TIPO_DENUNCIA[r.targetType] || r.targetType || 'conteúdo') +
        (r.group ? ' · ' + esc(r.group.name) : '') + '</span>' +
        '<span class="selo">' + esc(r.targetStatus || '') + '</span></div>' +
        '<h3>' + esc(rotuloMotivo(r.reason)) + '</h3>' +
        (r.targetTitle ? '<p><strong>' + esc(r.targetTitle) + '</strong></p>' : '') +
        (r.targetExcerpt ? '<blockquote class="x2-citacao">' + esc(r.targetExcerpt) + '</blockquote>' : '') +
        (r.details ? '<p>' + esc(r.details) + '</p>' : '') +
        '<p class="sub">Denunciado em ' + dataHoraFmt(r.createdAt) +
        ' · ' + (Number(r.distinctReporters) || 1) + ' denunciante(s) diferente(s)' +
        (r.targetAuthor ? ' · autoria: ' + esc(r.targetAuthor.displayName || r.targetAuthor.name || '') : '') +
        ' · quem denunciou não aparece pra quem foi denunciado</p>' +
        '<div class="acoes">' +
        (r.canKeep
          ? '<button type="button" class="btn" data-x2-moderar="' + esc(idDe(r)) + ':manter">Manter conteúdo</button>'
          : '<span class="sub">Manter não está disponível aqui: ' +
            (r.targetType === 'course'
              ? 'autoria de curso não descarta denúncia do próprio curso — edita e reenvia pra revisão, ou remove.'
              : 'quem escreveu não decide manter o próprio conteúdo; outro moderador decide, ou você remove.') + '</span>') +
        (r.canRemove
          ? '<button type="button" class="btn secundario" data-x2-moderar="' + esc(idDe(r)) + ':remover">Remover conteúdo</button>' : '') +
        '</div></article>').join('') + '</div>'
        : vazioHtml('check', 'Nenhuma denúncia na sua fila', 'Ou a comunidade está tranquila, ou você não modera nenhum grupo com denúncia aberta.'));
  }
  function viewComunidade() {
    carregar('me', 'comunidade');
    if (U.comTab === 'grupos') carregar('groups', 'comunidade');
    if (U.comTab === 'mural') {
      carregar('groups', 'comunidade');
      if (pronto('groups')) {
        const grupos = lista(S.groups.data.groups);
        if (!grupos.some(g => String(idDe(g)) === String(U.postGroup))) {
          const primeiro = grupos.find(g => g.isMember) || grupos[0];
          U.postGroup = primeiro ? String(idDe(primeiro)) : '';
          S.posts.status = 'idle'; S.posts.data = null;
        }
        if (U.postGroup) carregar('posts', 'comunidade');
      }
    }
    if (U.comTab === 'privacidade') carregar('convSettings', 'comunidade');
    if (U.comTab === 'moderacao') carregar('modReports', 'comunidade');
    const corpo = U.comTab === 'mural' ? comunidadeMuralHtml()
      : U.comTab === 'privacidade' ? comunidadePrivacidadeHtml()
      : U.comTab === 'moderacao' ? comunidadeModeracaoHtml()
      : comunidadeGruposHtml();
    return raiz('comunidade',
      pageHead('Comunidades · pessoas de verdade', 'Aprender <em>junto</em>',
        'Grupos com outras pessoas aprendendo: pergunta sem vergonha, comemora vitória pequenininha e cuida de quem está do lado. Sem ranking, sem mensagem privada.') +
      avisoSegurancaHtml() +
      tabsHtml('comunidade', U.comTab, [['grupos', 'Grupos'], ['mural', 'Publicações'], ['privacidade', 'Minha privacidade'], ['moderacao', 'Moderação']]) +
      corpo);
  }
  async function carregarComentarios(postId) {
    U.comments[postId] = { status: 'loading', items: [], erro: '' };
    atualizar('comunidade');
    try {
      const d = await x2Api('/api/social/posts/' + enc(postId) + '/comments?limit=100');
      U.comments[postId] = { status: 'ok', items: lista(d.comments), erro: '' };
    } catch (e) {
      U.comments[postId] = { status: 'erro', items: [], erro: e.message };
    }
    atualizar('comunidade');
  }
  function abrirEditarPost(postId) {
    const p = pronto('posts')
      ? lista(S.posts.data.posts).find(x => String(idDe(x)) === String(postId)) : null;
    if (!p) { toast('Não achei esta publicação pra editar.'); return; }
    if (!abrirModal('<h2 style="margin-top:0">Editar publicação</h2>' +
      '<form id="x2EditarPostForm">' +
      '<label for="x2EditarPostTitulo">Título (opcional)</label>' +
      '<input type="text" id="x2EditarPostTitulo" maxlength="160" value="' + esc(p.title || '') + '">' +
      '<label for="x2EditarPostTexto">Texto</label>' +
      '<textarea id="x2EditarPostTexto" rows="5" maxlength="6000" required>' + esc(p.body || '') + '</textarea>' +
      '<label for="x2EditarPostTags">Etiquetas (separadas por vírgula)</label>' +
      '<input type="text" id="x2EditarPostTags" maxlength="200" value="' + esc(lista(p.tags).join(', ')) + '">' +
      '<div class="acoes"><button type="submit" class="btn">Salvar</button>' +
      '<button type="button" class="btn secundario" id="x2EditarPostCancelar">Cancelar</button></div></form>')) {
      toast('Não consegui abrir o editor agora.');
      return;
    }
    $x('#x2EditarPostCancelar').onclick = fecharModal;
    $x('#x2EditarPostForm').onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () =>
        put('/api/social/posts/' + enc(postId), {
          title: txt($x('#x2EditarPostTitulo').value),
          body: txt($x('#x2EditarPostTexto').value),
          tags: txt($x('#x2EditarPostTags').value).split(',').map(s => s.trim()).filter(Boolean).slice(0, 8)
        }), 'Publicação atualizada.');
      if (r) { fecharModal(); await carregar('posts', 'comunidade', true); }
    };
  }
  function abrirEditarComentario(comentarioId) {
    const com = U.openPost && U.comments[U.openPost];
    const c = com ? lista(com.items).find(x => String(idDe(x)) === String(comentarioId)) : null;
    if (!c) { toast('Não achei este comentário pra editar.'); return; }
    if (!abrirModal('<h2 style="margin-top:0">Editar comentário</h2>' +
      '<form id="x2EditarComentarioForm">' +
      '<label for="x2EditarComentarioTexto">Comentário</label>' +
      '<textarea id="x2EditarComentarioTexto" rows="4" maxlength="3000" required>' + esc(c.body || '') + '</textarea>' +
      '<div class="acoes"><button type="submit" class="btn">Salvar</button>' +
      '<button type="button" class="btn secundario" id="x2EditarComentarioCancelar">Cancelar</button></div></form>')) {
      toast('Não consegui abrir o editor agora.');
      return;
    }
    $x('#x2EditarComentarioCancelar').onclick = fecharModal;
    $x('#x2EditarComentarioForm').onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () =>
        put('/api/social/comments/' + enc(comentarioId), {
          body: txt($x('#x2EditarComentarioTexto').value)
        }), 'Comentário atualizado.');
      if (r) { fecharModal(); if (U.openPost) await carregarComentarios(U.openPost); }
    };
  }
  function bindComunidade() {
    const busca = $x('#x2BuscaGrupo');
    if (busca) busca.onsubmit = async e => {
      e.preventDefault();
      U.groupQuery = txt($x('#x2GrupoQuery').value);
      U.groupFilter = $x('#x2GrupoFiltro').value;
      S.groups.status = 'idle';
      await carregar('groups', 'comunidade', true);
    };
    const novoGrupo = $x('#x2NovoGrupo');
    if (novoGrupo) novoGrupo.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () => post('/api/social/groups', {
        name: txt($x('#x2GrupoNome').value), topic: txt($x('#x2GrupoTema').value),
        description: txt($x('#x2GrupoDesc').value), privacy: $x('#x2GrupoVis').value
      }), 'Grupo criado. Convida quem aprende do seu lado.');
      if (r) await carregar('groups', 'comunidade', true);
    };
    const entrarId = $x('#x2EntrarGrupoId');
    if (entrarId) entrarId.onsubmit = async e => {
      e.preventDefault();
      const id = txt($x('#x2GrupoIdConvite').value);
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/groups/' + enc(id) + '/join'), 'Você entrou no grupo.');
      if (r) await carregar('groups', 'comunidade', true);
    };
    $$x('[data-x2-entrar-grupo]').forEach(b => b.onclick = async () => {
      const r = await acao(b, () => post('/api/social/groups/' + enc(b.dataset.x2EntrarGrupo) + '/join'),
        'Você entrou no grupo.');
      if (r) {
        await carregar('groups', null, true);
        if (U.comTab === 'mural' && U.postGroup) await carregar('posts', null, true);
        atualizar('comunidade');
      }
    });
    $$x('[data-x2-sair-grupo]').forEach(b => b.onclick = () =>
      confirmar('Sair deste grupo?', 'Você deixa de ser membro: num grupo só de membros, ele some da sua lista. Se for público, dá pra entrar de novo depois.', 'Sair do grupo', async () => {
        const r = await acao(null, () => post('/api/social/groups/' + enc(b.dataset.x2SairGrupo) + '/leave'),
          res => (res && res.note) || 'Você saiu do grupo.');
        if (r) await carregar('groups', 'comunidade', true);
      }));
    $$x('[data-x2-ver-grupo]').forEach(b => b.onclick = async () => {
      U.postGroup = b.dataset.x2VerGrupo; U.comTab = 'mural';
      S.posts.status = 'idle'; S.posts.data = null;
      atualizar('comunidade');
      await carregar('posts', 'comunidade', true);
    });
    $$x('[data-x2-apagar-grupo]').forEach(b => b.onclick = () =>
      confirmar('Apagar este grupo?', 'As publicações do grupo somem pra todo mundo. Isso não tem volta.', 'Apagar grupo', async () => {
        const r = await acao(null, () => del('/api/social/groups/' + enc(b.dataset.x2ApagarGrupo)), 'Grupo apagado.');
        if (r) await carregar('groups', 'comunidade', true);
      }));
    $$x('[data-x2-grupo-editar]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2GrupoEditar;
      const corpo = {
        name: txt($x('#x2gnome-' + CSS.escape(id)).value),
        topic: txt($x('#x2gtema-' + CSS.escape(id)).value),
        description: txt($x('#x2gdesc-' + CSS.escape(id)).value)
      };
      const vis = $x('#x2gvis-' + CSS.escape(id));
      if (vis && !vis.disabled) corpo.privacy = vis.value;
      const r = await acao(f.querySelector('[type="submit"]'),
        () => put('/api/social/groups/' + enc(id), corpo), 'Grupo salvo.');
      if (r) await carregar('groups', 'comunidade', true);
    });
    $$x('[data-x2-grupo-mod]').forEach(b => b.onclick = async () => {
      const [grupoId, userId, action] = b.dataset.x2GrupoMod.split(':');
      const r = await acao(b, () => post('/api/social/groups/' + enc(grupoId) + '/moderators',
        { userId, action }), action === 'add' ? 'Agora é moderação do grupo.' : 'Saiu da moderação.');
      if (r) await carregar('groups', 'comunidade', true);
    });
    $$x('[data-x2-grupo-remover-membro]').forEach(b => b.onclick = () => {
      const [grupoId, userId] = b.dataset.x2GrupoRemoverMembro.split(':');
      confirmar('Remover esta pessoa do grupo?', 'Ela perde o acesso de membro. Num grupo público, pode entrar de novo depois.', 'Remover', async () => {
        const r = await acao(null, () =>
          del('/api/social/groups/' + enc(grupoId) + '/members/' + enc(userId)), 'Pessoa removida do grupo.');
        if (r) await carregar('groups', 'comunidade', true);
      });
    });
    const novoPost = $x('#x2NovoPost');
    if (novoPost) novoPost.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/groups/' + enc(U.postGroup) + '/posts', {
          title: txt($x('#x2PostTitulo').value),
          body: txt($x('#x2PostTexto').value),
          tags: txt($x('#x2PostTags').value).split(',').map(s => s.trim()).filter(Boolean).slice(0, 8)
        }), 'Publicado. Que venha resposta boa.');
      if (r) await carregar('posts', 'comunidade', true);
    };
    const filtroMural = $x('#x2FiltroMural');
    if (filtroMural) filtroMural.onsubmit = async e => {
      e.preventDefault();
      U.postGroup = $x('#x2MuralGrupo').value;
      S.posts.status = 'idle'; S.posts.data = null;
      atualizar('comunidade');
      await carregar('posts', 'comunidade', true);
    };
    $$x('[data-x2-comentarios]').forEach(b => b.onclick = () => {
      const id = b.dataset.x2Comentarios;
      if (U.openPost === id && U.comments[id] && U.comments[id].status === 'ok') { U.openPost = null; atualizar('comunidade'); return; }
      U.openPost = id;
      carregarComentarios(id);
    });
    $$x('[data-x2-comentar]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2Comentar;
      const campo = $x('#x2com-' + CSS.escape(id));
      const r = await acao(f.querySelector('[type="submit"]'),
        () => post('/api/social/posts/' + enc(id) + '/comments', { body: txt(campo.value) }), 'Comentário publicado.');
      if (r) { await carregarComentarios(id); await carregar('posts', null, true); atualizar('comunidade'); }
    });
    $$x('[data-x2-editar-post]').forEach(b => b.onclick = () => abrirEditarPost(b.dataset.x2EditarPost));
    $$x('[data-x2-editar-comentario]').forEach(b => b.onclick = () => abrirEditarComentario(b.dataset.x2EditarComentario));
    $$x('[data-x2-apagar-comentario]').forEach(b => b.onclick = () =>
      confirmar('Apagar este comentário?', 'Ele some pra todo mundo.', 'Apagar', async () => {
        const r = await acao(null, () => del('/api/social/comments/' + enc(b.dataset.x2ApagarComentario)), 'Comentário apagado.');
        if (r && U.openPost) await carregarComentarios(U.openPost);
      }));
    $$x('[data-x2-apagar-post]').forEach(b => b.onclick = () =>
      confirmar('Apagar esta publicação?', 'Ela e os comentários somem pra todo mundo.', 'Apagar', async () => {
        const r = await acao(null, () => del('/api/social/posts/' + enc(b.dataset.x2ApagarPost)), 'Publicação apagada.');
        if (r) await carregar('posts', 'comunidade', true);
      }));
    const nomeForm = $x('#x2NomeExibicaoForm');
    if (nomeForm) nomeForm.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => put('/api/social/profile', { displayName: txt($x('#x2NomeExibicao').value) }),
        'Nome de exibição salvo.');
      if (r) await carregar('me', 'comunidade', true);
    };
    const convForm = $x('#x2ConversaSettingsForm');
    if (convForm) convForm.onsubmit = async e => {
      e.preventDefault();
      const r = await definirSugestao($x('#x2PrivSugestao').checked, $x('#x2PrivDiscreta').checked);
      if (r) { toast('Sugestão de conversa salva na sua conta.'); atualizar('comunidade'); }
    };
    $$x('[data-x2-desbloquear]').forEach(b => b.onclick = async () => {
      const r = await acao(b, () => del('/api/social/blocks/' + enc(b.dataset.x2Desbloquear)), 'Pessoa desbloqueada.');
      if (r) { await carregar('me', null, true); atualizar('comunidade'); }
    });
    $$x('[data-x2-moderar]').forEach(b => b.onclick = () => {
      const [id, action] = b.dataset.x2Moderar.split(':');
      confirmar(action === 'manter' ? 'Manter este conteúdo?' : 'Remover este conteúdo?',
        action === 'manter'
          ? 'Ele volta a aparecer (se estava oculto) e as denúncias abertas dele se encerram.'
          : 'Ele some pra todo mundo e as denúncias abertas dele se encerram. Isso não tem volta.',
        action === 'manter' ? 'Manter' : 'Remover', async () => {
          const r = await acao(null, () =>
            post('/api/social/moderation/reports/' + enc(id), { action }), 'Decisão registrada.');
          if (r) await carregar('modReports', 'comunidade', true);
        });
    });
  }

  /* ============================================================
     ESTÚDIO DE CRIAÇÃO DE CURSOS — módulos, aulas, referências,
     licença, revisão automática (submit), publicação e leitura.
     Sempre gratuito. Editar volta pra rascunho e despublica.
     ============================================================ */
  /* valores que a validação do servidor reconhece como licença
     aberta/gratuita (CC, domínio público, conteúdo próprio…) */
  const LICENCAS = [
    'CC BY 4.0 — pode reutilizar dando crédito',
    'CC BY-SA 4.0 — reutilizar dando crédito e compartilhando igual',
    'CC0 — domínio público',
    'Conteúdo próprio de uso gratuito'
  ];
  const NIVEIS_CURSO = {
    comecando: 'Começando', intermediario: 'Intermediário',
    avancado: 'Avançado', todos: 'Todos os níveis'
  };
  const STATUS_CURSO = {
    rascunho: 'Rascunho (só você vê)',
    'em-revisao': 'Revisão aprovou — pronto pra publicar',
    reprovado: 'Revisão reprovou — corrige e envia de novo',
    publicado: 'Publicado na comunidade',
    oculto: 'Oculto após denúncias — edita e reenvia pra revisão'
  };
  /* Anti-meta: curso ensina o ASSUNTO, nunca narra o bastidor de
     quem escreveu (nem da Muse, nem da AXIA, nem do processo).
     É uma pré-conferência local; quem decide é a revisão do
     servidor no submit, critério por critério. */
  const FRASES_META = [
    /como (uma )?ia\b/i, /como modelo de linguagem/i, /nesta etapa (eu|a muse|a axia)/i,
    /passo a passo (do|de) (desenvolvimento|cria[çc][ãa]o (do|deste) curso)/i,
    /prompt\b/i, /a muse (criou|fez|montou|escreveu)/i, /gerado por (ia|intelig[êe]ncia artificial)/i,
    /neste (curso|conte[úu]do) (eu|n[óo]s) (vou|vamos) (criar|montar|desenvolver)/i,
    /instru[çc][õo]es internas/i, /bastidores (da|do) (cria[çc][ãa]o|desenvolvimento)/i
  ];
  const LICENCA_ABERTA_RE = /(cc\s?by|cc0|creative commons|dom[ií]nio p[uú]blico|conte[uú]do pr[oó]prio|uso gratuito|licen[çc]a aberta|mit\b|apache|gpl)/i;
  function aulasDoCurso(curso) {
    return lista(curso && curso.modules).flatMap(m =>
      lista(m.lessons).map(l => ({ modulo: m, aula: l })));
  }
  function analisarCurso(curso) {
    const problemas = [];
    if (!curso) return ['Curso não carregado.'];
    if (txt(curso.title).length < 8) problemas.push('Título claro, com 8 ou mais caracteres (o assunto, não o processo).');
    if (txt(curso.description).length < 80)
      problemas.push('Descrição com 80 ou mais caracteres: pra quem é e o que a pessoa sai sabendo (' + txt(curso.description).length + ' agora).');
    if (!txt(curso.area) || !NIVEIS_CURSO[curso.level]) problemas.push('Área e nível informados.');
    if (!txt(curso.license) || !LICENCA_ABERTA_RE.test(curso.license))
      problemas.push('Licença declarada e aberta/gratuita (CC, domínio público ou conteúdo próprio de uso gratuito).');
    const refs = lista(curso.references);
    if (!refs.length) problemas.push('Pelo menos uma referência completa (título, autor, origem, link, licença e uso).');
    refs.forEach((r, i) => {
      const falta = [];
      if (!txt(r.title)) falta.push('título');
      if (!txt(r.author)) falta.push('autor');
      if (!txt(r.origin)) falta.push('origem');
      if (!/^https?:\/\/[^\s]+$/i.test(txt(r.url))) falta.push('link http/https');
      if (!txt(r.license) || !LICENCA_ABERTA_RE.test(r.license)) falta.push('licença aberta/declarada');
      if (!txt(r.usage)) falta.push('como foi usada');
      if (falta.length) problemas.push('Referência ' + (i + 1) + ': falta ' + falta.join(', ') + '.');
    });
    const modulos = lista(curso.modules);
    const aulas = aulasDoCurso(curso);
    if (modulos.length < 1 || aulas.length < 2)
      problemas.push('Estrutura real: pelo menos 1 módulo e 2 aulas (agora: ' + modulos.length + ' módulo(s), ' + aulas.length + ' aula(s)).');
    modulos.forEach((m, i) => {
      if (!txt(m.title)) problemas.push('Módulo ' + (i + 1) + ': falta título.');
      if (!lista(m.lessons).length) problemas.push('Módulo ' + (i + 1) + ' (“' + (m.title || 'sem título') + '”): nenhuma aula dentro.');
    });
    const corpos = new Set();
    aulas.forEach(({ aula }, i) => {
      const n = 'Aula ' + (i + 1) + (aula.title ? ' (“' + aula.title + '”)' : '');
      if (!txt(aula.title)) problemas.push(n + ': falta título.');
      if (txt(aula.objective).length < 20) problemas.push(n + ': objetivo com 20 ou mais caracteres — o que a pessoa consegue fazer depois dela.');
      if (txt(aula.body).length < 600)
        problemas.push(n + ': conteúdo com ' + txt(aula.body).length + ' de 600 caracteres mínimos. Ensina o assunto aqui dentro, sem empurrar pra outro lugar.');
      if (txt(aula.example).length < 80)
        problemas.push(n + ': exemplo prático do assunto (80 ou mais caracteres no campo de exemplo, ou exemplo claro dentro do texto).');
      if (txt(aula.body) && corpos.has(txt(aula.body))) problemas.push(n + ': texto repetido de outra aula.');
      corpos.add(txt(aula.body));
      const exercicios = lista(aula.exercises);
      if (!exercicios.length) problemas.push(n + ': nenhum exercício.');
      exercicios.forEach((e, j) => {
        const en = n + ', exercício ' + (j + 1);
        if (txt(e.prompt).length < 15) problemas.push(en + ': enunciado com 15 ou mais caracteres.');
        if (e.type === 'aberta') {
          if (lista(e.acceptedCriteria).length < 2) problemas.push(en + ': questão aberta precisa de 2 ou mais critérios de correção (um por linha).');
        } else if (lista(e.options).length < 3 || e.answerIndex == null ||
            e.answerIndex < 0 || e.answerIndex >= lista(e.options).length) {
          problemas.push(en + ': múltipla escolha precisa de 3 ou mais opções e a correta marcada.');
        }
        if (txt(e.explanation).length < 30) problemas.push(en + ': resolução comentada com 30 ou mais caracteres.');
      });
      const tudo = [aula.title, aula.objective, aula.body, aula.example].join(' ');
      if (FRASES_META.some(re => re.test(tudo)))
        problemas.push(n + ': tem frase de bastidor (“como IA”, “prompt”, “a Muse criou”…). Curso ensina o assunto, não conta como foi feito.');
    });
    return problemas;
  }
  function cursoResumoCardHtml(c, publicado) {
    const a = autorDe(c);
    return '<article class="cartao">' +
      '<div class="cartao-topo"><span class="area">' + esc(c.area || 'Curso da comunidade') + '</span>' +
      '<span class="selo">' + (publicado ? 'grátis' : esc(STATUS_CURSO[c.status] || c.status || 'rascunho')) + '</span></div>' +
      '<h3>' + esc(c.title) + '</h3><p>' + esc(c.description || '') + '</p>' +
      '<p class="sub">' + esc(NIVEIS_CURSO[c.level] || c.level || '') +
      (c.modulesCount != null ? ' · ' + c.modulesCount + ' módulo(s)' : '') +
      (c.lessonsCount != null ? ' · ' + c.lessonsCount + ' aula(s)' : '') +
      (publicado ? ' · por ' + esc(a.name) : '') +
      '<br>Licença: ' + esc(c.license || 'não informada') + '</p>' +
      (!publicado && c.review && lista(c.review.errors).length
        ? '<p class="sub">Revisão apontou: ' + esc(lista(c.review.errors)[0]) + '</p>' : '') +
      '<div class="acoes">' +
      (publicado
        ? '<button type="button" class="btn" data-x2-ler-curso="' + esc(idDe(c)) + '">Ler o curso</button>' +
          (c.mine ? '' : '<button type="button" class="btn secundario" data-x2-denunciar="course:' + esc(idDe(c)) + ':este curso">Denunciar</button>')
        : '<button type="button" class="btn" data-x2-editar-curso="' + esc(idDe(c)) + '">Abrir no estúdio</button>') +
      '</div></article>';
  }
  function referenciasHtml(c) {
    const refs = lista(c.references);
    return '<section class="x2-painel"><span class="eyebrow"><i></i> Referências e licença</span>' +
      '<h2>De onde veio o conteúdo</h2>' +
      '<p class="sub">A revisão pede pelo menos uma referência completa, com licença aberta/declarada. ' +
      'Crédito importa: quem lê sabe de onde veio e como pode reutilizar.</p>' +
      (refs.length ? refs.map((r, i) =>
        '<form data-x2-referencia-form="' + i + '" class="x2-subpainel">' +
        '<h3>Referência ' + (i + 1) + '</h3>' +
        '<label for="x2reftitulo-' + i + '">Título</label>' +
        '<input type="text" id="x2reftitulo-' + i + '" maxlength="300" value="' + esc(r.title || '') + '">' +
        '<div class="x2-duas-colunas"><div><label for="x2refautor-' + i + '">Autor(a)</label>' +
        '<input type="text" id="x2refautor-' + i + '" maxlength="200" value="' + esc(r.author || '') + '"></div>' +
        '<div><label for="x2reforigem-' + i + '">Origem</label>' +
        '<input type="text" id="x2reforigem-' + i + '" maxlength="200" value="' + esc(r.origin || '') + '" placeholder="Editora, site, instituição…"></div></div>' +
        '<label for="x2refurl-' + i + '">Link</label>' +
        '<input type="url" id="x2refurl-' + i + '" maxlength="600" value="' + esc(r.url || '') + '" placeholder="https://…">' +
        '<div class="x2-duas-colunas"><div><label for="x2reflicenca-' + i + '">Licença</label>' +
        '<input type="text" id="x2reflicenca-' + i + '" maxlength="200" value="' + esc(r.license || '') + '" placeholder="Ex.: CC BY 4.0"></div>' +
        '<div><label for="x2refuso-' + i + '">Como você usou</label>' +
        '<input type="text" id="x2refuso-' + i + '" maxlength="400" value="' + esc(r.usage || '') + '" placeholder="Ex.: base dos exemplos da aula 1"></div></div>' +
        '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar referência</button>' +
        '<button type="button" class="btn secundario pequeno" data-x2-referencia-apagar="' + i + '">Apagar referência</button></div></form>').join('')
        : '<p class="sub">Nenhuma referência ainda.</p>') +
      '<form id="x2NovaReferencia" class="x2-subpainel"><h3>Nova referência</h3>' +
      '<label for="x2NovaRefTitulo">Título</label><input type="text" id="x2NovaRefTitulo" maxlength="300" required>' +
      '<div class="x2-duas-colunas"><div><label for="x2NovaRefAutor">Autor(a)</label>' +
      '<input type="text" id="x2NovaRefAutor" maxlength="200" required></div>' +
      '<div><label for="x2NovaRefOrigem">Origem</label>' +
      '<input type="text" id="x2NovaRefOrigem" maxlength="200" required placeholder="Editora, site, instituição…"></div></div>' +
      '<label for="x2NovaRefUrl">Link</label><input type="url" id="x2NovaRefUrl" maxlength="600" required placeholder="https://…">' +
      '<div class="x2-duas-colunas"><div><label for="x2NovaRefLicenca">Licença</label>' +
      '<input type="text" id="x2NovaRefLicenca" maxlength="200" required placeholder="Ex.: CC BY 4.0"></div>' +
      '<div><label for="x2NovaRefUso">Como você usou</label>' +
      '<input type="text" id="x2NovaRefUso" maxlength="400" required></div></div>' +
      '<div class="acoes"><button type="submit" class="btn secundario">' + icone('mais') + ' Adicionar referência</button></div></form></section>';
  }
  function exercicioEditorHtml(e, aulaId, j) {
    const aberta = e.type === 'aberta';
    return '<fieldset class="x2-fieldset" data-x2-exercicio>' +
      '<legend>Exercício ' + (j + 1) + '</legend>' +
      '<label for="x2extipo-' + esc(aulaId) + '-' + j + '">Tipo</label>' +
      '<select id="x2extipo-' + esc(aulaId) + '-' + j + '" data-campo="type">' +
      '<option value="multipla-escolha"' + (!aberta ? ' selected' : '') + '>Múltipla escolha</option>' +
      '<option value="aberta"' + (aberta ? ' selected' : '') + '>Questão aberta</option></select>' +
      '<label for="x2exprompt-' + esc(aulaId) + '-' + j + '">Enunciado</label>' +
      '<textarea id="x2exprompt-' + esc(aulaId) + '-' + j + '" data-campo="prompt" rows="2" maxlength="1200">' + esc(e.prompt || '') + '</textarea>' +
      '<label for="x2exopcoes-' + esc(aulaId) + '-' + j + '">Opções da múltipla escolha (uma por linha)</label>' +
      '<textarea id="x2exopcoes-' + esc(aulaId) + '-' + j + '" data-campo="options" rows="4" maxlength="2400">' +
      esc(lista(e.options).join('\n')) + '</textarea>' +
      '<label for="x2excorreta-' + esc(aulaId) + '-' + j + '">Número da opção correta (começando em 1)</label>' +
      '<input type="number" id="x2excorreta-' + esc(aulaId) + '-' + j + '" data-campo="answer" min="1" max="8" ' +
      'value="' + (e.answerIndex == null ? '' : Number(e.answerIndex) + 1) + '">' +
      '<label for="x2excriterios-' + esc(aulaId) + '-' + j + '">Critérios de correção da questão aberta (um por linha)</label>' +
      '<textarea id="x2excriterios-' + esc(aulaId) + '-' + j + '" data-campo="criteria" rows="3" maxlength="1440">' +
      esc(lista(e.acceptedCriteria).join('\n')) + '</textarea>' +
      '<label for="x2exdica-' + esc(aulaId) + '-' + j + '">Dica (opcional)</label>' +
      '<input type="text" id="x2exdica-' + esc(aulaId) + '-' + j + '" data-campo="hint" maxlength="600" value="' + esc(e.hint || '') + '">' +
      '<label for="x2exresolucao-' + esc(aulaId) + '-' + j + '">Resolução comentada</label>' +
      '<textarea id="x2exresolucao-' + esc(aulaId) + '-' + j + '" data-campo="explanation" rows="3" maxlength="2000">' +
      esc(e.explanation || '') + '</textarea>' +
      '<p class="sub">O gabarito e a resolução ficam só com você: quem lê o curso publicado não vê.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-exercicio-apagar="' +
      esc(aulaId) + ':' + j + '">Apagar exercício</button></div></fieldset>';
  }
  function aulaEditorHtml(moduloIdx, aula, i, totalAulas) {
    return '<details class="x2-aula-editor" ' + (i === 0 ? 'open' : '') + '><summary>' +
      (i + 1) + '. ' + esc(aula.title || 'Aula sem título') + '</summary>' +
      '<form data-x2-aula-form="' + moduloIdx + ':' + esc(idDe(aula)) + '">' +
      '<label for="x2at-' + esc(idDe(aula)) + '">Título da aula</label>' +
      '<input type="text" id="x2at-' + esc(idDe(aula)) + '" maxlength="200" value="' + esc(aula.title || '') + '">' +
      '<label for="x2ao-' + esc(idDe(aula)) + '">Objetivo</label>' +
      '<input type="text" id="x2ao-' + esc(idDe(aula)) + '" maxlength="600" value="' + esc(aula.objective || '') + '" placeholder="Depois desta aula, a pessoa consegue…">' +
      '<label for="x2ac-' + esc(idDe(aula)) + '">Conteúdo que ensina o assunto (mínimo 600 caracteres)</label>' +
      '<textarea id="x2ac-' + esc(idDe(aula)) + '" rows="8" maxlength="30000" placeholder="Ensina aqui dentro, com suas palavras. Nada de “pergunta pra AXIA” no lugar da explicação.">' + esc(aula.body || '') + '</textarea>' +
      '<label for="x2ae-' + esc(idDe(aula)) + '">Exemplo prático</label>' +
      '<textarea id="x2ae-' + esc(idDe(aula)) + '" rows="3" maxlength="6000">' + esc(aula.example || '') + '</textarea>' +
      '<label for="x2amin-' + esc(idDe(aula)) + '">Minutos estimados (opcional)</label>' +
      '<input type="number" id="x2amin-' + esc(idDe(aula)) + '" min="1" max="600" value="' + (aula.minutes == null ? '' : aula.minutes) + '">' +
      lista(aula.exercises).map((e, j) => exercicioEditorHtml(e, idDe(aula), j)).join('') +
      '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar aula</button>' +
      (i > 0 ? '<button type="button" class="btn secundario pequeno" data-x2-aula-mover="' + moduloIdx + ':' + esc(idDe(aula)) + ':-1">Subir</button>' : '') +
      (i < totalAulas - 1 ? '<button type="button" class="btn secundario pequeno" data-x2-aula-mover="' + moduloIdx + ':' + esc(idDe(aula)) + ':1">Descer</button>' : '') +
      '<button type="button" class="btn secundario pequeno" data-x2-aula-apagar="' + moduloIdx + ':' + esc(idDe(aula)) + '">Apagar aula</button></div>' +
      '</form>' +
      '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-exercicio-novo="' +
      moduloIdx + ':' + esc(idDe(aula)) + '">' + icone('mais') + ' Adicionar exercício</button></div>' +
      '<p class="sub">Salva a aula antes de adicionar/apagar exercício, pra não perder o que você acabou de escrever.</p>' +
      '</details>';
  }
  function estudioEditorHtml() {
    const c = U.cursoDetalhe;
    if (U.cursoDetalheErro)
      return '<div class="aviso erro" role="alert"><strong>Não consegui abrir esse curso.</strong> ' + esc(U.cursoDetalheErro) +
        '<div class="acoes"><button type="button" class="btn secundario" data-x2-fechar-editor>Voltar pros meus cursos</button></div></div>';
    if (!c) return '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo seu curso…</p></section>';
    const problemas = analisarCurso(c);
    const revisao = c.review || null;
    const podePublicar = c.status === 'em-revisao' && revisao && revisao.approved;
    const licencas = LICENCAS.includes(c.license) || !c.license
      ? LICENCAS : [c.license, ...LICENCAS];
    return '<div class="acoes" style="margin:0 0 14px"><button type="button" class="btn secundario pequeno" data-x2-fechar-editor>' +
      icone('voltar') + ' Meus cursos</button><span class="selo">' + esc(STATUS_CURSO[c.status] || c.status) + '</span>' +
      '<span class="selo">gratuito, sem venda</span></div>' +
      (c.status === 'oculto' && c.hiddenReason
        ? '<div class="aviso" role="note"><strong>Curso oculto:</strong> ' + esc(c.hiddenReason) +
          ' Edita o que for preciso e envia pra revisão de novo pra republicar.</div>' : '') +
      (revisao
        ? '<section class="x2-painel"><span class="eyebrow"><i></i> Revisão do servidor</span>' +
          '<h2>' + (revisao.approved ? 'Todos os critérios aprovados' : 'O que falta corrigir') + '</h2>' +
          (revisao.method ? '<p class="sub">' + esc(revisao.method) + '</p>' : '') +
          '<ul class="x2-lista-problemas">' + lista(revisao.checks).map(ch =>
            '<li>' + (ch.passed ? '✓ ' : '✗ ') + '<strong>' + esc(ch.label) + '</strong>' +
            (ch.detail ? ' — ' + esc(ch.detail) : '') + '</li>').join('') + '</ul></section>'
        : '') +
      '<section class="x2-painel"><span class="eyebrow"><i></i> Antes de publicar</span>' +
      '<h2>Conferência do curso</h2>' +
      (problemas.length
        ? '<p class="sub">Pré-conferência desta tela, nos mesmos critérios da revisão do servidor. Curso aqui ensina o assunto de verdade — nada de casca, nada de bastidor.</p><ul class="x2-lista-problemas">' +
          problemas.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>'
        : '<div class="aviso ok" role="status"><strong>Parece pronto.</strong> Envia pra revisão: é o servidor que confere critério por critério e diz o resultado.</div>') +
      '<div class="acoes">' +
      (c.status !== 'publicado'
        ? '<button type="button" class="btn" data-x2-enviar-revisao>Enviar pra revisão</button>' : '') +
      (podePublicar ? '<button type="button" class="btn" data-x2-publicar-curso>Publicar na comunidade</button>' : '') +
      '<button type="button" class="btn secundario" data-x2-apagar-curso>Apagar curso</button>' +
      '</div>' +
      '<p class="sub">Editar qualquer parte volta o curso pra rascunho' +
      (c.status === 'publicado' ? ' e tira ele do ar até revisar e publicar de novo' : ' e invalida a revisão anterior') +
      '. Não existe despublicar separado: é editando que ele sai do ar.</p></section>' +
      '<section class="x2-painel"><span class="eyebrow"><i></i> O curso</span><h2>Dados e licença</h2>' +
      '<form id="x2CursoForm">' +
      '<label for="x2CursoTitulo">Título</label><input type="text" id="x2CursoTitulo" maxlength="140" required value="' + esc(c.title) + '">' +
      '<div class="x2-duas-colunas"><div><label for="x2CursoArea">Área</label>' +
      '<input type="text" id="x2CursoArea" maxlength="100" value="' + esc(c.area || '') + '"></div>' +
      '<div><label for="x2CursoNivel">Nível</label><select id="x2CursoNivel">' +
      Object.entries(NIVEIS_CURSO).map(([v, l]) =>
        '<option value="' + v + '"' + (c.level === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') +
      '</select></div></div>' +
      '<label for="x2CursoDesc">Descrição (mínimo 80 caracteres)</label>' +
      '<textarea id="x2CursoDesc" rows="3" maxlength="2000">' + esc(c.description || '') + '</textarea>' +
      '<label for="x2CursoLicenca">Licença do curso</label><select id="x2CursoLicenca">' +
      licencas.map(l => '<option value="' + esc(l) + '"' + (c.license === l ? ' selected' : '') + '>' + esc(l) + '</option>').join('') +
      '</select>' +
      '<p class="sub">Publicar aqui é sempre gratuito: ninguém paga pra ler, e você não vende o curso dentro do AXJLearn. ' +
      'A licença precisa ser aberta/gratuita e diz como podem reutilizar fora daqui.</p>' +
      '<div class="acoes"><button type="submit" class="btn secundario">Salvar dados do curso</button></div>' +
      '</form></section>' +
      referenciasHtml(c) +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Módulos e aulas</span>' +
      '<h2>' + lista(c.modules).length + ' módulo(s), ' + aulasDoCurso(c).length + ' aula(s)</h2></div></div>' +
      lista(c.modules).map((m, mi) =>
        '<section class="x2-painel"><span class="eyebrow"><i></i> Módulo ' + (mi + 1) + '</span>' +
        '<form data-x2-modulo-form="' + mi + '">' +
        '<label for="x2mt-' + mi + '">Título do módulo</label>' +
        '<input type="text" id="x2mt-' + mi + '" maxlength="200" required value="' + esc(m.title || '') + '">' +
        '<label for="x2md-' + mi + '">Descrição do módulo (opcional)</label>' +
        '<textarea id="x2md-' + mi + '" rows="2" maxlength="1200">' + esc(m.description || '') + '</textarea>' +
        '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar módulo</button>' +
        (mi > 0 ? '<button type="button" class="btn secundario pequeno" data-x2-modulo-mover="' + mi + ':-1">Subir módulo</button>' : '') +
        (mi < lista(c.modules).length - 1 ? '<button type="button" class="btn secundario pequeno" data-x2-modulo-mover="' + mi + ':1">Descer módulo</button>' : '') +
        '<button type="button" class="btn secundario pequeno" data-x2-modulo-apagar="' + mi + '">Apagar módulo</button></div></form>' +
        lista(m.lessons).map((aula, i) => aulaEditorHtml(mi, aula, i, lista(m.lessons).length)).join('') +
        '<form data-x2-nova-aula="' + mi + '" class="x2-subpainel"><h3>Nova aula neste módulo</h3>' +
        '<label for="x2NovaAulaTitulo-' + mi + '">Título</label>' +
        '<input type="text" id="x2NovaAulaTitulo-' + mi + '" maxlength="200" required placeholder="Ex.: Somando frações com denominadores diferentes">' +
        '<div class="acoes"><button type="submit" class="btn secundario">' + icone('mais') + ' Adicionar aula</button></div>' +
        '<p class="sub">A aula nasce vazia pra você escrever objetivo, conteúdo, exemplo e exercício no editor dela.</p></form>' +
        '</section>').join('') +
      '<form id="x2NovoModulo" class="x2-painel"><h3>Novo módulo</h3>' +
      '<label for="x2NovoModuloTitulo">Título do módulo</label>' +
      '<input type="text" id="x2NovoModuloTitulo" maxlength="200" required placeholder="Ex.: Primeiros passos">' +
      '<div class="acoes"><button type="submit" class="btn">' + icone('mais') + ' Adicionar módulo</button></div></form>' +
      '</section>';
  }
  function aulasLeitura() {
    return lista(U.leitura && U.leitura.modules).flatMap(m =>
      lista(m.lessons).map(l => ({ ...l, moduloTitulo: m.title })));
  }
  function estudioLeituraHtml() {
    if (U.leituraErro)
      return '<div class="aviso erro" role="alert"><strong>Não consegui abrir esse curso.</strong> ' + esc(U.leituraErro) +
        '<div class="acoes"><button type="button" class="btn secundario" data-x2-fechar-leitura>Voltar</button></div></div>';
    const c = U.leitura;
    if (!c) return '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo o curso…</p></section>';
    const aulas = aulasLeitura();
    const meta = aulas[Math.min(U.aulaIdx, Math.max(0, aulas.length - 1))];
    const lidas = aulasLidasLocais(idDe(c));
    const aula = U.aulaLida;
    return '<div class="acoes" style="margin:0 0 14px"><button type="button" class="btn secundario pequeno" data-x2-fechar-leitura>' +
      icone('voltar') + ' Cursos da comunidade</button><span class="selo">grátis</span></div>' +
      '<header class="pagina-cabeca" style="padding-top:0"><span class="eyebrow"><i></i> ' + esc(c.area || 'Curso da comunidade') + '</span>' +
      '<h1>' + esc(c.title) + '</h1><p>' + esc(c.description || '') + '</p>' +
      '<p class="sub">Por ' + esc(autorDe(c).name) + ' · ' + esc(NIVEIS_CURSO[c.level] || c.level || '') +
      ' · Licença: ' + esc(c.license || 'não informada') + '</p></header>' +
      barraHtml(pct(lidas.filter(id => aulas.some(a => String(idDe(a)) === id)).length, aulas.length),
        'Aulas marcadas como lidas neste aparelho') +
      '<p class="sub">' + lidas.filter(id => aulas.some(a => String(idDe(a)) === id)).length + ' de ' + aulas.length +
      ' aula(s) marcadas como lidas <strong>só neste aparelho</strong> — é um lembrete seu, não progresso oficial nem certificado.</p>' +
      '<nav class="x2-sumario" aria-label="Aulas do curso">' + aulas.map((a, i) =>
        '<button type="button" data-x2-aula-ler="' + i + '" class="' + (i === U.aulaIdx ? 'ativo' : '') + '" aria-current="' + (i === U.aulaIdx) + '">' +
        (lidas.includes(String(idDe(a))) ? icone('check') : '<span aria-hidden="true">' + (i + 1) + '</span>') +
        '<span>' + esc(a.moduloTitulo ? a.moduloTitulo + ' · ' : '') + esc(a.title) +
        (a.minutes ? ' <small class="sub">' + a.minutes + ' min</small>' : '') + '</span></button>').join('') + '</nav>' +
      (!meta ? vazioHtml('livro', 'Curso sem aulas', 'Este curso foi publicado sem aulas visíveis. Denuncia pra revisão olhar.')
        : U.aulaCarregando ? '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo a aula…</p></section>'
        : U.aulaLidaErro ? '<div class="aviso erro" role="alert">' + esc(U.aulaLidaErro) +
            '<div class="acoes"><button type="button" class="btn secundario" data-x2-aula-ler="' + U.aulaIdx + '">Tentar de novo</button></div></div>'
        : aula ? '<article class="x2-leitura"><h2>' + esc(aula.title) + '</h2>' +
          (aula.objective ? '<div class="aviso info"><strong>Objetivo:</strong> ' + esc(aula.objective) + '</div>' : '') +
          '<div class="x2-texto x2-texto-longo">' + paragrafos(aula.body) + '</div>' +
          (aula.example ? '<h3>Exemplo</h3><div class="x2-texto">' + paragrafos(aula.example) + '</div>' : '') +
          (lista(aula.exercises).length
            ? '<h3>Pra praticar</h3><p class="sub">Exercícios pra você tentar. O gabarito não vem nesta leitura e suas respostas aqui não são salvas nem corrigidas.</p>' +
              lista(aula.exercises).map((e, j) =>
                '<fieldset class="x2-fieldset"><legend>' + (j + 1) + '. ' + esc(e.prompt) + '</legend>' +
                (e.type === 'multipla-escolha' && lista(e.options).length
                  ? lista(e.options).map((op, oi) =>
                      '<label class="x2-check"><input type="radio" name="x2leitura-ex-' + j + '" value="' + oi + '"> ' + esc(op) + '</label>').join('')
                  : '<label class="sr" for="x2leitura-ex-' + j + '">Sua resposta (só nesta tela)</label>' +
                    '<textarea id="x2leitura-ex-' + j + '" rows="3" maxlength="4000" placeholder="Escreve sua tentativa aqui"></textarea>') +
                (e.hint ? '<details class="x2-detalhes"><summary>Dica</summary><p class="sub">' + esc(e.hint) + '</p></details>' : '') +
                '</fieldset>').join('')
            : '') +
          (lista(aula.references).length
            ? '<h3>Referências</h3><ul class="x2-lista-problemas">' + lista(aula.references).map(r =>
                '<li><strong>' + esc(r.title) + '</strong>' +
                (r.author ? ' — ' + esc(r.author) : '') + (r.origin ? ' (' + esc(r.origin) + ')' : '') +
                (r.license ? ' · ' + esc(r.license) : '') +
                (r.url && /^https?:\/\//i.test(r.url)
                  ? ' · <a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">abrir fonte</a>' : '') +
                (r.usage ? '<br><span class="sub">Uso: ' + esc(r.usage) + '</span>' : '') + '</li>').join('') + '</ul>'
            : '') +
          '<div class="acoes">' +
          (U.aulaIdx > 0 ? '<button type="button" class="btn secundario" data-x2-aula-ler="' + (U.aulaIdx - 1) + '">Aula anterior</button>' : '') +
          '<button type="button" class="btn" data-x2-aula-feita-local="' + esc(idDe(meta)) + '" aria-pressed="' + lidas.includes(String(idDe(meta))) + '">' +
          (lidas.includes(String(idDe(meta))) ? 'Lida neste aparelho ✓ (desmarcar)' : 'Marcar como lida neste aparelho') + '</button>' +
          (U.aulaIdx < aulas.length - 1 ? '<button type="button" class="btn secundario" data-x2-aula-ler="' + (U.aulaIdx + 1) + '">Próxima aula</button>' : '') +
          (c.mine ? '' : '<button type="button" class="btn secundario" data-x2-denunciar="course:' + esc(idDe(c)) + ':este curso">Denunciar curso</button>') +
          '</div></article>'
        : '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo a aula…</p></section>');
  }
  function viewEstudio() {
    if (U.cursoEditId) return raiz('estudio', estudioEditorHtml());
    if (U.leitura || U.leituraErro) return raiz('estudio', estudioLeituraHtml());
    if (U.estudioTab === 'meus') carregar('studioMine', 'estudio');
    if (U.estudioTab === 'publicados') carregar('studioPub', 'estudio');
    let corpo = '';
    if (U.estudioTab === 'criar') {
      corpo = '<section class="x2-painel"><span class="eyebrow"><i></i> Novo curso</span>' +
        '<h2>Ensina o que você sabe</h2>' +
        '<p class="sub">Nasce como rascunho só seu. Você monta módulos e aulas, registra referências e licença, passa pela revisão automática do servidor e publica de graça pra comunidade. Sem venda, sem mensalidade, sem pegadinha.</p>' +
        '<form id="x2NovoCurso">' +
        '<label for="x2NovoTitulo">Título</label><input type="text" id="x2NovoTitulo" maxlength="140" required placeholder="Ex.: Crochê do zero pra quem nunca pegou na agulha">' +
        '<div class="x2-duas-colunas"><div><label for="x2NovoArea">Área</label><input type="text" id="x2NovoArea" maxlength="100" required placeholder="Ex.: Artesanato"></div>' +
        '<div><label for="x2NovoNivel">Nível</label><select id="x2NovoNivel">' +
        Object.entries(NIVEIS_CURSO).map(([v, l]) => '<option value="' + v + '">' + esc(l) + '</option>').join('') + '</select></div></div>' +
        '<label for="x2NovoDesc">Descrição (mínimo 80 caracteres)</label><textarea id="x2NovoDesc" rows="3" maxlength="2000" required placeholder="Pra quem é e o que a pessoa sai sabendo fazer"></textarea>' +
        '<label for="x2NovoLicenca">Licença do curso</label><select id="x2NovoLicenca">' +
        LICENCAS.map(l => '<option value="' + esc(l) + '">' + esc(l) + '</option>').join('') + '</select>' +
        '<div class="acoes"><button type="submit" class="btn">' + icone('mais') + ' Criar rascunho</button></div></form></section>';
    } else if (U.estudioTab === 'publicados') {
      corpo = '<form id="x2BuscaPublicados" class="x2-busca-linha" role="search">' +
        '<label class="sr" for="x2PubQuery">Buscar curso da comunidade</label>' +
        '<input type="search" id="x2PubQuery" value="' + esc(U.pubQuery) + '" placeholder="Buscar… ex.: violão, planilha, redação">' +
        '<button type="submit" class="btn secundario">Buscar</button></form>' +
        (!pronto('studioPub') ? estadoHtml('studioPub', 'Abrindo cursos da comunidade…')
          : lista(S.studioPub.data.courses).length
            ? '<div class="grade">' + lista(S.studioPub.data.courses).map(c => cursoResumoCardHtml(c, true)).join('') + '</div>'
            : vazioHtml('livro', 'Nenhum curso publicado ainda', 'Quando alguém da comunidade publicar, aparece aqui — sempre de graça. Que tal ser a primeira pessoa no Estúdio?'));
    } else {
      corpo = !pronto('studioMine') ? estadoHtml('studioMine', 'Abrindo seus cursos…')
        : lista(S.studioMine.data.courses).length
          ? '<div class="grade">' + lista(S.studioMine.data.courses).map(c => cursoResumoCardHtml(c, false)).join('') + '</div>'
          : vazioHtml('lapis', 'Nenhum curso seu ainda', 'Você sabe alguma coisa que outra pessoa quer aprender. Começa um rascunho — só você vê até publicar.',
              '<button type="button" class="btn" data-x2-tab="estudio:criar">Criar meu primeiro curso</button>');
    }
    return raiz('estudio',
      pageHead('Estúdio de Criação de Cursos', 'Você também <em>ensina</em>',
        'Cria curso gratuito pra comunidade: módulos e aulas com conteúdo de verdade, referências, licença clara, revisão automática critério por critério e publicação. Separado do catálogo oficial — aqui quem assina é você.') +
      tabsHtml('estudio', U.estudioTab, [['meus', 'Meus cursos'], ['publicados', 'Cursos da comunidade'], ['criar', 'Criar curso']]) +
      corpo);
  }
  async function abrirEditorCurso(id) {
    U.cursoEditId = id; U.cursoDetalhe = null; U.cursoDetalheErro = '';
    atualizar('estudio');
    try {
      const d = await x2Api('/api/social/studio/courses/' + enc(id));
      U.cursoDetalhe = d.course;
    } catch (e) { U.cursoDetalheErro = e.message; }
    atualizar('estudio');
  }
  async function recarregarEditor() {
    if (!U.cursoEditId) return;
    try {
      const d = await x2Api('/api/social/studio/courses/' + enc(U.cursoEditId));
      U.cursoDetalhe = d.course; U.cursoDetalheErro = '';
    } catch (e) { U.cursoDetalheErro = e.message; }
    atualizar('estudio');
  }
  /* PUT parcial preserva o resto no servidor (módulos/referências
     só mudam quando vão no corpo); editar volta pra rascunho. */
  async function salvarCurso(btn, corpo, msg) {
    const r = await acao(btn, () =>
      put('/api/social/studio/courses/' + enc(U.cursoEditId), corpo), msg);
    if (r) await recarregarEditor();
    return r;
  }
  const clonarModulos = () => JSON.parse(JSON.stringify(lista(U.cursoDetalhe && U.cursoDetalhe.modules)));
  async function abrirLeituraCurso(id) {
    U.leitura = null; U.leituraErro = ''; U.aulaIdx = 0;
    U.aulaLida = null; U.aulaLidaErro = '';
    atualizar('estudio');
    try {
      const d = await x2Api('/api/social/studio/published/' + enc(id));
      U.leitura = d.course;
    } catch (e) { U.leituraErro = e.message; }
    atualizar('estudio');
    if (U.leitura && aulasLeitura().length) await carregarAulaLeitura(0);
  }
  async function carregarAulaLeitura(idx) {
    const aulas = aulasLeitura();
    if (!aulas.length) return;
    U.aulaIdx = Math.max(0, Math.min(idx, aulas.length - 1));
    U.aulaCarregando = true; U.aulaLidaErro = ''; U.aulaLida = null;
    atualizar('estudio');
    try {
      const d = await x2Api('/api/social/studio/published/' + enc(idDe(U.leitura)) +
        '/lessons/' + enc(idDe(aulas[U.aulaIdx])));
      U.aulaLida = d.lesson;
    } catch (e) { U.aulaLidaErro = e.message; }
    U.aulaCarregando = false;
    atualizar('estudio');
    const el = $x('.x2-leitura');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function coletarExercicios(form) {
    return [...form.querySelectorAll('[data-x2-exercicio]')].map(fs => {
      const campo = nome => {
        const el = fs.querySelector('[data-campo="' + nome + '"]');
        return el ? el.value : '';
      };
      const type = campo('type') === 'aberta' ? 'aberta' : 'multipla-escolha';
      const options = linhasDe(campo('options'));
      const correta = Number(campo('answer'));
      return {
        type,
        prompt: txt(campo('prompt')),
        options: type === 'multipla-escolha' ? options : [],
        answerIndex: type === 'multipla-escolha' && Number.isFinite(correta) && correta >= 1
          ? correta - 1 : null,
        acceptedCriteria: type === 'aberta' ? linhasDe(campo('criteria')) : [],
        hint: txt(campo('hint')),
        explanation: txt(campo('explanation'))
      };
    });
  }
  function bindEstudio() {
    $$x('[data-x2-editar-curso]').forEach(b => b.onclick = () => abrirEditorCurso(b.dataset.x2EditarCurso));
    $$x('[data-x2-fechar-editor]').forEach(b => b.onclick = async () => {
      U.cursoEditId = null; U.cursoDetalhe = null; U.cursoDetalheErro = '';
      atualizar('estudio');
      await carregar('studioMine', 'estudio', true);
    });
    const busca = $x('#x2BuscaPublicados');
    if (busca) busca.onsubmit = async e => {
      e.preventDefault();
      U.pubQuery = txt($x('#x2PubQuery').value);
      await carregar('studioPub', 'estudio', true);
    };
    const novo = $x('#x2NovoCurso');
    if (novo) novo.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () => post('/api/social/studio/courses', {
        title: txt($x('#x2NovoTitulo').value), area: txt($x('#x2NovoArea').value),
        description: txt($x('#x2NovoDesc').value), level: $x('#x2NovoNivel').value,
        license: $x('#x2NovoLicenca').value, references: [], modules: []
      }), 'Rascunho criado. Agora monta módulos, aulas e referências.');
      if (r && r.course) { U.estudioTab = 'meus'; await abrirEditorCurso(idDe(r.course)); }
    };
    $$x('[data-x2-ler-curso]').forEach(b => b.onclick = () => abrirLeituraCurso(b.dataset.x2LerCurso));
    $$x('[data-x2-fechar-leitura]').forEach(b => b.onclick = async () => {
      U.leitura = null; U.leituraErro = ''; U.aulaLida = null;
      atualizar('estudio');
      await carregar('studioPub', 'estudio', true);
    });
    $$x('[data-x2-aula-ler]').forEach(b => b.onclick = () =>
      carregarAulaLeitura(Number(b.dataset.x2AulaLer) || 0));
    $$x('[data-x2-aula-feita-local]').forEach(b => b.onclick = () => {
      const ids = alternarAulaLidaLocal(idDe(U.leitura), b.dataset.x2AulaFeitaLocal);
      toast(ids.includes(String(b.dataset.x2AulaFeitaLocal))
        ? 'Marcada como lida só neste aparelho.'
        : 'Marca removida deste aparelho.');
      atualizar('estudio');
    });
    const formCurso = $x('#x2CursoForm');
    if (formCurso) formCurso.onsubmit = async e => {
      e.preventDefault();
      await salvarCurso(e.target.querySelector('[type="submit"]'), {
        title: txt($x('#x2CursoTitulo').value), area: txt($x('#x2CursoArea').value),
        description: txt($x('#x2CursoDesc').value), level: $x('#x2CursoNivel').value,
        license: $x('#x2CursoLicenca').value
      }, 'Dados do curso salvos (voltou pra rascunho).');
    };
    /* referências */
    $$x('[data-x2-referencia-form]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const i = Number(f.dataset.x2ReferenciaForm);
      const refs = JSON.parse(JSON.stringify(lista(U.cursoDetalhe.references)));
      refs[i] = {
        ...refs[i],
        title: txt($x('#x2reftitulo-' + i).value), author: txt($x('#x2refautor-' + i).value),
        origin: txt($x('#x2reforigem-' + i).value), url: txt($x('#x2refurl-' + i).value),
        license: txt($x('#x2reflicenca-' + i).value), usage: txt($x('#x2refuso-' + i).value)
      };
      await salvarCurso(f.querySelector('[type="submit"]'), { references: refs }, 'Referência salva.');
    });
    $$x('[data-x2-referencia-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar esta referência?', 'Ela sai da lista de fontes do curso.', 'Apagar referência', async () => {
        const refs = lista(U.cursoDetalhe.references)
          .filter((_, i) => i !== Number(b.dataset.x2ReferenciaApagar));
        await salvarCurso(null, { references: refs }, 'Referência apagada.');
      }));
    const novaRef = $x('#x2NovaReferencia');
    if (novaRef) novaRef.onsubmit = async e => {
      e.preventDefault();
      const refs = [...lista(U.cursoDetalhe.references), {
        title: txt($x('#x2NovaRefTitulo').value), author: txt($x('#x2NovaRefAutor').value),
        origin: txt($x('#x2NovaRefOrigem').value), url: txt($x('#x2NovaRefUrl').value),
        license: txt($x('#x2NovaRefLicenca').value), usage: txt($x('#x2NovaRefUso').value)
      }];
      await salvarCurso(e.target.querySelector('[type="submit"]'), { references: refs }, 'Referência adicionada.');
    };
    /* módulos */
    const novoModulo = $x('#x2NovoModulo');
    if (novoModulo) novoModulo.onsubmit = async e => {
      e.preventDefault();
      const modulos = clonarModulos();
      modulos.push({ title: txt($x('#x2NovoModuloTitulo').value), description: '', lessons: [] });
      await salvarCurso(e.target.querySelector('[type="submit"]'), { modules: modulos }, 'Módulo adicionado.');
    };
    $$x('[data-x2-modulo-form]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const mi = Number(f.dataset.x2ModuloForm);
      const modulos = clonarModulos();
      modulos[mi] = { ...modulos[mi],
        title: txt($x('#x2mt-' + mi).value), description: txt($x('#x2md-' + mi).value) };
      await salvarCurso(f.querySelector('[type="submit"]'), { modules: modulos }, 'Módulo salvo.');
    });
    $$x('[data-x2-modulo-mover]').forEach(b => b.onclick = async () => {
      const [mi, dir] = b.dataset.x2ModuloMover.split(':').map(Number);
      const modulos = clonarModulos();
      const j = mi + dir;
      if (j < 0 || j >= modulos.length) return;
      [modulos[mi], modulos[j]] = [modulos[j], modulos[mi]];
      await salvarCurso(b, { modules: modulos }, 'Ordem dos módulos salva.');
    });
    $$x('[data-x2-modulo-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar este módulo?', 'As aulas dentro dele somem junto.', 'Apagar módulo', async () => {
        const modulos = clonarModulos().filter((_, i) => i !== Number(b.dataset.x2ModuloApagar));
        await salvarCurso(null, { modules: modulos }, 'Módulo apagado.');
      }));
    /* aulas e exercícios */
    $$x('[data-x2-nova-aula]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const mi = Number(f.dataset.x2NovaAula);
      const modulos = clonarModulos();
      modulos[mi].lessons = [...lista(modulos[mi].lessons), {
        title: txt($x('#x2NovaAulaTitulo-' + mi).value),
        objective: '', body: '', example: '', minutes: null, exercises: []
      }];
      await salvarCurso(f.querySelector('[type="submit"]'), { modules: modulos },
        'Aula adicionada. Escreve o conteúdo dela.');
    });
    $$x('[data-x2-aula-form]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const [mi, aulaId] = f.dataset.x2AulaForm.split(/:(.+)/);
      const q = s => $x('#' + s + CSS.escape(aulaId));
      const modulos = clonarModulos();
      const idx = lista(modulos[Number(mi)].lessons)
        .findIndex(l => String(idDe(l)) === String(aulaId));
      if (idx < 0) { toast('Não achei esta aula. Recarrega o editor.'); return; }
      const minutos = Number(q('x2amin-').value);
      modulos[Number(mi)].lessons[idx] = {
        ...modulos[Number(mi)].lessons[idx],
        title: txt(q('x2at-').value), objective: txt(q('x2ao-').value),
        body: txt(q('x2ac-').value), example: txt(q('x2ae-').value),
        minutes: Number.isFinite(minutos) && minutos > 0 ? minutos : null,
        exercises: coletarExercicios(f).map((ex, j) => ({
          ...(lista(modulos[Number(mi)].lessons[idx].exercises)[j] || {}), ...ex
        }))
      };
      await salvarCurso(f.querySelector('[type="submit"]'), { modules: modulos }, 'Aula salva.');
    });
    $$x('[data-x2-aula-apagar]').forEach(b => b.onclick = () => {
      const [mi, aulaId] = b.dataset.x2AulaApagar.split(/:(.+)/);
      confirmar('Apagar esta aula?', 'O conteúdo dela some do curso.', 'Apagar aula', async () => {
        const modulos = clonarModulos();
        modulos[Number(mi)].lessons = lista(modulos[Number(mi)].lessons)
          .filter(l => String(idDe(l)) !== String(aulaId));
        await salvarCurso(null, { modules: modulos }, 'Aula apagada.');
      });
    });
    $$x('[data-x2-aula-mover]').forEach(b => b.onclick = async () => {
      const partes = b.dataset.x2AulaMover.split(':');
      const dir = Number(partes.pop());
      const mi = Number(partes.shift());
      const aulaId = partes.join(':');
      const modulos = clonarModulos();
      const aulas = lista(modulos[mi].lessons);
      const i = aulas.findIndex(l => String(idDe(l)) === String(aulaId));
      const j = i + dir;
      if (i < 0 || j < 0 || j >= aulas.length) return;
      [aulas[i], aulas[j]] = [aulas[j], aulas[i]];
      modulos[mi].lessons = aulas;
      await salvarCurso(b, { modules: modulos }, 'Ordem das aulas salva.');
    });
    $$x('[data-x2-exercicio-novo]').forEach(b => b.onclick = async () => {
      const [mi, aulaId] = b.dataset.x2ExercicioNovo.split(/:(.+)/);
      const modulos = clonarModulos();
      const aula = lista(modulos[Number(mi)].lessons)
        .find(l => String(idDe(l)) === String(aulaId));
      if (!aula) return;
      aula.exercises = [...lista(aula.exercises), {
        type: 'multipla-escolha', prompt: '', options: [], answerIndex: null,
        acceptedCriteria: [], hint: '', explanation: ''
      }];
      await salvarCurso(b, { modules: modulos }, 'Exercício adicionado. Preenche e salva a aula.');
    });
    $$x('[data-x2-exercicio-apagar]').forEach(b => b.onclick = () => {
      const [aulaId, j] = b.dataset.x2ExercicioApagar.split(/:(\d+)$/);
      confirmar('Apagar este exercício?', 'Ele sai da aula.', 'Apagar exercício', async () => {
        const modulos = clonarModulos();
        for (const m of modulos) {
          const aula = lista(m.lessons).find(l => String(idDe(l)) === String(aulaId));
          if (aula) aula.exercises = lista(aula.exercises).filter((_, i) => i !== Number(j));
        }
        await salvarCurso(null, { modules: modulos }, 'Exercício apagado.');
      });
    });
    /* submit / publish / apagar */
    $$x('[data-x2-enviar-revisao]').forEach(b => b.onclick = async () => {
      const r = await acao(b, () =>
        post('/api/social/studio/courses/' + enc(U.cursoEditId) + '/submit'),
        res => res && res.review && res.review.approved
          ? 'Revisão aprovou todos os critérios. Agora publica quando quiser.'
          : 'Revisão reprovou: olha os critérios marcados. Nada foi publicado.');
      if (r) await recarregarEditor();
    });
    $$x('[data-x2-publicar-curso]').forEach(b => b.onclick = () =>
      confirmar('Publicar na comunidade?',
        'Qualquer pessoa logada pode ler, de graça, com a licença que você escolheu. Pra tirar do ar depois, edita o curso — ele volta pra rascunho.',
        'Publicar', async () => {
          const r = await acao(null, () =>
            post('/api/social/studio/courses/' + enc(U.cursoEditId) + '/publish'),
            'Publicado! Seu curso já aparece pra comunidade, de graça.');
          if (r) await recarregarEditor();
        }));
    $$x('[data-x2-apagar-curso]').forEach(b => b.onclick = () =>
      confirmar('Apagar este curso?', 'Módulos, aulas e referências somem de vez.', 'Apagar curso', async () => {
        const r = await acao(null, () => del('/api/social/studio/courses/' + enc(U.cursoEditId)), 'Curso apagado.');
        if (r) {
          U.cursoEditId = null; U.cursoDetalhe = null;
          atualizar('estudio');
          await carregar('studioMine', 'estudio', true);
        }
      }));
  }

  /* ============================================================
     LABORATÓRIO — ferramentas por área; salvar cria uma
     tentativa (attempt) pessoal na conta, evidência de prática.
     Attempt não é compartilhado nem vira certificado sozinho.
     Rascunho fica neste aparelho até salvar.
     ============================================================ */
  const FERRAMENTAS = [
    { id: 'codigo', icone: 'codigo', area: 'Programação', titulo: 'Código JavaScript', desc: 'Escreve, roda aqui mesmo e guarda o resultado como evidência.' },
    { id: 'texto', icone: 'lapis', area: 'Escrita', titulo: 'Texto e redação', desc: 'Escreve, conta palavras e frases e revisa a clareza.' },
    { id: 'matematica', icone: 'grafico', area: 'Matemática', titulo: 'Matemática', desc: 'Calcula expressões com segurança e explica seu raciocínio.' },
    { id: 'diagrama', icone: 'camadas', area: 'Organização', titulo: 'Diagrama e mapa mental', desc: 'Transforma lista em mapa de ideias ligadas.' },
    { id: 'apresentacao', icone: 'play', area: 'Comunicação', titulo: 'Apresentação', desc: 'Monta slides em texto e vê a prévia um a um.' },
    { id: 'caso', icone: 'bussola', area: 'Raciocínio', titulo: 'Estudo de caso', desc: 'Situação, problema, hipóteses, evidências e decisão.' },
    { id: 'entrevista', icone: 'pessoas', area: 'Profissional', titulo: 'Entrevista', desc: 'Perguntas pra treinar e respostas registradas.' },
    { id: 'idiomas', icone: 'livro', area: 'Idiomas', titulo: 'Idiomas', desc: 'Frases, vocabulário e cartões de memória.' },
    { id: 'desafio', icone: 'alvo', area: 'Prática', titulo: 'Desafio do dia', desc: 'Um desafio curto pra fazer e se autoavaliar.' }
  ];
  const ferramenta = id => FERRAMENTAS.find(f => f.id === id) || FERRAMENTAS[0];
  const rasc = (tool, campo, padrao) => {
    const d = U.labDraft[tool] || {};
    return d[campo] != null ? d[campo] : (padrao || '');
  };
  function campoLab(tool, campo, rotulo, tipo, placeholder, linhas) {
    const valor = rasc(tool, campo);
    const attrs = 'id="x2lab-' + tool + '-' + campo + '" data-x2-lab-campo="' + campo + '"';
    if (tipo === 'textarea')
      return '<label for="x2lab-' + tool + '-' + campo + '">' + rotulo + '</label>' +
        '<textarea ' + attrs + ' rows="' + (linhas || 5) + '" placeholder="' + esc(placeholder || '') + '">' + esc(valor) + '</textarea>';
    return '<label for="x2lab-' + tool + '-' + campo + '">' + rotulo + '</label>' +
      '<input type="text" ' + attrs + ' value="' + esc(valor) + '" placeholder="' + esc(placeholder || '') + '">';
  }
  function labCamposHtml(tool) {
    switch (tool) {
      case 'codigo':
        return campoLab(tool, 'codigo', 'Seu código JavaScript', 'textarea',
          'console.log("oi");\nlet soma = 2 + 3;\nconsole.log(soma);', 9) +
          '<p class="sub">Roda isolado, sem acesso à sua conta, com limite de 2 segundos. Usa console.log pra ver o resultado.</p>';
      case 'texto':
        return campoLab(tool, 'texto', 'Seu texto', 'textarea', 'Escreve aqui. Uma ideia por parágrafo ajuda quem lê.', 10);
      case 'matematica':
        return campoLab(tool, 'expressao', 'Expressão', 'text', 'Ex.: (12 + 8) * 3 / 4 ou sqrt(144) + 2^3') +
          campoLab(tool, 'raciocinio', 'Como você pensou (antes de calcular)', 'textarea',
            'Conta seu raciocínio: o que fez primeiro e por quê.', 4) +
          '<p class="sub">Aceita + − * / ^, parênteses, sqrt(), abs(), pi e e. Sem código escondido: é só matemática.</p>';
      case 'diagrama':
        return campoLab(tool, 'ideia', 'Ideia central', 'text', 'Ex.: Aprender violão') +
          campoLab(tool, 'ramos', 'Ramos (um por linha; usa “>” pra ligar)', 'textarea',
            'Acordes\nAcordes > Sol maior\nAcordes > Dó maior\nRitmo\nRitmo > Batida simples\nRepertório', 8);
      case 'apresentacao':
        return campoLab(tool, 'slides', 'Slides (separa com uma linha só de ---)', 'textarea',
          'Título da apresentação\nUma frase de abertura\n---\nO problema\nO que acontece hoje\n---\nMinha ideia\nComo resolve', 10);
      case 'caso':
        return campoLab(tool, 'situacao', 'Situação', 'textarea', 'O que está acontecendo?', 3) +
          campoLab(tool, 'problema', 'Problema', 'textarea', 'Qual é o problema de verdade, em uma frase?', 3) +
          campoLab(tool, 'hipoteses', 'Hipóteses (uma por linha)', 'textarea', 'Pode ser…\nTalvez porque…', 4) +
          campoLab(tool, 'evidencias', 'Evidências', 'textarea', 'O que você observou que apoia ou derruba cada hipótese?', 4) +
          campoLab(tool, 'decisao', 'Decisão e próximo passo', 'textarea', 'O que você decide fazer e como vai saber se funcionou?', 3);
      case 'entrevista':
        return campoLab(tool, 'tema', 'Tema ou vaga', 'text', 'Ex.: atendente de loja, entrevista de estágio…') +
          campoLab(tool, 'respostas', 'Suas respostas (uma por pergunta, separa com linha em branco)', 'textarea',
            'Responde do seu jeito, com exemplo real da sua vida.', 8);
      case 'idiomas':
        return campoLab(tool, 'idioma', 'Idioma', 'text', 'Ex.: inglês, espanhol…') +
          campoLab(tool, 'frases', 'Frases que você quer dominar (uma por linha)', 'textarea',
            'Good morning! = Bom dia!\nThank you very much = Muito obrigada(o)', 6) +
          campoLab(tool, 'vocabulario', 'Vocabulário (palavra = significado, um por linha)', 'textarea',
            'morning = manhã\nthank = agradecer', 6) +
          '<p class="sub">Linhas com “=” viram cartões de memória pra você virar e testar.</p>';
      case 'desafio':
        return '<label for="x2lab-desafio-area">Área do desafio</label>' +
          '<select id="x2lab-desafio-area" data-x2-lab-campo="area">' +
          ['Matemática', 'Português', 'Programação', 'Ciências', 'Vida real', 'Criatividade']
            .map(a => '<option value="' + a + '"' + (rasc('desafio', 'area', 'Matemática') === a ? ' selected' : '') + '>' + a + '</option>').join('') + '</select>' +
          campoLab(tool, 'resposta', 'Sua resposta ao desafio', 'textarea', 'Faz o desafio aqui, do seu jeito.', 6) +
          '<fieldset class="x2-fieldset"><legend>Como foi pra você?</legend>' +
          [['travei', 'Travei — preciso de ajuda'], ['caminho', 'Fiz com esforço'], ['tranquilo', 'Fiz tranquilo'], ['ensino', 'Consigo ensinar outra pessoa']]
            .map(([v, l]) => '<label class="x2-check"><input type="radio" name="x2lab-desafio-auto" value="' + v + '"' +
              (rasc('desafio', 'autoavaliacao') === v ? ' checked' : '') + '> ' + l + '</label>').join('') + '</fieldset>';
      default: return '';
    }
  }
  const ROTULO_ACAO_LAB = {
    codigo: 'Rodar código', texto: 'Analisar texto', matematica: 'Calcular',
    diagrama: 'Montar mapa', apresentacao: 'Ver prévia dos slides', caso: 'Organizar o caso',
    entrevista: 'Gerar perguntas', idiomas: 'Montar cartões', desafio: 'Ver desafio de hoje'
  };
  function labResumoHtml() {
    if (!pronto('labAttempts')) return '';
    const resumo = S.labAttempts.data.summary || {};
    const areas = lista(resumo.areas);
    if (!areas.length) return '';
    return '<section class="x2-painel"><span class="eyebrow"><i></i> Seu resumo de prática</span>' +
      '<h2>' + (Number(resumo.totalAttempts) || 0) + ' tentativa(s) salva(s)</h2>' +
      '<ul class="x2-lista-problemas">' + areas.map(a =>
        '<li><strong>' + esc(a.area) + '</strong>: ' + a.attempts + ' tentativa(s)' +
        (lista(a.tools).length ? ' · ferramentas: ' + esc(lista(a.tools).join(', ')) : '') +
        (a.bestScore != null ? ' · melhor pontuação registrada: ' + a.bestScore : '') +
        (a.totalMinutes ? ' · ' + a.totalMinutes + ' min registrados' : '') +
        (a.lastAt ? ' · última em ' + dataFmt(a.lastAt) : '') + '</li>').join('') + '</ul>' +
      (resumo.note ? '<p class="sub">' + esc(resumo.note) + '</p>' : '') + '</section>';
  }
  function viewLaboratorio() {
    carregar('labAttempts', 'laboratorio');
    const f = ferramenta(U.labTool);
    const tentativas = pronto('labAttempts') ? lista(S.labAttempts.data.attempts) : null;
    return raiz('laboratorio',
      pageHead('Laboratório', 'Aprender <em>fazendo</em>, com prova',
        'Ferramentas por área pra praticar de verdade. O que você salva vira evidência pessoal na sua conta — só você vê, sem compartilhamento e sem ranking.') +
      '<div class="x2-ferramentas" role="tablist" aria-label="Ferramentas do laboratório">' +
      FERRAMENTAS.map(t =>
        '<button type="button" role="tab" aria-selected="' + (U.labTool === t.id) + '" data-x2-lab-tool="' + t.id + '"' +
        (U.labTool === t.id ? ' class="ativo"' : '') + '>' + icone(t.icone) +
        '<span><strong>' + esc(t.titulo) + '</strong><small>' + esc(t.area) + '</small></span></button>').join('') + '</div>' +
      '<section class="x2-painel"><span class="eyebrow"><i></i> ' + esc(f.area) + '</span>' +
      '<h2>' + esc(f.titulo) + '</h2><p class="sub">' + esc(f.desc) + '</p>' +
      '<form id="x2LabForm">' +
      campoLab(f.id, 'titulo', 'Título desta prática', 'text', 'Ex.: ' + f.titulo + ' — ' + new Date().toLocaleDateString('pt-BR')) +
      labCamposHtml(f.id) +
      '<div class="acoes"><button type="button" class="btn" data-x2-lab-acao>' + esc(ROTULO_ACAO_LAB[f.id]) + '</button></div>' +
      '<div id="x2LabSaida" class="x2-saida" aria-live="polite">' + (U.labSaida[f.id] || '') + '</div>' +
      campoLab(f.id, 'reflexao', 'O que você aprendeu com isso?', 'textarea',
        'Uma ou duas frases honestas: o que funcionou, onde travou, o que faria diferente.', 3) +
      '<div class="acoes"><button type="submit" class="btn">' + icone('check') + ' Salvar como evidência pessoal</button></div>' +
      '<p class="sub" role="status">Rascunho guardado neste aparelho enquanto você escreve. A tentativa só existe depois de salvar na conta, e fica só pra você.</p>' +
      '</form></section>' +
      labResumoHtml() +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Suas tentativas</span>' +
      '<h2>O que você já praticou</h2></div></div>' +
      (tentativas === null ? estadoHtml('labAttempts', 'Abrindo suas tentativas…')
        : tentativas.length ? '<div class="grade">' + tentativas.map(ev =>
            '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(ev.area || ferramenta(ev.tool).area) + '</span>' +
            '<span class="selo">só você vê</span></div><h3>' + esc(ev.title || ferramenta(ev.tool).titulo) + '</h3>' +
            '<p>' + esc(ferramenta(ev.tool).titulo) + ' · ' + dataFmt(ev.createdAt) +
            (ev.score != null ? ' · pontuação ' + ev.score : '') +
            (ev.durationSeconds ? ' · ' + Math.round(ev.durationSeconds / 60) + ' min' : '') + '</p>' +
            (ev.reflection ? '<p>“' + esc(ev.reflection) + '”</p>' : '') +
            '<details class="x2-detalhes"><summary>Ver o que foi salvo</summary>' +
            (ev.input ? '<h4>Entrada</h4><pre class="x2-pre">' + esc(ev.input) + '</pre>' : '') +
            (ev.result ? '<h4>Resultado</h4><pre class="x2-pre">' + esc(ev.result) + '</pre>' : '') +
            (ev.evidence && ev.evidence !== ev.input ? '<h4>Evidência</h4><pre class="x2-pre">' + esc(ev.evidence) + '</pre>' : '') +
            '</details>' +
            '<div class="acoes">' +
            '<button type="button" class="btn secundario pequeno" data-x2-tentativa-apagar="' + esc(idDe(ev)) + '">Apagar</button>' +
            '</div></article>').join('') + '</div>'
          : vazioHtml('ferramentas', 'Nenhuma tentativa ainda', 'Usa uma ferramenta aqui em cima e salva: fica registrado o que você praticou, sem comparação com ninguém.')) +
      '</section>');
  }
  /* --- motores locais das ferramentas (resultado real, na tela) --- */
  function rodarCodigoJS(codigo, saidaEl) {
    saidaEl.innerHTML = '<p class="sub" role="status">Rodando…</p>';
    const fonte = 'var __linhas=[];' +
      'var console={log:function(){__linhas.push([].map.call(arguments,function(a){' +
      'try{return typeof a==="object"?JSON.stringify(a):String(a)}catch(e){return String(a)}}).join(" "))}};' +
      'onmessage=function(){try{' + '\n' + codigo + '\n' +
      '}catch(e){__linhas.push("Erro: "+(e&&e.message?e.message:e))}' +
      'postMessage(__linhas)};';
    let worker;
    try {
      worker = new Worker(URL.createObjectURL(new Blob([fonte], { type: 'text/javascript' })));
    } catch (e) {
      saidaEl.innerHTML = '<div class="aviso erro" role="alert">Este navegador não deixou rodar o código isolado. Seu código continua salvo no rascunho.</div>';
      return;
    }
    const limite = setTimeout(() => {
      worker.terminate();
      saidaEl.innerHTML = '<div class="aviso erro" role="alert"><strong>Passou de 2 segundos e parei.</strong> ' +
        'Provavelmente tem um laço que nunca termina (while/for). Revisa a condição de parada.</div>';
    }, 2000);
    worker.onmessage = e => {
      clearTimeout(limite); worker.terminate();
      const linhas = lista(e.data);
      U.labSaida.codigo = '<h3>Resultado</h3><pre class="x2-pre" aria-label="Saída do código">' +
        esc(linhas.length ? linhas.join('\n') : '(rodou sem imprimir nada — usa console.log pra ver valores)') + '</pre>';
      saidaEl.innerHTML = U.labSaida.codigo;
    };
    worker.onerror = e => {
      clearTimeout(limite); worker.terminate();
      saidaEl.innerHTML = '<div class="aviso erro" role="alert"><strong>Erro no código:</strong> ' + esc(e.message || 'sintaxe') + '</div>';
    };
    worker.postMessage('rodar');
  }
  function calcularExpressao(expr) {
    const tokens = [];
    let i = 0;
    const s = String(expr || '').replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        let n = '';
        while (i < s.length && /[0-9.]/.test(s[i])) n += s[i++];
        if (!/^\d*\.?\d+$/.test(n)) throw new Error('Número mal escrito: ' + n);
        tokens.push({ t: 'num', v: parseFloat(n) });
        continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        let nome = '';
        while (i < s.length && /[a-zA-Z]/.test(s[i])) nome += s[i++];
        tokens.push({ t: 'nome', v: nome.toLowerCase() });
        continue;
      }
      if ('+-*/^()'.includes(c)) { tokens.push({ t: c }); i++; continue; }
      throw new Error('Não reconheci o símbolo “' + c + '”. Usa números, + − * / ^ e parênteses.');
    }
    let pos = 0;
    const olhar = () => tokens[pos];
    function primario() {
      const tok = tokens[pos++];
      if (!tok) throw new Error('A expressão terminou no meio.');
      if (tok.t === 'num') return tok.v;
      if (tok.t === '-') return -primario();
      if (tok.t === '+') return primario();
      if (tok.t === '(') {
        const v = soma();
        if (!olhar() || olhar().t !== ')') throw new Error('Falta fechar um parêntese.');
        pos++;
        return v;
      }
      if (tok.t === 'nome') {
        if (tok.v === 'pi') return Math.PI;
        if (tok.v === 'e') return Math.E;
        const fns = { sqrt: Math.sqrt, abs: Math.abs, sen: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log };
        if (!fns[tok.v]) throw new Error('Não conheço “' + tok.v + '”. Funções: sqrt, abs, sen, cos, tan, log, ln; constantes: pi, e.');
        if (!olhar() || olhar().t !== '(') throw new Error(tok.v + ' precisa de parênteses: ' + tok.v + '(…).');
        pos++;
        const v = soma();
        if (!olhar() || olhar().t !== ')') throw new Error('Falta fechar o parêntese de ' + tok.v + '.');
        pos++;
        return fns[tok.v](v);
      }
      throw new Error('Expressão confusa perto de “' + tok.t + '”.');
    }
    function potencia() {
      let base = primario();
      if (olhar() && olhar().t === '^') { pos++; base = Math.pow(base, potencia()); }
      return base;
    }
    function produto() {
      let v = potencia();
      while (olhar() && (olhar().t === '*' || olhar().t === '/')) {
        const op = tokens[pos++].t;
        const d = potencia();
        if (op === '/' && d === 0) throw new Error('Divisão por zero não existe — revisa o denominador.');
        v = op === '*' ? v * d : v / d;
      }
      return v;
    }
    function soma() {
      let v = produto();
      while (olhar() && (olhar().t === '+' || olhar().t === '-')) {
        const op = tokens[pos++].t;
        v = op === '+' ? v + produto() : v - produto();
      }
      return v;
    }
    const resultado = soma();
    if (pos < tokens.length) throw new Error('Sobrou um pedaço da expressão que não entendi.');
    if (!isFinite(resultado) || isNaN(resultado)) throw new Error('O resultado não é um número válido (raiz de negativo, log de zero…).');
    return resultado;
  }
  const DESAFIOS = {
    'Matemática': ['Quanto é 15% de 240? Mostra a conta do seu jeito.', 'Um produto de R$ 80 teve 25% de desconto. Quanto você paga?', 'Se 3 cadernos custam R$ 27, quanto custam 7?'],
    'Português': ['Escreve 3 frases usando “porque”, “por que” e “porquê” corretamente.', 'Resume um texto que você leu hoje em exatamente 2 frases.', 'Troca os verbos de um parágrafo seu do passado pro presente.'],
    'Programação': ['Escreve um código que conte de 1 a 10 e marque os pares.', 'Cria uma função que receba um nome e devolva uma saudação.', 'Faz uma lista de 5 itens e imprime só os que começam com vogal.'],
    'Ciências': ['Explica por que a Lua muda de forma no céu, com suas palavras.', 'O que acontece com a água quando ferve? Descreve as etapas.', 'Por que o céu é azul de dia e laranja no pôr do sol?'],
    'Vida real': ['Monta a lista de compras da semana com preços estimados e soma tudo.', 'Explica pra alguém como conferir o troco de uma compra.', 'Organiza seus documentos importantes e anota onde cada um ficou.'],
    'Criatividade': ['Inventa um final diferente pra uma história que você conhece.', 'Descreve sua rua como se fosse cenário de filme, em 5 linhas.', 'Cria um personagem com nome, mania e um sonho — em 4 frases.']
  };
  function desafioDeHoje(area) {
    const listaDesafios = DESAFIOS[area] || DESAFIOS['Vida real'];
    const hoje = new Date();
    const diaDoAno = Math.floor((hoje - new Date(hoje.getFullYear(), 0, 0)) / 86400000);
    return listaDesafios[diaDoAno % listaDesafios.length];
  }
  function executarFerramenta(tool) {
    const saidaEl = $x('#x2LabSaida');
    if (!saidaEl) return;
    const d = U.labDraft[tool] || {};
    const mostrar = html => { U.labSaida[tool] = html; saidaEl.innerHTML = html; ligarSaidaLab(); };
    try {
      if (tool === 'codigo') { rodarCodigoJS(txt(d.codigo), saidaEl); return; }
      if (tool === 'texto') {
        const t = txt(d.texto);
        const palavras = t ? t.split(/\s+/).filter(Boolean).length : 0;
        const frases = t ? t.split(/[.!?…]+/).filter(x => x.trim()).length : 0;
        const paragrafosN = t ? t.split(/\n{2,}/).filter(x => x.trim()).length : 0;
        const media = frases ? (palavras / frases).toFixed(1).replace('.', ',') : '0';
        mostrar('<h3>Seu texto em números</h3><div class="stats">' +
          [['Palavras', palavras], ['Frases', frases], ['Parágrafos', paragrafosN], ['Palavras por frase', media]]
            .map(([l, v]) => '<div class="stat"><strong>' + v + '</strong><span>' + l + '</span></div>').join('') + '</div>' +
          '<p class="sub">' + (palavras === 0 ? 'Escreve alguma coisa primeiro — nem que seja uma frase torta. Depois a gente ajeita.'
            : Number(media.replace(',', '.')) > 28 ? 'Frases longas: tenta quebrar as maiores em duas. Quem lê agradece.'
            : 'Ritmo bom de leitura. Agora relê em voz alta: onde você tropeçar, provavelmente falta uma vírgula ou sobra uma palavra.') + '</p>');
        return;
      }
      if (tool === 'matematica') {
        const r = calcularExpressao(d.expressao);
        const bonito = Number.isInteger(r) ? String(r) : String(Math.round(r * 1e10) / 1e10).replace('.', ',');
        mostrar('<h3>Resultado</h3><p class="x2-resultado">' + esc(d.expressao) + ' = <strong>' + esc(bonito) + '</strong></p>' +
          (txt(d.raciocinio) ? '<p class="sub">Seu raciocínio ficou guardado junto da evidência. Confere: bateu com o cálculo?</p>'
            : '<p class="sub">Escreve seu raciocínio no campo acima antes de salvar — é ele que prova a aprendizagem, não só o número.</p>'));
        return;
      }
      if (tool === 'diagrama') {
        const central = txt(d.ideia) || 'Ideia central';
        const nos = {};
        const raizes = [];
        txt(d.ramos).split('\n').map(l => l.trim()).filter(Boolean).forEach(linha => {
          const partes = linha.split('>').map(p => p.trim()).filter(Boolean);
          let pai = null;
          partes.forEach(parte => {
            if (!nos[parte]) { nos[parte] = { nome: parte, filhos: [] }; if (!pai) raizes.push(nos[parte]); }
            if (pai && !pai.filhos.includes(nos[parte])) pai.filhos.push(nos[parte]);
            pai = nos[parte];
          });
        });
        const desenhar = no => '<li><span class="x2-no">' + esc(no.nome) + '</span>' +
          (no.filhos.length ? '<ul>' + no.filhos.map(desenhar).join('') + '</ul>' : '') + '</li>';
        mostrar('<h3>Mapa mental</h3><div class="x2-mapa"><p class="x2-no x2-no-central">' + esc(central) + '</p>' +
          (raizes.length ? '<ul>' + raizes.map(desenhar).join('') + '</ul>'
            : '<p class="sub">Escreve os ramos, um por linha. Usa “Pai &gt; Filho” pra ligar ideias.</p>') + '</div>');
        return;
      }
      if (tool === 'apresentacao') {
        const slides = txt(d.slides).split(/^\s*---\s*$/m).map(s => s.trim()).filter(Boolean);
        mostrar('<h3>Prévia — ' + slides.length + ' slide(s)</h3><div class="x2-slides">' +
          (slides.length ? slides.map((s, i) => {
            const linhas = s.split('\n').map(l => l.trim()).filter(Boolean);
            return '<article class="x2-slide"><small>Slide ' + (i + 1) + '</small><h4>' + esc(linhas[0] || '') + '</h4>' +
              linhas.slice(1).map(l => '<p>' + esc(l) + '</p>').join('') + '</article>';
          }).join('') : '<p class="sub">Escreve o primeiro slide e separa os próximos com uma linha de ---</p>') + '</div>');
        return;
      }
      if (tool === 'caso') {
        const linhas = (rotulo, valor) => txt(valor)
          ? '<h4>' + rotulo + '</h4><div class="x2-texto">' + paragrafos(valor) + '</div>' : '';
        mostrar('<h3>O caso organizado</h3>' +
          linhas('Situação', d.situacao) + linhas('Problema', d.problema) +
          (txt(d.hipoteses) ? '<h4>Hipóteses</h4><ul class="x2-lista-problemas">' +
            txt(d.hipoteses).split('\n').filter(Boolean).map(h => '<li>' + esc(h.trim()) + '</li>').join('') + '</ul>' : '') +
          linhas('Evidências', d.evidencias) + linhas('Decisão e próximo passo', d.decisao) +
          (!txt(d.problema) ? '<p class="sub">Começa pelo problema em uma frase — o resto se organiza em volta dele.</p>' : ''));
        return;
      }
      if (tool === 'entrevista') {
        const tema = txt(d.tema) || 'a vaga';
        const perguntas = [
          'Me conta de você: o que você já fez que tem a ver com ' + tema + '?',
          'Qual foi um problema difícil que você resolveu? Como resolveu?',
          'O que você sabe fazer bem e pode provar com um exemplo?',
          'Onde você quer estar daqui a um ano — e o que está fazendo pra isso?',
          'O que você ainda não sabe sobre ' + tema + ' e como pretende aprender?',
          'Por que você, e não outra pessoa? (sem decorar frase pronta)'
        ];
        mostrar('<h3>Perguntas pra treinar</h3><ol class="x2-lista-problemas">' +
          perguntas.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol>' +
          '<p class="sub">Responde no campo abaixo, uma resposta por pergunta, com exemplo real. Depois salva como evidência do treino.</p>');
        return;
      }
      if (tool === 'idiomas') {
        const pares = [...txt(d.frases).split('\n'), ...txt(d.vocabulario).split('\n')]
          .map(l => l.split('=').map(p => p.trim())).filter(p => p.length === 2 && p[0] && p[1]);
        mostrar('<h3>Cartões de memória (' + pares.length + ')</h3>' +
          (pares.length ? '<div class="x2-cartoes">' + pares.map(([frente, verso]) =>
            '<button type="button" class="x2-cartao-memoria" data-x2-virar aria-label="Cartão: ' + esc(frente) + '. Toca pra virar">' +
            '<span class="x2-cartao-frente">' + esc(frente) + '</span>' +
            '<span class="x2-cartao-verso" hidden>' + esc(verso) + '</span>' +
            '<small>toca pra virar</small></button>').join('') + '</div>'
            : '<p class="sub">Escreve linhas no formato “frase = significado” pra montar os cartões.</p>'));
        return;
      }
      if (tool === 'desafio') {
        const area = txt(d.area) || 'Matemática';
        mostrar('<h3>Desafio de hoje — ' + esc(area) + '</h3>' +
          '<div class="aviso info"><strong>' + esc(desafioDeHoje(area)) + '</strong></div>' +
          '<p class="sub">Responde no campo abaixo e marca como foi pra você. Travar também é informação: mostra onde a AXIA deve ajudar.</p>');
        return;
      }
    } catch (e) {
      mostrar('<div class="aviso erro" role="alert"><strong>Não deu:</strong> ' + esc(e.message) + '</div>');
    }
  }
  function ligarSaidaLab() {
    $$x('[data-x2-virar]').forEach(b => b.onclick = () => {
      const frente = b.querySelector('.x2-cartao-frente'), verso = b.querySelector('.x2-cartao-verso');
      const virado = !verso.hidden;
      verso.hidden = virado; frente.hidden = !virado;
      b.classList.toggle('virado', !virado);
    });
  }
  function textoDaSaidaLab(tool) {
    const html = U.labSaida[tool] || '';
    if (!html) return '';
    const molde = document.createElement('div');
    molde.innerHTML = html;
    return txt(molde.textContent).slice(0, 4000);
  }
  function bindLaboratorio() {
    $$x('[data-x2-lab-tool]').forEach(b => b.onclick = () => {
      U.labTool = b.dataset.x2LabTool;
      atualizar('laboratorio');
    });
    $$x('[data-x2-lab-campo]').forEach(campo => {
      const guardar = () => {
        U.labDraft[U.labTool] = U.labDraft[U.labTool] || {};
        U.labDraft[U.labTool][campo.dataset.x2LabCampo] = campo.value;
        salvarRascunhoLab();
      };
      campo.addEventListener('input', guardar);
      campo.addEventListener('change', guardar);
    });
    $$x('input[name="x2lab-desafio-auto"]').forEach(r => r.onchange = () => {
      U.labDraft.desafio = U.labDraft.desafio || {};
      U.labDraft.desafio.autoavaliacao = r.value;
      salvarRascunhoLab();
    });
    $$x('[data-x2-lab-acao]').forEach(b => b.onclick = () => executarFerramenta(U.labTool));
    ligarSaidaLab();
    const form = $x('#x2LabForm');
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      const f = ferramenta(U.labTool);
      const d = { ...(U.labDraft[U.labTool] || {}) };
      const titulo = txt(d.titulo) || (f.titulo + ' — ' + new Date().toLocaleDateString('pt-BR'));
      const reflexao = txt(d.reflexao);
      delete d.titulo; delete d.reflexao;
      const entrada = Object.entries(d)
        .filter(([, v]) => txt(v))
        .map(([k, v]) => k + ': ' + txt(v)).join('\n\n').slice(0, 4000);
      if (!entrada) { toast('Faz a prática primeiro — evidência vazia não prova nada.'); return; }
      const resultado = textoDaSaidaLab(U.labTool);
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/lab/attempts', {
          area: U.labTool === 'desafio' && txt(d.area) ? txt(d.area) : f.area,
          tool: f.id,
          title: titulo,
          input: entrada,
          result: resultado,
          evidence: (entrada + (resultado ? '\n\nResultado:\n' + resultado : '')).slice(0, 2000),
          reflection: reflexao
        }), 'Tentativa salva como evidência pessoal. Ficou registrada a sua prática.');
      if (r) await carregar('labAttempts', 'laboratorio', true);
    };
    $$x('[data-x2-tentativa-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar esta tentativa?', 'Ela sai do seu registro de práticas.', 'Apagar', async () => {
        const r = await acao(null, () => del('/api/social/lab/attempts/' + enc(b.dataset.x2TentativaApagar)), 'Tentativa apagada.');
        if (r) await carregar('labAttempts', 'laboratorio', true);
      }));
  }

  /* ============================================================
     OBJETIVOS — goal com steps: meta, validação e evidência
     vivem em cada etapa. Progresso vem do servidor.
     ============================================================ */
  const STATUS_ETAPA = {
    pendente: 'pendente', 'em-progresso': 'em progresso',
    concluida: 'concluída', bloqueada: 'bloqueada'
  };
  const VALIDACOES_ETAPA = {
    manual: 'Manual — eu confirmo',
    evidencia: 'Evidência — registro o que fiz',
    exercicio: 'Exercício — demonstro fazendo',
    texto: 'Texto — explico com minhas palavras'
  };
  function progressoObjetivo(g) {
    if (g.progress) return {
      feito: Number(g.progress.done) || 0,
      total: Number(g.progress.total) || 0,
      percent: Number(g.progress.percent) || 0,
      status: g.progress.status || g.status || 'nao-iniciado'
    };
    const passos = lista(g.steps);
    const feito = passos.filter(p => p.status === 'concluida').length;
    return { feito, total: passos.length, percent: pct(feito, passos.length), status: g.status || '' };
  }
  const ROTULO_STATUS_OBJETIVO = {
    'nao-iniciado': 'não iniciado', 'em-progresso': 'em progresso', concluido: 'concluído'
  };
  function etapaHtml(p, i, total) {
    const validacao = p.validation || { type: 'manual', description: '' };
    return '<li class="x2-passo x2-passo-' + esc(p.status || 'pendente') + '">' +
      '<label class="x2-check"><input type="checkbox" data-x2-passo-feito="' + esc(idDe(p)) + '"' +
      (p.status === 'concluida' ? ' checked' : '') + '> <span>' + esc(p.title) +
      (p.meta ? ' <small class="sub">meta: ' + esc(p.meta) + '</small>' : '') +
      (p.targetDate ? ' <small class="sub">até ' + dataFmt(p.targetDate) + '</small>' : '') +
      ' <span class="selo">' + esc(STATUS_ETAPA[p.status] || p.status || 'pendente') + '</span></span></label>' +
      '<span class="x2-acoes-miudas">' +
      (p.status !== 'em-progresso' && p.status !== 'concluida'
        ? '<button type="button" data-x2-passo-status="' + esc(idDe(p)) + ':em-progresso">Estou nisso</button>' : '') +
      (p.status !== 'bloqueada' && p.status !== 'concluida'
        ? '<button type="button" data-x2-passo-status="' + esc(idDe(p)) + ':bloqueada">Travei</button>' : '') +
      (p.status === 'bloqueada'
        ? '<button type="button" data-x2-passo-status="' + esc(idDe(p)) + ':pendente">Destravar</button>' : '') +
      (i > 0 ? '<button type="button" data-x2-passo-mover="' + esc(idDe(p)) + ':-1" aria-label="Subir etapa">Subir</button>' : '') +
      (i < total - 1 ? '<button type="button" data-x2-passo-mover="' + esc(idDe(p)) + ':1" aria-label="Descer etapa">Descer</button>' : '') +
      '<button type="button" data-x2-passo-apagar="' + esc(idDe(p)) + '">Apagar</button></span>' +
      '<details class="x2-detalhes" style="flex-basis:100%"><summary>Meta, validação e evidência</summary>' +
      '<form data-x2-passo-form="' + esc(idDe(p)) + '">' +
      '<label for="x2ptitulo-' + esc(idDe(p)) + '">Etapa</label>' +
      '<input type="text" id="x2ptitulo-' + esc(idDe(p)) + '" maxlength="240" required value="' + esc(p.title) + '">' +
      '<label for="x2pdesc-' + esc(idDe(p)) + '">Descrição (opcional)</label>' +
      '<textarea id="x2pdesc-' + esc(idDe(p)) + '" rows="2" maxlength="1500">' + esc(p.description || '') + '</textarea>' +
      '<div class="x2-duas-colunas"><div><label for="x2pmeta-' + esc(idDe(p)) + '">Meta mensurável</label>' +
      '<input type="text" id="x2pmeta-' + esc(idDe(p)) + '" maxlength="400" value="' + esc(p.meta || '') + '" placeholder="Ex.: 20 min por dia, 5 dias"></div>' +
      '<div><label for="x2pdata-' + esc(idDe(p)) + '">Data alvo (opcional)</label>' +
      '<input type="date" id="x2pdata-' + esc(idDe(p)) + '" value="' + dataInputFmt(p.targetDate) + '"></div></div>' +
      '<div class="x2-duas-colunas"><div><label for="x2pvalidacao-' + esc(idDe(p)) + '">Como validar</label>' +
      '<select id="x2pvalidacao-' + esc(idDe(p)) + '">' +
      Object.entries(VALIDACOES_ETAPA).map(([v, l]) =>
        '<option value="' + v + '"' + (validacao.type === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') +
      '</select></div>' +
      '<div><label for="x2pstatus-' + esc(idDe(p)) + '">Status</label>' +
      '<select id="x2pstatus-' + esc(idDe(p)) + '">' +
      Object.entries(STATUS_ETAPA).map(([v, l]) =>
        '<option value="' + v + '"' + (p.status === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') +
      '</select></div></div>' +
      '<label for="x2pvaliddesc-' + esc(idDe(p)) + '">O que conta como validação</label>' +
      '<input type="text" id="x2pvaliddesc-' + esc(idDe(p)) + '" maxlength="600" value="' + esc(validacao.description || '') + '" placeholder="Ex.: foto da peça pronta, texto explicando, exercício certo">' +
      '<label for="x2pevidencia-' + esc(idDe(p)) + '">Evidência registrada</label>' +
      '<textarea id="x2pevidencia-' + esc(idDe(p)) + '" rows="2" maxlength="2000" placeholder="Conta o que você fez / onde está a prova">' + esc(p.evidence || '') + '</textarea>' +
      (validacao.type !== 'manual'
        ? '<p class="sub">Esta etapa pede validação (' + esc(VALIDACOES_ETAPA[validacao.type] || validacao.type) +
          '): pra concluir, a evidência precisa estar registrada.</p>' : '') +
      '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar etapa</button></div>' +
      '</form></details></li>';
  }
  function objetivoDetalheHtml(g) {
    const prog = progressoObjetivo(g);
    const passos = lista(g.steps);
    const proximo = passos.find(p => p.status !== 'concluida');
    return '<section class="x2-painel" aria-label="Objetivo selecionado">' +
      '<div class="cartao-topo"><span class="area">Objetivo</span>' +
      '<span class="selo">' + esc(ROTULO_STATUS_OBJETIVO[prog.status] || prog.status || 'não iniciado') + '</span></div>' +
      '<h2>' + esc(g.title) + '</h2>' +
      (g.description ? '<p class="sub">' + esc(g.description) + '</p>' : '') +
      (g.deadline ? '<p class="sub">Prazo que você escolheu: ' + dataFmt(g.deadline) + '</p>' : '') +
      barraHtml(prog.percent, 'Progresso do objetivo') +
      '<p class="sub">' + (prog.total
        ? prog.feito + ' de ' + prog.total + ' etapa(s) concluída(s) (' + prog.percent + '%)'
        : 'Ainda sem etapas: adiciona a primeira aqui embaixo, pequenininha.') + '</p>' +
      (proximo ? '<div class="aviso ok"><strong>Próxima etapa:</strong> ' + esc(proximo.title) +
        (proximo.meta ? ' · meta: ' + esc(proximo.meta) : '') +
        (proximo.targetDate ? ' · até ' + dataFmt(proximo.targetDate) : '') + '</div>' : '') +
      '<h3>Caminho</h3>' +
      (passos.length
        ? '<ol class="x2-caminho">' + passos.map((p, i) => etapaHtml(p, i, passos.length)).join('') + '</ol>'
        : '<p class="sub">Nenhuma etapa ainda.</p>') +
      '<form id="x2NovoPasso" class="x2-subpainel"><h3>Nova etapa</h3>' +
      '<label for="x2PassoTitulo">Etapa</label>' +
      '<input type="text" id="x2PassoTitulo" maxlength="240" required placeholder="Ex.: Estudar 20 min por dia esta semana">' +
      '<div class="x2-duas-colunas"><div><label for="x2PassoMeta">Meta mensurável (opcional)</label>' +
      '<input type="text" id="x2PassoMeta" maxlength="400" placeholder="Ex.: 5 dias seguidos"></div>' +
      '<div><label for="x2PassoData">Data alvo (opcional)</label><input type="date" id="x2PassoData"></div></div>' +
      '<div class="x2-duas-colunas"><div><label for="x2PassoValidacao">Como validar</label><select id="x2PassoValidacao">' +
      Object.entries(VALIDACOES_ETAPA).map(([v, l]) => '<option value="' + v + '">' + esc(l) + '</option>').join('') +
      '</select></div>' +
      '<div><label for="x2PassoValidDesc">O que conta como validação</label>' +
      '<input type="text" id="x2PassoValidDesc" maxlength="600" placeholder="Ex.: registro no laboratório"></div></div>' +
      '<div class="acoes"><button type="submit" class="btn secundario">Adicionar etapa</button></div></form>' +
      '<details class="x2-detalhes"><summary>Editar objetivo</summary>' +
      '<form id="x2EditarObjetivo">' +
      '<label for="x2ObjTituloEditar">O que você quer alcançar?</label>' +
      '<input type="text" id="x2ObjTituloEditar" maxlength="240" required value="' + esc(g.title) + '">' +
      '<label for="x2ObjDescEditar">Descrição / por quê</label>' +
      '<textarea id="x2ObjDescEditar" rows="2" maxlength="2000">' + esc(g.description || '') + '</textarea>' +
      '<label for="x2ObjDataEditar">Prazo (opcional)</label>' +
      '<input type="date" id="x2ObjDataEditar" value="' + dataInputFmt(g.deadline) + '">' +
      '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar objetivo</button></div></form></details>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-x2-objetivo-apagar>Apagar objetivo</button></div>' +
      '</section>';
  }
  function viewObjetivos() {
    carregar('goals', 'objetivos');
    carregar('convSettings', 'objetivos');
    carregar('artifacts', 'objetivos');
    const estado = globalX('state') || {};
    const antigos = lista(estado.goals).filter(g => typeof g === 'string' && txt(g));
    let corpo = '';
    if (!pronto('goals')) corpo = estadoHtml('goals', 'Abrindo seus objetivos…');
    else {
      const objetivos = lista(S.goals.data.goals);
      const selecionado = objetivos.find(g => String(idDe(g)) === String(U.objetivoSel)) || objetivos[0] || null;
      if (selecionado) U.objetivoSel = idDe(selecionado);
      const titulos = objetivos.map(g => txt(g.title).toLowerCase());
      const praTrazer = antigos.filter(g => !titulos.includes(txt(g).toLowerCase()));
      corpo =
        (praTrazer.length ? '<section class="x2-painel"><span class="eyebrow"><i></i> Do seu espaço</span>' +
          '<h2>Objetivos que você já tinha anotado</h2>' +
          '<p class="sub">Eles eram só textos guardados. Traz pra cá pra ganharem etapas, metas e progresso de verdade.</p>' +
          praTrazer.map(g => '<div class="x2-linha-importar"><span>' + icone('alvo') + ' ' + esc(g) + '</span>' +
            '<button type="button" class="btn secundario pequeno" data-x2-importar-objetivo="' + esc(g) + '">Trazer pra cá</button></div>').join('') +
          '</section>' : '') +
        (objetivos.length ? '<div class="grade">' + objetivos.map((g, gi) => {
            const prog = progressoObjetivo(g);
            return '<article class="cartao' + (selecionado && String(idDe(g)) === String(idDe(selecionado)) ? ' x2-selecionado' : '') + '">' +
              '<div class="cartao-topo"><span class="area">Objetivo</span>' +
              '<span class="selo">' + prog.percent + '%</span></div>' +
              '<h3>' + esc(g.title) + '</h3>' +
              (g.description ? '<p>' + esc(g.description) + '</p>' : '') +
              barraHtml(prog.percent, 'Progresso de ' + g.title) +
              '<p class="sub">' + prog.feito + ' de ' + prog.total + ' etapa(s) concluída(s)' +
              (g.deadline ? ' · até ' + dataFmt(g.deadline) : '') + '</p>' +
              '<div class="acoes"><button type="button" class="btn secundario" data-x2-objetivo-ver="' + esc(idDe(g)) + '">Ver caminho</button>' +
              (gi > 0 ? '<button type="button" class="btn secundario pequeno" data-x2-objetivo-mover="' + esc(idDe(g)) + ':-1">Subir</button>' : '') +
              (gi < objetivos.length - 1 ? '<button type="button" class="btn secundario pequeno" data-x2-objetivo-mover="' + esc(idDe(g)) + ':1">Descer</button>' : '') +
              '</div></article>';
          }).join('') + '</div>'
          : vazioHtml('alvo', 'Nenhum objetivo ainda', 'Um objetivo de verdade tem etapas com meta, validação e evidência — não é só uma frase guardada. Cria o primeiro aqui embaixo.')) +
        (selecionado ? objetivoDetalheHtml(selecionado) : '');
    }
    return raiz('objetivos',
      pageHead('Objetivos reais', 'Onde você quer <em>chegar</em>',
        'Objetivo com caminho passo a passo: cada etapa tem meta, jeito de validar e evidência. Só você vê seu progresso — sem ranking e sem comparação.') +
      corpo +
      '<section class="x2-painel"><span class="eyebrow"><i></i> Novo objetivo</span>' +
      '<h2>Um objetivo de cada vez, do seu tamanho</h2>' +
      '<form id="x2NovoObjetivo">' +
      '<label for="x2ObjTitulo">O que você quer alcançar?</label>' +
      '<input type="text" id="x2ObjTitulo" maxlength="240" required placeholder="Ex.: Passar no concurso da prefeitura">' +
      '<label for="x2ObjDescricao">Descrição / por quê (isso te segura nos dias difíceis)</label>' +
      '<textarea id="x2ObjDescricao" rows="2" maxlength="2000" placeholder="Ex.: Pra ter renda estável e estudar tranquila"></textarea>' +
      '<label for="x2ObjData">Prazo (opcional)</label><input type="date" id="x2ObjData">' +
      '<div class="acoes"><button type="submit" class="btn">' + icone('alvo') + ' Criar objetivo</button></div></form></section>' +
      conversaPainelHtml());
  }
  function bindObjetivos() {
    const recarregar = async () => carregar('goals', 'objetivos', true);
    const base = () => '/api/social/goals/' + enc(U.objetivoSel || '');
    $$x('[data-x2-objetivo-ver]').forEach(b => b.onclick = () => {
      U.objetivoSel = b.dataset.x2ObjetivoVer;
      atualizar('objetivos');
      const el = $x('[aria-label="Objetivo selecionado"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $$x('[data-x2-objetivo-mover]').forEach(b => b.onclick = async () => {
      const [id, dir] = b.dataset.x2ObjetivoMover.split(/:(-?\d+)$/);
      const ids = lista(S.goals.data.goals).map(g => String(idDe(g)));
      const i = ids.indexOf(String(id)), j = i + Number(dir);
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      const r = await acao(b, () => put('/api/social/goals/reorder', { goalIds: ids }),
        'Ordem dos objetivos salva.');
      if (r) await recarregar();
    });
    $$x('[data-x2-importar-objetivo]').forEach(b => b.onclick = async () => {
      const r = await acao(b, () => post('/api/social/goals', { title: b.dataset.x2ImportarObjetivo }),
        'Objetivo trazido. Agora monta o caminho dele.');
      if (r && r.goal) U.objetivoSel = idDe(r.goal);
      if (r) await recarregar();
    });
    const novo = $x('#x2NovoObjetivo');
    if (novo) novo.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () => post('/api/social/goals', {
        title: txt($x('#x2ObjTitulo').value),
        description: txt($x('#x2ObjDescricao').value),
        deadline: $x('#x2ObjData').value || null,
        steps: []
      }), 'Objetivo criado. Bora montar o caminho.');
      if (r && r.goal) U.objetivoSel = idDe(r.goal);
      if (r) await recarregar();
    };
    const editar = $x('#x2EditarObjetivo');
    if (editar) editar.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () => put(base(), {
        title: txt($x('#x2ObjTituloEditar').value),
        description: txt($x('#x2ObjDescEditar').value),
        deadline: $x('#x2ObjDataEditar').value || null
      }), 'Objetivo salvo.');
      if (r) await recarregar();
    };
    const passo = $x('#x2NovoPasso');
    if (passo) passo.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post(base() + '/steps', {
          title: txt($x('#x2PassoTitulo').value),
          meta: txt($x('#x2PassoMeta').value),
          targetDate: $x('#x2PassoData').value || null,
          validation: {
            type: $x('#x2PassoValidacao').value,
            description: txt($x('#x2PassoValidDesc').value)
          },
          status: 'pendente'
        }), 'Etapa adicionada ao caminho.');
      if (r) await recarregar();
    };
    $$x('[data-x2-passo-form]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2PassoForm;
      const q = s => $x('#' + s + CSS.escape(id));
      const r = await acao(f.querySelector('[type="submit"]'),
        () => put(base() + '/steps/' + enc(id), {
          title: txt(q('x2ptitulo-').value),
          description: txt(q('x2pdesc-').value),
          meta: txt(q('x2pmeta-').value),
          targetDate: q('x2pdata-').value || null,
          validation: {
            type: q('x2pvalidacao-').value,
            description: txt(q('x2pvaliddesc-').value)
          },
          status: q('x2pstatus-').value,
          evidence: txt(q('x2pevidencia-').value)
        }), 'Etapa salva.');
      if (r) await recarregar();
    });
    $$x('[data-x2-passo-feito]').forEach(c => c.onchange = async () => {
      const id = c.dataset.x2PassoFeito;
      const campoEvidencia = $x('#x2pevidencia-' + CSS.escape(id));
      const corpo = { status: c.checked ? 'concluida' : 'pendente' };
      if (campoEvidencia && txt(campoEvidencia.value)) corpo.evidence = txt(campoEvidencia.value);
      const r = await acao(null, () => put(base() + '/steps/' + enc(id), corpo),
        c.checked ? 'Etapa concluída. Isso conta.' : 'Etapa reaberta, sem culpa.');
      if (r) await recarregar();
      else { c.checked = !c.checked; toast('Se a etapa pede validação, registra a evidência em “Meta, validação e evidência” antes de concluir.'); }
    });
    $$x('[data-x2-passo-status]').forEach(b => b.onclick = async () => {
      const [id, status] = b.dataset.x2PassoStatus.split(/:([a-z-]+)$/);
      const r = await acao(b, () => put(base() + '/steps/' + enc(id), { status }),
        status === 'em-progresso' ? 'Marcado: você está nisso agora.'
          : status === 'bloqueada' ? 'Marcado como travada. Sem culpa — depois a gente destrava.'
          : 'Etapa destravada.');
      if (r) await recarregar();
    });
    $$x('[data-x2-passo-mover]').forEach(b => b.onclick = async () => {
      const [id, dir] = b.dataset.x2PassoMover.split(/:(-?\d+)$/);
      const objetivo = lista(S.goals.data.goals)
        .find(g => String(idDe(g)) === String(U.objetivoSel));
      if (!objetivo) return;
      const ids = lista(objetivo.steps).map(p => String(idDe(p)));
      const i = ids.indexOf(String(id)), j = i + Number(dir);
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      const r = await acao(b, () => post(base() + '/reorder', { stepIds: ids }),
        'Ordem das etapas salva.');
      if (r) await recarregar();
    });
    $$x('[data-x2-passo-apagar]').forEach(b => b.onclick = async () => {
      const r = await acao(b, () => del(base() + '/steps/' + enc(b.dataset.x2PassoApagar)), 'Etapa apagada.');
      if (r) await recarregar();
    });
    $$x('[data-x2-objetivo-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar este objetivo?', 'Caminho, metas e evidências dele somem.', 'Apagar objetivo', async () => {
        const r = await acao(null, () => del(base()), 'Objetivo apagado.');
        if (r) { U.objetivoSel = null; await recarregar(); }
      }));
  }

  /* ============================================================
     CONVERSA VIRANDO APRENDIZAGEM — settings/analyze/transform/
     artifacts do servidor. A análise é extração local
     determinística (frequência de termos + frases da conversa),
     declarada na resposta: nenhuma IA é fingida aqui.
     ============================================================ */
  const TIPOS_ARTEFATO = {
    resumo: 'Resumo', material: 'Material de estudo', mapa: 'Mapa de temas',
    curiosidades: 'Curiosidades pra investigar', aula: 'Aula',
    minicurso: 'Minicurso', curso: 'Curso (rascunho)', trilha: 'Trilha',
    projeto: 'Projeto'
  };
  const CHAVE_SUGESTAO = 'axjlearn-x2-sugestao-conversa';
  const dispensadas = new Set();
  function settingsConversa() {
    if (pronto('convSettings')) return S.convSettings.data.settings || {};
    const s = socialMe();
    return (s && s.conversationSettings) || {};
  }
  function sugestaoLigada() {
    const settings = settingsConversa();
    if (settings.suggestionsEnabled === false) return false;
    if (settings.suggestionsEnabled === true) return true;
    try {
      const local = localStorage.getItem(CHAVE_SUGESTAO);
      if (local === 'off') return false;
      if (local === 'on') return true;
    } catch (e) {}
    return true;
  }
  async function definirSugestao(ligada, discreta) {
    const corpo = { suggestionsEnabled: !!ligada };
    if (discreta !== undefined) corpo.discreet = !!discreta;
    const r = await acao(null, () => put('/api/social/conversation/settings', corpo));
    if (r) {
      try { localStorage.setItem(CHAVE_SUGESTAO, ligada ? 'on' : 'off'); } catch (e) {}
      S.convSettings.data = { ok: true, settings: r.settings };
      S.convSettings.status = 'ok';
      if (pronto('me') && S.me.data.social) S.me.data.social.conversationSettings = r.settings;
    }
    return r;
  }
  function detectarConversa(texto) {
    const t = txt(texto);
    if (!sugestaoLigada() || t.length < 25) return false;
    if (dispensadas.has(t.slice(0, 120))) return false;
    return /\?/.test(t) ||
      /\b(como|por ?que|o que|qual|quero aprender|me ensina|me explica|não entendi|nao entendi|preciso estudar|quero passar|como faz)\b/i.test(t);
  }
  function sugestaoConversaHtml(texto) {
    if (!detectarConversa(texto)) return '';
    const resumo = txt(texto).length > 90 ? txt(texto).slice(0, 89) + '…' : txt(texto);
    return '<aside class="x2-sugestao" data-x2-sugestao aria-label="Sugestão de aprendizagem">' +
      '<p>' + icone('faisca') + ' <span>Isso que você perguntou pode virar material de estudo guardado na sua conta: <em>“' + esc(resumo) + '”</em></span></p>' +
      '<div class="acoes">' +
      [['aula', 'Virar aula'], ['minicurso', 'Virar minicurso'], ['trilha', 'Virar trilha'], ['material', 'Virar material']]
        .map(([kind, rotulo]) => '<button type="button" class="btn secundario pequeno" data-x2-transformar="' + kind + '">' + rotulo + '</button>').join('') +
      '<button type="button" class="btn secundario pequeno" data-x2-sugestao-dispensar>Agora não</button>' +
      '<button type="button" class="x2-link-discreto" data-x2-sugestao-desligar>Não sugerir mais</button>' +
      '</div><textarea class="sr" data-x2-sugestao-texto aria-hidden="true" tabindex="-1">' + esc(texto) + '</textarea></aside>';
  }
  const mensagensDe = texto => [{ role: 'user', content: txt(texto) }];
  async function transformarConversa(texto, type, btn, titulo) {
    const corpo = { messages: mensagensDe(texto), type };
    if (txt(titulo)) corpo.title = txt(titulo);
    const r = await acao(btn, () => post('/api/social/conversation/transform', corpo));
    if (!r) return null;
    const artefato = r.artifact || {};
    toast('Pronto: “' + (artefato.title || 'material') + '” ficou salvo como artefato privado na sua conta.');
    U.artefatoSel = artefato;
    S.artifacts.status = 'idle'; S.artifacts.data = null;
    goX('objetivos');
    return r;
  }
  function ligarSugestao(raizEl) {
    const escopo = raizEl || document;
    escopo.querySelectorAll('[data-x2-sugestao]').forEach(card => {
      if (card.dataset.x2Ligado) return;
      card.dataset.x2Ligado = '1';
      const campo = card.querySelector('[data-x2-sugestao-texto]');
      const texto = campo ? campo.value : '';
      card.querySelectorAll('[data-x2-transformar]').forEach(b => b.onclick = async () => {
        const r = await transformarConversa(texto, b.dataset.x2Transformar, b);
        if (r) card.remove();
      });
      const dispensar = card.querySelector('[data-x2-sugestao-dispensar]');
      if (dispensar) dispensar.onclick = () => { dispensadas.add(txt(texto).slice(0, 120)); card.remove(); };
      const desligar = card.querySelector('[data-x2-sugestao-desligar]');
      if (desligar) desligar.onclick = async () => {
        const r = await definirSugestao(false);
        card.remove();
        toast(r
          ? 'Sugestões desligadas na sua conta. Dá pra religar em Comunidade › Minha privacidade.'
          : 'Não consegui desligar no servidor agora.');
      };
    });
  }
  function montarSugestaoConversa(elemento, texto) {
    if (!elemento || !detectarConversa(texto)) return false;
    const molde = document.createElement('div');
    molde.innerHTML = sugestaoConversaHtml(texto);
    const card = molde.firstElementChild;
    if (!card) return false;
    elemento.appendChild(card);
    ligarSugestao(elemento);
    return true;
  }
  function analiseConversaHtml() {
    if (U.conversaErro)
      return '<div class="aviso erro" role="alert">' + esc(U.conversaErro) + '</div>';
    const r = U.conversaAnalise;
    if (!r) return '';
    if (r.enabled === false)
      return '<div class="aviso info" role="note">' + esc(r.note ||
        'Sugestões desligadas: nada foi analisado nem guardado. Transformar manualmente continua disponível.') + '</div>';
    const a = r.analysis || {};
    return '<section class="x2-subpainel" aria-label="Análise da conversa">' +
      '<h3>O que apareceu na conversa</h3>' +
      (r.suggestion ? '<p>' + esc(r.suggestion.text) + '</p>' : '') +
      (r.note ? '<p class="sub">' + esc(r.note) + '</p>' : '') +
      (lista(a.themes).length
        ? '<p><strong>Temas:</strong> ' + lista(a.themes)
            .map(t => esc(t.term) + ' (' + t.count + '×)').join(' · ') + '</p>' : '') +
      (lista(a.phrases).length
        ? '<p><strong>Frases que se repetem:</strong> ' + lista(a.phrases)
            .map(p => esc(p.phrase)).join(' · ') + '</p>' : '') +
      (lista(a.questions).length
        ? '<h4>Perguntas da conversa</h4><ul class="x2-lista-problemas">' +
          lista(a.questions).map(q => '<li>' + esc(q) + '</li>').join('') + '</ul>' : '') +
      (lista(a.keySentences).length
        ? '<h4>Frases-chave (da própria conversa)</h4><ul class="x2-lista-problemas">' +
          lista(a.keySentences).map(s => '<li>' + esc(s.text) + '</li>').join('') + '</ul>' : '') +
      (a.method ? '<p class="sub">Método: ' + esc(a.method) + '</p>' : '') +
      (lista(a.suggestedTypes).length
        ? '<p class="sub">Formatos sugeridos: ' + lista(a.suggestedTypes)
            .map(t => esc(TIPOS_ARTEFATO[t] || t)).join(', ') + '.</p>' : '') +
      '</section>';
  }
  function artefatoHtml(a) {
    if (!a) return '';
    return '<section class="x2-subpainel" aria-label="Artefato selecionado">' +
      '<div class="cartao-topo"><span class="area">' + esc(TIPOS_ARTEFATO[a.type] || a.type || 'Artefato') + '</span>' +
      '<span class="selo">privado</span></div>' +
      '<h3>' + esc(a.title) + '</h3>' +
      (lista(a.themes).length
        ? '<p class="sub">Temas: ' + lista(a.themes)
            .map(t => esc(t.term || t)).join(', ') + '</p>' : '') +
      (a.body ? '<div class="x2-texto">' + paragrafos(a.body) + '</div>' : '') +
      (a.method ? '<p class="sub">Método: ' + esc(a.method) + '</p>' : '') +
      '<p class="sub">Artefato privado da sua conta. As mensagens originais não foram guardadas.</p>' +
      '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-artefato-apagar="' +
      esc(idDe(a)) + '">Apagar artefato</button></div></section>';
  }
  function conversaPainelHtml() {
    const settings = settingsConversa();
    const artefatos = pronto('artifacts') ? lista(S.artifacts.data.artifacts) : null;
    return '<section class="x2-painel"><span class="eyebrow"><i></i> Da conversa pra aprendizagem</span>' +
      '<h2>Perguntou, virou estudo</h2>' +
      '<p class="sub">Quando surge uma dúvida boa, dá pra transformar a conversa em material guardado na sua conta. ' +
      'A análise é extração simples e declarada — temas e frases da própria conversa, sem inventar fato novo e sem fingir IA. ' +
      'A sugestão automática é discreta e desligável; transformar manualmente funciona mesmo desligada.</p>' +
      '<label class="x2-check"><input type="checkbox" id="x2SugestaoToggle"' +
      (settings.suggestionsEnabled !== false ? ' checked' : '') + '> Mostrar essa sugestão nas conversas</label>' +
      '<label class="x2-check"><input type="checkbox" id="x2SugestaoDiscreta"' +
      (settings.discreet !== false ? ' checked' : '') + '> Sugestão discreta</label>' +
      '<form id="x2TransformarForm"><label for="x2TransformarTexto">Trecho da conversa</label>' +
      '<textarea id="x2TransformarTexto" rows="4" maxlength="8000" placeholder="Cola aqui um trecho da conversa ou uma dúvida boa…"></textarea>' +
      '<div class="x2-duas-colunas"><div><label for="x2TransformarTipo">Virar o quê?</label>' +
      '<select id="x2TransformarTipo">' +
      Object.entries(TIPOS_ARTEFATO).map(([v, l]) =>
        '<option value="' + v + '">' + esc(l) + '</option>').join('') + '</select></div>' +
      '<div><label for="x2TransformarTitulo">Título (opcional)</label>' +
      '<input type="text" id="x2TransformarTitulo" maxlength="200" placeholder="Vazio: o servidor monta pelo tema"></div></div>' +
      '<div class="acoes">' +
      '<button type="button" class="btn secundario" data-x2-analisar-conversa>Analisar temas</button>' +
      '<button type="submit" class="btn">' + icone('faisca') + ' Transformar e salvar</button></div></form>' +
      analiseConversaHtml() +
      '<h3>Seus artefatos salvos</h3>' +
      (artefatos === null ? estadoHtml('artifacts', 'Abrindo seus artefatos…')
        : artefatos.length ? '<div class="grade">' + artefatos.map(a =>
            '<article class="cartao"><div class="cartao-topo"><span class="area">' +
            esc(TIPOS_ARTEFATO[a.type] || a.type) + '</span><span class="selo">privado</span></div>' +
            '<h3>' + esc(a.title) + '</h3>' +
            '<p class="sub">' + dataFmt(a.createdAt) +
            (lista(a.themes).length ? ' · temas: ' + esc(lista(a.themes).map(t => t.term || t).join(', ')) : '') + '</p>' +
            '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-artefato-ver="' +
            esc(idDe(a)) + '">Abrir</button>' +
            '<button type="button" class="btn secundario pequeno" data-x2-artefato-apagar="' +
            esc(idDe(a)) + '">Apagar</button></div></article>').join('') + '</div>'
          : '<p class="sub">Nenhum artefato ainda. Transforma um trecho aqui em cima pra guardar o primeiro.</p>') +
      (U.artefatoErro ? '<div class="aviso erro" role="alert">' + esc(U.artefatoErro) + '</div>' : '') +
      artefatoHtml(U.artefatoSel) +
      '</section>';
  }
  function bindConversaPainel() {
    const toggle = $x('#x2SugestaoToggle');
    const discreta = $x('#x2SugestaoDiscreta');
    const salvarSettings = async () => {
      const r = await definirSugestao(toggle.checked, discreta ? discreta.checked : undefined);
      toast(r ? (toggle.checked ? 'Sugestões ligadas na sua conta.' : 'Sugestões desligadas na sua conta.')
        : 'Não consegui salvar no servidor agora.');
      atualizar('objetivos');
    };
    if (toggle) toggle.onchange = salvarSettings;
    if (discreta) discreta.onchange = salvarSettings;
    $$x('[data-x2-analisar-conversa]').forEach(b => b.onclick = async () => {
      const texto = txt($x('#x2TransformarTexto').value);
      if (texto.length < 10) { toast('Cola um trechinho maior pra analisar.'); return; }
      U.conversaErro = '';
      const r = await acao(b, () =>
        post('/api/social/conversation/analyze', { messages: mensagensDe(texto) }));
      if (r) U.conversaAnalise = r;
      else U.conversaErro = 'Não consegui analisar agora. Nada foi guardado.';
      atualizar('objetivos');
      const campo = $x('#x2TransformarTexto');
      if (campo) campo.value = texto;
    });
    const form = $x('#x2TransformarForm');
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      const texto = txt($x('#x2TransformarTexto').value);
      if (texto.length < 10) { toast('Escreve um pouquinho mais pra virar material.'); return; }
      const r = await transformarConversa(texto, $x('#x2TransformarTipo').value,
        e.target.querySelector('[type="submit"]'), $x('#x2TransformarTitulo').value);
      if (r) await carregar('artifacts', 'objetivos', true);
    };
    $$x('[data-x2-artefato-ver]').forEach(b => b.onclick = async () => {
      U.artefatoErro = '';
      try {
        const d = await x2Api('/api/social/artifacts/' + enc(b.dataset.x2ArtefatoVer));
        U.artefatoSel = d.artifact;
      } catch (e) { U.artefatoErro = e.message; }
      atualizar('objetivos');
    });
    $$x('[data-x2-artefato-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar este artefato?', 'Ele sai da sua conta. Isso não tem volta.', 'Apagar', async () => {
        const r = await acao(null, () => del('/api/social/artifacts/' + enc(b.dataset.x2ArtefatoApagar)),
          'Artefato apagado.');
        if (r) {
          if (U.artefatoSel && String(idDe(U.artefatoSel)) === String(b.dataset.x2ArtefatoApagar))
            U.artefatoSel = null;
          await carregar('artifacts', 'objetivos', true);
        }
      }));
  }

  /* ============================================================
     NÍVEL — conhecimento prévio: diagnóstico com exercícios
     reais de curso oficial publicado, corrigido no servidor.
     Aula demonstrada vira aproveitamento; certificado não sai
     daqui. Relatório é privado, sem compartilhamento.
     ============================================================ */
  function nivelRelatorioHtml(r) {
    const credito = r.credit || {};
    return '<section class="x2-painel" aria-label="Relatório de nível">' +
      '<span class="eyebrow"><i></i> Relatório · ' + esc(r.courseTitle || '') + '</span>' +
      '<h2>Você demonstrou <em>' + (Number(r.score) || 0) + '%</em> neste diagnóstico</h2>' +
      '<p class="sub">Aula com ' + (Number(r.passScore) || 70) +
      '% ou mais conta como demonstrada e vira aproveitamento no curso. ' +
      'Percentual do que você demonstrou aqui — não é nota, não é ranking, é mapa pra saber por onde começar.</p>' +
      (lista(r.lessons).length ? '<h3>Por aula</h3>' + lista(r.lessons).map(l =>
        '<div class="x2-topico"><span>' + esc(l.title) +
        (l.demonstrated ? ' <span class="selo">demonstrada</span>' : '') + '</span>' +
        barraHtml(l.score, l.title) +
        '<strong>' + (Number(l.score) || 0) + '%</strong></div>' +
        (l.recommendation ? '<p class="sub">' + esc(l.recommendation) + '</p>' : '')).join('') : '') +
      (lista(r.strengths).length ? '<h3>O que você já demonstrou</h3><ul class="x2-lista-problemas">' +
        lista(r.strengths).map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
      (lista(r.review).length ? '<h3>Onde vale revisar</h3><ul class="x2-lista-problemas">' +
        lista(r.review).map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
      (credito.note ? '<div class="aviso info">' + esc(credito.note) + '</div>' : '') +
      (r.method ? '<p class="sub">Método: ' + esc(r.method) + '.</p>' : '') +
      '<div class="acoes">' +
      '<button type="button" class="btn" data-x2-nivel-objetivo>Criar objetivo a partir daqui</button>' +
      '<button type="button" class="btn secundario" data-x2-nav="explorar">Explorar cursos</button>' +
      '<button type="button" class="btn secundario" data-x2-nivel-axia>Conversar com a AXIA sobre isso</button>' +
      '</div>' +
      '<p class="sub">Relatório privado: só você vê. Não existe compartilhar relatório com a comunidade.</p>' +
      '</section>';
  }
  function viewNivel() {
    carregar('prior', 'nivel');
    const prior = pronto('prior') ? (S.prior.data.prior || {}) : null;
    let corpo = '';
    if (U.nivelErro) corpo += '<div class="aviso erro" role="alert"><strong>Não deu pra diagnosticar agora.</strong> ' + esc(U.nivelErro) + '</div>';
    if (U.nivelDiag) {
      const d = U.nivelDiag;
      corpo += '<section class="x2-painel"><span class="eyebrow"><i></i> Diagnóstico · ' + esc(d.courseTitle || '') + '</span>' +
        '<h2>Responde do seu jeito, sem medo de errar</h2>' +
        '<p class="sub">São exercícios reais das aulas deste curso, sem gabarito e sem dica na tela. ' +
        'Errar aqui é ótimo: mostra exatamente onde começar. A correção é no servidor e ninguém vê suas respostas além de você.</p>' +
        '<form id="x2NivelForm">' + lista(d.questions).map((q, i) => {
          const nome = 'x2nq-' + esc(q.exerciseId);
          let campo = '';
          if (q.type === 'multipla' && lista(q.options).length) {
            campo = lista(q.options).map((op, oi) =>
              '<label class="x2-check"><input type="radio" name="' + nome + '" value="' + oi + '"> ' + esc(op) + '</label>').join('') +
              '<label class="x2-check"><input type="radio" name="' + nome + '" value="nao-sei"> Não sei ainda (tudo bem)</label>';
          } else {
            campo = '<label class="sr" for="' + nome + '">Sua resposta</label>' +
              '<textarea id="' + nome + '" name="' + nome + '" rows="3" maxlength="4000" placeholder="Escreve o que você sabe, mesmo incompleto"></textarea>';
          }
          return '<fieldset class="x2-fieldset"><legend>' + (i + 1) + '. ' + esc(q.prompt) + '</legend>' +
            (q.lessonTitle ? '<p class="sub">Aula: ' + esc(q.lessonTitle) + '</p>' : '') + campo + '</fieldset>';
        }).join('') +
        '<div class="acoes"><button type="submit" class="btn grande">Enviar e ver meu relatório</button>' +
        '<button type="button" class="btn secundario grande" data-x2-nivel-cancelar>Cancelar</button></div></form></section>';
    } else {
      corpo += '<section class="x2-painel"><span class="eyebrow"><i></i> Novo diagnóstico</span>' +
        '<h2>O que você já sabe disso?</h2>' +
        '<p class="sub">Diferente do diagnóstico geral do seu perfil: aqui o servidor procura um curso oficial publicado pelo tema ' +
        'e usa os exercícios reais das aulas dele, pra não repetir o que você já domina nem pular o que falta. ' +
        'Aula demonstrada vira aproveitamento; certificado continua exigindo avaliação final e desafio demonstrados.</p>' +
        '<form id="x2NivelInicio">' +
        '<label for="x2NivelAssunto">Tema ou curso</label>' +
        '<input type="text" id="x2NivelAssunto" maxlength="200" required placeholder="Ex.: frações, inglês básico, planilha, redação">' +
        '<label for="x2NivelMaxAulas">Quantas aulas diagnosticar</label>' +
        '<select id="x2NivelMaxAulas">' +
        '<option value="3">3 aulas (rapidinho)</option>' +
        '<option value="6" selected>6 aulas</option>' +
        '<option value="12">12 aulas (completo)</option></select>' +
        '<div class="acoes"><button type="submit" class="btn">' + icone('grafico') + ' Começar diagnóstico</button></div></form></section>';
    }
    if (U.nivelReport) corpo += nivelRelatorioHtml(U.nivelReport);
    corpo += '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Histórico</span>' +
      '<h2>Seus diagnósticos</h2></div></div>' +
      (!prior ? estadoHtml('prior', 'Abrindo seus diagnósticos…')
        : (lista(prior.credits).length
            ? '<div class="aviso info"><strong>Aproveitamentos registrados:</strong> ' +
              lista(prior.credits).map(c => esc(c.courseTitle) + ' (' +
                lista(c.lessonsDemonstrated).length + ' aula(s) demonstrada(s))').join(' · ') +
              '. Certificado não sai automático daqui.</div>' : '') +
          (lista(prior.attempts).length
            ? '<div class="grade">' + lista(prior.attempts).map(a =>
                '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(a.courseTitle || 'Curso') + '</span>' +
                '<span class="selo">' + (a.status === 'concluido' ? 'corrigido' : 'em andamento') + '</span></div>' +
                '<h3>' + (a.score != null ? a.score + '% demonstrado' : 'Sem relatório ainda') + '</h3>' +
                '<p>' + dataFmt(a.createdAt) +
                (a.report && lista(a.report.strengths).length
                  ? ' · já demonstrou: ' + esc(lista(a.report.strengths).join(', ')) : '') + '</p>' +
                '<div class="acoes">' +
                (a.report ? '<button type="button" class="btn secundario" data-x2-nivel-ver="' + esc(idDe(a)) + '">Ver relatório</button>' : '') +
                '<button type="button" class="btn secundario" data-x2-nivel-apagar="' + esc(idDe(a)) + '">Apagar</button></div></article>').join('') + '</div>'
            : vazioHtml('grafico', 'Nenhum diagnóstico ainda', 'Faz o primeiro aqui em cima: leva poucos minutos e evita estudar o que você já sabe.')) +
          (prior.note ? '<p class="sub">' + esc(prior.note) + '</p>' : '')) +
      '</section>';
    return raiz('nivel',
      pageHead('Nível · conhecimento prévio', 'Começar do <em>seu</em> ponto',
        'Diagnóstico por tema com exercícios reais e relatório honesto: o que você já demonstrou, onde revisar e o aproveitamento das aulas. Privado, sem nota e sem ranking.') +
      corpo);
  }
  function bindNivel() {
    const inicio = $x('#x2NivelInicio');
    if (inicio) inicio.onsubmit = async e => {
      e.preventDefault();
      U.nivelErro = '';
      const btn = e.target.querySelector('[type="submit"]');
      const r = await acao(btn, () => post('/api/social/prior/diagnostic/start', {
        query: txt($x('#x2NivelAssunto').value),
        maxLessons: Number($x('#x2NivelMaxAulas').value) || 6
      }));
      if (r && r.diagnostic) { U.nivelDiag = r.diagnostic; U.nivelReport = null; }
      else if (!r) U.nivelErro = 'Não achei diagnóstico pra esse tema agora. Não vou inventar perguntas nem fingir um nível — tenta outro tema ou volta mais tarde.';
      atualizar('nivel');
    };
    $$x('[data-x2-nivel-cancelar]').forEach(b => b.onclick = () => { U.nivelDiag = null; atualizar('nivel'); });
    const form = $x('#x2NivelForm');
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      /* answers por exerciseId; "não sei" e vazio ficam FORA do
         objeto (mandar null viraria índice 0 na correção). */
      const answers = {};
      lista(U.nivelDiag.questions).forEach(q => {
        const nome = 'x2nq-' + q.exerciseId;
        const marcado = form.querySelector('input[name="' + CSS.escape(nome) + '"]:checked');
        const campo = document.getElementById(nome);
        if (q.type === 'multipla') {
          if (marcado && marcado.value !== 'nao-sei') answers[q.exerciseId] = Number(marcado.value);
        } else if (campo && txt(campo.value)) {
          answers[q.exerciseId] = txt(campo.value);
        }
      });
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/prior/diagnostic/' + enc(idDe(U.nivelDiag)) + '/answers', { answers }),
        'Relatório pronto. Olha seu ponto de partida.');
      if (r && r.report) {
        U.nivelReport = r.report; U.nivelDiag = null;
        await carregar('prior', null, true);
      }
      atualizar('nivel');
    };
    $$x('[data-x2-nivel-ver]').forEach(b => b.onclick = () => {
      const prior = pronto('prior') ? (S.prior.data.prior || {}) : {};
      const a = lista(prior.attempts).find(x => String(idDe(x)) === String(b.dataset.x2NivelVer));
      if (a && a.report) {
        U.nivelReport = a.report;
        atualizar('nivel');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
    $$x('[data-x2-nivel-apagar]').forEach(b => b.onclick = () =>
      confirmar('Apagar este diagnóstico?',
        'O relatório sai do histórico. Aproveitamento já registrado no progresso continua como registro de aprendizagem.',
        'Apagar', async () => {
          const r = await acao(null, () => del('/api/social/prior/diagnostic/' + enc(b.dataset.x2NivelApagar)),
            'Diagnóstico apagado.');
          if (r) await carregar('prior', 'nivel', true);
        }));
    $$x('[data-x2-nivel-objetivo]').forEach(b => b.onclick = async () => {
      const r0 = U.nivelReport || {};
      const revisar = lista(r0.review);
      const r = await acao(b, () => post('/api/social/goals', {
        title: ('Avançar em ' + (r0.courseTitle || 'um assunto')).slice(0, 240),
        description: 'A partir do meu diagnóstico de conhecimento prévio (' +
          (Number(r0.score) || 0) + '% demonstrado).' +
          (revisar.length ? ' Revisar: ' + revisar.join(', ') + '.' : ''),
        steps: revisar.slice(0, 12).map(titulo => ({
          title: 'Revisar: ' + titulo, status: 'pendente',
          validation: { type: 'exercicio', description: 'Refazer os exercícios da aula' }
        }))
      }), 'Objetivo criado a partir do relatório.');
      if (r) { S.goals.status = 'idle'; S.goals.data = null; goX('objetivos'); }
    });
    $$x('[data-x2-nivel-axia]').forEach(b => b.onclick = () => {
      const abrir = fnGlobal('abrirBolha');
      const assunto = (U.nivelReport && U.nivelReport.courseTitle) || '';
      if (abrir) {
        abrir({ modo: 'cotidiano', tela: 'nivel' });
        const campo = document.getElementById('bolhaInput');
        if (campo) {
          campo.value = 'Fiz meu diagnóstico de conhecimento prévio em ' + assunto + '. Me ajuda a começar pelo ponto certo?';
          campo.focus();
          campo.dispatchEvent(new Event('input', { bubbles: true }));
        }
        toast('Preparei a conversa na bolha da AXIA — é só enviar.');
      } else goX('axia');
    });
  }

  /* ============================================================
     PROFESSOR — classes/assignments/submissions/feedback.
     Qualquer conta pode criar turma. Sem mensagem privada:
     feedback e nota só entre professor e aluno da turma.
     ============================================================ */
  function entregaHtml(ent, tarefa) {
    const aluno = autorDe({ student: ent.student });
    return '<div class="x2-entrega">' + autorHtml({ author: ent.student },
        dataHoraFmt(ent.submittedAt) + (ent.late ? ' · atrasada' : '') +
        ' · ' + (ent.status === 'avaliada' ? 'avaliada' : 'entregue')) +
      (ent.text ? '<div class="x2-texto">' + paragrafos(ent.text) + '</div>' : '') +
      (ent.link && /^https?:\/\//i.test(ent.link)
        ? '<p><a href="' + esc(ent.link) + '" target="_blank" rel="noopener noreferrer">Abrir link da entrega</a></p>' : '') +
      (ent.feedback
        ? '<div class="aviso ok"><strong>Seu feedback:</strong> ' + esc(ent.feedback) +
          (ent.grade != null ? ' <span class="selo">nota ' + ent.grade +
            (tarefa && tarefa.maxScore != null ? ' de ' + tarefa.maxScore : '') + '</span>' : '') + '</div>'
        : '') +
      '<form data-x2-feedback="' + esc(idDe(ent)) + '">' +
      '<label for="x2fb-' + esc(idDe(ent)) + '">Feedback pra ' + esc(aluno.name) + '</label>' +
      '<textarea id="x2fb-' + esc(idDe(ent)) + '" rows="2" maxlength="4000" required placeholder="O que está bom, o que ajustar e o próximo passo. Só vocês dois veem."></textarea>' +
      '<label for="x2fbn-' + esc(idDe(ent)) + '">Nota (0 a ' + (tarefa && tarefa.maxScore != null ? tarefa.maxScore : 100) + ')</label>' +
      '<input type="number" id="x2fbn-' + esc(idDe(ent)) + '" min="0" max="' +
      (tarefa && tarefa.maxScore != null ? tarefa.maxScore : 100) + '" step="0.01" required ' +
      'value="' + (ent.grade == null ? '' : ent.grade) + '">' +
      '<p class="sub">Nota sozinha não ensina: o servidor exige o feedback junto.</p>' +
      '<div class="acoes"><button type="submit" class="btn pequeno">Enviar feedback e nota</button></div></form></div>';
  }
  function tarefaProfessorHtml(t) {
    const entregas = U.entregas[idDe(t)];
    return '<article class="cartao" style="margin:12px 0"><div class="cartao-topo">' +
      '<h3>' + esc(t.title) + '</h3><span class="selo">' +
      (t.submissionsCount != null ? t.submissionsCount + ' entrega(s)' : '') + '</span></div>' +
      (t.instructions ? '<div class="x2-texto">' + paragrafos(t.instructions) + '</div>' : '') +
      '<p class="sub">' + (t.dueAt ? 'Prazo: ' + dataFmt(t.dueAt) + ' · ' : '') +
      'Nota máxima: ' + (t.maxScore != null ? t.maxScore : 100) + '</p>' +
      '<details class="x2-detalhes"><summary>Editar atividade</summary>' +
      '<form data-x2-tarefa-editar="' + esc(idDe(t)) + '">' +
      '<label for="x2ttitulo-' + esc(idDe(t)) + '">Título</label>' +
      '<input type="text" id="x2ttitulo-' + esc(idDe(t)) + '" maxlength="180" required value="' + esc(t.title) + '">' +
      '<label for="x2tinstrucoes-' + esc(idDe(t)) + '">Instruções</label>' +
      '<textarea id="x2tinstrucoes-' + esc(idDe(t)) + '" rows="3" maxlength="6000" required>' + esc(t.instructions || '') + '</textarea>' +
      '<div class="x2-duas-colunas"><div><label for="x2tprazo-' + esc(idDe(t)) + '">Prazo (opcional)</label>' +
      '<input type="date" id="x2tprazo-' + esc(idDe(t)) + '" value="' + dataInputFmt(t.dueAt) + '"></div>' +
      '<div><label for="x2tmax-' + esc(idDe(t)) + '">Nota máxima</label>' +
      '<input type="number" id="x2tmax-' + esc(idDe(t)) + '" min="1" max="1000" value="' +
      (t.maxScore != null ? t.maxScore : 100) + '"></div></div>' +
      '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar atividade</button></div></form></details>' +
      '<div class="acoes"><button type="button" class="btn secundario pequeno" data-x2-ver-entregas="' + esc(idDe(t)) + '">' +
      (entregas ? 'Atualizar entregas' : 'Ver entregas') + '</button>' +
      '<button type="button" class="btn secundario pequeno" data-x2-apagar-tarefa="' + esc(idDe(t)) + '">Apagar atividade</button></div>' +
      (entregas ? (entregas.status === 'loading' ? '<p class="sub" role="status">Carregando entregas…</p>'
        : entregas.status === 'erro' ? '<div class="aviso erro" role="alert">' + esc(entregas.erro) + '</div>'
        : entregas.items.length ? entregas.items.map(ent => entregaHtml(ent, t)).join('')
          : '<p class="sub">Nenhuma entrega ainda.</p>') : '') +
      '</article>';
  }
  function turmaDetalheHtml() {
    if (U.turmaErro)
      return '<div class="aviso erro" role="alert"><strong>Não consegui abrir a turma.</strong> ' + esc(U.turmaErro) + '</div>';
    const turma = U.turmaDetalhe;
    if (!turma) return '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo a turma…</p></section>';
    const alunos = lista(turma.members);
    const tarefas = lista(turma.assignments);
    return '<section class="x2-painel" aria-label="Turma selecionada">' +
      '<div class="cartao-topo"><span class="area">' + esc(turma.subject || 'Turma') + '</span>' +
      '<span class="selo">' + (Number(turma.memberCount) || alunos.length) + ' aluno(s)</span>' +
      '<span class="selo">' + (turma.status === 'encerrada' ? 'encerrada' : 'ativa') + '</span></div>' +
      '<h2>' + esc(turma.name) + '</h2>' +
      (turma.description ? '<p class="sub">' + esc(turma.description) + '</p>' : '') +
      '<div class="x2-codigo-convite"><span>Código pra entrar na turma</span>' +
      '<strong>' + esc(turma.code || '—') + '</strong>' +
      '<span class="acoes" style="margin:0">' +
      '<button type="button" class="btn secundario pequeno" data-x2-copiar-codigo="' + esc(turma.code || '') + '">Copiar</button>' +
      '<button type="button" class="btn secundario pequeno" data-x2-novo-codigo>Gerar código novo</button></span></div>' +
      '<p class="sub">Só você vê o código. Compartilha só com sua turma; se vazar, gera um novo: o antigo para de funcionar.</p>' +
      '<details class="x2-detalhes"><summary>Editar turma</summary>' +
      '<form id="x2EditarTurma">' +
      '<label for="x2TurmaNomeEditar">Nome da turma</label>' +
      '<input type="text" id="x2TurmaNomeEditar" maxlength="120" required value="' + esc(turma.name) + '">' +
      '<label for="x2TurmaMateriaEditar">Matéria/assunto</label>' +
      '<input type="text" id="x2TurmaMateriaEditar" maxlength="100" value="' + esc(turma.subject || '') + '">' +
      '<label for="x2TurmaDescEditar">Descrição</label>' +
      '<textarea id="x2TurmaDescEditar" rows="2" maxlength="1500">' + esc(turma.description || '') + '</textarea>' +
      '<label for="x2TurmaStatusEditar">Status</label><select id="x2TurmaStatusEditar">' +
      '<option value="ativa"' + (turma.status !== 'encerrada' ? ' selected' : '') + '>Ativa — aceita entradas e entregas</option>' +
      '<option value="encerrada"' + (turma.status === 'encerrada' ? ' selected' : '') + '>Encerrada — sem entradas nem entregas novas</option></select>' +
      '<div class="acoes"><button type="submit" class="btn secundario pequeno">Salvar turma</button></div></form></details>' +
      '<h3>Alunos</h3>' +
      (alunos.length ? '<ul class="x2-caminho">' + alunos.map(a =>
        '<li class="x2-passo"><span>' + esc(a.displayName || a.name || 'Aluno(a)') + '</span>' +
        '<span class="x2-acoes-miudas"><button type="button" data-x2-remover-aluno="' + esc(a.id) + '">Remover</button></span></li>').join('') + '</ul>'
        : '<p class="sub">Ninguém entrou ainda. Passa o código pra turma.</p>') +
      '<h3>Atividades</h3>' +
      (tarefas.length ? tarefas.map(tarefaProfessorHtml).join('')
        : '<p class="sub">Nenhuma atividade ainda. Cria a primeira aqui embaixo.</p>') +
      '<form id="x2NovaTarefa" class="x2-subpainel"><h3>Nova atividade</h3>' +
      '<label for="x2TarefaTitulo">Título</label><input type="text" id="x2TarefaTitulo" maxlength="180" required>' +
      '<label for="x2TarefaInstrucoes">Instruções</label>' +
      '<textarea id="x2TarefaInstrucoes" rows="3" maxlength="6000" required placeholder="O que fazer, como entregar e o que você vai olhar"></textarea>' +
      '<div class="x2-duas-colunas"><div><label for="x2TarefaPrazo">Prazo (opcional)</label>' +
      '<input type="date" id="x2TarefaPrazo"></div>' +
      '<div><label for="x2TarefaMax">Nota máxima</label>' +
      '<input type="number" id="x2TarefaMax" min="1" max="1000" value="100"></div></div>' +
      '<div class="acoes"><button type="submit" class="btn">Criar atividade</button></div></form>' +
      '<div class="acoes"><button type="button" class="btn secundario" data-x2-apagar-turma>Apagar turma</button></div>' +
      '</section>';
  }
  function professorHtml() {
    if (!pronto('classes')) return estadoHtml('classes', 'Abrindo suas turmas…');
    const turmas = lista(S.classes.data.teaching);
    return (turmas.length ? '<div class="grade">' + turmas.map(t =>
        '<article class="cartao' + (String(idDe(t)) === String(U.turmaSel) ? ' x2-selecionado' : '') + '">' +
        '<div class="cartao-topo"><span class="area">' + esc(t.subject || 'Turma') + '</span>' +
        '<span class="selo">' + (Number(t.memberCount) || 0) + ' aluno(s)</span></div>' +
        '<h3>' + esc(t.name) + '</h3>' + (t.description ? '<p>' + esc(t.description) + '</p>' : '') +
        '<div class="acoes"><button type="button" class="btn secundario" data-x2-turma-ver="' + esc(idDe(t)) + '">Abrir turma</button></div></article>').join('') + '</div>'
      : vazioHtml('pessoas', 'Nenhuma turma sua ainda', 'Qualquer conta pode criar turma aqui: cria a primeira e passa o código pros alunos entrarem.')) +
      (U.turmaSel ? turmaDetalheHtml() : '') +
      '<section class="x2-painel"><span class="eyebrow"><i></i> Nova turma</span><h2>Começar uma turma</h2>' +
      '<form id="x2NovaTurma">' +
      '<label for="x2TurmaNome">Nome da turma</label><input type="text" id="x2TurmaNome" maxlength="120" required placeholder="Ex.: 9º ano B — Matemática">' +
      '<label for="x2TurmaMateria">Matéria/assunto</label>' +
      '<input type="text" id="x2TurmaMateria" maxlength="100" placeholder="Ex.: Matemática">' +
      '<label for="x2TurmaDesc">Descrição (opcional)</label>' +
      '<textarea id="x2TurmaDesc" rows="2" maxlength="1500" placeholder="Horários, combinado da turma, o que vão estudar. Sem e-mail nem telefone."></textarea>' +
      '<div class="acoes"><button type="submit" class="btn">' + icone('mais') + ' Criar turma</button></div></form></section>';
  }
  function alunoHtml() {
    if (!pronto('classes')) return estadoHtml('classes', 'Abrindo suas turmas…');
    const turmas = lista(S.classes.data.enrolled);
    let tarefasHtml = '';
    if (U.alunoTurmaSel) {
      if (U.alunoErro) tarefasHtml = '<div class="aviso erro" role="alert">' + esc(U.alunoErro) + '</div>';
      else if (!U.alunoDetalhe) tarefasHtml = '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub" role="status">Abrindo atividades…</p></section>';
      else {
        const turma = U.alunoDetalhe;
        tarefasHtml = '<section class="x2-painel" aria-label="Turma do aluno">' +
          '<div class="cartao-topo"><span class="area">' + esc(turma.subject || 'Turma') + '</span>' +
          '<span class="selo">' + (Number(turma.memberCount) || 0) + ' aluno(s)</span>' +
          '<span class="selo">' + (turma.status === 'encerrada' ? 'encerrada' : 'ativa') + '</span></div>' +
          '<h2>' + esc(turma.name) + '</h2>' +
          '<p class="sub">Professor(a): ' + esc(autorDe(turma).name) +
          '. Suas entregas, feedback e nota só você e o professor veem.</p>' +
          (lista(turma.assignments).length ? lista(turma.assignments).map(t => {
            const minha = t.mySubmission;
            return '<article class="cartao" style="margin:12px 0"><h3>' + esc(t.title) + '</h3>' +
              (t.instructions ? '<div class="x2-texto">' + paragrafos(t.instructions) + '</div>' : '') +
              '<p class="sub">' + (t.dueAt ? 'Prazo: ' + dataFmt(t.dueAt) + ' · ' : '') +
              'Nota máxima: ' + (t.maxScore != null ? t.maxScore : 100) + '</p>' +
              (minha ? '<div class="aviso ok"><strong>Você já entregou</strong> em ' + dataHoraFmt(minha.submittedAt) +
                (minha.late ? ' (atrasada, mas registrada)' : '') + '.' +
                (minha.text ? '<div class="x2-texto">' + paragrafos(minha.text) + '</div>' : '') +
                (minha.link && /^https?:\/\//i.test(minha.link)
                  ? '<p><a href="' + esc(minha.link) + '" target="_blank" rel="noopener noreferrer">Seu link entregue</a></p>' : '') +
                (minha.feedback
                  ? '<br><strong>Feedback:</strong> ' + esc(minha.feedback) +
                    (minha.grade != null ? ' <span class="selo">nota ' + minha.grade +
                      ' de ' + (t.maxScore != null ? t.maxScore : 100) + '</span>' : '')
                  : '<br>Aguardando feedback.') +
                '</div>' : '') +
              (turma.status === 'encerrada'
                ? '<p class="sub">Turma encerrada: entregas fechadas.</p>'
                : '<form data-x2-entregar="' + esc(idDe(t)) + '">' +
                  '<label for="x2ent-' + esc(idDe(t)) + '">' + (minha ? 'Nova versão da entrega (apaga feedback e nota anteriores)' : 'Sua entrega') + '</label>' +
                  '<textarea id="x2ent-' + esc(idDe(t)) + '" rows="4" maxlength="12000" placeholder="Escreve sua resposta aqui (ou manda só o link)"></textarea>' +
                  '<label for="x2entl-' + esc(idDe(t)) + '">Link (opcional)</label>' +
                  '<input type="url" id="x2entl-' + esc(idDe(t)) + '" maxlength="600" placeholder="https://…">' +
                  '<div class="acoes"><button type="submit" class="btn pequeno">' +
                  (minha ? 'Entregar nova versão' : 'Entregar') + '</button></div></form>') +
              '</article>';
          }).join('') : '<p class="sub">Nenhuma atividade nesta turma ainda.</p>') +
          '<div class="acoes"><button type="button" class="btn secundario" data-x2-sair-turma>Sair desta turma</button></div>' +
          '</section>';
      }
    }
    return '<section class="x2-painel"><span class="eyebrow"><i></i> Entrar numa turma</span>' +
      '<h2>Tem um código?</h2>' +
      '<form id="x2EntrarTurma" class="x2-busca-linha">' +
      '<label class="sr" for="x2CodigoTurma">Código da turma</label>' +
      '<input type="text" id="x2CodigoTurma" maxlength="30" required placeholder="Código que seu professor passou" autocomplete="off">' +
      '<button type="submit" class="btn">Entrar na turma</button></form>' +
      '<p class="sub">Só entra com código. Seu nome de exibição aparece pro professor; pros outros alunos, só a contagem da turma. Entregas e feedback, só pra você e pro professor.</p></section>' +
      (turmas.length ? '<div class="grade">' + turmas.map(t =>
          '<article class="cartao' + (String(idDe(t)) === String(U.alunoTurmaSel) ? ' x2-selecionado' : '') + '">' +
          '<div class="cartao-topo"><span class="area">' + esc(t.subject || 'Turma') + '</span>' +
          '<span class="selo">' + (Number(t.memberCount) || 0) + ' aluno(s)</span></div>' +
          '<h3>' + esc(t.name) + '</h3>' +
          '<p>com ' + esc(autorDe(t).name) + '</p>' +
          '<div class="acoes"><button type="button" class="btn secundario" data-x2-aluno-turma="' + esc(idDe(t)) + '">Ver atividades</button></div></article>').join('') + '</div>'
        : vazioHtml('livro', 'Você não está em nenhuma turma', 'Pede o código pro seu professor e entra aqui em cima.')) +
      tarefasHtml;
  }
  function viewProfessor() {
    carregar('classes', 'professor');
    return raiz('professor',
      pageHead('Turmas', 'Ensinar e aprender <em>em turma</em>',
        'Professor cria turma, passa atividades e devolve feedback com nota; aluno entra com código, entrega e recebe o retorno. Sem mensagem privada e sem ranking de alunos.') +
      avisoSegurancaHtml() +
      tabsHtml('professor', U.profTab, [['professor', 'Sou professor(a)'], ['aluno', 'Sou aluno(a)']]) +
      (U.profTab === 'aluno' ? alunoHtml() : professorHtml()));
  }
  async function abrirTurma(id) {
    U.turmaSel = id; U.turmaDetalhe = null; U.turmaErro = '';
    atualizar('professor');
    try {
      const d = await x2Api('/api/social/classes/' + enc(id));
      U.turmaDetalhe = d.class;
    } catch (e) { U.turmaErro = e.message; }
    atualizar('professor');
  }
  async function abrirTarefasAluno(classId) {
    U.alunoTurmaSel = classId; U.alunoDetalhe = null; U.alunoErro = '';
    atualizar('professor');
    try {
      const d = await x2Api('/api/social/classes/' + enc(classId));
      U.alunoDetalhe = d.class;
    } catch (e) { U.alunoErro = e.message; }
    atualizar('professor');
  }
  const prazoMs = valor => valor ? new Date(valor + 'T23:59:59').getTime() : null;
  function bindProfessor() {
    const nova = $x('#x2NovaTurma');
    if (nova) nova.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'), () => post('/api/social/classes', {
        name: txt($x('#x2TurmaNome').value), subject: txt($x('#x2TurmaMateria').value),
        description: txt($x('#x2TurmaDesc').value)
      }), 'Turma criada. Passa o código pros alunos.');
      if (r) {
        await carregar('classes', null, true);
        if (r.class) await abrirTurma(idDe(r.class));
        else atualizar('professor');
      }
    };
    $$x('[data-x2-turma-ver]').forEach(b => b.onclick = () => abrirTurma(b.dataset.x2TurmaVer));
    $$x('[data-x2-copiar-codigo]').forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.x2CopiarCodigo); toast('Código copiado.'); }
      catch (e) { toast('Copia o código que está na tela.'); }
    });
    $$x('[data-x2-novo-codigo]').forEach(b => b.onclick = () =>
      confirmar('Gerar código novo?', 'O código antigo para de funcionar na hora. Quem já entrou continua na turma.', 'Gerar código novo', async () => {
        const r = await acao(null, () => post('/api/social/classes/' + enc(U.turmaSel) + '/code'),
          'Código novo gerado.');
        if (r) { await carregar('classes', null, true); await abrirTurma(U.turmaSel); }
      }));
    const editarTurma = $x('#x2EditarTurma');
    if (editarTurma) editarTurma.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => put('/api/social/classes/' + enc(U.turmaSel), {
          name: txt($x('#x2TurmaNomeEditar').value),
          subject: txt($x('#x2TurmaMateriaEditar').value),
          description: txt($x('#x2TurmaDescEditar').value),
          status: $x('#x2TurmaStatusEditar').value
        }), 'Turma salva.');
      if (r) { await carregar('classes', null, true); await abrirTurma(U.turmaSel); }
    };
    $$x('[data-x2-remover-aluno]').forEach(b => b.onclick = () =>
      confirmar('Remover este aluno da turma?', 'Ele perde o acesso; entregas já feitas ficam no seu registro.', 'Remover', async () => {
        const r = await acao(null, () => del('/api/social/classes/' + enc(U.turmaSel) +
          '/members/' + enc(b.dataset.x2RemoverAluno)), 'Aluno removido da turma.');
        if (r) { await carregar('classes', null, true); await abrirTurma(U.turmaSel); }
      }));
    const tarefa = $x('#x2NovaTarefa');
    if (tarefa) tarefa.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/classes/' + enc(U.turmaSel) + '/assignments', {
          title: txt($x('#x2TarefaTitulo').value),
          instructions: txt($x('#x2TarefaInstrucoes').value),
          dueAt: prazoMs($x('#x2TarefaPrazo').value),
          maxScore: Number($x('#x2TarefaMax').value) || 100
        }), 'Atividade criada pra turma.');
      if (r) await abrirTurma(U.turmaSel);
    };
    $$x('[data-x2-tarefa-editar]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2TarefaEditar;
      const r = await acao(f.querySelector('[type="submit"]'),
        () => put('/api/social/classes/' + enc(U.turmaSel) + '/assignments/' + enc(id), {
          title: txt($x('#x2ttitulo-' + CSS.escape(id)).value),
          instructions: txt($x('#x2tinstrucoes-' + CSS.escape(id)).value),
          dueAt: prazoMs($x('#x2tprazo-' + CSS.escape(id)).value),
          maxScore: Number($x('#x2tmax-' + CSS.escape(id)).value) || 100
        }), 'Atividade salva.');
      if (r) await abrirTurma(U.turmaSel);
    });
    $$x('[data-x2-apagar-tarefa]').forEach(b => b.onclick = () =>
      confirmar('Apagar esta atividade?', 'As entregas dela também somem.', 'Apagar atividade', async () => {
        const r = await acao(null, () => del('/api/social/classes/' + enc(U.turmaSel) +
          '/assignments/' + enc(b.dataset.x2ApagarTarefa)), 'Atividade apagada.');
        if (r) { delete U.entregas[b.dataset.x2ApagarTarefa]; await abrirTurma(U.turmaSel); }
      }));
    $$x('[data-x2-ver-entregas]').forEach(b => b.onclick = async () => {
      const id = b.dataset.x2VerEntregas;
      U.entregas[id] = { status: 'loading', items: [], erro: '' };
      atualizar('professor');
      try {
        const d = await x2Api('/api/social/classes/' + enc(U.turmaSel) +
          '/assignments/' + enc(id) + '/submissions');
        U.entregas[id] = { status: 'ok', items: lista(d.submissions), erro: '' };
      } catch (e) {
        U.entregas[id] = { status: 'erro', items: [], erro: e.message };
      }
      atualizar('professor');
    });
    $$x('[data-x2-feedback]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2Feedback;
      const r = await acao(f.querySelector('[type="submit"]'),
        () => put('/api/social/classes/' + enc(U.turmaSel) + '/submissions/' + enc(id) + '/feedback', {
          feedback: txt($x('#x2fb-' + CSS.escape(id)).value),
          grade: Number($x('#x2fbn-' + CSS.escape(id)).value)
        }), 'Feedback e nota enviados. Só o aluno vê.');
      if (r && r.submission) {
        for (const chave of Object.keys(U.entregas)) {
          const items = U.entregas[chave].items || [];
          const i = items.findIndex(x => String(idDe(x)) === String(id));
          if (i >= 0) items[i] = r.submission;
        }
        atualizar('professor');
      }
    });
    $$x('[data-x2-apagar-turma]').forEach(b => b.onclick = () =>
      confirmar('Apagar esta turma?', 'Alunos perdem o acesso e o código deixa de funcionar. Isso não tem volta.', 'Apagar turma', async () => {
        const r = await acao(null, () => del('/api/social/classes/' + enc(U.turmaSel)), 'Turma apagada.');
        if (r) {
          U.turmaSel = null; U.turmaDetalhe = null;
          await carregar('classes', 'professor', true);
        }
      }));
    const entrar = $x('#x2EntrarTurma');
    if (entrar) entrar.onsubmit = async e => {
      e.preventDefault();
      const r = await acao(e.target.querySelector('[type="submit"]'),
        () => post('/api/social/classes/join', { code: txt($x('#x2CodigoTurma').value) }),
        'Você entrou na turma. Bons estudos!');
      if (r) {
        await carregar('classes', null, true);
        if (r.class) await abrirTarefasAluno(idDe(r.class));
        else atualizar('professor');
      }
    };
    $$x('[data-x2-aluno-turma]').forEach(b => b.onclick = () => abrirTarefasAluno(b.dataset.x2AlunoTurma));
    $$x('[data-x2-sair-turma]').forEach(b => b.onclick = () =>
      confirmar('Sair desta turma?', 'Você perde o acesso às atividades dela. Dá pra entrar de novo com o código.', 'Sair da turma', async () => {
        const r = await acao(null, () => post('/api/social/classes/' + enc(U.alunoTurmaSel) + '/leave'),
          'Você saiu da turma.');
        if (r) {
          U.alunoTurmaSel = null; U.alunoDetalhe = null;
          await carregar('classes', 'professor', true);
        }
      }));
    $$x('[data-x2-entregar]').forEach(f => f.onsubmit = async e => {
      e.preventDefault();
      const id = f.dataset.x2Entregar;
      const texto = txt($x('#x2ent-' + CSS.escape(id)).value);
      const link = txt($x('#x2entl-' + CSS.escape(id)).value);
      if (!texto && !link) { toast('Entrega precisa de texto ou link do trabalho.'); return; }
      if (link && !/^https?:\/\//i.test(link)) { toast('O link precisa começar com http:// ou https://'); return; }
      const r = await acao(f.querySelector('[type="submit"]'),
        () => post('/api/social/classes/' + enc(U.alunoTurmaSel) +
          '/assignments/' + enc(id) + '/submissions', { text: texto, link }),
        res => (res && res.note) || 'Entrega enviada. Agora é aguardar o feedback.');
      if (r && U.alunoTurmaSel) await abrirTarefasAluno(U.alunoTurmaSel);
    });
  }

  /* ============================================================
     LIGAÇÃO GERAL + EXPOSIÇÃO PRA INTEGRAÇÃO
     ============================================================ */
  const VIEWS = {
    comunidade: viewComunidade,
    estudio: viewEstudio,
    laboratorio: viewLaboratorio,
    objetivos: viewObjetivos,
    nivel: viewNivel,
    professor: viewProfessor
  };
  const TAB_PADRAO = {
    comunidade: v => { U.comTab = v; },
    estudio: v => { U.estudioTab = v; U.cursoEditId = null; U.leitura = null; U.leituraErro = ''; },
    professor: v => { U.profTab = v; }
  };
  function bind(viewNome) {
    /* abas e navegação interna */
    $$x('[data-x2-tab]').forEach(b => b.onclick = () => {
      const [v, tab] = b.dataset.x2Tab.split(':');
      if (TAB_PADRAO[v]) TAB_PADRAO[v](tab);
      if (v === viewNome) atualizar(v);
      else goX(v);
    });
    $$x('[data-x2-nav]').forEach(b => b.onclick = () => goX(b.dataset.x2Nav));
    $$x('[data-x2-retry]').forEach(b => b.onclick = async () => {
      S[b.dataset.x2Retry].status = 'idle';
      atualizar(viewNome);
      await carregar(b.dataset.x2Retry, viewNome, true);
    });
    /* denúncia e bloqueio valem em qualquer tela */
    $$x('[data-x2-denunciar]').forEach(b => b.onclick = () => {
      const partes = b.dataset.x2Denunciar.split(':');
      abrirDenuncia(partes[0], partes[1], partes.slice(2).join(':') || 'este conteúdo');
    });
    $$x('[data-x2-bloquear]').forEach(b => b.onclick = () =>
      confirmarBloqueio(b.dataset.x2Bloquear, b.dataset.nome, viewNome));
    ligarSugestao(document);
    if (viewNome === 'comunidade') bindComunidade();
    else if (viewNome === 'estudio') bindEstudio();
    else if (viewNome === 'laboratorio') bindLaboratorio();
    else if (viewNome === 'objetivos') { bindObjetivos(); bindConversaPainel(); }
    else if (viewNome === 'nivel') bindNivel();
    else if (viewNome === 'professor') bindProfessor();
  }
  window.AXJ_EXPANSAO2 = {
    views: VIEWS,
    bind,
    menuItems: [
      { view: 'comunidade', icone: 'pessoas', titulo: 'Comunidades', sub: 'Grupos e publicações com pessoas aprendendo junto' },
      { view: 'estudio', icone: 'lapis', titulo: 'Estúdio de Criação de Cursos', sub: 'Cria e lê cursos gratuitos da comunidade' },
      { view: 'laboratorio', icone: 'ferramentas', titulo: 'Laboratório', sub: 'Ferramentas por área com evidência pessoal' },
      { view: 'objetivos', icone: 'alvo', titulo: 'Meus objetivos', sub: 'Etapas com meta, validação e evidência' },
      { view: 'nivel', icone: 'grafico', titulo: 'Meu nível', sub: 'Diagnóstico de conhecimento prévio' },
      { view: 'professor', icone: 'livro', titulo: 'Turmas', sub: 'Professor e aluno: atividades, entregas e feedback' }
    ],
    /* conversa virando aprendizagem (integração no chat/bolha) */
    sugestaoConversaHtml,
    montarSugestaoConversa,
    detectarConversa,
    transformarConversa,
    sugestaoLigada,
    definirSugestao,
    /* utilidades expostas pra integração e testes */
    analisarCurso,
    calcularExpressao,
    api: x2Api
  };
})();

/* Integração no app: registra telas, menu, conversa e AXJ Visual no laboratório. */
(function () {
  try {
    if (typeof views === 'object' && window.AXJ_EXPANSAO2) Object.assign(views, window.AXJ_EXPANSAO2.views);
    if (typeof bindView === 'function') {
      const anterior = bindView;
      bindView = function () { anterior(); if (window.AXJ_EXPANSAO2) window.AXJ_EXPANSAO2.bind(view); };
    }
    if (typeof abrirMais === 'function') {
      const anteriorMais = abrirMais;
      abrirMais = function () {
        anteriorMais();
        const caixa = document.querySelector('#modalCaixa .folha-itens');
        if (!caixa || !window.AXJ_EXPANSAO2) return;
        const antigos = caixa.querySelectorAll('[data-nav="comunidade"]');
        antigos.forEach(el => el.remove());
        window.AXJ_EXPANSAO2.menuItems.forEach(item => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'folha-item'; b.dataset.nav = item.view;
          b.innerHTML = '<span class="folha-icone">' + (typeof icone === 'function' ? icone(item.icone) : '') +
            '</span><span>' + esc(item.titulo) + '<small>' + esc(item.sub) + '</small></span>' +
            (typeof icone === 'function' ? icone('seta', 'seta') : '');
          b.onclick = () => go(item.view);
          caixa.appendChild(b);
        });
      };
    }
    if (typeof enviarMensagem === 'function') {
      const anteriorEnviar = enviarMensagem;
      enviarMensagem = async function (texto, attachments) {
        const r = await anteriorEnviar(texto, attachments);
        try {
          const alvo = document.querySelector('#chatMsgs');
          if (alvo && window.AXJ_EXPANSAO2) window.AXJ_EXPANSAO2.montarSugestaoConversa(alvo, texto);
        } catch {}
        return r;
      };
    }
    const labOriginal = window.AXJ_EXPANSAO2 && window.AXJ_EXPANSAO2.views.laboratorio;
    if (labOriginal && typeof views === 'object') {
      views.laboratorio = function () {
        const html = labOriginal();
        const visual = window.AXJ_VISUAL ? window.AXJ_VISUAL.laboratorio({
          titulo: 'Exemplo ilustrado do laboratório',
          texto: 'O Axi mostra a prática em etapas desenhadas antes de você tentar.',
          passos: ['Escolha uma ferramenta', 'Tente do seu jeito', 'Confira o resultado', 'Salve a evidência']
        }) : '';
        return visual ? html.replace('</section>', '</section>' + visual) : html;
      };
    }
  } catch {}
})();
