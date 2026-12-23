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
  { id: 'bncc', nome: 'BNCC — Base Nacional Comum Curricular', tipo: 'referencia-curricular', modo: 'referencia-link',
    endpoint: 'https://basenacionalcomum.mec.gov.br/', licencaPadrao: 'referência oficial',
    uso: 'referência de progressão e habilidades, adaptada por idade/nível sem limitar quem aprende',
    restricao: 'não reproduzir integral; registrar habilidade/área consultada', automatico: false },
  { id: 'portal-professor', nome: 'Portal do Professor (MEC)', tipo: 'materiais-docentes', modo: 'referencia-link',
    endpoint: 'http://portaldoprofessor.mec.gov.br/index.html', licencaPadrao: 'por material',
    uso: 'sugestões de aula e mídias de apoio', restricao: 'conferir licença de cada material', automatico: false },
  { id: 'educapes', nome: 'eduCAPES (REA)', tipo: 'recursos-abertos', modo: 'catalogo-referencia',
    endpoint: 'https://educapes.capes.gov.br/', licencaPadrao: 'CC ou domínio público, por item',
    uso: 'adaptar objeto cuja licença permitir, com atribuição', restricao: 'conferir licença item a item', automatico: false },
  { id: 'dominio-publico', nome: 'Portal Domínio Público (MEC)', tipo: 'biblioteca-digital', modo: 'referencia-link',
    endpoint: 'https://www.dominiopublico.gov.br/', licencaPadrao: 'domínio público ou autorização, por obra',
    uso: 'leitura e obras livres conferidas', restricao: 'conferir a situação de cada obra', automatico: false },
  { id: 'obmep', nome: 'Portal da OBMEP (IMPA)', tipo: 'matematica', modo: 'referencia-link',
    endpoint: 'https://portaldaobmep.impa.br/', licencaPadrao: 'referência de estudo',
    uso: 'exercícios, provas e soluções como referência/link', restricao: 'sem reutilização presumida do material', automatico: false },
  { id: 'ibge-educa', nome: 'IBGE Educa', tipo: 'dados-e-atividades', modo: 'referencia-link',
    endpoint: 'https://educa.ibge.gov.br/', licencaPadrao: 'referência oficial',
    uso: 'mapas, dados e atividades sobre o Brasil', restricao: 'citar origem e data dos dados', automatico: false },
  { id: 'bdtd', nome: 'BDTD — teses e dissertações', tipo: 'descoberta-academica', modo: 'referencia-link',
    endpoint: 'https://bdtd.ibict.br/vufind/', licencaPadrao: 'direitos dos autores, por trabalho',
    uso: 'descoberta e citação acadêmica', restricao: 'nunca reproduzir integral sem permissão', automatico: false },
  { id: 'documentacao-oficial', nome: 'Documentação oficial e portais públicos', tipo: 'referencia-oficial', modo: 'referencia-link',
    endpoint: null, licencaPadrao: 'varia por órgão/projeto',
    uso: 'referência oficial (MDN, Python, Inep, MEC, Banco Central, Anvisa, gov.br)',
    restricao: 'registrar licença antes de qualquer reutilização de texto', automatico: false },
];
const adapterById = id => ADAPTERS.find(a => a.id === id) || null;

const CURATION_STEPS = [
  { passo: 1, titulo: 'Assunto e público', detalhe: 'Definir o assunto, quem vai aprender, idade/nível sem limitar, e o que a pessoa precisa conseguir fazer.' },
  { passo: 2, titulo: 'Objetivos e progressão', detalhe: 'Objetivos observáveis, pré-requisitos e ordem elementar até avançado, sem presumir leitura ou operações quando o fundamento ainda não existe.' },
  { passo: 3, titulo: 'Pesquisa nas fontes', detalhe: 'Pesquisar primeiro nas fontes prioritárias registradas: BNCC, MEC, Portal do Professor, eduCAPES/REA, Domínio Público, Khan Academy, OBMEP, INEP e, quando cabível, SciELO, BDTD, universidades, OpenStax, IBGE Educa e bibliotecas digitais.' },
  { passo: 4, titulo: 'Verificação', detalhe: 'Conferir disponibilidade real, confiabilidade, autoria, data, licença e se a integração é API oficial, catálogo, referência/link ou inviável. Sem simular integração.' },
  { passo: 5, titulo: 'Seleção', detalhe: 'Selecionar só material pertinente e com uso permitido; conteúdo protegido entra como referência/link autorizado, nunca reproduzido integral.' },
  { passo: 6, titulo: 'Organização', detalhe: 'Organizar conceitos, pré-requisitos, duplicados e lacunas em módulos e aulas com títulos específicos do tema.' },
  { passo: 7, titulo: 'Produção didática', detalhe: 'Escrever ensino real do assunto: explicação aprofundada, conceitos, exemplos práticos do tema, demonstração e aplicação. Instrução interna de desenvolvimento nunca vira aula.' },
  { passo: 8, titulo: 'Exemplos e atividades', detalhe: 'Exemplo concreto, prática, exercícios progressivos, avaliação, correção comentada e revisão; multimídia só quando ajuda a aprender, nunca decoração.' },
  { passo: 9, titulo: 'Revisão', detalhe: 'Revisão editorial e validadores anti-meta/anti-molde: aula genérica, duplicada, rasa ou falando da plataforma não publica.' },
  { passo: 10, titulo: 'Armazenamento com referências', detalhe: 'Aula guardada e reutilizável, com referências por aula: origem, link verificável, licença e data de conferência.' },
  { passo: 11, titulo: 'Atualização', detalhe: 'Versão e data registradas; fonte vencida, link quebrado ou licença duvidosa volta para revisão antes de continuar publicada.' },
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
    conceito: 'Conteúdo didático real, pesquisado e curado a partir de fontes registradas com origem, link, licença e data de conferência. A AXIA atua como pesquisadora, curadora, organizadora e professora; o catálogo permanente estuda sem depender dela.',
    adapters: ADAPTERS.map(a => ({ ...a, disponibilidade: a.automatico ? 'API oficial acessível para descoberta' : 'referência/link ou catálogo, sem coleta automática', confiabilidade: a.tipo, integracaoReal: a.modo })),
    curationSteps: CURATION_STEPS,
    references: Object.values(REFERENCES),
    courses: (courses || []).map(c => ({
      id: c.id, title: c.title, area: c.area, formato: c.formato, formatoRotulo: c.formatoRotulo,
      status: c.status, etapa: c.etapa, etapaRotulo: c.etapaRotulo, lessonsCount: c.lessonsCount, workloadHours: c.workloadHours,
      author: c.author, license: c.license, version: c.version, updatedAt: c.updatedAt,
      editorialReview: c.editorialReview, references: c.references,
    })),
  };
}

module.exports = { ADAPTERS, CURATION_STEPS, adapterById, searchSource, sourcesOverview };
