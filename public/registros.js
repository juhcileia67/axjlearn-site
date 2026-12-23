'use strict';
/* AXJLearn — Registros: certificados verificáveis, portfólio privado,
   conquistas sem ranking, relatório de evolução, biblioteca offline e
   gerenciador de motores da AXIA (online/convencional/local futuro,
   sem simular IA offline). Carregado depois dos demais módulos. */
(function () {
  if (window.__AXJ_REGISTROS__) return;
  window.__AXJ_REGISTROS__ = true;

  let dados = { status: 'idle', records: null, erro: '' };
  let pacotes = [];
  let manifest = null;
  let publicUrl = '';

  const lista = v => Array.isArray(v) ? v : [];
  const dataFmt = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
  const bytesFmt = n => {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  };
  async function carregar(forcar) {
    if (dados.status === 'loading' || (dados.status === 'ok' && !forcar)) return;
    dados.status = 'loading';
    try {
      const d = await api('/api/records');
      dados = { status: 'ok', records: d.records, erro: '' };
      try { localStorage.setItem('axjlearn-records-cache', JSON.stringify(d.records)); } catch {}
    } catch (e) {
      try {
        const cache = JSON.parse(localStorage.getItem('axjlearn-records-cache') || 'null');
        if (cache) { dados = { status: 'ok', records: cache, erro: 'Offline: mostrando a última versão guardada neste aparelho.' }; }
        else dados = { status: 'erro', records: null, erro: e.message };
      } catch { dados = { status: 'erro', records: null, erro: e.message }; }
    }
    if (['certificados', 'portfolio', 'conquistas', 'relatorio', 'offline', 'motor-axia'].includes(view)) render();
  }
  async function carregarOffline() {
    if (window.AXJOffline) pacotes = await window.AXJOffline.listarPacotes();
    if (!manifest) {
      try { const d = await api('/api/offline/manifest'); manifest = d.manifest; } catch {}
    }
    if (view === 'offline') render();
  }
  function cabeca(selo, titulo, sub) { return pageHead(selo, titulo, sub); }
  function estadoHtml() {
    if (dados.status === 'loading' || dados.status === 'idle') {
      carregar();
      return '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub">Abrindo seus registros…</p></section>' + footer();
    }
    if (dados.status === 'erro')
      return '<div class="aviso erro" role="alert"><strong>Não consegui abrir.</strong> ' + esc(dados.erro) +
        '<div class="acoes"><button class="btn secundario" data-reg-retry>Tentar de novo</button></div></div>' + footer();
    return (dados.erro ? '<div class="aviso info" role="status">' + esc(dados.erro) + '</div>' : '');
  }
  function ligarBase() {
    $$('[data-reg-retry]').forEach(b => b.onclick = () => { dados.status = 'idle'; carregar(true); });
    $$('[data-nav]').forEach(b => { if (!b.onclick) b.onclick = () => go(b.dataset.nav); });
  }

  /* ---------- certificados verificáveis ---------- */
  views.certificados = function () {
    carregar();
    const head = cabeca('Certificados verificáveis', 'Só com <em>aprendizagem demonstrada</em>',
      'Cada certificado tem código, QR e página pública de verificação — e só existe depois da avaliação final + desafio, com domínio mínimo de 70 pontos. Sem demonstrar, sem certificado e sem QR.');
    if (!dados.records) return head + estadoHtml();
    const certs = lista(dados.records.certificates);
    const pendentes = C.courses.filter(c => !certs.some(x => x.courseId === c.id && x.status === 'valido'));
    setTimeout(ligarCertificados, 0);
    return head + estadoHtml() +
      (certs.length ? certs.map(cert => '<div class="certificado reg-cert">' +
        '<span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt=""></span>' +
        '<h3>Certificado AXJLearn Cursos Livres</h3>' +
        '<p>' + esc(cert.studentName) + ' demonstrou domínio em <strong>' + esc(cert.title) + '</strong> · ' + cert.score + '/100</p>' +
        '<small class="sub">Emitido em ' + dataFmt(cert.issuedAt) + ' · ' + esc(cert.criterion) + '</small>' +
        (cert.verificationCode
          ? '<div class="reg-qr"><img src="/api/records/certificates/' + esc(cert.id) + '/qr.svg" alt="QR de verificação do certificado ' + esc(cert.verificationCode) + '" width="150" height="150" loading="lazy">' +
            '<div><p><strong>Código:</strong> <code>' + esc(cert.verificationCode) + '</code></p>' +
            '<p class="sub">Qualquer pessoa pode conferir sem conta:</p>' +
            '<p><a href="' + esc(cert.verifyUrl) + '" target="_blank" rel="noopener">' + esc(cert.verifyUrl) + '</a></p>' +
            '<div class="acoes"><button class="btn secundario" data-reg-copiar="' + esc(cert.verifyUrl) + '">Copiar link</button>' +
            '<a class="btn" href="/api/records/certificates/' + esc(cert.id) + '/pdf">Baixar PDF</a></div></div></div>'
          : '<p class="sub">Este registro ainda não tem domínio demonstrado suficiente pra virar certificado verificável.</p>') +
        '</div>').join('')
        : '<div class="aviso cert-bloqueado" role="status">' + icone('cadeado') +
          '<div><strong>Nenhum certificado ainda — e tudo bem.</strong><br>Escolhe um curso, estuda e faz a avaliação final quando estiver pronta. O código e o QR nascem só com domínio demonstrado.</div></div>') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> A caminho</span>' +
      '<h2>Cursos aguardando demonstração</h2></div></div><div class="grade">' +
      pendentes.slice(0, 6).map(c => {
        const reg = (state.assessments || {})[c.id];
        return '<article class="cartao"><span class="area">' + esc(c.area) + '</span><h3>' + esc(c.title) + '</h3>' +
          '<p>' + (reg ? 'Melhor domínio até agora: ' + reg.bestScore + '/100 · ' + reg.attempts + ' tentativa(s)' : 'Avaliação final ainda não feita') + '</p>' +
          '<div class="acoes"><button class="btn secundario" data-course="' + c.id + '">Abrir curso</button></div></article>';
      }).join('') + '</div></section>' + footer();
  };
  function ligarCertificados() {
    ligarBase();
    $$('[data-reg-copiar]').forEach(b => b.onclick = async () => {
      try { await navigator.clipboard.writeText(b.dataset.regCopiar); toast('Link de verificação copiado.'); }
      catch { toast('Copia o link que está na tela.'); }
    });
    $$('[data-course]').forEach(b => b.onclick = () => go('curso', b.dataset.course));
  }

  /* ---------- portfólio ---------- */
  views.portfolio = function () {
    carregar();
    const head = cabeca('Portfólio · privado por padrão', 'Seu <em>portfólio</em> de aprendizagem',
      'Projetos, práticas, certificados e habilidades demonstradas reunidos automaticamente. Nada fica público sem você ativar o link, e você escolhe item a item o que aparece.');
    if (!dados.records) return head + estadoHtml();
    const p = dados.records.portfolio;
    setTimeout(ligarPortfolio, 0);
    return head + estadoHtml() +
      '<section class="secao reg-painel">' +
      '<form id="regPortfolioForm">' +
      '<label for="regHeadline">Como você se apresenta</label>' +
      '<input id="regHeadline" type="text" maxlength="160" value="' + esc(p.headline) + '" placeholder="Ex.: Estudante de programação e design">' +
      '<label for="regAbout">Sobre você</label>' +
      '<textarea id="regAbout" rows="3" maxlength="1200" placeholder="Conta sua trajetória do seu jeito">' + esc(p.about) + '</textarea>' +
      '<div class="reg-checks">' +
      [['showCertificates', 'Mostrar certificados'], ['showProjects', 'Mostrar projetos'], ['showEvidence', 'Mostrar práticas e exercícios']]
        .map(([k, label]) => '<label><input type="checkbox" id="reg-' + k + '" ' + (p.settings[k] ? 'checked' : '') + '> ' + label + '</label>').join('') +
      '</div><div class="acoes"><button class="btn" type="submit">Salvar portfólio</button>' +
      '<a class="btn secundario" href="/api/records/portfolio/export?format=pdf">Exportar PDF</a>' +
      '<a class="btn secundario" href="/api/records/portfolio/export?format=html">Exportar página</a>' +
      '<a class="btn secundario" href="/api/records/portfolio/export?format=json">Exportar dados</a></div></form>' +
      '<div class="aviso info"><strong>Link público: ' + (p.isPublic ? 'ativado' : 'desativado (privado)') + '.</strong> ' +
      esc(p.note) +
      (publicUrl ? '<br><a href="' + esc(publicUrl) + '" target="_blank" rel="noopener">' + esc(publicUrl) + '</a>' : '') +
      '<div class="acoes"><button class="btn ' + (p.isPublic ? 'secundario' : '') + '" id="regLinkPublico">' +
      (p.isPublic ? 'Desativar link público' : 'Ativar link público') + '</button>' +
      (p.isPublic ? '<button class="btn secundario" id="regNovoLink">Gerar link novo</button>' : '') + '</div></div>' +
      '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Evidências</span>' +
      '<h2>O que você já demonstrou</h2></div></div>' +
      (p.items.length ? '<div class="grade">' + p.items.map(i =>
        '<article class="cartao"><span class="area">' + esc(i.kind) + '</span><h3>' + esc(i.title) + '</h3>' +
        (i.description ? '<p>' + esc(i.description) + '</p>' : '') +
        (i.detail ? '<p class="sub">' + esc(i.detail) + '</p>' : '') +
        '<p class="sub">' + dataFmt(i.at) + (i.score ? ' · ' + i.score + '/100' : '') + '</p>' +
        (i.verificationCode ? '<p><a href="/verificar/' + esc(i.verificationCode) + '" target="_blank" rel="noopener">Verificar certificado</a></p>' : '') +
        (i.url ? '<p><a href="' + esc(i.url) + '" target="_blank" rel="noopener noreferrer">Abrir projeto</a></p>' : '') +
        '<label class="reg-visivel"><input type="checkbox" data-reg-visivel="' + esc(i.id) + '" ' +
        (p.visibility[i.id] !== false ? 'checked' : '') + '> Mostrar no portfólio</label>' +
        (i.kind === 'externo' ? '<div class="acoes"><button class="btn secundario" data-reg-apagar-item="' +
          esc(i.id.replace('externo:', '')) + '">Apagar item</button></div>' : '') +
        '</article>').join('') + '</div>'
        : '<div class="vazio"><h3>Ainda sem evidências</h3><p>Conclui exercícios, envia uma prática ou cria um projeto: eles aparecem aqui automaticamente.</p></div>') +
      '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Projeto externo</span>' +
      '<h2>Adicionar o que você fez fora</h2></div></div>' +
      '<form id="regItemForm"><label for="regItemTitulo">Título</label>' +
      '<input id="regItemTitulo" type="text" maxlength="160" required>' +
      '<label for="regItemDesc">Descrição</label><textarea id="regItemDesc" rows="2" maxlength="2000"></textarea>' +
      '<label for="regItemUrl">Link (opcional)</label><input id="regItemUrl" type="url" placeholder="https://…">' +
      '<div class="acoes"><button class="btn secundario" type="submit">Adicionar ao portfólio</button></div></form></section>' +
      footer();
  };
  function ligarPortfolio() {
    ligarBase();
    const form = $('#regPortfolioForm');
    if (form) form.onsubmit = async e => {
      e.preventDefault();
      try {
        const d = await api('/api/records/portfolio', { method: 'PUT', body: JSON.stringify({
          headline: $('#regHeadline').value, about: $('#regAbout').value,
          showCertificates: $('#reg-showCertificates').checked,
          showProjects: $('#reg-showProjects').checked,
          showEvidence: $('#reg-showEvidence').checked,
        }) });
        dados.records.portfolio = d.portfolio; toast('Portfólio salvo.'); render();
      } catch (err) { toast(err.message); }
    };
    const alternarLink = async ativar => {
      try {
        const d = await api('/api/records/portfolio/public-link',
          { method: 'POST', body: JSON.stringify({ enabled: ativar }) });
        publicUrl = d.publicUrl || '';
        toast(ativar ? 'Link público ativado. Guarda ele com carinho.' : 'Link público desativado. Portfólio privado de novo.');
        dados.status = 'idle'; await carregar(true);
      } catch (err) { toast(err.message); }
    };
    const btnLink = $('#regLinkPublico');
    if (btnLink) btnLink.onclick = () => alternarLink(!(dados.records.portfolio.isPublic));
    const btnNovo = $('#regNovoLink');
    if (btnNovo) btnNovo.onclick = () => alternarLink(true);
    $$('[data-reg-visivel]').forEach(input => input.onchange = async () => {
      try {
        const visibility = { [input.dataset.regVisivel]: input.checked };
        const d = await api('/api/records/portfolio', { method: 'PUT', body: JSON.stringify({ visibility }) });
        dados.records.portfolio = d.portfolio;
        toast(input.checked ? 'Item visível no portfólio.' : 'Item escondido do portfólio.');
      } catch (err) { toast(err.message); }
    });
    const itemForm = $('#regItemForm');
    if (itemForm) itemForm.onsubmit = async e => {
      e.preventDefault();
      try {
        const d = await api('/api/records/portfolio/items', { method: 'POST', body: JSON.stringify({
          title: $('#regItemTitulo').value, description: $('#regItemDesc').value, url: $('#regItemUrl').value }) });
        dados.records.portfolio = d.portfolio; toast('Projeto adicionado.'); render();
      } catch (err) { toast(err.message); }
    };
    $$('[data-reg-apagar-item]').forEach(b => b.onclick = async () => {
      try {
        const d = await api('/api/records/portfolio/items/' + b.dataset.regApagarItem, { method: 'DELETE' });
        dados.records.portfolio = d.portfolio; toast('Item apagado.'); render();
      } catch (err) { toast(err.message); }
    });
  }

  /* ---------- conquistas e relatório ---------- */
  views.conquistas = function () {
    carregar();
    const head = cabeca('Conquistas', 'Sua <em>galeria</em> de conquistas',
      'Sem ranking, sem comparação: só o que você demonstrou, no seu ritmo.');
    if (!dados.records) return head + estadoHtml();
    const a = dados.records.achievements;
    setTimeout(ligarBase, 0);
    return head + estadoHtml() + '<p class="sub">' + esc(a.note) + '</p><div class="grade">' +
      a.items.map(i => '<article class="cartao reg-conquista' + (i.unlocked ? ' desbloqueada' : '') + '">' +
        '<span class="reg-medalha" aria-hidden="true">' + icone(i.unlocked ? 'premio' : 'cadeado') + '</span>' +
        '<h3>' + esc(i.title) + '</h3><p>' + esc(i.description) + '</p>' +
        '<div class="reg-barra" role="progressbar" aria-valuenow="' + i.progressPercent + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(i.title) + '"><i style="width:' + i.progressPercent + '%"></i></div>' +
        '<p class="sub">' + i.current + ' de ' + i.goal + (i.unlocked ? ' · conquistada' : '') + '</p></article>').join('') +
      '</div>' + footer();
  };
  views.relatorio = function () {
    carregar();
    const head = cabeca('Relatório de evolução', 'Como você está <em>evoluindo</em>',
      'Evidências reais da sua aprendizagem: aulas demonstradas, exercícios corrigidos, práticas, projetos e certificados.');
    if (!dados.records) return head + estadoHtml();
    const r = dados.records.report, t = r.totals;
    setTimeout(ligarBase, 0);
    return head + estadoHtml() +
      '<div class="stats">' +
      [['Cursos começados', t.coursesStarted], ['Aulas demonstradas', t.lessonsDemonstrated],
       ['Certificados', t.certificates], ['Projetos', t.projects],
       ['Práticas enviadas', t.practices], ['Exercícios aprovados', t.exercisesPassed]]
        .map(([label, v]) => '<div class="stat"><strong>' + v + '</strong><span>' + label + '</span></div>').join('') +
      '</div><p class="sub">' + esc(r.note) + '</p>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Por curso</span>' +
      '<h2>Progresso demonstrado</h2></div></div>' +
      (r.courses.length ? '<div class="grade">' + r.courses.map(c =>
        '<article class="cartao"><span class="area">' + esc(c.etapa || '') + '</span><h3>' + esc(c.title) + '</h3>' +
        '<div class="reg-barra" role="progressbar" aria-valuenow="' + c.percent + '" aria-valuemin="0" aria-valuemax="100"><i style="width:' + c.percent + '%"></i></div>' +
        '<p class="sub">' + c.demonstrated + ' de ' + c.total + ' aulas demonstradas (' + c.percent + '%)' +
        (c.bestScore != null ? ' · melhor domínio ' + c.bestScore + '/100' : '') +
        (c.certificate ? ' · certificado ' + esc(c.certificate.verificationCode || '') : '') + '</p></article>').join('') + '</div>'
        : '<div class="vazio"><h3>Nenhum curso começado ainda</h3><p>Quando você demonstrar a primeira aula, ela aparece aqui.</p></div>') +
      '</section>' +
      (r.nextSteps.length ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Próximos passos</span>' +
        '<h2>Pra onde ir agora</h2></div></div><ul class="reg-lista">' +
        r.nextSteps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></section>' : '') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Evidências recentes</span>' +
      '<h2>O que você já mostrou</h2></div></div>' +
      (r.recentEvidence.length ? '<ul class="reg-lista">' + r.recentEvidence.map(e =>
        '<li><strong>' + esc(e.title) + '</strong> <span class="sub">· ' + esc(e.kind) + ' · ' + dataFmt(e.at) + '</span>' +
        (e.description ? '<br><span class="sub">' + esc(e.description) + '</span>' : '') + '</li>').join('') + '</ul>'
        : '<p class="sub">Nenhuma evidência ainda.</p>') + '</section>' + footer();
  };

  /* ---------- biblioteca offline ---------- */
  views.offline = function () {
    carregar(); carregarOffline();
    const head = cabeca('Biblioteca offline', 'Estudar <em>sem internet</em>',
      'Baixa os cursos que você está estudando e continua offline. Exercícios e práticas entram na fila e são corrigidos no servidor quando a conexão voltar — certificado nunca sai offline.');
    const fila = window.AXJOffline ? window.AXJOffline.lerFila() : [];
    const baixados = new Set(pacotes.map(p => p.courseId));
    const cursos = manifest ? lista(manifest.courses) : [];
    setTimeout(ligarOffline, 0);
    return head +
      '<section class="secao reg-painel"><p role="status"><strong>' +
      (navigator.onLine === false ? 'Você está offline agora.' : 'Você está online.') + '</strong> ' +
      pacotes.length + ' curso(s) neste aparelho · ' + bytesFmt(pacotes.reduce((n, p) => n + (p.bytes || 0), 0)) +
      ' · ' + fila.length + ' ação(ões) esperando sincronização.</p>' +
      '<div class="acoes"><button class="btn" id="regSyncFila" ' + (fila.length ? '' : 'disabled') + '>Sincronizar agora</button>' +
      '<label class="reg-visivel"><input type="checkbox" id="regLite" ' +
      (window.AXJOffline && window.AXJOffline.lite() ? 'checked' : '') +
      '> Modo leve pra aparelho fraco (menos animação e peso)</label></div>' +
      '<p class="sub">Aparelho fraco ou pouca memória? Baixa um curso por vez e apaga o que já terminou. ' +
      'O modo leve também liga sozinho quando o aparelho pede economia de dados.</p></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Neste aparelho</span>' +
      '<h2>Cursos baixados</h2></div></div>' +
      (pacotes.length ? '<div class="grade">' + pacotes.map(p =>
        '<article class="cartao"><span class="area">' + esc(p.etapa || '') + '</span><h3>' + esc(p.title) + '</h3>' +
        '<p class="sub">' + p.lessons + ' aulas · ' + bytesFmt(p.bytes) + ' · baixado em ' + dataFmt(p.downloadedAt) + '</p>' +
        '<div class="acoes"><button class="btn" data-reg-abrir-offline="' + esc(p.courseId) + '">Estudar offline</button>' +
        '<button class="btn secundario" data-reg-apagar-offline="' + esc(p.courseId) + '">Apagar daqui</button></div></article>').join('') + '</div>'
        : '<div class="vazio"><h3>Nenhum curso baixado</h3><p>Escolhe um curso abaixo e toca em baixar enquanto tem internet.</p></div>') +
      '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Baixar</span>' +
      '<h2>Cursos pra levar</h2></div></div>' +
      (cursos.length ? '<div class="grade">' + cursos.filter(c => c.enrolled || !baixados.has(c.id)).slice(0, 24).map(c =>
        '<article class="cartao"><span class="area">' + esc(c.etapa) + '</span><h3>' + esc(c.title) + '</h3>' +
        '<p class="sub">' + c.lessons + ' aulas' + (c.enrolled ? ' · você já está neste curso' : '') + '</p>' +
        '<div class="acoes"><button class="btn secundario" data-reg-baixar="' + esc(c.id) + '" ' +
        (baixados.has(c.id) ? 'disabled' : '') + '>' + (baixados.has(c.id) ? 'Já baixado' : 'Baixar pra offline') +
        '</button></div></article>').join('') + '</div>'
        : '<p class="sub">' + (navigator.onLine === false
          ? 'Offline: a lista de cursos pra baixar aparece quando a internet voltar. Os já baixados funcionam aqui em cima.'
          : 'Carregando a lista de cursos…') + '</p>') +
      '</section><div id="regOfflineAula"></div>' + footer();
  };
  function ligarOffline() {
    ligarBase();
    const sync = $('#regSyncFila');
    if (sync) sync.onclick = async () => {
      try {
        const d = await window.AXJOffline.sincronizarFila();
        toast(d && d.applied.length ? d.applied.length + ' ação(ões) sincronizada(s) e corrigida(s).'
          : 'Nada esperando sincronização.');
        dados.status = 'idle'; await carregar(true); render();
      } catch (e) { toast(e.message); }
    };
    const lite = $('#regLite');
    if (lite) lite.onchange = () => {
      window.AXJOffline.definirLite(lite.checked);
      toast(lite.checked ? 'Modo leve ligado.' : 'Modo leve desligado.');
    };
    $$('[data-reg-baixar]').forEach(b => b.onclick = async () => {
      b.disabled = true; b.textContent = 'Baixando…';
      try {
        await window.AXJOffline.baixarCurso(b.dataset.regBaixar);
        toast('Curso baixado. Já dá pra estudar sem internet.');
        await carregarOffline(); render();
      } catch (e) { toast(e.message); b.disabled = false; b.textContent = 'Baixar pra offline'; }
    });
    $$('[data-reg-apagar-offline]').forEach(b => b.onclick = async () => {
      await window.AXJOffline.apagarPacote(b.dataset.regApagarOffline);
      toast('Curso apagado deste aparelho.');
      await carregarOffline(); render();
    });
    $$('[data-reg-abrir-offline]').forEach(b => b.onclick = () => abrirCursoOffline(b.dataset.regAbrirOffline));
  }
  async function abrirCursoOffline(courseId) {
    const pkg = await window.AXJOffline.lerPacote(courseId);
    const alvo = $('#regOfflineAula');
    if (!pkg || !alvo) { toast('Não achei esse curso neste aparelho.'); return; }
    window.AXJOffline.enfileirar({ type: 'lesson-viewed', courseId, lessonId: pkg.lessons[0] && pkg.lessons[0].id });
    alvo.innerHTML = '<section class="secao reg-painel" aria-label="Curso offline"><h2>' + esc(pkg.course.title) + '</h2>' +
      '<p class="sub">' + esc(pkg.note) + '</p>' +
      pkg.lessons.map((l, i) => '<details class="reg-aula-offline"><summary>' + (i + 1) + '. ' + esc(l.title) + '</summary>' +
        '<p>' + esc(l.theory || l.content || l.objective || '') + '</p>' +
        (l.example ? '<p><strong>Exemplo:</strong> ' + esc(typeof l.example === 'string' ? l.example : (l.example.text || '')) + '</p>' : '') +
        lista(l.exercises).map(e => '<div class="reg-exercicio"><p><strong>Exercício:</strong> ' + esc(e.prompt) + '</p>' +
          (lista(e.options).length
            ? e.options.map((op, oi) => '<label class="reg-opcao"><input type="radio" name="off-' + esc(l.id) + '-' + esc(e.id) +
              '" value="' + oi + '"> ' + esc(op) + '</label>').join('')
            : '<textarea rows="3" id="off-txt-' + esc(l.id) + '-' + esc(e.id) + '" aria-label="Sua resposta"></textarea>') +
          '</div>').join('') +
        '<div class="acoes"><button class="btn secundario" data-reg-responder="' + esc(l.id) + '">Guardar respostas pra corrigir</button></div>' +
        '</details>').join('') + '</section>';
    alvo.scrollIntoView({ behavior: 'smooth' });
    $$('[data-reg-responder]').forEach(b => b.onclick = () => {
      const lesson = pkg.lessons.find(l => l.id === b.dataset.regResponder);
      const answers = {};
      for (const e of lista(lesson.exercises)) {
        const marcado = document.querySelector('input[name="off-' + lesson.id + '-' + e.id + '"]:checked');
        const texto = document.getElementById('off-txt-' + lesson.id + '-' + e.id);
        answers[e.id] = marcado ? Number(marcado.value) : (texto ? texto.value : '');
      }
      window.AXJOffline.enfileirar({ type: 'exercise-answers', courseId, lessonId: lesson.id, answers });
      toast(navigator.onLine === false
        ? 'Respostas guardadas. A correção acontece quando a internet voltar.'
        : 'Respostas enviadas pra correção no servidor.');
      render();
    });
  }

  /* ---------- motor da AXIA ---------- */
  views['motor-axia'] = function () {
    carregar();
    const head = cabeca('Motores da AXIA', 'Como a AXIA <em>funciona</em> pra você',
      'Três caminhos, mesma AXIA: online, ensino convencional sem IA e motor local offline no aplicativo. Você escolhe a preferência e a personalidade; nada é simulado.');
    if (!dados.records) return head + estadoHtml();
    const e = dados.records.engine;
    setTimeout(ligarMotor, 0);
    const modos = [['automatico', 'Automático (recomendado)'], ['online', 'Preferir online'],
      ['convencional', 'Só ensino convencional'], ['local', 'Preferir local offline (aplicativo)']];
    const personalidade = [
      ['formalidade', 'Formalidade', [['informal', 'Informal'], ['equilibrada', 'Equilibrada'], ['formal', 'Formal']]],
      ['humor', 'Humor', [['pouco', 'Pouco'], ['leve', 'Leve'], ['presente', 'Presente']]],
      ['objetividade', 'Detalhamento', [['direta', 'Direta'], ['equilibrada', 'Equilibrado'], ['detalhada', 'Detalhado']]],
      ['emojis', 'Emojis', [['nunca', 'Nunca'], ['poucos', 'Poucos'], ['livre', 'Livre']]],
      ['iniciativa', 'Iniciativa', [['espera-pedir', 'Espera pedir'], ['sugere', 'Sugere'], ['propoe', 'Propõe']]],
      ['ajuda', 'Ajuda em atividade', [['dica', 'Só dica'], ['guiada', 'Guiada'], ['passo-a-passo', 'Passo a passo']]],
    ];
    return head + estadoHtml() +
      '<section class="secao reg-painel"><p role="status"><strong>Agora:</strong> ' +
      esc((e.engines.find(x => x.id === e.chosen) || {}).label || e.chosen) + '</p>' +
      (e.limitation ? '<div class="aviso info">' + esc(e.limitation) + '</div>' : '') +
      '<div class="grade">' + e.engines.map(m =>
        '<article class="cartao"><span class="area">' + (m.available ? 'disponível' : 'ainda não') + '</span>' +
        '<h3>' + esc(m.label) + '</h3><p>' + esc(m.note) + '</p></article>').join('') + '</div>' +
      '<form id="regMotorForm"><label for="regModo">Preferência de motor</label>' +
      '<select id="regModo">' + modos.map(([v, label]) =>
        '<option value="' + v + '"' + (e.mode === v ? ' selected' : '') + '>' + label + '</option>').join('') + '</select>' +
      personalidade.map(([campo, label, opcoes]) =>
        '<label for="reg-pers-' + campo + '">' + label + '</label><select id="reg-pers-' + campo + '">' +
        opcoes.map(([v, l]) => '<option value="' + v + '"' + (e.personality[campo] === v ? ' selected' : '') + '>' + l + '</option>').join('') +
        '</select>').join('') +
      '<label for="regModeloLocal">Modelo local preferido (download opcional no aplicativo)</label>' +
      '<select id="regModeloLocal">' + e.localModels.map(m =>
        '<option value="' + esc(m.id) + '"' + (m.preferred ? ' selected' : '') + '>' +
        esc(m.label) + ' · ~' + m.downloadMb + ' MB · ainda não instalado</option>').join('') + '</select>' +
      '<div class="reg-checks"><label><input type="checkbox" id="regMemoriaLocal" ' +
      (e.localMemory.enabled ? 'checked' : '') + '> Memória local neste aparelho</label>' +
      '<label><input type="checkbox" id="regMemoriaSync" ' +
      (e.localMemory.syncToAccount ? 'checked' : '') + '> Sincronizar memória local com a conta</label></div>' +
      '<p class="sub">' + esc(e.localMemory.note) + ' A identidade e a personalidade são as mesmas em qualquer motor.</p>' +
      '<div class="acoes"><button class="btn" type="submit">Salvar preferências</button></div></form></section>' + footer();
  };
  function ligarMotor() {
    ligarBase();
    const form = $('#regMotorForm');
    if (!form) return;
    form.onsubmit = async ev => {
      ev.preventDefault();
      const personality = {};
      for (const campo of ['formalidade', 'humor', 'objetividade', 'emojis', 'iniciativa', 'ajuda'])
        personality[campo] = document.getElementById('reg-pers-' + campo).value;
      try {
        const d = await api('/api/records/engine', { method: 'PUT', body: JSON.stringify({
          mode: $('#regModo').value, personality,
          localModel: { preferredId: $('#regModeloLocal').value },
          localMemory: { enabled: $('#regMemoriaLocal').checked, syncToAccount: $('#regMemoriaSync').checked },
        }) });
        dados.records.engine = d.engine;
        toast('Preferências da AXIA salvas.');
        render();
      } catch (err) { toast(err.message); }
    };
  }

  /* ---------- menu Mais ---------- */
  const abrirMaisAnterior = abrirMais;
  abrirMais = function () {
    abrirMaisAnterior();
    const caixa = $('#modalCaixa .folha-itens');
    if (!caixa) return;
    const item = (nav, titulo, sub) => '<button type="button" class="folha-item" data-reg-nav="' + nav + '">' +
      '<span class="folha-icone">' + icone('premio') + '</span><span>' + titulo + '<small>' + sub + '</small></span>' +
      icone('seta', 'seta') + '</button>';
    caixa.insertAdjacentHTML('beforeend',
      item('portfolio', 'Meu portfólio', 'Privado por padrão, link opcional e exportação') +
      item('conquistas', 'Conquistas', 'Sua galeria, sem ranking') +
      item('relatorio', 'Relatório de evolução', 'Evidências e próximos passos') +
      item('offline', 'Biblioteca offline', 'Cursos baixados e sincronização posterior') +
      item('motor-axia', 'Motores da AXIA', 'Online, convencional, local e personalidade'));
    $$('#modalCaixa [data-reg-nav]').forEach(b => b.onclick = () => go(b.dataset.regNav));
  };

  window.AXJRecords = { carregar: () => carregar(true), dados: () => dados };
  carregar();
})();
