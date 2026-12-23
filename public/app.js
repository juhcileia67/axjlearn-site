'use strict';
/* AXJLearn — plataforma de aprendizagem com a AXIA.
   Centro: "O que você quer aprender hoje?" (escrever, falar, anexar).
   Conteúdo só logado; público explora a pergunta e cria conta.
   AXIA: em curso/avaliação/guia ela guia sem dar resposta pronta;
   conversa do dia a dia é direta. Certificado só demonstrando. */
const C = window.AXJ_CATALOG || { courses: [], guides: [], groups: [], suggestions: [], praticas: [] };
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => (p || 'id') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- ícones SVG próprios (traço consistente) ---------- */
const ICONES = {
  casa: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 9.5V20h11V9.5"/><path d="M10 20v-5h4v5"/>',
  bussola: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  faisca: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/><circle cx="12" cy="12" r="2.4"/>',
  coracao: '<path d="M12 20.5S4 15.6 4 9.9A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.9c0 5.7-8 10.6-8 10.6z"/>',
  grade: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  usuario: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  pessoas: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.6a3.5 3.5 0 0 1 0 5.8M17.8 14.2A6.2 6.2 0 0 1 21.2 20"/>',
  celular: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 17.8h2"/>',
  premio: '<circle cx="12" cy="9" r="5.5"/><path d="m8.8 13.5-1.8 7 5-2.8 5 2.8-1.8-7"/>',
  livro: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z"/><path d="M5 18V4.5M19 18H6.7A1.7 1.7 0 0 0 5 19.7V21h14z"/>',
  engrenagem: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
  microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  imagem: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m5 17.5 4.5-4 3 2.6 3-3.1 3.5 4.5"/>',
  clipe: '<path d="m20 12.5-8.6 8.6a5.4 5.4 0 0 1-7.6-7.6L12 5.3a3.6 3.6 0 0 1 5.1 5.1l-8 8a1.8 1.8 0 0 1-2.5-2.5l7-7"/>',
  enviar: '<path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19"/>',
  lua: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.2" r="1.4"/>',
  play: '<path d="M7 4.8v14.4L19 12z"/>',
  nota: '<path d="M6 3.5h9L19.5 8v12.5h-13.5z"/><path d="M14.5 3.5V8.5h5M9 13h6M9 16.5h6"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.2"/><circle cx="12" cy="12" r="1.6"/>',
  camadas: '<path d="m12 3.5 9 4.7-9 4.7-9-4.7z"/><path d="m3.5 12.8 8.5 4.4 8.5-4.4M3.5 17l8.5 4.4 8.5-4.4"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  lixo: '<path d="M4.5 6.5h15M9.5 6V4h5v2M6.5 6.5l1 13.5h9l1-13.5M10 10.5v6M14 10.5v6"/>',
  seta: '<path d="M4.5 12h15M14 6l6 6-6 6"/>',
  voltar: '<path d="M19.5 12h-15M10 6l-6 6 6 6"/>',
  expandir: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  minimizar: '<path d="M5 12h14"/>',
  som: '<path d="M4 10v4h3.5L12 18.5v-13L7.5 10z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  sincronizar: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3.5v4h-4"/>',
  codigo: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
  lapis: '<path d="M16.8 4.2a2.4 2.4 0 0 1 3.4 3.4L8.5 19.3 4 20.5l1.2-4.5z"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  pasta: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.5l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
  estrela: '<path d="m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  ferramentas: '<path d="M4 8h10M18 8h2M4 16h4M12 16h8"/><circle cx="16" cy="8" r="2.2"/><circle cx="10" cy="16" r="2.2"/>'
};
const icone = (nome, cls) => `<svg class="icone ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ICONES.faisca}</svg>`;
const iconeDaArea = nome => {
  const n = String(nome || '').toLowerCase();
  if (/program|código|codigo|celular|tecnolog/.test(n)) return 'codigo';
  if (/vídeo|video|criação|criacao|rede/.test(n)) return 'play';
  if (/matem|enem|concurso|portugu|ingl|idioma|escrita|estudo/.test(n)) return 'livro';
  if (/sobrancelha|beleza|saúde|saude|profiss/.test(n)) return 'coracao';
  if (/dinheiro|banco|documento|vida/.test(n)) return 'alvo';
  if (/casa|comida|cozinha|roupa/.test(n)) return 'casa';
  return 'faisca';
};
const acento = nome => { let h = 0; for (const ch of String(nome)) h = (h * 31 + ch.charCodeAt(0)) % 5; return 'acento-' + h; };

/* ---------- estado ---------- */
let user = null, axiaLigada = false, googleLigado = false;
let view = 'inicio', param = null;
let fromApp = new URLSearchParams(location.search).get('from') === 'app';
if (fromApp) view = 'conectar';
let googleClientId = window.__AXJ_GOOGLE_CLIENT_ID__ || null;
let googleConfigChecked = !!googleClientId;
let googleScriptPromise = window.__AXJ_GOOGLE_SCRIPT_PROMISE__ || null;
let googleInitialized = false, googleRenderizando = false;

function emptyState() {
  return {
    profile: {}, progress: {}, saved: [], notes: [], projects: [], achievements: [],
    communityPosts: [], assessments: {}, certificates: [], myCourses: [], goals: [],
    prefs: { theme: null, mode: 'praticar', level: 'comecando', memory: true },
    updatedAt: null
  };
}
function loadLocal() {
  try {
    const s = { ...emptyState(), ...JSON.parse(localStorage.getItem('axjlearn-state') || '{}') };
    s.prefs = { ...emptyState().prefs, ...(s.prefs || {}) };
    return s;
  } catch { return emptyState(); }
}
let state = loadLocal();
const certificadoDe = id => (state.certificates || []).find(c => c.courseId === id);
const doneCount = () => Object.entries(state.progress).filter(([k, v]) => v === 'done' && (!k.startsWith('curso:') || certificadoDe(k.slice(6)))).length;
const xp = () => doneCount() * 50 + state.saved.length * 5 + (state.myCourses || []).length * 20;
const meuCurso = id => (state.myCourses || []).find(c => c.id === id);
const cursoCatalogo = id => C.courses.find(c => c.id === id);
const qualquerCurso = id => meuCurso(id) || cursoCatalogo(id);

/* ---------- sincronização honesta ---------- */
let syncEstado = navigator.onLine === false ? 'offline' : 'ok';
let syncTimer = null, syncRetryTimer = null, syncTentativas = 0;
const estadoPendente = () => { try { return !!localStorage.getItem('axjlearn-state-pendente'); } catch { return false; } };
function mostrarSync() {
  const pill = $('#syncPill'); if (!pill) return;
  pill.hidden = !user;
  pill.className = 'sync-pill' + (syncEstado === 'offline' ? ' offline' : syncEstado === 'salvando' ? ' salvando' : '');
  pill.innerHTML = syncEstado === 'offline' ? '<span>Offline · guardado neste aparelho</span>'
    : syncEstado === 'salvando' ? '<span>Salvando…</span>' : '<span>Sincronizado</span>';
  pill.title = syncEstado === 'offline' ? 'Sem conexão agora. Suas coisas estão guardadas neste aparelho e sobem quando a internet voltar.' : 'Progresso, anotações, projetos e preferências ligados à sua conta.';
}
async function api(path, opts) {
  const r = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...(opts || {}) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.erro || data.error || 'Algo deu errado. Tenta de novo.'); e.status = r.status; throw e; }
  return data;
}
async function pushSync() {
  if (!user) return false;
  if (navigator.onLine === false) { syncEstado = 'offline'; mostrarSync(); agendarRetrySync(); return false; }
  syncEstado = 'salvando'; mostrarSync();
  const enviadoEm = state.updatedAt;
  const corpo = JSON.stringify({ state, prefs: state.prefs, updatedAt: state.updatedAt });
  let ok = false;
  try { await api('/api/sync', { method: 'PUT', body: corpo }); ok = true; }
  catch {
    try { await api('/api/state', { method: 'PUT', body: JSON.stringify({ state }) }); ok = true; } catch {}
  }
  if (ok) {
    syncEstado = 'ok'; syncTentativas = 0; clearTimeout(syncRetryTimer);
    try { if (state.updatedAt === enviadoEm) localStorage.removeItem('axjlearn-state-pendente'); } catch {}
    if (estadoPendente()) agendarRetrySync(300);
  } else { syncEstado = 'offline'; agendarRetrySync(); }
  mostrarSync();
  return ok;
}
function agendarRetrySync(ms) {
  clearTimeout(syncRetryTimer);
  const espera = ms || Math.min(60000, 3000 * Math.pow(2, Math.min(syncTentativas++, 4)));
  syncRetryTimer = setTimeout(() => { if (user && estadoPendente()) pushSync(); }, espera);
}
function saveState(imediato) {
  state.updatedAt = Date.now();
  try { localStorage.setItem('axjlearn-state', JSON.stringify(state)); localStorage.setItem('axjlearn-state-pendente', String(state.updatedAt)); } catch {}
  if (!user) return Promise.resolve();
  clearTimeout(syncTimer);
  if (imediato) return pushSync();
  syncTimer = setTimeout(pushSync, 700);
  return Promise.resolve();
}
function mesclarEstado(remoto) {
  if (!remoto || typeof remoto !== 'object') return;
  const local = state, pendente = estadoPendente();
  const base = { ...emptyState(), ...remoto };
  const chave = x => x && typeof x === 'object' ? String(x.id || x.courseId || x.title || JSON.stringify(x)) : String(x);
  for (const campo of ['myCourses', 'goals', 'notes', 'projects', 'saved', 'communityPosts', 'achievements', 'certificates']) {
    const mapa = new Map();
    for (const x of (Array.isArray(base[campo]) ? base[campo] : [])) mapa.set(chave(x), x);
    for (const x of (Array.isArray(local[campo]) ? local[campo] : [])) {
      const k = chave(x);
      if (!mapa.has(k) || pendente) mapa.set(k, x);
    }
    base[campo] = [...mapa.values()];
  }
  base.prefs = { ...emptyState().prefs, ...(remoto.prefs || {}), ...(pendente ? (local.prefs || {}) : {}) };
  base.progress = pendente ? { ...(remoto.progress || {}), ...(local.progress || {}) } : { ...(local.progress || {}), ...(remoto.progress || {}) };
  base.profile = pendente ? { ...(remoto.profile || {}), ...(local.profile || {}) } : { ...(local.profile || {}), ...(remoto.profile || {}) };
  base.updatedAt = Math.max(Number(local.updatedAt) || 0, Number(remoto.updatedAt) || 0) || null;
  state = base;
  try { localStorage.setItem('axjlearn-state', JSON.stringify(state)); } catch {}
}
async function pullSync() {
  if (!user) return;
  try {
    const d = await api('/api/sync');
    if (d && d.state) mesclarEstado(d.state);
    syncEstado = 'ok';
  } catch {
    try { const d = await api('/api/state'); if (d && d.state) mesclarEstado(d.state); syncEstado = 'ok'; }
    catch { syncEstado = 'offline'; }
  }
  mostrarSync();
}
window.addEventListener('online', () => { syncEstado = 'ok'; mostrarSync(); pushSync(); if (typeof sincronizarConversasPendentes === 'function') sincronizarConversasPendentes(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && user) { if (estadoPendente()) pushSync(); if (typeof sincronizarConversasPendentes === 'function') sincronizarConversasPendentes(); } });
window.addEventListener('offline', () => { syncEstado = 'offline'; mostrarSync(); });

/* ---------- tema claro/escuro ---------- */
function temaAtual() { return document.documentElement.dataset.theme === 'escuro' ? 'escuro' : 'claro'; }
function aplicarTema(tema, salvar) {
  document.documentElement.dataset.theme = tema;
  try { localStorage.setItem('axjlearn-theme', tema); } catch {}
  const btn = $('#temaBtn');
  if (btn) { btn.innerHTML = icone(tema === 'escuro' ? 'sol' : 'lua'); btn.setAttribute('aria-label', tema === 'escuro' ? 'Usar tema claro' : 'Usar tema escuro'); }
  if (salvar) { state.prefs.theme = tema; saveState(); }
}

/* ---------- modal, toast, folha ---------- */
let modalFocoAnterior = null;
function modal(html, variante) {
  if (!String(html || '').trim()) { closeModal(); return; }
  if ($('#modalFundo').hidden) modalFocoAnterior = document.activeElement;
  const fundo = $('#modalFundo'), caixa = $('#modalCaixa');
  fundo.className = 'modal-fundo' + (variante === 'login' ? ' login-fundo' : variante === 'folha' ? ' folha-fundo' : '');
  caixa.className = 'modal' + (variante === 'login' ? ' login-flutuante' : variante === 'folha' ? ' folha' : '');
  caixa.setAttribute('aria-label', variante === 'login' ? 'Entrar ou criar conta no AXJLearn' : 'Janela do AXJLearn');
  caixa.innerHTML = html;
  fundo.hidden = false;
  document.body.classList.add('modal-aberto');
  const primeiro = caixa.querySelector('input, button, a[href], [tabindex]');
  if (primeiro) setTimeout(() => { try { primeiro.focus(); } catch {} }, 30);
}
document.addEventListener('keydown', e => {
  const fundo = document.getElementById('modalFundo');
  if (!fundo || fundo.hidden) return;
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key !== 'Tab') return;
  const itens = [...fundo.querySelectorAll('button, input, a[href], textarea, select, [tabindex]:not([tabindex="-1"])')]
    .filter(el => !el.disabled && el.offsetParent !== null);
  if (!itens.length) return;
  const primeiro = itens[0], ultimo = itens[itens.length - 1];
  if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
});
function closeModal() {
  const fundo = $('#modalFundo'), caixa = $('#modalCaixa');
  fundo.hidden = true; fundo.className = 'modal-fundo'; caixa.className = 'modal';
  caixa.removeAttribute('aria-label'); caixa.innerHTML = '';
  document.body.classList.remove('modal-aberto');
  if (modalFocoAnterior && document.contains(modalFocoAnterior)) {
    try { modalFocoAnterior.focus(); } catch {}
  }
  modalFocoAnterior = null;
}
window.closeModal = closeModal;
let toastTimer = null;
function toast(msg) {
  const el = $('#toast'), texto = String(msg || '').trim();
  if (!el || !texto) { if (el) { el.hidden = true; el.textContent = ''; } return; }
  el.textContent = texto; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; el.textContent = ''; }, 3800);
}
function continueOnSite() {
  fromApp = false;
  const url = new URL(location.href);
  url.searchParams.delete('from');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  view = user ? 'inicio' : 'apresentacao'; param = null;
  closeModal(); render();
}
window.continueOnSite = continueOnSite;
$('#modalFundo').addEventListener('click', e => {
  if (e.target.id !== 'modalFundo') return;
  if ($('#continuarSite')) continueOnSite(); else closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || $('#modalFundo').hidden) return;
  if ($('#continuarSite')) continueOnSite(); else closeModal();
});

/* ---------- anexos: imagem/documento com prévia ---------- */
let anexosPendentes = [];      /* compositor principal (pergunta/chat) */
let anexosBolha = [];
let destinoAnexo = 'principal';
function lerArquivo(file) {
  return new Promise(resolve => {
    const base = { name: file.name, type: file.type || 'application/octet-stream', size: file.size };
    if (file.size > 6 * 1024 * 1024) { resolve({ ...base, erro: 'Arquivo grande demais (máx. 6 MB).' }); return; }
    if (file.type.startsWith('image/')) {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const escala = Math.min(1, 1024 / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * escala); cv.height = Math.round(img.height * escala);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          resolve({ ...base, dataUrl: cv.toDataURL('image/jpeg', .82) });
        } catch { resolve({ ...base, erro: 'Não consegui ler essa imagem.' }); }
        URL.revokeObjectURL(url);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve({ ...base, erro: 'Não consegui ler essa imagem.' }); };
      img.src = url;
      return;
    }
    if (/text|json|csv|markdown/.test(file.type) || /\.(txt|md|csv|json)$/i.test(file.name)) {
      const leitor = new FileReader();
      leitor.onload = () => resolve({ ...base, text: String(leitor.result || '').slice(0, 20000) });
      leitor.onerror = () => resolve({ ...base, erro: 'Não consegui ler esse documento.' });
      leitor.readAsText(file);
      return;
    }
    /* PDF/Word: vai como anexo nomeado; leitura no cliente não é fingida */
    resolve({ ...base, note: 'Documento anexado. A leitura do conteúdo depende da AXIA no servidor.' });
  });
}
function renderAnexos() {
  const desenhar = (lista, caixaId) => {
    const caixa = document.getElementById(caixaId); if (!caixa) return;
    caixa.hidden = !lista.length;
    caixa.innerHTML = lista.map((a, i) => `<span class="anexo-chip">
      ${a.dataUrl ? `<img src="${a.dataUrl}" alt="">` : `<span class="anexo-icone">${icone(a.type && a.type.startsWith('image/') ? 'imagem' : 'nota')}</span>`}
      <span>${esc(a.name)}${a.erro ? ' · ' + esc(a.erro) : ''}</span>
      <button type="button" data-remover-anexo="${caixaId}:${i}" aria-label="Remover anexo ${esc(a.name)}">${icone('fechar')}</button></span>`).join('');
    caixa.querySelectorAll('[data-remover-anexo]').forEach(b => b.onclick = () => {
      const [id, idx] = b.dataset.removerAnexo.split(':');
      (id === 'bolhaAnexos' ? anexosBolha : anexosPendentes).splice(+idx, 1);
      renderAnexos();
    });
  };
  desenhar(anexosPendentes, 'anexosPrevia');
  desenhar(anexosBolha, 'bolhaAnexos');
}
function pedirAnexo(destino) {
  destinoAnexo = destino || 'principal';
  const input = $('#anexoInput');
  input.value = '';
  input.click();
}
$('#anexoInput').addEventListener('change', async e => {
  const arquivos = [...e.target.files].slice(0, 4);
  if (!arquivos.length) return;
  const lidos = await Promise.all(arquivos.map(lerArquivo));
  const lista = destinoAnexo === 'bolha' ? anexosBolha : anexosPendentes;
  lista.push(...lidos.filter(a => !a.erro));
  const comErro = lidos.find(a => a.erro);
  if (comErro) toast(comErro.erro);
  renderAnexos();
});
const anexosParaEnvio = lista => lista.map(a => ({ name: a.name, type: a.type, size: a.size, dataUrl: a.dataUrl || null, text: a.text || null, note: a.note || null }));

