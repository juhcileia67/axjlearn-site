'use strict';
/* Expansão Parte 2: modos de aula, Aprender Fazendo e trilhas inteligentes.
   - mesma aula nos 12 modos, troca de modo mantém contexto/progresso;
   - exercícios/verificação sem gabarito no cliente, correção no servidor;
   - projeto real com etapas/registros/anexos (material de Meus Estudos),
     feedback sem resposta na lata e verificação de compreensão;
   - trilha com nós/alternativas, CRUD/reorganização e adaptação por
     perfil/radar; merge/sync por id/updatedAt + tombstones, sem forjar
     campos do servidor; IA mock (JSON validado) e fallback honesto.
   Assuntos nunca usados como exemplo: apicultura urbana, construção de um
   barco a vela em miniatura, trilha pra virar sommelier de chás. */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs'); const os = require('os'); const path = require('path');

const SERVER = path.join(__dirname, '..', 'server.js');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-parte2-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
function check(nome, ok) { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; }

const providerRequests = [];
const mockAxia = http.createServer((req, res) => {
  let body = ''; req.on('data', c => body += c); req.on('end', () => {
    const parsed = JSON.parse(body || '{}');
    providerRequests.push(parsed);
    const prompt = JSON.stringify(parsed.messages || []);
    let content;
    if (prompt.includes('PARTE2_AULA')) {
      content = JSON.stringify({
        title: 'Aula da IA', intro: 'Introdução gerada pela IA de teste.',
        objectives: ['Entender o assunto'], concepts: ['colmeia', 'rainha', 'fumigador'],
        estimatedMinutes: 12,
        sections: [{ heading: 'Base', paragraphs: ['Texto da seção gerada.'], bullets: ['Ponto central'], checkQuestion: 'Explica com tuas palavras?' }],
        items: ['Ideia central da aula'],
        steps: [{ title: 'Passo guiado', instruction: 'Faz junto, devagar.', observe: 'O que mudou?', check: 'Consegue repetir?', minutes: 10 }],
        cards: [{ title: 'Cartão visual', detail: 'Detalhe revelado ao tocar.', x: 0.5, y: 0.5, imagePrompt: 'ilustração simples', altText: 'cartão' }],
        nodes: [{ id: 'no-1', label: 'Colmeia', detail: 'Casa das abelhas', children: ['quadros'] },
                { id: 'no-2', label: 'Rainha', detail: 'Põe os ovos', children: [] }],
        edges: [{ from: 'Colmeia', to: 'Rainha', label: 'abriga' }],
        flashcards: [{ front: 'O que é a rainha?', back: 'A abelha que põe os ovos da colmeia.', topic: 'apicultura' }],
        script: [{ text: 'Hoje a gente estuda apicultura urbana, no teu ritmo.', pauseMs: 600 }],
        questions: [{ prompt: 'O que tu já sabe sobre abelhas na cidade?', hint: 'Vale o que tu já viu.' }],
        exercises: [
          { id: 'ex-ia-1', type: 'multipla-escolha', prompt: 'Pra que serve o fumigador?',
            options: ['Espantar as abelhas pra longe', 'Acalmar as abelhas na inspeção', 'Esquentar a colmeia'],
            answerIndex: 1, hint: 'Pensa em fumaça e comunicação das abelhas.', topic: 'fumigador', points: 10 },
          { id: 'ex-ia-2', type: 'aberta', prompt: 'Explica por que a rainha é importante pra colmeia.',
            acceptedAnswers: ['rainha', 'ovos', 'colmeia'], hint: 'Quem repõe as abelhas?', topic: 'rainha', points: 10 },
        ],
        simulation: {
          scenario: 'Inspeção de colmeia num terraço.',
          variables: [{ name: 'Fumaça', description: 'Uso do fumigador', options: [
            { label: 'Pouca fumaça', effect: 'Abelhas calmas.' }, { label: 'Muita fumaça', effect: 'Estresse na colmeia.' }] }],
          decisions: [{ prompt: 'Abelhas agitadas. O que tu faz?', choices: [
            { label: 'Fecha e volta depois', consequence: 'Segurança primeiro.', reflection: 'Por quê?' }] }],
          reflectionQuestions: ['O que tu faria diferente?'],
        },
      });
    } else if (prompt.includes('PARTE2_PROJETO')) {
      content = JSON.stringify({
        steps: [
          { title: 'Desenhar o casco do barco', description: 'Desenha o casco em papel milimetrado.', concepts: ['casco', 'escala'], materials: ['papel'], check: 'Desenho com medidas?' },
          { title: 'Cortar e montar o casco', description: 'Corta a madeira balsa e cola as partes.', concepts: ['casco', 'flutuação'], materials: ['madeira balsa'], check: 'Flutua na bacia?' },
          { title: 'Mastro, vela e leme', description: 'Instala mastro, vela de tecido e leme móvel.', concepts: ['vela', 'leme', 'vento'], materials: ['tecido'], check: 'Vela gira sem travar?' },
          { title: 'Testar na água e ajustar', description: 'Testa numa bacia grande e ajusta o lastro.', concepts: ['lastro', 'equilíbrio'], materials: ['bacia'], check: 'Navega sem tombar?' },
        ],
        concepts: ['casco', 'vela', 'leme', 'lastro'],
      });
    } else if (prompt.includes('PARTE2_TRILHA')) {
      content = JSON.stringify({ nodes: [
        { title: 'Fundamentos dos chás', type: 'conhecimento', topic: 'chás', description: 'Tipos de chá e processamento.', estimatedMinutes: 120 },
        { title: 'Degustação guiada de chás', type: 'pratica', topic: 'degustação', description: 'Provar e anotar aromas.', estimatedMinutes: 90 },
        { title: 'Curso de serviço de chá', type: 'curso', topic: 'serviço', description: 'Temperatura, tempo e utensílios.', estimatedMinutes: 180, alternativeGroup: 'formacao' },
        { title: 'Estágio numa casa de chás', type: 'atividade', topic: 'serviço', description: 'Aprender servindo de verdade.', estimatedMinutes: 300, alternativeGroup: 'formacao' },
        { title: 'Carta de chás autoral', type: 'projeto', topic: 'carta de chás', description: 'Montar e defender uma carta.', estimatedMinutes: 240 },
        { title: 'Demonstração final de sommelier', type: 'avaliacao', topic: 'sommelier de chás', description: 'Servir e explicar escolhas.', estimatedMinutes: 60 },
      ] });
    } else if (prompt.includes('PARTE2_FEEDBACK')) {
      content = 'Olhando teus registros: o que tu acha que fez o barco tombar no teste? Que ajuste pequeno tu testaria primeiro, um de cada vez?';
    } else {
      content = 'resposta do provedor de teste';
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
});

let child = null;
async function startServer(port, envExtra) {
  const env = { ...process.env, PORT: String(port), DATA_DIR: dataDir, SESSION_SECRET: 'teste-parte2' };
  delete env.AXIA_API_KEY; delete env.AXIA_MODEL; delete env.AXIA_BASE_URL; delete env.AXIA_PROVIDER; delete env.GOOGLE_CLIENT_ID;
  child = spawn(process.execPath, [SERVER], { env: { ...env, ...envExtra }, stdio: 'pipe' });
  child.stderr.on('data', d => process.stderr.write('[server] ' + d));
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return base; } catch {}
    await sleep(150);
  }
  throw new Error('servidor não subiu');
}
async function stopServer() {
  if (!child) return;
  const c = child; child = null;
  c.kill('SIGTERM');
  await Promise.race([new Promise(r => c.on('exit', r)), sleep(2000).then(() => c.kill('SIGKILL'))]);
}
const req = (base, method, route, body, headers = {}) => fetch(base + route, {
  method, headers: { 'Content-Type': 'application/json', ...headers },
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});

const CONTEUDO_APICULTURA =
  'A colmeia urbana precisa de um local ensolarado, protegido do vento e longe da passagem de pessoas. ' +
  'A rainha é a abelha responsável por pôr os ovos que repõem a população da colmeia. ' +
  'O fumigador produz fumaça fria que acalma as abelhas durante a inspeção dos quadros. ' +
  'As operárias coletam néctar das flores e transformam esse néctar em mel dentro dos favos. ' +
  'A inspeção dos quadros deve ser breve, com movimentos lentos e sem esmagar abelhas entre as peças. ' +
  'Na cidade, a colmeia precisa de água limpa por perto para as abelhas não procurarem a piscina do vizinho.';

(async () => {
  try {
    await new Promise(r => mockAxia.listen(0, '127.0.0.1', r));
    const mockUrl = 'http://127.0.0.1:' + mockAxia.address().port + '/v1';
    const BASE = await startServer(3241, {
      AXIA_API_KEY: 'chave-de-teste', AXIA_MODEL: 'modelo-teste', AXIA_BASE_URL: mockUrl,
      AXIA_RATE_LIMIT_PER_10MIN: '500',
    });
    let r, d;
    r = await fetch(BASE + '/api/health'); d = await r.json();
    check('health: parte 2 + 12 modos + schema v10',
      d.parte2.parte === 2 && d.parte2.modes.length === 12 && d.persistence.schemaVersion === 10);
    r = await fetch(BASE + '/api/parte2');
    check('parte2 exige conta (401 sem login)', r.status === 401);

    r = await req(BASE, 'POST', '/api/auth/register', { name: 'Ju Teste', email: 'ju@exemplo.com', password: 'senha-teste-123' });
    const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    const auth = { Cookie: cookie };
    check('conta criada', r.status === 201);

    /* perfil da Parte 1: jeito de aprender + dificuldade (adaptação) */
    r = await req(BASE, 'PUT', '/api/expansion', {
      expansion: { profile: { learningModes: ['ouvir'], difficulties: ['medo de picada de abelha'], updatedAt: Date.now() } },
    }, auth);
    check('perfil Parte 1 gravado pra adaptação', r.ok);

    /* aula de assunto novo, todos os modos com IA */
    r = await req(BASE, 'POST', '/api/parte2/lessons', {
      source: { kind: 'livre', title: 'Apicultura urbana no terraço', topic: 'apicultura urbana', goal: 'ter uma colmeia segura na cidade' },
      contentText: CONTEUDO_APICULTURA,
      modes: ['leitura-completa', 'leitura-rapida', 'imagens-diagrama', 'visual-interativo', 'narracao',
        'conversa', 'demonstracao-pratica', 'exercicios', 'projeto-orientado', 'mapa-mental', 'flashcards', 'simulacao'],
    }, auth);
    d = await r.json();
    const lessonId = d.lesson && d.lesson.id;
    const modos = d.lesson ? d.lesson.modes : {};
    check('mesma aula gerada nos 12 modos pela IA (provider axia)',
      r.ok && Object.keys(modos).length === 12 && Object.values(modos).every(m => m.provider === 'axia'));
    check('modos têm substância própria (seções, roteiro, cartões, simulação, SVG do servidor)',
      modos['leitura-completa'].content.sections.length > 0 &&
      modos.narracao.content.script.length > 0 &&
      modos.flashcards.content.flashcards.length > 0 &&
      modos.simulacao.content.simulation.decisions.length > 0 &&
      modos['mapa-mental'].content.svg.includes('<svg') &&
      modos['visual-interativo'].content.cards.length > 0 &&
      modos['demonstracao-pratica'].content.steps.length > 0);
    check('gabarito nunca sai no payload (sem answerIndex/acceptedAnswers)',
      !JSON.stringify(d).includes('answerIndex') && !JSON.stringify(d).includes('acceptedAnswers') &&
      modos.exercicios.exercises.length === 2);
    check('aula expõe bubbleContext de curso (guia sem resposta na lata)',
      d.lesson.bubbleContext.mode === 'curso' && d.lesson.bubbleContext.lessonTitle.includes('Apicultura'));

    /* progresso + troca de modo mantém contexto */
    r = await req(BASE, 'PUT', '/api/parte2/lessons/' + lessonId + '/progress',
      { mode: 'leitura-completa', percent: 60, status: 'em-progresso', position: 'secao-2', context: { note: 'parei na rainha' } }, auth);
    d = await r.json();
    check('progresso por modo gravado', r.ok && d.progress.modes['leitura-completa'].percent === 60);
    r = await req(BASE, 'POST', '/api/parte2/lessons/' + lessonId + '/modes/narracao', {}, auth);
    d = await r.json();
    check('trocar de modo mantém progresso/contexto e usa cache (sem regerar)',
      d.lesson.progress.currentMode === 'narracao' &&
      d.lesson.progress.modes['leitura-completa'].percent === 60 &&
      d.lesson.progress.context.note === 'parei na rainha' && d.generated.cached === true);

    /* correção no servidor: errar não revela gabarito; acertar demonstra */
    r = await req(BASE, 'POST', '/api/parte2/lessons/' + lessonId + '/exercises/grade',
      { answers: { 'ex-ia-1': 0, 'ex-ia-2': 'não sei' } }, auth);
    d = await r.json();
    check('correção: erro vira dica sem entregar a resposta',
      r.ok && d.score === 0 && d.passed === false &&
      d.results.every(x => !x.correct) && !JSON.stringify(d).includes('Acalmar as abelhas'));
    r = await req(BASE, 'POST', '/api/parte2/lessons/' + lessonId + '/exercises/grade',
      { answers: [{ id: 'ex-ia-1', answer: 1 }, { id: 'ex-ia-2', answer: 'A rainha põe os ovos que repõem as abelhas da colmeia.' }] }, auth);
    d = await r.json();
    check('correção: acerto demonstra, tentativas/melhor nota no servidor',
      d.score === 100 && d.passed === true &&
      d.progress.modes.exercicios.attempts === 2 && d.progress.modes.exercicios.bestScore === 100);

    /* fontes: material de Meus Estudos + curso pronto */
    r = await req(BASE, 'POST', '/api/studies/materials',
      { title: 'Anotações de apicultura', kind: 'anotacao', extractedText: CONTEUDO_APICULTURA }, auth);
    d = await r.json();
    const materialId = d.item.id;
    r = await req(BASE, 'POST', '/api/parte2/lessons',
      { source: { kind: 'material-estudos', refId: materialId }, mode: 'leitura-rapida' }, auth);
    d = await r.json();
    check('aula a partir de material de Meus Estudos (sem duplicar material)',
      r.ok && d.lesson.source.kind === 'material-estudos' && d.lesson.source.materialId === materialId);
    r = await req(BASE, 'POST', '/api/parte2/lessons',
      { source: { kind: 'curso-pronto', refId: 'programacao-zero', lessonTitle: 'Variáveis sem medo' }, mode: 'conversa' }, auth);
    d = await r.json();
    check('aula de curso pronto resolve título do catálogo do servidor',
      r.ok && d.lesson.source.courseTitle === 'Programação do Zero' && d.lesson.title === 'Variáveis sem medo');
    r = await req(BASE, 'POST', '/api/parte2/lessons', { source: { kind: 'livre', topic: 'x' }, mode: 'modo-inventado' }, auth);
    check('modo inválido é 400 com a lista de modos', r.status === 400);

    /* Aprender Fazendo: barco a vela em miniatura */
    r = await req(BASE, 'POST', '/api/parte2/projects', {
      goal: 'Construir um barco a vela em miniatura que navegue numa bacia',
      area: 'modelismo', materialsAvailable: ['madeira balsa', 'tecido de algodão'],
    }, auth);
    d = await r.json();
    const projectId = d.project.id;
    check('projeto criado com etapas da IA e conceitos',
      r.status === 201 && d.project.provider === 'axia' && d.project.steps.length === 4 &&
      d.project.concepts.includes('lastro') && d.project.bubbleContext.mode === 'projeto');
    const step1 = d.project.steps[0].id;
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/entries',
      { kind: 'execucao', stepId: step1, text: 'Desenhei o casco com 30 cm e marquei a linha da água.', minutes: 40 }, auth);
    check('registro de execução gravado', r.status === 201);
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/entries',
      { kind: 'erro', text: 'O barco tombou pra esquerda no primeiro teste na bacia.' }, auth);
    check('registro de erro gravado (evolução)', r.status === 201 && d !== null);
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/attachments', {
      title: 'Foto do casco montado', stepId: step1, note: 'antes do mastro',
      file: { name: 'casco.txt', mime: 'text/plain', dataUrl: 'data:text/plain;base64,' + Buffer.from('casco de 30cm, madeira balsa').toString('base64') },
    }, auth);
    d = await r.json();
    check('anexo do projeto vira material de Meus Estudos (upload/limites reusados)',
      r.status === 201 && d.attachment.materialId && d.material.fileUrl.includes('/api/studies/materials/') &&
      d.project.entries.some(e => e.kind === 'resultado'));
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/attachments', { materialId }, auth);
    check('anexo reaproveitando material existente', r.status === 201);
    r = await req(BASE, 'PUT', '/api/parte2/projects/' + projectId + '/steps/' + step1, { status: 'feito' }, auth);
    d = await r.json();
    check('etapa concluída atualiza progresso e evolução',
      r.ok && d.project.progressPercent === 25 && d.project.evolution.some(e => e.text.includes('Etapa concluída')));
    providerRequests.length = 0;
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/feedback',
      { question: 'Por que ele tomba?' }, auth);
    d = await r.json();
    check('feedback da AXIA guia com pergunta, sem resposta na lata, e fica registrado',
      r.ok && d.provider === 'axia' && d.entry.kind === 'feedback-axia' &&
      JSON.stringify(providerRequests[0].messages).includes('não faça o projeto pela pessoa'));
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/verify/start', {}, auth);
    d = await r.json();
    check('verificação: perguntas públicas sem critérios/gabarito',
      r.ok && d.verification.questions.length >= 5 && !JSON.stringify(d).includes('criteria'));
    r = await req(BASE, 'POST', '/api/parte2/projects/' + projectId + '/verify', {
      answers: [
        { id: 'ver-1', answer: 'Construí um barco a vela em miniatura pra navegar numa bacia e aprender como casco e vela trabalham juntos.' },
        { id: 'ver-2', answer: 'O maior erro foi o barco tombar; a causa era lastro leve demais e eu corrigi, mudei o peso e testei de novo.' },
        { id: 'ver-3', answer: 'O casco apareceu quando eu desenhei e cortei a madeira; usei o exemplo do desenho pra conferir a flutuação.' },
        { id: 'ver-4', answer: 'A vela apareceu no mastro de tecido; fiz o exemplo de girar a vela conforme o vento da bacia.' },
        { id: 'ver-5', answer: 'O leme apareceu atrás do casco; usei o exemplo de virar o leme pra corrigir a rota do barco.' },
        { id: 'ver-final', answer: 'Faria diferente o lastro desde o começo, porque testar o equilíbrio antes evita tombar depois.' },
      ],
    }, auth);
    d = await r.json();
    check('verificação de compreensão demonstrada no servidor (sem virar certificado)',
      r.ok && d.passed === true && d.score >= 70 && d.verification.status === 'demonstrado');

    /* Trilha: sommelier de chás */
    r = await req(BASE, 'POST', '/api/parte2/trails', {
      goal: 'Virar sommelier de chás', level: 'começando', timeAvailable: '3h por semana', interests: ['cerimônia do chá'],
    }, auth);
    d = await r.json();
    const trailId = d.trail.id;
    check('trilha gerada com nós variados e caminhos alternativos',
      r.status === 201 && d.trail.provider === 'axia' && d.trail.nodes.length === 6 &&
      d.trail.nodes.filter(n => n.alternativeGroup === 'formacao').length === 2 &&
      d.trail.nextNodeId === d.trail.nodes[0].id);
    const node1 = d.trail.nodes[0];
    r = await req(BASE, 'PUT', '/api/parte2/trails/' + trailId + '/nodes/' + node1.id,
      { status: 'concluido', percent: 100 }, auth);
    d = await r.json();
    check('progresso por nó atualiza trilha e próximo passo',
      r.ok && d.trail.progressPercent > 0 && d.trail.nextNodeId !== node1.id);
    const reordered = [...d.trail.nodes].reverse();
    r = await req(BASE, 'PUT', '/api/parte2/trails/' + trailId, { nodes: reordered }, auth);
    d = await r.json();
    check('CRUD trilha: reorganizar nós pela lista enviada',
      r.ok && d.trail.nodes[0].id === reordered[0].id && d.trail.nodes[0].order === 0);
    r = await req(BASE, 'POST', '/api/parte2/trails/' + trailId + '/adapt',
      { reason: 'revisão depois da primeira degustação' }, auth);
    d = await r.json();
    check('adaptação por evolução/perfil/radar registra mudanças (revisão/reforço)',
      r.ok && d.adaptation.changes.length > 0 && d.trail.adaptations.length >= 1);
    const nodeToDelete = d.trail.nodes[d.trail.nodes.length - 1];
    r = await req(BASE, 'DELETE', '/api/parte2/trails/' + trailId + '/nodes/' + nodeToDelete.id, undefined, auth);
    d = await r.json();
    check('CRUD trilha: apagar nó', r.ok && !d.trail.nodes.some(n => n.id === nodeToDelete.id));

    /* sync Android: Bearer, merge sem forjar servidor, tombstone */
    r = await req(BASE, 'POST', '/api/pairing/create', {}, auth); d = await r.json();
    r = await req(BASE, 'POST', '/api/pairing/claim', { code: d.code, deviceName: 'Android teste' }); d = await r.json();
    const bearer = { Authorization: 'Bearer ' + d.deviceToken };
    r = await fetch(BASE + '/api/sync', { headers: bearer }); d = await r.json();
    check('GET /api/sync carrega parte2 pro Android (sem gabarito)',
      Boolean(d.parte2) && d.parte2.lessons.length >= 3 && d.parte2.projects.length === 1 &&
      d.parte2.trails.length === 1 && !JSON.stringify(d.parte2).includes('answerIndex'));
    const forgedLesson = JSON.parse(JSON.stringify(d.parte2.lessons.find(l => l.id === lessonId)));
    forgedLesson.progress.modes.exercicios.bestScore = 0;
    forgedLesson.progress.modes.exercicios.attempts = 0;
    forgedLesson.modes.exercicios.provider = 'axia';
    forgedLesson.updatedAt = Date.now() + 60000;
    r = await req(BASE, 'PUT', '/api/sync', { parte2: { lessons: [forgedLesson] } }, bearer);
    d = await r.json();
    const afterForge = d.parte2.lessons.find(l => l.id === lessonId);
    check('sync não apaga correção do servidor (nota/tentativas preservadas)',
      afterForge.progress.modes.exercicios.bestScore === 100 &&
      afterForge.progress.modes.exercicios.attempts === 2);
    r = await req(BASE, 'PUT', '/api/parte2', {
      parte2: { deleted: [{ collection: 'trails', id: trailId, deletedAt: Date.now() + 1000 }] },
    }, auth);
    d = await r.json();
    check('tombstone apaga trilha no merge', !d.parte2.trails.some(t => t.id === trailId));
    r = await req(BASE, 'PUT', '/api/parte2', {
      parte2: { trails: [{ id: trailId, title: 'Virar sommelier de chás', goal: 'Virar sommelier de chás', nodes: [], updatedAt: Date.now() - 5000 }] },
    }, auth);
    d = await r.json();
    check('sync velho não ressuscita trilha apagada', !d.parte2.trails.some(t => t.id === trailId));

    /* isolamento entre contas */
    r = await req(BASE, 'POST', '/api/auth/register', { name: 'Outra', email: 'outra@exemplo.com', password: 'senha-teste-456' });
    const cookie2 = (r.headers.get('set-cookie') || '').split(';')[0];
    r = await fetch(BASE + '/api/parte2', { headers: { Cookie: cookie2 } }); d = await r.json();
    check('outra conta não vê aulas/projetos/trilhas alheios',
      d.parte2.lessons.length === 0 && d.parte2.projects.length === 0 && d.parte2.trails.length === 0);

    /* reinício sem IA: persiste + fallback honesto em tudo */
    await stopServer();
    const BASE2 = await startServer(3242, {});
    r = await req(BASE2, 'POST', '/api/auth/login', { email: 'ju@exemplo.com', password: 'senha-teste-123' });
    const cookie3 = (r.headers.get('set-cookie') || '').split(';')[0];
    const auth3 = { Cookie: cookie3 };
    r = await fetch(BASE2 + '/api/parte2', { headers: auth3 }); d = await r.json();
    check('parte2 persiste após reinício (migração aditiva v5)',
      d.parte2.lessons.some(l => l.id === lessonId) && d.parte2.projects.some(p => p.id === projectId));
    const dbFile = JSON.parse(fs.readFileSync(path.join(dataDir, 'axjlearn-db.json'), 'utf8'));
    check('banco schema v10 com parte2 por conta e dados antigos preservados',
      dbFile.schemaVersion === 10 && dbFile.users.every(u => u.parte2 && u.expansion && u.studies && u.state));
    check('gabarito guardado só no servidor (existe no banco, não no payload)',
      JSON.stringify(dbFile).includes('answerIndex'));

    r = await req(BASE2, 'POST', '/api/parte2/lessons', {
      source: { kind: 'livre', title: 'Primeira colmeia urbana', topic: 'apicultura urbana' },
      contentText: CONTEUDO_APICULTURA, modes: ['leitura-completa', 'exercicios', 'narracao', 'simulacao', 'flashcards'],
    }, auth3);
    d = await r.json();
    check('sem IA: modos pelo gerador estrutural local, marcados fallback-local',
      r.ok && Object.values(d.lesson.modes).every(m => m.provider === 'fallback-local' && m.limitation.includes('AXIA_API_KEY')) &&
      d.lesson.modes.narracao.content.script.length > 0 &&
      d.lesson.modes.simulacao.content.simulation.decisions.length > 0 &&
      !JSON.stringify(d).includes('answerIndex'));
    const fallbackLessonId = d.lesson.id;
    const fallbackExercises = d.lesson.modes.exercicios.exercises;
    check('sem IA: exercícios corrigíveis gerados do conteúdo, sem gabarito no cliente',
      fallbackExercises.length > 0 && fallbackExercises.every(e => e.options.length >= 3));
    r = await req(BASE2, 'POST', '/api/parte2/lessons/' + fallbackLessonId + '/exercises/grade',
      { answers: Object.fromEntries(fallbackExercises.map(e => [e.id, 0])) }, auth3);
    d = await r.json();
    check('sem IA: correção continua no servidor com dica, sem revelar resposta',
      r.ok && typeof d.score === 'number' && d.results.length === fallbackExercises.length);

    r = await req(BASE2, 'POST', '/api/parte2/projects',
      { goal: 'Construir um barco a vela em miniatura pra presentear' }, auth3);
    d = await r.json();
    check('sem IA: projeto com etapas estruturais marcadas fallback-local',
      r.status === 201 && d.project.provider === 'fallback-local' && d.project.steps.length >= 5 &&
      d.project.limitation.includes('AXIA_API_KEY'));
    const fallbackProjectId = d.project.id;
    r = await req(BASE2, 'POST', '/api/parte2/projects/' + fallbackProjectId + '/feedback', {}, auth3);
    d = await r.json();
    check('sem IA: feedback estrutural guiando com perguntas',
      r.ok && d.provider === 'fallback-local' && d.entry.text.includes('sem resposta na lata'));
    r = await req(BASE2, 'POST', '/api/parte2/trails', { goal: 'Virar sommelier de chás' }, auth3);
    d = await r.json();
    check('sem IA: trilha estrutural com alternativas e jeito do perfil (ouvir)',
      r.status === 201 && d.trail.provider === 'fallback-local' && d.trail.nodes.length >= 7 &&
      d.trail.nodes.some(n => n.alternativeGroup) &&
      d.trail.nodes.some(n => n.description.includes('ouvir')));
    r = await fetch(BASE2 + '/api/state', { headers: auth3 }); d = await r.json();
    check('GET /api/state carrega parte2 sem apagar o resto',
      Boolean(d.parte2) && Boolean(d.expansion) && Boolean(d.studies) && Boolean(d.state));
  } catch (e) {
    console.error(e); falhas++;
  } finally {
    await stopServer();
    mockAxia.close();
  }
  console.log(falhas ? ('\n' + falhas + ' FALHA(S) na Parte 2') : '\nParte 2: tudo verde');
  process.exit(falhas ? 1 : 0);
})();
