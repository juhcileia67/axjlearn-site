'use strict';
const C = window.AXJ_CATALOG;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user = null, axiaLigada = false, view = 'inicio';
let fromApp = new URLSearchParams(location.search).get('from') === 'app';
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
function continueOnSite(){
  fromApp = false;
  const url = new URL(location.href);
  url.searchParams.delete('from');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  view = user ? 'inicio' : 'apresentacao';
  closeModal();
  render();
}
window.closeModal = closeModal;
window.continueOnSite = continueOnSite;
$('#modalFundo').addEventListener('click', e => {
  if (e.target.id !== 'modalFundo') return;
  if ($('#continuarSite')) continueOnSite(); else closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('#modalFundo').hidden) return;
  if ($('#continuarSite')) continueOnSite(); else closeModal();
});

/* ---------- telas ---------- */
const acento = nome => { let h = 0; for (const ch of String(nome)) h = (h * 31 + ch.charCodeAt(0)) % 5; return 'acento-' + h; };
function courseCard(c, i){
  const done = state.progress['curso:'+c.id] === 'done';
  const saved = state.saved.includes('curso:'+c.id);
  return `<article class="cartao curso ${acento(c.area)}${i === 0 ? ' cartao-destaque' : ''}">
  <div class="cartao-topo"><span class="area">${esc(c.area)}</span><span class="selo">GRÁTIS</span></div>
  <h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p>
  <div class="rodape"><span>${c.lessons} aulas</span><span class="ponto" aria-hidden="true"></span><span>${esc(c.level)}</span>${done ? '<span class="feito-tag">concluído ✓</span>' : ''}</div>
  <div class="acoes"><button class="btn" data-course="${c.id}">${done ? 'Revisar curso' : 'Começar grátis'}</button>
  <button class="btn secundario" data-save="curso:${c.id}" aria-pressed="${saved}">${saved ? 'Salvo ✓' : 'Salvar'}</button></div></article>`;
}
function guideCard(g, i){
  const done = state.progress['guia:'+g.id] === 'done';
  return `<article class="cartao guia ${acento(g.area)}">
  <div class="cartao-topo"><span class="area">${esc(g.area)}</span><span class="tempo">${g.minutes} min</span></div>
  <h3>${esc(g.title)}</h3>
  <p>${g.steps.length} passos, um de cada vez${done ? ' · <strong>já fiz ✓</strong>' : ''}</p>
  <div class="acoes"><button class="btn" data-guide="${g.id}">Me ensina <span aria-hidden="true">→</span></button></div></article>`;
}
function pageHead(selo, titulo, sub){
  return `<header class="pagina-cabeca"><span class="eyebrow">${selo}</span><h1>${titulo}</h1><p>${sub}</p></header>`;
}

