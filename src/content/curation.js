'use strict';
/* AXJLearn — motor de curadoria educacional (convencional, sem IA generativa).
   Adaptadores por fonte com regras próprias: só API oficial/base aberta,
   sem scraping contra as condições da plataforma. Todo candidato nasce como
   'candidato-revisao' com autor/origem/licença/uso permitido registrados;
   nada entra em curso publicado sem revisão editorial. Conteúdo restrito
   vira só referência/link autorizado, nunca texto de aula. */
const { REFERENCES } = require('./builder');

const ADAPTERS = [
  { id: 'wikipedia', nome: 'Wikipédia (pt)', tipo: 'enciclopedia-aberta', modo: 'api-oficial',
    endpoint: 'https://pt.wikipedia.org/w/api.php', licencaPadrao: 'CC BY-SA 4.0',
    uso: 'adaptar com atribuição e mesma licença no derivado; registrar página e revisão',
    restricao: 'conferir licença de imagens embutidas item a item no Commons', automatico: true },
  { id: 'wikilivros', nome: 'Wikilivros (pt)', tipo: 'livros-abertos', modo: 'api-oficial',
    endpoint: 'https://pt.wikibooks.org/w/api.php', licencaPadrao: 'CC BY-SA 4.0 (conferir o livro)',
    uso: 'adaptar capítulos com atribuição e mesma licença', restricao: 'licença pode variar por livro/página', automatico: true },
  { id: 'wikiversidade', nome: 'Wikiversidade (pt)', tipo: 'materiais-abertos', modo: 'api-oficial',
    endpoint: 'https://pt.wikiversity.org/w/api.php', licencaPadrao: 'CC BY-SA 4.0 (conferir a página)',
    uso: 'adaptar material didático com atribuição e mesma licença', restricao: 'qualidade varia: revisão editorial obrigatória', automatico: true },
  { id: 'wikimedia-commons', nome: 'Wikimedia Commons', tipo: 'midia-livre', modo: 'api-oficial',
    endpoint: 'https://commons.wikimedia.org/w/api.php', licencaPadrao: 'licença por arquivo',
    uso: 'usar só arquivo cuja licença individual permitir, com atribuição ao autor',
    restricao: 'nunca presumir licença: conferir cada arquivo', automatico: true },
  { id: 'openalex', nome: 'OpenAlex', tipo: 'metadados-academicos', modo: 'api-oficial',
    endpoint: 'https://api.openalex.org/works', licencaPadrao: 'CC0 (metadados)',
    uso: 'descoberta e referências verificáveis; não é texto completo',
    restricao: 'texto completo depende da licença da obra original', automatico: true },
  { id: 'crossref', nome: 'Crossref', tipo: 'metadados-academicos', modo: 'api-oficial',
    endpoint: 'https://api.crossref.org/works', licencaPadrao: 'metadados abertos',
    uso: 'referência bibliográfica verificável com DOI', restricao: 'não fornece texto completo', automatico: true },
  { id: 'openstax', nome: 'OpenStax', tipo: 'livros-abertos', modo: 'catalogo-referencia',
    endpoint: 'https://openstax.org/subjects', licencaPadrao: 'CC BY 4.0 (conferir o livro)',
    uso: 'adaptar com atribuição após conferir o livro específico',
    restricao: 'sem API pública de conteúdo: seleção manual registrada', automatico: false },
  { id: 'scielo', nome: 'SciELO', tipo: 'artigos-abertos', modo: 'referencia-por-artigo',
    endpoint: 'https://www.scielo.br/', licencaPadrao: 'frequentemente CC BY (conferir o artigo)',
    uso: 'citar/adaptar só artigo cuja licença permitir', restricao: 'licença varia por artigo e periódico', automatico: false },
  { id: 'mit-ocw', nome: 'MIT OpenCourseWare', tipo: 'cursos-abertos', modo: 'referencia-link',
    endpoint: 'https://ocw.mit.edu/', licencaPadrao: 'CC BY-NC-SA (em geral)',
    uso: 'referência/link e estudo; uso controlado pela licença não comercial',
    restricao: 'não é base livre sem checagem item a item', automatico: false },
  { id: 'google-books', nome: 'Google Books', tipo: 'descoberta', modo: 'metadados-trechos',
    endpoint: 'https://books.google.com/', licencaPadrao: 'direitos do editor/autor',
    uso: 'descoberta, metadados e trechos permitidos; nunca copiar livro protegido',
    restricao: 'obra protegida entra só como referência', automatico: false },
  { id: 'google-scholar', nome: 'Google Acadêmico', tipo: 'descoberta', modo: 'link-de-busca',
    endpoint: 'https://scholar.google.com/', licencaPadrao: 'direitos dos autores/editoras',
    uso: 'link de busca acadêmica para a pessoa pesquisar',
    restricao: 'sem API oficial pública de coleta: proibido raspar', automatico: false },
  { id: 'documentacao-oficial', nome: 'Documentação oficial e portais públicos', tipo: 'referencia-oficial', modo: 'referencia-link',
    endpoint: null, licencaPadrao: 'varia por órgão/projeto',
    uso: 'referência oficial (MDN, Python, Inep, MEC, Banco Central, Anvisa, gov.br)',
    restricao: 'registrar licença antes de qualquer reutilização de texto', automatico: false },
];
const adapterById = id => ADAPTERS.find(a => a.id === id) || null;

