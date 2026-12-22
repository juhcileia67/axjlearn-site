'use strict';
const C = window.AXJ_CATALOG;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user = null, axiaLigada = false, view = 'inicio';
const fromApp = new URLSearchParams(location.search).get('from') === 'app';
if (fromApp) view = 'conectar';
let googleClientId = null, googleConfigChecked = false, googleScriptPromise = null, googleInitialized = false;
let state = loadLocal();
let chatMsgs = [];

function emptyState(){ return { profile:{}, progress:{}, saved:[], notes:[], projects:[], achievements:[], communityPosts:[], updatedAt:null }; }
function loadLocal(){ try { return { ...emptyState(), ...JSON.parse(localStorage.getItem('axjlearn-state') || '{}') }; } catch { return emptyState(); } }
async function saveState(){
  localStorage.setItem('axjlearn-state', JSON.stringify(state));
  if (user) { try { await fetch('/api/state', { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ state }) }); } catch {} }
}
async function api(path, opts){
  const r = await fetch(path, { headers:{'Content-Type':'application/json'}, ...opts });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.erro || 'Algo deu errado. Tenta de novo.');
  return data;
}
const doneCount = () => Object.values(state.progress).filter(v => v === 'done').length;
const xp = () => doneCount() * 50 + state.saved.length * 5;