const views = {
  apresentacao(){
    const guiasExemplo = C.guides.slice(0,6);
    return `<section class="lp-hero">
      <div class="lp-hero-texto">
        <span class="eyebrow"><i></i> AXJLearn Cursos Livres · tudo gratuito</span>
        <h1>Aprender não precisa parecer <em>escola.</em></h1>
        <p class="lp-lead">A <strong>AXIA</strong> é tua professora particular: ela cria o curso do zero, entende onde tu trava e muda o jeito de explicar — até te acompanhar <strong>dentro de outros aplicativos</strong>, enquanto tu pratica de verdade.</p>
        <div class="acoes apresentacao-acoes">
          <button class="btn btn-grande" data-conta="register">Criar conta grátis <span aria-hidden="true">→</span></button>
          <div id="googleArea" class="google-area"><p class="sub">Carregando Entrar com Google…</p></div>
          <button class="btn secundario btn-grande" data-conta="login">Já tenho conta</button>
        </div>
        <ul class="lp-garantias">
          <li>Sem pagamento</li><li>Sem cartão</li><li>No teu ritmo</li><li>Site + aplicativo</li>
        </ul>
      </div>
      <div class="lp-palco" aria-hidden="true">
        <div class="orbita"></div>
        <div class="celular">
          <div class="celular-topo"><span></span><b>Editor de vídeo</b><span class="celular-tempo">00:12</span></div>
          <div class="celular-tela">
            <div class="tela-brilho"></div>
            <div class="tela-legenda">“minha primeira edição”</div>
            <div class="tela-alvo"><i></i></div>
          </div>
          <div class="celular-linha"><i style="width:38%"></i><i style="width:22%"></i><i style="width:30%"></i></div>
          <div class="celular-linha fina"><i style="width:55%"></i><i style="width:18%"></i></div>
          <div class="bolha-demo"><img src="/assets/logo-axjlearn.jpg" alt=""></div>
        </div>
        <div class="axia-cartao">
          <div class="axia-cartao-topo"><span class="axia-ponto"></span><b>AXIA</b><small>contigo na prática</small></div>
          <p id="axiaDemoTexto">Toca em <strong>Texto</strong> ali em cima. Eu espero tu fazer — sem pressa.</p>
          <div class="axia-cartao-botoes"><span>✓ Já fiz</span><span>Explica de outro jeito</span></div>
        </div>
        <div class="lp-selo-flutuante"><b>Bolha sobre outros apps</b><small>pratica sem trocar de tela</small></div>
      </div>
    </section>

    <div class="faixa-temas" aria-hidden="true"><div>
      ${['Programação','ENEM','Concursos','Inglês','Edição de vídeo','Sobrancelhas','Dinheiro','Cozinha','Celular sem medo','Redação','Vida real'].map(t=>`<span>${t}</span>`).join('<i>✦</i>')}
    </div></div>

    <section class="lp-secao" id="secao-axia">
      <div class="lp-secao-cabeca revelar">
        <span class="eyebrow"><i></i> Não é um catálogo</span>
        <h2>É uma professora que <em>fica contigo.</em></h2>
        <p>Site de curso comum te entrega uma grade pronta e torce pra tu acompanhar. Aqui o caminho nasce da tua pergunta — e muda quando tu trava.</p>
      </div>
      <div class="lp-diferenciais">
        <article class="lp-dif revelar"><span class="lp-num">01</span><div><h3>Ela cria o curso pra ti</h3><p>Conta o assunto, mesmo que seja “não sei nada”. A AXIA monta do zero ao avançado, com aulas, prática e revisão na medida do que tu já sabe.</p></div></article>
        <article class="lp-dif revelar"><span class="lp-num">02</span><div><h3>Do jeito que tu aprende</h3><p>Lendo, ouvindo, assistindo, praticando ou conversando — e pode trocar no meio da aula. Não entendeu? Ela troca o exemplo, a analogia e o exercício.</p>
        <div class="modos" role="group" aria-label="Jeitos de aprender">
          ${['Ler','Ouvir','Assistir','Praticar','Conversar'].map((m,i)=>`<button type="button" data-modo-demo="${m}" class="${i===3?'ativo':''}">${m}</button>`).join('')}
        </div><p class="modo-resposta" id="modoResposta">“Abre o editor que eu te guio toque a toque, esperando cada passo.”</p></div></article>
        <article class="lp-dif revelar"><span class="lp-num">03</span><div><h3>Sem vergonha de perguntar</h3><p>Do ENEM ao arroz soltinho: nenhuma pergunta é boba demais. O AXJLearn nasceu pra quem ninguém ensinou — e pra quem quer ir longe.</p></div></article>
      </div>
    </section>

    <section class="lp-mae" id="secao-mae">
      <div class="lp-mae-texto revelar">
        <span class="eyebrow claro"><i></i> Seção especial</span>
        <h2>Mãe,<br>como faz?</h2>
        <p>Coisas simples do dia a dia que muita gente não sabe porque <strong>ninguém ensinou</strong>. Aqui ensina como mãe: com paciência, passo a passo, sem rir de ti.</p>
        <button class="btn btn-escuro btn-grande" data-conta="register">Quero aprender sem vergonha</button>
      </div>
      <ul class="lp-mae-lista revelar">
        ${guiasExemplo.map((g,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div><b>${esc(g.title)}</b><small>${esc(g.area)} · ${g.steps.length} passos · uns ${g.minutes} min</small></div><i aria-hidden="true">→</i></li>`).join('')}
        <li class="lp-mae-mais"><span>＋</span><div><b>E muito mais da vida real</b><small>banco, Pix, documentos, casa, celular, trabalho…</small></div></li>
      </ul>
    </section>

    <section class="lp-secao lp-bolha" id="secao-bolha">
      <div class="lp-bolha-visual revelar" aria-hidden="true">
        <div class="conversa-demo">
          <div class="msg eu">AXIA, travei nessa parte do vídeo 😩</div>
          <div class="msg axia">Respira. O corte vai exatamente aqui — olha a setinha na tua tela. Toca nela e me fala “já fiz”.</div>
          <div class="msg eu">Já fiz!</div>
          <div class="msg axia">Isso! Agora a legenda. Tu tá pegando o jeito 💜</div>
        </div>
        <div class="bolha-demo solta"><img src="/assets/logo-axjlearn.jpg" alt=""></div>
      </div>
      <div class="revelar">
        <span class="eyebrow"><i></i> No aplicativo Android</span>
        <h2>A sala de aula é o <em>teu celular inteiro.</em></h2>
        <p class="lp-lead menor">A bolha da AXIA flutua sobre outros aplicativos e conversa contigo enquanto tu faz: indica onde tocar, explica a ferramenta, espera cada etapa e guarda teu progresso. Site e aplicativo ligados na mesma conta — um não substitui o outro.</p>
        <ol class="lp-passos">
          <li><b>Estuda no site</b><span>celular ou computador, cursos e guias completos</span></li>
          <li><b>Pratica no aplicativo</b><span>a bolha acompanha dentro do CapCut e de outros apps</span></li>
          <li><b>Tudo se encontra</b><span>progresso, anotações, projetos e conquistas na mesma conta</span></li>
        </ol>
      </div>
    </section>

    <section class="lp-secao" id="secao-cursos">
      <div class="lp-secao-cabeca revelar">
        <span class="eyebrow"><i></i> Cursos livres</span>
        <h2>Começa por um assunto.<br><em>Ou inventa o teu.</em></h2>
        <p>Tem curso pronto pra entrar agora — e, se o teu assunto não estiver aqui, a AXIA cria um novo pra ti. Tudo gratuito, sem pagamento escondido.</p>
      </div>
      <div class="lp-cursos revelar">
        ${C.courses.slice(0,6).map((c,i)=>`<article class="${acento(c.area)}"><span class="lp-curso-num">${String(i+1).padStart(2,'0')}</span><div><small>${esc(c.area)} · ${c.lessons} aulas · ${esc(c.level)}</small><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p></div><span class="selo">GRÁTIS</span></article>`).join('')}
      </div>
    </section>

    <section class="lp-como revelar">
      <span class="eyebrow"><i></i> Como começa</span>
      <div class="lp-como-grade">
        <article><b>1</b><h3>Cria tua conta</h3><p>Com Google ou e-mail, em menos de um minuto. Grátis pra sempre.</p></article>
        <article><b>2</b><h3>Conta teu objetivo</h3><p>“Quero passar no concurso”, “quero editar vídeo”, “quero aprender a cozinhar”.</p></article>
        <article><b>3</b><h3>Aprende do teu jeito</h3><p>No site, no aplicativo e na bolha — no teu ritmo, sem vergonha.</p></article>
      </div>
    </section>

    <section class="lp-faq revelar">
      <h2>Perguntas de quem chega</h2>
      <details><summary>É grátis mesmo? Tem pagamento escondido?</summary><p>É grátis. Não tem curso pago, assinatura, checkout nem cobrança dentro do AXJLearn.</p></details>
      <details><summary>Preciso baixar o aplicativo?</summary><p>Não. O site funciona sozinho no celular e no computador. O aplicativo Android entra como companheiro, com a bolha da AXIA sobre outros aplicativos.</p></details>
      <details><summary>E se eu não souber nada do assunto?</summary><p>Melhor ainda: é pra ti. A AXIA começa do absoluto zero e adapta o caminho ao teu ritmo.</p></details>
      <details><summary>Posso perguntar coisa “boba”?</summary><p>Pode e deve. A seção “Mãe, como faz?” existe exatamente pra isso.</p></details>
    </section>

    <section class="lp-final revelar">
      <div class="logo-placa"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo dourado e roxo do AXJLearn"></div>
      <h2>Teu próximo passo<br><em>começa com uma pergunta.</em></h2>
      <p>Cria tua conta grátis e conta pra AXIA o que tu quer aprender hoje.</p>
      <div class="acoes lp-final-acoes">
        <button class="btn btn-grande" data-conta="register">Criar conta grátis <span aria-hidden="true">→</span></button>
        <button class="btn secundario btn-grande" data-conta="login">Já tenho conta</button>
      </div>
    </section>
    ${footer()}`;
  },
  inicio(){
    const nome = user ? user.name.split(' ')[0] : '';
    const feitos = doneCount();
    const proximoGuia = C.guides.find(g => state.progress['guia:'+g.id] !== 'done');
    const proximoCurso = C.courses.find(c => state.progress['curso:'+c.id] !== 'done');
    const pct = Math.min(100, Math.round(feitos / Math.max(1, C.guides.length + C.courses.length) * 100));
    return `<section class="casa-hero">
      <div class="casa-hero-texto">
        <span class="eyebrow"><i></i> ${feitos ? 'Que bom te ver de volta' : 'Tua jornada começa aqui'}</span>
        <h1>${feitos ? 'Continua, ' + esc(nome) + '.<br><em>Tu já começou.</em>' : 'Oi, ' + esc(nome) + '.<br><em>O que tu quer aprender?</em>'}</h1>
        <form class="casa-pergunta" id="formCasaAxia">
          <label class="sr" for="casaMsg">Pedir um curso ou tirar dúvida com a AXIA</label>
          <input id="casaMsg" type="text" placeholder="Ex.: quero aprender inglês do zero, conversando" autocomplete="off">
          <button class="btn" type="submit">Pedir pra AXIA <span aria-hidden="true">✦</span></button>
        </form>
        <div class="casa-chips">
          ${['Me ensina do zero','Travei, explica de outro jeito','Quero praticar no celular','Mãe, como faz?'].map(t=>`<button type="button" data-chip="${esc(t)}">${esc(t)}</button>`).join('')}
        </div>
      </div>
      <aside class="casa-progresso" aria-label="Teu progresso">
        <div class="anel" style="--pct:${pct}"><div><strong>${xp()}</strong><small>XP</small></div></div>
        <div class="casa-progresso-info">
          <b>${feitos} ${feitos === 1 ? 'item concluído' : 'itens concluídos'}</b>
          <span>${state.saved.length} salvos · ${state.notes.length} anotações</span>
          <button class="link-dourado" data-nav="espaco">Ver meu espaço →</button>
        </div>
      </aside>
    </section>

    <section class="continuar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Continuar aprendendo</span><h2>Teu próximo passo</h2></div></div>
      <div class="continuar-grade">
        ${proximoGuia ? `<article class="continuar-card mae-card">
          <span class="area">♥ Mãe, como faz? · ${esc(proximoGuia.area)}</span>
          <h3>${esc(proximoGuia.title)}</h3>
          <p>${proximoGuia.steps.length} passos · uns ${proximoGuia.minutes} min · sem vergonha</p>
          <div class="acoes"><button class="btn btn-escuro" data-guide="${proximoGuia.id}">Me ensina agora</button>
          <button class="btn secundario claro" data-nav="vida">Ver todos os guias</button></div>
        </article>` : ''}
        ${proximoCurso ? `<article class="continuar-card curso-card ${acento(proximoCurso.area)}">
          <span class="area">${esc(proximoCurso.area)} · ${proximoCurso.lessons} aulas</span>
          <h3>${esc(proximoCurso.title)}</h3>
          <p>${esc(proximoCurso.desc)}</p>
          <div class="acoes"><button class="btn" data-course="${proximoCurso.id}">Começar grátis</button>
          <button class="btn secundario" data-nav="explorar">Explorar cursos</button></div>
        </article>` : ''}
      </div>
    </section>

    <section class="casa-axia revelar">
      <div>
        <span class="eyebrow"><i></i> AXIA · tua professora particular</span>
        <h2>Travou em alguma coisa?<br><em>Conversa com ela.</em></h2>
        <p>Sem roteiro fixo: pergunta do teu jeito, pede um curso novo ou continua de onde parou. No aplicativo Android, ela ainda te acompanha na bolha, dentro de outros aplicativos.</p>
        <div class="acoes"><button class="btn btn-grande" data-nav="axia">Conversar com a AXIA</button>
        <button class="btn secundario btn-grande" data-nav="conectar">Ligar meu celular</button></div>
      </div>
      <div class="conversa-demo mini" aria-hidden="true">
        <div class="msg eu">Não entendi essa parte…</div>
        <div class="msg axia">Sem problema. Vou explicar com um exemplo da tua vida — e a gente só avança quando fizer sentido pra ti. 💜</div>
      </div>
    </section>

    <section>
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Vida real</span><h2>Mãe, como faz?</h2></div>
      <button class="link-dourado" data-nav="vida">Todos os guias →</button></div>
      <p class="sub">Coisas da vida real que ninguém te ensinou, passo a passo e sem julgamento.</p>
      <div class="trilho">${C.guides.slice(0,8).map(guideCard).join('')}</div>
    </section>

    <section>
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Cursos livres</span><h2>Em destaque pra ti</h2></div>
      <button class="link-dourado" data-nav="explorar">Explorar tudo →</button></div>
      <p class="sub">Todos gratuitos, do zero ao avançado. Não achou teu assunto? A AXIA cria.</p>
      <div class="grade grade-viva">${C.courses.slice(0,6).map(courseCard).join('')}</div>
    </section>
    ${footer()}`;
  },
  explorar(){
    const areas = ['Todos', ...new Set(C.courses.map(c => c.area))];
    return `${pageHead('Cursos livres · tudo gratuito','Explorar <em>cursos</em>','Escolhe um assunto pra começar agora — ou pede pra AXIA criar um curso só pra ti, do zero ao avançado.')}
    <input class="busca" id="buscaCurso" type="text" placeholder="Buscar curso… ex.: programação, ENEM, sobrancelha">
    <div class="filtros">${areas.map((a,i) => `<button data-area="${esc(a)}" class="${i===0?'ativo':''}">${esc(a)}</button>`).join('')}</div>
    <div class="grade grade-viva" id="gradeCursos">${C.courses.map(courseCard).join('')}</div>${footer()}`;
  },
  axia(){
    return `${pageHead('AXIA · tua professora particular','Conversa <em>com a AXIA</em>','Conta o que tu quer aprender — mesmo que seja “não sei nada de programação”. Sem roteiro fixo: ela monta o caminho contigo e muda o jeito quando tu trava.')}
    ${axiaLigada ? '' : '<div class="aviso">A AXIA ainda precisa ser ligada no servidor deste site. O resto do AXJLearn funciona normalmente: cursos, guias da vida real, teu espaço e a conexão com o celular.</div>'}
    <div class="chat" id="chat">${chatMsgs.map(m => `<div class="msg ${m.role==='user'?'eu':'axia'}">${esc(m.content)}</div>`).join('') || '<div class="msg axia">Oi! Eu sou a AXIA. O que tu quer aprender hoje?</div>'}</div>
    <form id="formAxia"><label for="msgAxia">Tua mensagem</label>
    <textarea id="msgAxia" rows="3" placeholder="Ex.: quero aprender edição de vídeo do zero, praticando no celular"></textarea>
    <div class="acoes"><button class="btn" type="submit">Enviar pra AXIA</button>
    <button class="btn secundario" type="button" id="ouvirAxia">Ouvir última resposta</button></div></form>${footer()}`;
  },
  vida(){
    const areas = ['Todas', ...new Set(C.guides.map(g => g.area))];
    return `${pageHead('Vida real · sem vergonha','Mãe, <em>como faz?</em>','Coisas simples do dia a dia que muita gente não sabe porque ninguém ensinou. Aqui ninguém ri de ti: é passo a passo, no teu tempo.')}
    <input class="busca" id="buscaGuia" type="text" placeholder="Buscar… ex.: arroz, banco, identidade, Pix">
    <div class="filtros">${areas.map((a,i) => `<button data-garea="${esc(a)}" class="${i===0?'ativo':''}">${esc(a)}</button>`).join('')}</div>
    <div class="grade" id="gradeGuias">${C.guides.map(guideCard).join('')}</div>${footer()}`;
  },
  espaco(){
    const feitos = Object.keys(state.progress).filter(k => state.progress[k] === 'done');
    return `${pageHead('Teu espaço','Minha <em>evolução</em>','Objetivos, mapa, anotações e certificados — tudo guardado na tua conta e ligado ao aplicativo.')}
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
    return `${pageHead('Comunidade','Aprender <em>junto</em>','Grupos de estudo e mural pra perguntar sem vergonha e comemorar cada vitória, por menor que seja.')}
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
    return `${pageHead('Site + aplicativo','Ligar meu <em>celular</em>','O site e o aplicativo são o mesmo AXJLearn: o que tu aprende aqui aparece lá, e a bolha da AXIA te acompanha nos outros aplicativos do celular.')}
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
function footer(){ return `<footer class="rodape-site">
  <div class="rodape-marca"><span class="medalhao"><img src="/assets/logo-axjlearn.jpg" alt=""></span>
  <div><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></div></div>
  <p>Aprende qualquer coisa, do teu jeito — no site, no aplicativo e na bolha.<br>Tudo gratuito, sem pagamento.</p>
  <nav aria-label="Rodapé"><a href="/privacidade">Política de Privacidade</a><span aria-hidden="true">·</span><span>Desenvolvido por AXJ Creative</span></nav>
</footer>`; }

