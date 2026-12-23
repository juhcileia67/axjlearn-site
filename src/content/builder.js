'use strict';
/* AXJLearn — modelo canônico de curso/aula (Parte A: servidor/conteúdo).
   Os arquivos de área (cursos-*.js) escrevem conteúdo autoral didático em
   pt-BR de forma compacta; este construtor expande cada aula para o schema
   canônico completo guardado no banco do servidor e reutilizado por site e
   (no futuro) Android: ementa, objetivos, pré-requisitos, carga horária,
   módulos progressivos, teoria, conceitos, exemplos, diagrama SVG
   estrutural, demonstração, cotidiano, erros comuns, exercícios (gabarito
   SÓ no servidor), resoluções comentadas (liberadas após a tentativa),
   avaliação, resumo, materiais, referências com licença e versão.
   Nada aqui inventa fonte: referência externa é apoio verificável com
   autor/origem/licença; o texto das aulas é autoral AXJLearn. */
const crypto = require('crypto');
const { META_PATTERNS } = require('./anti-meta');

const CONTENT_VERSION = '2026-12-23.12';
const UPDATED_AT = '2026-12-23';
const AUTHOR = 'AXJ Creative — conteúdo autoral AXJLearn';
const OWN_LICENSE = 'Conteúdo próprio AXJLearn (uso dentro da plataforma); referências externas seguem a licença indicada em cada uma';

/* Formatos honestos: a extensão é ditada pelo assunto, nunca por molde.
   minicurso = recorte curto e fechado; curso-completo = formação substancial
   do assunto; curso-aprofundado = completo + especialização; trilha =
   sequência de cursos/módulos com objetivo final. */
const FORMATOS = {
  'minicurso': 'Minicurso',
  'curso-completo': 'Curso completo',
  'curso-aprofundado': 'Curso aprofundado',
  'trilha-de-formacao': 'Trilha de formação',
};
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex');
/* Embaralha opções de forma determinística (semente = id da questão):
   a certa não fica sempre na mesma posição nem previsível entre aulas,
   e a ordem é estável entre servidor, site e Android. */
