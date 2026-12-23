'use strict';
/* AXJLearn — integrações (levantamento técnico + primeiras integrações reais).
   Sem dependências, sem pagamento.

   Regra de ouro: o servidor guarda SÓ metadados de conexão
   (status, scopes, connectedAt, accountLabel). Token NUNCA entra aqui:
   o token do Google fica no navegador (Google Identity Services) e
   qualquer campo de token/secret no corpo é recusado com 400.

   O que é real agora:
   - Pesquisa server-side sem chave: Wikipédia (pt), OpenAlex, Google Books.
   - SciELO / YouTube / Google Scholar: só link de busca rotulado como link
     (SciELO não tem uma API única confiável pra todas as coleções; YouTube
     Data API exige chave+quota; Scholar não tem API oficial).
   - Importar repositório PÚBLICO do GitHub (sem token; rate limit honesto).
   - Registrar metadado de conexão Google (Drive/Docs/Sheets/Slides/Agenda/
     Tasks/NotebookLM) depois que o navegador conecta via OAuth.

   O resto é levantamento honesto no SURVEY: o que dá pra fazer de graça,
   o que precisa de configuração de API, aprovação externa ou é inviável. */

/* categorias possíveis de cada serviço no levantamento */
const CATEGORIAS = ['completa-gratuita', 'config-api', 'aprovacao-externa',
  'custo', 'import-export-link', 'inviavel'];
const STATUS = ['real-agora', 'precisa-configuracao', 'link-importacao', 'planejado'];

/* ids que aceitam registro de metadado de conexão (OAuth no navegador) */
const CONNECTABLE_IDS = ['google-drive', 'google-docs', 'google-sheets',
  'google-slides', 'google-agenda', 'google-tasks', 'notebooklm'];

const RESEARCH_SOURCES = ['wikipedia', 'openalex', 'books', 'scielo',
  'youtube-link', 'scholar-link'];

/* Levantamento: 21 serviços. categoria pode ser lista (ex.: gratuito pra
   leitura pública, mas OAuth pra conta da pessoa exige configuração). */