/* ---------- falar (Web Speech, quando houver) ---------- */
function ligarMicrofone(btn, campo) {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!btn || !campo) return;
  if (!Rec) { btn.hidden = true; return; }
  let rec = null;
  btn.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new Rec();
    rec.lang = 'pt-BR'; rec.interimResults = true;
    btn.classList.add('gravando');
    btn.setAttribute('aria-label', 'Parar de ouvir');
    rec.onresult = ev => {
      let texto = '';
      for (const r of ev.results) texto += r[0].transcript;
      campo.value = texto;
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    };
    rec.onend = rec.onerror = () => { btn.classList.remove('gravando'); btn.setAttribute('aria-label', 'Falar em vez de escrever'); rec = null; };
    try { rec.start(); } catch { rec = null; btn.classList.remove('gravando'); }
  };
}
function ouvirTexto(texto) {
  if (!('speechSynthesis' in window) || !texto) { toast('Ouvir não está disponível neste aparelho.'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(texto).replace(/[*#_>`]/g, ''));
  u.lang = 'pt-BR';
  speechSynthesis.speak(u);
}

/* ---------- AXIA: contexto, regra e transporte ---------- */
let contextoAtual = { modo: 'cotidiano', tela: 'inicio' };
function setContexto(ctx) { contextoAtual = { modo: 'cotidiano', ...ctx }; atualizarBolha(); }
function contextoCurso(c, parte) { return { modo: 'curso', tela: 'curso', curso: c.title, aula: parte || '' }; }
function contextoTexto(ctx) {
  ctx = ctx || contextoAtual;
  if (ctx.modo === 'curso') return 'Curso: ' + (ctx.curso || '') + (ctx.aula ? ' · ' + ctx.aula : '') + ' · eu guio, não dou resposta pronta';
  if (ctx.modo === 'avaliacao') return 'Avaliação final · dicas sim, resposta pronta não';
  if (ctx.modo === 'guia') return 'Guia: ' + (ctx.guia || '') + ' · pergunta sem vergonha';
  if (ctx.modo === 'pratica') return 'Prática guiada · um passo de cada vez';
  if (['estudo', 'estudos', 'trabalho'].includes(ctx.modo)) return 'Meus Estudos' + (ctx.disciplina ? ': ' + ctx.disciplina : '') + (ctx.material ? ' · ' + ctx.material : '') + ' · eu guio, não dou resposta pronta';
  return 'Conversa livre · pergunta do seu jeito';
}
/* Resposta local honesta, só quando a AXIA não está ligada no servidor.
   Mantém a regra: em curso, guia com perguntas; no dia a dia, direto. */
function localAxiaReply(texto, ctx) {
  const t = String(texto || '').toLowerCase();
  const emCurso = ctx && ['curso', 'avaliacao', 'guia', 'pratica', 'estudo', 'estudos', 'trabalho'].includes(ctx.modo);
  if (emCurso) {
    if (/(resposta|responde|faz pra mim|qual é|quanto dá|me dá)/.test(t))
      return 'Eu não vou te dar a resposta na lata, porque aí você não aprende de verdade. Vamos por partes: o que você já tentou até aqui? Me conta seu raciocínio, mesmo incompleto, que eu te dou a próxima dica.';
    if (/(não entendi|nao entendi|travei|difícil|dificil)/.test(t))
      return 'Sem problema, travar faz parte. Vamos diminuir o passo: qual é a primeira coisinha dessa parte que você consegue me explicar com suas palavras? A partir daí eu explico com um exemplo diferente.';
    return 'Boa pergunta. Antes de eu explicar, me diz: o que você acha que acontece aqui? Tenta do seu jeito, sem medo de errar, que eu guio a partir da sua tentativa.';
  }
  if (/(^|\b)(oi|olá|ola|bom dia|boa tarde|boa noite)\b/.test(t)) return 'Oi! Que bom te ver. Me conta: o que você quer aprender ou resolver hoje?';
  if (/arroz/.test(t)) return 'Arroz soltinho: 1 xícara de arroz pra 2 de água quente, refoga no alho, ferve, abaixa o fogo, tampa 12 a 15 minutos e espera 5 tampado antes de soltar com o garfo. Quer que eu te acompanhe passo a passo no guia?';
  if (/pix/.test(t)) return 'Pix com segurança: confere nome de quem recebe e valor antes de confirmar, e nunca passa código que chega por SMS pra ninguém. Se o nome estiver diferente do esperado, para e confere.';
  if (/(obrigad|valeu)/.test(t)) return 'Imagina. Tô aqui com você. Quer continuar no que estava fazendo ou começar outra coisa?';
  return 'Entendi. Me conta um pouquinho mais do que você precisa, do seu jeito mesmo, que eu te ajudo direto — e se virar curso, eu monto o caminho com você.';
}
const LIMITACAO_LOCAL = 'Resposta local de demonstração: a AXIA completa ainda não está ligada no servidor deste site.';
async function streamAxia(messages, ctx, attachments, onDelta) {
  const r = await fetch('/api/axia/stream', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, context: ctx, contexto: ctx, attachments: attachments || [] })
  });
  if (!r.ok || !r.body || !r.body.getReader) { const e = new Error('stream indisponível'); e.status = r.status; throw e; }
  const leitor = r.body.getReader(), dec = new TextDecoder();
  let buffer = '', texto = '', limitation = null, provider = null;
  const processar = bloco => {
    for (const linha of bloco.split('\n')) {
      const limpa = linha.trim();
      if (!limpa.startsWith('data:')) continue;
      const dado = limpa.slice(5).trim();
      if (!dado || dado === '[DONE]') continue;
      let d; try { d = JSON.parse(dado); } catch { continue; }
      if (d.type === 'error' || d.error) throw new Error(d.error || d.message || 'A AXIA tropeçou no meio da resposta.');
      const delta = d.delta != null ? d.delta : (d.type === 'delta' ? (d.text || d.content || '') : '');
      if (delta) { texto += delta; if (onDelta) onDelta(texto); }
      if (d.type === 'done' || d.done) { limitation = d.limitation || limitation; provider = d.provider || provider; if (d.text && !texto) texto = d.text; }
    }
  };
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    buffer += dec.decode(value, { stream: true });
    const blocos = buffer.split('\n\n');
    buffer = blocos.pop();
    blocos.forEach(processar);
  }
  if (buffer.trim()) processar(buffer);
  if (!texto) throw new Error('A AXIA não respondeu agora.');
  return { text: texto, limitation, provider };
}
async function askAxia(messages, ctx, attachments, onDelta) {
  ctx = ctx || contextoAtual;
  let parcial = '';
  try {
    return await streamAxia(messages, ctx, attachments, t => { parcial = t; if (onDelta) onDelta(t); });
  } catch (errStream) {
    if (parcial) return { text: parcial, limitation: 'A conexão cortou no meio da resposta; o que chegou está aí em cima.', provider: null };
    try {
      const d = await api('/api/axia/chat', {
        method: 'POST',
        body: JSON.stringify({ messages, context: ctx, contexto: ctx, attachments: attachments || [] })
      });
      const texto = d.text || d.reply || '';
      if (!texto) throw new Error('A AXIA não respondeu agora. Tenta de novo em instantes.');
      if (onDelta) onDelta(texto);
      return { text: texto, limitation: d.limitation || null, provider: d.provider || null };
    } catch (err) {
      if (err.status === 503 || /ligada no servidor|não está ligada|nao esta ligada/i.test(err.message)) {
        const texto = localAxiaReply(messages[messages.length - 1].content, ctx);
        if (onDelta) onDelta(texto);
        return { text: texto, limitation: LIMITACAO_LOCAL, provider: 'local' };
      }
      throw err;
    }
  }
}
function formatarTexto(texto) {
  return esc(texto)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/^[-•] (.+)$/gm, '• $1')
    .replace(/\n/g, '<br>');
}
/* Explicação ilustrada contextual na resposta da AXIA: combina personagem,
   objeto, cenário e sequência a partir do texto/passos reais da resposta.
   Fica dentro da conversa (chat completo e bolha), sem seção separada. */
const ilustradasMsgHtml = m => {
  if (!window.AXJ_ILUSTRADAS || m.role === 'user' || !m.content || m.content.trim().length < 60) return '';
  const primeiraFrase = m.content.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)[0] || 'esta explicação';
  let hash = 0; for (let i = 0; i < m.content.length; i++) hash = (hash * 31 + m.content.charCodeAt(i)) >>> 0;
  return window.AXJ_ILUSTRADAS.opcoes({
    contexto: 'chat-axia',
    chave: 'msg-' + hash.toString(36),
    titulo: primeiraFrase.length > 64 ? primeiraFrase.slice(0, 63).trim() + '…' : primeiraFrase,
    texto: m.content,
    passos: window.AXJ_ILUSTRADAS.extrairPassos(m.content),
  });
};
const msgHtml = m => `<div class="msg ${m.role === 'user' ? 'eu' : 'axia'}">${(m.attachments || []).filter(a => /^data:image\/(png|jpe?g|gif|webp);base64,/.test(String(a.dataUrl || ''))).map(a => `<img class="msg-anexo" src="${esc(a.dataUrl)}" alt="Anexo ${esc(a.name || '')}">`).join('')}${formatarTexto(m.content)}${m.limitation ? `<span class="limitacao">${esc(m.limitation)}</span>` : ''}${ilustradasMsgHtml(m)}</div>`;

/* ---------- conversas (sincronizadas, com cópia local) ---------- */
let conversas = [];
try { conversas = JSON.parse(localStorage.getItem('axjlearn-conversas') || '[]'); } catch { conversas = []; }
if (!Array.isArray(conversas)) conversas = [];
let conversaAtivaId = null;
try { conversaAtivaId = localStorage.getItem('axjlearn-conversa-ativa') || (conversas[0] && conversas[0].id) || null; } catch { conversaAtivaId = conversas[0] ? conversas[0].id : null; }
let conversasServidorOk = null, conversasRetryTimer = null, conversasTentativas = 0;
const msgChave = m => m.id || [m.role, m.at || '', m.content].join('|');
function unirMensagens(a, b) {
  const mapa = new Map();
  for (const m of [...(a || []), ...(b || [])]) if (m && m.content) mapa.set(msgChave(m), m);
  return [...mapa.values()].sort((x, y) => (Number(x.at) || 0) - (Number(y.at) || 0)).slice(-200);
}
function salvarConversasLocal() {
  try {
    const leves = conversas.slice(0, 50).map(c => ({ ...c, messages: (c.messages || []).map(m => ({ ...m, attachments: (m.attachments || []).map(a => ({ name: a.name })) })) }));
    localStorage.setItem('axjlearn-conversas', JSON.stringify(leves));
    if (conversaAtivaId) localStorage.setItem('axjlearn-conversa-ativa', conversaAtivaId);
  } catch {}
}
const conversaAtiva = () => conversas.find(c => c.id === conversaAtivaId) || null;
function novaConversa(titulo, fixaId) {
  const c = { id: fixaId || uid('conv'), title: titulo || 'Conversa nova', messages: [], updatedAt: Date.now(), serverId: null, pendente: true };
  conversas.unshift(c); conversaAtivaId = c.id; salvarConversasLocal();
  return c;
}
function conversaBolha() {
  let c = conversas.find(x => x.id === 'bolha-axia' || x.serverId === 'bolha-axia');
  if (!c) {
    c = { id: 'bolha-axia', title: 'AXIA do canto', messages: [], updatedAt: Date.now(), serverId: null, pendente: false };
    try {
      const antigas = JSON.parse(localStorage.getItem('axjlearn-bolha') || '[]');
      if (Array.isArray(antigas) && antigas.length) { c.messages = antigas; c.pendente = true; }
    } catch {}
    conversas.unshift(c);
  }
  return c;
}
function registrarMensagem(c, m) {
  const msg = { id: uid('msg'), at: Date.now(), ...m };
  c.messages = unirMensagens(c.messages, [msg]);
  c.updatedAt = Date.now(); c.pendente = true;
  salvarConversasLocal(); /* salva ANTES de qualquer rede: cair a conexão não apaga a pergunta */
  return msg;
}
async function carregarConversas() {
  if (!user) return;
  try {
    const d = await api('/api/conversations');
    const lista = Array.isArray(d) ? d : (d.conversations || d.items || []);
    conversasServidorOk = true;
    const locais = new Map(conversas.map(c => [c.serverId || c.id, c]));
    for (const remota of lista) {
      const local = locais.get(remota.id);
      if (local) {
        local.serverId = remota.id;
        local.messages = unirMensagens(remota.messages, local.messages);
        local.updatedAt = Math.max(Number(local.updatedAt) || 0, Number(remota.updatedAt) || 0);
        if (!local.pendente) local.title = remota.title || local.title;
        locais.delete(remota.id);
      } else {
        conversas.push({ id: remota.id, serverId: remota.id, title: remota.title || 'Conversa', messages: remota.messages || [], updatedAt: remota.updatedAt || Date.now(), pendente: false });
      }
    }
    conversas.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!conversaAtiva()) conversaAtivaId = conversas[0] ? conversas[0].id : null;
    salvarConversasLocal();
  } catch { conversasServidorOk = false; }
  sincronizarConversasPendentes();
}
function agendarRetryConversas() {
  clearTimeout(conversasRetryTimer);
  const espera = Math.min(60000, 3000 * Math.pow(2, Math.min(conversasTentativas++, 4)));
  conversasRetryTimer = setTimeout(sincronizarConversasPendentes, espera);
}
async function sincronizarConversa(c) {
  salvarConversasLocal();
  if (!user || !c.messages.length) return true;
  try {
    const id = c.serverId || c.id;
    const d = await api('/api/conversations', { method: 'POST', body: JSON.stringify({ id, title: c.title, messages: c.messages, updatedAt: c.updatedAt }) });
    const criada = d.conversation || d;
    if (criada && criada.id) c.serverId = criada.id;
    c.pendente = false; conversasServidorOk = true; conversasTentativas = 0;
    salvarConversasLocal();
    return true;
  } catch { c.pendente = true; conversasServidorOk = false; salvarConversasLocal(); agendarRetryConversas(); return false; }
}
async function sincronizarConversasPendentes() {
  if (!user) return;
  for (const c of conversas.filter(x => x.pendente && x.messages.length)) await sincronizarConversa(c);
}
async function apagarConversa(c) {
  conversas = conversas.filter(x => x.id !== c.id);
  if (conversaAtivaId === c.id) conversaAtivaId = conversas[0] ? conversas[0].id : null;
  salvarConversasLocal();
  const id = c.serverId || c.id;
  if (id) { try { await api('/api/conversations/' + encodeURIComponent(id), { method: 'DELETE' }); } catch {} }
}

/* ---------- memória autorizada ---------- */
let memoriaServidorOk = null;
async function carregarMemoria() {
  if (!user) return;
  try {
    const d = await api('/api/memory');
    memoriaServidorOk = true;
    const ligado = d.enabled != null ? d.enabled : (d.memoryEnabled != null ? d.memoryEnabled : (d.memory && d.memory.enabled));
    if (typeof ligado === 'boolean') state.prefs.memory = ligado;
  } catch { memoriaServidorOk = false; }
}
async function definirMemoria(ligado) {
  state.prefs.memory = ligado;
  saveState();
  try {
    await api('/api/memory', { method: 'PUT', body: JSON.stringify({ enabled: ligado }) });
    memoriaServidorOk = true;
    return true;
  } catch { memoriaServidorOk = false; return false; }
}

