'use strict';
/* AXJLearn — Conexões (complemento 22): levantamento técnico honesto +
   integrações reais possíveis. Google (Drive/Docs/Sheets/Slides/Agenda/
   Tasks) via OAuth oficial no navegador: o token fica só na memória da
   aba, nunca vai pro servidor; aqui guardamos só metadado da conexão.
   Botão/redirecionamento NÃO é apresentado como integração funcional. */
(function () {
  if (window.__AXJ_CONEXOES__) return;
  window.__AXJ_CONEXOES__ = true;
  const lista = v => Array.isArray(v) ? v : [];
  let dados = { status: 'idle', payload: null, erro: null };
  const tokens = {}; // serviceId -> {accessToken, scopes, expiresAt} só em memória

  const GOOGLE = {
    'google-drive': { scopes: 'https://www.googleapis.com/auth/drive.file',
      nota: 'Permissão mínima: só arquivos que o AXJLearn criar ou que você abrir com ele. Não enxerga seu Drive inteiro.' },
    'google-docs': { scopes: 'https://www.googleapis.com/auth/drive.file',
      nota: 'Cria e importa documentos pelo Drive, com a mesma permissão mínima.' },
    'google-sheets': { scopes: 'https://www.googleapis.com/auth/drive.file',
      nota: 'Cria e importa planilhas pelo Drive, com a mesma permissão mínima.' },
    'google-slides': { scopes: 'https://www.googleapis.com/auth/drive.file',
      nota: 'Cria e importa apresentações pelo Drive, com a mesma permissão mínima.' },
    'google-agenda': { scopes: 'https://www.googleapis.com/auth/calendar.events',
      nota: 'Só eventos das suas agendas: ver próximos compromissos e criar lembrete de estudo/prova.' },
    'google-tasks': { scopes: 'https://www.googleapis.com/auth/tasks',
      nota: 'Suas listas de tarefas: ver e criar tarefa de estudo.' },
  };

  async function carregar(forcar) {
    if (dados.status === 'loading') return;
    if (!forcar && dados.status === 'ok') return;
    dados.status = 'loading';
    try { dados.payload = await api('/api/integrations'); dados.status = 'ok'; dados.erro = null; }
    catch (e) { dados.status = 'erro'; dados.erro = e.message; }
    if (view === 'conexoes') render();
  }
  const recarregar = () => { dados.status = 'idle'; return carregar(true); };

  function googleToken(serviceId) {
    return new Promise(async (resolve, reject) => {
      const cfg = GOOGLE[serviceId];
      const clientId = (dados.payload && dados.payload.googleClientId) || window.__AXJ_GOOGLE_CLIENT_ID__;
      if (!cfg) return reject(new Error('Este serviço não conecta por aqui ainda.'));
      if (!clientId) return reject(new Error('O login com Google ainda não está configurado neste servidor.'));
      try { await loadGoogleScript(); } catch { return reject(new Error('Não consegui carregar o login oficial do Google.')); }
      if (!(window.google && google.accounts && google.accounts.oauth2))
        return reject(new Error('Login do Google indisponível agora. Tenta de novo em instantes.'));
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId, scope: cfg.scopes,
        callback: resp => {
          if (resp && resp.access_token) {
            tokens[serviceId] = { accessToken: resp.access_token, scopes: resp.scope || cfg.scopes,
              expiresAt: Date.now() + (Number(resp.expires_in) || 3600) * 1000 };
            resolve(tokens[serviceId]);
          } else reject(new Error('A autorização não foi concluída.'));
        },
        error_callback: err => reject(new Error('O Google recusou ou fechou a autorização' +
          (err && err.type ? ' (' + err.type + ')' : '') + '. Se a API ainda não foi ativada no projeto do Google Cloud, é isso que falta.')),
      });
      client.requestAccessToken({ prompt: '' });
    });
  }
  async function gapi(serviceId, url, opts) {
    let tk = tokens[serviceId];
    if (!tk || tk.expiresAt < Date.now() + 30000) tk = await googleToken(serviceId);
    const r = await fetch(url, { ...(opts || {}),
      headers: { Authorization: 'Bearer ' + tk.accessToken, 'Content-Type': 'application/json', ...((opts && opts.headers) || {}) } });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data.error && (data.error.message || data.error.status)) || ('Erro ' + r.status);
      throw new Error(/has not been used|is disabled|SERVICE_DISABLED/i.test(msg)
        ? 'A API deste serviço ainda não foi ativada no projeto do Google Cloud do AXJLearn. A conexão está pronta no site; falta esse passo de configuração.'
        : msg);
    }
    return data;
  }
  async function registrarConexao(serviceId) {
    await api('/api/integrations/connections/' + encodeURIComponent(serviceId), { method: 'PUT',
      body: JSON.stringify({ status: 'conectado', scopes: tokens[serviceId] ? tokens[serviceId].scopes : '' }) });
  }

  const ROTULO_CAT = {
    'completa-gratuita': 'Integração completa e gratuita',
    'config-api': 'Exige configuração de API',
    'aprovacao-externa': 'Exige aprovação externa',
    'custo': 'Pode ter custo',
    'import-export-link': 'Só importação, exportação ou link',
    'inviavel': 'Inviável hoje',
  };
  const ROTULO_STATUS = {
    'real-agora': 'Funciona aqui',
    'precisa-configuracao': 'Pronto no site, falta configuração',
    'link-importacao': 'Link/importação honesto',
    'planejado': 'Planejado',
  };

  function cartaoServico(s, conexoes) {
    const conn = conexoes[s.id];
    const conectado = !!(tokens[s.id] || (conn && conn.status === 'conectado'));
    const google = !!GOOGLE[s.id];
    return '<article class="cartao cx-item"><div class="cartao-topo"><span class="area">' + esc(s.grupo) + '</span>' +
      '<span class="selo">' + esc(ROTULO_STATUS[s.status] || s.status) + '</span></div>' +
      '<h3>' + esc(s.nome) + '</h3><p>' + esc(s.utilidadeEducacional || s.utilidade) + '</p>' +
      '<p class="sub"><strong>Tipo:</strong> ' + lista(s.categorias || s.categoria).map(c => esc(ROTULO_CAT[c] || c)).join(' · ') + '<br>' +
      '<strong>Permissão mínima:</strong> ' + esc(s.permissoesMinimas || '—') + '<br>' +
      '<strong>Custo:</strong> ' + esc(s.custo || '—') + '</p>' +
      (lista(s.requisitos).length ? '<details><summary>O que precisa pra ligar</summary><ul>' +
        s.requisitos.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></details>' : '') +
      (google ? '<p class="sub">' + esc(GOOGLE[s.id].nota) + '</p>' : '') +
      '<div class="acoes">' +
      (google
        ? (conectado
          ? '<button class="btn" data-cx-usar="' + esc(s.id) + '">Usar agora</button>' +
            '<button class="btn secundario" data-cx-desconectar="' + esc(s.id) + '">Desconectar e revogar</button>'
          : '<button class="btn" data-cx-conectar="' + esc(s.id) + '">Conectar com Google</button>')
        : '') +
      (s.docUrl ? '<a class="btn secundario" href="' + esc(s.docUrl) + '" target="_blank" rel="noopener noreferrer">Documentação oficial</a>' : '') +
      '</div>' +
      (conectado && google ? '<p class="sub">Conectado nesta aba. O acesso fica só na memória do navegador e some ao fechar; desconectar revoga no Google.</p>' : '') +
      '</article>';
  }

  views.conexoes = function () {
    carregar();
    const cabeca = pageHead('Configurações · Conexões', 'Serviços <em>conectados</em>',
      'Conecta só o que tem utilidade educacional de verdade, com autenticação oficial e a menor permissão possível. O que é só link aparece como link — nada de botão fingindo integração.');
    if (dados.status === 'loading' || dados.status === 'idle')
      return cabeca + '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub">Levantando as integrações…</p></section>' + footer();
    if (dados.status === 'erro')
      return cabeca + '<div class="aviso erro" role="alert"><strong>Não consegui carregar.</strong> ' + esc(dados.erro) +
        '<div class="acoes"><button class="btn secundario" data-cx-retry>Tentar de novo</button></div></div>' + footer();
    const d = dados.payload || {};
    const survey = lista(d.survey), conexoes = d.connections || {};
    const grupos = [...new Set(survey.map(s => s.grupo))];
    return cabeca +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Pesquisa educacional</span>' +
      '<h2>Pesquisar em fontes reais</h2></div></div>' +
      '<p class="sub">Wikipédia, OpenAlex e Google Books respondem de verdade aqui. Google Acadêmico, SciELO e YouTube entram como link de busca rotulado, porque não têm API pública livre pra isso.</p>' +
      '<form id="cxPesquisa" class="arq-busca"><label class="sr" for="cxQ">Assunto da pesquisa</label>' +
      '<input id="cxQ" type="search" placeholder="Ex.: frações, fotossíntese, história do Brasil">' +
      '<button class="btn" type="submit">Pesquisar</button></form><div id="cxResultados" aria-live="polite"></div></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> GitHub</span>' +
      '<h2>Projeto público vira material</h2></div></div>' +
      '<p class="sub">Cola o link de um repositório público: a gente lê a estrutura e o README pra você estudar por ele. Repositório privado precisa de autorização própria do GitHub, ainda não ligada.</p>' +
      '<form id="cxGithub" class="arq-busca"><label class="sr" for="cxRepo">Link do repositório</label>' +
      '<input id="cxRepo" type="url" placeholder="https://github.com/dono/projeto">' +
      '<button class="btn" type="submit">Ler projeto</button></form><div id="cxGithubResultado" aria-live="polite"></div></section>' +
      grupos.map(g => '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> ' + esc(g) +
        '</span><h2>' + esc(g) + '</h2></div></div><div class="grade">' +
        survey.filter(s => s.grupo === g).map(s => cartaoServico(s, conexoes)).join('') + '</div></section>').join('') +
      footer();
  };

  async function usarGoogle(serviceId) {
    modal('<h2>Carregando…</h2><p class="sub">Falando com o Google com a permissão que você autorizou.</p>');
    try {
      if (serviceId === 'google-agenda') {
        const agora = new Date().toISOString();
        const d = await gapi(serviceId, 'https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=' +
          encodeURIComponent(agora) + '&maxResults=10&singleEvents=true&orderBy=startTime');
        modal('<h2>Seus próximos compromissos</h2>' + (lista(d.items).length
          ? '<ul>' + d.items.map(ev => '<li><strong>' + esc(ev.summary || '(sem título)') + '</strong><br><small>' +
            esc((ev.start && (ev.start.dateTime || ev.start.date)) || '') + '</small></li>').join('') + '</ul>'
          : '<p>Nenhum compromisso próximo na agenda principal.</p>') +
          '<h3>Criar lembrete de estudo</h3><label>Título<input id="cxEvTitulo" type="text" placeholder="Ex.: Revisar frações"></label>' +
          '<label>Quando<input id="cxEvQuando" type="datetime-local"></label>' +
          '<div class="acoes"><button class="btn" id="cxEvCriar">Criar na agenda</button>' +
          '<button class="btn secundario" onclick="closeModal()">Fechar</button></div>');
        document.querySelector('#cxEvCriar').onclick = async () => {
          const titulo = document.querySelector('#cxEvTitulo').value.trim();
          const quando = document.querySelector('#cxEvQuando').value;
          if (!titulo || !quando) return toast('Preenche título e horário.');
          const inicio = new Date(quando), fim = new Date(inicio.getTime() + 3600000);
          await gapi(serviceId, 'https://www.googleapis.com/calendar/v3/calendars/primary/events', { method: 'POST',
            body: JSON.stringify({ summary: titulo, start: { dateTime: inicio.toISOString() }, end: { dateTime: fim.toISOString() } }) });
          toast('Lembrete criado na sua agenda.'); closeModal();
        };
        return;
      }
      if (serviceId === 'google-tasks') {
        const listas = await gapi(serviceId, 'https://tasks.googleapis.com/tasks/v1/users/@me/lists');
        const primeira = lista(listas.items)[0];
        let tarefas = [];
        if (primeira) {
          const t = await gapi(serviceId, 'https://tasks.googleapis.com/tasks/v1/lists/' +
            encodeURIComponent(primeira.id) + '/tasks?showCompleted=false');
          tarefas = lista(t.items);
        }
        modal('<h2>Suas tarefas</h2>' + (tarefas.length
          ? '<ul>' + tarefas.map(t => '<li>' + esc(t.title) + (t.due ? ' <small>· ' + esc(t.due.slice(0, 10)) + '</small>' : '') + '</li>').join('') + '</ul>'
          : '<p>Nenhuma tarefa aberta na primeira lista.</p>') +
          '<h3>Nova tarefa de estudo</h3><label>Título<input id="cxTaskTitulo" type="text" placeholder="Ex.: Fazer exercícios de português"></label>' +
          '<div class="acoes"><button class="btn" id="cxTaskCriar">Criar tarefa</button>' +
          '<button class="btn secundario" onclick="closeModal()">Fechar</button></div>');
        document.querySelector('#cxTaskCriar').onclick = async () => {
          const titulo = document.querySelector('#cxTaskTitulo').value.trim();
          if (!titulo || !primeira) return toast('Escreve o título da tarefa.');
          await gapi(serviceId, 'https://tasks.googleapis.com/tasks/v1/lists/' + encodeURIComponent(primeira.id) + '/tasks',
            { method: 'POST', body: JSON.stringify({ title: titulo }) });
          toast('Tarefa criada.'); closeModal();
        };
        return;
      }
      /* Drive/Docs/Sheets/Slides: arquivos que o AXJLearn criou ou você abriu com ele */
      const mime = { 'google-docs': 'application/vnd.google-apps.document',
        'google-sheets': 'application/vnd.google-apps.spreadsheet',
        'google-slides': 'application/vnd.google-apps.presentation' }[serviceId];
      const q = mime ? "mimeType='" + mime + "' and trashed=false" : 'trashed=false';
      const d = await gapi(serviceId, 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) +
        '&pageSize=20&fields=files(id,name,mimeType,modifiedTime,webViewLink)');
      const nomeNovo = { 'google-drive': 'arquivo de texto', 'google-docs': 'documento',
        'google-sheets': 'planilha', 'google-slides': 'apresentação' }[serviceId];
      modal('<h2>Seus arquivos ligados ao AXJLearn</h2>' +
        '<p class="sub">Com a permissão mínima, aqui aparecem só os arquivos que o AXJLearn criou ou que você abriu com ele — não o Drive inteiro.</p>' +
        (lista(d.files).length ? '<ul class="arq-entradas">' + d.files.map(f =>
          '<li><span>' + esc(f.name) + '</span><small>' + esc((f.modifiedTime || '').slice(0, 10)) + '</small>' +
          (f.webViewLink ? '<a class="btn secundario" href="' + esc(f.webViewLink) + '" target="_blank" rel="noopener noreferrer">Abrir no Google</a>' : '') +
          '<button class="btn secundario" data-cx-importar="' + esc(f.id) + '" data-cx-nome="' + esc(f.name) +
          '" data-cx-mime="' + esc(f.mimeType) + '" data-cx-servico="' + esc(serviceId) + '">Trazer pra Central</button></li>').join('') + '</ul>'
          : '<p>Nenhum arquivo ligado ainda. Cria o primeiro aqui embaixo.</p>') +
        '<h3>Criar ' + nomeNovo + ' novo no seu Google</h3>' +
        '<label>Nome<input id="cxNovoNome" type="text" placeholder="Ex.: Resumo de frações"></label>' +
        '<div class="acoes"><button class="btn" id="cxCriar">Criar no meu Google</button>' +
        '<button class="btn secundario" onclick="closeModal()">Fechar</button></div>');
      document.querySelectorAll('[data-cx-importar]').forEach(b => b.onclick = async () => {
        try {
          const exportMime = { 'application/vnd.google-apps.document': 'application/pdf',
            'application/vnd.google-apps.spreadsheet': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.google-apps.presentation': 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }[b.dataset.cxMime];
          const url = exportMime
            ? 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(b.dataset.cxImportar) + '/export?mimeType=' + encodeURIComponent(exportMime)
            : 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(b.dataset.cxImportar) + '?alt=media';
          let tk = tokens[b.dataset.cxServico];
          if (!tk || tk.expiresAt < Date.now() + 30000) tk = await googleToken(b.dataset.cxServico);
          const r = await fetch(url, { headers: { Authorization: 'Bearer ' + tk.accessToken } });
          if (!r.ok) throw new Error('O Google não liberou baixar esse arquivo agora (' + r.status + ').');
          const blob = await r.blob();
          const ext = exportMime === 'application/pdf' ? '.pdf'
            : exportMime && exportMime.includes('spreadsheet') ? '.xlsx'
            : exportMime ? '.pptx' : '';
          const nome = b.dataset.cxNome + (ext && !b.dataset.cxNome.toLowerCase().endsWith(ext) ? ext : '');
          const dataUrl = await new Promise((resolve, reject) => {
            const rd = new FileReader(); rd.onload = () => resolve(String(rd.result)); rd.onerror = reject; rd.readAsDataURL(blob);
          });
          await api('/api/files/items', { method: 'POST', body: JSON.stringify({
            name: nome, category: 'importado do Google', file: { name: nome, mime: blob.type, dataUrl } }) });
          toast('Trouxe pra sua Central de Arquivos.'); closeModal();
        } catch (err) { toast(err.message); }
      });
      document.querySelector('#cxCriar').onclick = async () => {
        const nome = document.querySelector('#cxNovoNome').value.trim();
        if (!nome) return toast('Dá um nome primeiro.');
        const corpo = { name: nome };
        if (mime) corpo.mimeType = mime;
        const criado = await gapi(serviceId, 'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
          { method: 'POST', body: JSON.stringify(corpo) });
        toast('Criado no seu Google: ' + (criado.name || nome));
        await usarGoogle(serviceId);
      };
    } catch (e) {
      modal('<h2>Não consegui usar agora</h2><p>' + esc(e.message) + '</p>' +
        '<div class="acoes"><button class="btn" onclick="closeModal()">Fechar</button></div>');
    }
  }

  document.addEventListener('click', async e => {
    if (view !== 'conexoes') return;
    const t = e.target.closest('[data-cx-retry],[data-cx-conectar],[data-cx-usar],[data-cx-desconectar]');
    if (!t) return;
    try {
      if (t.hasAttribute('data-cx-retry')) await recarregar();
      else if (t.hasAttribute('data-cx-conectar')) {
        const id = t.dataset.cxConectar;
        await googleToken(id);
        await registrarConexao(id);
        toast('Conectado com a permissão mínima.');
        await recarregar();
      } else if (t.hasAttribute('data-cx-usar')) await usarGoogle(t.dataset.cxUsar);
      else if (t.hasAttribute('data-cx-desconectar')) {
        const id = t.dataset.cxDesconectar;
        const tk = tokens[id];
        if (tk && window.google && google.accounts && google.accounts.oauth2 && google.accounts.oauth2.revoke) {
          await new Promise(resolve => google.accounts.oauth2.revoke(tk.accessToken, resolve));
        }
        delete tokens[id];
        await api('/api/integrations/connections/' + encodeURIComponent(id), { method: 'DELETE' });
        toast('Desconectado e acesso revogado.');
        await recarregar();
      }
    } catch (err) { toast(err.message); }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id === 'cxPesquisa') {
      e.preventDefault();
      const q = document.querySelector('#cxQ').value.trim();
      const caixa = document.querySelector('#cxResultados');
      if (!q) return;
      caixa.innerHTML = '<p class="sub">Pesquisando nas fontes…</p>';
      try {
        const d = await api('/api/integrations/research?q=' + encodeURIComponent(q));
        caixa.innerHTML = lista(d.resultados || d.results).length
          ? '<div class="grade">' + (d.resultados || d.results).map(r => '<article class="cartao"><div class="cartao-topo">' +
            '<span class="area">' + esc(r.fonte) + '</span>' + (r.ano ? '<span class="selo">' + esc(r.ano) + '</span>' : '') + '</div>' +
            '<h3>' + esc(r.titulo) + '</h3>' + (r.autores ? '<p class="sub">' + esc(r.autores) + '</p>' : '') +
            '<p>' + esc(r.resumo || '') + '</p><div class="acoes"><a class="btn secundario" href="' + esc(r.url) +
            '" target="_blank" rel="noopener noreferrer">Abrir na fonte</a></div></article>').join('') + '</div>' +
            (d.erros && Object.keys(d.erros).length ? '<p class="sub">Fonte que não respondeu agora: ' + Object.keys(d.erros).map(esc).join(', ') + '.</p>' : '')
          : '<p>Nada encontrado agora. Tenta outras palavras.</p>';
      } catch (err) { caixa.innerHTML = '<div class="aviso erro">' + esc(err.message) + '</div>'; }
    }
    if (e.target.id === 'cxGithub') {
      e.preventDefault();
      const repoUrl = document.querySelector('#cxRepo').value.trim();
      const caixa = document.querySelector('#cxGithubResultado');
      caixa.innerHTML = '<p class="sub">Lendo o projeto público…</p>';
      try {
        const d = await api('/api/integrations/github/import', { method: 'POST', body: JSON.stringify({ repoUrl }) });
        const r = d.repo || {};
        caixa.innerHTML = '<article class="cartao"><h3>' + esc(r.fullName || '') + '</h3>' +
          '<p>' + esc(r.descricao || r.description || 'Sem descrição.') + '</p>' +
          '<p class="sub">Linguagem principal: ' + esc(r.linguagem || r.language || '—') + ' · ' + lista(d.arquivosPrincipais || d.files).length + ' arquivos principais listados</p>' +
          (lista(d.arquivosPrincipais || d.files).length ? '<ul class="arq-entradas">' + (d.arquivosPrincipais || d.files).slice(0, 60).map(f =>
            '<li><span>' + esc(f.path || f) + '</span></li>').join('') + '</ul>' : '') +
          (d.readme ? '<h4>README</h4><pre class="arq-previa-texto">' + esc(String((d.readme && d.readme.texto) || d.readme).slice(0, 8000)) + '</pre>' : '') +
          '<div class="acoes"><button class="btn" id="cxGithubGuardar">Guardar como material de estudo</button></div></article>';
        document.querySelector('#cxGithubGuardar').onclick = async () => {
          try {
            await api('/api/files/items', { method: 'POST', body: JSON.stringify({
              name: (r.fullName || 'Projeto GitHub') + ' (GitHub)', storage: 'externo',
              externalUrl: r.url || r.htmlUrl || repoUrl, category: 'projeto GitHub', tags: ['github'] }) });
            toast('Guardado na Central de Arquivos.');
          } catch (err) { toast(err.message); }
        };
      } catch (err) { caixa.innerHTML = '<div class="aviso erro">' + esc(err.message) + '</div>'; }
    }
  });
})();