const CURATION_STEPS = [
  { passo: 1, titulo: 'Descoberta', detalhe: 'Busca nas fontes permitidas pela API oficial ou base aberta de cada uma. Nada de raspar site contra as regras dele.' },
  { passo: 2, titulo: 'Registro de origem', detalhe: 'Cada material candidato guarda autor, origem, endereço, licença, uso permitido e data da conferência.' },
  { passo: 3, titulo: 'Classificação', detalhe: 'Assunto, nível, pré-requisitos e dificuldade são classificados por regras convencionais e conferência editorial.' },
  { passo: 4, titulo: 'Duplicado e desatualização', detalhe: 'Conteúdo repetido é detectado por título e impressão digital do texto; material vencido ou com licença duvidosa sai de publicação até revisar.' },
  { passo: 5, titulo: 'Licença decide o uso', detalhe: 'Só vira texto de aula o que a licença permite copiar/adaptar. O resto entra como referência ou link autorizado.' },
  { passo: 6, titulo: 'Revisão editorial', detalhe: 'Aula só publica completa: título específico, teoria, exemplo, demonstração, erros comuns, exercícios com resolução comentada, avaliação e referências. Validador automático barra aula genérica, duplicada ou rasa.' },
  { passo: 7, titulo: 'Banco de conteúdo', detalhe: 'A aula aprovada fica guardada no servidor, versionada, e é reutilizada no site e no aplicativo. Ninguém espera IA gerar aula a cada acesso.' },
];

async function fetchJson(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'AXJLearn-Curadoria/1.0 (educacional)' } });
    if (!r.ok) { const e = new Error('fonte respondeu ' + r.status); e.status = 502; throw e; }
    return await r.json();
  } finally { clearTimeout(t); }
}

/* Busca real nas fontes com API oficial. Retorna candidatos para revisão,
   nunca conteúdo publicado. Erro de rede vira erro honesto, sem inventar. */
async function searchSource(sourceId, query, limit = 5) {
  const adapter = adapterById(sourceId);
  if (!adapter) { const e = new Error('Fonte desconhecida.'); e.status = 400; throw e; }
  const q = String(query || '').trim().slice(0, 160);
  if (!q) { const e = new Error('Escreve o assunto da busca.'); e.status = 400; throw e; }
  if (!adapter.automatico) {
    return { source: adapter, automatico: false, candidates: [],
      note: 'Esta fonte não tem coleta automática permitida aqui: entra como referência/link após conferência manual de licença. ' + adapter.restricao };
  }
  const n = Math.min(10, Math.max(1, Number(limit) || 5));
  let candidates = [];
  if (['wikipedia', 'wikilivros', 'wikiversidade', 'wikimedia-commons'].includes(sourceId)) {
    const host = { wikipedia: 'pt.wikipedia.org', wikilivros: 'pt.wikibooks.org',
      wikiversidade: 'pt.wikiversity.org', 'wikimedia-commons': 'commons.wikimedia.org' }[sourceId];
    const url = `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=${n}&format=json&origin=*`;
    const data = await fetchJson(url);
    candidates = ((data.query && data.query.search) || []).map(item => ({
      title: item.title, origin: adapter.nome,
      url: `https://${host}/wiki/${encodeURIComponent(String(item.title).replace(/ /g, '_'))}`,
      author: 'Colaboradores de ' + adapter.nome, license: adapter.licencaPadrao,
      usage: adapter.uso, status: 'candidato-revisao',
    }));
  } else if (sourceId === 'openalex') {
    const data = await fetchJson(`https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=${n}`);
    candidates = (data.results || []).map(w => ({
      title: w.display_name || 'Sem título', origin: 'OpenAlex',
      url: w.doi || w.id || '', author: ((w.authorships || [])[0] && w.authorships[0].author.display_name) || 'autoria no registro',
      license: 'metadados CC0; texto completo conforme a obra', usage: adapter.uso, status: 'candidato-revisao',
    }));
  } else if (sourceId === 'crossref') {
    const data = await fetchJson(`https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=${n}`);
    candidates = (((data.message || {}).items) || []).map(w => ({
      title: (w.title && w.title[0]) || 'Sem título', origin: 'Crossref',
      url: w.URL || (w.DOI ? 'https://doi.org/' + w.DOI : ''),
      author: ((w.author || [])[0] && [w.author[0].given, w.author[0].family].filter(Boolean).join(' ')) || 'autoria no registro',
      license: 'metadados abertos; texto conforme a editora', usage: adapter.uso, status: 'candidato-revisao',
    }));
  }
  return { source: adapter, automatico: true, candidates,
    note: 'Candidatos para revisão editorial. Nada aqui vira aula sem conferir licença, qualidade e duplicação.' };
}

function sourcesOverview(courses) {
  return {
    conceito: 'Os cursos oficiais nascem de conteúdo preparado, revisado e guardado no servidor. A AXIA complementa; ela não é necessária para estudar.',
    adapters: ADAPTERS,
    curationSteps: CURATION_STEPS,
    references: Object.values(REFERENCES),
    courses: (courses || []).map(c => ({
      id: c.id, title: c.title, area: c.area, formato: c.formato, formatoRotulo: c.formatoRotulo,
      status: c.status, lessonsCount: c.lessonsCount, workloadHours: c.workloadHours,
      author: c.author, license: c.license, version: c.version, updatedAt: c.updatedAt,
      editorialReview: c.editorialReview, references: c.references,
    })),
  };
}

module.exports = { ADAPTERS, CURATION_STEPS, adapterById, searchSource, sourcesOverview };