function modal(html, variante){
  if (!String(html || '').trim()) { closeModal(); return; }
  const fundo = $('#modalFundo'), caixa = $('#modalCaixa');
  fundo.classList.toggle('login-fundo', variante === 'login');
  caixa.classList.toggle('login-flutuante', variante === 'login');
  caixa.setAttribute('aria-label', variante === 'login' ? 'Entrar ou criar conta no AXJLearn' : 'Janela do AXJLearn');
  caixa.innerHTML = html;
  fundo.hidden = false;
  document.body.classList.add('modal-aberto');
}
function closeModal(){
  const fundo = $('#modalFundo'), caixa = $('#modalCaixa');
  fundo.hidden = true;
  fundo.classList.remove('login-fundo');
  caixa.classList.remove('login-flutuante');
  caixa.removeAttribute('aria-label');
  caixa.innerHTML = '';
  document.body.classList.remove('modal-aberto');
}
let toastTimer = null;
function toast(msg){
  const el = $('#toast');
  const texto = String(msg || '').trim();
  if (!el || !texto) { if (el) { el.hidden = true; el.textContent = ''; } return; }
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; el.textContent = ''; }, 3600);
}
$('#modalFundo').addEventListener('click', e => { if (e.target.id === 'modalFundo') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modalFundo').hidden) closeModal(); });

/* ---------- telas ---------- */
function courseCard(c){
  const done = state.progress['curso:'+c.id] === 'done';
  const saved = state.saved.includes('curso:'+c.id);
  return `<article class="cartao"><span class="area">${esc(c.area)}</span><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p>
  <div class="rodape"><span>${c.lessons} aulas · ${esc(c.level)}</span><span class="selo">GRÁTIS</span></div>
  <div class="acoes"><button class="btn" data-course="${c.id}">${done ? 'Revisar curso' : 'Começar grátis'}</button>
  <button class="btn secundario" data-save="curso:${c.id}">${saved ? 'Salvo ✓' : 'Salvar'}</button></div></article>`;
}
function guideCard(g){
  const done = state.progress['guia:'+g.id] === 'done';
  return `<article class="cartao"><span class="area">${esc(g.area)}</span><h3>${esc(g.title)}</h3>
  <p>${g.steps.length} passos · uns ${g.minutes} min${done ? ' · <strong>já fiz ✓</strong>' : ''}</p>
  <div class="acoes"><button class="btn" data-guide="${g.id}">Me ensina</button></div></article>`;
}

const views = {
  apresentacao(){
    return `<section class="hero apresentacao-hero"><div>
      <span class="selo">Cursos livres · tudo gratuito · sem pagamento</span>
      <h1>Aprende qualquer coisa, do teu jeito.</h1>
      <p>O <strong>AXJLearn</strong> é a tua escola livre fora da instituição: a <strong>AXIA</strong>, tua professora particular, entende teu ritmo e monta o curso pra ti — lendo, ouvindo, assistindo, praticando ou conversando. Travou? Ela explica de outro jeito, sem vergonha nenhuma.</p>
      <div class="acoes apresentacao-acoes">
        <button class="btn btn-grande" data-conta="register">Criar conta grátis</button>
        <div id="googleArea" class="google-area"><p class="sub">Carregando Entrar com Google…</p></div>
        <button class="btn secundario btn-grande" data-conta="login">Já tenho conta</button>
      </div>
      <p class="sub apresentacao-nota">Conta gratuita pra guardar teu progresso, anotações e conquistas. Nada de curso pago, assinatura ou cobrança.</p>
      </div>
      <div class="logo-grande"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo dourado e roxo do AXJLearn"></div></section>

      <section class="apresentacao-grade">
        <article class="cartao apresentacao-cartao"><span class="area">✦ AXIA, tua professora</span><h3>Um curso feito pra ti</h3><p>Conta o que tu quer aprender e a AXIA cria do zero ao avançado, no teu ritmo. Tu pode trocar de jeito no meio da aula: ler, ouvir, assistir, praticar ou conversar.</p></article>
        <article class="cartao apresentacao-cartao"><span class="area">◎ Cursos livres</span><h3>Qualquer assunto, grátis</h3><p>Programação, ENEM, concursos, idiomas, beleza, edição de vídeo e muito mais. Todos os cursos gratuitos, sem pagamento escondido.</p></article>
        <article class="cartao apresentacao-cartao"><span class="area">♥ Mãe, como faz?</span><h3>Coisas da vida real</h3><p>Cozinhar arroz, lavar roupa íntima, fazer identidade, ir ao banco… o que ninguém te ensinou, passo a passo e sem julgamento.</p></article>
        <article class="cartao apresentacao-cartao"><span class="area">◐ Bolha no Android</span><h3>A AXIA contigo em outros aplicativos</h3><p>No aplicativo Android, a bolha da AXIA flutua sobre outros aplicativos e te acompanha na prática, por exemplo editando no CapCut, esperando cada passo teu.</p></article>
        <article class="cartao apresentacao-cartao"><span class="area">▣ Site + aplicativo</span><h3>Um não substitui o outro</h3><p>Estuda no site pelo celular ou computador e continua no aplicativo. Progresso, anotações, projetos e conquistas ligados na mesma conta.</p></article>
        <article class="cartao apresentacao-cartao"><span class="area">★ Teu espaço</span><h3>Tua evolução guardada</h3><p>Objetivos, mapa de conhecimento, histórico, certificados e grupos de estudo pra aprender junto, sem pressa e sem vergonha de perguntar.</p></article>
      </section>

      <section class="destaque-mae apresentacao-final"><h2>Começa em menos de um minuto</h2>
      <p class="sub">1. Cria tua conta grátis ou entra com Google. &nbsp; 2. Conta pra AXIA o que tu quer aprender. &nbsp; 3. Aprende do teu jeito, no site e no celular.</p>
      <div class="acoes"><button class="btn btn-grande" data-conta="register">Criar conta grátis</button>
      <button class="btn secundario btn-grande" data-conta="login">Já tenho conta</button></div></section>
      ${footer()}`;
  },
  inicio(){
    return `<section class="hero"><div>
      <span class="selo">Tudo gratuito · sem pagamento</span>
      <h1>Aprende qualquer coisa, do teu jeito.</h1>
      <p>A <strong>AXIA</strong>, tua professora particular, cria o curso no teu ritmo — lendo, ouvindo, praticando ou conversando. E quando a dúvida é da vida real, a seção <strong>“Mãe, como faz?”</strong> ensina sem vergonha.</p>
      <div class="acoes"><button class="btn" data-nav="axia">Pedir um curso pra AXIA</button>
      <button class="btn secundario" data-nav="vida">Mãe, como faz?</button></div></div>
      <div class="logo-grande"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo dourado e roxo do AXJLearn"></div></section>

      <section class="destaque-mae"><h2>♥ Mãe, como faz?</h2>
      <p class="sub">Coisas da vida real que ninguém te ensinou: cozinhar arroz, lavar roupa íntima, fazer identidade, ir ao banco… passo a passo, sem julgamento.</p>
      <div class="grade">${C.guides.slice(0,4).map(guideCard).join('')}</div>
      <div class="acoes"><button class="btn" data-nav="vida">Ver todos os guias</button></div></section>

      <h2>Cursos em destaque</h2><p class="sub">Todos gratuitos, do zero ao avançado.</p>
      <div class="grade">${C.courses.slice(0,6).map(courseCard).join('')}</div>
      ${footer()}`;
  },
  explorar(){
    const areas = ['Todos', ...new Set(C.courses.map(c => c.area))];
    return `<h2>Explorar cursos</h2><p class="sub">Tudo gratuito. Escolhe um assunto ou pede pra AXIA criar um curso só pra ti.</p>
    <input class="busca" id="buscaCurso" type="text" placeholder="Buscar curso… ex.: programação, ENEM, sobrancelha">
    <div class="filtros">${areas.map((a,i) => `<button data-area="${esc(a)}" class="${i===0?'ativo':''}">${esc(a)}</button>`).join('')}</div>
    <div class="grade" id="gradeCursos">${C.courses.map(courseCard).join('')}</div>${footer()}`;
  },
  axia(){
    return `<h2>✦ Aprender com a AXIA</h2>
    <p class="sub">Conta o que tu quer aprender — mesmo que seja “não sei nada de programação” — e a AXIA monta o caminho contigo.</p>
    ${axiaLigada ? '' : '<div class="aviso">A AXIA ainda precisa ser ligada no servidor deste site. O resto do AXJLearn funciona normalmente: cursos, guias da vida real, teu espaço e a conexão com o celular.</div>'}
    <div class="chat" id="chat">${chatMsgs.map(m => `<div class="msg ${m.role==='user'?'eu':'axia'}">${esc(m.content)}</div>`).join('') || '<div class="msg axia">Oi! Eu sou a AXIA. O que tu quer aprender hoje?</div>'}</div>
    <form id="formAxia"><label for="msgAxia">Tua mensagem</label>
    <textarea id="msgAxia" rows="3" placeholder="Ex.: quero aprender edição de vídeo do zero, praticando no celular"></textarea>
    <div class="acoes"><button class="btn" type="submit">Enviar pra AXIA</button>
    <button class="btn secundario" type="button" id="ouvirAxia">Ouvir última resposta</button></div></form>${footer()}`;
  },
  vida(){
    const areas = ['Todas', ...new Set(C.guides.map(g => g.area))];
    return `<h2>♥ Mãe, como faz?</h2>
    <p class="sub">Coisas simples do dia a dia que muita gente não sabe porque ninguém ensinou. Aqui ninguém ri de ti: é passo a passo, no teu tempo.</p>
    <input class="busca" id="buscaGuia" type="text" placeholder="Buscar… ex.: arroz, banco, identidade, Pix">
    <div class="filtros">${areas.map((a,i) => `<button data-garea="${esc(a)}" class="${i===0?'ativo':''}">${esc(a)}</button>`).join('')}</div>
    <div class="grade" id="gradeGuias">${C.guides.map(guideCard).join('')}</div>${footer()}`;
  },
  espaco(){
    const feitos = Object.keys(state.progress).filter(k => state.progress[k] === 'done');
    return `<h2>Meu Espaço</h2>
    <p class="sub">${user ? 'Olá, ' + esc(user.name) + '! Teu progresso fica salvo na tua conta e sincroniza com o aplicativo Android.' : 'Tu estás usando sem conta: o progresso fica neste aparelho. Cria uma conta grátis pra salvar e ligar com o celular.'}</p>
    <div class="stats">
      <div class="stat"><strong>${xp()}</strong>XP</div>
      <div class="stat"><strong>${feitos.length}</strong>concluídos</div>
      <div class="stat"><strong>${state.saved.length}</strong>salvos</div>
      <div class="stat"><strong>${state.notes.length}</strong>anotações</div>
    </div>
    <h2>Mapa do que já aprendi</h2>
    <p class="sub">${feitos.length ? feitos.map(k => '✓ ' + esc(titleOf(k))).join('<br>') : 'Nada concluído ainda — começa por um guia rapidinho da Vida real.'}</p>
    <h2>Anotações</h2>
    <form id="formNota"><label for="nota">Nova anotação</label>
    <textarea id="nota" rows="2" placeholder="Escreve aqui o que tu não quer esquecer"></textarea>
    <div class="acoes"><button class="btn" type="submit">Guardar anotação</button></div></form>
    <div class="grade" style="margin-top:14px">${state.notes.map((n,i) => `<article class="cartao"><p>${esc(n)}</p><div class="acoes"><button class="btn secundario" data-delnota="${i}">Apagar</button></div></article>`).join('')}</div>
    <h2>Certificados</h2>
    <p class="sub">Cada curso ou guia concluído entra no teu certificado do AXJLearn.</p>
    <div class="certificado"><img src="/assets/logo-axjlearn.jpg" alt="">
      <h3>Certificado AXJLearn Cursos Livres</h3>
      <p>${user ? esc(user.name) : 'Aluno(a) AXJLearn'} concluiu <strong>${feitos.length}</strong> ${feitos.length === 1 ? 'item' : 'itens'} de aprendizagem.</p>
      <p>${feitos.map(k => esc(titleOf(k))).join(' · ') || 'Conclui teu primeiro guia pra ele aparecer aqui.'}</p>
      <small>AXJLearn Cursos Livres · Desenvolvido por AXJ Creative</small></div>
    ${footer()}`;
  },
  comunidade(){
    return `<h2>Comunidade e grupos de estudo</h2>
    <p class="sub">Aprender junto fica mais leve. Entra num grupo e pergunta sem vergonha.</p>
    <div class="grade">${C.groups.map(g => `<article class="cartao"><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
      <div class="rodape"><span>${g.members.toLocaleString('pt-BR')} pessoas</span></div>
      <div class="acoes"><button class="btn ${state.saved.includes('grupo:'+g.id)?'secundario':''}" data-save="grupo:${g.id}">${state.saved.includes('grupo:'+g.id)?'Tu estás dentro ✓':'Entrar no grupo'}</button></div></article>`).join('')}</div>
    <h2>Mural da comunidade</h2>
    <form id="formPost"><label for="post">Compartilha uma dúvida ou uma vitória</label>
    <textarea id="post" rows="2" placeholder="Ex.: hoje fiz arroz soltinho pela primeira vez!"></textarea>
    <div class="acoes"><button class="btn" type="submit">Publicar no mural</button></div></form>
    <div class="grade" style="margin-top:14px">${state.communityPosts.slice().reverse().map(p => `<article class="cartao"><p>${esc(p.text)}</p><div class="rodape"><span>${esc(p.author)}</span></div></article>`).join('') || '<p class="sub">Ainda sem publicações tuas por aqui.</p>'}</div>
    ${footer()}`;
  },
  conectar(){
    return `<h2>Conectar o aplicativo Android</h2>
    <p class="sub">O site e o aplicativo são o mesmo AXJLearn: o que tu aprende aqui aparece lá, e a bolha da AXIA te acompanha nos outros aplicativos do celular.</p>
    ${user ? `<div class="acoes"><button class="btn" id="gerarCodigo">Gerar código de conexão</button>
      <button class="btn secundario" id="verAparelhos">Ver aparelhos conectados</button></div>
      <div id="areaCodigo"></div><div id="areaAparelhos"></div>`
    : `<div class="aviso">Primeiro entra na tua conta com Google, e-mail e senha, ou cria uma grátis. Depois tu gera um código de 6 números e digita no aplicativo Android, em <strong>Conectar ao site</strong>.</div>
      <div class="acoes"><button class="btn" id="abrirConta">Entrar ou criar conta grátis</button></div>`}
    <div class="aviso">Estado honesto: a sincronização só acontece depois que o aplicativo Android digitar o código e conectar. Antes disso, nada é fingido como conectado.</div>
    ${footer()}`;
  }
};
function titleOf(key){
  const [tipo, id] = key.split(':');
  const item = (tipo === 'curso' ? C.courses : C.guides).find(x => x.id === id);
  return item ? item.title : key;
}
function footer(){ return `<p class="rodape-site">AXJLearn Cursos Livres · tudo gratuito, sem pagamento<br>Desenvolvido por AXJ Creative · <a href="/privacidade">Política de Privacidade</a></p>`; }

function render(){
  if (!user) view = 'apresentacao';
  else if (view === 'apresentacao') view = 'inicio';
  $('#app').innerHTML = views[view]();
  const menu = document.querySelector('.menu');
  if (menu) menu.hidden = !user;
  document.body.classList.toggle('sem-menu', !user);
  document.querySelectorAll('.menu button').forEach(b => b.classList.toggle('ativo', b.dataset.nav === view));
  bindView();
  window.scrollTo({ top: 0 });
}
function go(v){
  if (!user) { view = 'apresentacao'; render(); return; }
  view = v; render();
}

function bindView(){
  const bc = $('#buscaCurso');
  if (bc) {
    let area = 'Todos';
    const filtrar = () => {
      const q = bc.value.toLowerCase();
      $('#gradeCursos').innerHTML = C.courses.filter(c => (area === 'Todos' || c.area === area) && (c.title + c.desc + c.area).toLowerCase().includes(q)).map(courseCard).join('') || '<p class="sub">Nada com esse nome ainda. Pede pra AXIA criar!</p>';
      bindCards();
    };
    bc.addEventListener('input', filtrar);
    document.querySelectorAll('[data-area]').forEach(b => b.onclick = () => { area = b.dataset.area; document.querySelectorAll('[data-area]').forEach(x => x.classList.toggle('ativo', x === b)); filtrar(); });
  }
  const bg = $('#buscaGuia');
  if (bg) {
    let area = 'Todas';
    const filtrar = () => {
      const q = bg.value.toLowerCase();
      $('#gradeGuias').innerHTML = C.guides.filter(g => (area === 'Todas' || g.area === area) && (g.title + g.area).toLowerCase().includes(q)).map(guideCard).join('') || '<p class="sub">Não achei esse guia ainda. Pergunta pra AXIA!</p>';
      bindCards();
    };
    bg.addEventListener('input', filtrar);
    document.querySelectorAll('[data-garea]').forEach(b => b.onclick = () => { area = b.dataset.garea; document.querySelectorAll('[data-garea]').forEach(x => x.classList.toggle('ativo', x === b)); filtrar(); });
  }
  const fa = $('#formAxia');
  if (fa) fa.onsubmit = async e => {
    e.preventDefault();
    const txt = $('#msgAxia').value.trim(); if (!txt) return;
    chatMsgs.push({ role:'user', content: txt }); render();
    try {
      const d = await api('/api/axia/chat', { method:'POST', body: JSON.stringify({ messages: chatMsgs }) });
      chatMsgs.push({ role:'assistant', content: d.reply });
    } catch (err) {
      chatMsgs.push({ role:'assistant', content: err.message });
    }
    render();
  };
  const ouvir = $('#ouvirAxia');
  if (ouvir) ouvir.onclick = () => {
    const last = [...chatMsgs].reverse().find(m => m.role === 'assistant');
    if (last && 'speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(last.content));
  };
  const fn = $('#formNota');
  if (fn) fn.onsubmit = async e => { e.preventDefault(); const v = $('#nota').value.trim(); if (!v) return; state.notes.push(v); await saveState(); render(); };
  document.querySelectorAll('[data-delnota]').forEach(b => b.onclick = async () => { state.notes.splice(+b.dataset.delnota, 1); await saveState(); render(); });
  const fp = $('#formPost');
  if (fp) fp.onsubmit = async e => { e.preventDefault(); const v = $('#post').value.trim(); if (!v) return; state.communityPosts.push({ text: v, author: user ? user.name : 'Visitante', at: Date.now() }); await saveState(); render(); };
  const gc = $('#gerarCodigo');
  if (gc) gc.onclick = async () => {
    try {
      const d = await api('/api/pairing/create', { method:'POST', body:'{}' });
      $('#areaCodigo').innerHTML = `<div class="codigo">${esc(d.code)}</div><p class="sub">Digita esse código no aplicativo Android em <strong>Conectar ao site</strong>. Vale por ${d.expiresInMinutes} minutos.</p>`;
    } catch (err) { $('#areaCodigo').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
  const va = $('#verAparelhos');
  if (va) va.onclick = async () => {
    try {
      const d = await api('/api/devices');
      $('#areaAparelhos').innerHTML = d.devices.length
        ? d.devices.map(x => `<div class="aviso">📱 ${esc(x.name)} — conectado, última sincronização: ${new Date(x.lastSeenAt).toLocaleString('pt-BR')}</div>`).join('')
        : '<div class="aviso">Nenhum aparelho conectado ainda. Gera o código e digita no Android.</div>';
    } catch (err) { $('#areaAparelhos').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
  const ac = $('#abrirConta'); if (ac) ac.onclick = () => openAccount();
  document.querySelectorAll('[data-conta]').forEach(b => b.onclick = () => openAccount(b.dataset.conta));
  if (view === 'apresentacao') initGoogleButton();
  bindCards();
}
function bindCards(){
  document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  document.querySelectorAll('[data-save]').forEach(b => b.onclick = async () => {
    const k = b.dataset.save;
    state.saved = state.saved.includes(k) ? state.saved.filter(x => x !== k) : [...state.saved, k];
    await saveState(); render();
  });
  document.querySelectorAll('[data-course]').forEach(b => b.onclick = () => openCourse(b.dataset.course));
  document.querySelectorAll('[data-guide]').forEach(b => b.onclick = () => openGuide(b.dataset.guide));
}

function openCourse(id){
  if (!user) { openAccount('register'); return; }
  const c = C.courses.find(x => x.id === id); if (!c) return;
  const done = state.progress['curso:'+id] === 'done';
  modal(`<span class="area" style="color:var(--dourado2);font-weight:700">${esc(c.area)} · GRÁTIS</span>
  <h2>${esc(c.title)}</h2><p class="sub">${esc(c.desc)}</p>
  <p>${c.lessons} aulas · nível ${esc(c.level)} · aprende lendo, ouvindo, praticando ou conversando com a AXIA, e troca de jeito no meio da aula quando quiser.</p>
  <div class="acoes"><button class="btn" id="fazerCurso">${done ? 'Curso concluído ✓' : 'Marcar como concluído'}</button>
  <button class="btn secundario" id="cursoAxia">Pedir pra AXIA me ensinar</button>
  <button class="btn secundario" onclick="closeModal()">Fechar</button></div>`);
  $('#fazerCurso').onclick = async () => { state.progress['curso:'+id] = 'done'; await saveState(); closeModal(); render(); };
  $('#cursoAxia').onclick = () => { closeModal(); chatMsgs.push({ role:'user', content:'Quero fazer o curso ' + c.title + '. Me ensina do começo, no meu ritmo.' }); go('axia'); };
}
function openGuide(id){
  if (!user) { openAccount('register'); return; }
  const g = C.guides.find(x => x.id === id); if (!g) return;
  modal(`<span style="color:var(--dourado2);font-weight:700">${esc(g.area)}</span>
  <h2>${esc(g.title)}</h2>
  <p><strong>Separa antes:</strong> ${g.prepare.map(esc).join(' · ')}</p>
  <ol class="passos">${g.steps.map((s,i) => `<li><input type="checkbox" data-passo="${i}"><span><strong>${i+1}.</strong> ${esc(s)}</span></li>`).join('')}</ol>
  <div class="aviso">💛 ${esc(g.care)}</div>
  <p><strong>Erros comuns:</strong><br>${g.mistakes.map(m => '• ' + esc(m)).join('<br>')}</p>
  <div class="acoes"><button class="btn" id="guiaFeito">Já fiz ✓</button>
  <button class="btn secundario" id="guiaOuvir">Ouvir passo a passo</button>
  <button class="btn secundario" onclick="closeModal()">Fechar</button></div>`);
  document.querySelectorAll('[data-passo]').forEach(ch => ch.onchange = () => ch.closest('li').classList.toggle('feito', ch.checked));
  $('#guiaFeito').onclick = async () => { state.progress['guia:'+id] = 'done'; await saveState(); closeModal(); render(); };
  $('#guiaOuvir').onclick = () => { if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(g.title + '. ' + g.steps.join(' '))); };
}

/* ---------- conta ---------- */
async function loadGoogleConfig(){
  if (googleConfigChecked) return googleClientId;
  googleConfigChecked = true;
  try { const d = await api('/api/auth/google/config'); googleClientId = d.enabled ? d.clientId : null; }
  catch { googleClientId = null; }
  return googleClientId;
}
function loadGoogleScript(){
  if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
  if (!googleScriptPromise) googleScriptPromise = new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = 'https://accounts.google.com/gsi/client';
    el.async = true; el.defer = true;
    el.onload = resolve; el.onerror = reject;
    document.head.appendChild(el);
  });
  return googleScriptPromise;
}
async function initGoogleButton(){
  const area = $('#googleArea'); if (!area) return;
  const clientId = await loadGoogleConfig();
  if (!$('#googleArea')) return;
  if (!clientId) {
    area.innerHTML = '<div class="aviso">Entrar com Google está sendo ligado. Por enquanto, usa e-mail e senha aqui embaixo.</div>';
    return;
  }
  try {
    await loadGoogleScript();
    if (!googleInitialized) { google.accounts.id.initialize({ client_id: clientId, callback: handleGoogleCredential, auto_select: false, cancel_on_tap_outside: true }); googleInitialized = true; }
    area.innerHTML = '<div id="googleBtn"></div>';
    const larguraGoogle = Math.max(240, Math.min(360, Math.floor(area.clientWidth || 320)));
    google.accounts.id.renderButton($('#googleBtn'), { type:'standard', theme:'outline', size:'large', text:'continue_with', shape:'pill', logo_alignment:'left', locale:'pt-BR', width: larguraGoogle });
  } catch {
    area.innerHTML = '<div class="aviso erro">Não consegui carregar o botão do Google agora. Entra com e-mail e senha ou tenta de novo.</div>';
  }
}
async function handleGoogleCredential(response){
  const erro = $('#contaErro');
  try {
    const d = await api('/api/auth/google', { method:'POST', body: JSON.stringify({ credential: response.credential, returnToApp: fromApp }) });
    user = d.user;
    await afterLogin(d);
  } catch (err) {
    if (erro) erro.innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`;
  }
}
async function afterLogin(d){
  const s = await api('/api/state').catch(() => null);
  if (s && s.state && (s.state.updatedAt || Object.keys(s.state.progress || {}).length)) state = { ...emptyState(), ...s.state };
  else await saveState();
  updateContaBtn();
  if (fromApp) { await showReturnToApp(d && d.pairing); return; }
  view = 'inicio'; closeModal(); render();
  toast('Tu entrou 💜');
}
async function showReturnToApp(pairing){
  let p = pairing;
  if (!p) {
    try { p = await api('/api/pairing/create', { method:'POST', body:'{}' }); }
    catch (err) {
      modal(`<h2>Tu já estás dentro 💜</h2><p class="sub">${esc(err.message)}</p>
      <div class="acoes"><button class="btn secundario" onclick="closeModal()">Fechar</button></div>`);
      render(); return;
    }
  }
  modal(`<h2>Pronto, ${esc(user ? user.name.split(' ')[0] : '')}! 💜</h2>
  <p class="sub">Toca no botão pra voltar pro aplicativo já conectado. O código vale ${p.expiresInMinutes} minutos.</p>
  <div class="codigo">${esc(p.code)}</div>
  <div class="acoes"><a class="btn" href="${esc(p.deepLink)}">Voltar pro aplicativo</a>
  <button class="btn secundario" onclick="closeModal()">Continuar no site</button></div>
  <p class="sub">Se o botão não abrir o aplicativo, digita o código lá em <strong>Conectar ao site</strong>.</p>`);
  render();
}
function openAccount(modoInicial){
  if (user) {
    if (fromApp) { showReturnToApp(null); return; }
    modal(`<button class="login-fechar" type="button" onclick="closeModal()" aria-label="Fechar">×</button>
    <div class="login-marca"><span class="login-logo"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo do AXJLearn"></span><span><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></span></div>
    <h2>Minha conta</h2><p class="sub">${esc(user.name)}<br>${esc(user.email)}</p>
    <div class="acoes login-acoes"><button class="btn" id="sair">Sair da conta</button>
    <button class="btn secundario" onclick="closeModal()">Fechar</button></div>
    <p class="sub login-privacidade"><a href="/privacidade">Política de Privacidade</a></p>`, 'login');
    $('#sair').onclick = async () => { await api('/api/auth/logout', { method:'POST', body:'{}' }).catch(()=>{}); user = null; view = 'apresentacao'; updateContaBtn(); closeModal(); render(); toast('Tu saiu. Até já 💜'); };
    return;
  }
  modal(`<button class="login-fechar" type="button" onclick="closeModal()" aria-label="Fechar login">×</button>
  <div class="login-marca"><span class="login-logo"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo do AXJLearn"></span><span><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></span></div>
  <h2>${modoInicial === 'register' ? 'Criar tua conta grátis' : 'Entrar no AXJLearn'}</h2>
  <p class="sub">Conta gratuita, sem pagamento. Serve pra salvar teu progresso e ligar site e celular.</p>
  <div id="googleArea" class="google-area"><p class="sub">Carregando Entrar com Google…</p></div>
  <div class="divisor"><span>ou com e-mail e senha</span></div>
  <form id="formConta">
    <label for="nome">Nome (só pra criar conta)</label><input id="nome" type="text" autocomplete="name" placeholder="Teu nome">
    <label for="email">E-mail</label><input id="email" type="email" autocomplete="email" required placeholder="seu@email.com">
    <label for="senha">Senha</label><input id="senha" type="password" autocomplete="current-password" required minlength="8" placeholder="Tua senha">
    <div id="contaErro"></div>
    <div class="acoes login-acoes"><button class="btn login-entrar" type="submit" data-modo="login">Entrar</button>
    <button class="btn secundario" type="submit" data-modo="register">Criar conta grátis</button></div>
  </form>
  <p class="sub login-privacidade">Ao entrar, tu concorda com a <a href="/privacidade">Política de Privacidade</a>.</p>`, 'login');
  initGoogleButton();
  let modo = modoInicial === 'register' ? 'register' : 'login';
  setTimeout(() => { const campo = modo === 'register' ? $('#nome') : $('#email'); if (campo) campo.focus(); }, 60);
  document.querySelectorAll('#formConta [data-modo]').forEach(b => b.onclick = () => modo = b.dataset.modo);
  $('#formConta').onsubmit = async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/' + modo, { method:'POST', body: JSON.stringify({ name: $('#nome').value, email: $('#email').value, password: $('#senha').value }) });
      user = d.user;
      await afterLogin(d);
    } catch (err) { $('#contaErro').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
}
function updateContaBtn(){ $('#contaBtn').textContent = user ? user.name.split(' ')[0] + ' ▾' : 'Entrar'; }
$('#contaBtn').onclick = () => openAccount();
document.querySelectorAll('.menu button').forEach(b => b.onclick = () => go(b.dataset.nav));
document.querySelector('.marca').onclick = e => { e.preventDefault(); go('inicio'); };

(async () => {
  try {
    const me = await api('/api/me');
    user = me.user; axiaLigada = me.axiaLigada;
    if (user) { const s = await api('/api/state').catch(() => null); if (s && s.state) state = { ...emptyState(), ...s.state }; }
  } catch {}
  updateContaBtn(); render();
  if (fromApp && !user) openAccount();
  else if (fromApp && user) showReturnToApp(null);
})();
