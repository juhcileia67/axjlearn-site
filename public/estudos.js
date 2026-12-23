'use strict';
/* AXJLearn — “Já estou estudando” / Modo Imersão — Meus Estudos (site).
   Espaço próprio, mesma conta do Android: formações simultâneas, disciplinas
   e grade, materiais com arquivo real, trabalhos/TCC, planejamento e AXIA
   acadêmica. Em estudo a AXIA guia sem resposta na lata. Sem pagamento.
   Carregado depois de app.js: usa esc/icone/api/modal/toast/go/render dele. */

let estudos = null;
let estudosDashboard = null;
let estudosTab = 'geral';
let estudosFormationId = '';
let estudosSubjectId = '';
let estudosSearch = '';
let estudosArtifact = null;
let estudosPendente = false;

const ESTUDOS_TABS = [
  ['geral', 'Visão geral'], ['formacoes', 'Formações'], ['disciplinas', 'Disciplinas e grade'],
  ['materiais', 'Materiais'], ['trabalhos', 'Trabalhos e TCC'], ['planejamento', 'Planejamento'],
  ['axia', 'AXIA acadêmica'],
];
const ESTUDOS_ACOES = [
  ['interpretar', 'Interpretar material'], ['aula', 'Aula personalizada'], ['resumo', 'Resumo'],
  ['mapa', 'Mapa mental'], ['flashcards', 'Flashcards'], ['diagrama', 'Diagrama'],
  ['questionario', 'Questionário'], ['simulado', 'Simulado'], ['exercicio', 'Exercício guiado'],
  ['revisao', 'Revisão espaçada'], ['debate', 'Debate'], ['trabalho', 'Orientar trabalho'],
  ['fontes', 'Fontes acadêmicas'],
];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const DIAS_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function emptyEstudos() {
  return { formations: [], subjects: [], events: [], grades: [], materials: [], projects: [],
    reviews: [], mastery: [], artifacts: [], goals: [], sessions: [], deleted: [],
    settings: { dailyMinutes: 60, weeklyGoalMinutes: 300, gradeScale: 10, passingGrade: 6, availability: [] },
    limits: null, updatedAt: null };
}
function estudosLocal() {
  try { return { ...emptyEstudos(), ...JSON.parse(localStorage.getItem('axjlearn-estudos') || '{}') }; }
  catch { return emptyEstudos(); }
}
function salvarEstudosLocal() {
  try { localStorage.setItem('axjlearn-estudos', JSON.stringify(estudos)); } catch {}
}
async function carregarEstudos() {
  if (!user) return;
  if (!estudos) estudos = estudosLocal();
  try {
    if (estudosPendente && navigator.onLine !== false) {
      const d = await api('/api/studies', { method: 'PUT', body: JSON.stringify({ studies: estudos }) });
      estudos = { ...emptyEstudos(), ...d.studies };
      estudosPendente = false;
    } else {
      const d = await api('/api/studies');
      estudos = { ...emptyEstudos(), ...d.studies };
    }
    const dash = await api('/api/studies/dashboard').catch(() => null);
    estudosDashboard = dash ? dash.dashboard : null;
  } catch { estudosPendente = true; }
  salvarEstudosLocal();
}
window.addEventListener('online', () => { if (user && estudosPendente) carregarEstudos().then(() => { if (view === 'estudos') render(); }); });

