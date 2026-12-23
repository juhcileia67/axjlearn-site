'use strict';
/* AXJLearn — Central de Arquivos e Materiais Pessoais (complemento 21).
   Independente de curso: pastas, busca, etiquetas, versões, lixeira,
   prévia, espaço, offline neste aparelho e exploração segura de ZIP.
   Privado por padrão. Nada enviado é executado. */
(function () {
  if (window.__AXJ_ARQUIVOS__) return;
  window.__AXJ_ARQUIVOS__ = true;
  const lista = v => Array.isArray(v) ? v : [];
  let dados = { status: 'idle', payload: null, erro: null };
  let filtro = { q: '', folderId: '', category: '', tag: '', favorite: false, trash: false };
  const selecionados = new Set();
  let locais = [];

  const fmtBytes = n => {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  };
  const fmtData = t => t ? new Date(t).toLocaleDateString('pt-BR') : '';

  /* ---------- offline neste aparelho (IndexedDB) ---------- */
  function idb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('Este navegador não guarda arquivos offline aqui.'));
      const req = indexedDB.open('axjlearn-arquivos', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('arquivos', { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbTx(modo, fn) {
    const db = await idb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('arquivos', modo);
      const store = tx.objectStore('arquivos');
      const out = fn(store);
      tx.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
      tx.onerror = () => reject(tx.error);
    });
  }
  async function carregarLocais() {
    try { locais = lista(await idbTx('readonly', s => s.getAll())); }
    catch { locais = []; }
  }
  async function guardarLocal(file) {
    const item = { id: 'local-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      name: file.name, size: file.size, mime: file.type || 'application/octet-stream',
      createdAt: Date.now(), blob: file };
    await idbTx('readwrite', s => s.put(item));
    await carregarLocais();
    return item;
  }
  window.AXJArquivosLocais = { guardar: guardarLocal, listar: async () => { await carregarLocais(); return locais; } };

  async function carregar(forcar) {
    if (dados.status === 'loading') return;
    if (!forcar && dados.status === 'ok') return;
    dados.status = 'loading';
    const qs = new URLSearchParams();
    if (filtro.q) qs.set('q', filtro.q);
    if (filtro.folderId) qs.set('folderId', filtro.folderId);
    if (filtro.category) qs.set('category', filtro.category);
    if (filtro.tag) qs.set('tag', filtro.tag);
    if (filtro.favorite) qs.set('favorite', '1');
    if (filtro.trash) qs.set('trash', '1');
    try {
      dados.payload = await api('/api/files?' + qs.toString());
      dados.status = 'ok'; dados.erro = null;
    } catch (e) { dados.status = 'erro'; dados.erro = e.message; }
    await carregarLocais();
    if (view === 'arquivos') render();
  }
  const recarregar = () => { dados.status = 'idle'; return carregar(true); };

  function lerDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => reject(new Error('Não consegui ler ' + file.name));
      r.readAsDataURL(file);
    });
  }

  async function enviarArquivos(fileList, destino) {
    const files = [...fileList];
    if (!files.length) return;
    let ok = 0; const erros = [];
    for (const file of files) {
      try {
        if (destino === 'local') { await guardarLocal(file); ok++; continue; }
        const dataUrl = await lerDataUrl(file);
        await api('/api/files/items', { method: 'POST', body: JSON.stringify({
          name: file.name, folderId: filtro.folderId || null,
          file: { name: file.name, mime: file.type, dataUrl } }) });
        ok++;
      } catch (e) { erros.push(file.name + ': ' + e.message); }
    }
    toast(ok ? ok + ' arquivo(s) guardado(s).' : 'Nada foi guardado.');
    if (erros.length) modal('<h2>Alguns arquivos não entraram</h2><ul>' +
      erros.map(e => '<li>' + esc(e) + '</li>').join('') +
      '</ul><div class="acoes"><button class="btn" onclick="closeModal()">Entendi</button></div>');
    await recarregar();
  }

  function cartaoItem(it) {
    const sel = selecionados.has(it.id);
    const versoes = lista(it.versions).length;
    return '<article class="cartao arq-item">' +
      '<label class="arq-sel"><input type="checkbox" data-arq-sel="' + esc(it.id) + '"' + (sel ? ' checked' : '') +
      ' aria-label="Selecionar ' + esc(it.name) + '"></label>' +
      '<div class="arq-corpo"><h3>' + (it.favorite ? '★ ' : '') + esc(it.name) + '</h3>' +
      '<p class="sub">' + esc(it.category || 'arquivo') + ' · ' + fmtBytes(it.size) + ' · ' + fmtData(it.updatedAt || it.createdAt) +
      (versoes > 1 ? ' · ' + versoes + ' versões' : '') +
      (it.storage === 'externo' ? ' · guardado fora (link)' : ' · na plataforma') + '</p>' +
      (lista(it.tags).length ? '<p class="arq-tags">' + it.tags.map(t => '<button type="button" class="selo" data-arq-tag="' + esc(t) + '">' + esc(t) + '</button>').join(' ') + '</p>' : '') +
      (it.limitation ? '<p class="sub">' + esc(it.limitation) + '</p>' : '') +
      '<div class="acoes arq-acoes">' +
      (filtro.trash
        ? '<button class="btn secundario" data-arq-restaurar="' + esc(it.id) + '">Restaurar</button>' +
          '<button class="btn secundario" data-arq-apagar="' + esc(it.id) + '">Apagar de vez</button>'
        : '<button class="btn" data-arq-abrir="' + esc(it.id) + '">Abrir</button>' +
          '<button class="btn secundario" data-arq-axia="' + esc(it.id) + '">AXIA, me ensina com isso</button>' +
          '<button class="btn secundario" data-arq-editar="' + esc(it.id) + '">Organizar</button>' +
          '<button class="btn secundario" data-arq-lixeira="' + esc(it.id) + '">Lixeira</button>') +
      '</div></div></article>';
  }

  views.arquivos = function () {
    carregar();
    const cabeca = pageHead('Seus materiais · privado', 'Central de <em>arquivos</em>',
      'Guarda o que é seu — com ou sem curso: ZIP de projeto, PDF, foto, áudio, livro, código. Organiza em pastas, etiqueta, favorita e pede pra AXIA ensinar usando o próprio arquivo. Nada é executado e nada fica público.');
    if (dados.status === 'loading' || dados.status === 'idle')
      return cabeca + '<section class="secao" aria-busy="true"><div class="esqueleto"></div><p class="sub">Abrindo sua central…</p></section>' + footer();
    if (dados.status === 'erro')
      return cabeca + '<div class="aviso erro" role="alert"><strong>Não consegui abrir.</strong> ' + esc(dados.erro) +
        '<div class="acoes"><button class="btn secundario" data-arq-retry>Tentar de novo</button></div></div>' + footer();
    const d = dados.payload || {};
    const pastas = lista(d.folders), itens = lista(d.items);
    const uso = d.usage || {};
    const pct = uso.quotaBytes ? Math.min(100, Math.round(100 * (uso.usedBytes || 0) / uso.quotaBytes)) : 0;
    const categorias = [...new Set(itens.map(i => i.category).filter(Boolean))];
    const pastaAtual = pastas.find(p => p.id === filtro.folderId);
    return cabeca +
      '<section class="secao arq-topo">' +
      '<div class="arq-uso" role="status"><strong>' + fmtBytes(uso.usedBytes) + ' de ' + fmtBytes(uso.quotaBytes) + '</strong> na plataforma' +
      '<div class="arq-barra" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<small>' + esc((d.limits && d.limits.note) || '') + ' Arquivo grande ou projeto inteiro: guarda no seu Drive/aparelho e traz o link — seu armazenamento primeiro.</small></div>' +
      '<div class="acoes arq-enviar">' +
      '<label class="btn">Enviar pra plataforma<input type="file" id="arqUpload" multiple hidden></label>' +
      '<label class="btn secundario">Guardar só neste aparelho<input type="file" id="arqUploadLocal" multiple hidden></label>' +
      '<button class="btn secundario" id="arqLink">Guardar link externo</button>' +
      '<button class="btn secundario" id="arqNovaPasta">Nova pasta</button></div>' +
      '<form id="arqBusca" class="arq-busca"><label class="sr" for="arqQ">Buscar nos seus arquivos</label>' +
      '<input id="arqQ" type="search" placeholder="Buscar por nome, etiqueta…" value="' + esc(filtro.q) + '">' +
      '<select id="arqCategoria" aria-label="Categoria"><option value="">Todas as categorias</option>' +
      categorias.map(c => '<option value="' + esc(c) + '"' + (filtro.category === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
      '<button class="btn" type="submit">Buscar</button></form>' +
      '<div class="acoes arq-filtros" role="group" aria-label="Filtrar arquivos">' +
      '<button class="btn ' + (!filtro.trash && !filtro.favorite ? '' : 'secundario') + '" data-arq-filtro="todos">Todos</button>' +
      '<button class="btn ' + (filtro.favorite ? '' : 'secundario') + '" data-arq-filtro="favoritos">★ Favoritos</button>' +
      '<button class="btn ' + (filtro.trash ? '' : 'secundario') + '" data-arq-filtro="lixeira">Lixeira</button>' +
      (filtro.tag ? '<button class="btn secundario" data-arq-filtro="semtag">Etiqueta: ' + esc(filtro.tag) + ' ✕</button>' : '') +
      '</div>' +
      '<nav class="arq-pastas" aria-label="Pastas">' +
      '<button type="button" class="selo' + (!filtro.folderId ? ' ativo' : '') + '" data-arq-pasta="">Tudo</button>' +
      pastas.map(p => '<button type="button" class="selo' + (filtro.folderId === p.id ? ' ativo' : '') + '" data-arq-pasta="' + esc(p.id) + '">' +
        esc(p.parentId ? '↳ ' : '') + esc(p.name) + '</button>').join('') +
      (pastaAtual ? '<button type="button" class="selo" data-arq-pasta-editar="' + esc(pastaAtual.id) + '">Renomear/apagar esta pasta</button>' : '') +
      '</nav>' +
      (selecionados.size ? '<div class="acoes arq-bulk" role="group" aria-label="Ações nos selecionados"><strong>' + selecionados.size + ' selecionado(s)</strong>' +
        '<button class="btn secundario" data-arq-bulk="favorite">Favoritar</button>' +
        '<button class="btn secundario" data-arq-bulk="' + (filtro.trash ? 'restore' : 'trash') + '">' + (filtro.trash ? 'Restaurar' : 'Mandar pra lixeira') + '</button>' +
        (filtro.trash ? '<button class="btn secundario" data-arq-bulk="delete">Apagar de vez</button>' : '') +
        '<button class="btn secundario" data-arq-bulk="limpar">Limpar seleção</button></div>' : '') +
      '</section>' +
      '<section class="secao">' + (itens.length
        ? '<div class="grade arq-grade">' + itens.map(cartaoItem).join('') + '</div>'
        : '<div class="vazio"><h3>' + (filtro.trash ? 'Lixeira vazia' : 'Nada aqui ainda') + '</h3><p>' +
          (filtro.trash ? 'O que você mandar pra lixeira fica aqui até restaurar ou apagar de vez.'
            : 'Envia um arquivo, guarda um link do seu Drive ou guarda só neste aparelho pra usar offline.') + '</p></div>') +
      '</section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Offline</span>' +
      '<h2>Neste aparelho</h2></div></div>' +
      '<p class="sub">Estes ficam só aqui, disponíveis sem internet e sem ocupar a plataforma. Não sincronizam sozinhos.</p>' +
      (locais.length ? '<div class="grade arq-grade">' + locais.map(l =>
        '<article class="cartao arq-item"><div class="arq-corpo"><h3>' + esc(l.name) + '</h3>' +
        '<p class="sub">' + fmtBytes(l.size) + ' · ' + fmtData(l.createdAt) + ' · só neste aparelho</p>' +
        '<div class="acoes"><button class="btn" data-arq-local-abrir="' + esc(l.id) + '">Abrir</button>' +
        '<button class="btn secundario" data-arq-local-apagar="' + esc(l.id) + '">Apagar daqui</button></div></div></article>').join('') + '</div>'
        : '<p class="sub">Nenhum arquivo guardado neste aparelho ainda.</p>') +
      '</section>' + footer();
  };

  async function abrirItem(id) {
    const d = dados.payload || {};
    const it = lista(d.items).find(x => x.id === id);
    if (!it) return;
    if (it.storage === 'externo' && it.externalUrl) { window.open(it.externalUrl, '_blank', 'noopener'); return; }
    modal('<h2>' + esc(it.name) + '</h2><p class="sub">Carregando prévia…</p>');
    try {
      const ext = (it.ext || '').toLowerCase();
      if (ext === '.zip' || ext === '.docx' || ext === '.xlsx' || ext === '.pptx' || ext === '.epub' || ext === '.odt' || ext === '.ods' || ext === '.odp') {
        const a = await api('/api/files/items/' + encodeURIComponent(id) + '/archive');
        modal('<h2>' + esc(it.name) + '</h2><p class="sub">Conteúdo do compactado, sem extrair nem executar nada. ' +
          lista(a.entries).length + ' itens.</p><ul class="arq-entradas">' +
          lista(a.entries).slice(0, 300).map(e => '<li><span>' + esc(e.name) + '</span><small>' + fmtBytes(e.size) + '</small>' +
            (e.previewable ? '<button class="btn secundario" data-arq-entrada="' + esc(e.name) + '" data-arq-item="' + esc(id) + '">Ver texto</button>' : '') +
            '</li>').join('') + '</ul>' +
          '<div class="acoes"><a class="btn" href="/api/files/items/' + encodeURIComponent(id) + '/download">Baixar arquivo</a>' +
          '<button class="btn secundario" onclick="closeModal()">Fechar</button></div>');
        ligarEntradas();
        return;
      }
      const p = await api('/api/files/items/' + encodeURIComponent(id) + '/preview');
      let corpo = '';
      const url = '/api/files/items/' + encodeURIComponent(id) + '/preview?inline=1';
      if (p.kind === 'image') corpo = '<img class="arq-previa-img" src="' + url + '" alt="Prévia de ' + esc(it.name) + '">';
      else if (p.kind === 'pdf') corpo = '<iframe class="arq-previa-frame" src="' + url + '" title="Prévia de ' + esc(it.name) + '"></iframe>';
      else if (p.kind === 'audio') corpo = '<audio controls src="' + url + '" style="width:100%"></audio>';
      else if (p.kind === 'video') corpo = '<video controls src="' + url + '" style="width:100%"></video>';
      else if (p.previewText != null) corpo = '<pre class="arq-previa-texto">' + esc(String(p.previewText).slice(0, 20000)) + '</pre>';
      else corpo = '<p>' + esc(p.limitation || 'Sem prévia pra este formato aqui — baixa pra abrir no seu aparelho.') + '</p>';
      modal('<h2>' + esc(it.name) + '</h2>' + corpo +
        (lista(it.versions).length > 1 ? '<h3>Versões</h3><ul>' + it.versions.map((v, i) =>
          '<li>Versão ' + (i + 1) + ' · ' + fmtBytes(v.size) + ' · ' + fmtData(v.createdAt) + '</li>').join('') + '</ul>' : '') +
        '<div class="acoes"><a class="btn" href="/api/files/items/' + encodeURIComponent(id) + '/download">Baixar</a>' +
        '<label class="btn secundario">Enviar nova versão<input type="file" id="arqNovaVersao" hidden></label>' +
        '<button class="btn secundario" onclick="closeModal()">Fechar</button></div>');
      const nv = document.querySelector('#arqNovaVersao');
      if (nv) nv.onchange = async () => {
        const file = nv.files[0]; if (!file) return;
        try {
          await api('/api/files/items/' + encodeURIComponent(id) + '/version', { method: 'POST',
            body: JSON.stringify({ file: { name: file.name, mime: file.type, dataUrl: await lerDataUrl(file) } }) });
          toast('Nova versão guardada. A antiga continua no histórico.');
          closeModal(); await recarregar();
        } catch (e) { toast(e.message); }
      };
    } catch (e) { modal('<h2>Não consegui abrir</h2><p>' + esc(e.message) + '</p><div class="acoes"><button class="btn" onclick="closeModal()">Fechar</button></div>'); }
  }
  function ligarEntradas() {
    document.querySelectorAll('[data-arq-entrada]').forEach(b => b.onclick = async () => {
      try {
        const a = await api('/api/files/items/' + encodeURIComponent(b.dataset.arqItem) +
          '/archive?entry=' + encodeURIComponent(b.dataset.arqEntrada));
        modal('<h2>' + esc(b.dataset.arqEntrada) + '</h2><pre class="arq-previa-texto">' +
          esc(String(a.previewText || '').slice(0, 30000)) + '</pre>' +
          '<div class="acoes"><button class="btn" onclick="closeModal()">Fechar</button></div>');
      } catch (e) { toast(e.message); }
    });
  }

  async function axiaComArquivo(id) {
    const d = dados.payload || {};
    const it = lista(d.items).find(x => x.id === id);
    modal('<h2>AXIA, me ensina com isso</h2><p>“' + esc(it ? it.name : '') + '”</p>' +
      '<p class="sub">Com sua autorização, a AXIA lê a estrutura e o texto que der pra extrair — sem executar nada — e monta explicação, material de estudo ou um curso personalizado a partir dele. Ex.: um ZIP de projeto Android vira aula de como aquele aplicativo foi feito.</p>' +
      '<label>Seu objetivo<input id="arqObjetivo" type="text" placeholder="Ex.: entender como esse projeto funciona"></label>' +
      '<label>Quer gerar o quê?<select id="arqGerar"><option value="">Só a análise e explicação</option>' +
      '<option value="material">Material de estudo em Meus Estudos</option>' +
      '<option value="curso">Curso personalizado na minha biblioteca</option></select></label>' +
      '<div class="acoes"><button class="btn" id="arqAutorizar">Autorizo analisar</button>' +
      '<button class="btn secundario" onclick="closeModal()">Agora não</button></div>');
    document.querySelector('#arqAutorizar').onclick = async () => {
      const objetivo = document.querySelector('#arqObjetivo').value;
      const gerar = document.querySelector('#arqGerar').value;
      modal('<h2>Analisando…</h2><p class="sub">Lendo estrutura e texto extraível, sem executar o arquivo.</p>');
      try {
        const r = await api('/api/files/items/' + encodeURIComponent(id) + '/analyze', { method: 'POST',
          body: JSON.stringify({ authorize: true, goal: objetivo, create: gerar || null }) });
        const a = r.analysis || {};
        modal('<h2>O que tem aí dentro</h2>' +
          (a.limitation ? '<div class="aviso info">' + esc(a.limitation) + '</div>' : '') +
          '<div class="arq-analise">' + esc(a.text || a.summary || '').replace(/\n/g, '<br>') + '</div>' +
          (lista(a.topics).length ? '<h3>Assuntos encontrados</h3><ul>' + a.topics.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
          (r.created ? '<p><strong>Guardado:</strong> ' + esc(r.created) + '</p>' : '') +
          '<div class="acoes"><button class="btn" onclick="closeModal()">Fechar</button></div>');
        await recarregar();
      } catch (e) { modal('<h2>Não consegui analisar</h2><p>' + esc(e.message) + '</p><div class="acoes"><button class="btn" onclick="closeModal()">Fechar</button></div>'); }
    };
  }

  function editarItem(id) {
    const d = dados.payload || {};
    const it = lista(d.items).find(x => x.id === id);
    if (!it) return;
    modal('<h2>Organizar arquivo</h2>' +
      '<label>Nome<input id="arqNome" type="text" value="' + esc(it.name) + '"></label>' +
      '<label>Pasta<select id="arqPasta"><option value="">Sem pasta</option>' +
      lista(d.folders).map(p => '<option value="' + esc(p.id) + '"' + (it.folderId === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></label>' +
      '<label>Categoria<input id="arqCat" type="text" value="' + esc(it.category || '') + '" placeholder="Ex.: projeto, livro, documento"></label>' +
      '<label>Etiquetas (separadas por vírgula)<input id="arqTags" type="text" value="' + esc(lista(it.tags).join(', ')) + '"></label>' +
      '<label class="arq-check"><input id="arqFav" type="checkbox"' + (it.favorite ? ' checked' : '') + '> Favorito</label>' +
      '<div class="acoes"><button class="btn" id="arqSalvar">Salvar</button>' +
      '<button class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
    document.querySelector('#arqSalvar').onclick = async () => {
      try {
        await api('/api/files/items/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify({
          name: document.querySelector('#arqNome').value,
          folderId: document.querySelector('#arqPasta').value || null,
          category: document.querySelector('#arqCat').value,
          tags: document.querySelector('#arqTags').value.split(',').map(s => s.trim()).filter(Boolean),
          favorite: document.querySelector('#arqFav').checked }) });
        closeModal(); toast('Arquivo organizado.'); await recarregar();
      } catch (e) { toast(e.message); }
    };
  }

  document.addEventListener('click', async e => {
    if (view !== 'arquivos') return;
    const t = e.target.closest('[data-arq-retry],[data-arq-pasta],[data-arq-pasta-editar],[data-arq-filtro],[data-arq-tag],[data-arq-abrir],[data-arq-axia],[data-arq-editar],[data-arq-lixeira],[data-arq-restaurar],[data-arq-apagar],[data-arq-bulk],[data-arq-local-abrir],[data-arq-local-apagar],#arqNovaPasta,#arqLink');
    if (!t) return;
    try {
      if (t.hasAttribute('data-arq-retry')) await recarregar();
      else if (t.hasAttribute('data-arq-pasta')) { filtro.folderId = t.dataset.arqPasta; filtro.trash = false; selecionados.clear(); await recarregar(); }
      else if (t.hasAttribute('data-arq-tag')) { filtro.tag = t.dataset.arqTag; await recarregar(); }
      else if (t.hasAttribute('data-arq-filtro')) {
        const f = t.dataset.arqFiltro;
        if (f === 'todos') { filtro.trash = false; filtro.favorite = false; }
        if (f === 'favoritos') { filtro.favorite = true; filtro.trash = false; }
        if (f === 'lixeira') { filtro.trash = true; filtro.favorite = false; }
        if (f === 'semtag') filtro.tag = '';
        selecionados.clear(); await recarregar();
      }
      else if (t.hasAttribute('data-arq-abrir')) await abrirItem(t.dataset.arqAbrir);
      else if (t.hasAttribute('data-arq-axia')) await axiaComArquivo(t.dataset.arqAxia);
      else if (t.hasAttribute('data-arq-editar')) editarItem(t.dataset.arqEditar);
      else if (t.hasAttribute('data-arq-lixeira')) { await api('/api/files/items/' + encodeURIComponent(t.dataset.arqLixeira) + '/trash', { method: 'POST', body: '{}' }); toast('Foi pra lixeira. Dá pra restaurar.'); await recarregar(); }
      else if (t.hasAttribute('data-arq-restaurar')) { await api('/api/files/items/' + encodeURIComponent(t.dataset.arqRestaurar) + '/restore', { method: 'POST', body: '{}' }); toast('Restaurado.'); await recarregar(); }
      else if (t.hasAttribute('data-arq-apagar')) {
        if (!confirm('Apagar de vez, com todas as versões? Não dá pra recuperar.')) return;
        await api('/api/files/items/' + encodeURIComponent(t.dataset.arqApagar), { method: 'DELETE' }); toast('Apagado de vez.'); await recarregar();
      }
      else if (t.hasAttribute('data-arq-bulk')) {
        const acao = t.dataset.arqBulk;
        if (acao === 'limpar') { selecionados.clear(); render(); return; }
        if (acao === 'delete' && !confirm('Apagar de vez os selecionados?')) return;
        await api('/api/files/bulk', { method: 'POST', body: JSON.stringify({ ids: [...selecionados], action: acao }) });
        selecionados.clear(); toast('Pronto.'); await recarregar();
      }
      else if (t.hasAttribute('data-arq-local-abrir')) {
        const l = locais.find(x => x.id === t.dataset.arqLocalAbrir);
        if (l && l.blob) window.open(URL.createObjectURL(l.blob), '_blank', 'noopener');
      }
      else if (t.hasAttribute('data-arq-local-apagar')) {
        await idbTx('readwrite', s => s.delete(t.dataset.arqLocalApagar));
        await carregarLocais(); render();
      }
      else if (t.id === 'arqNovaPasta') {
        modal('<h2>Nova pasta</h2><label>Nome<input id="arqPastaNome" type="text" placeholder="Ex.: Meus projetos"></label>' +
          '<label>Dentro de<select id="arqPastaMae"><option value="">Raiz</option>' +
          lista((dados.payload || {}).folders).map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('') + '</select></label>' +
          '<div class="acoes"><button class="btn" id="arqCriarPasta">Criar pasta</button>' +
          '<button class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
        document.querySelector('#arqCriarPasta').onclick = async () => {
          try {
            await api('/api/files/folders', { method: 'POST', body: JSON.stringify({
              name: document.querySelector('#arqPastaNome').value,
              parentId: document.querySelector('#arqPastaMae').value || null }) });
            closeModal(); await recarregar();
          } catch (err) { toast(err.message); }
        };
      }
      else if (t.hasAttribute('data-arq-pasta-editar')) {
        const p = lista((dados.payload || {}).folders).find(x => x.id === t.dataset.arqPastaEditar);
        modal('<h2>Pasta</h2><label>Nome<input id="arqPastaNome" type="text" value="' + esc(p ? p.name : '') + '"></label>' +
          '<p class="sub">Apagar a pasta não apaga os arquivos: eles voltam pra raiz.</p>' +
          '<div class="acoes"><button class="btn" id="arqRenomearPasta">Renomear</button>' +
          '<button class="btn secundario" id="arqApagarPasta">Apagar pasta</button>' +
          '<button class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
        document.querySelector('#arqRenomearPasta').onclick = async () => {
          await api('/api/files/folders/' + encodeURIComponent(t.dataset.arqPastaEditar), { method: 'PUT',
            body: JSON.stringify({ name: document.querySelector('#arqPastaNome').value }) });
          closeModal(); await recarregar();
        };
        document.querySelector('#arqApagarPasta').onclick = async () => {
          await api('/api/files/folders/' + encodeURIComponent(t.dataset.arqPastaEditar), { method: 'DELETE' });
          filtro.folderId = ''; closeModal(); await recarregar();
        };
      }
      else if (t.id === 'arqLink') {
        modal('<h2>Guardar link externo</h2><p class="sub">O arquivo continua no seu Drive, Dropbox ou onde estiver — aqui fica só o atalho organizado. É o jeito de guardar projeto grande sem pesar na plataforma.</p>' +
          '<label>Nome<input id="arqLinkNome" type="text" placeholder="Ex.: Projeto do aplicativo (Drive)"></label>' +
          '<label>Link<input id="arqLinkUrl" type="url" placeholder="https://…"></label>' +
          '<div class="acoes"><button class="btn" id="arqSalvarLink">Guardar link</button>' +
          '<button class="btn secundario" onclick="closeModal()">Cancelar</button></div>');
        document.querySelector('#arqSalvarLink').onclick = async () => {
          try {
            await api('/api/files/items', { method: 'POST', body: JSON.stringify({
              name: document.querySelector('#arqLinkNome').value, storage: 'externo',
              externalUrl: document.querySelector('#arqLinkUrl').value, folderId: filtro.folderId || null }) });
            closeModal(); toast('Link guardado.'); await recarregar();
          } catch (err) { toast(err.message); }
        };
      }
    } catch (err) { toast(err.message); }
  });
  document.addEventListener('change', async e => {
    if (view !== 'arquivos') return;
    if (e.target.id === 'arqUpload') await enviarArquivos(e.target.files, 'plataforma');
    else if (e.target.id === 'arqUploadLocal') await enviarArquivos(e.target.files, 'local');
    else if (e.target.matches('[data-arq-sel]')) {
      if (e.target.checked) selecionados.add(e.target.dataset.arqSel);
      else selecionados.delete(e.target.dataset.arqSel);
      render();
    }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'arqBusca') return;
    e.preventDefault();
    filtro.q = document.querySelector('#arqQ').value;
    filtro.category = document.querySelector('#arqCategoria').value;
    await recarregar();
  });
})();
