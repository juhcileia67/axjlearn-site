'use strict';
/* Integrações (backend): levantamento completo, metadado de conexão sem
   token, pesquisa real com fetch mockado (Wikipédia/OpenAlex/Books + links
   honestos de SciELO/YouTube/Scholar), importação de repo público do GitHub
   mockada e erros honestos. Unitário puro: sem rede, sem servidor. */
const assert = require('assert');
const { createIntegrations, SURVEY, CATEGORIAS, STATUS, CONNECTABLE_IDS } =
  require('../src/integrations');

let falhas = 0;
function check(nome, fn) {
  try { fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}
async function checkAsync(nome, fn) {
  try { await fn(); console.log('OK  ' + nome); }
  catch (e) { falhas++; console.log('FALHOU  ' + nome + ' — ' + e.message); }
}

const IDS_ESPERADOS = ['google-drive', 'onedrive', 'dropbox', 'github', 'notebooklm',
  'google-scholar', 'google-books', 'wikipedia', 'openalex', 'scielo', 'youtube',
  'google-docs', 'google-sheets', 'google-slides', 'canva', 'notion', 'google-colab',
  'google-agenda', 'google-tasks', 'google-classroom', 'moodle'];

/* fetch mockado: roteia por trecho da URL, registra chamadas */
function mockFetch(rotas) {
  const chamadas = [];
  const impl = async (url, opts) => {
    chamadas.push(String(url));
    for (const [trecho, resposta] of rotas) {
      if (String(url).includes(trecho)) {
        const r = typeof resposta === 'function' ? resposta(String(url), opts) : resposta;
        return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.data };
      }
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  impl.chamadas = chamadas;
  return impl;
}

let saves = 0;
function novaApi(fetchImpl, extra = {}) {
  return createIntegrations({
    clean: (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max),
    saveDb: () => { saves++; },
    googleClientId: 'client-id-publico.apps.googleusercontent.com',
    fetchImpl,
    timeoutMs: 2000,
    ...extra,
  });
}

/* helpers falsos no formato do server.js */
function helpersFalsos({ body = {}, limitado = false } = {}) {
  const out = { status: null, payload: null };
  return {
    out,
    sendJson: (req, res, status, obj) => { out.status = status; out.payload = obj; },
    readBody: async () => body,
    rateLimited: () => limitado,
  };
}
const req = method => ({ method, headers: {} });
const url = path => new URL('http://localhost' + path);

(async () => {
  check('survey: 21 serviços, categorias/status válidos, campos completos', () => {
    assert.strictEqual(SURVEY.length, 21);
    assert.deepStrictEqual(SURVEY.map(s => s.id), IDS_ESPERADOS);
    for (const s of SURVEY) {
      assert.ok(s.nome && s.grupo, s.id + ' nome/grupo');
      const cats = Array.isArray(s.categoria) ? s.categoria : [s.categoria];
      assert.ok(cats.length >= 1 && cats.every(c => CATEGORIAS.includes(c)), s.id + ' categoria');
      assert.ok(STATUS.includes(s.status), s.id + ' status');
      assert.ok(s.utilidadeEducacional.length > 20, s.id + ' utilidade');
      assert.ok(s.permissoesMinimas.length > 10, s.id + ' permissões');
      assert.ok(s.custo.length > 3, s.id + ' custo');
      assert.ok(Array.isArray(s.requisitos) && s.requisitos.length >= 1, s.id + ' requisitos');
      assert.ok(/^https:\/\//.test(s.docUrl), s.id + ' docUrl');
    }
    const porId = Object.fromEntries(SURVEY.map(s => [s.id, s]));
    assert.strictEqual(porId['google-scholar'].status, 'link-importacao');
    assert.ok(porId['google-scholar'].categoria.includes('inviavel'));
    assert.strictEqual(porId['google-colab'].status, 'link-importacao');
    assert.ok(porId['canva'].categoria.includes('aprovacao-externa'));
    assert.ok(porId['google-classroom'].categoria.includes('aprovacao-externa'));
    assert.strictEqual(porId['wikipedia'].status, 'real-agora');
    assert.strictEqual(porId['github'].status, 'real-agora');
    assert.deepStrictEqual(CONNECTABLE_IDS,
      ['google-drive', 'google-docs', 'google-sheets', 'google-slides',
        'google-agenda', 'google-tasks', 'notebooklm']);
  });

  check('empty/ensure/public: só metadado, token gravado por engano é apagado', () => {
    const api = novaApi(mockFetch([]));
    assert.deepStrictEqual(api.emptyIntegrations(), { connections: {}, updatedAt: null });
    const u = { id: 'u1' };
    assert.deepStrictEqual(api.publicIntegrations(u), { connections: {}, updatedAt: null });
    const sujo = {
      id: 'u2',
      integrations: {
        updatedAt: 123,
        connections: {
          'google-drive': {
            status: 'conectado', scopes: ['drive.file'], connectedAt: 100,
            accountLabel: 'ju@exemplo.com', accessToken: 'SEGREDO', refreshToken: 'SEGREDO2',
          },
          notion: { status: 'conectado' },
          'google-docs': { status: 'qualquer-coisa' },
        },
      },
    };
    const pub = api.publicIntegrations(sujo);
    assert.deepStrictEqual(Object.keys(pub.connections), ['google-drive']);
    assert.ok(!JSON.stringify(pub).includes('SEGREDO'));
    assert.ok(!JSON.stringify(sujo.integrations).includes('SEGREDO'));
    assert.strictEqual(pub.connections['google-drive'].accountLabel, 'ju@exemplo.com');
  });

  await checkAsync('GET /api/integrations: survey + conexões + googleClientId público', async () => {
    const api = novaApi(mockFetch([]));
    const h = helpersFalsos();
    const handled = await api.handle(req('GET'), {}, url('/api/integrations'), { id: 'u1' }, h);
    assert.strictEqual(handled, true);
    assert.strictEqual(h.out.status, 200);
    assert.strictEqual(h.out.payload.survey.length, 21);
    assert.deepStrictEqual(h.out.payload.connections, {});
    assert.strictEqual(h.out.payload.googleClientId, 'client-id-publico.apps.googleusercontent.com');
    assert.strictEqual(h.out.payload.googleConfigurado, true);
    /* sem client id: null honesto, sem inventar */
    const api2 = novaApi(mockFetch([]), { googleClientId: '' });
    const h2 = helpersFalsos();
    await api2.handle(req('GET'), {}, url('/api/integrations'), { id: 'u1' }, h2);
    assert.strictEqual(h2.out.payload.googleClientId, null);
    assert.strictEqual(h2.out.payload.googleConfigurado, false);
  });

  await checkAsync('conexão: PUT registra metadado, token é recusado, DELETE revoga', async () => {
    const api = novaApi(mockFetch([]));
    const user = { id: 'u1' };
    const antes = saves;
    let h = helpersFalsos({ body: { status: 'conectado', scopes: ['https://www.googleapis.com/auth/drive.file'], accountLabel: 'ju@exemplo.com' } });
    await api.handle(req('PUT'), {}, url('/api/integrations/connections/google-drive'), user, h);
    assert.strictEqual(h.out.status, 200);
    assert.strictEqual(h.out.payload.connection.status, 'conectado');
    assert.ok(h.out.payload.connection.connectedAt > 0);
    assert.strictEqual(user.integrations.connections['google-drive'].accountLabel, 'ju@exemplo.com');
    assert.ok(saves > antes);

    /* token no corpo: 400 e nada gravado */
    h = helpersFalsos({ body: { status: 'conectado', accessToken: 'ya29.segredo' } });
    await api.handle(req('PUT'), {}, url('/api/integrations/connections/google-docs'), user, h);
    assert.strictEqual(h.out.status, 400);
    assert.ok(!user.integrations.connections['google-docs']);
    assert.ok(!JSON.stringify(user).includes('ya29'));

    /* serviço fora da lista conectável: 400 honesto */
    h = helpersFalsos({ body: { status: 'conectado' } });
    await api.handle(req('PUT'), {}, url('/api/integrations/connections/notion'), user, h);
    assert.strictEqual(h.out.status, 400);

    /* status inválido */
    h = helpersFalsos({ body: { status: 'mais-ou-menos' } });
    await api.handle(req('PUT'), {}, url('/api/integrations/connections/google-drive'), user, h);
    assert.strictEqual(h.out.status, 400);

    /* desconectar mantém metadado, limpa connectedAt */
    h = helpersFalsos({ body: { status: 'desconectado' } });
    await api.handle(req('PUT'), {}, url('/api/integrations/connections/google-drive'), user, h);
    assert.strictEqual(h.out.payload.connection.status, 'desconectado');
    assert.strictEqual(h.out.payload.connection.connectedAt, null);
    assert.deepStrictEqual(h.out.payload.connection.scopes,
      ['https://www.googleapis.com/auth/drive.file']);

    /* DELETE revoga; segundo DELETE é 404 */
    h = helpersFalsos();
    await api.handle(req('DELETE'), {}, url('/api/integrations/connections/google-drive'), user, h);
    assert.strictEqual(h.out.status, 200);
    assert.deepStrictEqual(user.integrations.connections, {});
    h = helpersFalsos();
    await api.handle(req('DELETE'), {}, url('/api/integrations/connections/google-drive'), user, h);
    assert.strictEqual(h.out.status, 404);
  });

  const fetchPesquisa = () => mockFetch([
    ['pt.wikipedia.org/w/api.php?action=opensearch', {
      status: 200,
      data: ['fotossíntese', ['Fotossíntese'], ['processo das plantas'],
        ['https://pt.wikipedia.org/wiki/Fotoss%C3%ADntese']],
    }],
    ['pt.wikipedia.org/w/api.php?action=query', {
      status: 200,
      data: { query: { pages: { 1: { title: 'Fotossíntese', extract: 'Fotossíntese é o processo pelo qual plantas produzem energia a partir da luz.' } } } },
    }],
    ['api.openalex.org/works', {
      status: 200,
      data: {
        results: [{
          id: 'https://openalex.org/W1', title: 'Photosynthesis in plants',
          doi: 'https://doi.org/10.1000/xyz', publication_year: 2021,
          authorships: [{ author: { display_name: 'Ana Silva' } }],
          abstract_inverted_index: { Plantas: [0], usam: [1], luz: [2] },
        }],
      },
    }],
    ['googleapis.com/books/v1/volumes', { status: 500, data: {} }],
  ]);

  await checkAsync('research mock: wiki/openalex reais, books falha sem derrubar, links rotulados', async () => {
    const fetchImpl = fetchPesquisa();
    const api = novaApi(fetchImpl);
    const h = helpersFalsos();
    await api.handle(req('GET'), {},
      url('/api/integrations/research?q=' + encodeURIComponent('fotossíntese')), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 200);
    const p = h.out.payload;
    const wiki = p.resultados.find(r => r.fonte === 'wikipedia');
    assert.strictEqual(wiki.titulo, 'Fotossíntese');
    assert.ok(wiki.resumo.includes('processo pelo qual'));
    assert.strictEqual(wiki.tipo, 'api');
    const oa = p.resultados.find(r => r.fonte === 'openalex');
    assert.strictEqual(oa.ano, 2021);
    assert.deepStrictEqual(oa.autores, ['Ana Silva']);
    assert.strictEqual(oa.resumo, 'Plantas usam luz');
    assert.strictEqual(oa.url, 'https://doi.org/10.1000/xyz');
    /* books falhou: erro por fonte, outras intactas */
    assert.ok(p.erros.books);
    assert.strictEqual(p.fontes.books.status, 'erro');
    assert.strictEqual(p.fontes.wikipedia.status, 'ok');
    /* scholar/youtube/scielo: só link, rotulado, sem chamada de rede pra eles */
    for (const fonte of ['scielo', 'youtube-link', 'scholar-link']) {
      const item = p.resultados.find(r => r.fonte === fonte);
      assert.ok(item, fonte);
      assert.strictEqual(item.tipo, 'link');
      assert.ok(item.resumo.includes('Link de busca'));
    }
    assert.ok(p.resultados.find(r => r.fonte === 'scholar-link').url.startsWith('https://scholar.google.com/scholar?q='));
    assert.ok(p.resultados.find(r => r.fonte === 'youtube-link').url.startsWith('https://www.youtube.com/results?search_query='));
    assert.ok(!fetchImpl.chamadas.some(c => c.includes('scholar.google') || c.includes('youtube') || c.includes('scielo')));
    /* formato de cada resultado */
    for (const r of p.resultados) {
      assert.deepStrictEqual(Object.keys(r).sort(),
        ['ano', 'autores', 'fonte', 'resumo', 'tipo', 'titulo', 'url']);
    }
  });

  await checkAsync('research: fontes filtradas, fonte inválida 400, q curto 400, rate limit 429', async () => {
    const api = novaApi(fetchPesquisa());
    let h = helpersFalsos();
    await api.handle(req('GET'), {}, url('/api/integrations/research?q=plantas&fontes=wikipedia,scholar'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 200);
    assert.deepStrictEqual(Object.keys(h.out.payload.fontes).sort(), ['scholar-link', 'wikipedia']);
    h = helpersFalsos();
    await api.handle(req('GET'), {}, url('/api/integrations/research?q=plantas&fontes=bing'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 400);
    h = helpersFalsos();
    await api.handle(req('GET'), {}, url('/api/integrations/research?q=a'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 400);
    h = helpersFalsos({ limitado: true });
    await api.handle(req('GET'), {}, url('/api/integrations/research?q=plantas'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 429);
  });

  const fetchGithub = () => mockFetch([
    ['api.github.com/repos/dona/curso-js/git/trees/main', {
      status: 200,
      data: {
        truncated: false,
        tree: [
          { type: 'blob', path: 'src/index.js', size: 1200 },
          { type: 'blob', path: 'README.md', size: 800 },
          { type: 'blob', path: 'docs/aula-1.md', size: 500 },
          { type: 'tree', path: 'src' },
        ],
      },
    }],
    ['api.github.com/repos/dona/curso-js/readme', {
      status: 200,
      data: {
        path: 'README.md',
        content: Buffer.from('# Curso de JS\nAprenda JavaScript do zero.').toString('base64'),
      },
    }],
    ['api.github.com/repos/dona/curso-js', {
      status: 200,
      data: {
        full_name: 'dona/curso-js', html_url: 'https://github.com/dona/curso-js',
        description: 'Curso aberto de JavaScript', language: 'JavaScript',
        topics: ['javascript', 'curso'], default_branch: 'main',
        stargazers_count: 42, private: false,
        license: { spdx_id: 'MIT' }, updated_at: '2026-12-01T00:00:00Z',
      },
    }],
  ]);

  await checkAsync('github mock: importa repo público com arquivos e README limitado', async () => {
    const api = novaApi(fetchGithub());
    const h = helpersFalsos({ body: { repoUrl: 'https://github.com/dona/curso-js' } });
    await api.handle(req('POST'), {}, url('/api/integrations/github/import'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 200);
    const p = h.out.payload;
    assert.strictEqual(p.repo.fullName, 'dona/curso-js');
    assert.strictEqual(p.repo.licenca, 'MIT');
    assert.strictEqual(p.totalArquivos, 3);
    assert.strictEqual(p.arquivosPrincipais[0].path, 'README.md');
    assert.ok(p.readme.texto.includes('Aprenda JavaScript'));
    assert.strictEqual(p.readme.truncado, false);
    assert.strictEqual(p.materialSugerido.titulo, 'dona/curso-js');
    assert.ok(p.aviso.includes('público'));
  });

  await checkAsync('github: URL inválida 400, privado/inexistente 404 honesto, rate limit 429', async () => {
    let api = novaApi(fetchGithub());
    let h = helpersFalsos({ body: { repoUrl: 'https://example.com/dona/curso-js' } });
    await api.handle(req('POST'), {}, url('/api/integrations/github/import'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 400);

    api = novaApi(mockFetch([['api.github.com/repos/', { status: 404, data: {} }]]));
    h = helpersFalsos({ body: { repoUrl: 'https://github.com/dona/privado' } });
    await api.handle(req('POST'), {}, url('/api/integrations/github/import'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 404);
    assert.ok(h.out.payload.erro.includes('PÚBLICO'));

    api = novaApi(mockFetch([['api.github.com/repos/', { status: 403, data: {} }]]));
    h = helpersFalsos({ body: { repoUrl: 'https://github.com/dona/curso-js' } });
    await api.handle(req('POST'), {}, url('/api/integrations/github/import'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 429);
    assert.ok(h.out.payload.erro.includes('60/hora'));
  });

  await checkAsync('handle: outra rota retorna false, sem usuário 401, subrota desconhecida 404', async () => {
    const api = novaApi(mockFetch([]));
    let h = helpersFalsos();
    assert.strictEqual(await api.handle(req('GET'), {}, url('/api/experience'), { id: 'u1' }, h), false);
    assert.strictEqual(h.out.status, null);
    h = helpersFalsos();
    assert.strictEqual(await api.handle(req('GET'), {}, url('/api/integrations'), null, h), true);
    assert.strictEqual(h.out.status, 401);
    h = helpersFalsos();
    await api.handle(req('GET'), {}, url('/api/integrations/nao-existe'), { id: 'u1' }, h);
    assert.strictEqual(h.out.status, 404);
  });

  console.log(falhas ? ('\n' + falhas + ' falha(s)') : '\nTudo certo.');
  process.exit(falhas ? 1 : 0);
})();
