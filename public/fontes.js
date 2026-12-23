'use strict';
/* AXJLearn — Fontes e curadoria (Etapa 1): de onde vem cada conteúdo,
   quem escreveu, qual a licença e como a curadoria aprova uma aula.
   Sem inventar: tudo vem de GET /api/content/sources. */
(function () {
  if (window.__AXJ_FONTES__) return;
  window.__AXJ_FONTES__ = true;
  const lista = v => Array.isArray(v) ? v : [];
  let dados = { status: 'idle', payload: null, erro: null };

  async function carregar(forcar) {
    if (dados.status === 'loading') return;
    if (!forcar && dados.status === 'ok') return;
    dados.status = 'loading';
    try {
      dados.payload = await api('/api/content/sources');
      dados.status = 'ok'; dados.erro = null;
    } catch (e) {
      dados.status = 'erro';
      dados.erro = e.message || 'Não consegui carregar as fontes agora.';
    }
    if (view === 'fontes') render();
  }
  const link = (url, texto) => url && /^https?:\/\//.test(url)
    ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(texto || url) + '</a>'
    : esc(texto || '');

  views.fontes = function () {
    carregar();
    const cabeca = pageHead('Transparência · Etapa 1', 'Fontes e <em>curadoria</em>',
      'De onde vem cada conteúdo, quem escreveu, qual a licença e como uma aula é aprovada antes de entrar no AXJLearn. Curso oficial não depende de IA generativa: o conteúdo fica preparado, revisado e guardado no servidor.');
    if (dados.status === 'loading' || dados.status === 'idle')
      return cabeca + '<section class="secao" aria-busy="true"><div class="esqueleto"></div><div class="esqueleto" style="margin-top:12px"></div><p class="sub">Carregando fontes e licenças…</p></section>' + footer();
    if (dados.status === 'erro')
      return cabeca + '<div class="aviso erro" role="alert"><strong>Não consegui carregar.</strong> ' + esc(dados.erro) +
        ' <div class="acoes"><button type="button" class="btn secundario" data-fontes-retry>Tentar de novo</button></div></div>' + footer();
    const d = dados.payload || {};
    const cursos = lista(d.courses);
    const completos = cursos.filter(c => c.formato === 'curso-completo' || c.formato === 'curso-aprofundado');
    const minis = cursos.filter(c => c.formato === 'minicurso');
    const cartaoCurso = c =>
      '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(c.area) + '</span>' +
      '<span class="selo">' + esc(c.formatoRotulo || c.formato) + '</span></div>' +
      '<h3>' + esc(c.title) + '</h3>' +
      '<p class="sub">' + c.lessonsCount + ' aulas · ' + c.workloadHours + 'h · versão ' + esc(c.version) +
      ' · atualizado em ' + esc(c.updatedAt) + ' · ' + (c.status === 'publicado' ? 'publicado' : 'rascunho') + '</p>' +
      '<p><strong>Autoria:</strong> ' + esc(c.author) + '<br><strong>Licença:</strong> ' + esc(c.license) + '</p>' +
      (c.editorialReview ? '<p class="sub"><strong>Revisão editorial:</strong> ' + esc(c.editorialReview.status) +
        ' em ' + esc(c.editorialReview.reviewedAt) + ' — ' + esc(c.editorialReview.note) + '</p>' : '') +
      '<h4>Referências de apoio</h4><ul class="md-refs">' +
      lista(c.references).map(r => '<li>' + link(r.url, r.title) + '<br><small>' +
        esc(r.author) + ' · ' + esc(r.origin) + ' · ' + esc(r.license) + '<br>' + esc(r.usage) + '</small></li>').join('') +
      '</ul><div class="acoes"><button type="button" class="btn" data-course="' + esc(c.id) + '">Abrir o curso</button></div></article>';
    return cabeca +
      '<div class="aviso info">' + icone('livro') + ' <strong>Como ler esta página:</strong> ' + esc(d.conceito || '') +
      ' Minicurso é recorte curto e fechado; curso completo é formação substancial; curso aprofundado vai além; trilha de formação encadeia cursos. A quantidade de aulas é ditada pelo assunto, nunca por um molde fixo.</div>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Validação da qualidade</span>' +
      '<h2>Cursos completos de áreas diferentes</h2></div></div>' +
      '<p class="sub">Estes são os cursos completos liberados pra experimentar a qualidade do ensino antes de expandir o catálogo inteiro.</p>' +
      '<div class="grade">' + completos.map(cartaoCurso).join('') + '</div></section>' +
      (minis.length ? '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Recortes curtos</span>' +
        '<h2>Minicursos publicados</h2></div></div><p class="sub">Conteúdo real, extensão curta e rotulada como minicurso — sem fingir curso completo.</p>' +
        '<div class="grade">' + minis.map(cartaoCurso).join('') + '</div></section>' : '') +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Motor de curadoria</span>' +
      '<h2>Como um conteúdo entra no AXJLearn</h2></div></div><div class="grade">' +
      lista(d.curationSteps).map(p => '<article class="cartao"><div class="cartao-topo"><span class="area">Passo ' + p.passo +
        '</span></div><h3>' + esc(p.titulo) + '</h3><p>' + esc(p.detalhe) + '</p></article>').join('') +
      '</div></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Fontes permitidas</span>' +
      '<h2>De onde a curadoria pode buscar</h2></div></div>' +
      '<p class="sub">Cada fonte tem regra própria. Fonte sem coleta automática permitida entra só como referência ou link, depois de conferir a licença.</p><div class="grade">' +
      lista(d.adapters).map(a => '<article class="cartao"><div class="cartao-topo"><span class="area">' + esc(a.tipo) +
        '</span><span class="selo">' + (a.automatico ? 'busca automática' : 'referência/link') + '</span></div>' +
        '<h3>' + (a.endpoint ? link(a.endpoint, a.nome) : esc(a.nome)) + '</h3>' +
        '<p><strong>Licença:</strong> ' + esc(a.licencaPadrao) + '<br><strong>Uso permitido:</strong> ' + esc(a.uso) +
        '<br><strong>Restrição:</strong> ' + esc(a.restricao) + '</p></article>').join('') +
      '</div></section>' +
      '<section class="secao"><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Registro completo</span>' +
      '<h2>Todas as referências registradas</h2></div></div><div class="grade">' +
      lista(d.references).map(r => '<article class="cartao"><h3>' + link(r.url, r.title) + '</h3>' +
        '<p class="sub">' + esc(r.author) + ' · ' + esc(r.origin) + '<br>Licença: ' + esc(r.license) +
        '<br>Uso: ' + esc(r.usage) + '<br>Conferida em ' + esc(r.lastCheckedAt) + '</p></article>').join('') +
      '</div></section>' + footer();
  };

  const bindOriginal = bindView;
  bindView = function () {
    bindOriginal();
    $$('[data-fontes-retry]').forEach(b => b.onclick = () => { dados.status = 'idle'; carregar(true); render(); });
  };
  window.AXJFontes = { carregar, dados: () => dados };
})();