const SURVEY = [
  {
    id: 'google-drive', nome: 'Google Drive', grupo: 'arquivos',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Trazer materiais da pessoa (PDFs, apostilas) pra virar curso e guardar o que ela produz.',
    permissoesMinimas: 'drive.file (só arquivos que a pessoa escolher/abrir pelo app) — nunca drive inteiro.',
    custo: 'Grátis dentro das quotas da API do Drive.',
    requisitos: ['GOOGLE_CLIENT_ID configurado no servidor (público, vai pro navegador)',
      'OAuth no navegador (Google Identity Services); token fica só no navegador',
      'Escopos sensíveis/restritos exigiriam verificação do Google — por isso só drive.file'],
    docUrl: 'https://developers.google.com/drive/api/guides/about-sdk',
  },
  {
    id: 'onedrive', nome: 'OneDrive', grupo: 'arquivos',
    categoria: ['config-api'], status: 'planejado',
    utilidadeEducacional: 'Mesma ideia do Drive pra quem guarda material no Microsoft 365.',
    permissoesMinimas: 'Files.Read (Microsoft Graph), só leitura.',
    custo: 'Grátis dentro das quotas do Microsoft Graph.',
    requisitos: ['Registrar app no Microsoft Entra (Azure) e guardar client id/secret no servidor',
      'Fluxo OAuth com redirect no servidor (secret nunca no navegador)'],
    docUrl: 'https://learn.microsoft.com/en-us/graph/api/resources/onedrive',
  },
  {
    id: 'dropbox', nome: 'Dropbox', grupo: 'arquivos',
    categoria: ['config-api', 'aprovacao-externa'], status: 'planejado',
    utilidadeEducacional: 'Importar apostilas e arquivos de estudo guardados no Dropbox.',
    permissoesMinimas: 'files.metadata.read + files.content.read, só leitura.',
    custo: 'Grátis dentro das quotas da API.',
    requisitos: ['Criar app no Dropbox App Console (client id/secret no servidor)',
      'App em modo desenvolvimento atende poucas contas; produção pede revisão do Dropbox'],
    docUrl: 'https://www.dropbox.com/developers/documentation/http/documentation',
  },
  {
    id: 'github', nome: 'GitHub', grupo: 'codigo',
    categoria: ['completa-gratuita', 'config-api'], status: 'real-agora',
    utilidadeEducacional: 'Importar repositório público de estudo/código pra virar material ou curso (README + estrutura).',
    permissoesMinimas: 'Nenhuma pra repositório público. Privado exigiria OAuth (escopo repo) — não fazemos agora.',
    custo: 'Grátis. Sem token: 60 requisições/hora por IP (compartilhado no servidor).',
    requisitos: ['Só repositório público, pela URL github.com/dono/repo'],
    docUrl: 'https://docs.github.com/en/rest',
  },
  {
    id: 'notebooklm', nome: 'NotebookLM', grupo: 'pesquisa',
    categoria: ['config-api', 'aprovacao-externa'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Cadernos de fontes da pessoa como base de estudo guiado pela AXIA.',
    permissoesMinimas: 'OAuth do Google com os escopos da Gemini Notebook API (preview), só o necessário pra ler os cadernos.',
    custo: 'API em preview; condições e quotas podem mudar — conferir antes de prometer.',
    requisitos: ['Gemini Notebook API ainda é preview (pode mudar ou exigir liberação)',
      'Projeto no Google Cloud com a API habilitada e tela de consentimento OAuth',
      'Contas pessoais: disponibilidade depende do preview — não prometer pra todo mundo',
      'Token fica no navegador; aqui só registramos o metadado da conexão'],
    docUrl: 'https://support.google.com/notebooklm/',
  },
  {
    id: 'google-scholar', nome: 'Google Scholar (Acadêmico)', grupo: 'pesquisa',
    categoria: ['inviavel', 'import-export-link'], status: 'link-importacao',
    utilidadeEducacional: 'Achar artigos e citações pra aprofundar um assunto.',
    permissoesMinimas: 'Nenhuma — não existe API oficial; raspagem é contra os termos.',
    custo: 'Grátis como link de busca.',
    requisitos: ['Só link de busca rotulado como link; nada de fingir resultado de API'],
    docUrl: 'https://scholar.google.com/',
  },
  {
    id: 'google-books', nome: 'Google Books', grupo: 'pesquisa',
    categoria: ['completa-gratuita'], status: 'real-agora',
    utilidadeEducacional: 'Descobrir livros sobre o assunto, com autor, ano e descrição.',
    permissoesMinimas: 'Nenhuma pra descoberta (volumes). Chave de API só aumenta a quota.',
    custo: 'Grátis dentro da quota sem chave.',
    requisitos: ['Busca server-side sem chave (já funcionando em /research)'],
    docUrl: 'https://developers.google.com/books/docs/v1/using',
  },
  {
    id: 'wikipedia', nome: 'Wikipédia', grupo: 'pesquisa',
    categoria: ['completa-gratuita'], status: 'real-agora',
    utilidadeEducacional: 'Visão geral rápida e confiável o bastante pra começar um assunto, em português.',
    permissoesMinimas: 'Nenhuma (API aberta, com User-Agent identificado).',
    custo: 'Grátis.',
    requisitos: ['Respeitar a etiqueta da API (User-Agent, sem abuso de requisições)'],
    docUrl: 'https://www.mediawiki.org/wiki/API:Main_page',
  },
  {
    id: 'openalex', nome: 'OpenAlex', grupo: 'pesquisa',
    categoria: ['completa-gratuita'], status: 'real-agora',
    utilidadeEducacional: 'Artigos científicos de verdade (título, autores, ano, resumo, DOI) pra estudo sério.',
    permissoesMinimas: 'Nenhuma (API aberta).',
    custo: 'Grátis.',
    requisitos: ['Busca server-side sem chave (já funcionando em /research)'],
    docUrl: 'https://docs.openalex.org/',
  },
  {
    id: 'scielo', nome: 'SciELO', grupo: 'pesquisa',
    categoria: ['completa-gratuita', 'import-export-link'], status: 'link-importacao',
    utilidadeEducacional: 'Artigos científicos abertos em português, ótimos pra TCC e pesquisa.',
    permissoesMinimas: 'Nenhuma pra ler artigos abertos.',
    custo: 'Grátis (acesso aberto).',
    requisitos: ['As APIs variam por coleção/país e não há uma única confiável pra tudo — por honestidade, aqui é só link de busca rotulado'],
    docUrl: 'https://scielo.org/',
  },
  {
    id: 'youtube', nome: 'YouTube', grupo: 'video',
    categoria: ['config-api'], status: 'link-importacao',
    utilidadeEducacional: 'Aulas em vídeo sobre o assunto, pra assistir dentro do plano de estudo.',
    permissoesMinimas: 'Pra busca de verdade: YouTube Data API v3 com chave de API no servidor.',
    custo: 'Grátis dentro da quota diária (busca consome quota rápido); acima disso, sem busca até o dia seguinte.',
    requisitos: ['Chave de API do YouTube Data API v3 guardada só no servidor',
      'Enquanto não houver chave, só link de busca rotulado como link'],
    docUrl: 'https://developers.google.com/youtube/v3',
  },
  {
    id: 'google-docs', nome: 'Google Docs', grupo: 'documentos',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Ler anotações e trabalhos da pessoa e ajudar a revisar/estudar em cima deles.',
    permissoesMinimas: 'documents.readonly ou drive.file (só o documento escolhido).',
    custo: 'Grátis dentro das quotas.',
    requisitos: ['GOOGLE_CLIENT_ID configurado', 'OAuth no navegador; token só no navegador'],
    docUrl: 'https://developers.google.com/docs/api',
  },
  {
    id: 'google-sheets', nome: 'Google Sheets (Planilhas)', grupo: 'documentos',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Planilhas de estudo, controle de notas e dados pra exercícios.',
    permissoesMinimas: 'spreadsheets.readonly ou drive.file (só a planilha escolhida).',
    custo: 'Grátis dentro das quotas.',
    requisitos: ['GOOGLE_CLIENT_ID configurado', 'OAuth no navegador; token só no navegador'],
    docUrl: 'https://developers.google.com/sheets/api',
  },
  {
    id: 'google-slides', nome: 'Google Slides (Apresentações)', grupo: 'documentos',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Apresentações de aula/trabalho como material de estudo.',
    permissoesMinimas: 'presentations.readonly ou drive.file (só a apresentação escolhida).',
    custo: 'Grátis dentro das quotas.',
    requisitos: ['GOOGLE_CLIENT_ID configurado', 'OAuth no navegador; token só no navegador'],
    docUrl: 'https://developers.google.com/slides/api',
  },
  {
    id: 'canva', nome: 'Canva', grupo: 'criacao',
    categoria: ['config-api', 'aprovacao-externa'], status: 'planejado',
    utilidadeEducacional: 'Trazer designs e apresentações feitos no Canva pra estudar/apresentar.',
    permissoesMinimas: 'design:content:read (Connect API), só leitura.',
    custo: 'Grátis dentro das quotas da Connect API.',
    requisitos: ['OAuth com PKCE + client secret guardado só no servidor',
      'Pra abrir pro público, o app passa por revisão do Canva'],
    docUrl: 'https://www.canva.dev/docs/connect/',
  },
  {
    id: 'notion', nome: 'Notion', grupo: 'documentos',
    categoria: ['config-api'], status: 'planejado',
    utilidadeEducacional: 'Páginas e anotações de estudo do Notion virando material/curso.',
    permissoesMinimas: 'Só leitura das páginas que a pessoa compartilhar com a integração.',
    custo: 'Grátis dentro das quotas da API.',
    requisitos: ['Integração pública no Notion com OAuth e client secret só no servidor',
      'A pessoa escolhe quais páginas compartilhar'],
    docUrl: 'https://developers.notion.com/',
  },
  {
    id: 'google-colab', nome: 'Google Colab', grupo: 'codigo',
    categoria: ['inviavel', 'import-export-link'], status: 'link-importacao',
    utilidadeEducacional: 'Praticar programação/Python em notebook, sem instalar nada.',
    permissoesMinimas: 'Nenhuma — não há API pública pra executar notebook por fora.',
    custo: 'Grátis na conta da pessoa (limites do Colab).',
    requisitos: ['Só link pra abrir/criar notebook e arquivos via Drive; execução é lá, não aqui'],
    docUrl: 'https://colab.research.google.com/',
  },
  {
    id: 'google-agenda', nome: 'Google Agenda', grupo: 'organizacao',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Encaixar sessões de estudo e revisões na agenda real da pessoa.',
    permissoesMinimas: 'calendar.events (ou calendar.readonly pra só enxergar horários).',
    custo: 'Grátis dentro das quotas.',
    requisitos: ['GOOGLE_CLIENT_ID configurado', 'OAuth no navegador; token só no navegador'],
    docUrl: 'https://developers.google.com/calendar/api',
  },
  {
    id: 'google-tasks', nome: 'Google Tasks (Tarefas)', grupo: 'organizacao',
    categoria: ['config-api'], status: 'precisa-configuracao',
    utilidadeEducacional: 'Tarefas de estudo e revisões na lista que a pessoa já usa.',
    permissoesMinimas: 'tasks (leitura/escrita das listas dela) — escopo sensível, pedir só com uso claro.',
    custo: 'Grátis dentro das quotas.',
    requisitos: ['GOOGLE_CLIENT_ID configurado', 'OAuth no navegador; token só no navegador'],
    docUrl: 'https://developers.google.com/tasks',
  },
  {
    id: 'google-classroom', nome: 'Google Classroom (Sala de Aula)', grupo: 'escola',
    categoria: ['config-api', 'aprovacao-externa'], status: 'planejado',
    utilidadeEducacional: 'Turmas, atividades e prazos da escola/faculdade dentro do plano de estudo.',
    permissoesMinimas: 'classroom.courses.readonly + coursework somente leitura, o mínimo possível.',
    custo: 'Grátis, mas escopos são sensíveis.',
    requisitos: ['Escopos sensíveis exigem verificação do Google (processo externo, demorado)',
      'Muitas contas são de domínio escolar com regras próprias do admin'],
    docUrl: 'https://developers.google.com/classroom',
  },
  {
    id: 'moodle', nome: 'Moodle', grupo: 'escola',
    categoria: ['config-api', 'aprovacao-externa'], status: 'planejado',
    utilidadeEducacional: 'Cursos e atividades do Moodle da instituição da pessoa.',
    permissoesMinimas: 'Token de web service por instância, só funções de leitura.',
    custo: 'Grátis (código aberto), mas cada instituição é uma instância separada.',
    requisitos: ['Web services precisam estar habilitados pelo admin de cada instância',
      'Token gerado por instância/usuário — não existe uma conexão única pra todo Moodle'],
    docUrl: 'https://docs.moodle.org/dev/Web_services_API_functions',
  },
];

function createIntegrations(deps) {
  deps = deps || {};
  const clean = typeof deps.clean === 'function'
    ? deps.clean
    : (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
  const saveDb = typeof deps.saveDb === 'function' ? deps.saveDb : () => {};
  const fetchImpl = typeof deps.fetchImpl === 'function'
    ? deps.fetchImpl
    : (typeof fetch === 'function' ? fetch : null);
  const timeoutMs = Number(deps.timeoutMs) > 0 ? Number(deps.timeoutMs) : 6000;
  const googleClientId = () => {
    const v = typeof deps.googleClientId === 'function' ? deps.googleClientId() : deps.googleClientId;
    return clean(v, 300) || null;
  };
  const now = () => Date.now();
  const isObj = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const bad = (msg, status = 400) => { const e = new Error(msg); e.status = status; return e; };
  const clone = v => JSON.parse(JSON.stringify(v));
  const UA = 'AXJLearn/1.0 (plataforma educacional gratuita; integracoes)';

  /* ---------- estrutura / metadados de conexão (nunca token) ---------- */
  function emptyIntegrations() {
    return { connections: {}, updatedAt: null };
  }
  function sanitizeConnection(id, raw) {
    if (!isObj(raw)) return null;
    const status = raw.status === 'conectado' ? 'conectado'
      : raw.status === 'desconectado' ? 'desconectado' : null;
    if (!status) return null;
    const scopes = (Array.isArray(raw.scopes) ? raw.scopes : [])
      .slice(0, 20).map(s => clean(s, 200)).filter(Boolean);
    const connectedAt = Number(raw.connectedAt) > 0 ? Math.round(Number(raw.connectedAt)) : null;
    const updatedAt = Number(raw.updatedAt) > 0 ? Math.round(Number(raw.updatedAt)) : null;
    /* só estes campos sobrevivem — token/secret gravado por engano é apagado */
    return {
      id, status, scopes,
      connectedAt: status === 'conectado' ? connectedAt : null,
      accountLabel: clean(raw.accountLabel, 120),
      updatedAt,
    };
  }
  function ensureIntegrations(user) {
    if (!isObj(user.integrations)) user.integrations = emptyIntegrations();
    const rawConns = isObj(user.integrations.connections) ? user.integrations.connections : {};
    const connections = {};
    for (const id of CONNECTABLE_IDS) {
      const c = sanitizeConnection(id, rawConns[id]);
      if (c) connections[id] = c;
    }
    user.integrations = {
      connections,
      updatedAt: Number(user.integrations.updatedAt) > 0
        ? Math.round(Number(user.integrations.updatedAt)) : null,
    };
    return user.integrations;
  }
  function publicIntegrations(user) {
    return clone(ensureIntegrations(user));
  }

  /* ---------- fetch com timeout ---------- */
  async function fetchJson(url, opts = {}) {
    if (!fetchImpl) throw bad('Busca externa indisponível neste servidor (sem fetch).', 503);
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        if (controller) { try { controller.abort(); } catch { /* ignora */ } }
        reject(bad('A fonte demorou demais pra responder (timeout).', 504));
      }, timeoutMs);
    });
    let res;
    try {
      res = await Promise.race([
        fetchImpl(url, {
          ...opts,
          headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) },
          ...(controller ? { signal: controller.signal } : {}),
        }),
        timeout,
      ]);
    } catch (e) {
      if (e && e.status) throw e;
      throw bad('Não consegui falar com a fonte agora (' + clean(e && e.message, 120) + ').', 502);
    } finally {
      if (timer) clearTimeout(timer);
    }
    let data = null;
    try { data = typeof res.json === 'function' ? await res.json() : null; } catch { data = null; }
    return { ok: Boolean(res.ok), status: Number(res.status) || 0, data };
  }

  /* ---------- pesquisa real sem chave + links honestos ---------- */
  const resultado = (fonte, titulo, url, resumo, ano, autores, tipo) => ({
    fonte, titulo: clean(titulo, 300), url: clean(url, 600),
    resumo: clean(resumo, 800), ano: ano || null,
    autores: (Array.isArray(autores) ? autores : []).slice(0, 8).map(a => clean(a, 120)).filter(Boolean),
    tipo: tipo || 'api',
  });

  async function searchWikipedia(q) {
    const base = 'https://pt.wikipedia.org/w/api.php';
    const open = await fetchJson(base + '?action=opensearch&namespace=0&limit=5&format=json&search=' +
      encodeURIComponent(q));
    if (!open.ok || !Array.isArray(open.data)) throw bad('Wikipédia respondeu ' + (open.status || 'sem dados') + '.', 502);
    const titulos = Array.isArray(open.data[1]) ? open.data[1].slice(0, 5) : [];
    const descricoes = Array.isArray(open.data[2]) ? open.data[2] : [];
    const urls = Array.isArray(open.data[3]) ? open.data[3] : [];
    if (!titulos.length) return [];
    /* extrato introdutório de verdade, não só a descrição curta */
    let extratos = {};
    try {
      const ex = await fetchJson(base + '?action=query&prop=extracts&exintro=1&explaintext=1' +
        '&exsentences=3&format=json&titles=' + titulos.map(encodeURIComponent).join('|'));
      const pages = ex.ok && ex.data && ex.data.query && isObj(ex.data.query.pages)
        ? Object.values(ex.data.query.pages) : [];
      for (const p of pages) if (p && p.title) extratos[p.title] = clean(p.extract, 800);
    } catch { extratos = {}; /* descrição do opensearch já serve */ }
    return titulos.map((t, i) => resultado('wikipedia', t,
      urls[i] || ('https://pt.wikipedia.org/wiki/' + encodeURIComponent(String(t).replace(/ /g, '_'))),
      extratos[t] || descricoes[i] || '', null, []));
  }

  function abstractOpenAlex(inv) {
    if (!isObj(inv)) return '';
    const words = [];
    for (const [word, positions] of Object.entries(inv)) {
      if (!Array.isArray(positions)) continue;
      for (const pos of positions) if (Number.isInteger(pos) && pos >= 0 && pos < 400) words[pos] = word;
    }
    return clean(words.filter(Boolean).join(' '), 800);
  }
  async function searchOpenAlex(q) {
    const r = await fetchJson('https://api.openalex.org/works?per-page=5' +
      '&select=id,title,doi,publication_year,authorships,abstract_inverted_index' +
      '&search=' + encodeURIComponent(q));
    if (!r.ok || !r.data || !Array.isArray(r.data.results))
      throw bad('OpenAlex respondeu ' + (r.status || 'sem dados') + '.', 502);
    return r.data.results.filter(w => w && w.title).map(w => resultado(
      'openalex', w.title, w.doi || w.id || '',
      abstractOpenAlex(w.abstract_inverted_index),
      Number(w.publication_year) || null,
      (Array.isArray(w.authorships) ? w.authorships : [])
        .map(a => a && a.author && a.author.display_name).filter(Boolean)));
  }

  async function searchBooks(q) {
    const r = await fetchJson('https://www.googleapis.com/books/v1/volumes?maxResults=5&printType=books&q=' +
      encodeURIComponent(q));
    if (!r.ok || !r.data) throw bad('Google Books respondeu ' + (r.status || 'sem dados') + '.', 502);
    const items = Array.isArray(r.data.items) ? r.data.items : [];
    return items.map(it => {
      const v = (it && it.volumeInfo) || {};
      const ano = Number(String(v.publishedDate || '').slice(0, 4)) || null;
      return resultado('books', v.title || 'Livro sem título',
        v.infoLink || v.canonicalVolumeLink || '',
        v.description || (Array.isArray(v.categories) ? v.categories.join(' · ') : ''),
        ano, Array.isArray(v.authors) ? v.authors : []);
    }).filter(x => x.titulo);
  }

  /* fontes que são só link de busca — rotuladas tipo:'link', sem fingir API */
  function linkResults(fonte, q) {
    const enc = encodeURIComponent(q);
    if (fonte === 'scielo') return [resultado('scielo',
      'Buscar “' + q + '” no SciELO',
      'https://search.scielo.org/?q=' + enc + '&lang=pt',
      'Link de busca (não é resultado de API): artigos científicos abertos do SciELO. As APIs variam por coleção, então aqui a busca abre lá.',
      null, [], 'link')];
    if (fonte === 'youtube-link') return [resultado('youtube-link',
      'Buscar “' + q + '” no YouTube',
      'https://www.youtube.com/results?search_query=' + enc,
      'Link de busca (não é resultado de API): a busca de verdade exige chave da YouTube Data API e consome quota.',
      null, [], 'link')];
    return [resultado('scholar-link',
      'Buscar “' + q + '” no Google Scholar',
      'https://scholar.google.com/scholar?q=' + enc + '&hl=pt-BR',
      'Link de busca (não é resultado de API): o Google Scholar não tem API oficial.',
      null, [], 'link')];
  }

  async function research(q, fontes) {
    const runners = {
      wikipedia: () => searchWikipedia(q),
      openalex: () => searchOpenAlex(q),
      books: () => searchBooks(q),
      scielo: async () => linkResults('scielo', q),
      'youtube-link': async () => linkResults('youtube-link', q),
      'scholar-link': async () => linkResults('scholar-link', q),
    };
    const settled = await Promise.all(fontes.map(async fonte => {
      try { return { fonte, itens: await runners[fonte]() }; }
      catch (e) { return { fonte, erro: clean(e && e.message, 300) || 'A fonte falhou.' }; }
    }));
    const resultados = [], erros = {}, resumoFontes = {};
    for (const s of settled) {
      if (s.erro) { erros[s.fonte] = s.erro; resumoFontes[s.fonte] = { status: 'erro', total: 0 }; }
      else {
        resultados.push(...s.itens);
        resumoFontes[s.fonte] = {
          status: 'ok', total: s.itens.length,
          tipo: (s.fonte.endsWith('-link') || s.fonte === 'scielo') ? 'link' : 'api',
        };
      }
    }
    return { resultados, erros, fontes: resumoFontes };
  }

  /* ---------- importar repositório público do GitHub ---------- */
  function parseRepoUrl(raw) {
    const texto = clean(raw, 400);
    const m = texto.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?(?:[?#].*)?$/i);
    if (!m || m[2] === '.' || m[2] === '..')
      throw bad('Manda a URL de um repositório do GitHub, tipo https://github.com/dono/repositorio.');
    return { owner: m[1], repo: m[2] };
  }
  async function githubJson(path) {
    const r = await fetchJson('https://api.github.com' + path, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (r.status === 404)
      throw bad('Não achei esse repositório. Sem token só dá pra importar repositório PÚBLICO — se ele é privado, a API responde como se não existisse.', 404);
    if (r.status === 403 || r.status === 429)
      throw bad('O GitHub limitou as buscas sem token (60/hora por IP do servidor). Espera um pouco e tenta de novo.', 429);
    if (!r.ok) throw bad('O GitHub respondeu ' + (r.status || 'sem dados') + '.', 502);
    return r.data;
  }
  const prioridadeArquivo = p => {
    const nome = p.split('/').pop().toLowerCase();
    if (/^readme/.test(nome)) return 0;
    if (!p.includes('/')) return 1;
    if (/\.(md|markdown|txt|rst)$/i.test(nome)) return 2;
    if (/^(package\.json|requirements\.txt|pyproject\.toml|index\.html|main\.\w+|app\.\w+)$/.test(nome)) return 3;
    return 4;
  };
  async function importGithub(repoUrl) {
    const { owner, repo } = parseRepoUrl(repoUrl);
    const info = await githubJson('/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo));
    if (!isObj(info) || !info.full_name) throw bad('O GitHub não devolveu os dados desse repositório.', 502);
    if (info.private)
      throw bad('Esse repositório é privado. Sem conectar uma conta do GitHub (OAuth), só importamos repositório público.', 403);
    const branch = clean(info.default_branch, 100) || 'main';

    let arquivos = [], totalArquivos = 0, arvoreTruncada = false, avisoArvore = '';
    try {
      const tree = await githubJson('/repos/' + encodeURIComponent(owner) + '/' +
        encodeURIComponent(repo) + '/git/trees/' + encodeURIComponent(branch) + '?recursive=1');
      const blobs = (tree && Array.isArray(tree.tree) ? tree.tree : [])
        .filter(n => n && n.type === 'blob' && n.path);
      totalArquivos = blobs.length;
      arvoreTruncada = Boolean(tree && tree.truncated);
      arquivos = blobs
        .map(n => ({ path: clean(n.path, 300), size: Number(n.size) || 0 }))
        .sort((a, b) => prioridadeArquivo(a.path) - prioridadeArquivo(b.path) ||
          a.path.localeCompare(b.path))
        .slice(0, 60);
    } catch (e) {
      avisoArvore = 'Não consegui listar os arquivos agora (' + clean(e.message, 160) + '), mas os dados do repositório vieram.';
    }

    let readme = null;
    try {
      const r = await githubJson('/repos/' + encodeURIComponent(owner) + '/' +
        encodeURIComponent(repo) + '/readme');
      if (r && typeof r.content === 'string') {
        const texto = Buffer.from(r.content.replace(/\s/g, ''), 'base64').toString('utf8');
        readme = {
          path: clean(r.path, 200) || 'README.md',
          texto: texto.slice(0, 12000),
          truncado: texto.length > 12000,
        };
      }
    } catch (e) {
      if (e.status !== 404) throw e; /* sem README é normal; limite/erro sobe */
    }

    const repoInfo = {
      owner, repo, fullName: clean(info.full_name, 160),
      url: clean(info.html_url, 400) || ('https://github.com/' + owner + '/' + repo),
      descricao: clean(info.description, 500),
      linguagem: clean(info.language, 60) || null,
      topicos: (Array.isArray(info.topics) ? info.topics : []).slice(0, 15).map(t => clean(t, 60)).filter(Boolean),
      branch, estrelas: Number(info.stargazers_count) || 0,
      licenca: info.license ? clean(info.license.spdx_id || info.license.name, 80) : null,
      atualizadoEm: clean(info.updated_at, 40) || null,
    };
    return {
      repo: repoInfo,
      arquivosPrincipais: arquivos,
      totalArquivos, arvoreTruncada, readme,
      aviso: [avisoArvore,
        'Importado sem token, só leitura de repositório público. Nada foi salvo ainda: usa isso pra criar o material/curso.']
        .filter(Boolean).join(' '),
      materialSugerido: {
        titulo: repoInfo.fullName,
        fonteUrl: repoInfo.url,
        resumo: repoInfo.descricao || (readme ? clean(readme.texto, 500) : ''),
        tipo: 'github',
      },
    };
  }

  /* ---------- rotas autenticadas ---------- */
  const TOKEN_FIELDS = ['token', 'accessToken', 'access_token', 'refreshToken',
    'refresh_token', 'idToken', 'id_token', 'secret', 'clientSecret', 'password', 'senha'];

  async function handle(req, res, url, user, helpers) {
    const { sendJson, readBody, rateLimited } = helpers || {};
    const route = url.pathname;
    if (route !== '/api/integrations' && !route.startsWith('/api/integrations/')) return false;
    if (!user) {
      sendJson(req, res, 401, { ok: false, erro: 'Entra na tua conta primeiro. As integrações ficam ligadas à mesma conta do site e do aplicativo.' });
      return true;
    }
    const limited = (chave, max, janela) => typeof rateLimited === 'function' &&
      rateLimited(chave + ':' + user.id, max, janela);
    const tooMany = () => sendJson(req, res, 429, { ok: false, erro: 'Muitas buscas de uma vez. Espera um pouquinho.' });
    try {
      if (route === '/api/integrations' && req.method === 'GET') {
        const pub = publicIntegrations(user);
        const clientId = googleClientId();
        sendJson(req, res, 200, {
          ok: true,
          survey: SURVEY,
          connections: pub.connections,
          conexoes: pub.connections,
          updatedAt: pub.updatedAt,
          googleClientId: clientId,
          googleConfigurado: Boolean(clientId),
          aviso: 'Token fica só no navegador: o servidor guarda apenas metadado de conexão (status, escopos, conta).',
        });
        return true;
      }

      const connMatch = route.match(/^\/api\/integrations\/connections\/([^/]+)$/);
      if (connMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
        const id = decodeURIComponent(connMatch[1]);
        if (!CONNECTABLE_IDS.includes(id))
          throw bad('Essa integração ainda não aceita conexão por aqui (' + clean(id, 60) +
            '). Por enquanto só: ' + CONNECTABLE_IDS.join(', ') + '. Veja o levantamento em GET /api/integrations.');
        const integracoes = ensureIntegrations(user);
        if (req.method === 'DELETE') {
          if (!integracoes.connections[id])
            throw bad('Não há conexão registrada pra ' + id + ' nesta conta.', 404);
          delete integracoes.connections[id];
          integracoes.updatedAt = now();
          saveDb();
          const pub = publicIntegrations(user);
          sendJson(req, res, 200, { ok: true, removida: id, connections: pub.connections, conexoes: pub.connections, updatedAt: pub.updatedAt });
          return true;
        }
        if (limited('integrations-connections', 120, 10 * 60e3)) { tooMany(); return true; }
        const b = await readBody(req, 64 * 1024);
        if (!isObj(b)) throw bad('Manda um objeto {status, scopes, accountLabel}.');
        for (const campo of TOKEN_FIELDS) {
          if (b[campo] !== undefined)
            throw bad('Token/segredo nunca vai pro servidor — ele fica só no navegador. Aqui registramos só metadado (status, scopes, accountLabel).');
        }
        const status = clean(b.status, 30);
        if (status !== 'conectado' && status !== 'desconectado')
          throw bad("status precisa ser 'conectado' ou 'desconectado'.");
        if (b.scopes !== undefined && !Array.isArray(b.scopes))
          throw bad('scopes precisa ser uma lista de textos.');
        const anterior = integracoes.connections[id];
        const registro = sanitizeConnection(id, {
          status,
          scopes: b.scopes !== undefined ? b.scopes : (anterior ? anterior.scopes : []),
          accountLabel: b.accountLabel !== undefined ? b.accountLabel : (anterior ? anterior.accountLabel : ''),
          connectedAt: status === 'conectado'
            ? (anterior && anterior.status === 'conectado' && anterior.connectedAt ? anterior.connectedAt : now())
            : null,
          updatedAt: now(),
        });
        integracoes.connections[id] = registro;
        integracoes.updatedAt = now();
        saveDb();
        const pub = publicIntegrations(user);
        sendJson(req, res, 200, { ok: true, connection: registro, conexao: registro, connections: pub.connections, conexoes: pub.connections, updatedAt: pub.updatedAt });
        return true;
      }

      if (route === '/api/integrations/research' && req.method === 'GET') {
        if (limited('integrations-research', 30, 60e3)) { tooMany(); return true; }
        const q = clean(url.searchParams.get('q'), 200);
        if (q.length < 2) throw bad('Manda o que pesquisar em ?q= (pelo menos 2 letras).');
        const fontesParam = clean(url.searchParams.get('fontes'), 200);
        let fontes = RESEARCH_SOURCES.slice();
        if (fontesParam) {
          const aliases = { scielo: 'scielo', 'scielo-link': 'scielo', youtube: 'youtube-link', scholar: 'scholar-link' };
          fontes = [...new Set(fontesParam.split(',').map(f => {
            const nome = f.trim().toLowerCase();
            return aliases[nome] || nome;
          }).filter(Boolean))];
          const invalidas = fontes.filter(f => !RESEARCH_SOURCES.includes(f));
          if (!fontes.length || invalidas.length)
            throw bad('Fonte desconhecida: ' + (invalidas.join(', ') || '(vazia)') +
              '. Vale: ' + RESEARCH_SOURCES.join(', ') + '.');
        }
        const r = await research(q, fontes);
        sendJson(req, res, 200, { ok: true, q, ...r });
        return true;
      }

      if (route === '/api/integrations/github/import' && req.method === 'POST') {
        if (limited('integrations-github', 10, 60e3)) { tooMany(); return true; }
        const b = await readBody(req, 64 * 1024);
        const importado = await importGithub(isObj(b) ? (b.repoUrl || b.url) : '');
        sendJson(req, res, 200, { ok: true, ...importado });
        return true;
      }
    } catch (err) {
      sendJson(req, res, err.status || 400, { ok: false, erro: err.message || 'Pedido inválido.' });
      return true;
    }
    sendJson(req, res, 404, { ok: false, erro: 'Não achei esse caminho nas integrações (/api/integrations, /connections/:id, /research, /github/import).' });
    return true;
  }

  return {
    SURVEY, CATEGORIAS, STATUS, CONNECTABLE_IDS, RESEARCH_SOURCES,
    emptyIntegrations, ensureIntegrations, publicIntegrations,
    research, importGithub, handle,
  };
}

module.exports = { createIntegrations, SURVEY, CATEGORIAS, STATUS, CONNECTABLE_IDS, RESEARCH_SOURCES };