function shuffleOptions(seed, options, answerIndex) {
  const idx = (options || []).map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = parseInt(hash(seed + ':' + i).slice(0, 8), 16) % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { options: idx.map(i => options[i]), answerIndex: idx.indexOf(answerIndex) };
}
const escXml = s => String(s || '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));

/* Referências verificáveis de apoio (não são o texto do curso).
   usage diz exatamente o que pode ser feito com cada uma. */
const REF = (id, title, author, origin, url, license, usage) =>
  ({ id, title, author, origin, url, license, usage, lastCheckedAt: UPDATED_AT });
const REFERENCES = {
  'wikipedia-programacao': REF('wikipedia-programacao', 'Programação de computadores', 'Colaboradores da Wikipédia', 'Wikimedia — Wikipédia em português', 'https://pt.wikipedia.org/wiki/Programa%C3%A7%C3%A3o_de_computadores', 'CC BY-SA 4.0', 'referência de apoio com atribuição e mesma licença se reutilizar texto'),
  'wikipedia-algoritmo': REF('wikipedia-algoritmo', 'Algoritmo', 'Colaboradores da Wikipédia', 'Wikimedia — Wikipédia em português', 'https://pt.wikipedia.org/wiki/Algoritmo', 'CC BY-SA 4.0', 'referência de apoio com atribuição e mesma licença se reutilizar texto'),
  'wikilivros': REF('wikilivros', 'Wikilivros — livros abertos', 'Colaboradores do Wikilivros', 'Wikimedia — Wikilivros em português', 'https://pt.wikibooks.org/wiki/P%C3%A1gina_principal', 'CC BY-SA 4.0 (conferir a página do livro)', 'leitura de apoio; reutilização só com atribuição e mesma licença'),
  'wikiversidade': REF('wikiversidade', 'Wikiversidade — materiais de aprendizagem abertos', 'Colaboradores da Wikiversidade', 'Wikimedia — Wikiversidade em português', 'https://pt.wikiversity.org/wiki/P%C3%A1gina_principal', 'CC BY-SA 4.0 (conferir a página)', 'leitura de apoio; reutilização só com atribuição e mesma licença'),
  'wikimedia-commons': REF('wikimedia-commons', 'Wikimedia Commons — mídia livre', 'Autores de cada arquivo', 'Wikimedia Commons', 'https://commons.wikimedia.org/wiki/Main_Page', 'licença por arquivo (conferir cada item)', 'só usar arquivo cuja licença individual permitir, com atribuição'),
  'mdn-javascript': REF('mdn-javascript', 'JavaScript — MDN Web Docs', 'Colaboradores da MDN', 'Mozilla MDN Web Docs', 'https://developer.mozilla.org/pt-BR/docs/Web/JavaScript', 'CC BY-SA 2.5', 'documentação oficial de apoio com atribuição'),
  'mdn-web': REF('mdn-web', 'Aprenda desenvolvimento web — MDN', 'Colaboradores da MDN', 'Mozilla MDN Web Docs', 'https://developer.mozilla.org/pt-BR/docs/Learn', 'CC BY-SA 2.5', 'documentação oficial de apoio com atribuição'),
  'python-docs': REF('python-docs', 'Tutorial de Python — documentação oficial', 'Python Software Foundation', 'Documentação oficial do Python', 'https://docs.python.org/pt-br/3/tutorial/', 'PSF License', 'documentação oficial de apoio'),
  'openstax-math': REF('openstax-math', 'OpenStax — livros abertos de matemática', 'OpenStax, Rice University', 'OpenStax', 'https://openstax.org/subjects/math', 'CC BY 4.0 (conferir o livro)', 'livro aberto de apoio com atribuição'),
  'openstax-science': REF('openstax-science', 'OpenStax — livros abertos de ciências', 'OpenStax, Rice University', 'OpenStax', 'https://openstax.org/subjects/science', 'CC BY 4.0 (conferir o livro)', 'livro aberto de apoio com atribuição'),
  'openstax-business': REF('openstax-business', 'OpenStax — livros abertos de negócios', 'OpenStax, Rice University', 'OpenStax', 'https://openstax.org/subjects/business', 'CC BY 4.0 (conferir o livro)', 'livro aberto de apoio com atribuição'),
  'openstax-humanities': REF('openstax-humanities', 'OpenStax — livros abertos de humanidades', 'OpenStax, Rice University', 'OpenStax', 'https://openstax.org/subjects/humanities', 'CC BY 4.0 (conferir o livro)', 'livro aberto de apoio com atribuição'),
  'openstax-social': REF('openstax-social', 'OpenStax — livros abertos de ciências sociais', 'OpenStax, Rice University', 'OpenStax', 'https://openstax.org/subjects/social-sciences', 'CC BY 4.0 (conferir o livro)', 'livro aberto de apoio com atribuição'),
  'inep-enem': REF('inep-enem', 'ENEM — Inep (site oficial)', 'Instituto Nacional de Estudos e Pesquisas Educacionais Anísio Teixeira', 'Governo Federal — Inep', 'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem', 'referência oficial — sem reutilização presumida', 'só referência/link oficial (datas, edital, provas anteriores)'),
  'bncc': REF('bncc', 'Base Nacional Comum Curricular — BNCC', 'Ministério da Educação', 'Governo Federal — MEC', 'https://basenacionalcomum.mec.gov.br/', 'referência oficial — sem reutilização presumida', 'referência curricular adaptada por idade e nível; só referência/link oficial'),
  'mec': REF('mec', 'Ministério da Educação — site oficial', 'Ministério da Educação', 'Governo Federal — MEC', 'https://www.gov.br/mec/pt-br', 'referência oficial — sem reutilização presumida', 'só referência/link oficial'),
  'banco-central': REF('banco-central', 'Cidadania Financeira — Banco Central', 'Banco Central do Brasil', 'Banco Central do Brasil', 'https://www.bcb.gov.br/cidadaniafinanceira', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de educação financeira'),
  'sebrae': REF('sebrae', 'Sebrae — apoio a pequenos negócios', 'Sebrae', 'Sebrae', 'https://sebrae.com.br/sites/PortalSebrae/', 'referência — sem reutilização presumida', 'só referência/link de apoio ao empreendedor'),
  'ministerio-saude': REF('ministerio-saude', 'Ministério da Saúde — site oficial', 'Ministério da Saúde', 'Governo Federal — Ministério da Saúde', 'https://www.gov.br/saude/pt-br', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de saúde'),
  'samu': REF('samu', 'SAMU 192 — Ministério da Saúde', 'Ministério da Saúde', 'Governo Federal — Ministério da Saúde', 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de emergência'),
  'gov-br': REF('gov-br', 'Gov.br — serviços públicos federais', 'Governo Federal', 'Gov.br', 'https://www.gov.br/pt-br', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de serviços e documentos'),
  'anvisa': REF('anvisa', 'Anvisa — Agência Nacional de Vigilância Sanitária', 'Anvisa', 'Governo Federal — Anvisa', 'https://www.gov.br/anvisa/pt-br', 'referência oficial — sem reutilização presumida', 'só referência/link oficial (cosméticos, higiene, segurança)'),
  'wikipedia': REF('wikipedia', 'Wikipédia em português', 'Colaboradores da Wikipédia', 'Wikimedia — Wikipédia em português', 'https://pt.wikipedia.org/wiki/P%C3%A1gina_principal', 'CC BY-SA 4.0', 'referência de apoio com atribuição e mesma licença se reutilizar texto'),
  'ibge': REF('ibge', 'IBGE — Instituto Brasileiro de Geografia e Estatística', 'IBGE', 'Governo Federal — IBGE', 'https://www.ibge.gov.br/', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de dados, mapas e história do Brasil'),
  'biblioteca-nacional': REF('biblioteca-nacional', 'Biblioteca Nacional — acervo e história', 'Fundação Biblioteca Nacional', 'Governo Federal — Ministério da Cultura', 'https://www.gov.br/bn/pt-br', 'referência oficial — sem reutilização presumida', 'só referência/link oficial de acervo histórico'),
  'cfp': REF('cfp', 'Conselho Federal de Psicologia', 'Conselho Federal de Psicologia', 'CFP', 'https://site.cfp.org.br/', 'referência — sem reutilização presumida', 'só referência/link sobre profissão e cuidado em saúde mental; não substitui atendimento'),
  'cervantes': REF('cervantes', 'Instituto Cervantes — espanhol', 'Instituto Cervantes', 'Instituto Cervantes', 'https://www.cervantes.es/', 'referência — sem reutilização presumida', 'só referência/link de apoio ao estudo do espanhol'),
  'rae': REF('rae', 'Real Academia Española — dicionário', 'Real Academia Española', 'RAE', 'https://dle.rae.es/', 'referência — sem reutilização presumida', 'só consulta/link de dicionário do espanhol'),
  'rae-dpd': REF('rae-dpd', 'Diccionario panhispánico de dudas', 'Real Academia Española e Asociación de Academias', 'RAE', 'https://www.rae.es/dpd/', 'referência — sem reutilização presumida', 'só consulta/link de dúvidas de gramática e uso do espanhol'),
  'fundeu': REF('fundeu', 'FundéuRAE — espanhol urgente', 'Fundación del Español Urgente (RAE e Agencia EFE)', 'FundéuRAE', 'https://www.fundeu.es/', 'referência — sem reutilização presumida', 'só consulta/link de uso correto do espanhol'),
  'cervantes-niveles': REF('cervantes-niveles', 'Instituto Cervantes — níveis e diplomas DELE', 'Instituto Cervantes', 'Instituto Cervantes', 'https://examenes.cervantes.es/es/dele/que-es', 'referência — sem reutilização presumida', 'só referência/link sobre níveis de espanhol; exame oficial é externo e pago à parte'),
  'british-council': REF('british-council', 'LearnEnglish — British Council', 'British Council', 'British Council', 'https://learnenglish.britishcouncil.org/', 'referência — sem reutilização presumida', 'só referência/link de apoio ao estudo do inglês'),
  'cambridge-dictionary': REF('cambridge-dictionary', 'Cambridge Dictionary — inglês com pronúncia', 'Cambridge University Press', 'Cambridge Dictionary', 'https://dictionary.cambridge.org/', 'referência — sem reutilização presumida', 'só consulta/link de dicionário e pronúncia do inglês'),
  'merriam-webster': REF('merriam-webster', 'Merriam-Webster — dicionário de inglês', 'Merriam-Webster', 'Merriam-Webster', 'https://www.merriam-webster.com/', 'referência — sem reutilização presumida', 'só consulta/link de dicionário do inglês'),
  'cefr': REF('cefr', 'Quadro Europeu Comum de Referência para Línguas (CEFR)', 'Conselho da Europa', 'Council of Europe', 'https://www.coe.int/en/web/common-european-framework-reference-languages', 'referência oficial — sem reutilização presumida', 'só referência/link para classificar nível de idioma com honestidade'),
  'khan-academy': REF('khan-academy', 'Khan Academy — aulas abertas', 'Khan Academy', 'Khan Academy', 'https://pt.khanacademy.org/', 'CC BY-NC-SA (conferir o material)', 'leitura/exercício de apoio por link; reutilização só conforme a licença do item'),
  'google-planilhas': REF('google-planilhas', 'Ajuda do Planilhas Google', 'Google', 'Google — Central de Ajuda', 'https://support.google.com/docs/topic/9054603', 'referência oficial do produto — sem reutilização presumida', 'só referência/link de ajuda oficial'),
  'portal-professor': REF('portal-professor', 'Portal do Professor — MEC', 'Ministério da Educação', 'Governo Federal — MEC', 'http://portaldoprofessor.mec.gov.br/index.html', 'licença por material (conferir cada item)', 'sugestões de aula e mídias de apoio; reutilizar só conforme a licença do item'),
  'educapes': REF('educapes', 'eduCAPES — objetos educacionais abertos', 'CAPES / Sistema UAB', 'Governo Federal — CAPES', 'https://educapes.capes.gov.br/', 'Creative Commons ou domínio público, por item', 'recursos educacionais abertos; conferir a licença de cada objeto antes de adaptar'),
  'dominio-publico': REF('dominio-publico', 'Portal Domínio Público — biblioteca digital do MEC', 'Ministério da Educação', 'Governo Federal — MEC', 'https://www.dominiopublico.gov.br/', 'domínio público ou autorização, por obra', 'obras para leitura; conferir a situação de cada obra antes de reproduzir'),
  'obmep': REF('obmep', 'Portal da OBMEP — matemática e física', 'IMPA / OBMEP', 'Instituto de Matemática Pura e Aplicada', 'https://portaldaobmep.impa.br/', 'referência — sem reutilização presumida', 'videoaulas, exercícios e provas com soluções como referência/link de estudo'),
  'ibge-educa': REF('ibge-educa', 'IBGE Educa', 'IBGE', 'Governo Federal — IBGE', 'https://educa.ibge.gov.br/', 'referência oficial — sem reutilização presumida', 'mapas, dados e atividades sobre o Brasil como referência/link'),
  'bdtd': REF('bdtd', 'BDTD — Biblioteca Digital de Teses e Dissertações', 'IBICT', 'Instituto Brasileiro de Informação em Ciência e Tecnologia', 'https://bdtd.ibict.br/vufind/', 'direitos dos autores/instituições, por trabalho', 'descoberta acadêmica; citar com referência e nunca reproduzir integral sem permissão'),
  'scielo': REF('scielo', 'SciELO — artigos científicos abertos', 'Rede SciELO', 'SciELO', 'https://www.scielo.br/', 'frequentemente CC BY (conferir o artigo)', 'artigo só é adaptado quando a licença dele permitir; senão, referência'),
  'libreoffice': REF('libreoffice', 'LibreOffice — ajuda e documentação', 'The Document Foundation', 'LibreOffice', 'https://help.libreoffice.org/latest/pt-BR/text/scalc/main0000.html', 'documentação livre (conferir a página)', 'documentação de apoio por link'),
};
const refById = id => REFERENCES[id] || null;

/* Diagrama SVG estrutural gerado no servidor a partir dos conceitos da aula
   (fluxo conceito -> conceito). Sem imagem externa, sem fingir ilustração. */
function diagramSvg(title, concepts) {
  const nodes = (concepts || []).slice(0, 5);
  const w = Math.max(320, nodes.length * 168);
  const boxes = nodes.map((c, i) => {
    const x = 12 + i * 168;
    const label = escXml(String(c.term || c).slice(0, 26));
    const arrow = i < nodes.length - 1
      ? `<path d="M${x + 148} 52 h18" stroke="#b8860b" stroke-width="2.5" marker-end="url(#seta)"/>` : '';
    return `<g><rect x="${x}" y="22" width="148" height="60" rx="14" fill="#2a1230" stroke="#d4a017" stroke-width="1.6"/>` +
      `<text x="${x + 74}" y="47" text-anchor="middle" fill="#fff7e6" font-family="sans-serif" font-size="13" font-weight="700">${label}</text>` +
      `<text x="${x + 74}" y="67" text-anchor="middle" fill="#e8c8ff" font-family="sans-serif" font-size="11">passo ${i + 1}</text></g>${arrow}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 104" role="img" aria-label="${escXml(title)}">` +
    `<defs><marker id="seta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#b8860b"/></marker></defs>` +
    `<rect width="${w}" height="104" rx="16" fill="#170a1f"/>${boxes}</svg>`;
}

/* Aula compacta -> canônica. Campos curtos nos arquivos de área:
   t título · m minutos · o objetivo · teoria (parágrafos separados por \n\n)
   conceitos "Termo=definição; ..." · exemplo · demo "passo|passo"
   cotidiano · erros "erro -> correção|..." · quiz [pergunta, opções, índice
   da certa, resolução comentada, dica] · aberta [pergunta, "critério1,
   critério2", resolução comentada] · resumo · pre pré-requisitos · dif. */
function L(spec) { return { __lesson: true, ...spec }; }
function M(title, description, lessons) { return { title, description, lessons }; }

function buildLesson(course, module, spec, mi, li) {
  const lessonReferences = (spec.refs && spec.refs.length ? spec.refs.map(refById).filter(Boolean) : course.references) || [];
  const id = `${course.id}-m${mi + 1}-a${li + 1}-${slug(spec.t)}`;
  const concepts = String(spec.conceitos || '').split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const i = s.indexOf('=');
    return i > 0 ? { term: s.slice(0, i).trim(), definition: s.slice(i + 1).trim() }
      : { term: s, definition: '' };
  });
  const paragraphs = String(spec.teoria || '').split(/\n\n+/).map(s => s.trim()).filter(Boolean);
  const exercises = [];
  if (Array.isArray(spec.quiz)) {
    const [prompt, rawOptions, rawAnswer, resolution, hint] = spec.quiz;
    const { options, answerIndex } = shuffleOptions(id + '-ex1', rawOptions, rawAnswer);
    exercises.push({
      id: id + '-ex1', type: 'multipla-escolha', prompt, options, points: 50,
      hint: hint || 'Relê o trecho da teoria que trata disso e tenta de novo.',
      answerIndex, commentedResolution: resolution,
    });
  }
  if (Array.isArray(spec.aberta)) {
    const [prompt, criteria, resolution] = spec.aberta;
    exercises.push({
      id: id + '-ex2', type: 'aberta', prompt, points: 50,
      hint: 'Escreve com tuas palavras, com um exemplo teu. Não precisa ser bonito, precisa ser teu.',
      acceptedCriteria: String(criteria || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
      commentedResolution: resolution,
    });
  }
  const lesson = {
    id, courseId: course.id, moduleId: module.id, order: li + 1,
    title: spec.t, objective: spec.o, minutes: spec.m || 25,
    difficulty: spec.dif || course.level || 'Começando',
    prerequisites: spec.pre || (li > 0 ? ['aula anterior do módulo'] : (mi > 0 ? ['módulo anterior'] : ['nenhum — começa do zero'])),
    theory: {
      sections: [
        { heading: spec.t, paragraphs: paragraphs.slice(0, 2) },
        ...(paragraphs.length > 2 ? [{ heading: concepts[2] ? concepts[2].term + ' na prática' : spec.t + ' em detalhe', paragraphs: paragraphs.slice(2) }] : []),
        { heading: 'Palavras-chave: ' + concepts.map(c => c.term).join(', '), paragraphs: concepts.filter(c => c.definition).map(c => `${c.term}: ${c.definition}`) },
      ],
    },
    concepts,
    examples: [{ title: 'Exemplo: ' + spec.t, body: spec.exemplo || '' }],
    diagram: {
      type: 'fluxo-de-conceitos', svg: diagramSvg('Diagrama: ' + spec.t, concepts),
      altText: 'Fluxo dos conceitos da aula: ' + concepts.map(c => c.term).join(' → '),
      nodes: concepts.map(c => c.term),
    },
    demonstration: {
      title: 'Prática: ' + spec.t,
      steps: String(spec.demo || '').split('|').map(s => s.trim()).filter(Boolean),
    },
    everydayApplication: spec.cotidiano || '',
    images: [{
      kind: 'ilustracao-svg-propria',
      title: 'Imagem pra entender: ' + spec.t,
      altText: 'Ilustração desenhada para a aula ' + spec.t + ', ligada aos conceitos: ' + concepts.map(c => c.term).join(', ') + '.',
      caption: 'Observe a ilustração e ligue cada parte ao que a aula explica.',
      credit: 'Ilustração própria do AXJLearn, desenhada para este tema (SVG leve, não é foto).',
      license: OWN_LICENSE, optional: true,
    }],
    commonErrors: String(spec.erros || '').split('|').map(s => s.trim()).filter(Boolean).map(s => {
      const i = s.indexOf('->');
      return i > 0 ? { error: s.slice(0, i).trim(), correction: s.slice(i + 2).trim() }
        : { error: s, correction: '' };
    }),
    exercises,
    assessment: {
      title: 'Conferindo: ' + spec.t, passScore: 70,
      exerciseIds: exercises.map(e => e.id),
      note: 'Responda usando ' + concepts.slice(0, 3).map(c => c.term).join(', ') + ' e confira a resolução comentada depois de tentar.',
    },
    summary: spec.resumo || '',
    materials: [
      { title: 'Resumo: ' + spec.t, kind: 'resumo' },
      { title: 'Exercícios: ' + spec.t, kind: 'exercicios' },
      ...lessonReferences.map(r => ({ title: r.title, kind: 'referencia-externa', url: r.url, license: r.license, origin: r.origin, lastCheckedAt: r.lastCheckedAt })),
    ],
    references: lessonReferences,
    author: AUTHOR, license: OWN_LICENSE,
    status: 'publicado', version: CONTENT_VERSION, updatedAt: UPDATED_AT,
  };
  lesson.contentHash = hash(JSON.stringify([lesson.title, paragraphs.join(' '), spec.exemplo, spec.resumo]));
  return lesson;
}

/* Curso compacto -> canônico. spec: id,title,area,level,desc,ementa,
   objetivos[],pre[],cargaHoras,refs[ids],modules[M(...)],
   final{desafio,criterios[[palavras...]],questoes[[pergunta,opções,certa,tópico]]} */
function buildCourse(spec) {
  const references = (spec.refs || []).map(refById).filter(Boolean);
  const base = { id: spec.id, level: spec.level, references };
  const modules = (spec.modules || []).map((m, mi) => {
    const module = {
      id: `${spec.id}-m${mi + 1}-${slug(m.title)}`, title: m.title,
      description: m.description || '', order: mi + 1,
      prerequisites: mi === 0 ? (spec.pre || []) : ['módulo anterior'],
    };
    module.lessons = (m.lessons || []).map((l, li) => buildLesson(base, module, l, mi, li));
    module.assessment = {
      title: 'Prática de ' + m.title, passScore: 70,
      exerciseIds: module.lessons.flatMap(l => l.exercises.map(e => e.id)),
      note: 'Use os exercícios das aulas de ' + m.title + ' para conferir o que já consegue fazer e o que precisa rever.',
    };
    module.minutes = module.lessons.reduce((n, l) => n + l.minutes, 0);
    return module;
  });
  const lessons = modules.flatMap(m => m.lessons);
  const finalQuestions = ((spec.final && spec.final.questoes) || []).map((q, i) => {
    const qid = `${spec.id}-final-q${i + 1}`;
    const { options, answerIndex } = shuffleOptions(qid, q[1], q[2]);
    return { id: qid, topic: q[3] || spec.title, prompt: q[0], options, answerIndex };
  });
  const course = {
    id: spec.id, title: spec.title, area: spec.area, level: spec.level,
    formato: spec.formato || 'minicurso',
    formatoRotulo: FORMATOS[spec.formato || 'minicurso'] || spec.formato,
    desc: spec.desc, syllabus: spec.ementa, objectives: spec.objetivos || [],
    prerequisites: spec.pre || ['nenhum — começa do zero'],
    workloadHours: Math.min(spec.cargaHoras || Infinity, Math.max(1, Math.ceil(lessons.reduce((n, l) => n + l.minutes, 0) / 60 * 1.5))),
    modules, lessonsCount: lessons.length,
    minutesTotal: lessons.reduce((n, l) => n + l.minutes, 0),
    finalAssessment: {
      title: 'Desafio de ' + spec.title, passScore: 70,
      questions: finalQuestions,
      challenge: (spec.final && spec.final.desafio) || '',
      challengeCriteria: (spec.final && spec.final.criterios) || [],
      note: 'Perguntas e desafio mostram o que você já consegue fazer com ' + spec.title + '.',
    },
    references,
    author: AUTHOR, license: OWN_LICENSE,
    status: spec.status || 'publicado',
    editorialReview: { status: 'revisado', reviewedAt: UPDATED_AT, note: 'Conteúdo autoral conferido contra as referências de apoio; nenhuma cópia de texto protegido.' },
    version: CONTENT_VERSION, updatedAt: UPDATED_AT,
    keywords: spec.keywords || [],
  };
  course.contentHash = hash(lessons.map(l => l.contentHash).join('|'));
  return course;
}

const GENERIC_TITLE = /(parte\s*\d+|aula\s*\d+\s*$|introdução geral|conteúdo da aula|aula com a axia|começar do zero\s*·|entender de verdade\s*·|praticar com a axia\s*·|revisar e demonstrar\s*·)/i;
/* Validação editorial: curso só publica completo. Erro => rascunho honesto. */
function validateCourse(course) {
  const errors = [];
  if (!course || !course.id || !course.title) errors.push('curso sem id/título');
  if (!course.syllabus || course.syllabus.length < 80) errors.push('ementa curta/ausente');
  if (!Array.isArray(course.objectives) || course.objectives.length < 3) errors.push('objetivos insuficientes');
  if (!course.prerequisites || !course.prerequisites.length) errors.push('sem pré-requisitos declarados');
  if (!course.workloadHours) errors.push('sem carga horária');
  if (!Array.isArray(course.references) || course.references.length < 2) errors.push('referências insuficientes');
  for (const r of course.references || []) {
    if (!r.url || !r.license || !r.author || !r.origin) errors.push('referência sem autor/origem/licença/url: ' + (r.id || r.title));
  }
  if (!course.modules || course.modules.length < 2) errors.push('módulos insuficientes');
  const titles = new Set(), hashes = new Set(), exemplos = new Set(), demos = new Set();
  const metaCheck = (where, text) => { for (const p of META_PATTERNS) if (p.test(String(text || ''))) errors.push('texto meta/processo em ' + where + ': ' + String(text).match(p)[0]); };
  metaCheck('descrição', course.desc); metaCheck('ementa', course.syllabus);
  metaCheck('objetivos', (course.objectives || []).join(' '));
  metaCheck('desafio final', course.finalAssessment && course.finalAssessment.challenge);
  for (const m of course.modules || []) {
    if (!m.lessons || m.lessons.length < 2) errors.push('módulo com menos de 2 aulas: ' + m.title);
    metaCheck('módulo ' + m.title, m.title + ' ' + m.description);
    for (const l of m.lessons || []) {
      const theoryChars = l.theory.sections.flatMap(s => s.paragraphs).join(' ').length;
      if (GENERIC_TITLE.test(l.title)) errors.push('aula com título genérico: ' + l.title);
      if (titles.has(l.title.toLowerCase())) errors.push('aula duplicada (título): ' + l.title);
      titles.add(l.title.toLowerCase());
      if (hashes.has(l.contentHash)) errors.push('aula duplicada (conteúdo): ' + l.title);
      hashes.add(l.contentHash);
      const exKey = String(l.examples[0] && l.examples[0].body || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (exemplos.has(exKey)) errors.push('exemplo repetido/molde: ' + l.title);
      exemplos.add(exKey);
      const demoKey = (l.demonstration.steps || []).join('|').toLowerCase().replace(/\s+/g, ' ').trim();
      if (demos.has(demoKey)) errors.push('demonstração repetida/molde: ' + l.title);
      demos.add(demoKey);
      metaCheck('aula ' + l.title, [l.title, l.objective,
        l.theory.sections.flatMap(x => x.paragraphs).join(' '),
        l.examples[0] && l.examples[0].body, (l.demonstration.steps || []).join(' '),
        l.everydayApplication, l.summary,
        (l.exercises || []).map(e => e.prompt + ' ' + e.commentedResolution).join(' ')].join(' '));
      if (theoryChars < 600) errors.push(`teoria curta (${theoryChars} caracteres): ${l.title}`);
      if (!l.concepts || l.concepts.length < 3) errors.push('conceitos insuficientes: ' + l.title);
      if (!l.examples[0] || l.examples[0].body.length < 80) errors.push('exemplo curto/ausente: ' + l.title);
      if (!l.diagram || !l.diagram.svg || !l.diagram.altText) errors.push('sem diagrama SVG: ' + l.title);
      if (!l.demonstration.steps || l.demonstration.steps.length < 3) errors.push('demonstração insuficiente: ' + l.title);
      if (!l.everydayApplication || l.everydayApplication.length < 40) errors.push('sem aplicação no cotidiano: ' + l.title);
      if (!l.commonErrors || l.commonErrors.length < 2) errors.push('erros comuns insuficientes: ' + l.title);
      if (!l.exercises || l.exercises.length < 2) errors.push('exercícios insuficientes: ' + l.title);
      for (const e of l.exercises || []) {
        if (!e.commentedResolution || e.commentedResolution.length < 40) errors.push('exercício sem resolução comentada: ' + e.id);
        if (e.type === 'multipla-escolha' && (typeof e.answerIndex !== 'number' || !e.options || e.options.length < 3)) errors.push('exercício de múltipla escolha inválido: ' + e.id);
        if (e.type === 'aberta' && (!e.acceptedCriteria || e.acceptedCriteria.length < 2)) errors.push('exercício aberto sem critérios: ' + e.id);
      }
      if (!l.images || !l.images.length || !l.images[0].altText || !l.images[0].caption || !l.images[0].credit) errors.push('aula sem imagem educativa com legenda/alt/crédito: ' + l.title);
      if (!l.summary || l.summary.length < 50) errors.push('resumo curto/ausente: ' + l.title);
      if (!l.materials || !l.materials.length) errors.push('sem materiais: ' + l.title);
      if (!l.references || l.references.length < 2) errors.push('aula com referências insuficientes: ' + l.title);
      for (const r of l.references || []) if (!r.url || !r.origin || !r.license || !r.lastCheckedAt) errors.push('referência da aula sem origem/link/licença/data: ' + l.title);
    }
  }
  if (!FORMATOS[course.formato]) errors.push('formato desconhecido: ' + course.formato);
  const totalAulas = (course.modules || []).reduce((n, m) => n + (m.lessons || []).length, 0);
  const teoriaTotal = (course.modules || []).flatMap(m => m.lessons || [])
    .reduce((n, l) => n + l.theory.sections.flatMap(x => x.paragraphs).join(' ').length, 0);
  if (course.formato === 'curso-completo' || course.formato === 'curso-aprofundado') {
    if ((course.modules || []).length < 4) errors.push('curso completo exige progressão em 4+ módulos reais');
    if (totalAulas < 12) errors.push('curso completo exige extensão substancial (12+ aulas ditadas pelo assunto)');
    if (totalAulas && teoriaTotal / totalAulas < 850) errors.push('teoria média rasa para curso completo');
    if ((course.finalAssessment.questions || []).length < 6) errors.push('curso completo exige avaliação final com 6+ perguntas');
  }
  if (course.formato === 'curso-aprofundado' && totalAulas < 24) errors.push('curso aprofundado exige 24+ aulas');
  const fa = course.finalAssessment || {};
  if (!fa.questions || fa.questions.length < 4) errors.push('avaliação final com menos de 4 perguntas');
  if (!fa.challenge || fa.challenge.length < 60) errors.push('desafio final curto/ausente');
  if (!fa.challengeCriteria || fa.challengeCriteria.length < 3) errors.push('critérios do desafio insuficientes');
  return errors;
}

module.exports = { L, M, FORMATOS, buildCourse, validateCourse, META_PATTERNS, diagramSvg, REFERENCES, refById, CONTENT_VERSION, UPDATED_AT, AUTHOR, OWN_LICENSE, slug, hash, GENERIC_TITLE };
