'use strict';
/* Etapa 1: banco de conteúdo, cursos completos de validação, modalidades,
   correção no servidor, progresso demonstrado, fontes/curadoria e
   certificado bloqueado sem domínio. Sem IA generativa envolvida. */
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { COURSES, VALIDATION_IDS } = require('../src/content');
const { validateCourse, GENERIC_TITLE } = require('../src/content/builder');
const { findMeta, generatedMetaErrors } = require('../src/content/anti-meta');

let falhas = 0;
const check = (nome, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* auditoria de conteúdo (offline) */
for (const c of COURSES) {
  check(`curso ${c.id}: validação editorial sem erros`, c.validationErrors.length === 0);
  check(`curso ${c.id}: formato honesto (${c.formato})`, ['minicurso', 'curso-completo', 'curso-aprofundado', 'trilha-de-formacao'].includes(c.formato));
  const titulos = c.modules.flatMap(m => m.lessons.map(l => l.title));
  check(`curso ${c.id}: sem título genérico/duplicado`,
    titulos.every(t => !GENERIC_TITLE.test(t)) && new Set(titulos).size === titulos.length);
}
for (const id of VALIDATION_IDS) {
  const c = COURSES.find(x => x.id === id);
  check(`validação ${id}: curso completo publicado e substancial`,
    c && c.formato === 'curso-completo' && c.status === 'publicado' && c.lessonsCount >= 12 && c.modules.length >= 4);
}
/* incremento 2: 8 cursos antigos restantes com conteúdo real */
const ANTIGOS = { 'enem-matematica':'curso-completo', 'concursos-portugues':'curso-completo',
  'ingles-dia':'curso-completo', 'sobrancelhas':'curso-completo', 'dinheiro-controle':'minicurso',
  'culinaria-basica':'curso-completo', 'escrita':'curso-completo', 'primeiros-socorros':'minicurso' };
for (const [id, formato] of Object.entries(ANTIGOS)) {
  const c = COURSES.find(x => x.id === id);
  check(`antigo ${id}: publicado, ${formato}, substancial`,
    c && c.status === 'publicado' && c.formato === formato && c.lessonsCount >= 9 &&
    c.references.length >= 2 && c.finalAssessment.questions.length >= 6);
}
check('banco de conteúdo com 77 cursos publicados', COURSES.length === 77 && COURSES.every(c => c.status === 'publicado'));
/* auditoria final: certa embaralhada (não furável por posição) + carga honesta */
{
  const pos = {}, fpos = {}; let quiz = 0, final = 0;
  for (const c of COURSES) {
    check(`curso ${c.id}: carga horária honesta (≤1,5× minutos das aulas)`,
      c.workloadHours <= Math.ceil(c.minutesTotal / 60 * 1.5));
    for (const m of c.modules) for (const l of m.lessons) for (const e of l.exercises)
      if (e.type === 'multipla-escolha') { quiz++; pos[e.answerIndex] = (pos[e.answerIndex] || 0) + 1; }
    for (const q of c.finalAssessment.questions) { final++; fpos[q.answerIndex] = (fpos[q.answerIndex] || 0) + 1; }
  }
  check('quiz: certa distribuída entre posições (nenhuma >40%)',
    Object.values(pos).every(n => n / quiz <= 0.4));
  check('avaliação final: certa distribuída entre posições (nenhuma >40%)',
    Object.values(fpos).every(n => n / final <= 0.4));
}
/* lote 3: 12 cursos reais de áreas que faltavam */
const LOTE3 = { 'psicologia-dia':'curso-completo', 'historia-brasil':'curso-completo',
  'filosofia-e-sociedade':'curso-completo', 'marketing-digital':'curso-completo',
  'financas-pessoais':'curso-completo', 'tecnologia-planilhas':'curso-completo',
  'espanhol-zero':'curso-completo', 'desenho-zero':'curso-completo',
  'costura-do-zero':'curso-completo', 'matematica-zero':'curso-completo',
  'escolar-ciencias':'curso-completo', 'cotidiano-documentos':'minicurso' };
for (const [id, formato] of Object.entries(LOTE3)) {
  const c = COURSES.find(x => x.id === id);
  check(`lote3 ${id}: publicado, ${formato}, substancial`, c && c.status === 'publicado' &&
    c.formato === formato && c.lessonsCount >= 8 && c.references.length >= 2 &&
    c.finalAssessment.questions.length >= 5);
}
const idsCatalogo = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'catalog.js'), 'utf8');
/* anti-meta + anti-molde em TODOS os publicados (correção da Juciléia) */
{
  const exemplos = [], demos = []; let meta = 0, refsOk = true;
  for (const c of COURSES) {
    meta += findMeta([c.title, c.description, c.syllabus, ...(c.objectives || [])].join(' ')).length;
    for (const m of c.modules) {
      meta += findMeta(m.title + ' ' + (m.description || '')).length;
      for (const l of m.lessons) {
        const texto = [l.title, l.objective, ...l.theory.sections.flatMap(x => [x.title, x.body]),
          ...l.examples.flatMap(x => [x.title, x.body]), l.demonstration.title, ...l.demonstration.steps,
          ...l.commonErrors.flatMap(x => [x.error, x.correction]), l.summary].join(' ');
        meta += findMeta(texto).length;
        exemplos.push(l.examples.map(x => x.body).join(' ').trim()); demos.push(l.demonstration.steps.join(' ').trim());
        const refs = l.materials.filter(x => x.kind === 'referencia-externa');
        if (refs.length < 2 || refs.some(r => !r.origin || !r.url || !r.license || !r.lastCheckedAt)) refsOk = false;
      }
    }
  }
  check('anti-meta: nenhum curso publicado fala de Muse/plataforma/processo', meta === 0);
  check('anti-molde: exemplo e prática únicos em todas as aulas', new Set(exemplos).size === exemplos.length && new Set(demos).size === demos.length);
  check('referências por aula com origem/link/licença/data', refsOk);
  check('geração meta é rejeitada', generatedMetaErrors('Nesta aula será ensinado o passo a passo do que o Muse está fazendo na plataforma.').length > 0);
  check('etapa registrada em todos os publicados', COURSES.every(c => c.etapa >= 1 && c.etapa <= 7 && c.etapaRotulo));
  const etapa1 = COURSES.filter(c => c.etapa === 1).map(c => c.id);
  check('Etapa 1 completa: alfabetização, português, matemática, lógica',
    ['alfabetizacao-leitura-escrita', 'lingua-portuguesa', 'matematica-zero', 'raciocinio-logico-basico'].every(id => etapa1.includes(id)));
  const etapa2 = COURSES.filter(c => c.etapa === 2);
  check('Etapa 2 completa: ciências, história, geografia, artes, redação e aprofundamento',
    ['escolar-ciencias','historia-brasil','historia-geral','geografia-basica','artes-basicas','desenho-zero','escolar-redacao','escrita','fundamentos-aprofundados'].every(id => etapa2.some(c => c.id === id)) &&
    etapa2.every(c => c.references.some(r => r.id === 'bncc')));
  const etapa3 = COURSES.filter(c => c.etapa === 3);
  check('Etapa 3 completa: português/matemática avançados, física, química, biologia, filosofia, sociologia, ENEM/vestibular',
    ['portugues-avancado','matematica-avancada','fisica','quimica','biologia','filosofia-e-sociedade','sociologia','enem-vestibular','enem-matematica','concursos-portugues','concursos-matematica'].every(id => etapa3.some(c => c.id === id)) &&
    etapa3.every(c => c.references.some(r => r.id === 'bncc')));
  const etapa4 = COURSES.filter(c => c.etapa === 4);
  check('Etapa 4 completa: inglês e espanhol iniciante, intermediário e avançado publicados',
    ['ingles-dia','ingles-conversa','ingles-avancado','espanhol-zero','espanhol-intermediario','espanhol-avancado']
      .every(id => etapa4.some(c => c.id === id && c.status === 'publicado' && c.formato === 'curso-completo' &&
        c.lessonsCount >= 16 && c.references.length >= 2)) &&
    etapa4.every(c => c.modules.flatMap(m => m.lessons).every(l => l.references.length >= 2)));
  const etapa7 = COURSES.filter(c => c.etapa === 7);
  check('Etapa 7 completa: engenharia, exatas/humanas avançadas, tecnologia/IA avançadas, pesquisa, sustentabilidade e games revisado',
    ['engenharia-na-pratica-estruturas-materiais-projetos-seguros','ciencias-exatas-avancadas-calculo-estatistica-modelagem','ciencias-humanas-avancadas','tecnologia-avancada-dados-seguranca','inteligencia-artificial-avancada','pesquisa-cientifica-leitura-academica','sustentabilidade-clima-territorio','games-mobile','ia-no-dia-a-dia','edicao-video','redes-sociais','fotografia-com-celular','streaming-e-lives','criacao-de-jogos-2d']
      .every(id => etapa7.some(c => c.id === id && c.status === 'publicado' && c.references.length >= 2)) &&
    etapa7.length === 14 &&
    etapa7.every(c => c.modules.flatMap(m => m.lessons).every(l => l.references.length >= 2 && l.images[0].altText)));
  check('catálogo etapas 1-7 todas com cursos publicados', [1,2,3,4,5,6,7].every(e => COURSES.some(c => c.etapa === e && c.status === 'publicado')));
  const etapa6 = COURSES.filter(c => c.etapa === 6);
  check('Etapa 6 completa: administração, marketing, tecnologia, programação, design, empreendedorismo, atendimento e profissões',
    ['administracao-pequeno-negocio','empreendedorismo-do-zero','marketing-digital','marketing-conteudo','financas-negocio','tecnologia-planilhas','programacao-zero','programacao-web','criar-app-sem-codigo','ia-prompts','design-visual-basico','design-canva','atendimento-ao-cliente','vendas-sem-pressao','sobrancelhas','confeitaria','beleza-cilios','costura-do-zero']
      .every(id => etapa6.some(c => c.id === id && c.status === 'publicado' && c.references.length >= 2)) &&
    etapa6.every(c => c.modules.flatMap(m => m.lessons).every(l => l.references.length >= 2 && l.images[0].altText)));
  const etapa5 = COURSES.filter(c => c.etapa === 5);
  check('Etapa 5 completa: finanças, informática, cidadania, comunicação, organização, saúde e cotidiano',
    ['financas-pessoais','dinheiro-controle','informatica-basica','celular-sem-medo','cidadania-direitos','cotidiano-documentos','comunicacao-dia-a-dia','organizacao-pessoal','saude-bem-estar','primeiros-socorros','psicologia-dia','culinaria-basica','gastronomia-casa','maquiagem','musica-violao']
      .every(id => etapa5.some(c => c.id === id && c.status === 'publicado' && c.references.length >= 2)) &&
    etapa5.every(c => c.modules.flatMap(m => m.lessons).every(l => l.references.length >= 2 && l.images[0].altText)));
  check('catálogo sincronizado: selo publicado e aulas batem com o servidor',
    COURSES.every(c => idsCatalogo.includes(`id:'${c.id}'`) &&
      new RegExp(`id:'${c.id}'[^\\n]*etapa:${c.etapa}, status:'publicado', lessons:${c.lessonsCount}`).test(idsCatalogo)));
  const mae = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'mae.js'), 'utf8');
  check('Mãe, como faz?: categorias + canais oficiais + sem promessa falsa',
    ['Higiene e cuidados','Puberdade e corpo','Primeiro emprego','Relacionamentos e convivência','Emoções e dificuldades','Direitos, proteção e segurança','tel:190','tel:180','tel:100','5561996100180','5561996110100','Sair rápido','não apaga','contatos de confiança','SOS'].every(x => mae.includes(x)));
}
check('catálogo desenhado cobre os 77 reais', COURSES.every(c => idsCatalogo.includes(`id:'${c.id}'`)));
const areasValidacao = new Set(VALIDATION_IDS.map(id => COURSES.find(c => c.id === id).area));
check('validação cobre áreas diferentes', areasValidacao.size >= 3);

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-content-'));
  const port = 18741;
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, SESSION_SECRET: 'teste' }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  let cookie = '';
  const req = async (method, p, body) => {
    const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: body ? JSON.stringify(body) : undefined });
    const set = r.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  try {
    for (let i = 0; i < 50; i++) { try { const h = await req('GET', '/api/health'); if (h.data.ok) break; } catch {} await sleep(100); }
    const health = await req('GET', '/api/health');
    check('health anuncia banco de conteúdo', health.data.conteudo && health.data.conteudo.cursosPublicados >= 77);
    check('catálogo sem login é recusado', (await req('GET', '/api/content/catalog')).status === 401);
    const reg = await req('POST', '/api/auth/register', { name: 'Teste', email: 'teste@exemplo.com', password: 'senha-teste-123' });
    check('conta criada', reg.status === 201);
    const cat = await req('GET', '/api/content/catalog');
    check('catálogo do servidor com formatos', cat.data.ok && cat.data.courses.length === COURSES.length &&
      cat.data.courses.every(c => c.formatoRotulo && c.references.length >= 2));
    const id = 'programacao-zero';
    const curso = COURSES.find(c => c.id === id);
    const detalhe = await req('GET', '/api/content/courses/' + id);
    check('curso completo abre com módulos/ementa/pré-requisitos',
      detalhe.data.course.modules.length >= 4 && detalhe.data.course.syllabus.length > 80 &&
      detalhe.data.course.prerequisites.length >= 1);
    check('matrícula funciona', (await req('POST', `/api/content/courses/${id}/enroll`, {})).data.enrolled === true);
    const mod = await req('PUT', `/api/content/courses/${id}/modality`, { modality: 'leitura', combined: ['audio'] });
    check('modalidade guardada no servidor', mod.data.modality.current === 'leitura');
    check('modalidade inválida recusada', (await req('PUT', `/api/content/courses/${id}/modality`, { modality: 'xyz' })).status === 400);
    const aula = curso.modules[0].lessons[0];
    const aulaPub = await req('GET', `/api/content/courses/${id}/lessons/${aula.id}`);
    const aulaJson = JSON.stringify(aulaPub.data);
    check('aula real completa sem gabarito no cliente',
      aulaPub.data.lesson.theory.sections.length >= 2 && aulaPub.data.lesson.exercises.length >= 2 &&
      !aulaJson.includes('answerIndex') && !aulaJson.includes('acceptedCriteria') && !aulaJson.includes('commentedResolution'));
    const progManual = await req('PUT', `/api/content/courses/${id}/progress`, { lessonId: aula.id, status: 'feita' });
    check('marcar feita não conta como domínio', progManual.data.progress.percent === 0 &&
      progManual.data.progress.lessonsViewed.includes(aula.id));
    const erradas = {}; aula.exercises.forEach(e => { erradas[e.id] = e.type === 'multipla-escolha' ? (e.answerIndex + 1) % e.options.length : 'não sei'; });
    const gradeErrada = await req('POST', `/api/content/courses/${id}/lessons/${aula.id}/exercises/grade`, { answers: erradas });
    check('correção no servidor reprova resposta errada com resolução', gradeErrada.data.passed === false &&
      gradeErrada.data.results.every(r => r.feedback.length > 40));
    const certas = {}; aula.exercises.forEach(e => {
      certas[e.id] = e.type === 'multipla-escolha' ? e.answerIndex
        : 'Explicando com minhas palavras e exemplo meu: ' + e.acceptedCriteria.join(', ') + ', porque entendi a ideia da aula.';
    });
    const gradeCerta = await req('POST', `/api/content/courses/${id}/lessons/${aula.id}/exercises/grade`, { answers: certas });
    check('correção aprova e progresso demonstrado sobe', gradeCerta.data.passed === true &&
      gradeCerta.data.progress.lessonsDemonstrated.includes(aula.id) && gradeCerta.data.progress.percent > 0);
    const envio = await req('POST', `/api/content/courses/${id}/lessons/${aula.id}/submissions`,
      { kind: 'texto', text: 'Fiz meu programa usando ' + aula.concepts[0].term + ' e testei a saída.', checklist: [0, 1] });
    check('submissão de prática guardada com feedback', envio.status === 201 && envio.data.feedback.length > 40);
    const fontes = await req('GET', '/api/content/sources');
    check('fontes/curadoria visíveis com licença e restrições',
      fontes.data.adapters.length >= 19 && fontes.data.curationSteps.length === 11 && ['bncc','portal-professor','educapes','dominio-publico','obmep','ibge-educa','bdtd'].every(id => fontes.data.adapters.some(a => a.id === id && a.disponibilidade && a.confiabilidade && a.integracaoReal)) &&
      fontes.data.courses.every(c => c.author && c.license && c.references.every(r => r.url && r.license && r.author)));
    const buscaRestrita = await req('POST', '/api/content/curation/search', { source: 'google-scholar', query: 'programação' });
    check('fonte sem coleta automática não finge integração', buscaRestrita.data.automatico === false &&
      buscaRestrita.data.candidates.length === 0);
    const finalPub = await req('GET', `/api/content/courses/${id}/final-assessment`);
    check('avaliação final sem gabarito', finalPub.data.questions.length >= 6 &&
      !JSON.stringify(finalPub.data).includes('answerIndex'));
    const finalFraca = await req('POST', `/api/content/courses/${id}/final-assessment`,
      { answers: curso.finalAssessment.questions.map(() => 99), project: 'oi' });
    check('certificado bloqueado sem domínio', finalFraca.data.passed === false && !finalFraca.data.certificate);
    const projeto = curso.finalAssessment.challengeCriteria.map(g => (Array.isArray(g) ? g[0] : g)).join(' ');
    const finalBoa = await req('POST', `/api/content/courses/${id}/final-assessment`,
      { answers: curso.finalAssessment.questions.map(q => q.answerIndex),
        project: 'Meu projeto final explicado com detalhes: ' + projeto });
    check('certificado só com aprendizagem demonstrada', finalBoa.data.passed === true && Boolean(finalBoa.data.certificate));
    const estado = await req('GET', '/api/state');
    check('sync carrega conteúdo da conta', Boolean(estado.data.content && estado.data.content.modality[id]));
    const forja = await req('PUT', '/api/state', { state: estado.data.state,
      content: { progress: { [id]: { [aula.id]: { demonstrated: true } } },
        exerciseResults: { forjado: { passed: true } } } });
    check('sync não forja domínio demonstrado', forja.status === 200 &&
      !JSON.stringify(forja.data.content.exerciseResults).includes('forjado'));
    const analise = await req('POST', '/api/content/text-analysis',
      { text: 'eu fui fui pra casa. depois eu dormi porque estava muito cansada' });
    check('análise de texto próprio sem IA, com motivo e estilo preservado',
      analise.data.metodo === 'analise-convencional-sem-ia' && analise.data.apontamentos.length >= 3 &&
      analise.data.apontamentos.every(a => a.motivo && a.sugestao) && Boolean(analise.data.preservaEstilo));
    const legado = await req('GET', '/api/courses/' + id + '/assessment');
    check('avaliação legada usa o banco de conteúdo', legado.data.questions.length >= 6);
  } finally { srv.kill(); }
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo na Etapa 1 (conteúdo).');
  process.exit(falhas ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