const fmtData = ts => ts ? new Date(ts).toLocaleDateString('pt-BR') : 'sem data';
const fmtDataHora = ts => ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sem data';
const paraInputData = ts => ts ? new Date(ts).toISOString().slice(0, 10) : '';
const paraInputDataHora = ts => {
  if (!ts) return '';
  const d = new Date(ts), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
};
const nomeFormacao = id => { const f = (estudos.formations || []).find(x => x.id === id); return f ? (f.course || f.institution) : ''; };
const nomeDisciplina = id => { const s = (estudos.subjects || []).find(x => x.id === id); return s ? s.name : ''; };
function opcoesFormacao(sel) {
  return '<option value="">Sem formação específica</option>' + estudos.formations.map(f =>
    `<option value="${f.id}" ${f.id === sel ? 'selected' : ''}>${esc(f.course || f.institution)}${f.institution && f.course ? ' · ' + esc(f.institution) : ''}</option>`).join('');
}
function opcoesDisciplina(sel) {
  return '<option value="">Sem disciplina específica</option>' + estudos.subjects.map(s =>
    `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}${nomeFormacao(s.formationId) ? ' · ' + esc(nomeFormacao(s.formationId)) : ''}</option>`).join('');
}
function mediaDisciplina(subjectId) {
  const sub = estudos.subjects.find(s => s.id === subjectId);
  const scale = (sub && sub.grading && sub.grading.scale) || estudos.settings.gradeScale || 10;
  const notas = estudos.grades.filter(g => g.subjectId === subjectId && g.score != null && g.maxScore > 0);
  if (!notas.length) return null;
  const peso = notas.reduce((n, g) => n + (g.weight || 1), 0);
  const media = notas.reduce((n, g) => n + (g.score / g.maxScore) * (g.weight || 1), 0) / peso * scale;
  return { media: Math.round(media * 100) / 100, scale, count: notas.length };
}
async function estudosCriar(colecao, dados) {
  try {
    const d = await api('/api/studies/' + colecao, { method: 'POST', body: JSON.stringify(dados) });
    const lista = estudos[colecao];
    const i = lista.findIndex(x => x.id === d.item.id);
    if (i >= 0) lista[i] = d.item; else lista.push(d.item);
    salvarEstudosLocal();
    carregarEstudos();
    return d.item;
  } catch (err) {
    if (err.status && err.status < 500) throw err;
    const item = { ...dados, id: uid(colecao.slice(0, 4)), createdAt: Date.now(), updatedAt: Date.now() };
    delete item.file;
    estudos[colecao].push(item);
    estudosPendente = true; salvarEstudosLocal();
    toast('Sem conexão com o servidor: guardado neste aparelho e sincroniza quando voltar.');
    return item;
  }
}
async function estudosAtualizar(colecao, id, dados) {
  try {
    const d = await api('/api/studies/' + colecao + '/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(dados) });
    const i = estudos[colecao].findIndex(x => x.id === id);
    if (i >= 0) estudos[colecao][i] = d.item;
    salvarEstudosLocal(); carregarEstudos();
    return d.item;
  } catch (err) {
    if (err.status && err.status < 500) throw err;
    const item = estudos[colecao].find(x => x.id === id);
    if (item) Object.assign(item, dados, { updatedAt: Date.now() });
    estudosPendente = true; salvarEstudosLocal();
    toast('Guardado neste aparelho; sincroniza quando a conexão voltar.');
    return item;
  }
}
function estudosConfirmar(titulo, texto, aoConfirmar) {
  modal(`<h2 style="margin-top:0">${esc(titulo)}</h2><p class="sub">${esc(texto)}</p>
    <div class="acoes"><button class="btn" id="estConfirmar" type="button">Sim, apagar</button>
    <button class="btn secundario" type="button" onclick="closeModal()">Voltar</button></div>`);
  $('#estConfirmar').onclick = async () => { closeModal(); await aoConfirmar(); };
}
async function estudosApagar(colecao, id, rotulo) {
  estudosConfirmar('Apagar ' + rotulo + '?', 'Isso apaga da tua conta no site e no aplicativo. Não tem como desfazer.', async () => {
    estudos[colecao] = estudos[colecao].filter(x => x.id !== id);
    estudos.deleted = [...(estudos.deleted || []), { collection: colecao, id, deletedAt: Date.now() }];
    salvarEstudosLocal(); render();
    try { await api('/api/studies/' + colecao + '/' + encodeURIComponent(id), { method: 'DELETE' }); carregarEstudos(); }
    catch { estudosPendente = true; }
    toast('Apagado.');
  });
}
function estudosModalForm(titulo, camposHtml, aoSalvar, textoBotao) {
  modal(`<h2 style="margin-top:0">${esc(titulo)}</h2>
    <form id="formEstudos" class="estudos-form">${camposHtml}
      <div id="estudosErro"></div>
      <div class="acoes"><button class="btn grande" type="submit">${esc(textoBotao || 'Guardar')}</button>
      <button class="btn secundario grande" type="button" onclick="closeModal()">Cancelar</button></div>
    </form>`);
  $('#formEstudos').onsubmit = async e => {
    e.preventDefault();
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Guardando…';
    try { await aoSalvar(new FormData(e.target)); closeModal(); render(); }
    catch (err) {
      btn.disabled = false; btn.textContent = textoBotao || 'Guardar';
      $('#estudosErro').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`;
    }
  };
}
const campo = (rotulo, html, dica) => `<label class="estudos-campo"><span>${esc(rotulo)}</span>${html}${dica ? `<small>${esc(dica)}</small>` : ''}</label>`;
const textoCampo = (nome, valor, ph, extra) => `<input name="${nome}" type="text" value="${esc(valor || '')}" placeholder="${esc(ph || '')}" ${extra || ''}>`;
function parseHorarios(texto) {
  const mapa = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6, 'sáb': 6 };
  return String(texto || '').split(/\n+/).map(linha => {
    const m = linha.trim().match(/^(\S+)\s+(\d{1,2}:\d{2})\s*[-–aà]+\s*(\d{1,2}:\d{2})\s*(.*)$/i);
    if (!m) return null;
    const dia = mapa[m[1].toLowerCase().slice(0, 3)];
    if (dia === undefined) return null;
    return { weekday: dia, start: m[2], end: m[3], room: m[4] || '' };
  }).filter(Boolean);
}
const horariosTexto = lista => (lista || []).map(h => DIAS_CURTO[h.weekday] + ' ' + h.start + '-' + h.end + (h.room ? ' ' + h.room : '')).join('\n');
const listaTexto = v => (v || []).join('\n');
const textoLista = v => String(v || '').split(/\n+/).map(x => x.trim()).filter(Boolean);

function abrirFormacao(item) {
  item = item || {};
  estudosModalForm(item.id ? 'Editar formação' : 'Nova formação', `
    <div class="estudos-grid2">
      ${campo('Instituição', textoCampo('institution', item.institution, 'Ex.: universidade, escola, instituto…'))}
      ${campo('Curso / formação', textoCampo('course', item.course, 'Ex.: Direito, ensino médio, técnico…', 'required'))}
      ${campo('Nível / tipo', textoCampo('level', item.level, 'Ex.: graduação, médio, técnico, pós, livre…'))}
      ${campo('Semestre / período', textoCampo('period', item.period, 'Ex.: 3º semestre, 2º ano, módulo 4…'))}
      ${campo('Ano', textoCampo('year', item.year, 'Ex.: 2026'))}
      ${campo('Turno', textoCampo('shift', item.shift, 'Ex.: noite, manhã, integral, EAD…'))}
    </div>
    ${campo('Metas nesta formação (uma por linha)', `<textarea name="goals" rows="3" placeholder="Ex.: passar em todas as disciplinas do semestre">${esc(listaTexto(item.goals))}</textarea>`)}
    ${campo('Anotações', `<textarea name="notes" rows="2">${esc(item.notes || '')}</textarea>`)}
    <label class="estudos-check"><input type="checkbox" name="archived" ${item.archived ? 'checked' : ''}> Formação concluída/arquivada</label>`,
  async fd => {
    const dados = { institution: fd.get('institution'), course: fd.get('course'), level: fd.get('level'),
      period: fd.get('period'), year: fd.get('year'), shift: fd.get('shift'),
      goals: textoLista(fd.get('goals')), notes: fd.get('notes'), archived: fd.get('archived') === 'on' };
    if (item.id) await estudosAtualizar('formations', item.id, dados);
    else await estudosCriar('formations', dados);
    toast('Formação guardada.');
  });
}
function abrirDisciplina(item, formationId) {
  item = item || {};
  estudosModalForm(item.id ? 'Editar disciplina' : 'Nova disciplina', `
    <div class="estudos-grid2">
      ${campo('Formação', `<select name="formationId">${opcoesFormacao(item.formationId || formationId || estudosFormationId)}</select>`)}
      ${campo('Disciplina', textoCampo('name', item.name, 'Ex.: Direito Civil, Cálculo I, Biologia…', 'required'))}
      ${campo('Professor(a)', textoCampo('teacher', item.teacher, 'Nome de quem dá a aula'))}
      ${campo('Código / turma', textoCampo('code', item.code, 'Ex.: DIR301 · turma B'))}
      ${campo('Sala / local', textoCampo('room', item.room, 'Ex.: bloco B, sala 204 / online'))}
      ${campo('Média pra passar', `<input name="passing" type="number" step="0.1" min="0" value="${item.grading ? item.grading.passing : estudos.settings.passingGrade}">`)}
    </div>
    ${campo('Grade de horários (uma linha por aula)', `<textarea name="schedule" rows="3" placeholder="seg 19:00-21:00 Sala B2&#10;qua 19:00-20:40">${esc(horariosTexto(item.schedule))}</textarea>`, 'Formato: dia hora-início-hora-fim local. Dias: dom seg ter qua qui sex sáb.')}
    ${campo('Metas na disciplina (uma por linha)', `<textarea name="goals" rows="2">${esc(listaTexto(item.goals))}</textarea>`)}
    ${campo('Anotações', `<textarea name="notes" rows="2">${esc(item.notes || '')}</textarea>`)}`,
  async fd => {
    const dados = { formationId: fd.get('formationId'), name: fd.get('name'), teacher: fd.get('teacher'),
      code: fd.get('code'), room: fd.get('room'), schedule: parseHorarios(fd.get('schedule')),
      goals: textoLista(fd.get('goals')), notes: fd.get('notes'),
      grading: { scale: estudos.settings.gradeScale || 10, passing: Number(fd.get('passing')) || 6 } };
    if (item.id) await estudosAtualizar('subjects', item.id, dados);
    else await estudosCriar('subjects', dados);
    toast('Disciplina guardada.');
  });
}
function abrirEvento(item, subjectId) {
  item = item || {};
  const tipos = ['prova', 'trabalho', 'atividade', 'aula', 'prazo', 'apresentação', 'entrega', 'outro'];
  estudosModalForm(item.id ? 'Editar compromisso' : 'Novo compromisso', `
    <div class="estudos-grid2">
      ${campo('Tipo', `<select name="type">${tipos.map(t => `<option ${item.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${campo('Título', textoCampo('title', item.title, 'Ex.: Prova 1, entrega do relatório…', 'required'))}
      ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(item.subjectId || subjectId || estudosSubjectId)}</select>`)}
      ${campo('Data e hora / prazo', `<input name="dueAt" type="datetime-local" value="${paraInputDataHora(item.dueAt)}" required>`)}
      ${campo('Prioridade', `<select name="priority">${['baixa', 'media', 'alta', 'urgente'].map(p => `<option value="${p}" ${item.priority === p ? 'selected' : ''}>${p === 'media' ? 'média' : p}</option>`).join('')}</select>`)}
      ${campo('Status', `<select name="status">${[['pendente', 'pendente'], ['fazendo', 'fazendo'], ['feito', 'feito'], ['entregue', 'entregue']].map(([v, r]) => `<option value="${v}" ${item.status === v ? 'selected' : ''}>${r}</option>`).join('')}</select>`)}
      ${campo('Peso (se valer nota)', `<input name="weight" type="number" step="0.1" min="0" value="${item.weight == null ? '' : item.weight}">`)}
      ${campo('Lembrar antes (horas)', `<input name="reminderHours" type="number" min="0" max="720" value="${Math.round((item.reminderMinutes || 1440) / 60)}">`)}
    </div>
    ${campo('Descrição / o que cai / instruções', `<textarea name="description" rows="4">${esc(item.description || '')}</textarea>`)}`,
  async fd => {
    const sub = estudos.subjects.find(s => s.id === fd.get('subjectId'));
    const dados = { type: fd.get('type'), title: fd.get('title'), subjectId: fd.get('subjectId'),
      formationId: sub ? sub.formationId : '', dueAt: fd.get('dueAt') ? new Date(fd.get('dueAt')).getTime() : null,
      priority: fd.get('priority'), status: fd.get('status'),
      weight: fd.get('weight') === '' ? null : Number(fd.get('weight')),
      reminderMinutes: (Number(fd.get('reminderHours')) || 24) * 60, description: fd.get('description') };
    if (item.id) await estudosAtualizar('events', item.id, dados);
    else await estudosCriar('events', dados);
    toast('Compromisso guardado. Ele entra no calendário e nos lembretes.');
  });
}
function abrirNota(item, subjectId) {
  item = item || {};
  estudosModalForm(item.id ? 'Editar nota' : 'Lançar nota', `
    <div class="estudos-grid2">
      ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(item.subjectId || subjectId || estudosSubjectId)}</select>`)}
      ${campo('Avaliação', textoCampo('title', item.title, 'Ex.: Prova 1, trabalho em grupo…'))}
      ${campo('Nota', `<input name="score" type="number" step="0.01" min="0" value="${item.score == null ? '' : item.score}" required>`)}
      ${campo('Nota máxima', `<input name="maxScore" type="number" step="0.01" min="0.01" value="${item.maxScore || estudos.settings.gradeScale || 10}">`)}
      ${campo('Peso', `<input name="weight" type="number" step="0.1" min="0" value="${item.weight == null ? 1 : item.weight}">`)}
      ${campo('Data', `<input name="date" type="date" value="${paraInputData(item.date)}">`)}
    </div>
    ${campo('Anotações', `<textarea name="notes" rows="2" placeholder="Ex.: errei a questão de…">${esc(item.notes || '')}</textarea>`)}`,
  async fd => {
    const sub = estudos.subjects.find(s => s.id === fd.get('subjectId'));
    const dados = { subjectId: fd.get('subjectId'), formationId: sub ? sub.formationId : '',
      title: fd.get('title') || 'Avaliação', score: Number(fd.get('score')),
      maxScore: Number(fd.get('maxScore')) || 10, weight: Number(fd.get('weight')) || 1,
      date: fd.get('date') ? new Date(fd.get('date') + 'T12:00:00').getTime() : Date.now(), notes: fd.get('notes') };
    if (item.id) await estudosAtualizar('grades', item.id, dados);
    else await estudosCriar('grades', dados);
    toast('Nota lançada. A média e o radar atualizam sozinhos.');
  });
}

function lerArquivoEstudos(file) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve({ name: file.name, mime: file.type, size: file.size, dataUrl: leitor.result });
    leitor.onerror = () => reject(new Error('Não consegui ler esse arquivo.'));
    leitor.readAsDataURL(file);
  });
}
function abrirMaterial(item, subjectId) {
  item = item || {};
  const tipos = ['foto de livro', 'foto do quadro', 'foto do caderno', 'PDF / apostila', 'slides',
    'documento', 'trabalho', 'gravação de aula', 'vídeo / link', 'exercícios', 'avaliação anterior',
    'livro digital', 'material do professor', 'anotação', 'outro'];
  const limiteMb = estudos.limits ? Math.round(estudos.limits.maxFileBytes / 1048576) : 10;
  estudosModalForm(item.id ? 'Editar material' : 'Adicionar material', `
    <div class="estudos-grid2">
      ${campo('Tipo de material', `<select name="kind">${tipos.map(t => `<option ${item.kind === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`, 'Exemplos — se o teu é outro, escolhe “outro” e descreve no título.')}
      ${campo('Título', textoCampo('title', item.title, 'Ex.: Apostila unidade 2, foto do quadro…'))}
      ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(item.subjectId || subjectId || estudosSubjectId)}</select>`)}
      ${campo('Fonte / autor', textoCampo('source', item.source, 'Ex.: professor, biblioteca, site…'))}
    </div>
    ${campo('Arquivo (foto, PDF, slides, documento, áudio…)', `<input name="arquivo" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,.json,.docx,.pptx,.xlsx,.mp3,.m4a,.wav,.ogg,.mp4,.webm,image/*">`,
      'Até ' + limiteMb + ' MB por arquivo, guardado na tua conta. Maior que isso: guarda o link abaixo e os metadados.')}
    <label class="estudos-check"><input type="checkbox" name="authorized" ${item.authorized ? 'checked' : ''}>
      Se for gravação de aula: tenho autorização do professor/instituição pra guardar</label>
    ${campo('Link (vídeo, livro digital, página…)', `<input name="url" type="url" value="${esc(item.url || '')}" placeholder="https://…">`)}
    ${campo('Texto do material (cola aqui se quiser)', `<textarea name="extractedText" rows="5" placeholder="Cola o texto, tua transcrição ou descrição da foto. É com esse texto que a AXIA monta resumo, flashcards e questões sem precisar de IA ligada.">${esc(item.extractedText || '')}</textarea>`)}
    <div class="estudos-grid2">
      ${campo('Etiquetas (separadas por vírgula)', textoCampo('tags', (item.tags || []).join(', '), 'Ex.: unidade 2, prova, revisão'))}
      ${campo('Descrição', textoCampo('description', item.description, 'Pra que serve esse material'))}
    </div>`,
  async fd => {
    const sub = estudos.subjects.find(s => s.id === fd.get('subjectId'));
    const arquivo = fd.get('arquivo');
    const dados = { kind: fd.get('kind'), title: fd.get('title'), subjectId: fd.get('subjectId'),
      formationId: sub ? sub.formationId : '', source: fd.get('source'), url: fd.get('url'),
      extractedText: fd.get('extractedText'), description: fd.get('description'),
      tags: String(fd.get('tags') || '').split(',').map(x => x.trim()).filter(Boolean),
      authorized: fd.get('authorized') === 'on' };
    if (arquivo && arquivo.size) {
      if (arquivo.size > limiteMb * 1048576) {
        throw new Error('Arquivo de ' + (arquivo.size / 1048576).toFixed(1) + ' MB passa do limite de ' + limiteMb +
          ' MB aqui. Guarda o link dele no campo de link, ou manda uma versão menor (foto mais leve, PDF comprimido).');
      }
      dados.file = await lerArquivoEstudos(arquivo);
      if (!dados.title) dados.title = arquivo.name;
    }
    if (!dados.title && !dados.url) throw new Error('Dá um título, manda um arquivo ou cola um link.');
    if (item.id) await estudosAtualizar('materials', item.id, dados);
    else await estudosCriar('materials', dados);
    toast('Material guardado na tua biblioteca.');
  });
}
function abrirProjeto(item, subjectId) {
  item = item || {};
  const tipos = ['trabalho', 'projeto', 'TCC', 'relatório', 'seminário', 'artigo', 'outro'];
  estudosModalForm(item.id ? 'Editar trabalho/projeto' : 'Novo trabalho/projeto', `
    <div class="estudos-grid2">
      ${campo('Tipo', `<select name="type">${tipos.map(t => `<option ${item.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${campo('Título', textoCampo('title', item.title, 'Ex.: TCC — tema, relatório de estágio…', 'required'))}
      ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(item.subjectId || subjectId || estudosSubjectId)}</select>`)}
      ${campo('Prazo', `<input name="deadline" type="datetime-local" value="${paraInputDataHora(item.deadline)}">`)}
      ${campo('Status', `<select name="status">${[['planejando', 'planejando'], ['fazendo', 'fazendo'], ['revisando', 'revisando'], ['entregue', 'entregue'], ['concluido', 'concluído']].map(([v, r]) => `<option value="${v}" ${item.status === v ? 'selected' : ''}>${r}</option>`).join('')}</select>`)}
    </div>
    ${campo('Enunciado completo (cola aqui)', `<textarea name="brief" rows="5" placeholder="Cola o enunciado do professor: tema, formato, normas, o que precisa ter…">${esc(item.brief || '')}</textarea>`)}
    ${campo('Estrutura / etapas (uma por linha)', `<textarea name="structure" rows="4" placeholder="Introdução&#10;Referencial teórico&#10;Metodologia&#10;Conclusão">${esc((item.structure || []).map(x => x.title).join('\n'))}</textarea>`)}
    ${campo('Fontes que tu já abriu (uma por linha: título | link)', `<textarea name="sources" rows="3" placeholder="Nome do artigo/livro | https://…">${esc((item.sources || []).map(x => x.title + (x.url ? ' | ' + x.url : '')).join('\n'))}</textarea>`,
      'Só fontes reais que tu abriu. A AXIA não inventa citação.')}
    ${campo('Rascunho teu (pra AXIA revisar contigo)', `<textarea name="draft" rows="5" placeholder="Cola teu texto aqui. A AXIA orienta e revisa — não escreve por ti.">${esc(item.draft || '')}</textarea>`)}`,
  async fd => {
    const sub = estudos.subjects.find(s => s.id === fd.get('subjectId'));
    const estruturaAntiga = item.structure || [];
    const dados = { type: fd.get('type'), title: fd.get('title'), subjectId: fd.get('subjectId'),
      formationId: sub ? sub.formationId : '',
      deadline: fd.get('deadline') ? new Date(fd.get('deadline')).getTime() : null,
      status: fd.get('status'), brief: fd.get('brief'), draft: fd.get('draft'),
      structure: textoLista(fd.get('structure')).map(t => {
        const antiga = estruturaAntiga.find(x => x.title === t);
        return antiga || { title: t, notes: '', done: false };
      }),
      sources: textoLista(fd.get('sources')).map(linha => {
        const [titulo, url] = linha.split('|').map(x => (x || '').trim());
        return { title: titulo, url: url || '', accessedAt: Date.now() };
      }) };
    if (item.id) await estudosAtualizar('projects', item.id, dados);
    else await estudosCriar('projects', dados);
    toast('Trabalho guardado. A AXIA orienta sem fazer por ti.');
  });
}
function abrirMeta(item) {
  item = item || {};
  estudosModalForm(item.id ? 'Editar meta' : 'Nova meta', `
    ${campo('Meta', textoCampo('title', item.title, 'Ex.: estudar 30 min por dia, fechar a unidade 2…', 'required'))}
    <div class="estudos-grid2">
      ${campo('Período', `<select name="scope">${['diaria', 'semanal', 'mensal', 'semestre'].map(s => `<option ${item.scope === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`)}
      ${campo('Minutos alvo', `<input name="targetMinutes" type="number" min="0" value="${item.targetMinutes || 0}">`)}
      ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(item.subjectId)}</select>`)}
      ${campo('Até quando', `<input name="dueAt" type="date" value="${paraInputData(item.dueAt)}">`)}
    </div>
    <label class="estudos-check"><input type="checkbox" name="done" ${item.done ? 'checked' : ''}> Meta cumprida</label>`,
  async fd => {
    const dados = { title: fd.get('title'), scope: fd.get('scope'), subjectId: fd.get('subjectId'),
      targetMinutes: Number(fd.get('targetMinutes')) || 0,
      dueAt: fd.get('dueAt') ? new Date(fd.get('dueAt') + 'T12:00:00').getTime() : null,
      done: fd.get('done') === 'on' };
    if (item.id) await estudosAtualizar('goals', item.id, dados);
    else await estudosCriar('goals', dados);
    toast('Meta guardada.');
  });
}

/* ---------- pedaços de tela ---------- */
function estudosCabeca() {
  const ind = estudosDashboard ? estudosDashboard.indicators : null;
  return `<header class="pagina-cabeca estudos-cabeca">
    <span class="eyebrow"><i></i> Já estou estudando · Modo Imersão</span>
    <h1>Meus <em>Estudos</em></h1>
    <p>Tua formação de verdade — instituição, disciplinas, materiais, provas, trabalhos e prazos — com a AXIA como professora particular do lado. Sincroniza com o aplicativo na mesma conta.</p>
    ${estudosPendente ? '<div class="aviso info">Algumas coisas estão guardadas só neste aparelho por enquanto e sincronizam quando a conexão com o servidor voltar.</div>' : ''}
    ${ind ? `<div class="stats estudos-stats">
      <div class="stat"><strong>${ind.formations}</strong><span>formações</span></div>
      <div class="stat"><strong>${ind.subjects}</strong><span>disciplinas</span></div>
      <div class="stat"><strong>${ind.upcoming7d}</strong><span>prazos em 7 dias</span></div>
      <div class="stat"><strong>${ind.reviewsDue}</strong><span>revisões pra hoje</span></div>
      <div class="stat"><strong>${ind.minutesToday}/${ind.dailyGoalMinutes}</strong><span>minutos hoje</span></div>
    </div>` : ''}
    <div class="acoes">
      <button class="btn" data-est-novo="formacao">${icone('mais')} Nova formação</button>
      <button class="btn secundario" data-est-novo="disciplina">Nova disciplina</button>
      <button class="btn secundario" data-est-novo="material">${icone('clipe')} Adicionar material</button>
      <button class="btn secundario" data-est-novo="evento">${icone('relogio')} Novo prazo/prova</button>
    </div>
    <nav class="estudos-tabs" aria-label="Partes de Meus Estudos">
      ${ESTUDOS_TABS.map(([id, rotulo]) => `<button type="button" data-est-tab="${id}" class="${estudosTab === id ? 'ativo' : ''}" aria-pressed="${estudosTab === id}">${rotulo}</button>`).join('')}
    </nav>
  </header>`;
}
function eventoLinha(e) {
  const vencido = e.dueAt && e.dueAt < Date.now() && !['feito', 'entregue'].includes(e.status);
  return `<div class="estudos-linha ${vencido ? 'vencido' : ''}">
    <span class="estudos-linha-icone">${icone(e.type === 'prova' ? 'nota' : e.type === 'trabalho' ? 'pasta' : 'relogio')}</span>
    <span class="estudos-linha-texto"><b>${esc(e.title)}</b>
    <small>${esc(e.type)}${nomeDisciplina(e.subjectId) ? ' · ' + esc(nomeDisciplina(e.subjectId)) : ''} · ${fmtDataHora(e.dueAt)}${vencido ? ' · vencido' : ''} · ${esc(e.status)}</small></span>
    <button type="button" class="btn secundario pequeno" data-est-editar-evento="${e.id}">Editar</button>
  </div>`;
}
function artefatoHtml(a) {
  if (!a) return '';
  const c = a.content || {};
  return `<article class="cartao estudos-artefato">
    <div class="cartao-topo"><span class="area">${esc(a.kind)}</span>
    <span class="selo">${a.provider === 'axia' ? 'AXIA' : 'organização local'}</span></div>
    <h3>${esc(a.title)}</h3>
    ${a.limitation ? `<div class="aviso info">${esc(a.limitation)}</div>` : ''}
    ${c.text ? `<p style="color:var(--tinta)">${formatarTexto(c.text)}</p>` : ''}
    ${(c.items || []).length ? `<ul class="estudos-lista">${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
    ${(c.flashcards || []).length ? `<div class="estudos-flashcards">${c.flashcards.map(f =>
      `<details class="estudos-flashcard"><summary>${esc(f.front)}</summary><p>${esc(f.back)}</p></details>`).join('')}</div>` : ''}
    ${(c.questions || []).length ? `<ol class="estudos-questoes">${c.questions.map(q =>
      `<li><p>${esc(q.prompt)}</p>${(q.options || []).length ? `<ul>${q.options.map(o => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
       ${q.hint ? `<details><summary>Dica (tenta antes)</summary><p>${esc(q.hint)}</p></details>` : ''}</li>`).join('')}</ol>` : ''}
    ${(c.nodes || []).length ? `<div class="estudos-mapa">${c.svg ? `<div class="estudos-svg">${c.svg}</div>` : ''}
      <ul class="estudos-lista">${c.nodes.map(n => `<li><b>${esc(n.label)}</b>${(n.children || []).length ? `<ul>${n.children.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></div>` : ''}
    ${(c.links || []).length ? `<div class="acoes">${c.links.map(l =>
      `<a class="btn secundario" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ${icone('seta')}</a>`).join('')}</div>` : ''}
    ${window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
      contexto: 'estudos',
      titulo: a.title,
      texto: [a.kind, a.title, c.text || '', (c.items || []).join('. ')].join(' '),
      labels: (c.nodes || []).map(n => n.label).filter(Boolean),
      passos: (c.items || []).length ? c.items
        : (c.flashcards || []).length ? c.flashcards.map(f => f.front + ' — ' + f.back)
        : (c.nodes || []).length ? c.nodes.map(n => [n.label, (n.children || []).join(', ')].filter(Boolean).join(' — '))
        : (c.questions || []).map(q => q.prompt),
    }) : ''}
    <div class="acoes">
      <button class="btn secundario" data-est-ouvir-artefato>${icone('som')} Ouvir</button>
      <button class="btn secundario" data-est-conversar-artefato>${icone('faisca')} Continuar com a AXIA</button>
    </div>
  </article>`;
}

function estudosGeral() {
  const d = estudosDashboard;
  if (!estudos.formations.length && !estudos.subjects.length) {
    return vazioHtml('livro', 'Conta pra gente onde tu já estuda',
      'Faculdade, escola, curso técnico, pós, curso livre — pode ser mais de um ao mesmo tempo. Cadastra a formação e as disciplinas que a AXIA passa a acompanhar provas, materiais, trabalhos e prazos contigo.',
      '<button class="btn grande" data-est-novo="formacao">Cadastrar minha formação</button>');
  }
  const lembretes = d ? d.reminders : [];
  const prioridades = d ? d.priorities : [];
  const radar = d ? d.perSubject : [];
  const calendario = d ? d.calendar.slice(0, 12) : [];
  return `
  ${lembretes.length ? `<section class="secao" style="margin-top:8px">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Lembretes</span><h2>Precisa da tua atenção</h2></div></div>
    <div class="estudos-linhas">${lembretes.slice(0, 8).map(r =>
      `<div class="estudos-linha ${r.overdue ? 'vencido' : ''}"><span class="estudos-linha-icone">${icone(r.kind === 'revisao' ? 'sincronizar' : 'relogio')}</span>
       <span class="estudos-linha-texto"><b>${esc(r.message)}</b><small>${fmtDataHora(r.dueAt)}</small></span></div>`).join('')}</div>
  </section>` : ''}
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Prioridades</span><h2>O que vem primeiro</h2></div>
    <button class="link-seta" data-est-tab="planejamento">Planejamento ${icone('seta')}</button></div>
    ${prioridades.length ? `<div class="estudos-linhas">${prioridades.slice(0, 8).map(p =>
      `<div class="estudos-linha"><span class="estudos-linha-icone">${icone('alvo')}</span>
       <span class="estudos-linha-texto"><b>${esc(p.title)}</b>
       <small>${esc(p.type)}${p.subjectName ? ' · ' + esc(p.subjectName) : ''} · ${fmtDataHora(p.dueAt)} · ${esc(p.reason)}</small></span></div>`).join('')}</div>`
      : '<p class="sub">Nenhum prazo cadastrado. Adiciona provas e entregas pra AXIA organizar contigo.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Radar de dificuldades e evolução</span><h2>Por disciplina</h2></div></div>
    ${radar.length ? `<div class="grade">${radar.map(p => `<article class="cartao">
      <div class="cartao-topo"><span class="area">${esc(nomeFormacao(p.formationId) || 'Disciplina')}</span>
      <span class="selo">dificuldade ${esc(p.difficultyLevel)}</span></div>
      <h3>${esc(p.name)}</h3>
      <p>${p.average ? 'Média ' + p.average.average + ' de ' + p.scale + ' (' + p.average.count + ' nota(s))' : 'Sem notas lançadas ainda'}
      · ${p.mastery.mastered} dominado(s), ${p.mastery.reviewTopics} pra revisar, ${p.mastery.weak} não compreendido(s)</p>
      <div class="barra-progresso" role="img" aria-label="Dificuldade ${esc(p.difficultyLevel)}"><i style="width:${Math.min(100, p.difficulty * 10)}%"></i></div>
      ${p.evolution.length > 1 ? `<p class="sub">Evolução da média: ${p.evolution.map(e => e.averageSoFar).join(' → ')}</p>` : ''}
      <div class="acoes"><button class="btn secundario" data-est-disciplina="${p.subjectId}">Abrir disciplina</button>
      <button class="btn secundario" data-est-axia-disciplina="${p.subjectId}">${icone('faisca')} Estudar com a AXIA</button></div>
    </article>`).join('')}</div>` : '<p class="sub">Cadastra disciplinas pra ver média, dificuldade e evolução aqui.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Calendário acadêmico</span><h2>Próximos dias</h2></div></div>
    ${calendario.length ? `<div class="estudos-linhas">${calendario.map(c =>
      `<div class="estudos-linha"><span class="estudos-linha-icone">${icone(c.kind === 'aula' ? 'livro' : c.kind === 'sessao' ? 'alvo' : 'relogio')}</span>
       <span class="estudos-linha-texto"><b>${esc(c.title)}</b>
       <small>${esc(c.type)} · ${fmtDataHora(c.at)}${c.room ? ' · ' + esc(c.room) : ''}${c.status ? ' · ' + esc(c.status) : ''}</small></span></div>`).join('')}</div>`
      : '<p class="sub">Nada nos próximos 30 dias ainda. Grade de horários, provas e sessões de estudo aparecem aqui.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Metas</span><h2>Diárias, semanais e do semestre</h2></div>
    <button class="btn secundario" data-est-novo="meta">${icone('mais')} Nova meta</button></div>
    ${estudos.goals.length ? `<div class="estudos-linhas">${estudos.goals.map(g =>
      `<div class="estudos-linha"><span class="estudos-linha-icone">${icone(g.done ? 'check' : 'alvo')}</span>
       <span class="estudos-linha-texto"><b>${esc(g.title)}</b>
       <small>${esc(g.scope)}${g.targetMinutes ? ' · ' + g.targetMinutes + ' min' : ''}${g.dueAt ? ' · até ' + fmtData(g.dueAt) : ''}${g.done ? ' · cumprida' : ''}</small></span>
       <button type="button" class="btn secundario pequeno" data-est-editar-meta="${g.id}">Editar</button>
       <button type="button" class="btn secundario pequeno" data-est-apagar="goals:${g.id}:${esc(g.title)}">Apagar</button></div>`).join('')}</div>`
      : '<p class="sub">Nenhuma meta ainda. Uma pequenininha já ajuda: “20 minutos de revisão por dia”.</p>'}
  </section>`;
}
function estudosFormacoes() {
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Formações simultâneas</span><h2>Onde tu estuda</h2></div>
    <button class="btn" data-est-novo="formacao">${icone('mais')} Nova formação</button></div>
    ${estudos.formations.length ? `<div class="grade">${estudos.formations.map(f => {
      const subs = estudos.subjects.filter(s => s.formationId === f.id);
      const evs = estudos.events.filter(e => e.formationId === f.id && e.dueAt && e.dueAt >= Date.now() && e.status !== 'feito');
      return `<article class="cartao ${acento(f.course || f.institution)}">
        <div class="cartao-topo"><span class="area">${esc(f.level || 'Formação')}</span>${f.archived ? '<span class="selo">arquivada</span>' : '<span class="selo">em andamento</span>'}</div>
        <h3>${esc(f.course || f.institution)}</h3>
        <p>${esc([f.institution, f.period, f.year, f.shift].filter(Boolean).join(' · '))}</p>
        <p>${subs.length} disciplina(s) · ${evs.length} prazo(s) chegando</p>
        ${(f.goals || []).length ? `<ul class="estudos-lista">${f.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}
        <div class="acoes">
          <button class="btn secundario" data-est-nova-disciplina="${f.id}">Nova disciplina</button>
          <button class="btn secundario" data-est-editar-formacao="${f.id}">Editar</button>
          <button class="btn secundario" data-est-apagar="formations:${f.id}:${esc(f.course || f.institution)}">Apagar</button>
        </div></article>`;
    }).join('')}</div>`
    : vazioHtml('livro', 'Nenhuma formação ainda', 'Cadastra onde tu já estuda — pode ser mais de uma ao mesmo tempo.', '<button class="btn" data-est-novo="formacao">Cadastrar formação</button>')}
  </section>`;
}
function estudosDisciplinas() {
  const grade = DIAS.map((dia, wd) => {
    const aulas = [];
    for (const s of estudos.subjects) for (const h of s.schedule || []) if (h.weekday === wd) aulas.push({ s, h });
    return { dia, aulas: aulas.sort((a, b) => a.h.start.localeCompare(b.h.start)) };
  }).filter(x => x.aulas.length);
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Grade da semana</span><h2>Teus horários</h2></div>
    <button class="btn" data-est-novo="disciplina">${icone('mais')} Nova disciplina</button></div>
    ${grade.length ? `<div class="estudos-grade">${grade.map(g => `<article class="cartao">
      <h3 style="text-transform:capitalize">${g.dia}</h3>
      ${g.aulas.map(({ s, h }) => `<p><b>${esc(h.start)}–${esc(h.end)}</b> · ${esc(s.name)}${h.room || s.room ? ' · ' + esc(h.room || s.room) : ''}</p>`).join('')}
    </article>`).join('')}</div>` : '<p class="sub">Sem horários na grade ainda. Edita uma disciplina e coloca os dias/horas das aulas.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Disciplinas</span><h2>Todas as tuas matérias</h2></div></div>
    ${estudos.subjects.length ? `<div class="grade">${estudos.subjects.map(s => {
      const media = mediaDisciplina(s.id);
      const topicos = estudos.mastery.filter(m => m.subjectId === s.id);
      const proximos = estudos.events.filter(e => e.subjectId === s.id && e.dueAt >= Date.now() && e.status !== 'feito')
        .sort((a, b) => a.dueAt - b.dueAt).slice(0, 3);
      const notas = estudos.grades.filter(g => g.subjectId === s.id).sort((a, b) => (b.date || 0) - (a.date || 0));
      return `<article class="cartao ${acento(s.name)}" id="disciplina-${s.id}">
        <div class="cartao-topo"><span class="area">${esc(nomeFormacao(s.formationId) || 'Disciplina')}</span>
        ${media ? `<span class="selo">média ${media.media}/${media.scale}</span>` : ''}</div>
        <h3>${esc(s.name)}</h3>
        <p>${esc([s.teacher && 'Prof. ' + s.teacher, s.code, s.room].filter(Boolean).join(' · '))}</p>
        ${(s.schedule || []).length ? `<p>${s.schedule.map(h => DIAS_CURTO[h.weekday] + ' ' + h.start + '–' + h.end).join(' · ')}</p>` : ''}
        ${notas.length ? `<p class="sub">Notas: ${notas.map(n => esc(n.title) + ' ' + n.score + '/' + n.maxScore).join(' · ')}</p>` : ''}
        ${proximos.length ? `<div class="estudos-linhas">${proximos.map(eventoLinha).join('')}</div>` : ''}
        ${topicos.length ? `<div class="estudos-topicos">${topicos.map(t =>
          `<span class="estudos-topico ${esc(t.status)}">${esc(t.topic)} · ${t.status === 'dominado' ? 'dominado' : t.status === 'nao-compreendeu' ? 'não compreendeu' : 'revisar'}</span>`).join('')}</div>` : ''}
        <form class="estudos-topico-form" data-est-topico-form="${s.id}">
          <input name="topic" type="text" placeholder="Tópico: ex.: prescrição, derivadas…" aria-label="Novo tópico de ${esc(s.name)}">
          <select name="status" aria-label="Como está esse tópico">
            <option value="revisar">preciso revisar</option>
            <option value="nao-compreendeu">não compreendi</option>
            <option value="em-progresso">em progresso</option>
            <option value="dominado">já domino</option>
          </select>
          <button class="btn secundario pequeno" type="submit">Marcar</button>
        </form>
        <div class="acoes">
          <button class="btn secundario" data-est-novo-evento="${s.id}">Prova/prazo</button>
          <button class="btn secundario" data-est-nova-nota="${s.id}">Lançar nota</button>
          <button class="btn secundario" data-est-novo-material="${s.id}">Material</button>
          <button class="btn secundario" data-est-axia-disciplina="${s.id}">${icone('faisca')} AXIA</button>
          <button class="btn secundario" data-est-editar-disciplina="${s.id}">Editar</button>
          <button class="btn secundario" data-est-apagar="subjects:${s.id}:${esc(s.name)}">Apagar</button>
        </div></article>`;
    }).join('')}</div>`
    : vazioHtml('livro', 'Nenhuma disciplina ainda', 'Cadastra as matérias da tua formação, com professor e horários.', '<button class="btn" data-est-novo="disciplina">Nova disciplina</button>')}
  </section>`;
}
function estudosMateriais() {
  const q = estudosSearch.toLowerCase();
  const lista = estudos.materials.filter(m =>
    (!estudosSubjectId || m.subjectId === estudosSubjectId) &&
    (!q || [m.title, m.kind, m.description, m.source, (m.tags || []).join(' '), m.extractedText || '']
      .join(' ').toLowerCase().includes(q)));
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Biblioteca pessoal</span><h2>Teus materiais</h2></div>
    <button class="btn" data-est-novo="material">${icone('clipe')} Adicionar material</button></div>
    <p class="sub">Foto de livro/quadro/caderno, PDF, apostila, slides, documento, gravação autorizada, vídeo/link, exercícios, avaliações anteriores, livro digital, material do professor — o que tu tiver. ${estudos.limits ? esc(estudos.limits.note) : ''}</p>
    <div class="estudos-filtros">
      <input class="busca" id="estudosBuscaMaterial" type="search" placeholder="Buscar nos materiais (título, etiqueta, texto…)" value="${esc(estudosSearch)}" aria-label="Buscar material">
      <select id="estudosFiltroDisciplina" aria-label="Filtrar por disciplina">${opcoesDisciplina(estudosSubjectId)}</select>
    </div>
    ${lista.length ? `<div class="grade">${lista.map(m => `<article class="cartao">
      <div class="cartao-topo"><span class="area">${esc(m.kind)}</span>
      <span class="selo">${m.file && m.file.stored ? 'arquivo guardado' : m.url ? 'link' : m.extractedText ? 'texto guardado' : 'metadados'}</span></div>
      <h3>${esc(m.title)}</h3>
      <p>${esc([nomeDisciplina(m.subjectId), m.source, m.description].filter(Boolean).join(' · '))}</p>
      ${(m.tags || []).length ? `<p class="sub">${m.tags.map(t => '#' + esc(t)).join(' ')}</p>` : ''}
      ${m.file && m.file.stored && /^image\//.test(m.file.mime || '') ? `<img class="estudos-material-img" src="/api/studies/materials/${m.id}/file" alt="${esc(m.title)}" loading="lazy">` : ''}
      ${m.limitation ? `<div class="aviso info">${esc(m.limitation)}</div>` : ''}
      ${m.extractedText ? `<details class="estudos-texto"><summary>Texto guardado (${m.extractedText.length} caracteres)</summary><p>${esc(m.extractedText.slice(0, 4000))}</p></details>` : ''}
      ${window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
        contexto: 'estudos-material',
        titulo: m.title,
        texto: [nomeDisciplina(m.subjectId), m.title, m.description || '', (m.tags || []).join(' '), (m.extractedText || '').slice(0, 1200)].filter(Boolean).join(' '),
        labels: m.tags || [],
        passos: m.extractedText ? window.AXJ_ILUSTRADAS.extrairPassos(m.extractedText.slice(0, 2000)) : [],
      }, m.extractedText ? undefined : ['exemplo', 'desenhos']) : ''}
      <div class="acoes">
        ${m.file && m.file.stored ? `<a class="btn secundario" href="/api/studies/materials/${m.id}/file" target="_blank" rel="noopener">Abrir arquivo</a>` : ''}
        ${m.url ? `<a class="btn secundario" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Abrir link</a>` : ''}
        <button class="btn secundario" data-est-axia-material="${m.id}:resumo">Resumo</button>
        <button class="btn secundario" data-est-axia-material="${m.id}:flashcards">Flashcards</button>
        <button class="btn secundario" data-est-axia-material="${m.id}:questionario">Questões</button>
        ${m.extractedText ? `<button class="btn secundario" data-est-ouvir-material="${m.id}">${icone('som')} Ouvir</button>` : ''}
        <button class="btn secundario" data-est-editar-material="${m.id}">Editar</button>
        <button class="btn secundario" data-est-apagar="materials:${m.id}:${esc(m.title)}">Apagar</button>
      </div></article>`).join('')}</div>`
    : vazioHtml('pasta', 'Nenhum material aqui ainda', 'Manda foto do quadro, PDF da apostila, slides do professor — a AXIA transforma em aula, resumo, flashcards e questões.', '<button class="btn" data-est-novo="material">Adicionar material</button>')}
  </section>`;
}
function estudosTrabalhos() {
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Trabalhos, projetos e TCC</span><h2>Com orientação, sem fazer por ti</h2></div>
    <button class="btn" data-est-novo="projeto">${icone('mais')} Novo trabalho</button></div>
    <div class="aviso info">A AXIA interpreta o enunciado, organiza, estrutura e revisa contigo — mas não escreve o trabalho pela pessoa. Fontes são links de busca acadêmica pra tu abrir e conferir; citação inventada, nunca.</div>
    ${estudos.projects.length ? `<div class="grade">${estudos.projects.map(p => `<article class="cartao">
      <div class="cartao-topo"><span class="area">${esc(p.type)}${nomeDisciplina(p.subjectId) ? ' · ' + esc(nomeDisciplina(p.subjectId)) : ''}</span>
      <span class="selo">${esc(p.status)}</span></div>
      <h3>${esc(p.title)}</h3>
      ${p.deadline ? `<p>Prazo: ${fmtDataHora(p.deadline)}</p>` : ''}
      ${p.brief ? `<details class="estudos-texto"><summary>Enunciado</summary><p>${esc(p.brief.slice(0, 3000))}</p></details>` : ''}
      ${(p.structure || []).length ? `<div class="estudos-estrutura">${p.structure.map((etapa, i) =>
        `<label class="estudos-check"><input type="checkbox" data-est-etapa="${p.id}:${i}" ${etapa.done ? 'checked' : ''}> <span>${esc(etapa.title)}</span></label>`).join('')}</div>` : ''}
      ${(p.sources || []).length ? `<p class="sub">Fontes guardadas:</p><ul class="estudos-lista">${p.sources.map(f =>
        `<li>${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.title || f.url)}</a>` : esc(f.title)}</li>`).join('')}</ul>` : ''}
      <div class="acoes">
        <button class="btn" data-est-axia-projeto="${p.id}">${icone('faisca')} Orientar com a AXIA</button>
        <button class="btn secundario" data-est-fontes-projeto="${p.id}">Buscar fontes</button>
        <button class="btn secundario" data-est-editar-projeto="${p.id}">Editar</button>
        <button class="btn secundario" data-est-apagar="projects:${p.id}:${esc(p.title)}">Apagar</button>
      </div></article>`).join('')}</div>`
    : vazioHtml('pasta', 'Nenhum trabalho ainda', 'Cadastra o trabalho/TCC com o enunciado que a AXIA te ajuda a organizar e revisar.', '<button class="btn" data-est-novo="projeto">Novo trabalho</button>')}
  </section>`;
}

function estudosPlanejamento() {
  const d = estudosDashboard;
  const cfg = estudos.settings;
  const sessoes = [...estudos.sessions].sort((a, b) => (a.startAt || 0) - (b.startAt || 0))
    .filter(x => x.startAt >= Date.now() - 86400000).slice(0, 30);
  const revisoes = estudos.reviews.filter(r => r.status === 'pendente').sort((a, b) => a.dueAt - b.dueAt);
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Planejamento</span><h2>Cronograma que se reorganiza</h2></div></div>
    <form id="formEstudosConfig" class="cartao estudos-config">
      <h3>Tua disponibilidade e metas</h3>
      <div class="estudos-grid2">
        ${campo('Minutos de estudo por dia', `<input name="dailyMinutes" type="number" min="5" max="720" value="${cfg.dailyMinutes}">`)}
        ${campo('Meta de minutos por semana', `<input name="weeklyGoalMinutes" type="number" min="0" max="10080" value="${cfg.weeklyGoalMinutes}">`)}
        ${campo('Escala de notas', `<input name="gradeScale" type="number" step="0.5" min="1" value="${cfg.gradeScale}">`)}
        ${campo('Média pra passar (geral)', `<input name="passingGrade" type="number" step="0.1" min="0" value="${cfg.passingGrade}">`)}
      </div>
      ${campo('Horários livres pra estudar (uma linha por janela)', `<textarea name="availability" rows="3" placeholder="seg 19:00-21:00&#10;qua 19:00-21:00&#10;sab 09:00-11:00">${esc(horariosTexto(cfg.availability))}</textarea>`,
        'Sem preencher, o cronograma usa 19:00–21:00 como padrão editável.')}
      <div class="acoes">
        <button class="btn secundario" type="submit">Guardar disponibilidade</button>
        <button class="btn" type="button" id="estudosGerarCronograma">${icone('sincronizar')} Montar / reorganizar cronograma</button>
      </div>
      <p class="sub">O cronograma olha prazos, provas, revisões espaçadas, tópicos não compreendidos e médias baixas — e encaixa nas tuas janelas livres, sem passar dos minutos por dia.</p>
    </form>
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Sessões de estudo</span><h2>Próximas sessões</h2></div></div>
    ${sessoes.length ? `<div class="estudos-linhas">${sessoes.map(x =>
      `<div class="estudos-linha"><span class="estudos-linha-icone">${icone(x.status === 'feita' ? 'check' : 'alvo')}</span>
       <span class="estudos-linha-texto"><b>${esc(x.title)}</b>
       <small>${fmtDataHora(x.startAt)} · ${x.minutes} min${nomeDisciplina(x.subjectId) ? ' · ' + esc(nomeDisciplina(x.subjectId)) : ''}${x.rationale ? ' · ' + esc(x.rationale) : ''}</small></span>
       ${x.status !== 'feita' ? `<button type="button" class="btn secundario pequeno" data-est-sessao-feita="${x.id}">Já fiz</button>` : '<span class="selo">feita</span>'}
       <button type="button" class="btn secundario pequeno" data-est-apagar="sessions:${x.id}:${esc(x.title)}">Apagar</button></div>`).join('')}</div>`
      : '<p class="sub">Nenhuma sessão planejada. Toca em “Montar cronograma” aqui em cima.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Revisão espaçada</span><h2>Pra não esquecer</h2></div></div>
    ${revisoes.length ? `<div class="estudos-linhas">${revisoes.slice(0, 20).map(r =>
      `<div class="estudos-linha ${r.dueAt <= Date.now() ? '' : ''}"><span class="estudos-linha-icone">${icone('sincronizar')}</span>
       <span class="estudos-linha-texto"><b>${esc(r.topic)}</b>
       <small>${nomeDisciplina(r.subjectId) ? esc(nomeDisciplina(r.subjectId)) + ' · ' : ''}revisar ${r.dueAt <= Date.now() ? 'hoje' : fmtData(r.dueAt)} · intervalo ${r.intervalDays} dia(s)</small></span>
       <span class="estudos-revisao-botoes">
         <button type="button" class="btn secundario pequeno" data-est-revisao="${r.id}:lembrei">Lembrei</button>
         <button type="button" class="btn secundario pequeno" data-est-revisao="${r.id}:quase">Quase</button>
         <button type="button" class="btn secundario pequeno" data-est-revisao="${r.id}:esqueci">Esqueci</button>
       </span></div>`).join('')}</div>`
      : '<p class="sub">Nenhuma revisão agendada. Pede “Revisão espaçada” pra AXIA a partir de um material, ou marca tópicos pra revisar nas disciplinas.</p>'}
  </section>
  <section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Calculadora de médias</span><h2>Quanto preciso tirar?</h2></div></div>
    <form id="formCalculadora" class="cartao estudos-config">
      <div class="estudos-grid2">
        ${campo('Disciplina', `<select name="subjectId">${opcoesDisciplina(estudosSubjectId)}</select>`)}
        ${campo('Média que tu quer', `<input name="target" type="number" step="0.1" min="0" value="${cfg.passingGrade}">`)}
        ${campo('Peso que ainda falta', `<input name="remainingWeight" type="number" step="0.1" min="0" placeholder="Ex.: 2 (duas provas de peso 1)">`)}
      </div>
      <div class="acoes"><button class="btn" type="submit">Calcular</button></div>
      <div id="calculadoraResultado"></div>
    </form>
  </section>
  ${d ? `<section class="secao">
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Calendário acadêmico</span><h2>Próximos 30 dias</h2></div></div>
    <div class="estudos-linhas">${d.calendar.slice(0, 30).map(c =>
      `<div class="estudos-linha"><span class="estudos-linha-icone">${icone(c.kind === 'aula' ? 'livro' : c.kind === 'sessao' ? 'alvo' : 'relogio')}</span>
       <span class="estudos-linha-texto"><b>${esc(c.title)}</b><small>${esc(c.type)} · ${fmtDataHora(c.at)}${c.room ? ' · ' + esc(c.room) : ''}</small></span></div>`).join('')
      || '<p class="sub">Nada no calendário ainda.</p>'}</div>
  </section>` : ''}`;
}
function estudosAxia() {
  return `<section>
    <div class="secao-cabeca"><div><span class="eyebrow"><i></i> AXIA acadêmica</span><h2>Estuda com a professora do lado</h2></div></div>
    <div class="aviso info">${axiaLigada
      ? 'AXIA ligada: ela interpreta teus materiais (inclusive foto) e monta aula, resumo, mapa, flashcards, diagrama, questões, simulado, revisão e debate no teu contexto. Em exercício/avaliação/trabalho ela guia sem dar resposta pronta.'
      : 'AXIA completa ainda não ligada no servidor: o que sai aqui é organização/extração local do teu material (marcado como tal), sem fingir interpretação. Com a chave no servidor, ela interpreta de verdade.'}</div>
    <form id="formEstudosAxia" class="cartao estudos-config">
      <div class="estudos-grid2">
        ${campo('Disciplina', `<select name="subjectId" id="axiaSubject">${opcoesDisciplina(estudosSubjectId)}</select>`)}
        ${campo('Material', `<select name="materialId" id="axiaMaterial"><option value="">Sem material específico</option>${estudos.materials.map(m =>
          `<option value="${m.id}">${esc(m.title)}${nomeDisciplina(m.subjectId) ? ' · ' + esc(nomeDisciplina(m.subjectId)) : ''}</option>`).join('')}</select>`)}
        ${campo('Trabalho/projeto', `<select name="projectId" id="axiaProject"><option value="">Sem trabalho específico</option>${estudos.projects.map(p =>
          `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select>`)}
      </div>
      ${campo('O que tu quer / tema / dúvida', `<textarea name="prompt" id="axiaPrompt" rows="3" placeholder="Ex.: me ajuda a entender prescrição; monta um simulado da unidade 2; orienta meu TCC…"></textarea>`)}
      <div class="estudos-acoes-axia" role="group" aria-label="O que pedir pra AXIA">
        ${ESTUDOS_ACOES.map(([id, rotulo]) => `<button type="button" class="btn secundario" data-est-axia-acao="${id}">${rotulo}</button>`).join('')}
      </div>
      <div id="estudosAxiaEstado"></div>
    </form>
    <div id="estudosArtefato" style="margin-top:18px">${artefatoHtml(estudosArtifact)}</div>
    ${estudos.artifacts.length ? `<section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Guardados</span><h2>Teus materiais de estudo gerados</h2></div></div>
      <div class="estudos-linhas">${estudos.artifacts.slice(0, 20).map(a =>
        `<div class="estudos-linha"><span class="estudos-linha-icone">${icone('faisca')}</span>
         <span class="estudos-linha-texto"><b>${esc(a.title)}</b>
         <small>${esc(a.kind)} · ${fmtData(a.createdAt)} · ${a.provider === 'axia' ? 'AXIA' : 'organização local'}</small></span>
         <button type="button" class="btn secundario pequeno" data-est-abrir-artefato="${a.id}">Abrir</button>
         <button type="button" class="btn secundario pequeno" data-est-apagar="artifacts:${a.id}:${esc(a.title)}">Apagar</button></div>`).join('')}</div>
    </section>` : ''}
  </section>`;
}
async function pedirAxiaEstudos(action, extras) {
  const subjectId = ($('#axiaSubject') && $('#axiaSubject').value) || estudosSubjectId || '';
  const materialId = ($('#axiaMaterial') && $('#axiaMaterial').value) || '';
  const projectId = ($('#axiaProject') && $('#axiaProject').value) || '';
  const prompt = ($('#axiaPrompt') && $('#axiaPrompt').value.trim()) || '';
  const estado = $('#estudosAxiaEstado');
  if (estado) estado.innerHTML = '<div class="aviso info">A AXIA está preparando… leva alguns segundos.</div>';
  try {
    const d = await api('/api/studies/axia', { method: 'POST', body: JSON.stringify({
      action, subjectId, materialId, projectId, prompt, ...(extras || {}) }) });
    estudosArtifact = d.artifact;
    if (d.artifact && !estudos.artifacts.some(a => a.id === d.artifact.id)) estudos.artifacts.unshift(d.artifact);
    salvarEstudosLocal();
    if (estado) estado.innerHTML = d.limitation ? `<div class="aviso info">${esc(d.limitation)}</div>` : '';
    const caixa = $('#estudosArtefato');
    if (caixa) { caixa.innerHTML = artefatoHtml(estudosArtifact); bindEstudosArtefato(); caixa.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    carregarEstudos();
  } catch (err) {
    if (estado) estado.innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`;
    else toast(err.message);
  }
}
function bindEstudosArtefato() {
  const ouvir = document.querySelector('[data-est-ouvir-artefato]');
  if (ouvir) ouvir.onclick = () => {
    const c = estudosArtifact && estudosArtifact.content || {};
    ouvirTexto([estudosArtifact.title, c.text, ...(c.items || []),
      ...(c.flashcards || []).map(f => f.front + ' ' + f.back)].filter(Boolean).join('. '));
  };
  const conversar = document.querySelector('[data-est-conversar-artefato]');
  if (conversar) conversar.onclick = () => {
    const sub = estudos.subjects.find(s => s.id === (estudosArtifact && estudosArtifact.subjectId));
    abrirBolha({ modo: 'estudo', tela: 'estudos', disciplina: sub ? sub.name : '',
      material: estudosArtifact ? estudosArtifact.title : '' });
  };
}
function bindEstudos() {
  if (!estudos) estudos = estudosLocal();
  $$('[data-est-tab]').forEach(b => b.onclick = () => { estudosTab = b.dataset.estTab; render(); });
  $$('[data-est-novo]').forEach(b => b.onclick = () => {
    const tipo = b.dataset.estNovo;
    if (tipo === 'formacao') abrirFormacao();
    else if (tipo === 'disciplina') abrirDisciplina();
    else if (tipo === 'material') abrirMaterial();
    else if (tipo === 'evento') abrirEvento();
    else if (tipo === 'projeto') abrirProjeto();
    else if (tipo === 'meta') abrirMeta();
  });
  $$('[data-est-nova-disciplina]').forEach(b => b.onclick = () => abrirDisciplina(null, b.dataset.estNovaDisciplina));
  $$('[data-est-editar-formacao]').forEach(b => b.onclick = () => abrirFormacao(estudos.formations.find(x => x.id === b.dataset.estEditarFormacao)));
  $$('[data-est-editar-disciplina]').forEach(b => b.onclick = () => abrirDisciplina(estudos.subjects.find(x => x.id === b.dataset.estEditarDisciplina)));
  $$('[data-est-editar-evento]').forEach(b => b.onclick = () => abrirEvento(estudos.events.find(x => x.id === b.dataset.estEditarEvento)));
  $$('[data-est-editar-material]').forEach(b => b.onclick = () => abrirMaterial(estudos.materials.find(x => x.id === b.dataset.estEditarMaterial)));
  $$('[data-est-editar-projeto]').forEach(b => b.onclick = () => abrirProjeto(estudos.projects.find(x => x.id === b.dataset.estEditarProjeto)));
  $$('[data-est-editar-meta]').forEach(b => b.onclick = () => abrirMeta(estudos.goals.find(x => x.id === b.dataset.estEditarMeta)));
  $$('[data-est-novo-evento]').forEach(b => b.onclick = () => abrirEvento(null, b.dataset.estNovoEvento));
  $$('[data-est-nova-nota]').forEach(b => b.onclick = () => abrirNota(null, b.dataset.estNovaNota));
  $$('[data-est-novo-material]').forEach(b => b.onclick = () => abrirMaterial(null, b.dataset.estNovoMaterial));
  $$('[data-est-apagar]').forEach(b => b.onclick = () => {
    const [colecao, id, ...rotulo] = b.dataset.estApagar.split(':');
    estudosApagar(colecao, id, rotulo.join(':') || 'este item');
  });
  $$('[data-est-disciplina]').forEach(b => b.onclick = () => { estudosTab = 'disciplinas'; render(); });
  $$('[data-est-axia-disciplina]').forEach(b => b.onclick = () => {
    estudosSubjectId = b.dataset.estAxiaDisciplina; estudosTab = 'axia'; render();
  });
  $$('[data-est-axia-material]').forEach(b => b.onclick = () => {
    const [materialId, action] = b.dataset.estAxiaMaterial.split(':');
    const material = estudos.materials.find(m => m.id === materialId);
    estudosSubjectId = material ? material.subjectId : estudosSubjectId;
    estudosTab = 'axia'; render();
    const sel = $('#axiaMaterial'); if (sel) sel.value = materialId;
    pedirAxiaEstudos(action, { materialId, subjectId: estudosSubjectId });
  });
  $$('[data-est-axia-projeto]').forEach(b => b.onclick = () => {
    estudosTab = 'axia'; render();
    const sel = $('#axiaProject'); if (sel) sel.value = b.dataset.estAxiaProjeto;
    pedirAxiaEstudos('trabalho', { projectId: b.dataset.estAxiaProjeto });
  });
  $$('[data-est-fontes-projeto]').forEach(b => b.onclick = () => {
    const p = estudos.projects.find(x => x.id === b.dataset.estFontesProjeto);
    estudosTab = 'axia'; render();
    const sel = $('#axiaProject'); if (sel) sel.value = b.dataset.estFontesProjeto;
    const prompt = $('#axiaPrompt'); if (prompt && p) prompt.value = p.title;
    pedirAxiaEstudos('fontes', { projectId: b.dataset.estFontesProjeto, prompt: p ? p.title : '' });
  });
  $$('[data-est-ouvir-material]').forEach(b => b.onclick = () => {
    const m = estudos.materials.find(x => x.id === b.dataset.estOuvirMaterial);
    ouvirTexto(m ? m.title + '. ' + (m.extractedText || '') : '');
  });
  $$('[data-est-etapa]').forEach(ch => ch.onchange = async () => {
    const [projectId, idx] = ch.dataset.estEtapa.split(':');
    const p = estudos.projects.find(x => x.id === projectId);
    if (!p) return;
    p.structure[+idx].done = ch.checked;
    await estudosAtualizar('projects', p.id, { structure: p.structure }).catch(err => toast(err.message));
  });
  $$('[data-est-topico-form]').forEach(form => form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const topic = String(fd.get('topic') || '').trim();
    if (!topic) return;
    try {
      const d = await api('/api/studies/mastery/mark', { method: 'POST', body: JSON.stringify({
        subjectId: form.dataset.estTopicoForm, topic, status: fd.get('status') }) });
      const i = estudos.mastery.findIndex(m => m.id === d.item.id);
      if (i >= 0) estudos.mastery[i] = d.item; else estudos.mastery.push(d.item);
      salvarEstudosLocal(); render(); toast('Tópico marcado. Isso alimenta o radar e o cronograma.');
    } catch (err) { toast(err.message); }
  });
  const busca = $('#estudosBuscaMaterial');
  if (busca) busca.addEventListener('input', () => {
    estudosSearch = busca.value;
    const pos = busca.selectionStart;
    render();
    const nova = $('#estudosBuscaMaterial');
    if (nova) { nova.focus(); nova.setSelectionRange(pos, pos); }
  });
  const filtro = $('#estudosFiltroDisciplina');
  if (filtro) filtro.onchange = () => { estudosSubjectId = filtro.value; render(); };
  const cfgForm = $('#formEstudosConfig');
  const salvarConfig = async () => {
    const fd = new FormData(cfgForm);
    const settings = { dailyMinutes: Number(fd.get('dailyMinutes')) || 60,
      weeklyGoalMinutes: Number(fd.get('weeklyGoalMinutes')) || 300,
      gradeScale: Number(fd.get('gradeScale')) || 10,
      passingGrade: Number(fd.get('passingGrade')) || 6,
      availability: parseHorarios(fd.get('availability')) };
    try {
      const d = await api('/api/studies/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
      estudos.settings = d.settings; salvarEstudosLocal(); toast('Disponibilidade guardada.');
    } catch (err) { toast(err.message); throw err; }
  };
  if (cfgForm) cfgForm.onsubmit = async e => { e.preventDefault(); await salvarConfig().catch(() => {}); };
  const gerar = $('#estudosGerarCronograma');
  if (gerar) gerar.onclick = async () => {
    gerar.disabled = true; gerar.textContent = 'Montando…';
    try {
      if (cfgForm) await salvarConfig();
      const d = await api('/api/studies/plan', { method: 'POST', body: JSON.stringify({ horizonDays: 14 }) });
      await carregarEstudos();
      toast(d.plan.note);
      render();
    } catch (err) { toast(err.message); gerar.disabled = false; }
  };
  $$('[data-est-sessao-feita]').forEach(b => b.onclick = async () => {
    await estudosAtualizar('sessions', b.dataset.estSessaoFeita, { status: 'feita' }).catch(err => toast(err.message));
    await carregarEstudos(); render(); toast('Sessão feita. Evolução registrada.');
  });
  $$('[data-est-revisao]').forEach(b => b.onclick = async () => {
    const [id, result] = b.dataset.estRevisao.split(':');
    try {
      const d = await api('/api/studies/reviews/' + encodeURIComponent(id) + '/result',
        { method: 'POST', body: JSON.stringify({ result }) });
      const i = estudos.reviews.findIndex(r => r.id === id);
      if (i >= 0) estudos.reviews[i] = d.item;
      salvarEstudosLocal(); render();
      toast('Próxima revisão: ' + fmtData(d.nextDueAt) + '.');
    } catch (err) { toast(err.message); }
  });
  const calc = $('#formCalculadora');
  if (calc) calc.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(calc);
    const subjectId = fd.get('subjectId');
    const sub = estudos.subjects.find(s => s.id === subjectId);
    const scale = (sub && sub.grading && sub.grading.scale) || estudos.settings.gradeScale || 10;
    try {
      const d = await api('/api/studies/grades/calculate', { method: 'POST', body: JSON.stringify({
        scale, target: Number(fd.get('target')),
        remainingWeight: fd.get('remainingWeight') === '' ? null : Number(fd.get('remainingWeight')),
        grades: estudos.grades.filter(g => g.subjectId === subjectId),
      }) });
      const c = d.calculation;
      $('#calculadoraResultado').innerHTML = `<div class="aviso ${c.feasible === false ? 'erro' : 'ok'}">
        ${c.current ? 'Média atual: <strong>' + c.current.average + ' de ' + c.scale + '</strong> (' + c.current.count + ' nota(s)). ' : 'Sem notas lançadas nesta disciplina ainda. '}
        ${esc(c.note)}</div>`;
    } catch (err) { toast(err.message); }
  };
  $$('[data-est-axia-acao]').forEach(b => b.onclick = () => pedirAxiaEstudos(b.dataset.estAxiaAcao));
  $$('[data-est-abrir-artefato]').forEach(b => b.onclick = () => {
    estudosArtifact = estudos.artifacts.find(a => a.id === b.dataset.estAbrirArtefato) || null;
    const caixa = $('#estudosArtefato');
    if (caixa) { caixa.innerHTML = artefatoHtml(estudosArtifact); bindEstudosArtefato(); caixa.scrollIntoView({ behavior: 'smooth' }); }
  });
  bindEstudosArtefato();
}

views.estudos = function () {
  if (!estudos) estudos = estudosLocal();
  const corpo = estudosTab === 'formacoes' ? estudosFormacoes()
    : estudosTab === 'disciplinas' ? estudosDisciplinas()
    : estudosTab === 'materiais' ? estudosMateriais()
    : estudosTab === 'trabalhos' ? estudosTrabalhos()
    : estudosTab === 'planejamento' ? estudosPlanejamento()
    : estudosTab === 'axia' ? estudosAxia()
    : estudosGeral();
  return estudosCabeca() + corpo + footer();
};