/* ---------- plano universal de aprendizagem ---------- */
function normalizarPlano(bruto, objetivo) {
  const p = (bruto && (bruto.plan || bruto.plano)) || bruto || {};
  const lista = v => Array.isArray(v) ? v : [];
  const texto = v => typeof v === 'string' ? v : (v && (v.titulo || v.title || v.descricao || v.description || v.texto)) || '';
  const modulosBrutos = lista(p.modulos || p.modules || p.etapas || p.steps);
  const modulos = modulosBrutos.map((m, i) => {
    const aulasBrutas = lista(m.aulas || m.lessons || m.topicos || m.topics);
    return {
      titulo: texto(m) || ('Módulo ' + (i + 1)),
      descricao: m.descricao || m.description || '',
      aulas: (aulasBrutas.length ? aulasBrutas : [m]).map((a, j) => ({
        titulo: texto(a) || ('Aula ' + (j + 1)),
        tipo: a.tipo || a.type || 'aula',
        duracao: a.duracao || a.duration || '',
        conteudo: a.conteudo || a.content || a.descricao || a.description || ''
      }))
    };
  }).filter(m => m.aulas.length);
  const diag = p.diagnostico || p.diagnosis || {};
  return {
    title: p.titulo || p.title || ('Aprender: ' + objetivo),
    desc: p.descricao || p.description || p.resumo || p.summary || '',
    diagnostico: {
      nivel: diag.nivel || diag.level || '',
      tempo: diag.tempo || diag.time || diag.duracao || '',
      jeito: diag.jeito || diag.mode || diag.formato || '',
      observacao: diag.observacao || diag.note || diag.texto || ''
    },
    modulos,
    exercicio: texto(p.exercicio || p.exercise || p.pratica || ''),
    projeto: texto(p.projeto || p.project || ''),
    avaliacao: texto(p.avaliacao || p.assessment || p.demonstracao || '')
  };
}
let gerandoObjetivo = '';
async function gerarPlano(objetivo, attachments) {
  objetivo = String(objetivo || '').trim();
  if (!objetivo) return;
  if (!user) {
    try { sessionStorage.setItem('axjlearn-objetivo-pendente', objetivo); } catch {}
    openAccount('register');
    toast('Cria sua conta grátis que a AXIA já monta seu plano.');
    return;
  }
  gerandoObjetivo = objetivo;
  view = 'gerando'; param = null; render();
  try {
    const d = await api('/api/learning/plan', {
      method: 'POST',
      body: JSON.stringify({ goal: objetivo, level: state.prefs.level, mode: state.prefs.mode, attachments: attachments || [] })
    });
    const plano = normalizarPlano(d, objetivo);
    if (!plano.modulos.length) throw new Error('plano vazio');
    const curso = {
      id: uid('meu'), title: plano.title, desc: plano.desc, goal: objetivo,
      area: 'Meu curso', level: plano.diagnostico.nivel || 'Do seu jeito',
      lessons: plano.modulos.reduce((n, m) => n + m.aulas.length, 0),
      plano, provider: d.provider || null, limitation: d.limitation || null,
      createdAt: Date.now(), progress: {}
    };
    state.myCourses = [curso, ...(state.myCourses || [])];
    if (!state.goals.includes(objetivo)) state.goals = [objetivo, ...state.goals].slice(0, 12);
    await saveState(true);
    anexosPendentes = [];
    go('curso', curso.id);
    toast('Plano criado. Bora começar?');
  } catch (err) {
    view = 'plano-erro'; param = objetivo; render();
  }
}