function render(){
  if (!user) view = 'apresentacao';
  else if (view === 'apresentacao') view = 'inicio';
  $('#app').innerHTML = views[view]();
  const menu = document.querySelector('.menu');
  if (menu) menu.hidden = !user;
  document.body.classList.toggle('sem-menu', !user);
  document.body.classList.toggle('logado', !!user);
  document.body.classList.toggle('deslogado', !user);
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
      $('#gradeCursos').innerHTML = C.courses.filter(c => (area === 'Todos' || c.area === area) && (c.title + c.desc + c.area).toLowerCase().includes(q)).map((c,i) => courseCard(c,i)).join('') || '<p class="sub">Nada com esse nome ainda. Pede pra AXIA criar!</p>';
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
  const respostasModo = {
    'Ler': '“Te mando a aula escrita, curtinha, com exemplos. Tu lê no teu tempo e me pergunta o que travar.”',
    'Ouvir': '“Eu leio pra ti e explico falando, como uma conversa. Bom pra aprender fazendo outra coisa.”',
    'Assistir': '“Te mostro o passo acontecendo na tela, devagar, e paro onde tu quiser rever.”',
    'Praticar': '“Abre o editor que eu te guio toque a toque, esperando cada passo.”',
    'Conversar': '“Me pergunta do teu jeito, sem roteiro. Eu respondo, pergunto de volta e a gente constrói junto.”'
  };
  document.querySelectorAll('[data-modo-demo]').forEach(b => b.onclick = () => {
    document.querySelectorAll('[data-modo-demo]').forEach(x => x.classList.toggle('ativo', x === b));
    const r = $('#modoResposta'); if (r) r.textContent = respostasModo[b.dataset.modoDemo] || '';
  });
  const fc = $('#formCasaAxia');
  if (fc) fc.onsubmit = e => {
    e.preventDefault();
    const txt = $('#casaMsg').value.trim();
    if (txt) chatMsgs.push({ role:'user', content: txt });
    go('axia');
  };
  document.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => {
    if (b.dataset.chip === 'Mãe, como faz?') { go('vida'); return; }
    chatMsgs.push({ role:'user', content: b.dataset.chip });
    go('axia');
  });
  const revelar = document.querySelectorAll('.revelar');
  if ('IntersectionObserver' in window && revelar.length) {
    const obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('visivel'); obs.unobserve(en.target); } }), { threshold: .12 });
    revelar.forEach(el => obs.observe(el));
  } else revelar.forEach(el => el.classList.add('visivel'));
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
      <div class="acoes"><button class="btn secundario" id="continuarSite" type="button">Continuar no site</button></div>`);
      $('#continuarSite').onclick = continueOnSite;
      render(); return;
    }
  }
  modal(`<h2>Pronto, ${esc(user ? user.name.split(' ')[0] : '')}! 💜</h2>
  <p class="sub">Toca no botão pra voltar pro aplicativo já conectado. O código vale ${p.expiresInMinutes} minutos.</p>
  <div class="codigo">${esc(p.code)}</div>
  <div class="acoes"><a class="btn" href="${esc(p.deepLink)}">Voltar pro aplicativo</a>
  <button class="btn secundario" id="continuarSite" type="button">Continuar no site</button></div>
  <p class="sub">Se o botão não abrir o aplicativo, digita o código lá em <strong>Conectar ao site</strong>.</p>`);
  $('#continuarSite').onclick = continueOnSite;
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
function updateContaBtn(){
  $('#contaBtn').textContent = user ? user.name.split(' ')[0] + ' ▾' : 'Entrar';
  const criar = $('#criarBtn'); if (criar) criar.hidden = !!user;
}
$('#contaBtn').onclick = () => openAccount();
const criarBtnEl = $('#criarBtn'); if (criarBtnEl) criarBtnEl.onclick = () => openAccount('register');
document.querySelectorAll('[data-scroll]').forEach(a => a.onclick = e => {
  e.preventDefault();
  const alvo = document.getElementById(a.dataset.scroll);
  if (alvo) alvo.scrollIntoView({ behavior:'smooth', block:'start' });
  else if (user) go(a.dataset.scroll === 'secao-mae' ? 'vida' : a.dataset.scroll === 'secao-cursos' ? 'explorar' : 'axia');
});
window.addEventListener('scroll', () => { const t = $('#topo'); if (t) t.classList.toggle('rolou', window.scrollY > 24); }, { passive:true });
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