/* ---------- componentes ---------- */
const googleSkeleton = () => `<div class="google-esqueleto" role="status" aria-label="Carregando Entrar com Google"><span class="google-g" aria-hidden="true">G</span><span>Continuar com o Google</span><span class="google-esqueleto-brilho" aria-hidden="true"></span></div>`;
function campoInteligenteHtml(id, placeholder) {
  return `<form class="campo-inteligente" id="${id}">
    <label class="sr" for="${id}Texto">O que você quer aprender?</label>
    <textarea id="${id}Texto" rows="2" placeholder="${esc(placeholder)}"></textarea>
    <div class="anexos-previa" id="anexosPrevia" ${anexosPendentes.length ? '' : 'hidden'}></div>
    <div class="campo-barra">
      <button type="button" class="icone-btn" data-anexar aria-label="Anexar imagem ou documento">${icone('clipe')}</button>
      <button type="button" class="icone-btn" data-microfone aria-label="Falar em vez de escrever">${icone('microfone')}</button>
      <span class="espaco"></span>
      <div class="campo-modo" role="group" aria-label="Jeito de aprender">
        ${[['praticar', 'Praticar'], ['conversar', 'Conversar'], ['ler', 'Ler'], ['ouvir', 'Ouvir']].map(([v, r]) =>
          `<button type="button" data-modo="${v}" class="${state.prefs.mode === v ? 'ativo' : ''}" aria-pressed="${state.prefs.mode === v}">${r}</button>`).join('')}
      </div>
      <button type="submit" class="btn btn-enviar" aria-label="Enviar pra AXIA">${icone('enviar')}</button>
    </div>
  </form>`;
}
function perguntaHeroHtml(titulo, lead) {
  const sugestoes = (C.suggestions || []).slice(0, 4);
  return `<section class="pergunta-hero">
    <span class="eyebrow"><i></i> AXJLearn · Cursos Livres · tudo gratuito</span>
    <h1>${titulo}</h1>
    <p class="lead">${lead}</p>
    ${campoInteligenteHtml('formPergunta', 'Ex.: quero aprender violão do zero, praticando um pouquinho por dia…')}
    <div class="sugestoes" aria-label="Exemplos de pergunta">
      ${sugestoes.map(s => `<button type="button" data-sugestao="${esc(s)}">${esc(s)}</button>`).join('')}
    </div>
    <div class="garantias">
      <span>${icone('check')} Sem pagamento</span>
      <span>${icone('check')} Sem cartão</span>
      <span>${icone('check')} Qualquer assunto</span>
      <span>${icone('check')} Site + aplicativo</span>
    </div>
  </section>`;
}
function courseCard(c, i) {
  const meu = !!meuCurso(c.id);
  const done = !!certificadoDe(c.id);
  const saved = state.saved.includes('curso:' + c.id);
  const feitas = meu ? Object.values(c.progress || {}).filter(v => v === 'done').length : 0;
  const pct = meu && c.lessons ? Math.round(feitas / c.lessons * 100) : 0;
  const emDesenvolvimento = !meu && c.status && c.status !== 'publicado';
  return `<article class="cartao ${acento(c.area || c.title)}">
    <div class="cartao-arte" aria-hidden="true">${icone(iconeDaArea((c.area || '') + ' ' + c.title))}<span class="cartao-arte-num">${meu ? 'MEU CURSO' : String((i || 0) + 1).padStart(2, '0')}</span></div>
    <div class="cartao-topo"><span class="area">${esc(c.area || 'Curso')}</span><span class="selo">${emDesenvolvimento ? 'EM DESENVOLVIMENTO' : 'GRÁTIS'}</span></div>
    <h3>${esc(c.title)}</h3><p>${esc(c.desc || '')}</p>
    ${meu ? `<div class="barra-progresso" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso do curso"><i style="width:${pct}%"></i></div>` : ''}
    <div class="rodape"><span>${c.lessons ? c.lessons + ' aulas' : 'aulas em preparação'}</span><span class="ponto"></span><span>${esc(c.level || '')}</span>
    ${done ? `<span class="feito-tag">${icone('premio')} certificado</span>` : meu && feitas ? `<span class="feito-tag">${icone('check')} ${feitas} feita${feitas > 1 ? 's' : ''}</span>` : ''}</div>
    <div class="acoes"><button class="btn" data-course="${c.id}">${meu && feitas ? 'Continuar' : done ? 'Revisar curso' : emDesenvolvimento ? 'Ver o curso' : 'Começar grátis'}</button>
    <button class="btn secundario" data-save="curso:${c.id}" aria-pressed="${saved}">${saved ? 'Salvo' : 'Salvar'}</button></div>
  </article>`;
}
function guideCard(g) {
  const done = state.progress['guia:' + g.id] === 'done';
  const saved = state.saved.includes('guia:' + g.id);
  return `<article class="cartao ${acento(g.area)}">
    <div class="cartao-arte" aria-hidden="true">${icone(iconeDaArea(g.area + ' ' + g.title))}<span class="cartao-arte-num">${g.steps.length} PASSOS</span></div>
    <div class="cartao-topo"><span class="area">${esc(g.area)}</span><span class="selo">${g.minutes} MIN</span></div>
    <h3>${esc(g.title)}</h3>
    <p>Passo a passo, um de cada vez, sem vergonha.${done ? ' <strong>Você já fez.</strong>' : ''}</p>
    <div class="acoes"><button class="btn" data-guide="${g.id}">${done ? 'Ver de novo' : 'Me ensina'} ${icone('seta')}</button>
    <button class="btn secundario" data-save="guia:${g.id}" aria-pressed="${saved}">${saved ? 'Salvo' : 'Salvar'}</button></div>
  </article>`;
}
function pageHead(selo, titulo, sub) {
  return `<header class="pagina-cabeca"><span class="eyebrow"><i></i> ${selo}</span><h1>${titulo}</h1><p>${sub}</p></header>`;
}
function footer() {
  return `<footer class="rodape-site">
    <div class="rodape-marca"><span class="placa-logo mini"><img src="/assets/logo-axjlearn.jpg" alt=""></span>
    <div><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></div></div>
    <p>Aprende qualquer coisa, do seu jeito — no site, no aplicativo e na bolha. Tudo gratuito, sem pagamento.</p>
    <nav aria-label="Rodapé"><a href="/privacidade">Política de Privacidade</a><span aria-hidden="true">·</span><span>Desenvolvido por AXJ Creative</span></nav>
  </footer>`;
}
const vazioHtml = (iconeNome, titulo, texto, botao) => `<div class="vazio">${icone(iconeNome)}<h3>${titulo}</h3><p>${texto}</p>${botao || ''}</div>`;

/* ---------- telas ---------- */
const views = {
  apresentacao() {
    const guias = C.guides.slice(0, 5);
    return `
    ${perguntaHeroHtml('O que você quer <em>aprender hoje?</em>',
      'Escreve, fala ou manda uma foto do que você quer aprender — qualquer assunto, mesmo do absoluto zero. A <strong>AXIA</strong>, sua professora particular, monta o caminho no seu ritmo e fica com você até dentro de outros aplicativos.')}
    <div class="acoes" style="margin-top:22px">
      <button class="btn grande" data-conta="register">Criar conta grátis ${icone('seta')}</button>
      <div id="googleArea" class="google-area" style="margin-top:0" aria-busy="true">${googleSkeleton()}</div>
      <button class="btn secundario grande" data-conta="login">Já tenho conta</button>
    </div>
    <div class="faixa-areas" aria-label="Assuntos pra começar">
      ${[['codigo', 'Programação'], ['livro', 'ENEM e concursos'], ['play', 'Edição de vídeo'], ['coracao', 'Beleza e profissões'], ['alvo', 'Dinheiro'], ['casa', 'Vida real']].map(([i, t]) =>
        `<span>${icone(i)} ${t}</span>`).join('')}
    </div>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Como funciona</span><h2>Você pergunta. <em>A AXIA monta.</em></h2></div></div>
      <div class="como-funciona">
        <article><b class="passo">1</b><h3>Conta seu objetivo</h3><p>“Quero passar no concurso”, “quero tocar violão”, “quero aprender a cozinhar”. Do seu jeito, sem termo técnico.</p></article>
        <article><b class="passo">2</b><h3>Recebe seu plano</h3><p>Diagnóstico, módulos, aulas, exercício e projeto — do zero ao avançado, no jeito que você aprende: lendo, ouvindo, praticando ou conversando.</p></article>
        <article><b class="passo">3</b><h3>Aprende com companhia</h3><p>Travou? Ela muda o exemplo. No aplicativo Android, a bolha da AXIA acompanha você dentro de outros apps, esperando cada passo.</p></article>
      </div>
    </section>

    <section class="secao mae-teaser revelar" id="secao-mae">
      <div>
        <span class="eyebrow"><i></i> Seção especial</span>
        <h2>Mãe, como faz?</h2>
        <p>Coisas simples do dia a dia que muita gente não sabe porque ninguém ensinou. Aqui ensina como mãe: com paciência, passo a passo, sem rir de você.</p>
        <button class="btn grande" data-conta="register">Quero aprender sem vergonha</button>
      </div>
      <ul class="mae-lista">
        ${guias.map((g, i) => `<li><span class="num">${String(i + 1).padStart(2, '0')}</span><div><b>${esc(g.title)}</b><small>${esc(g.area)} · ${g.steps.length} passos</small></div>${icone('seta')}</li>`).join('')}
        <li><span class="num">+</span><div><b>E muito mais da vida real</b><small>banco, Pix, documentos, casa, celular, trabalho…</small></div></li>
      </ul>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Cursos livres</span><h2>Começa por um assunto. <em>Ou inventa o seu.</em></h2></div></div>
      <div class="grade">${C.courses.slice(0, 6).map(courseCard).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Já estou estudando</span><h2>Modo Imersão — <em>Meus Estudos</em></h2></div></div>
      <p class="sub" style="max-width:68ch">Já faz faculdade, escola, curso técnico ou qualquer formação? Cadastra instituição, disciplinas, grade, materiais, provas e trabalhos: a AXIA vira tua professora particular dentro da tua rotina — resumo, flashcards, simulado, revisão espaçada e cronograma, sem dar resposta pronta em avaliação.</p>
      <div class="acoes"><button class="btn grande" data-conta="register">Começar grátis ${icone('seta')}</button></div>
    </section>

    <section class="secao revelar">
      <h2>Perguntas de quem chega</h2>
      <details class="faq"><summary>É grátis mesmo? Tem pagamento escondido?</summary><p>É grátis. Não tem curso pago, assinatura, checkout nem cobrança dentro do AXJLearn.</p></details>
      <details class="faq"><summary>Preciso baixar o aplicativo?</summary><p>Não. O site funciona sozinho no celular e no computador. O aplicativo Android entra como companheiro, com a bolha da AXIA sobre outros aplicativos — os dois ligados na mesma conta.</p></details>
      <details class="faq"><summary>E se eu não souber nada do assunto?</summary><p>Melhor ainda: é pra você. A AXIA começa do absoluto zero e adapta o caminho ao seu ritmo. Certificado só sai depois que você demonstra que aprendeu — nada de enfeite.</p></details>
      <details class="faq"><summary>Posso perguntar coisa “boba”?</summary><p>Pode e deve. A seção “Mãe, como faz?” existe exatamente pra isso.</p></details>
    </section>

    <section class="cta-final revelar">
      <span class="placa-logo grande"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo do AXJLearn"></span>
      <h2>Seu próximo passo começa<br>com <em>uma pergunta.</em></h2>
      <p>Cria sua conta grátis e conta pra AXIA o que você quer aprender hoje.</p>
      <div class="acoes" style="justify-content:center">
        <button class="btn grande" data-conta="register">Criar conta grátis ${icone('seta')}</button>
        <button class="btn secundario grande" data-conta="login">Já tenho conta</button>
      </div>
    </section>
    ${footer()}`;
  },

  inicio() {
    const nome = user ? user.name.split(' ')[0] : '';
    const feitos = doneCount();
    const meuEmAndamento = (state.myCourses || []).find(c => Object.values(c.progress || {}).some(v => v === 'done')) || (state.myCourses || [])[0];
    const proximoGuia = C.guides.find(g => state.progress['guia:' + g.id] !== 'done');
    const proximoCurso = C.courses.find(c => !certificadoDe(c.id));
    const total = C.guides.length + C.courses.length + (state.myCourses || []).length;
    const pct = Math.min(100, Math.round(feitos / Math.max(1, total) * 100));
    const recomendados = C.courses.filter(c => !certificadoDe(c.id)).slice(2, 6);
    return `
    ${perguntaHeroHtml(feitos ? `Continua, ${esc(nome)}. <em>O que vem agora?</em>` : `Oi, ${esc(nome)}. <em>O que você quer aprender hoje?</em>`,
      'Escreve, fala ou anexa uma imagem/documento. A AXIA monta um plano pra qualquer assunto — ou conversa com você, sem roteiro fixo.')}

    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Continuar aprendendo</span><h2>Seu próximo passo</h2></div>
      <button class="link-seta" data-nav="espaco">Meu espaço ${icone('seta')}</button></div>
      <div class="continuar-grade">
        ${meuEmAndamento ? `<article class="continuar-card axia-card">
          <span class="area">Meu curso · feito pra você</span>
          <h3>${esc(meuEmAndamento.title)}</h3>
          <p>${esc(meuEmAndamento.desc || meuEmAndamento.goal || '')}</p>
          <div class="acoes"><button class="btn" data-course="${meuEmAndamento.id}">Continuar curso</button></div>
        </article>` : `<article class="continuar-card axia-card">
          <span class="area">AXIA · sua professora</span>
          <h3>Cria seu primeiro curso</h3>
          <p>Conta qualquer assunto na pergunta aqui em cima e a AXIA monta o plano completo pra você.</p>
          <div class="acoes"><button class="btn" data-nav="axia">Conversar com a AXIA</button></div>
        </article>`}
        ${proximoGuia ? `<article class="continuar-card mae-card">
          <span class="area">Mãe, como faz? · ${esc(proximoGuia.area)}</span>
          <h3>${esc(proximoGuia.title)}</h3>
          <p>${proximoGuia.steps.length} passos · uns ${proximoGuia.minutes} min · sem vergonha</p>
          <div class="acoes"><button class="btn escuro" data-guide="${proximoGuia.id}">Me ensina agora</button>
          <button class="btn secundario" data-nav="vida">Todos os guias</button></div>
        </article>` : ''}
        <article class="continuar-card estudos-card">
          <span class="area">Já estou estudando · Modo Imersão</span>
          <h3>Meus Estudos</h3>
          <p>Tua formação de verdade: disciplinas, grade, materiais, provas, trabalhos e prazos — com a AXIA acompanhando e sincronizando com o aplicativo.</p>
          <div class="acoes"><button class="btn" data-nav="estudos">Abrir Meus Estudos</button></div>
        </article>
        ${proximoCurso ? `<article class="continuar-card curso-card">
          <span class="area">${esc(proximoCurso.area)} · ${proximoCurso.lessons} aulas</span>
          <h3>${esc(proximoCurso.title)}</h3>
          <p>${esc(proximoCurso.desc)}</p>
          <div class="acoes"><button class="btn" data-course="${proximoCurso.id}">Começar grátis</button>
          <button class="btn secundario" data-nav="explorar">Explorar</button></div>
        </article>` : ''}
      </div>
      <div class="progresso-linha" style="margin-top:16px">
        <div class="anel" style="--pct:${pct}" role="img" aria-label="${pct}% do caminho inicial"><div><div><strong>${xp()}</strong><br><small>XP</small></div></div></div>
        <div>
          <h3>${feitos} ${feitos === 1 ? 'item concluído' : 'itens concluídos'}</h3>
          <p class="sub">${state.saved.length} salvos · ${state.notes.length} anotações · ${(state.certificates || []).length} certificado(s) demonstrado(s)</p>
          <div class="acoes"><button class="btn secundario" data-nav="certificados">${icone('premio')} Certificados</button>
          <button class="btn secundario" data-nav="conectar">${icone('celular')} Ligar meu celular</button></div>
        </div>
      </div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Descobertas</span><h2>Pra explorar hoje</h2></div>
      <button class="link-seta" data-nav="explorar">Explorar tudo ${icone('seta')}</button></div>
      <div class="trilho">${C.courses.slice(0, 8).map(courseCard).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Recomendações da AXIA</span><h2>Combinam com você</h2></div></div>
      <div class="grade">${recomendados.map(courseCard).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Práticas</span><h2>Aprender fazendo</h2></div></div>
      <div class="grade">${(C.praticas || []).map(p => `<article class="cartao ${acento(p.title)}">
        <div class="cartao-topo"><span class="area">Prática guiada</span><span class="selo">${p.minutos} MIN</span></div>
        <h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>
        <div class="acoes"><button class="btn" data-pratica="${esc(p.title)}">${icone('play')} Praticar com a AXIA</button></div>
      </article>`).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Vida real</span><h2>Mãe, como faz?</h2></div>
      <button class="link-seta" data-nav="vida">Todos os guias ${icone('seta')}</button></div>
      <div class="trilho">${C.guides.slice(0, 8).map(guideCard).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Comunidades</span><h2>Aprender junto</h2></div>
      <button class="link-seta" data-nav="comunidade">Ver comunidades ${icone('seta')}</button></div>
      <div class="grade">${C.groups.map(g => `<article class="cartao">
        <div class="cartao-topo"><span class="area">Comunidade</span><span class="selo">${g.members.toLocaleString('pt-BR')} pessoas</span></div>
        <h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
        <div class="acoes"><button class="btn ${state.saved.includes('grupo:' + g.id) ? 'secundario' : ''}" data-save="grupo:${g.id}">${state.saved.includes('grupo:' + g.id) ? 'Você está dentro' : 'Entrar no grupo'}</button></div>
      </article>`).join('')}</div>
    </section>

    <section class="secao revelar">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Seus objetivos</span><h2>Onde você quer chegar</h2></div></div>
      ${state.goals.length ? `<div class="mapa-lista" style="margin-bottom:14px">${state.goals.map(g => `<div>${icone('alvo')}<span>${esc(g)}</span></div>`).join('')}</div>`
        : '<p class="sub" style="margin-bottom:14px">Nenhum objetivo ainda. Escreve um aqui — ele vira plano com a AXIA.</p>'}
      <form id="formObjetivo" style="display:flex;gap:10px;flex-wrap:wrap">
        <input type="text" id="novoObjetivo" placeholder="Ex.: passar no concurso da prefeitura" style="flex:1;min-width:240px" aria-label="Novo objetivo">
        <button class="btn" type="submit">${icone('mais')} Adicionar objetivo</button>
      </form>
    </section>
    ${footer()}`;
  },

  explorar() {
    const areas = ['Todos', ...new Set(C.courses.map(c => c.area))];
    return `${pageHead('Explorar · tudo gratuito', 'Descobre seu <em>próximo assunto</em>', 'Cursos prontos, seus cursos criados com a AXIA e guias da vida real. Não achou? Pergunta na tela inicial que a AXIA cria.')}
    ${(state.myCourses || []).length ? `<section><div class="secao-cabeca"><div><span class="eyebrow"><i></i> Criados pra você</span><h2>Meus cursos</h2></div></div>
      <div class="grade">${state.myCourses.map(courseCard).join('')}</div></section>` : ''}
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Cursos livres</span><h2>Pra começar agora</h2></div></div>
      <input class="busca" id="buscaCurso" type="text" placeholder="Buscar curso… ex.: programação, ENEM, sobrancelha" aria-label="Buscar curso">
      <div class="filtros">${areas.map((a, i) => `<button data-area="${esc(a)}" class="${i === 0 ? 'ativo' : ''}">${esc(a)}</button>`).join('')}</div>
      <div class="grade" id="gradeCursos">${C.courses.map(courseCard).join('')}</div>
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Vida real</span><h2>Mãe, como faz?</h2></div>
      <button class="link-seta" data-nav="vida">Todos os guias ${icone('seta')}</button></div>
      <div class="trilho">${C.guides.slice(0, 8).map(guideCard).join('')}</div>
    </section>
    ${footer()}`;
  },

  vida() {
    const areas = ['Todas', ...new Set(C.guides.map(g => g.area))];
    return `${pageHead('Vida real · sem vergonha', 'Mãe, <em>como faz?</em>', 'Coisas simples do dia a dia que muita gente não sabe porque ninguém ensinou. Aqui ninguém ri de você: é passo a passo, no seu tempo, com a AXIA do lado se quiser.')}
    <input class="busca" id="buscaGuia" type="text" placeholder="Buscar… ex.: arroz, banco, identidade, Pix" aria-label="Buscar guia">
    <div class="filtros">${areas.map((a, i) => `<button data-garea="${esc(a)}" class="${i === 0 ? 'ativo' : ''}">${esc(a)}</button>`).join('')}</div>
    <div class="grade" id="gradeGuias">${C.guides.map(guideCard).join('')}</div>
    <div class="aviso info" style="margin-top:26px">Não achou o que precisa? Pergunta pra AXIA na bolha ou na tela inicial — ela cria um guia novo pra você, sem vergonha nenhuma.</div>
    ${footer()}`;
  },

  comunidade() {
    return `${pageHead('Comunidades', 'Aprender <em>junto</em>', 'Grupos de estudo e mural pra perguntar sem vergonha e comemorar cada vitória, por menor que seja.')}
    <div class="grade">${C.groups.map(g => `<article class="cartao">
      <div class="cartao-topo"><span class="area">Comunidade</span><span class="selo">${g.members.toLocaleString('pt-BR')} pessoas</span></div>
      <h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
      <div class="acoes"><button class="btn ${state.saved.includes('grupo:' + g.id) ? 'secundario' : ''}" data-save="grupo:${g.id}">${state.saved.includes('grupo:' + g.id) ? 'Você está dentro' : 'Entrar no grupo'}</button></div>
    </article>`).join('')}</div>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Mural</span><h2>Suas vitórias e dúvidas</h2></div></div>
      <form id="formPost">
        <label for="post">Compartilha uma dúvida ou uma vitória</label>
        <textarea id="post" rows="2" placeholder="Ex.: hoje fiz arroz soltinho pela primeira vez!"></textarea>
        <div class="acoes"><button class="btn" type="submit">Publicar no mural</button></div>
      </form>
      <div class="grade" style="margin-top:16px">${state.communityPosts.slice().reverse().map(p => `<article class="cartao"><p style="color:var(--tinta)">${esc(p.text)}</p><div class="rodape"><span>${esc(p.author)}</span></div></article>`).join('')
        || vazioHtml('pessoas', 'Mural quietinho por aqui', 'Publica sua primeira vitória — pode ser pequenininha, ela conta.')}</div>
    </section>
    ${footer()}`;
  },

  gerando() {
    return `<section class="gerando" aria-live="polite">
      <div class="orbita-axia"><span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt=""></span></div>
      <h1 style="font-size:clamp(1.6rem,5vw,2.4rem)">A AXIA está montando seu plano…</h1>
      <p class="sub" style="max-width:46ch">“${esc(gerandoObjetivo)}”<br>Diagnóstico, módulos, aulas, exercício e projeto — pensado pro seu jeito de aprender. Leva alguns segundos.</p>
      <div style="width:min(520px,100%)"><div class="esqueleto" style="min-height:64px"></div>
      <div class="esqueleto" style="min-height:64px;margin-top:12px"></div></div>
    </section>`;
  },

  'plano-erro'(objetivo) {
    return `<section class="pagina-cabeca">
      <span class="eyebrow"><i></i> Plano com a AXIA</span>
      <h1>Ainda não consegui montar esse plano.</h1>
      <p>Você pediu: <strong>“${esc(objetivo)}”</strong>. A geração de planos ainda não respondeu no servidor — não vou fingir um plano pronto. Seu objetivo pode ficar guardado, e a AXIA conversa com você sobre ele agora mesmo.</p>
      <div class="acoes">
        <button class="btn grande" id="planoConversar">${icone('faisca')} Conversar com a AXIA sobre isso</button>
        <button class="btn secundario grande" id="planoSalvarObjetivo">${icone('alvo')} Guardar como objetivo</button>
        <button class="btn secundario grande" id="planoTentar">${icone('sincronizar')} Tentar de novo</button>
      </div>
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Enquanto isso</span><h2>Começa por aqui</h2></div></div>
      <div class="grade">${C.courses.slice(0, 3).map(courseCard).join('')}</div>
    </section>
    ${footer()}`;
  },

  curso(id) {
    const c = qualquerCurso(id);
    if (!c) return vazioHtml('livro', 'Curso não encontrado', 'Esse curso não está mais aqui.', '<button class="btn" data-nav="explorar">Explorar cursos</button>');
    const meu = !!meuCurso(id);
    const cert = certificadoDe(id);
    const reg = (state.assessments || {})[id];
    const modulos = meu ? c.plano.modulos : trilhaCatalogo(c);
    const feitas = meu ? Object.values(c.progress || {}).filter(v => v === 'done').length
      : Object.keys(state.progress).filter(k => k.startsWith('aula:' + id + ':') && state.progress[k] === 'done').length;
    const pct = c.lessons ? Math.min(100, Math.round(feitas / c.lessons * 100)) : 0;
    const diag = meu ? c.plano.diagnostico : null;
    return `
    <button class="link-seta" data-nav="explorar">${icone('voltar')} Explorar</button>
    <header class="curso-cabeca">
      <div>
        <span class="eyebrow"><i></i> ${meu ? 'Meu curso · criado com a AXIA' : esc(c.area) + ' · curso livre'}</span>
        <h1>${esc(c.title)}</h1>
        <p class="sub" style="font-size:1.08rem;max-width:62ch">${esc(c.desc || '')}</p>
        <div class="meta-linha">
          <span>${icone('livro')} ${c.lessons} aulas</span>
          <span>${icone('grafico')} ${esc(c.level || 'Do seu jeito')}</span>
          <span>${icone('check')} Grátis, sem pagamento</span>
          ${cert ? `<span>${icone('premio')} Certificado demonstrado · ${cert.score}/100</span>` : ''}
        </div>
        <div class="acoes">
          <button class="btn grande" id="cursoEstudar">${icone('faisca')} Estudar com a AXIA</button>
          <button class="btn secundario grande" data-save="curso:${c.id}" aria-pressed="${state.saved.includes('curso:' + c.id)}">${state.saved.includes('curso:' + c.id) ? 'Salvo' : 'Salvar curso'}</button>
        </div>
      </div>
      <div class="progresso-linha" style="min-width:min(320px,100%)">
        <div class="anel" style="--pct:${pct}"><div><div><strong>${pct}%</strong><br><small>DO CURSO</small></div></div></div>
        <div><h3>${feitas} de ${c.lessons} aulas</h3><p class="sub">${cert ? 'Certificado conquistado demonstrando.' : 'Certificado só depois de demonstrar.'}</p></div>
      </div>
    </header>
    ${c.limitation ? `<div class="aviso info">${esc(c.limitation)}</div>` : ''}
    ${diag && (diag.nivel || diag.tempo || diag.jeito || diag.observacao) ? `<section class="secao" style="margin-top:26px">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Diagnóstico da AXIA</span><h2>Seu ponto de partida</h2></div></div>
      <div class="diagnostico">
        ${diag.nivel ? `<article><h3>Nível</h3><p>${esc(diag.nivel)}</p></article>` : ''}
        ${diag.tempo ? `<article><h3>Tempo estimado</h3><p>${esc(diag.tempo)}</p></article>` : ''}
        ${diag.jeito ? `<article><h3>Jeito de aprender</h3><p>${esc(diag.jeito)}</p></article>` : ''}
        ${diag.observacao ? `<article><h3>Observação</h3><p>${esc(diag.observacao)}</p></article>` : ''}
      </div></section>` : ''}
    <section class="secao" style="margin-top:30px">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Módulos e aulas</span><h2>Seu caminho</h2></div></div>
      ${modulos.map((m, mi) => `<article class="modulo">
        <h3><span class="mod-num">${String(mi + 1).padStart(2, '0')}</span> ${esc(m.titulo)}</h3>
        ${m.descricao ? `<p>${esc(m.descricao)}</p>` : ''}
        <div>${m.aulas.map((a, ai) => {
          const feita = meu ? (c.progress || {})[mi + ':' + ai] === 'done' : state.progress[`aula:${id}:${mi}:${ai}`] === 'done';
          return `<button class="aula-linha ${feita ? 'feita' : ''}" data-aula="${id}|${mi}|${ai}">
            <span class="aula-icone">${icone(feita ? 'check' : /prat|exerc/i.test(a.tipo || '') ? 'alvo' : 'play')}</span>
            <span><b>${esc(a.titulo)}</b><small>${esc(a.tipo || 'aula')}${a.duracao ? ' · ' + esc(a.duracao) : ''}${feita ? ' · feita' : ''}</small></span>
            ${icone('seta', 'seta')}</button>`;
        }).join('')}</div>
      </article>`).join('')}
    </section>
    ${meu && (c.plano.exercicio || c.plano.projeto) ? `<section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Mão na massa</span><h2>Exercício e projeto</h2></div></div>
      <div class="continuar-grade">
        ${c.plano.exercicio ? `<article class="continuar-card mae-card"><span class="area">Exercício</span><p style="color:var(--tinta)">${esc(c.plano.exercicio)}</p>
          <div class="acoes"><button class="btn escuro" data-pratica="${esc('Exercício do curso ' + c.title + ': ' + c.plano.exercicio)}">Fazer com a AXIA</button></div></article>` : ''}
        ${c.plano.projeto ? `<article class="continuar-card curso-card"><span class="area">Projeto</span><p style="color:var(--tinta)">${esc(c.plano.projeto)}</p>
          <div class="acoes"><button class="btn" id="cursoProjeto">${icone('pasta')} Guardar como projeto</button></div></article>` : ''}
      </div></section>` : ''}
    <section class="secao">
      <div class="aviso ${cert ? 'ok' : 'info'}" style="display:flex;gap:14px;align-items:flex-start">
        ${icone(cert ? 'premio' : 'cadeado')}
        <div><strong>${cert ? 'Certificado conquistado demonstrando.' : 'Certificado só com aprendizagem demonstrada.'}</strong><br>
        ${cert ? `Você demonstrou domínio em ${esc(c.title)} (${cert.score}/100) em ${new Date(cert.issuedAt).toLocaleDateString('pt-BR')}.`
          : meu ? esc(c.plano.avaliacao || 'No fim do curso você demonstra o que aprendeu num desafio com a AXIA. Sem demonstrar, sem certificado — mas com toda a ajuda pra chegar lá.')
          : `Nada de certificado só por abrir telas: no fim tem avaliação final + desafio, com domínio mínimo de 70 pontos.${reg ? ` Melhor domínio até agora: ${reg.bestScore}/100 em ${reg.attempts} tentativa(s).` : ''}`}
        ${!cert && !meu ? `<div class="acoes"><button class="btn" id="cursoAvaliar">${icone('premio')} Fazer avaliação final</button></div>` : ''}
        ${!cert && meu ? `<div class="acoes"><button class="btn" id="cursoDemonstrar">${icone('premio')} Demonstrar o que aprendi</button></div>` : ''}
        </div>
      </div>
    </section>
    ${footer()}`;
  },

  aula(chave) {
    const [id, miS, aiS] = String(chave || '').split('|');
    const mi = +miS, ai = +aiS;
    const c = qualquerCurso(id);
    if (!c) return vazioHtml('livro', 'Aula não encontrada', 'Volta pro curso e escolhe de novo.', '<button class="btn" data-nav="explorar">Explorar</button>');
    const meu = !!meuCurso(id);
    const modulos = meu ? c.plano.modulos : trilhaCatalogo(c);
    const modulo = modulos[mi], aula = modulo && modulo.aulas[ai];
    if (!aula) return vazioHtml('livro', 'Aula não encontrada', 'Volta pro curso e escolhe de novo.', `<button class="btn" data-course="${id}">Voltar ao curso</button>`);
    const feita = meu ? (c.progress || {})[mi + ':' + ai] === 'done' : state.progress[`aula:${id}:${mi}:${ai}`] === 'done';
    const proxima = proximaAula(id, modulos, mi, ai);
    return `<div class="aula-corpo">
    <button class="link-seta" data-course="${id}">${icone('voltar')} ${esc(c.title)}${c.pendente ? ' · guardando…' : ''}</button>
    <header class="pagina-cabeca" style="padding-top:14px">
      <span class="eyebrow"><i></i> Módulo ${mi + 1} · ${esc(modulo.titulo)} · aula ${ai + 1}</span>
      <h1 style="font-size:clamp(1.7rem,5vw,2.6rem)">${esc(aula.titulo)}</h1>
      <p>${esc(aula.tipo || 'aula')}${aula.duracao ? ' · ' + esc(aula.duracao) : ''}${feita ? ' · já feita' : ''}</p>
    </header>
    <div class="conteudo">
      ${aula.conteudo ? `<p>${formatarTexto(aula.conteudo)}</p>`
        : `<p>Essa aula acontece <strong>com a AXIA</strong>: ela explica no seu jeito — lendo, ouvindo, praticando ou conversando — e muda o exemplo se você travar. Em curso ela guia com perguntas e dicas, sem entregar resposta pronta: é assim que aprende de verdade.</p>
           <p>Abre a conversa aqui embaixo ou chama a bolha da AXIA, que fica com você nesta tela.</p>`}
    </div>
    ${window.AXJ_ILUSTRADAS ? window.AXJ_ILUSTRADAS.opcoes({
      contexto: 'aula',
      titulo: aula.titulo,
      texto: [c.title, modulo.titulo, aula.titulo, aula.conteudo || ''].join(' '),
      passos: aula.conteudo ? window.AXJ_ILUSTRADAS.extrairPassos(aula.conteudo) : [],
    }) : ''}
    <div class="acoes" style="margin-top:26px">
      <button class="btn grande" id="aulaAxia">${icone('faisca')} Estudar esta aula com a AXIA</button>
      <button class="btn secundario grande" id="aulaOuvir">${icone('som')} Ouvir a aula</button>
      <button class="btn ${feita ? 'secundario' : 'escuro'} grande" id="aulaFeita">${icone('check')} ${feita ? 'Feita — desfazer' : 'Marcar como feita'}</button>
      ${proxima ? `<button class="btn secundario grande" data-aula="${proxima}">Próxima aula ${icone('seta')}</button>` : `<button class="btn secundario grande" data-course="${id}">Voltar ao curso</button>`}
    </div>
    <form id="formNotaAula" style="margin-top:30px">
      <label for="notaAula">Anotação desta aula</label>
      <textarea id="notaAula" rows="2" placeholder="Escreve o que você não quer esquecer"></textarea>
      <div class="acoes"><button class="btn secundario" type="submit">${icone('nota')} Guardar anotação</button></div>
    </form>
    </div>
    ${footer()}`;
  },

  guia(id) {
    const g = C.guides.find(x => x.id === id);
    if (!g) return vazioHtml('coracao', 'Guia não encontrado', 'Volta pra Vida real e escolhe outro.', '<button class="btn" data-nav="vida">Vida real</button>');
    const done = state.progress['guia:' + id] === 'done';
    const saved = state.saved.includes('guia:' + id);
    return `<div class="aula-corpo">
    <button class="link-seta" data-nav="vida">${icone('voltar')} Mãe, como faz?</button>
    <header class="pagina-cabeca" style="padding-top:14px">
      <span class="eyebrow"><i></i> ${esc(g.area)} · uns ${g.minutes} min</span>
      <h1 style="font-size:clamp(1.8rem,5.5vw,2.8rem)">${esc(g.title)}</h1>
      <p>Sem vergonha, um passo de cada vez. Marca cada passo quando fizer.</p>
    </header>
    ${window.AXJ_IMAGENS ? window.AXJ_IMAGENS.guia(g) : ''}
    <div class="aviso info"><strong>Separa antes:</strong> ${g.prepare.map(esc).join(' · ')}</div>
    <ol class="passos">${g.steps.map((s, i) => `<li><input type="checkbox" data-passo="${i}" id="passo-${i}" aria-label="Passo ${i + 1} feito"><label for="passo-${i}" style="margin:0;font-weight:560"><span class="passo-num">${i + 1}.</span> <span class="passo-texto">${esc(s)}</span></label></li>`).join('')}</ol>
    <div class="aviso"><strong>Cuidado:</strong> ${esc(g.care)}</div>
    <p><strong>Erros comuns:</strong><br>${g.mistakes.map(m => '• ' + esc(m)).join('<br>')}</p>
    <div class="acoes" style="margin-top:24px">
      <button class="btn grande" id="guiaFeito">${icone('check')} ${done ? 'Já fiz — fazer de novo' : 'Já fiz'}</button>
      <button class="btn secundario grande" id="guiaBolha">${icone('faisca')} Dúvida? Chama a AXIA</button>
      <button class="btn secundario grande" id="guiaOuvir">${icone('som')} Ouvir passo a passo</button>
      <button class="btn secundario grande" data-save="guia:${g.id}" aria-pressed="${saved}">${saved ? 'Salvo' : 'Salvar guia'}</button>
    </div>
    </div>
    ${footer()}`;
  },

  axia() {
    const conv = conversaAtiva();
    return `${pageHead('AXIA · sua professora particular', 'Conversa <em>com a AXIA</em>', 'Sem roteiro fixo: pergunta do seu jeito, pede um curso novo ou continua de onde parou. Em curso ela guia sem dar resposta pronta; no dia a dia, responde direto.')}
    ${axiaLigada ? '' : '<div class="aviso">A AXIA completa ainda precisa ser ligada no servidor deste site. Você pode conversar mesmo assim — as respostas locais vêm marcadas como demonstração, sem fingir. Cursos, guias e seu espaço funcionam normalmente.</div>'}
    ${conversasServidorOk === false ? '<div class="aviso info">Histórico guardado neste aparelho por enquanto: a sincronização de conversas ainda não respondeu no servidor.</div>' : ''}
    <div class="chat-layout">
      <aside class="conversas" aria-label="Suas conversas">
        <h3>Conversas</h3>
        <button class="btn" id="novaConversa" style="width:100%">${icone('mais')} Nova conversa</button>
        <div class="conversas-lista" style="margin-top:10px">
          ${conversas.length ? conversas.map(c => `<div class="conversa-item ${c.id === conversaAtivaId ? 'ativa' : ''}">
            <button type="button" data-conversa="${c.id}" style="border:0;background:transparent;color:inherit;font:inherit;font-weight:600;flex:1;text-align:left;min-height:44px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.title)}${c.pendente ? ' · guardando…' : ''}</button>
            <button type="button" class="apagar" data-apagar-conversa="${c.id}" aria-label="Apagar conversa ${esc(c.title)}">${icone('lixo')}</button>
          </div>`).join('') : '<p class="sub" style="padding:8px">Nenhuma conversa ainda.</p>'}
        </div>
      </aside>
      <section class="chat-caixa" aria-label="Conversa atual">
        <span class="contexto-chip">${icone('faisca')} ${esc(contextoTexto())}</span>
        <div class="chat-msgs" id="chatMsgs">
          ${conv && conv.messages.length ? conv.messages.map(msgHtml).join('')
            : '<div class="msg axia">Oi! Eu sou a AXIA. O que você quer aprender hoje? Pode escrever, falar ou anexar uma imagem/documento.</div>'}
        </div>
        ${campoInteligenteHtml('formChat', 'Pergunta do seu jeito… ex.: me ensina fração como se eu tivesse 10 anos')}
      </section>
    </div>
    <div class="acoes">
      <button class="btn secundario" id="ouvirAxia">${icone('som')} Ouvir última resposta</button>
      <button class="btn secundario" data-nav="conectar">${icone('celular')} AXIA no aplicativo Android</button>
    </div>
    ${footer()}`;
  },

  espaco() {
    const feitos = Object.keys(state.progress).filter(k => state.progress[k] === 'done');
    return `${pageHead('Meu espaço', 'Minha <em>evolução</em>', 'Objetivos, mapa do que já aprendeu, anotações, projetos e certificados — guardado na sua conta e ligado ao aplicativo.')}
    <p class="sub">${user ? 'Olá, ' + esc(user.name) + '! ' + (syncEstado === 'offline' ? 'Você está offline: tudo fica guardado neste aparelho e sincroniza quando a internet voltar.' : 'Seu progresso sincroniza com o aplicativo Android.') : ''}</p>
    <div class="stats">
      <div class="stat"><strong>${xp()}</strong><span>XP</span></div>
      <div class="stat"><strong>${doneCount()}</strong><span>concluídos</span></div>
      <div class="stat"><strong>${(state.myCourses || []).length}</strong><span>meus cursos</span></div>
      <div class="stat"><strong>${(state.certificates || []).length}</strong><span>certificados</span></div>
    </div>
    <section class="secao" style="margin-top:26px">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Mapa de conhecimento</span><h2>O que já aprendi</h2></div></div>
      ${feitos.length ? `<div class="mapa-lista">${feitos.map(k => `<div>${icone('check')}<span>${esc(titleOf(k))}</span></div>`).join('')}</div>`
        : vazioHtml('mapa' in ICONES ? 'mapa' : 'alvo', 'Mapa ainda em branco', 'Começa por um guia rapidinho da Vida real ou pede um curso pra AXIA.', '<button class="btn" data-nav="vida">Ver guias da vida real</button>')}
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Objetivos</span><h2>Onde quero chegar</h2></div></div>
      ${state.goals.length ? `<div style="display:grid;gap:10px">${state.goals.map((g, i) => `<div class="objetivo-linha">${icone('alvo')}<span>${esc(g)}</span>
        <button type="button" data-plano-objetivo="${i}" aria-label="Criar plano pra ${esc(g)}" title="Criar plano com a AXIA">${icone('faisca')}</button>
        <button type="button" data-del-objetivo="${i}" aria-label="Apagar objetivo">${icone('lixo')}</button></div>`).join('')}</div>`
        : '<p class="sub">Nenhum objetivo ainda.</p>'}
      <form id="formObjetivo" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <input type="text" id="novoObjetivo" placeholder="Novo objetivo…" style="flex:1;min-width:240px" aria-label="Novo objetivo">
        <button class="btn" type="submit">${icone('mais')} Adicionar</button>
      </form>
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Projetos</span><h2>O que estou construindo</h2></div></div>
      ${state.projects.length ? `<div class="grade">${state.projects.map((p, i) => `<article class="cartao"><h3>${esc(p.title || p)}</h3><p>${esc(p.desc || '')}</p>
        <div class="acoes"><button class="btn secundario" data-del-projeto="${i}">Apagar</button></div></article>`).join('')}</div>`
        : vazioHtml('pasta', 'Nenhum projeto ainda', 'Projetos nascem dos cursos com a AXIA — ou cria um aqui.')}
      <form id="formProjeto" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <input type="text" id="novoProjeto" placeholder="Nome do projeto…" style="flex:1;min-width:240px" aria-label="Nome do projeto">
        <button class="btn secundario" type="submit">${icone('mais')} Criar projeto</button>
      </form>
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Anotações</span><h2>Pra não esquecer</h2></div></div>
      <form id="formNota">
        <label for="nota">Nova anotação</label>
        <textarea id="nota" rows="2" placeholder="Escreve aqui o que você não quer esquecer"></textarea>
        <div class="acoes"><button class="btn" type="submit">${icone('nota')} Guardar anotação</button></div>
      </form>
      <div class="grade" style="margin-top:16px">${state.notes.map((n, i) => `<article class="cartao"><p style="color:var(--tinta)">${esc(n)}</p>
        <div class="acoes"><button class="btn secundario" data-delnota="${i}">Apagar</button></div></article>`).join('')
        || vazioHtml('nota', 'Sem anotações ainda', 'Anota o que fizer sentido durante as aulas — fica salvo e sincroniza.')}</div>
    </section>
    ${footer()}`;
  },

  biblioteca() {
    const cursosSalvos = state.saved.filter(k => k.startsWith('curso:')).map(k => qualquerCurso(k.slice(6))).filter(Boolean);
    const guiasSalvos = state.saved.filter(k => k.startsWith('guia:')).map(k => C.guides.find(g => g.id === k.slice(5))).filter(Boolean);
    const gruposSalvos = state.saved.filter(k => k.startsWith('grupo:')).map(k => C.groups.find(g => g.id === k.slice(6))).filter(Boolean);
    return `${pageHead('Biblioteca', 'Seus <em>materiais</em>', 'Tudo que você salvou: cursos, guias, comunidades, anotações e projetos — num lugar só.')}
    <section>
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Cursos salvos</span><h2>Cursos</h2></div></div>
      ${cursosSalvos.length ? `<div class="grade">${cursosSalvos.map(courseCard).join('')}</div>`
        : vazioHtml('livro', 'Nenhum curso salvo', 'Toca em “Salvar” num curso e ele aparece aqui.', '<button class="btn" data-nav="explorar">Explorar cursos</button>')}
    </section>
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Guias salvos</span><h2>Vida real</h2></div></div>
      ${guiasSalvos.length ? `<div class="grade">${guiasSalvos.map(guideCard).join('')}</div>`
        : vazioHtml('coracao', 'Nenhum guia salvo', 'Salva os guias que você usa sempre — arroz, Pix, documentos…', '<button class="btn" data-nav="vida">Ver guias</button>')}
    </section>
    ${gruposSalvos.length ? `<section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Comunidades</span><h2>Seus grupos</h2></div></div>
      <div class="grade">${gruposSalvos.map(g => `<article class="cartao"><h3>${esc(g.name)}</h3><p>${esc(g.desc)}</p>
      <div class="acoes"><button class="btn secundario" data-nav="comunidade">Abrir comunidades</button></div></article>`).join('')}</div>
    </section>` : ''}
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> Anotações e projetos</span><h2>Seus registros</h2></div>
      <button class="link-seta" data-nav="espaco">Meu espaço ${icone('seta')}</button></div>
      <p class="sub">${state.notes.length} anotação(ões) · ${state.projects.length} projeto(s) guardados e sincronizados.</p>
    </section>
    ${footer()}`;
  },

  certificados() {
    const certs = state.certificates || [];
    const pendentes = C.courses.filter(c => !certificadoDe(c.id));
    return `${pageHead('Certificados', 'Só com <em>aprendizagem demonstrada</em>', 'Certificado aqui não é enfeite: sai depois da avaliação final + desafio, com domínio mínimo de 70 pontos. Guia concluído conta no progresso, mas não vira certificado sozinho.')}
    ${certs.length ? certs.map(cert => `<div class="certificado">
      <span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt=""></span>
      <h3>Certificado AXJLearn Cursos Livres</h3>
      <p>${esc(user ? user.name : 'Aluno(a) AXJLearn')} demonstrou domínio em <strong>${esc(cert.title)}</strong> · ${cert.score}/100</p>
      <small class="sub">Emitido em ${new Date(cert.issuedAt).toLocaleDateString('pt-BR')} · AXJLearn Cursos Livres · Desenvolvido por AXJ Creative</small>
    </div>`).join('')
    : `<div class="aviso cert-bloqueado" role="status">${icone('cadeado')}<div><strong>Certificado bloqueado por enquanto.</strong><br>
      Nenhum certificado ainda — e tudo bem. Escolhe um curso, estuda com a AXIA e faz a avaliação final quando estiver pronta. Sem demonstrar, sem certificado; com ajuda pra chegar lá, sempre.</div></div>`}
    <section class="secao">
      <div class="secao-cabeca"><div><span class="eyebrow"><i></i> A caminho</span><h2>Cursos aguardando demonstração</h2></div></div>
      <div class="grade">${pendentes.slice(0, 6).map(c => {
        const reg = (state.assessments || {})[c.id];
        return `<article class="cartao"><span class="area">${esc(c.area)}</span><h3>${esc(c.title)}</h3>
        <p>${reg ? 'Melhor domínio até agora: ' + reg.bestScore + '/100 · ' + reg.attempts + ' tentativa(s)' : 'Avaliação final ainda não feita'}</p>
        <div class="acoes"><button class="btn secundario" data-course="${c.id}">Abrir curso</button></div></article>`;
      }).join('')}</div>
    </section>
    ${footer()}`;
  },

  conectar() {
    return `${pageHead('Site + aplicativo', 'Ligar meu <em>celular</em>', 'O site e o aplicativo são o mesmo AXJLearn: o que você aprende aqui aparece lá, e a bolha da AXIA acompanha você nos outros aplicativos do celular.')}
    ${user ? `<div class="acoes" style="margin-top:0">
        <button class="btn grande" id="gerarCodigo">${icone('celular')} Gerar código de conexão</button>
        <button class="btn secundario grande" id="verAparelhos">Ver aparelhos conectados</button>
      </div>
      <div id="areaCodigo"></div><div id="areaAparelhos"></div>`
    : `<div class="aviso">Primeiro entra na sua conta com Google, e-mail e senha, ou cria uma grátis. Depois você gera um código de 6 números e digita no aplicativo Android, em <strong>Conectar ao site</strong>.</div>
      <div class="acoes"><button class="btn grande" id="abrirConta">Entrar ou criar conta grátis</button></div>`}
    <div class="aviso info">Estado honesto: a sincronização só acontece depois que o aplicativo Android digitar o código e conectar. Antes disso, nada é fingido como conectado. ${syncEstado === 'offline' ? 'Agora você está offline: o que fizer fica guardado neste aparelho.' : ''}</div>
    <section class="secao">
      <div class="como-funciona">
        <article><b class="passo">1</b><h3>Gera o código aqui</h3><p>Seis números, válidos por alguns minutos.</p></article>
        <article><b class="passo">2</b><h3>Digita no aplicativo</h3><p>No Android, em <strong>Conectar ao site</strong> — ou volta pelo botão quando entrar pelo aplicativo.</p></article>
        <article><b class="passo">3</b><h3>Tudo se encontra</h3><p>Progresso, cursos, anotações, projetos, conversas e preferências na mesma conta.</p></article>
      </div>
    </section>
    ${footer()}`;
  },

  configuracoes() {
    const tema = temaAtual();
    return `${pageHead('Perfil e configurações', 'Do <em>seu jeito</em>', 'Tema, memória da AXIA, jeito de aprender e sua conta — tudo sincronizado entre site e aplicativo.')}
    <div class="config-lista">
      <div class="config-item">
        <div><h3>${user ? esc(user.name) : 'Sua conta'}</h3><p>${user ? esc(user.email) : ''}<br>Conta gratuita, sem pagamento. Progresso e conversas ligados a ela.</p></div>
        <button class="btn secundario" id="configSair">Sair da conta</button>
      </div>
      <div class="config-item">
        <div><h3>Aparência</h3><p>Tema claro ou escuro, desenvolvido pros dois. Fica salvo e sincroniza.</p></div>
        <div class="seg" role="group" aria-label="Tema">
          <button type="button" data-tema="claro" class="${tema === 'claro' ? 'ativo' : ''}">${'Claro'}</button>
          <button type="button" data-tema="escuro" class="${tema === 'escuro' ? 'ativo' : ''}">${'Escuro'}</button>
        </div>
      </div>
      <div class="config-item">
        <div><h3>Memória da AXIA</h3>
        <p>Com a memória ligada, a AXIA lembra do seu ritmo, dificuldades e interesses pra adaptar as aulas. Desligada, ela não guarda contexto entre conversas. Você manda.</p>
        <p id="memoriaEstado" class="sub" style="margin-top:8px">${memoriaServidorOk === false ? 'Guardado neste aparelho: o servidor ainda não confirmou essa preferência.' : memoriaServidorOk ? 'Preferência confirmada na sua conta.' : ''}</p></div>
        <label class="interruptor" aria-label="Memória da AXIA ligada">
          <input type="checkbox" id="memoriaToggle" ${state.prefs.memory ? 'checked' : ''}><i></i>
        </label>
      </div>
      <div class="config-item">
        <div><h3>Jeito de aprender</h3><p>Como a AXIA monta seus planos e aulas. Dá pra trocar no meio de qualquer aula.</p></div>
        <div class="seg" role="group" aria-label="Jeito de aprender">
          ${[['praticar', 'Praticar'], ['conversar', 'Conversar'], ['ler', 'Ler'], ['ouvir', 'Ouvir']].map(([v, r]) =>
            `<button type="button" data-pref-modo="${v}" class="${state.prefs.mode === v ? 'ativo' : ''}">${r}</button>`).join('')}
        </div>
      </div>
      <div class="config-item">
        <div><h3>Nível de partida</h3><p>Usado no diagnóstico dos planos novos. A AXIA ajusta conforme você avança.</p></div>
        <div class="seg" role="group" aria-label="Nível">
          ${[['comecando', 'Começando'], ['revisao', 'Revisão'], ['avancado', 'Avançado']].map(([v, r]) =>
            `<button type="button" data-pref-nivel="${v}" class="${state.prefs.level === v ? 'ativo' : ''}">${r}</button>`).join('')}
        </div>
      </div>
      <div class="config-item">
        <div><h3>Sincronização</h3>
        <p id="syncEstadoTexto">${syncEstado === 'offline' ? 'Offline agora: suas coisas estão guardadas neste aparelho e sobem quando a internet voltar.' : 'Progresso, anotações, projetos, objetivos, conversas e preferências sobem pra sua conta e descem pro aplicativo.'}</p></div>
        <button class="btn secundario" id="syncAgora">${icone('sincronizar')} Sincronizar agora</button>
      </div>
      <div class="config-item">
        <div><h3>Celular e privacidade</h3><p>Liga o aplicativo Android pelo código e lê como seus dados são tratados.</p></div>
        <div class="acoes" style="margin-top:0">
          <button class="btn secundario" data-nav="conectar">${icone('celular')} Ligar celular</button>
          <a class="btn secundario" href="/privacidade">Política de Privacidade</a>
        </div>
      </div>
    </div>
    ${footer()}`;
  }
};

function trilhaCatalogo(c) {
  /* Cursos prontos: trilha guiada pela AXIA, honesta sobre como a aula acontece. */
  const porModulo = Math.max(2, Math.round(c.lessons / 4));
  const nomes = ['Começar do zero', 'Entender de verdade', 'Praticar com a AXIA', 'Revisar e demonstrar'];
  return nomes.map((nome, mi) => ({
    titulo: nome,
    descricao: mi === 0 ? c.desc : '',
    aulas: Array.from({ length: mi === 3 ? Math.max(2, c.lessons - porModulo * 3) : porModulo }, (_, ai) => ({
      titulo: `${nome} · parte ${ai + 1}`,
      tipo: mi === 2 ? 'prática guiada' : 'aula com a AXIA',
      duracao: '',
      conteudo: ''
    }))
  }));
}
function proximaAula(id, modulos, mi, ai) {
  if (modulos[mi] && modulos[mi].aulas[ai + 1]) return `${id}|${mi}|${ai + 1}`;
  if (modulos[mi + 1]) return `${id}|${mi + 1}|0`;
  return null;
}
function titleOf(key) {
  const [tipo, id] = key.split(':');
  if (tipo === 'aula') { const c = qualquerCurso(id); return 'Aula de ' + (c ? c.title : id); }
  const item = (tipo === 'curso' ? C.courses : C.guides).find(x => x.id === id);
  return item ? item.title : key;
}

/* ---------- navegação ---------- */
function render() {
  if (!user) { view = 'apresentacao'; param = null; }
  else if (view === 'apresentacao') view = 'inicio';
  $('#app').innerHTML = views[view] ? views[view](param) : views.inicio();
  const menu = $('#menuInferior');
  if (menu) menu.hidden = !user;
  const links = $('#topoLinks');
  if (links) links.hidden = !user;
  document.body.classList.toggle('sem-menu', !user);
  document.body.classList.toggle('logado', !!user);
  document.body.classList.toggle('deslogado', !user);
  $$('#menuInferior button').forEach(b => {
    const ativo = b.dataset.nav === view || (b.dataset.nav === 'mais' && ['espaco', 'biblioteca', 'certificados', 'comunidade', 'estudio', 'laboratorio', 'objetivos', 'nivel', 'professor', 'conectar', 'configuracoes', 'vida', 'arquivos', 'conexoes', 'fontes'].includes(view));
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $$('#topoLinks button').forEach(b => {
    const ativo = b.dataset.nav === view;
    b.classList.toggle('ativo', ativo);
    if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const h1 = $('#app h1');
  document.title = (h1 && h1.textContent.trim() ? h1.textContent.trim().slice(0, 60) + ' · ' : '') + 'AXJLearn';
  if (view === 'curso' || view === 'aula') { const c = qualquerCurso(String(param || '').split('|')[0]); if (c) contextoAtual = contextoCurso(c, view === 'aula' ? 'aula atual' : ''); }
  else if (view === 'guia') { const g = C.guides.find(x => x.id === param); if (g) contextoAtual = { modo: 'guia', tela: 'guia', guia: g.title }; }
  else if (view === 'estudos') contextoAtual = { modo: 'estudo', tela: 'estudos' };
  else if (!['axia'].includes(view)) contextoAtual = { modo: 'cotidiano', tela: view };
  bindView();
  atualizarBolha();
  mostrarSync();
  window.scrollTo({ top: 0 });
}
window.__AXJ_VIEW__ = () => view;
function go(v, p) {
  if (!user) { view = 'apresentacao'; param = null; render(); return; }
  view = v; param = p == null ? null : p;
  closeModal();
  render();
}
function abrirMais() {
  const item = (nav, ic, titulo, sub) => `<button type="button" class="folha-item" data-nav="${nav}">
    <span class="folha-icone">${icone(ic)}</span><span>${titulo}<small>${sub}</small></span>${icone('seta', 'seta')}</button>`;
  modal(`<h2 style="margin-top:0">Mais do AXJLearn</h2>
    <div class="folha-itens">
      ${item('estudos', 'calendario', 'Meus Estudos', 'Já estou estudando: formação, disciplinas, materiais e prazos')}
      ${item('vida', 'coracao', 'Vida real', 'Mãe, como faz? — guias do dia a dia')}
      ${item('espaco', 'usuario', 'Meu espaço', 'Progresso, mapa, anotações e projetos')}
      ${item('biblioteca', 'livro', 'Biblioteca', 'Cursos, guias e materiais salvos')}
      ${item('arquivos', 'pasta', 'Central de Arquivos', 'Seus arquivos e materiais, pastas, versões e offline')}
      ${item('conexoes', 'engrenagem', 'Conexões', 'Drive, Agenda, pesquisa e serviços ligados')}
      ${item('fontes', 'livro', 'Fontes e curadoria', 'De onde vem cada conteúdo, licença e revisão')}
      ${item('certificados', 'premio', 'Certificados', 'Só com aprendizagem demonstrada')}
      ${item('comunidade', 'pessoas', 'Comunidades', 'Grupos e mural')}
      ${item('conectar', 'celular', 'Ligar meu celular', 'Site e aplicativo na mesma conta')}
      ${item('configuracoes', 'engrenagem', 'Perfil e configurações', 'Tema, memória da AXIA e preferências')}
    </div>
    <div class="acoes"><button class="btn secundario" type="button" onclick="closeModal()">Fechar</button></div>`, 'folha');
  $$('#modalCaixa [data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
}

/* ---------- enviar mensagem (chat principal) ---------- */
async function enviarMensagem(texto, attachments) {
  let conv = conversaAtiva();
  if (!conv) conv = novaConversa(texto.slice(0, 42) || 'Conversa nova');
  if (!conv.messages.length) conv.title = texto.slice(0, 42) || conv.title;
  registrarMensagem(conv, { role: 'user', content: texto, attachments: (attachments || []).filter(a => a.dataUrl).map(a => ({ name: a.name, dataUrl: a.dataUrl })) });
  sincronizarConversa(conv);
  const caixa = $('#chatMsgs');
  if (caixa) {
    caixa.innerHTML = conv.messages.map(msgHtml).join('') + '<div class="msg axia digitando" id="msgDigitando" aria-label="AXIA escrevendo"><i></i><i></i><i></i></div>';
    caixa.scrollTop = caixa.scrollHeight;
  }
  const historico = conv.messages.slice(-14).map(m => ({ role: m.role, content: m.content }));
  try {
    const r = await askAxia(historico, contextoAtual, attachments, parcial => {
      const alvo = $('#msgDigitando');
      if (alvo) { alvo.classList.remove('digitando'); alvo.innerHTML = formatarTexto(parcial); }
      if (caixa) caixa.scrollTop = caixa.scrollHeight;
    });
    registrarMensagem(conv, { role: 'assistant', content: r.text, limitation: r.limitation || null });
  } catch (err) {
    registrarMensagem(conv, { role: 'assistant', content: err.message, limitation: 'Não consegui responder agora — sua pergunta ficou guardada no histórico. Tenta de novo em instantes.' });
  }
  conv.updatedAt = Date.now();
  sincronizarConversa(conv);
  if (view === 'axia') {
    const pos = caixa ? caixa.scrollTop : 0;
    render();
    const nova = $('#chatMsgs');
    if (nova) nova.scrollTop = nova.scrollHeight;
  }
}
function ligarCampoInteligente(formId, aoEnviar) {
  const form = document.getElementById(formId);
  if (!form) return;
  const campo = document.getElementById(formId + 'Texto');
  form.querySelector('[data-anexar]').onclick = () => pedirAnexo('principal');
  ligarMicrofone(form.querySelector('[data-microfone]'), campo);
  form.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => {
    state.prefs.mode = b.dataset.modo;
    form.querySelectorAll('[data-modo]').forEach(x => { x.classList.toggle('ativo', x === b); x.setAttribute('aria-pressed', x === b); });
    saveState();
  });
  campo.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  form.onsubmit = e => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (!texto && !anexosPendentes.length) { campo.focus(); return; }
    const attachments = anexosParaEnvio(anexosPendentes);
    campo.value = '';
    aoEnviar(texto || 'Olha esse anexo pra mim?', attachments);
  };
  renderAnexos();
}

/* ---------- avaliação final / demonstrar ---------- */
async function openAssessment(id) {
  const c = cursoCatalogo(id); if (!c) return;
  setContexto({ modo: 'avaliacao', tela: 'avaliacao', curso: c.title });
  modal('<h2>Avaliação final</h2><p class="sub">Carregando seu desafio…</p>');
  let a;
  try { a = await api('/api/courses/' + id + '/assessment'); }
  catch (err) { modal(`<h2>Avaliação final</h2><div class="aviso erro">${esc(err.message)}</div><div class="acoes"><button class="btn secundario" onclick="closeModal()">Fechar</button></div>`); return; }
  modal(`<span class="area">Avaliação final · ${esc(c.title)}</span>
  <h2>Mostra o que você aprendeu</h2>
  <div class="aviso info">${esc(a.criterio)} A AXIA pode dar dicas na bolha, mas não entrega resposta pronta aqui.</div>
  <form id="formAvaliacao">
    ${a.questions.map((q, i) => `<fieldset class="aval-q"><legend>${i + 1}. ${esc(q.prompt)}</legend>
      ${q.options.map((op, j) => `<label class="aval-op"><input type="radio" name="q${i}" value="${j}" required> <span>${esc(op)}</span></label>`).join('')}
    </fieldset>`).join('')}
    <label for="avalProjeto">Desafio/projeto final</label>
    <p class="sub">${esc(a.challenge)}</p>
    <textarea id="avalProjeto" rows="6" required minlength="80" placeholder="Escreve com suas palavras, do seu jeito. É aqui que você demonstra o que aprendeu."></textarea>
    <div id="avalErro"></div>
    <div class="acoes"><button class="btn" type="submit">Enviar avaliação</button>
    <button class="btn secundario" type="button" id="avalBolha">Pedir dica pra AXIA</button>
    <button class="btn secundario" type="button" onclick="closeModal()">Fechar</button></div>
  </form>`);
  $('#avalBolha').onclick = () => abrirBolha({ modo: 'avaliacao', tela: 'avaliacao', curso: c.title });
  $('#formAvaliacao').onsubmit = async e => {
    e.preventDefault();
    const answers = a.questions.map((q, i) => { const el = document.querySelector(`input[name="q${i}"]:checked`); return el ? Number(el.value) : -1; });
    try {
      const r = await api('/api/courses/' + id + '/assessment', { method: 'POST', body: JSON.stringify({ answers, project: $('#avalProjeto').value }) });
      await pullSync();
      modal(`<h2>${r.passed ? 'Você demonstrou que aprendeu' : 'Quase lá'}</h2>
      <div class="aval-nota"><strong>${r.score}</strong><span>/100 · mínimo ${r.passScore} · tentativa ${r.attempts}</span></div>
      <p class="sub">${esc(r.feedback)}</p>
      ${r.passed ? `<div class="certificado"><span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt=""></span><h3>Certificado AXJLearn</h3><p>${esc(user.name)} demonstrou domínio em <strong>${esc(c.title)}</strong> (${r.score}/100).</p><small class="sub">AXJLearn Cursos Livres · Desenvolvido por AXJ Creative</small></div>`
        : `<p style="margin-top:12px"><strong>Pra revisar antes de tentar de novo:</strong><br>${r.revisar.map(x => '• ' + esc(x)).join('<br>')}</p>`}
      <div class="acoes">${r.passed ? '<button class="btn" id="avalEspaco">Ver meu certificado</button>' : '<button class="btn" id="avalRevisar">Revisar com a AXIA</button><button class="btn secundario" id="avalDeNovo">Tentar de novo</button>'}
      <button class="btn secundario" onclick="closeModal()">Fechar</button></div>`);
      const esp = $('#avalEspaco'); if (esp) esp.onclick = () => go('certificados');
      const rev = $('#avalRevisar'); if (rev) rev.onclick = () => abrirBolha(contextoCurso(c, 'revisão depois da avaliação: ' + r.revisar.join(', ')));
      const dn = $('#avalDeNovo'); if (dn) dn.onclick = () => openAssessment(id);
      render();
    } catch (err) { $('#avalErro').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
}
function openDemonstrar(curso) {
  setContexto({ modo: 'avaliacao', tela: 'avaliacao', curso: curso.title });
  modal(`<span class="area">Demonstração · ${esc(curso.title)}</span>
  <h2>Mostra o que você aprendeu</h2>
  <div class="aviso info">${esc(curso.plano.avaliacao || 'Conta, com suas palavras, o que você já consegue fazer sozinha depois desse curso — com um exemplo real.')} A AXIA avalia sua demonstração na conversa; certificado só sai com domínio demonstrado, nunca automático.</div>
  <form id="formDemonstrar">
    <label for="demoTexto">Sua demonstração</label>
    <textarea id="demoTexto" rows="6" required minlength="80" placeholder="Ex.: eu já consigo… e fiz isso quando…"></textarea>
    <div class="acoes"><button class="btn" type="submit">${icone('premio')} Enviar pra AXIA avaliar</button>
    <button class="btn secundario" type="button" onclick="closeModal()">Fechar</button></div>
  </form>`);
  $('#formDemonstrar').onsubmit = e => {
    e.preventDefault();
    const texto = $('#demoTexto').value.trim();
    closeModal();
    go('axia');
    enviarMensagem('Demonstração do curso "' + curso.title + '": ' + texto, []);
  };
}

/* ---------- ligações de cada tela ---------- */
function bindView() {
  /* pergunta central (público e home): gera plano; conversa livre fica no chat */
  ligarCampoInteligente('formPergunta', (texto, attachments) => gerarPlano(texto, attachments));
  $$('[data-sugestao]').forEach(b => b.onclick = () => {
    const campo = $('#formPerguntaTexto');
    if (campo) { campo.value = b.dataset.sugestao; campo.focus(); }
  });
  /* chat AXIA */
  ligarCampoInteligente('formChat', async (texto, attachments) => {
    anexosPendentes = []; renderAnexos();
    await enviarMensagem(texto, attachments);
  });
  const nova = $('#novaConversa');
  if (nova) nova.onclick = () => { novaConversa(); render(); const c = $('#formChatTexto'); if (c) c.focus(); };
  $$('[data-conversa]').forEach(b => b.onclick = () => { conversaAtivaId = b.dataset.conversa; salvarConversasLocal(); render(); const cx = $('#chatMsgs'); if (cx) cx.scrollTop = cx.scrollHeight; });
  $$('[data-apagar-conversa]').forEach(b => b.onclick = async () => {
    const c = conversas.find(x => x.id === b.dataset.apagarConversa);
    if (c) { await apagarConversa(c); render(); toast('Conversa apagada.'); }
  });
  const ouvir = $('#ouvirAxia');
  if (ouvir) ouvir.onclick = () => {
    const conv = conversaAtiva();
    const ultima = conv && [...conv.messages].reverse().find(m => m.role === 'assistant');
    ouvirTexto(ultima ? ultima.content : '');
  };
  const chatMsgs = $('#chatMsgs');
  if (chatMsgs) chatMsgs.scrollTop = chatMsgs.scrollHeight;

  /* plano: erro honesto */
  const pc = $('#planoConversar');
  if (pc) pc.onclick = () => { const obj = param; go('axia'); enviarMensagem('Quero aprender: ' + obj + '. Me ajuda a começar?', []); };
  const ps = $('#planoSalvarObjetivo');
  if (ps) ps.onclick = async () => {
    if (!state.goals.includes(param)) state.goals = [param, ...state.goals].slice(0, 12);
    await saveState(true); toast('Objetivo guardado no seu espaço.'); go('espaco');
  };
  const pt = $('#planoTentar');
  if (pt) pt.onclick = () => gerarPlano(param, anexosParaEnvio(anexosPendentes));

  /* explorar / vida: busca e filtros */
  const bc = $('#buscaCurso');
  if (bc) {
    let area = 'Todos';
    const filtrar = () => {
      const q = bc.value.toLowerCase();
      $('#gradeCursos').innerHTML = C.courses.filter(c => (area === 'Todos' || c.area === area) && (c.title + c.desc + c.area).toLowerCase().includes(q)).map(courseCard).join('')
        || vazioHtml('bussola', 'Nada com esse nome ainda', 'Pergunta na tela inicial que a AXIA cria esse curso pra você.', '<button class="btn" data-nav="inicio">Perguntar pra AXIA</button>');
      bindCards();
    };
    bc.addEventListener('input', filtrar);
    $$('[data-area]').forEach(b => b.onclick = () => { area = b.dataset.area; $$('[data-area]').forEach(x => x.classList.toggle('ativo', x === b)); filtrar(); });
  }
  const bg = $('#buscaGuia');
  if (bg) {
    let area = 'Todas';
    const filtrar = () => {
      const q = bg.value.toLowerCase();
      $('#gradeGuias').innerHTML = C.guides.filter(g => (area === 'Todas' || g.area === area) && (g.title + g.area).toLowerCase().includes(q)).map(guideCard).join('')
        || vazioHtml('coracao', 'Não achei esse guia ainda', 'Pergunta pra AXIA na bolha — ela cria um guia novo pra você.');
      bindCards();
    };
    bg.addEventListener('input', filtrar);
    $$('[data-garea]').forEach(b => b.onclick = () => { area = b.dataset.garea; $$('[data-garea]').forEach(x => x.classList.toggle('ativo', x === b)); filtrar(); });
  }

  /* curso / aula / guia */
  const ce = $('#cursoEstudar');
  if (ce) ce.onclick = () => { const c = qualquerCurso(param); abrirBolha(contextoCurso(c)); };
  const ca = $('#cursoAvaliar');
  if (ca) ca.onclick = () => openAssessment(param);
  const cd = $('#cursoDemonstrar');
  if (cd) cd.onclick = () => openDemonstrar(meuCurso(param));
  const cp = $('#cursoProjeto');
  if (cp) cp.onclick = async () => {
    const c = meuCurso(param);
    state.projects = [{ title: 'Projeto: ' + c.title, desc: c.plano.projeto }, ...state.projects];
    await saveState(true); toast('Projeto guardado no seu espaço.');
  };
  const aa = $('#aulaAxia');
  if (aa) aa.onclick = () => {
    const [id] = String(param).split('|');
    const c = qualquerCurso(id);
    go('axia');
    enviarMensagem('Quero estudar a aula atual do curso "' + c.title + '". Me guia no meu jeito (' + state.prefs.mode + '), sem dar resposta pronta.', []);
  };
  const ao = $('#aulaOuvir');
  if (ao) ao.onclick = () => {
    const [id, mi, ai] = String(param).split('|');
    const c = qualquerCurso(id);
    const modulos = meuCurso(id) ? c.plano.modulos : trilhaCatalogo(c);
    const aula = modulos[+mi].aulas[+ai];
    ouvirTexto(aula.titulo + '. ' + (aula.conteudo || 'Essa aula acontece com a AXIA, no seu ritmo.'));
  };
  const af = $('#aulaFeita');
  if (af) af.onclick = async () => {
    const [id, mi, ai] = String(param).split('|');
    const meu = meuCurso(id);
    if (meu) {
      meu.progress = meu.progress || {};
      const chave = mi + ':' + ai;
      if (meu.progress[chave] === 'done') delete meu.progress[chave]; else meu.progress[chave] = 'done';
    } else {
      const chave = `aula:${id}:${mi}:${ai}`;
      if (state.progress[chave] === 'done') delete state.progress[chave]; else state.progress[chave] = 'done';
    }
    await saveState(true); render();
  };
  const fna = $('#formNotaAula');
  if (fna) fna.onsubmit = async e => {
    e.preventDefault();
    const v = $('#notaAula').value.trim(); if (!v) return;
    state.notes = [v, ...state.notes];
    await saveState(true); toast('Anotação guardada.'); render();
  };
  $$('[data-passo]').forEach(ch => ch.onchange = () => ch.closest('li').classList.toggle('feito', ch.checked));
  const gf = $('#guiaFeito');
  if (gf) gf.onclick = async () => {
    state.progress['guia:' + param] = 'done';
    await saveState(true); toast('Feito! Mais uma coisa aprendida.'); go('vida');
  };
  const gb = $('#guiaBolha');
  if (gb) gb.onclick = () => { const g = C.guides.find(x => x.id === param); abrirBolha({ modo: 'guia', tela: 'guia', guia: g.title }); };
  const go2 = $('#guiaOuvir');
  if (go2) go2.onclick = () => { const g = C.guides.find(x => x.id === param); ouvirTexto(g.title + '. ' + g.steps.join(' ')); };

  /* objetivos / projetos / anotações / mural */
  const fo = $('#formObjetivo');
  if (fo) fo.onsubmit = async e => {
    e.preventDefault();
    const v = $('#novoObjetivo').value.trim(); if (!v) return;
    if (!state.goals.includes(v)) state.goals = [v, ...state.goals].slice(0, 12);
    await saveState(true); render();
  };
  $$('[data-del-objetivo]').forEach(b => b.onclick = async () => { state.goals.splice(+b.dataset.delObjetivo, 1); await saveState(true); render(); });
  $$('[data-plano-objetivo]').forEach(b => b.onclick = () => gerarPlano(state.goals[+b.dataset.planoObjetivo], []));
  const fpj = $('#formProjeto');
  if (fpj) fpj.onsubmit = async e => {
    e.preventDefault();
    const v = $('#novoProjeto').value.trim(); if (!v) return;
    state.projects = [{ title: v, desc: '' }, ...state.projects];
    await saveState(true); render();
  };
  $$('[data-del-projeto]').forEach(b => b.onclick = async () => { state.projects.splice(+b.dataset.delProjeto, 1); await saveState(true); render(); });
  const fn = $('#formNota');
  if (fn) fn.onsubmit = async e => {
    e.preventDefault();
    const v = $('#nota').value.trim(); if (!v) return;
    state.notes = [v, ...state.notes];
    await saveState(true); render();
  };
  $$('[data-delnota]').forEach(b => b.onclick = async () => { state.notes.splice(+b.dataset.delnota, 1); await saveState(true); render(); });
  const fpost = $('#formPost');
  if (fpost) fpost.onsubmit = async e => {
    e.preventDefault();
    const v = $('#post').value.trim(); if (!v) return;
    state.communityPosts.push({ text: v, author: user ? user.name : 'Visitante', at: Date.now() });
    await saveState(true); render();
  };

  /* conectar */
  const gc = $('#gerarCodigo');
  if (gc) gc.onclick = async () => {
    try {
      const d = await api('/api/pairing/create', { method: 'POST', body: '{}' });
      $('#areaCodigo').innerHTML = `<div class="codigo" aria-label="Código de conexão ${esc(d.code)}">${esc(d.code)}</div><p class="sub">Digita esse código no aplicativo Android em <strong>Conectar ao site</strong>. Vale por ${d.expiresInMinutes} minutos.</p>`;
    } catch (err) { $('#areaCodigo').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
  const va = $('#verAparelhos');
  if (va) va.onclick = async () => {
    try {
      const d = await api('/api/devices');
      $('#areaAparelhos').innerHTML = d.devices.length
        ? d.devices.map(x => `<div class="aviso ok">${icone('celular')} <strong>${esc(x.name)}</strong> — conectado, última sincronização: ${new Date(x.lastSeenAt).toLocaleString('pt-BR')}</div>`).join('')
        : '<div class="aviso">Nenhum aparelho conectado ainda. Gera o código e digita no Android.</div>';
    } catch (err) { $('#areaAparelhos').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
  const ac = $('#abrirConta'); if (ac) ac.onclick = () => openAccount();

  /* configurações */
  $$('[data-tema]').forEach(b => b.onclick = () => { aplicarTema(b.dataset.tema, true); render(); });
  $$('[data-pref-modo]').forEach(b => b.onclick = async () => { state.prefs.mode = b.dataset.prefModo; await saveState(true); render(); });
  $$('[data-pref-nivel]').forEach(b => b.onclick = async () => { state.prefs.level = b.dataset.prefNivel; await saveState(true); render(); });
  const mt = $('#memoriaToggle');
  if (mt) mt.onchange = async () => {
    const ok = await definirMemoria(mt.checked);
    toast(mt.checked ? 'Memória da AXIA ligada.' : 'Memória da AXIA desligada.');
    const estado = $('#memoriaEstado');
    if (estado) estado.textContent = ok ? 'Preferência confirmada na sua conta.' : 'Guardado neste aparelho: o servidor ainda não confirmou essa preferência.';
  };
  const sa = $('#syncAgora');
  if (sa) sa.onclick = async () => { await pullSync(); await pushSync(); render(); toast(syncEstado === 'offline' ? 'Ainda offline — guardado neste aparelho.' : 'Tudo sincronizado.'); };
  const cs = $('#configSair');
  if (cs) cs.onclick = sairDaConta;

  if (view === 'estudos' && typeof bindEstudos === 'function') bindEstudos();
  if (view === 'apresentacao') initGoogleButton();
  const revelar = $$('.revelar');
  if ('IntersectionObserver' in window && revelar.length) {
    const obs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('visivel'); obs.unobserve(en.target); } }), { threshold: .1 });
    revelar.forEach(el => obs.observe(el));
  } else revelar.forEach(el => el.classList.add('visivel'));
  bindCards();
}
function bindCards() {
  $$('#app [data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  $$('[data-conta]').forEach(b => b.onclick = () => openAccount(b.dataset.conta));
  $$('[data-course]').forEach(b => b.onclick = () => { if (!user) { openAccount('register'); return; } go('curso', b.dataset.course); });
  $$('[data-guide]').forEach(b => b.onclick = () => { if (!user) { openAccount('register'); return; } go('guia', b.dataset.guide); });
  $$('[data-aula]').forEach(b => b.onclick = () => go('aula', b.dataset.aula));
  $$('[data-pratica]').forEach(b => b.onclick = () => {
    contextoAtual = { modo: 'pratica', tela: 'pratica' };
    go('axia');
    enviarMensagem('Quero praticar: ' + b.dataset.pratica + '. Me guia um passo de cada vez e espera eu dizer "já fiz".', []);
  });
  $$('[data-save]').forEach(b => b.onclick = async () => {
    if (!user) { openAccount('register'); return; }
    const k = b.dataset.save;
    state.saved = state.saved.includes(k) ? state.saved.filter(x => x !== k) : [...state.saved, k];
    await saveState(true); render();
  });
}

/* ---------- bolha flutuante do site ---------- */
const bolhaMsgs = () => conversaBolha().messages;
function renderBolhaMsgs() {
  const box = $('#bolhaMsgs'); if (!box) return;
  box.innerHTML = bolhaMsgs().map(msgHtml).join('')
    || '<div class="msg axia">Oi! Eu sou a AXIA. Pode conversar comigo aqui, sem sair do que você está fazendo — em curso eu guio sem dar resposta pronta, no dia a dia respondo direto.</div>';
  box.scrollTop = box.scrollHeight;
}
function posicionarPainelBolha() {
  const wrap = $('#axiaBolha'); if (!wrap) return;
  const r = wrap.getBoundingClientRect();
  wrap.classList.toggle('painel-esquerda', r.left < 210);
}
function atualizarBolha() {
  const wrap = $('#axiaBolha'); if (!wrap) return;
  wrap.hidden = !user || wrap.dataset.fechada === '1';
  const reabrir = $('#axiaReabrir');
  if (reabrir) reabrir.hidden = !user || wrap.dataset.fechada !== '1';
  const ctx = $('#bolhaContexto'); if (ctx) ctx.textContent = contextoTexto();
  posicionarPainelBolha();
  renderBolhaMsgs();
}
function abrirBolha(ctx) {
  if (ctx) contextoAtual = { modo: 'cotidiano', ...ctx };
  const wrap = $('#axiaBolha'); if (!wrap || !user) return;
  wrap.dataset.fechada = '';
  wrap.hidden = false;
  $('#axiaReabrir').hidden = true;
  $('#bolhaPainel').hidden = false;
  $('#bolhaBotao').setAttribute('aria-expanded', 'true');
  atualizarBolha();
  const campo = $('#bolhaInput'); if (campo) setTimeout(() => campo.focus(), 60);
}
window.abrirBolha = abrirBolha;
function initBolha() {
  const wrap = $('#axiaBolha'), painel = $('#bolhaPainel'), botao = $('#bolhaBotao');
  if (!wrap || wrap.dataset.pronta) return;
  wrap.dataset.pronta = '1';
  const ferramentasBtn = $('#bolhaFerramentas');
  if (ferramentasBtn) ferramentasBtn.innerHTML = icone('ferramentas');
  const micBtn = $('#bolhaMicrofone');
  if (micBtn) { micBtn.innerHTML = icone('microfone'); ligarMicrofone(micBtn, $('#bolhaInput')); }
  $('#bolhaMinimizar').innerHTML = icone('minimizar');
  $('#bolhaFechar').innerHTML = icone('fechar');
  $('#bolhaAnexar').innerHTML = icone('clipe');
  $('#bolhaForm .btn-enviar').innerHTML = icone('enviar');
  $('#axiaReabrir').innerHTML = icone('faisca') + ' AXIA';
  try {
    const pos = JSON.parse(localStorage.getItem('axjlearn-bolha-pos') || 'null');
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      wrap.style.left = Math.min(pos.x, innerWidth - 90) + 'px';
      wrap.style.top = Math.min(pos.y, innerHeight - 90) + 'px';
      wrap.style.right = 'auto'; wrap.style.bottom = 'auto';
    }
  } catch {}
  botao.onclick = () => {
    if (wrap.dataset.arrastou) return;
    painel.hidden = !painel.hidden;
    botao.setAttribute('aria-expanded', String(!painel.hidden));
    if (!painel.hidden) atualizarBolha();
  };
  $('#bolhaMinimizar').onclick = () => { painel.hidden = true; botao.setAttribute('aria-expanded', 'false'); };
  $('#bolhaFechar').onclick = () => {
    painel.hidden = true; wrap.hidden = true; wrap.dataset.fechada = '1';
    $('#axiaReabrir').hidden = !user;
  };
  const menuFerramentas = $('#bolhaMenu');
  if (ferramentasBtn && menuFerramentas) {
    ferramentasBtn.onclick = () => {
      menuFerramentas.hidden = !menuFerramentas.hidden;
      ferramentasBtn.setAttribute('aria-expanded', String(!menuFerramentas.hidden));
    };
    menuFerramentas.querySelectorAll('[data-bolha-ferramenta]').forEach(b => b.onclick = () => {
      menuFerramentas.hidden = true;
      ferramentasBtn.setAttribute('aria-expanded', 'false');
      const acao = b.dataset.bolhaFerramenta;
      if (acao === 'estudos') { painel.hidden = true; go('estudos'); }
      else if (acao === 'materiais') { painel.hidden = true; if (typeof estudosTab !== 'undefined') estudosTab = 'materiais'; go('estudos'); }
      else if (acao === 'planejamento') { painel.hidden = true; if (typeof estudosTab !== 'undefined') estudosTab = 'planejamento'; go('estudos'); }
      else if (acao === 'completa') { painel.hidden = true; go('axia'); }
      else if (acao === 'ouvir') {
        const ultima = [...bolhaMsgs()].reverse().find(m => m.role === 'assistant');
        ouvirTexto(ultima ? ultima.content : '');
      } else if (acao === 'limpar') {
        const c = conversaBolha(); c.messages = []; c.updatedAt = Date.now(); c.pendente = false; salvarConversasLocal();
        try { localStorage.removeItem('axjlearn-bolha'); } catch {}
        if (user) api('/api/conversations', { method: 'POST', body: JSON.stringify({ id: 'bolha-axia', title: c.title, messages: [], updatedAt: c.updatedAt, substituir: true }) }).catch(() => {});
        renderBolhaMsgs();
      }
    });
  }
  $('#axiaReabrir').onclick = () => abrirBolha();
  $('#bolhaAnexar').onclick = () => pedirAnexo('bolha');
  $('#bolhaForm').onsubmit = async e => {
    e.preventDefault();
    const campo = $('#bolhaInput'), txt = campo.value.trim();
    if (!txt && !anexosBolha.length) return;
    campo.value = '';
    const attachments = anexosParaEnvio(anexosBolha);
    const convBolha = conversaBolha();
    registrarMensagem(convBolha, { role: 'user', content: txt || 'Olha esse anexo pra mim?', attachments: attachments.filter(a => a.dataUrl) });
    sincronizarConversa(convBolha);
    anexosBolha = []; renderAnexos();
    renderBolhaMsgs();
    const box = $('#bolhaMsgs');
    box.insertAdjacentHTML('beforeend', '<div class="msg axia digitando" id="bolhaDigitando"><i></i><i></i><i></i></div>');
    box.scrollTop = box.scrollHeight;
    try {
      const r = await askAxia(convBolha.messages.slice(-12).map(m => ({ role: m.role, content: m.content })), contextoAtual, attachments, parcial => {
        const alvo = $('#bolhaDigitando');
        if (alvo) { alvo.classList.remove('digitando'); alvo.innerHTML = formatarTexto(parcial); }
        box.scrollTop = box.scrollHeight;
      });
      registrarMensagem(convBolha, { role: 'assistant', content: r.text, limitation: r.limitation || null });
    } catch (err) {
      registrarMensagem(convBolha, { role: 'assistant', content: err.message, limitation: 'Não consegui responder agora — sua pergunta ficou guardada no histórico. Tenta de novo em instantes.' });
    }
    sincronizarConversa(convBolha);
    renderBolhaMsgs();
  };
  let drag = null;
  wrap.addEventListener('pointerdown', e => {
    const alvo = e.target.closest('#bolhaBotao, .bolha-cabeca');
    if (!alvo || (e.target.closest('button') && !e.target.closest('#bolhaBotao'))) return;
    const r = wrap.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moveu: false };
    if (wrap.setPointerCapture && e.pointerId !== undefined) { try { wrap.setPointerCapture(e.pointerId); } catch {} }
  });
  wrap.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) > 6) drag.moveu = true;
    if (!drag.moveu) return;
    const x = Math.min(Math.max(6, e.clientX - drag.dx), innerWidth - 84);
    const y = Math.min(Math.max(6, e.clientY - drag.dy), innerHeight - 84);
    wrap.style.left = x + 'px'; wrap.style.top = y + 'px'; wrap.style.right = 'auto'; wrap.style.bottom = 'auto';
    wrap.classList.add('arrastando'); posicionarPainelBolha();
  });
  const soltar = () => {
    if (!drag) return;
    if (drag.moveu) {
      wrap.dataset.arrastou = '1'; setTimeout(() => delete wrap.dataset.arrastou, 90);
      const r = wrap.getBoundingClientRect();
      try { localStorage.setItem('axjlearn-bolha-pos', JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch {}
    }
    wrap.classList.remove('arrastando'); drag = null;
  };
  wrap.addEventListener('pointerup', soltar);
  wrap.addEventListener('pointercancel', soltar);
  atualizarBolha();
}

/* ---------- conta + Google rápido ---------- */
async function loadGoogleConfig() {
  if (googleClientId) return googleClientId;
  if (googleConfigChecked) return null;
  googleConfigChecked = true;
  try { const d = await api('/api/auth/google/config'); googleClientId = d.enabled ? d.clientId : null; }
  catch { googleClientId = null; }
  return googleClientId;
}
function loadGoogleScript() {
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
async function initGoogleButton() {
  const areas = $$('.google-area');
  if (!areas.length || googleRenderizando) return;
  googleRenderizando = true;
  areas.forEach(area => { area.setAttribute('aria-busy', 'true'); if (!area.querySelector('.google-esqueleto')) area.innerHTML = googleSkeleton(); });
  try {
    /* Client ID embutido + script carregando em paralelo desde o <head> */
    const [clientId] = await Promise.all([loadGoogleConfig(), loadGoogleScript().catch(() => null)]);
    const atuais = $$('.google-area');
    if (!atuais.length) return;
    if (!clientId) {
      atuais.forEach(area => { area.removeAttribute('aria-busy'); area.innerHTML = '<div class="aviso" style="margin:0">Entrar com Google está sendo ligado. Por enquanto, usa e-mail e senha.</div>'; });
      return;
    }
    if (!(window.google && google.accounts && google.accounts.id)) throw new Error('script');
    if (!googleInitialized) {
      google.accounts.id.initialize({ client_id: clientId, callback: handleGoogleCredential, auto_select: false, cancel_on_tap_outside: true, itp_support: true });
      googleInitialized = true;
    }
    atuais.forEach(area => {
      area.removeAttribute('aria-busy');
      area.innerHTML = '<div class="google-botao"></div>';
      const largura = Math.max(240, Math.min(380, Math.floor(area.clientWidth || 320)));
      google.accounts.id.renderButton(area.querySelector('.google-botao'), {
        type: 'standard', theme: temaAtual() === 'escuro' ? 'filled_black' : 'outline',
        size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'left', locale: 'pt-BR', width: largura
      });
    });
  } catch {
    $$('.google-area').forEach(area => {
      area.removeAttribute('aria-busy');
      area.innerHTML = '<button type="button" class="google-esqueleto google-repetir"><span class="google-g" aria-hidden="true">G</span><span>Tentar o Google de novo</span></button>';
      area.querySelector('.google-repetir').onclick = () => { googleScriptPromise = null; initGoogleButton(); };
    });
  } finally { googleRenderizando = false; }
}
async function handleGoogleCredential(response) {
  $$('.google-area').forEach(area => { area.setAttribute('aria-busy', 'true'); area.innerHTML = googleSkeleton().replace('Continuar com o Google', 'Confirmando sua conta…'); });
  try {
    const d = await api('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: response.credential, returnToApp: fromApp }) });
    user = d.user;
    await afterLogin(d);
  } catch (err) {
    const erro = $('#contaErro');
    if (erro) erro.innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`;
    else toast(err.message);
    initGoogleButton();
  }
}
async function afterLogin(d) {
  try { if (user) localStorage.setItem('axjlearn-conta-hint', user.name.split(' ')[0]); } catch {}
  await pullSync(); if (estadoPendente()) pushSync();
  await Promise.all([carregarConversas(), carregarMemoria(),
    typeof carregarEstudos === 'function' ? carregarEstudos() : Promise.resolve()]);
  if (state.prefs.theme) aplicarTema(state.prefs.theme, false);
  updateContaBtn();
  if (fromApp) { await showReturnToApp(d && d.pairing); return; }
  view = 'inicio'; param = null; closeModal(); render();
  toast('Você entrou. Que bom te ver!');
  let pendente = null;
  try { pendente = sessionStorage.getItem('axjlearn-objetivo-pendente'); sessionStorage.removeItem('axjlearn-objetivo-pendente'); } catch {}
  if (pendente) gerarPlano(pendente, anexosParaEnvio(anexosPendentes));
}
async function showReturnToApp(pairing) {
  let p = pairing;
  if (!p) {
    try { p = await api('/api/pairing/create', { method: 'POST', body: '{}' }); }
    catch (err) {
      modal(`<h2>Você já está dentro</h2><p class="sub">${esc(err.message)}</p>
      <div class="acoes"><button class="btn secundario" id="continuarSite" type="button">Continuar no site</button></div>`, 'login');
      $('#continuarSite').onclick = continueOnSite;
      render(); return;
    }
  }
  modal(`<h2>Pronto, ${esc(user ? user.name.split(' ')[0] : '')}!</h2>
  <p class="sub">Toca no botão pra voltar pro aplicativo já conectado. O código vale ${p.expiresInMinutes} minutos.</p>
  <div class="codigo">${esc(p.code)}</div>
  <div class="acoes login-acoes"><a class="btn grande" href="${esc(p.deepLink)}">Voltar pro aplicativo</a>
  <button class="btn secundario" id="continuarSite" type="button">Continuar no site</button></div>
  <p class="sub login-privacidade">Se o botão não abrir o aplicativo, digita o código lá em <strong>Conectar ao site</strong>.</p>`, 'login');
  $('#continuarSite').onclick = continueOnSite;
  render();
}
async function sairDaConta() {
  if (user) { await pushSync().catch(() => {}); await sincronizarConversasPendentes().catch(() => {}); if ((estadoPendente() || conversas.some(c => c.pendente)) && !confirm('Ainda há coisas guardadas só neste aparelho esperando conexão. Sair agora apaga essa cópia local. Quer sair mesmo assim?')) return; }
  await api('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
  /* Aparelho compartilhado: nada pessoal fica pra próxima conta.
     Preserva só o tema (preferência visual, sem dado da pessoa). */
  try {
    const tema = localStorage.getItem('axjlearn-theme');
    Object.keys(localStorage)
      .filter(k => k.startsWith('axjlearn-') || k.startsWith('axj-'))
      .forEach(k => localStorage.removeItem(k));
    if (tema) localStorage.setItem('axjlearn-theme', tema);
  } catch {}
  try {
    if (window.indexedDB) ['axjlearn-arquivos', 'axjlearn-offline-v1'].forEach(n => indexedDB.deleteDatabase(n));
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'axjlearn-limpar-cache' });
    }
    if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
  } catch {}
  conversas = []; conversaAtivaId = null;
  state = emptyState();
  user = null; view = 'apresentacao'; param = null;
  contextoAtual = { modo: 'cotidiano', tela: 'apresentacao' };
  updateContaBtn(); closeModal(); render();
  toast('Você saiu. Até já!');
}
function openAccount(modoInicial) {
  if (user) {
    if (fromApp) { showReturnToApp(null); return; }
    modal(`<button class="login-fechar" type="button" onclick="closeModal()" aria-label="Fechar">${icone('fechar')}</button>
    <div class="login-marca"><span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo do AXJLearn"></span><span><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></span></div>
    <h2>Minha conta</h2><p class="sub">${esc(user.name)}<br>${esc(user.email)}</p>
    <div class="acoes login-acoes">
      <button class="btn" id="contaEspaco">${icone('usuario')} Meu espaço</button>
      <button class="btn secundario" id="contaConfig">${icone('engrenagem')} Perfil e configurações</button>
      <button class="btn secundario" id="sair">Sair da conta</button>
    </div>
    <p class="sub login-privacidade"><a href="/privacidade">Política de Privacidade</a></p>`, 'login');
    $('#contaEspaco').onclick = () => go('espaco');
    $('#contaConfig').onclick = () => go('configuracoes');
    $('#sair').onclick = sairDaConta;
    return;
  }
  const registrar = modoInicial === 'register';
  modal(`<button class="login-fechar" type="button" onclick="closeModal()" aria-label="Fechar login">${icone('fechar')}</button>
  <div class="login-marca"><span class="placa-logo"><img src="/assets/logo-axjlearn.jpg" alt="Símbolo do AXJLearn"></span><span><strong>AXJLearn</strong><small>Cursos Livres · AXIA</small></span></div>
  <h2>${registrar ? 'Criar sua conta grátis' : 'Entrar no AXJLearn'}</h2>
  <p class="sub">Conta gratuita, sem pagamento. Serve pra salvar seu progresso, suas conversas e ligar site e celular.</p>
  <div id="googleArea" class="google-area" aria-busy="true">${googleSkeleton()}</div>
  <div class="divisor"><span>ou com e-mail e senha</span></div>
  <form id="formConta">
    <span id="campoNome" ${registrar ? '' : 'hidden'}><label for="nome">Nome</label><input id="nome" type="text" autocomplete="name" placeholder="Seu nome"></span>
    <label for="email">E-mail</label><input id="email" type="email" autocomplete="email" required placeholder="seu@email.com">
    <label for="senha">Senha</label><input id="senha" type="password" autocomplete="${registrar ? 'new-password' : 'current-password'}" required minlength="8" placeholder="Sua senha">
    <div id="contaErro"></div>
    <div class="acoes login-acoes">
      <button class="btn grande" type="submit" data-modo="${registrar ? 'register' : 'login'}">${registrar ? 'Criar conta grátis' : 'Entrar'}</button>
      <button class="btn secundario" type="button" id="alternarModo">${registrar ? 'Já tenho conta — entrar' : 'Criar conta grátis'}</button>
    </div>
  </form>
  <p class="sub login-privacidade">Ao entrar, você concorda com a <a href="/privacidade">Política de Privacidade</a>.</p>`, 'login');
  initGoogleButton();
  let modo = registrar ? 'register' : 'login';
  setTimeout(() => { const campo = modo === 'register' ? $('#nome') : $('#email'); if (campo) campo.focus(); }, 60);
  const alternar = $('#alternarModo');
  if (alternar) alternar.onclick = () => openAccount(modo === 'register' ? 'login' : 'register');
  $('#formConta').onsubmit = async e => {
    e.preventDefault();
    try {
      const d = await api('/api/auth/' + modo, { method: 'POST', body: JSON.stringify({ name: $('#nome').value, email: $('#email').value, password: $('#senha').value }) });
      user = d.user;
      await afterLogin(d);
    } catch (err) { $('#contaErro').innerHTML = `<div class="aviso erro">${esc(err.message)}</div>`; }
  };
}
function updateContaBtn() {
  $('#contaBtn').textContent = user ? user.name.split(' ')[0] + ' ▾' : 'Entrar';
  const criar = $('#criarBtn'); if (criar) criar.hidden = !!user;
  mostrarSync();
}

/* ---------- ligações fixas e boot ---------- */
$$('#menuInferior button').forEach(b => {
  const ic = b.querySelector('[data-icone]');
  if (ic) ic.innerHTML = icone(ic.dataset.icone);
  b.onclick = () => { if (b.dataset.nav === 'mais') abrirMais(); else go(b.dataset.nav); };
});
$$('#topoLinks button').forEach(b => b.onclick = () => go(b.dataset.nav));
$('#marcaLink').onclick = e => { e.preventDefault(); if (user) go('inicio'); else { view = 'apresentacao'; render(); } };
$('#contaBtn').onclick = () => openAccount();
$('#criarBtn').onclick = () => openAccount('register');
$('#temaBtn').onclick = () => aplicarTema(temaAtual() === 'escuro' ? 'claro' : 'escuro', true);
aplicarTema(temaAtual(), false);
window.addEventListener('scroll', () => { const t = $('#topo'); if (t) t.classList.toggle('rolou', window.scrollY > 24); }, { passive: true });

/* Sessão persistente: cold start/rede lenta não pode parecer logout.
   Tenta /api/me algumas vezes antes de concluir que não há conta. */
async function buscarMeComRetry() {
  let ultimoErro = null;
  for (let i = 0; i < 4; i++) {
    try { return await api('/api/me'); }
    catch (e) { ultimoErro = e; await new Promise(r => setTimeout(r, 1200 * (i + 1))); }
  }
  throw ultimoErro || new Error('sem conexão');
}
initBolha();
let bootResolvido = false;
const bootTimer = setTimeout(() => {
  /* Cold start do Render free: mostra a apresentação em vez de prender
     a pessoa num esqueleto. Quando /api/me voltar, a tela se corrige. */
  if (!bootResolvido && !fromApp) { updateContaBtn(); render(); }
}, 1400);
(async () => {
  try {
    const me = await buscarMeComRetry();
    user = me.user;
    try { if (user) localStorage.setItem('axjlearn-conta-hint', user.name.split(' ')[0]); else localStorage.removeItem('axjlearn-conta-hint'); } catch {}
    axiaLigada = !!me.axiaLigada; googleLigado = !!me.googleLigado;
    if (user) {
      await pullSync(); if (estadoPendente()) pushSync();
      await Promise.all([carregarConversas(), carregarMemoria(),
        typeof carregarEstudos === 'function' ? carregarEstudos() : Promise.resolve()]);
      if (state.prefs.theme) aplicarTema(state.prefs.theme, false);
    }
  } catch {}
  bootResolvido = true;
  clearTimeout(bootTimer);
  updateContaBtn(); render();
  if (fromApp && !user) openAccount();
  else if (fromApp && user) showReturnToApp(null);
})();
