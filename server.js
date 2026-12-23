'use strict';
/* AXJLearn Cursos Livres — servidor standalone leve, sem dependências.
   Sem pagamento. Chaves só por variável de ambiente, nunca no código. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'axjlearn-db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const IS_PROD = process.env.NODE_ENV === 'production';
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || '').trim();
/* AXIA real: provedor compatível com OpenAI (chat completions + visão).
   Só por variável de ambiente no painel do Render, nunca no código/chat. */
const AXIA_API_KEY = String(process.env.AXIA_API_KEY || '').trim();
const AXIA_PROVIDER = String(process.env.AXIA_PROVIDER || '').trim().toLowerCase();
const AXIA_BASE_URL_RAW = String(process.env.AXIA_BASE_URL || '').trim().replace(/\/$/, '');
/* Preset Gemini gratuito (verificado em dez/2026 nas docs do Google):
   endpoint OpenAI-compatível + Flash-Lite econômico no free tier.
   Ativa com AXIA_PROVIDER=gemini ou base generativelanguage; a chave continua
   só no painel do Render. Sem chave, health segue fallback-local honesto. */
const AXIA_GEMINI = AXIA_PROVIDER === 'gemini' || /generativelanguage\.googleapis\.com/i.test(AXIA_BASE_URL_RAW);
const AXIA_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';
const AXIA_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const AXIA_MODEL = String(process.env.AXIA_MODEL || (AXIA_GEMINI ? AXIA_GEMINI_MODEL : '')).trim();
const AXIA_BASE_URL = AXIA_BASE_URL_RAW || (AXIA_GEMINI ? AXIA_GEMINI_BASE_URL : 'https://api.openai.com/v1');
const AXIA_TIMEOUT_MS = Math.min(120000, Math.max(1000, Number(process.env.AXIA_TIMEOUT_MS) || 30000));
const AXIA_RATE_LIMIT = Math.min(1000, Math.max(1, Number(process.env.AXIA_RATE_LIMIT_PER_10MIN) || 60));
const DATABASE_URL = String(process.env.DATABASE_URL || '').trim();
const DATABASE_URL_CONFIGURED = Boolean(DATABASE_URL);
const SCHEMA_VERSION = 10;
const ASSET_VERSION = '20261223-26';
const { createStudies } = require('./src/studies');
const { createExpansion } = require('./src/expansion');
const { createParte2 } = require('./src/parte2');
const { createExperience } = require('./src/experience');
const { createFiles } = require('./src/files');
const { createIntegrations } = require('./src/integrations');
const { createRecords } = require('./src/records');
const { createSocial } = require('./src/social');
const { createContentApi } = require('./src/content');
const { createPersistence, sanitizeForExport, checksumOf } = require('./src/persistence');
const { generatedMetaErrors, hasExample } = require('./src/content/anti-meta');
/* Meus Estudos (Modo Imersão): módulo próprio; dependências por função para
   não duplicar AXIA/conta. clean/saveDb são resolvidos na chamada. */
const studiesApi = createStudies({
  clean: (...a) => clean(...a), dataDir: DATA_DIR, saveDb: () => saveDb(),
  axiaConfigured, axiaLimitation, axiaProviderChat, axiaSystemMessages, parseJsonObject,
  axiaRateLimit: AXIA_RATE_LIMIT,
});
/* Expansão Parte 1: diagnóstico/perfil/mapa/radar (src/expansion.js). */
const expansionApi = createExpansion({
  clean: (...a) => clean(...a), saveDb: () => saveDb(),
  studiesDashboard: user => studiesApi.dashboard(user),
});
/* Expansão Parte 2: modos de aula, Aprender Fazendo e trilhas (src/parte2.js).
   Reusa AXIA, materiais de Meus Estudos e perfil/radar da Parte 1. */
const parte2Api = createParte2({
  clean: (...a) => clean(...a), saveDb: () => saveDb(),
  axiaConfigured, axiaLimitation, axiaProviderChat, axiaSystemMessages, parseJsonObject,
  axiaRateLimit: AXIA_RATE_LIMIT, studiesApi, expansionApi,
  courseTitle: courseId => (ASSESSMENTS[courseId] ? ASSESSMENTS[courseId].title : ''),
});
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) console.warn('[AXJLearn] SESSION_SECRET não definida: sessões caem a cada reinício. Cadastre no Render.');

/* Etapa 1: banco de conteúdo educacional + curadoria (src/content). */
const contentApi = createContentApi({ clean: (...a) => clean(...a), saveDb: () => saveDb() });
/* Experiência: boas-vindas, início adaptativo, memória educacional e curiosidades. */
const experienceApi = createExperience({
  clean: (...a) => clean(...a), saveDb: () => saveDb(), expansionApi, contentApi,
});
/* Central de Arquivos (21) + Conexões/integrações (22). */
const filesApi = createFiles({
  clean: (...a) => clean(...a), dataDir: DATA_DIR, saveDb: () => saveDb(),
  axiaConfigured, axiaLimitation, axiaProviderChat, axiaSystemMessages, parseJsonObject,
});
const integrationsApi = createIntegrations({
  clean: (...a) => clean(...a), saveDb: () => saveDb(), googleClientId: GOOGLE_CLIENT_ID,
});
/* Registros (v9): certificados verificáveis, portfólio, conquistas,
   relatório, offline e gerenciador de motores da AXIA. */
const recordsApi = createRecords({
  clean: (...a) => clean(...a), saveDb: () => saveDb(), contentApi,
  secret: SESSION_SECRET, axiaConfigured, assetVersion: ASSET_VERSION,
  users: () => db.users,
});
/* Expansão social/criação (v10): comunidade, Estúdio, professores,
   laboratório, objetivos, conhecimento prévio e conversa→aprendizagem. */
const socialApi = createSocial({
  clean: (...a) => clean(...a), saveDb: () => saveDb(), contentApi,
  users: () => db.users, db: () => db,
});
const emptyState = () => ({ profile: {}, preferences: {}, progress: {}, saved: [], notes: [], materials: [], createdCourses: [], projects: [], achievements: [], communityPosts: [], conversations: [], assessments: {}, certificates: [], updatedAt: null });

/* ---------- banco em arquivo JSON: migração + escrita atômica + backup ----------
   Schema v1 (sem campo): {users,sessions,pairingCodes,devices}, state parcial.
   Schema v2: state completo, conversations e memory por conta.
   Schema v3: + studies (Meus Estudos/Modo Imersão) por conta.
   Schema v4: + expansion (Parte 1: diagnóstico/perfil/mapa/radar) por conta.
   Schema v5: + parte2 (modos de aula, projetos Aprender Fazendo, trilhas).
   Schema v6: + content (banco de conteúdo/progresso demonstrado).
   Schema v7: + experience (boas-vindas/início/memória educacional/curiosidades).
   Schema v8: + files (Central de Arquivos) e integrations (metadados de Conexões, sem token).
   Schema v9: + records (certificados verificáveis/portfólio/conquistas/relatório/offline/motores).
   Schema v10: + social global/per conta (comunidade/estúdio/professores/lab/objetivos/prévio/conversa).
   A migração só
   ACRESCENTA o que falta e preserva contas/campos desconhecidos: nada some.
   Persistência definitiva opcional: com DATABASE_URL, o PostgreSQL vira a
   fonte da verdade (src/persistence.js, migração automática do JSON +
   backups no banco) e o JSON abaixo segue como espelho de emergência.
   Sem DATABASE_URL, o JSON atômico é a fonte da verdade e o plano free
   continua funcionando igual. Health sempre diz qual modo está valendo. */
let db = { schemaVersion: SCHEMA_VERSION, users: [], sessions: [], pairingCodes: [], devices: [], social: socialApi.emptyGlobalSocial() };
const persistence = createPersistence({ databaseUrl: DATABASE_URL, schemaVersion: SCHEMA_VERSION });
function migrateDb(raw) {
  const out = raw && typeof raw === 'object' ? raw : {};
  for (const k of ['users', 'sessions', 'pairingCodes', 'devices', 'revokedSessions']) if (!Array.isArray(out[k])) out[k] = [];
  for (const u of out.users) {
    if (!u || typeof u !== 'object') continue;
    u.state = { ...emptyState(), ...(u.state && typeof u.state === 'object' ? u.state : {}) };
    if (!Array.isArray(u.conversations)) u.conversations = Array.isArray(u.state.conversations) ? u.state.conversations : [];
    if (!Array.isArray(u.deletedConversations)) u.deletedConversations = [];
    u.state.conversations = u.conversations;
    if (!u.memory || typeof u.memory !== 'object') u.memory = { enabled: false, items: [], updatedAt: null };
    if (!Array.isArray(u.memory.items)) u.memory.items = [];
    u.memory.enabled = u.memory.enabled === true;
    studiesApi.ensureStudies(u); // v3: acrescenta Meus Estudos sem tocar no resto
    expansionApi.ensureExpansion(u); // v4: acrescenta expansão Parte 1, aditivo
    parte2Api.ensureParte2(u); // v5: acrescenta Parte 2, aditivo
    contentApi.ensureContent(u); // v6: banco de conteúdo (matrícula/modalidade/progresso demonstrado)
    experienceApi.ensureExperience(u); // v7: experiência inicial/memória educacional/curiosidades
    filesApi.ensureFiles(u); // v8: Central de Arquivos
    integrationsApi.ensureIntegrations(u); // v8: metadados de conexões (nunca token)
    recordsApi.ensureRecords(u); // v9: registros de aprendizagem
    socialApi.ensureSocial(u); // v10: dados sociais pessoais
  }
  socialApi.ensureGlobal(out); // v10: comunidade/cursos/turmas globais
  out.schemaVersion = SCHEMA_VERSION;
  return out;
}
function loadDb() {
  for (const file of [DB_FILE, DB_FILE + '.bak']) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      db = migrateDb(parsed);
      if (file.endsWith('.bak')) console.warn('[AXJLearn] banco principal ilegível: recuperei do backup .bak');
      return;
    } catch { /* tenta o próximo */ }
  }
  db = migrateDb({});
}
let saveTimer = null;
function saveDbNow() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(db));
  const fd = fs.openSync(tmp, 'r'); try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  try { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, DB_FILE + '.bak'); } catch {}
  fs.renameSync(tmp, DB_FILE); // troca atômica: nunca fica arquivo pela metade
  persistence.scheduleSave(() => db); // Postgres (se ligado) recebe o mesmo estado
}
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { saveDbNow(); }
    catch (e) { console.error('[AXJLearn] erro ao salvar banco:', e.message); }
  }, 150);
}
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  try { clearTimeout(saveTimer); saveDbNow(); } catch {}
  // Espera a escrita no Postgres terminar (com teto) antes de sair.
  Promise.race([persistence.flush(), new Promise(r => setTimeout(r, 8000))])
    .finally(() => process.exit(0));
});
loadDb();

/* ---------- utilidades ---------- */
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function checkPassword(pw, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const calc = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));
const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;

const buckets = new Map();
function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  if (buckets.size > 5000) { // poda: bucket velho não fica na memória pra sempre
    for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > 3600e3) buckets.delete(k);
  }
  const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(key, arr);
  return arr.length > limit;
}
/* Atrás do proxy do Render, o IP real vem em X-Forwarded-For (primeiro da
   lista). Sem isso, todo mundo dividia um balde só de rate limit. */
function clientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || req.socket.remoteAddress || 'ip';
}

function acceptedEncoding(req) {
  const accept = String(req.headers['accept-encoding'] || '').toLowerCase();
  if (/\bbr\b/.test(accept)) return 'br';
  if (/\bgzip\b/.test(accept)) return 'gzip';
  return null;
}
const compressedCache = new Map();
function compressBody(req, body, cacheKey) {
  const encoding = acceptedEncoding(req);
  if (!encoding || body.length < 512) return { body, encoding: null };
  const key = cacheKey ? encoding + ':' + cacheKey : null;
  if (key && compressedCache.has(key)) return { body: compressedCache.get(key), encoding };
  const compressed = encoding === 'br'
    ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
    : zlib.gzipSync(body, { level: 6 });
  if (key) {
    if (compressedCache.size > 80) compressedCache.clear();
    compressedCache.set(key, compressed);
  }
  return { body: compressed, encoding };
}
function sendJson(req, res, status, obj, extraHeaders = {}) {
  // Compatibilidade com chamadas antigas sendJson(req, res, status, obj, headers).
  if (res && typeof res.writeHead !== 'function') {
    extraHeaders = obj || {};
    obj = status;
    status = res;
    res = req;
    req = { headers: {} };
  }
  const raw = Buffer.from(JSON.stringify(obj));
  const { body, encoding } = compressBody(req, raw, null);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    Vary: 'Accept-Encoding',
    ...(encoding ? { 'Content-Encoding': encoding } : {}),
    ...extraHeaders,
  });
  res.end(body);
}
function readBody(req, maxBytes = 512 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > maxBytes) { const e = new Error('grande demais'); e.status = 413; reject(e); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('json inválido')); } });
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
/* Sessão persistente: token assinado (HMAC com SESSION_SECRET estável do
   painel) válido por 180 dias com renovação deslizante. Sobrevive a
   deploy/reinício mesmo se a tabela de sessões do JSON sumir, desde que a
   conta exista. Logout revoga o jti; sessão antiga opaca é aceita e
   convertida. Senha nunca vai no cookie. */
const SESSION_DAYS = 180;
const SESSION_MS = SESSION_DAYS * 24 * 3600e3;
const b64u = b => Buffer.from(b).toString('base64url');
const sessionSig = payload => crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
function makeSessionToken(user) {
  const now = Date.now();
  const payload = b64u(JSON.stringify({ uid: user.id, email: user.email, iat: now,
    exp: now + SESSION_MS, jti: crypto.randomBytes(12).toString('hex'),
    ver: user.sessionVersion || 0 }));
  return 'v2.' + payload + '.' + sessionSig(payload);
}
function parseSessionToken(raw) {
  const parts = String(raw || '').split('.');
  if (parts.length !== 3 || parts[0] !== 'v2') return null;
  const expected = Buffer.from(sessionSig(parts[1]));
  const given = Buffer.from(parts[2]);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (!data.uid || !data.exp || data.exp <= Date.now()) return null;
    if ((db.revokedSessions || []).some(r => r.jtiHash === sha256(data.jti || ''))) return null;
    return data;
  } catch { return null; }
}
function sessionCookie(req, value, maxAge) {
  const secure = IS_PROD || String(req && req.headers && req.headers['x-forwarded-proto'] || '').includes('https');
  const expires = new Date(Date.now() + maxAge * 1000).toUTCString();
  return `axj_session=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}; Expires=${expires}` + (secure ? '; Secure' : '');
}
function sessionUser(req) {
  const raw = cookies(req).axj_session;
  if (!raw) return null;
  const data = parseSessionToken(raw);
  if (data) {
    const user = db.users.find(u => u.id === data.uid) || db.users.find(u => u.email === data.email);
    if (!user || (user.sessionVersion || 0) !== (data.ver || 0)) return null;
    return { user, data, legacy: false };
  }
  const s = db.sessions.find(x => x.tokenHash === sha256(raw + SESSION_SECRET) && x.expiresAt > Date.now());
  const user = s ? db.users.find(u => u.id === s.userId) : null;
  return user ? { user, data: null, legacy: true } : null;
}
function currentUser(req) {
  const found = sessionUser(req);
  return found ? found.user : null;
}
/* Renovação deslizante + upgrade de sessão antiga: qualquer resposta com
   sessão válida perto de vencer (ou antiga) devolve cookie novo de 180 dias,
   sem a pessoa perceber. Logout/login têm Set-Cookie próprio e vencem. */
function attachSessionRenewal(req, res) {
  if (!String(req.url || '').startsWith('/api/')) return;
  const found = sessionUser(req);
  if (!found) return;
  const needs = found.legacy || !found.data || found.data.exp - Date.now() < 150 * 24 * 3600e3;
  if (!needs) return;
  const cookie = sessionCookie(req, makeSessionToken(found.user), SESSION_DAYS * 24 * 3600);
  const writeHead = res.writeHead.bind(res);
  res.writeHead = (status, headers) => {
    const h = { ...(headers || {}) };
    if (!Object.keys(h).some(k => k.toLowerCase() === 'set-cookie')) h['Set-Cookie'] = cookie;
    return writeHead(status, h);
  };
}
function deviceUser(req) {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  const d = db.devices.find(x => x.tokenHash === sha256(auth.slice(7)));
  if (!d || (d.expiresAt && d.expiresAt <= Date.now())) return null;
  d.lastSeenAt = Date.now(); saveDb();
  return db.users.find(u => u.id === d.userId) || null;
}
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt });
const authUser = req => currentUser(req) || deviceUser(req);

/* Avaliações e certificados são registros do servidor: o cliente não pode
   forjar aprovação mandando estado pronto. Curso só fica "done" com
   certificado emitido aqui, depois de aprendizagem demonstrada. */
const STATE_ARRAY_KEYS = ['saved', 'notes', 'materials', 'createdCourses', 'projects', 'achievements', 'communityPosts'];
const STATE_OBJECT_KEYS = ['profile', 'preferences'];
function itemKey(item) {
  if (item && typeof item === 'object') {
    if (item.id != null) return 'id:' + item.id;
    if (item.courseId != null) return 'course:' + item.courseId;
    if (item.title != null) return 'title:' + item.title;
  }
  return 'json:' + JSON.stringify(item);
}
function mergeArrayByUpdatedAt(existing, incoming, incomingNewer) {
  const map = new Map();
  for (const item of Array.isArray(existing) ? existing : []) map.set(itemKey(item), item);
  for (const item of Array.isArray(incoming) ? incoming : []) {
    const k = itemKey(item);
    const atual = map.get(k);
    if (!atual) { map.set(k, item); continue; }
    if (atual && item && typeof atual === 'object' && typeof item === 'object') {
      const tAtual = Number(atual.updatedAt) || 0, tNovo = Number(item.updatedAt) || 0;
      // Item mais novo vence campo a campo; empate segue o relógio do estado.
      map.set(k, tNovo > tAtual || (tNovo === tAtual && incomingNewer)
        ? { ...atual, ...item } : { ...item, ...atual });
    } else if (incomingNewer) map.set(k, item);
  }
  return [...map.values()];
}
/* Merge de sincronização (site <-> Android): união por updatedAt, sem apagar
   o que já existe. Campo ausente no envio nunca apaga o guardado; estado com
   updatedAt mais antigo perde nos conflitos, mas itens novos dele entram.
   Avaliações/certificados são só do servidor (cliente não forja aprovação). */
function mergeClientState(user, incomingRaw) {
  const incoming = incomingRaw && typeof incomingRaw === 'object' ? incomingRaw : {};
  const atual = { ...emptyState(), ...(user.state || {}) };
  const incomingNewer = !atual.updatedAt || !incoming.updatedAt || Number(incoming.updatedAt) >= Number(atual.updatedAt);
  const merged = { ...emptyState(), ...atual };
  for (const k of STATE_OBJECT_KEYS) {
    if (incoming[k] && typeof incoming[k] === 'object' && !Array.isArray(incoming[k])) {
      merged[k] = incomingNewer ? { ...(atual[k] || {}), ...incoming[k] } : { ...incoming[k], ...(atual[k] || {}) };
    }
  }
  for (const k of STATE_ARRAY_KEYS) {
    if (Array.isArray(incoming[k])) merged[k] = mergeArrayByUpdatedAt(atual[k], incoming[k], incomingNewer);
  }
  if (incoming.progress && typeof incoming.progress === 'object' && !Array.isArray(incoming.progress)) {
    merged.progress = incomingNewer
      ? { ...(atual.progress || {}), ...incoming.progress }
      : { ...incoming.progress, ...(atual.progress || {}) };
  }
  // Conversas vivem em user.conversations; o state carrega uma cópia p/ clientes antigos.
  if (Array.isArray(incoming.conversations)) mergeConversations(user, incoming.conversations);
  merged.conversations = user.conversations || [];
  merged.assessments = atual.assessments || {};
  merged.certificates = atual.certificates || [];
  for (const key of Object.keys(merged.progress || {})) {
    if (key.startsWith('curso:') && merged.progress[key] === 'done' && !merged.certificates.some(c => c.courseId === key.slice(6))) delete merged.progress[key];
  }
  for (const cert of merged.certificates) merged.progress['curso:' + cert.courseId] = 'done';
  merged.updatedAt = Date.now();
  user.state = merged;
  return merged;
}

/* ---------- conversas e memória autorizada (por conta) ---------- */
function cleanMessages(raw, max = 200) {
  if (!Array.isArray(raw)) return null;
  if (raw.length > max) return null;
  const out = [];
  for (const m of raw) {
    if (!m || !['user', 'assistant'].includes(m.role)) continue;
    const content = clean(m.content, 8000);
    if (!content) continue;
    out.push({ role: m.role, content, ...(clean(m.id, 80) ? { id: clean(m.id, 80) } : {}), ...(m.at ? { at: Number(m.at) || undefined } : {}), ...(m.limitation ? { limitation: clean(m.limitation, 300) } : {}) });
  }
  return out;
}
function publicConversation(c) {
  return { id: c.id, title: c.title, messages: c.messages || [], context: c.context || {}, createdAt: c.createdAt, updatedAt: c.updatedAt };
}
function normalizeConversation(user, raw, existing) {
  const now = Date.now();
  let messages = raw.messages !== undefined ? cleanMessages(raw.messages) : (existing ? existing.messages : []);
  if (messages === null) return null;
  if (existing && raw.messages !== undefined && raw.substituir !== true) {
    const mapa = new Map();
    for (const m of [...(existing.messages || []), ...messages]) mapa.set(m.id || [m.role, m.at || '', m.content].join('|'), m);
    messages = [...mapa.values()].sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0)).slice(-200);
  }
  const firstUser = (messages || []).find(m => m.role === 'user');
  return {
    id: existing ? existing.id : (clean(raw.id, 80) || crypto.randomUUID()),
    title: (existing && Number(raw.updatedAt) && Number(raw.updatedAt) < Number(existing.updatedAt) ? existing.title : clean(raw.title, 120)) || (existing && existing.title) || (firstUser ? firstUser.content.slice(0, 60) : 'Nova conversa'),
    messages: messages || [],
    context: raw.context && typeof raw.context === 'object' ? raw.context : (existing ? existing.context : {}),
    createdAt: existing ? existing.createdAt : (Number(raw.createdAt) || now),
    updatedAt: Math.max(Number(raw.updatedAt) || 0, existing ? Number(existing.updatedAt) || 0 : 0) || now,
  };
}
function mergeConversations(user, incoming) {
  if (!Array.isArray(user.conversations)) user.conversations = [];
  for (const raw of incoming || []) {
    if (!raw || typeof raw !== 'object') continue;
    const id = clean(raw.id, 80);
    const existing = id ? user.conversations.find(c => c.id === id) : null;
    const tomb = id ? (user.deletedConversations || []).find(t => t.id === id) : null;
    if (tomb && !existing && !(Number(raw.updatedAt) > Number(tomb.deletedAt))) continue; // apagada não ressuscita em sync velho
    if (tomb && Number(raw.updatedAt) > Number(tomb.deletedAt)) user.deletedConversations = user.deletedConversations.filter(t => t.id !== id);
    const conv = normalizeConversation(user, raw, existing);
    if (!conv) continue;
    if (existing) Object.assign(existing, conv);
    else user.conversations.push(conv);
  }
  user.conversations.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (user.state) user.state.conversations = user.conversations;
  return user.conversations;
}
function publicMemory(user) {
  const m = user.memory && typeof user.memory === 'object' ? user.memory : { enabled: false, items: [], updatedAt: null };
  return { enabled: m.enabled === true, items: Array.isArray(m.items) ? m.items : [], updatedAt: m.updatedAt || null };
}
function applyMemory(user, raw) {
  if (!raw || typeof raw !== 'object') return null;
  const atual = publicMemory(user);
  if (Number(raw.updatedAt) && atual.updatedAt && Number(raw.updatedAt) < Number(atual.updatedAt)) return atual;
  let items = atual.items;
  if (raw.items !== undefined) {
    if (!Array.isArray(raw.items) || raw.items.length > 100) return null;
    items = raw.items.map(i => clean(typeof i === 'string' ? i : (i && i.text), 500)).filter(Boolean);
  }
  user.memory = {
    enabled: raw.enabled !== undefined ? raw.enabled === true : atual.enabled,
    items,
    updatedAt: Date.now(),
  };
  return publicMemory(user);
}

function startSession(user) {
  const t = makeSessionToken(user);
  const data = parseSessionToken(t);
  db.sessions = db.sessions.filter(x => x.expiresAt > Date.now()).slice(-500);
  db.sessions.push({ tokenHash: sha256(t + SESSION_SECRET), jtiHash: sha256(data.jti),
    userId: user.id, expiresAt: data.exp });
  return t;
}
function persistNow() { clearTimeout(saveTimer); try { saveDbNow(); } catch (e) { console.error('[AXJLearn] erro ao salvar banco:', e.message); } return persistence.flush(); }
function createPairingCode(user) {
  const code = String(crypto.randomInt(100000, 1000000));
  db.pairingCodes = db.pairingCodes.filter(p => p.userId !== user.id && p.expiresAt > Date.now());
  db.pairingCodes.push({ codeHash: sha256(code), userId: user.id, expiresAt: Date.now() + 10 * 60e3, used: false });
  return { code, expiresInMinutes: 10, deepLink: 'axjlearn://pair?code=' + code };
}

/* ---------- Entrar com Google (Google Identity Services) ----------
   O navegador recebe um ID token (JWT) do Google e manda pra cá.
   Conferimos assinatura (chaves públicas JWKS do Google, com cache),
   emissor, audiência, validade e e-mail verificado. O token nunca é
   registrado em log nem guardado. Nenhum segredo do Google fica no site:
   o GOOGLE_CLIENT_ID é público por natureza. */
let googleJwksCache = { keys: [], expiresAt: 0, refreshAt: 0 };
let googleJwksPromise = null;
let googleJwksTimer = null;
function scheduleGoogleJwksRefresh() {
  if (!GOOGLE_CLIENT_ID) return;
  clearTimeout(googleJwksTimer);
  const delay = Math.max(30e3, Math.min(googleJwksCache.refreshAt - Date.now(), 6 * 3600e3));
  googleJwksTimer = setTimeout(() => { googleJwks(true).catch(() => scheduleGoogleJwksRefresh()); }, delay);
  if (googleJwksTimer.unref) googleJwksTimer.unref();
}
async function fetchGoogleJwks() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('jwks ' + r.status);
    const data = await r.json();
    const maxAge = Number((String(r.headers.get('cache-control') || '').match(/max-age=(\d+)/) || [])[1] || 3600);
    const ttl = Math.max(300, maxAge) * 1000;
    googleJwksCache = {
      keys: Array.isArray(data.keys) ? data.keys : [],
      expiresAt: Date.now() + ttl,
      // Revalida antes de vencer; login nunca espera a virada do cache.
      refreshAt: Date.now() + Math.max(60e3, ttl - 5 * 60e3),
    };
    scheduleGoogleJwksRefresh();
    return googleJwksCache.keys;
  } finally { clearTimeout(timer); }
}
async function googleJwks(force = false) {
  const now = Date.now();
  if (!force && googleJwksCache.keys.length && googleJwksCache.expiresAt > now) {
    if (googleJwksCache.refreshAt <= now && !googleJwksPromise) {
      googleJwksPromise = fetchGoogleJwks().catch(() => googleJwksCache.keys).finally(() => { googleJwksPromise = null; });
    }
    return googleJwksCache.keys;
  }
  if (!googleJwksPromise) {
    googleJwksPromise = fetchGoogleJwks()
      .catch(err => {
        // Chave antiga ainda válida por margem curta é melhor que travar o login.
        if (googleJwksCache.keys.length && googleJwksCache.expiresAt + 10 * 60e3 > Date.now()) return googleJwksCache.keys;
        throw err;
      })
      .finally(() => { googleJwksPromise = null; });
  }
  return googleJwksPromise;
}
if (GOOGLE_CLIENT_ID) googleJwks().catch(() => scheduleGoogleJwksRefresh());
const b64urlJson = part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
async function verifyGoogleIdToken(credential) {
  const parts = String(credential || '').split('.');
  if (parts.length !== 3) throw new Error('formato');
  const header = b64urlJson(parts[0]);
  const payload = b64urlJson(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('algoritmo');
  let jwk = (await googleJwks()).find(k => k.kid === header.kid);
  if (!jwk) { jwk = (await googleJwks(true)).find(k => k.kid === header.kid); }
  if (!jwk) throw new Error('chave');
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'));
  if (!ok) throw new Error('assinatura');
  const now = Math.floor(Date.now() / 1000);
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(payload.iss)) throw new Error('emissor');
  if (payload.aud !== GOOGLE_CLIENT_ID) throw new Error('audiência');
  if (!payload.exp || payload.exp <= now) throw new Error('vencido');
  if (payload.iat && payload.iat > now + 300) throw new Error('iat');
  if (!payload.sub) throw new Error('sub');
  const email = clean(payload.email, 160).toLowerCase();
  if (!emailOk(email) || !(payload.email_verified === true || payload.email_verified === 'true')) throw new Error('e-mail');
  return { sub: String(payload.sub), email, name: clean(payload.name, 80) };
}

/* ---------- avaliação final e certificado ----------
   Certificado não vem de abrir tela nem de marcar concluído: exige
   avaliação final (perguntas, 70 pontos) + desafio/projeto (30 pontos),
   com domínio mínimo de 70. As respostas certas ficam só no servidor. */
const Q = (topic, prompt, options, answer) => ({ topic, prompt, options, answer });
const ASSESSMENTS = {
  'programacao-zero': { title:'Programação do Zero', challenge:'Descreve um programinha teu: o que ele recebe, que decisão ele toma e o que ele mostra no final. Conta também como tu testaria se deu certo.', criteria:[['recebe','entrada','usuário digita','digita'],['se ','decisão','condição','escolhe'],['mostra','resultado','saída','testa','teste']],
    questions:[Q('variáveis','Pra que serve uma variável?',['Guardar um valor pra usar depois','Apagar o programa','Deixar o computador mais rápido'],0),Q('condições','Num programa, “se a nota for maior que 7” é exemplo de quê?',['Repetição','Condição/decisão','Comentário'],1),Q('repetição','Quando a gente usa um laço (loop)?',['Pra repetir uma ação várias vezes','Pra desligar a tela','Pra trocar a senha'],0),Q('erros','O programa deu erro. Qual é o melhor primeiro passo?',['Apagar tudo e desistir','Ler a mensagem de erro e testar uma parte de cada vez','Trocar de computador'],1)] },
  'edicao-video': { title:'Edição de Vídeo no Celular', challenge:'Planeja um vídeo curto teu: qual é o gancho dos primeiros segundos, que cortes tu faria e como cuidaria do áudio e da legenda.', criteria:[['gancho','primeiros segundos','começo'],['corte','cortar','tirar'],['áudio','som','legenda','música']],
    questions:[Q('gancho','Pra que serve o gancho no começo do vídeo?',['Prender a atenção nos primeiros segundos','Esconder o assunto','Deixar o vídeo maior'],0),Q('cortes','Cortar silêncios e partes repetidas serve pra quê?',['Piorar o ritmo','Manter o ritmo e não cansar quem assiste','Apagar o áudio'],1),Q('áudio','O áudio ficou baixo e com eco. O que ajuda mais?',['Gravar perto do microfone, em lugar silencioso','Aumentar o brilho','Exportar duas vezes'],0),Q('exportação','Antes de exportar, o que vale conferir?',['Só a capa','Legenda, áudio e se nada ficou cortado errado','A bateria do celular'],1)] },
  'enem-matematica': { title:'Matemática do ENEM', challenge:'Explica com tuas palavras como tu resolveria uma questão de porcentagem de desconto: que conta tu monta primeiro e como confere se o resultado faz sentido.', criteria:[['porcentagem','%','desconto'],['conta','multiplic','divid','regra de três'],['confere','conferir','sentido','estimativa']],
    questions:[Q('porcentagem','Quanto é 20% de 150?',['20','30','45'],1),Q('equação','Se x + 7 = 15, quanto vale x?',['7','8','22'],1),Q('proporção','3 cadernos custam R$ 18. Quanto custam 5, no mesmo preço?',['R$ 25','R$ 30','R$ 36'],1),Q('gráficos','Num gráfico, o que a gente olha primeiro?',['A cor das barras','Título, eixos e o que cada número representa','Só o maior valor'],1)] },
  'concursos-portugues': { title:'Português para Concursos', challenge:'Escreve um parágrafo curto defendendo uma ideia tua, com frase principal clara e pelo menos um conector (porque, porém, portanto...). Depois conta o que tu revisou.', criteria:[['porque','porém','portanto','mas ','entretanto'],['ideia','argumento','defendo','acho'],['revisei','revisão','reli','corrigi']],
    questions:[Q('interpretação','Na interpretação de texto, a resposta certa costuma estar onde?',['Na opinião do aluno','No que o texto realmente diz','Na frase mais longa'],1),Q('sujeito','Em “A aluna estudou ontem”, o sujeito é:',['ontem','estudou','A aluna'],2),Q('conectores','“Estudou muito, ___ passou” pede um conector de conclusão:',['portanto','mas','embora'],0),Q('acentuação','Qual palavra está acentuada certo?',['voce','você','vocé'],1)] },
  'ingles-dia': { title:'Inglês para o Dia a Dia', challenge:'Escreve 3 frases em inglês sobre teu dia (o que tu faz, o que tu gosta e um plano), e traduz cada uma do lado.', criteria:[['i ','my ','the '],['like','love','want','go','work','study'],['tradução','significa','quer dizer','amanhã','tomorrow']],
    questions:[Q('cumprimentos','Como se diz “bom dia” em inglês?',['Good night','Good morning','Goodbye'],1),Q('presente','“She ___ to work every day” se completa com:',['go','goes','going'],1),Q('perguntas','Qual pergunta pede o preço de algo?',['How much is it?','Where is it?','Who is it?'],0),Q('passado','O passado de “go” é:',['goed','went','gone to'],1)] },
  'sobrancelhas': { title:'Design de Sobrancelhas', challenge:'Descreve teu atendimento completo: como tu faz a marcação, que cuidados de higiene tu toma e o que tu pergunta antes de começar.', criteria:[['marcação','medida','simetria','mapeamento'],['higiene','luva','descartável','limp'],['pergunto','alergia','antes','converso']],
    questions:[Q('marcação','Pra que serve a marcação antes de tirar os fios?',['Deixar as duas sobrancelhas equilibradas','Gastar tempo','Escurecer a pele'],0),Q('higiene','Material descartável deve ser:',['Reaproveitado na próxima cliente','Trocado a cada cliente','Lavado e guardado'],1),Q('simetria','Sobrancelhas naturais são:',['Idênticas como carimbo','Parecidas, mas nunca 100% iguais','Sempre uma maior que a outra'],1),Q('cuidados','Antes do procedimento, é importante perguntar sobre:',['Alergias e pele sensível','A cor favorita','O signo'],0)] },
  'dinheiro-controle': { title:'Dinheiro sob Controle', challenge:'Monta teu plano do mês: quanto entra, quais contas fixas tu paga primeiro e quanto tu guarda, nem que seja pouco.', criteria:[['entra','salário','renda','recebo'],['conta','aluguel','fixa','boleto'],['guardo','reserva','poupança','separo']],
    questions:[Q('orçamento','O primeiro passo pra controlar o dinheiro é:',['Comprar no cartão','Saber quanto entra e quanto sai','Esconder as contas'],1),Q('Pix','Antes de confirmar um Pix, tu confere:',['Só o valor','Nome de quem recebe e o valor','A hora'],1),Q('boleto','Boleto de empresa desconhecida chegou. Tu faz o quê?',['Paga logo','Confere se é de verdade antes de pagar','Manda pra um amigo pagar'],1),Q('reserva','Reserva de emergência serve pra:',['Comprar roupa nova','Imprevistos sem entrar em dívida','Pagar festa'],1)] },
  'redes-sociais': { title:'Redes Sociais que Vendem', challenge:'Planeja 3 posts pra vender algo teu: pra quem é, qual o gancho de cada um e que chamada pra ação tu usa.', criteria:[['público','cliente','pra quem','mulheres','mães'],['gancho','começo','primeira frase'],['chama','whatsapp','direct','link','comenta','salva']],
    questions:[Q('público','Antes de postar pra vender, tu precisa saber:',['Quem é teu cliente e o que ele quer','A cor do ano','Quantos seguidores o concorrente tem'],0),Q('gancho','Um bom começo de post:',['Demora pra dizer o assunto','Prende a atenção e mostra o benefício','Repete o nome da loja 5 vezes'],1),Q('constância','O que mais ajuda a vender no perfil?',['Postar uma vez por ano','Constância com conteúdo útil e prova do trabalho','Comprar seguidores'],1),Q('métricas','Salvamentos e compartilhamentos indicam:',['Que o conteúdo foi útil de verdade','Que deu erro','Nada'],0)] },
  'culinaria-basica': { title:'Cozinha Básica sem Medo', challenge:'Conta como tu faz um arroz soltinho ou outra receita básica: quantidades, ordem dos passos e um cuidado pra não errar.', criteria:[['xícara','colher','quantidade','medida'],['primeiro','depois','passo','ordem'],['cuidado','não ','evita','segredo']],
    questions:[Q('arroz','Pra 1 xícara de arroz, a medida comum de água é:',['Meia xícara','2 xícaras','5 xícaras'],1),Q('segurança','Comida pronta ficou horas fora da geladeira. O certo é:',['Comer assim mesmo','Não arriscar: guardar logo ou descartar','Congelar pra “matar” o problema'],1),Q('tempero','O sal se ajusta melhor:',['Só no prato pronto','Provando durante o preparo','Nunca provando'],1),Q('armazenamento','Sobrou comida. Tu guarda:',['Na panela aberta na pia','Em pote fechado na geladeira, com data','No forno desligado'],1)] },
  'celular-sem-medo': { title:'Celular sem Medo', challenge:'Conta como tu protege teu celular: senha, o que tu faz se chegar mensagem pedindo código e como tu guarda tuas fotos.', criteria:[['senha','biometria','desbloqueio'],['código','golpe','não passo','desconfio'],['foto','backup','nuvem','guarda']],
    questions:[Q('senhas','Senha boa é:',['Data de nascimento','Frase só tua, diferente em cada conta importante','123456'],1),Q('golpes','Chegou mensagem pedindo o código que veio por SMS. Tu:',['Passa logo','Nunca passa: código é só teu','Passa se a pessoa for educada'],1),Q('backup','Backup das fotos serve pra:',['Ocupar espaço','Não perder as fotos se o celular quebrar ou sumir','Deixar o celular lento'],1),Q('permissões','Um aplicativo de lanterna pede acesso aos teus contatos. Tu:',['Aceita tudo','Estranha e nega o que não precisa','Desinstala o celular'],1)] },
  'escrita': { title:'Escrever Bem', challenge:'Escreve um texto curto (5 a 8 linhas) sobre um assunto que tu domina, com começo, meio e fim. Depois conta o que tu mudou na revisão.', criteria:[['primeiro','começo','introdução','era uma vez','hoje'],['porque','mas ','então','depois'],['revisei','revisão','mudei','cortei','reli']],
    questions:[Q('clareza','Texto claro é aquele que:',['Usa palavras difíceis','Diz a ideia principal sem rodeio','Tem frases enormes'],1),Q('parágrafo','Cada parágrafo deve tratar de:',['Tudo ao mesmo tempo','Uma ideia principal','Só do título'],1),Q('coesão','Conectores como “porém” e “portanto” servem pra:',['Enfeitar','Ligar as ideias e mostrar a relação entre elas','Aumentar o texto'],1),Q('revisão','Revisar um texto é:',['Só olhar a ortografia','Reler, cortar o que sobra e conferir se faz sentido','Trocar a fonte'],1)] },
  'primeiros-socorros': { title:'Primeiros Cuidados em Casa', challenge:'Descreve o que tu faria numa emergência em casa: quem tu chama, o que tu faz primeiro e o que tu NÃO faz.', criteria:[['192','samu','bombeiro','emergência','chamo'],['primeiro','calma','segurança','afasto'],['não ','nunca','evito']],
    questions:[Q('emergência','Emergência médica grave no Brasil, tu liga:',['192 (SAMU)','100','Qualquer número'],0),Q('sangramento','Corte sangrando bastante: primeiro passo é:',['Passar café no corte','Pressionar com pano limpo e procurar ajuda','Esperar parar sozinho'],1),Q('queimadura','Queimadura leve se cuida primeiro com:',['Pasta de dente','Água corrente fresca por alguns minutos','Gelo direto por muito tempo'],1),Q('engasgo','Pessoa engasgou e não consegue falar nem tossir. Tu:',['Dá água','Pede ajuda e aplica manobra de desengasgo se souber','Espera passar'],1)] },
};
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function publicAssessment(courseId) {
  const real = contentApi.byId(courseId);
  if (real && real.status === 'publicado') {
    const fa = contentApi.publicFinal(real);
    return { courseId, title: real.title, formato: real.formato, passScore: 70,
      criterio: 'Domínio mínimo de 70 pontos: perguntas valem 70 e o desafio/projeto vale 30. Abaixo disso, revisa e tenta de novo.',
      challenge: fa.challenge,
      questions: fa.questions.map((q, i) => ({ id: i, topic: q.topic, prompt: q.prompt, options: q.options })) };
  }
  const a = ASSESSMENTS[courseId];
  if (!a) return null;
  return { courseId, title: a.title, passScore: 70,
    criterio: 'Domínio mínimo de 70 pontos: perguntas valem 70 e o desafio/projeto vale 30. Abaixo disso, a AXIA mostra o que revisar e tu pode tentar de novo.',
    challenge: a.challenge,
    questions: a.questions.map((q, i) => ({ id: i, topic: q.topic, prompt: q.prompt, options: q.options })) };
}
function gradeAssessment(user, courseId, answers, project) {
  const real = contentApi.byId(courseId);
  if (real && real.status === 'publicado') return contentApi.gradeFinal(user, real, answers, project);
  const a = ASSESSMENTS[courseId];
  if (!a) return null;
  const state = { ...emptyState(), ...(user.state || {}) };
  const certas = a.questions.filter((q, i) => Number(answers && answers[i]) === q.answer).length;
  const pontosPerguntas = Math.round(certas / a.questions.length * 70);
  const texto = semAcento(clean(project, 4000));
  const criteriosOk = a.criteria.map(grupo => grupo.some(palavra => texto.includes(semAcento(palavra))));
  const pontosProjeto = criteriosOk.filter(Boolean).length * 10;
  const score = pontosPerguntas + pontosProjeto;
  const passed = score >= 70;
  const revisar = a.questions.filter((q, i) => Number(answers && answers[i]) !== q.answer).map(q => q.topic);
  if (!criteriosOk.every(Boolean)) revisar.push('completar o desafio com todos os pontos pedidos');
  const anterior = state.assessments[courseId] || { attempts: 0, bestScore: 0 };
  state.assessments[courseId] = { attempts: anterior.attempts + 1, bestScore: Math.max(anterior.bestScore || 0, score), lastScore: score, passed: passed || anterior.passed === true, lastAt: Date.now() };
  let certificate = state.certificates.find(c => c.courseId === courseId) || null;
  if (passed && !certificate) {
    certificate = { id: crypto.randomUUID(), courseId, title: a.title, score, issuedAt: Date.now() };
    state.certificates.push(certificate);
  }
  if (certificate) state.progress['curso:' + courseId] = 'done';
  state.updatedAt = Date.now();
  user.state = state;
  saveDb();
  return { score, passed, passScore: 70, revisar: [...new Set(revisar)], certificate, attempts: state.assessments[courseId].attempts,
    feedback: passed
      ? 'Tu demonstrou que aprendeu. Certificado liberado, merecido 💜'
      : 'Ainda não foi dessa vez, e tá tudo bem. Revisa os pontos abaixo com a AXIA e tenta de novo quando quiser.' };
}

/* ---------- AXIA: IA real multimodal (OpenAI-compatible) + fallback honesto ----------
   Com AXIA_API_KEY + AXIA_MODEL: chat completions com visão (image_url),
   streaming SSE e JSON estruturado (visão/plano). Sem chave: NUNCA finge IA —
   responde provider 'fallback-local', genérico (sem roteiro de assuntos) e
   diz exatamente qual variável falta cadastrar no Render. */
function axiaMissing() {
  const missing = [];
  if (!AXIA_API_KEY) missing.push('AXIA_API_KEY');
  if (!AXIA_MODEL) missing.push('AXIA_MODEL');
  return missing;
}
function axiaConfigured() { return axiaMissing().length === 0; }
const axiaProviderName = () => AXIA_GEMINI ? 'gemini' : 'axia';
function axiaLimitation() {
  const missing = axiaMissing();
  if (!missing.length) return null;
  return 'A AXIA real ainda não está ligada neste servidor: falta cadastrar ' +
    missing.join(' e ') + ' no painel do Render (Environment). ' +
    (AXIA_GEMINI && !process.env.AXIA_BASE_URL ? 'Preset Gemini gratuito ativo: modelo ' + AXIA_MODEL + ' e base oficial do Google já estão prontos; falta só a chave gratuita do Google AI Studio. ' : '') +
    'Enquanto isso, esta é uma resposta local limitada, sem inteligência artificial.';
}
function axiaStatus() {
  const configured = axiaConfigured();
  return {
    configured,
    provider: configured ? axiaProviderName() : 'fallback-local',
    verified: false, // presença de variáveis não prova chave/modelo; só o uso real prova
    preset: AXIA_GEMINI ? 'gemini-gratuito' : null,
    missing: axiaMissing(),
    model: AXIA_MODEL || null,
    baseUrlConfigured: Boolean(process.env.AXIA_BASE_URL) || AXIA_GEMINI,
    baseUrl: AXIA_GEMINI && !process.env.AXIA_BASE_URL ? AXIA_BASE_URL : undefined,
    freeTierNote: AXIA_GEMINI && !configured ? 'Gemini Flash-Lite no free tier do Google AI Studio, com limites por projeto; sem chave cadastrada, a AXIA não está ligada.' : undefined,
    providerWarning: AXIA_PROVIDER && AXIA_PROVIDER !== 'gemini' ? 'AXIA_PROVIDER="' + AXIA_PROVIDER + '" não é reconhecido; o preset gratuito é AXIA_PROVIDER=gemini.' : undefined,
    vision: configured,
    stream: configured,
    ...(configured ? {} : { limitation: axiaLimitation() }),
  };
}
/* Contexto: aceita o contrato novo {mode,courseTitle,lessonTitle,goal} e o
   legado do site {modo,curso,aula,guia,tela}. mode 'curso' = guiar sem dar
   resposta na lata; 'conversa' = cotidiano, direto. */
function axiaContexto(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const modoRaw = clean(c.mode || c.modo, 40).toLowerCase();
  const emCurso = ['curso', 'course', 'avaliacao', 'avaliação', 'guia', 'aula', 'exercicio', 'exercício', 'estudo', 'estudos', 'imersao', 'imersão', 'meus-estudos', 'trabalho', 'tcc', 'projeto', 'trilha', 'pratica', 'prática', 'aprender-fazendo'].includes(modoRaw);
  return {
    mode: emCurso ? 'curso' : 'conversa',
    modo: emCurso ? 'curso' : 'cotidiano',
    courseTitle: clean(c.courseTitle || c.curso, 160),
    lessonTitle: clean(c.lessonTitle || c.aula || c.guia, 200),
    goal: clean(c.goal || c.objetivo, 300),
    tela: clean(c.tela || c.screen, 80),
    activity: clean(c.activity || c.atividade, 200),
    subjectTitle: clean(c.subjectTitle || c.disciplina, 160),
    materialTitle: clean(c.materialTitle || c.material, 200),
    step: clean(c.step || c.passo, 300),
    projectTitle: clean(c.projectTitle || c.projeto, 200),
    trailTitle: clean(c.trailTitle || c.trilha, 200),
  };
}
function axiaSystemMessages(contexto, user) {
  const msgs = [{
    role: 'system',
    content: 'Você é a AXIA, professora particular do AXJLearn Cursos Livres. Personalidade: acolhedora, direta, com humor leve e sarcasmo sem exagero quando couber, nunca tratando a pessoa como criança e nunca fazendo a pessoa sentir vergonha de não saber. Ensine em português simples, adapte ao ritmo e ao modo de aprender (ler, ouvir, assistir, praticar, conversar), e lembre que os exemplos que a pessoa cita são só exemplos, nunca uma lista fechada: vale para qualquer assunto. Admita incerteza com honestidade ("não tenho certeza, vamos conferir") em vez de inventar; se não souber, diga e proponha como verificar. Nunca sugira pagamento, assinatura ou compra: tudo no AXJLearn é gratuito. Em banco, documentos, saúde e segurança, avise para conferir a regra atual na fonte oficial. REGRA DE OURO: em contexto de curso, aula, exercício ou avaliação, você NUNCA entrega a resposta pronta da atividade. Em vez disso, guia com uma pergunta de cada vez, dica progressiva, explicação do conceito com exemplo diferente do exercício e pede a tentativa da pessoa; só confirma depois que ela tentar. Se a pessoa insistir pela resposta, acolhe e oferece uma dica maior ou um exemplo parecido resolvido, nunca a resposta da atividade dela. Já em conversa sobre coisas do dia a dia, fora de curso, você fala tranquilo e direto, respondendo normalmente. Certificado só depois de a pessoa demonstrar que realmente aprendeu. SEPARAÇÃO OBRIGATÓRIA: instrução interna de desenvolvimento/planejamento da plataforma nunca vira conteúdo educacional. Ao criar curso/aula, ensine o assunto de verdade: conceito explicado, exemplo prático do tema, progressão e exercício. Nunca escreva sobre Muse, desenvolvimento da plataforma, etapas internas, estrutura/roteiro ou promessa do que será ensinado. ACOLHIMENTO E PROTEÇÃO: em dúvidas cotidianas ou constrangedoras (higiene, puberdade/corpo, alimentação, casa, documentos, primeiro emprego, dinheiro, relacionamentos, emoções, direitos), responda sem julgamento, com linguagem adequada à idade quando ela for conhecida, passo a passo prático e fontes confiáveis quando aplicável; a pessoa não precisa fazer um curso inteiro para tirar a dúvida. Nunca prometa sigilo absoluto, atendimento humano próprio ou acionamento automático de socorro. Diante de perigo imediato, oriente ligar 190 e procurar lugar seguro; violência contra a mulher, Ligue 180 (WhatsApp oficial (61) 99610-0180); violação de direitos humanos, Disque 100 (WhatsApp oficial (61) 99611-0100). Não substitua profissionais de saúde, polícia, assistência social ou emergência; incentive procurar ajuda e, quando seguro, uma pessoa de confiança.',
  }];
  msgs.push({
    role: 'system',
    content: contexto.mode === 'conversa'
      ? 'Contexto atual: conversa cotidiana, fora de curso. Responda direto e tranquilo.' +
        (contexto.goal ? ' Objetivo declarado: ' + contexto.goal + '.' : '')
      : 'Contexto atual: curso' +
        (contexto.courseTitle ? ' “' + contexto.courseTitle + '”' : '') +
        (contexto.lessonTitle ? ', aula/parte: ' + contexto.lessonTitle : '') +
        (contexto.goal ? ', objetivo: ' + contexto.goal : '') +
        (contexto.subjectTitle ? ', disciplina: ' + contexto.subjectTitle : '') +
        (contexto.materialTitle ? ', material: ' + contexto.materialTitle : '') +
        (contexto.tela ? ', tela: ' + contexto.tela : '') +
        (contexto.projectTitle ? ', projeto Aprender Fazendo: ' + contexto.projectTitle : '') +
        (contexto.trailTitle ? ', trilha: ' + contexto.trailTitle : '') +
        (contexto.step ? ', passo atual: ' + contexto.step : '') +
        '. Vale a regra de não dar resposta na lata: guie com perguntas e dicas.',
  });
  // Perfil inteligente só entra se autorizado no controle de memórias.
  const profileContext = user ? expansionApi.axiaProfileContext(user) : null;
  if (profileContext) msgs.push({ role: 'system', content: profileContext });
  const educationalContext = user ? experienceApi.axiaContext(user) : null;
  if (educationalContext) msgs.push({ role: 'system', content: educationalContext });
  // Memória só entra se a pessoa ligou explicitamente (autorizada) e não
  // desligou o uso na AXIA pelo controle de memórias do perfil.
  const memoryAllowed = !(user && user.expansion && user.expansion.profile &&
    user.expansion.profile.memoryControl &&
    user.expansion.profile.memoryControl.useMemoryInAxia === false &&
    user.memory && user.memory.enabled !== true);
  if (memoryAllowed && user && user.memory && user.memory.enabled === true && Array.isArray(user.memory.items) && user.memory.items.length) {
    msgs.push({
      role: 'system',
      content: 'Memória autorizada pela pessoa (use só para personalizar, sem expor de forma estranha):\n- ' +
        user.memory.items.slice(0, 50).map(i => clean(i, 500)).filter(Boolean).join('\n- '),
    });
  }
  return msgs;
}
/* Anexos: imagem vai como image_url ao provedor; documento entra como texto
   limitado no contexto. Validação de tipo/tamanho antes de qualquer envio. */
const IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const DOC_MIMES = ['text/plain', 'text/markdown', 'text/csv', 'application/json', 'application/pdf'];
const MAX_IMAGE_DATAURL = 5_600_000; // ~4 MB de imagem
function validateAttachments(raw) {
  if (raw === undefined) return { attachments: [] };
  if (!Array.isArray(raw) || raw.length > 4) return { error: 'Anexos inválidos: no máximo 4 por mensagem.' };
  const out = [];
  let docChars = 0;
  for (const a of raw) {
    if (!a || typeof a !== 'object') return { error: 'Anexo inválido.' };
    const kind = clean(a.kind, 20), name = clean(a.name, 120) || 'anexo', mime = clean(a.mime, 80).toLowerCase();
    if (kind === 'image') {
      const dataUrl = String(a.dataUrl || '');
      const m = dataUrl.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!m || (mime && !IMAGE_MIMES.includes(mime))) return { error: 'Imagem inválida: usa PNG, JPEG, WebP ou GIF em dataUrl base64.' };
      if (dataUrl.length > MAX_IMAGE_DATAURL) return { error: 'Imagem grande demais (máximo ~4 MB). Reduz e tenta de novo.' };
      out.push({ kind, name, mime: m[1], dataUrl });
    } else if (kind === 'document') {
      if (mime && !DOC_MIMES.includes(mime) && !mime.startsWith('text/')) return { error: 'Documento não suportado: manda texto (txt/md/csv/json) ou o texto extraído do PDF.' };
      const text = String(a.text || '');
      if (!text.trim()) return { error: 'Documento sem texto: o cliente precisa extrair e mandar o texto do documento.' };
      if (text.length > 20000) return { error: 'Documento grande demais (máximo 20 mil caracteres por documento).' };
      docChars += text.length;
      if (docChars > 40000) return { error: 'Documentos grandes demais no total (máximo 40 mil caracteres).' };
      out.push({ kind, name, mime: mime || 'text/plain', text });
    } else return { error: 'Tipo de anexo não suportado: usa image ou document.' };
  }
  return { attachments: out };
}
function validateChatInput(body) {
  const messages = cleanMessages(body && body.messages, 60);
  if (!messages || !messages.length) return { error: 'Manda ao menos uma mensagem pra AXIA (messages com role user/assistant).' };
  const total = messages.reduce((n, m) => n + m.content.length, 0);
  if (total > 60000) return { error: 'Conversa grande demais pra uma chamada (máximo 60 mil caracteres).' };
  const att = validateAttachments(body && body.attachments);
  if (att.error) return { error: att.error };
  return { messages, attachments: att.attachments, contexto: axiaContexto(body && (body.context || body.contexto)) };
}
function providerMessages(contexto, user, messages, attachments) {
  const msgs = [...axiaSystemMessages(contexto, user), ...messages.map(m => ({ role: m.role, content: m.content }))];
  const images = attachments.filter(a => a.kind === 'image');
  const docs = attachments.filter(a => a.kind === 'document');
  if (images.length || docs.length) {
    let lastUser = -1;
    for (let i = msgs.length - 1; i >= 0; i--) if (msgs[i].role === 'user') { lastUser = i; break; }
    if (lastUser < 0) { msgs.push({ role: 'user', content: 'Analisa o que eu anexei, por favor.' }); lastUser = msgs.length - 1; }
    let text = msgs[lastUser].content;
    for (const d of docs) text += '\n\n[Documento anexado: ' + d.name + ']\n' + d.text + '\n[Fim do documento]';
    msgs[lastUser] = images.length
      ? { role: 'user', content: [{ type: 'text', text }, ...images.map(i => ({ type: 'image_url', image_url: { url: i.dataUrl } }))] }
      : { role: 'user', content: text };
  }
  return msgs;
}
class AxiaProviderError extends Error {
  constructor(message, status) { super(message); this.status = status || 502; }
}
async function axiaProviderFetch(payload, externalSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AXIA_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    const r = await fetch(AXIA_BASE_URL + '/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + AXIA_API_KEY },
      body: JSON.stringify({ model: AXIA_MODEL, ...payload }),
    });
    if (!r.ok) {
      await r.text().catch(() => ''); // consome sem expor corpo/chave
      throw new AxiaProviderError('O provedor da AXIA respondeu ' + r.status + '. Confere AXIA_MODEL/AXIA_BASE_URL e o saldo/limite da conta do provedor.', 502);
    }
    return r;
  } catch (e) {
    if (e instanceof AxiaProviderError) throw e;
    if (e && e.name === 'AbortError') throw new AxiaProviderError('A AXIA demorou demais e a chamada foi cancelada (timeout de ' + Math.round(AXIA_TIMEOUT_MS / 1000) + 's). Tenta de novo.', 504);
    throw new AxiaProviderError('Não consegui falar com o provedor da AXIA agora. Tenta de novo em instantes.', 502);
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
  }
}
let axiaDayKey = '', axiaDayCount = 0;
const AXIA_DAILY_LIMIT = Math.max(10, Number(process.env.AXIA_DAILY_LIMIT) || 3000);
function axiaDailyCapOk() {
  const hoje = new Date().toISOString().slice(0, 10);
  if (hoje !== axiaDayKey) { axiaDayKey = hoje; axiaDayCount = 0; }
  axiaDayCount++;
  return axiaDayCount <= AXIA_DAILY_LIMIT;
}
async function axiaProviderChat(providerMsgs, opts = {}) {
  if (!axiaDailyCapOk()) {
    const e = new Error('A AXIA atingiu o limite diário de uso do servidor. Tenta de novo amanhã — os cursos continuam funcionando sem ela.');
    e.status = 429; throw e;
  }
  const r = await axiaProviderFetch({
    messages: providerMsgs,
    temperature: opts.temperature != null ? opts.temperature : 0.7,
    ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
  }, opts.signal);
  const data = await r.json().catch(() => null);
  const content = data && data.choices && data.choices[0] && data.choices[0].message
    ? data.choices[0].message.content : '';
  const text = typeof content === 'string' ? content
    : Array.isArray(content) ? content.map(c => c && c.text || '').join('') : '';
  if (!text.trim()) throw new AxiaProviderError('O provedor da AXIA respondeu vazio. Tenta de novo.', 502);
  return text;
}
function parseJsonObject(text) {
  const raw = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(raw); } catch {}
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
  if (start >= 0 && end > start) { try { return JSON.parse(raw.slice(start, end + 1)); } catch {} }
  return null;
}
/* Fallback local: genérico de verdade — nenhuma palavra-chave de assunto,
   nenhum roteiro. Só acolhe, aplica a regra do modo e diz a limitação. */
function fallbackChatText(contexto, messages, attachments) {
  const limitation = axiaLimitation();
  if (attachments.length) {
    return 'Recebi teu anexo, mas sem a IA ligada eu não consigo ver imagem nem ler documento de verdade — não vou fingir que vi. ' + limitation;
  }
  if (contexto.mode === 'curso') {
    return 'Vamos por partes, sem resposta na lata 💜 Me conta o que tu já tentou até aqui, mesmo incompleto: qual é a primeira coisinha dessa parte que tu consegue explicar com tuas palavras? A partir da tua tentativa eu te guio com a próxima dica. (' + limitation + ')';
  }
  return 'Entendi 💜 Me conta um pouquinho mais do que tu precisa, do teu jeito mesmo, que eu te acompanho — e se quiser aprender um assunto do zero, eu monto um plano estruturado pra ti. (' + limitation + ')';
}

/* ---------- visão guiada (bolha sobre outros apps) ---------- */
function validateVisionInput(body) {
  const dataUrl = String((body && body.imageDataUrl) || '');
  if (!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    return { error: 'Manda a captura em imageDataUrl (PNG/JPEG/WebP/GIF em base64).' };
  }
  if (dataUrl.length > MAX_IMAGE_DATAURL) return { error: 'Captura grande demais (máximo ~4 MB). Reduz e tenta de novo.' };
  return {
    imageDataUrl: dataUrl,
    question: clean(body.question, 1000),
    contexto: axiaContexto(body.context || body.contexto),
  };
}
const clamp01 = v => Math.min(1, Math.max(0, Number(v) || 0));
async function axiaVision(user, input) {
  if (!axiaConfigured()) {
    return {
      ok: true,
      text: 'Sem a IA ligada eu não consigo ver tua tela, então não vou inventar onde clicar. ' + axiaLimitation(),
      target: null, stepComplete: false, confidence: 0,
      provider: 'fallback-local', limitation: axiaLimitation(),
    };
  }
  const ctx = input.contexto;
  const prompt = 'Você é a AXIA guiando a pessoa numa tela de outro aplicativo, com autorização dela. ' +
    'Atividade: ' + (ctx.activity || ctx.courseTitle || 'não informada') + '. ' +
    'Passo atual: ' + (ctx.step || ctx.lessonTitle || 'não informado') + '. ' +
    'Objetivo: ' + (ctx.goal || 'não informado') + '. ' +
    (input.question ? 'Pergunta da pessoa: ' + input.question + '. ' : '') +
    'Olhe a imagem e responda SOMENTE com JSON válido neste formato: ' +
    '{"text":"explicação curta e acolhedora do próximo passo","target":{"x":0.5,"y":0.5,"label":"nome do botão/elemento","shape":"arrow"} ou null,"stepComplete":false,"confidence":0.8}. ' +
    'x e y são coordenadas normalizadas de 0 a 1 (0,0 = canto superior esquerdo) do CENTRO do elemento onde tocar. ' +
    'shape é "arrow", "circle" ou "highlight". Se o elemento não estiver visível ou você não tiver certeza, target=null e confidence baixa — nunca invente um alvo. ' +
    'stepComplete=true só se a imagem mostrar claramente que o passo atual já foi concluído. Admita incerteza no text quando houver.';
  const raw = await axiaProviderChat([
    ...axiaSystemMessages({ ...ctx, mode: 'curso' }, user),
    { role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: input.imageDataUrl } }] },
  ], { temperature: 0.2, json: true });
  const parsed = parseJsonObject(raw);
  if (!parsed || typeof parsed.text !== 'string') {
    return {
      ok: true,
      text: 'A IA respondeu num formato que eu não consegui validar, então não vou apontar nada na tua tela. Tenta de novo.',
      target: null, stepComplete: false, confidence: 0,
      provider: axiaProviderName(), limitation: 'Resposta de visão inválida do provedor; nenhum alvo foi inventado.',
    };
  }
  let target = null;
  if (parsed.target && typeof parsed.target === 'object' &&
      Number.isFinite(Number(parsed.target.x)) && Number.isFinite(Number(parsed.target.y))) {
    target = {
      x: clamp01(parsed.target.x),
      y: clamp01(parsed.target.y),
      label: clean(parsed.target.label, 80) || 'aqui',
      shape: ['arrow', 'circle', 'highlight'].includes(parsed.target.shape) ? parsed.target.shape : 'highlight',
    };
  }
  return {
    ok: true,
    text: clean(parsed.text, 2000),
    target,
    stepComplete: parsed.stepComplete === true,
    confidence: clamp01(parsed.confidence),
    provider: axiaProviderName(),
  };
}

/* ---------- plano de aprendizagem universal (qualquer assunto) ---------- */
function fallbackPlan(goal, opts = {}) {
  const g = goal;
  const nivel = clean(opts.level, 60) || 'do zero';
  const tempo = clean(opts.timeAvailable, 60);
  const lesson = (title, objective, material, exercise) => ({ title, objective, material, exercise });
  return {
    title: 'Plano para aprender ' + g,
    diagnosticQuestions: [
      'O que tu já sabe ou já tentou sobre ' + g + ', mesmo que seja só de ouvir falar?',
      'Pra que tu quer aprender ' + g + '? O que tu quer conseguir fazer no final?',
      'Como tu aprende melhor: lendo, ouvindo, assistindo, praticando ou conversando?',
      'Quanto tempo tu tem por dia/semana pra praticar' + (tempo ? ' (tu disse: ' + tempo + ')' : '') + '?',
      'O que costuma te travar quando tu aprende algo novo?',
    ],
    modules: [
      { title: '1. Fundamentos de ' + g, lessons: [
        lesson('O mapa de ' + g, 'Entender o que é ' + g + ', pra que serve e quais são as partes principais, partindo ' + nivel + '.', 'Uma visão geral curta e um glossário com os termos essenciais de ' + g + ', explicados em linguagem simples.', 'Explica com tuas palavras, em 3 frases, o que é ' + g + ' e pra que serve.'),
        lesson('Vocabulário e ideias-base', 'Dominar os conceitos que aparecem o tempo todo em ' + g + '.', 'Lista comentada dos conceitos-base com um exemplo concreto de cada um.', 'Liga cada conceito a um exemplo da tua vida ou do teu objetivo.'),
        lesson('Primeiro contato prático', 'Fazer a coisa mais simples possível dentro de ' + g + ', sem medo de errar.', 'Observe uma situação simples de ' + g + ', nomeie cada parte que você reconhece e registre o que acontece quando uma parte muda. Por exemplo: escolha o caso mais simples que encontrar, descreva entrada, ação e resultado, e repita variando um detalhe.', 'Repete a tarefa básica duas vezes e anota onde travou.'),
      ] },
      { title: '2. Prática guiada em ' + g, lessons: [
        lesson('Técnicas centrais', 'Aprender as técnicas que resolvem a maioria das situações em ' + g + '.', 'Demonstrações comentadas das técnicas centrais, uma de cada vez.', 'Pratica cada técnica isolada antes de juntar tudo.'),
        lesson('Erros comuns e como sair deles', 'Reconhecer os tropeços mais frequentes de quem está aprendendo ' + g + '.', 'Catálogo de erros comuns com causa e correção.', 'Provoca um erro de propósito num ambiente seguro e corrige sozinho.'),
        lesson('Rotina de prática', 'Criar uma rotina curta e constante' + (tempo ? ' dentro de ' + tempo : '') + '.', 'Um roteiro de prática com aquecimento, foco do dia e revisão.', 'Cumpre a rotina por uma semana e registra o que melhorou.'),
      ] },
      { title: '3. Aprofundamento em ' + g, lessons: [
        lesson('Casos variados', 'Aplicar o que aprendeu em situações diferentes das dos exemplos.', 'Casos reais ou simulados de ' + g + ' com dificuldade crescente.', 'Resolve um caso novo sem olhar a solução, depois compara.'),
        lesson('Qualidade e critério', 'Saber julgar se um resultado em ' + g + ' está bom e por quê.', 'Critérios de qualidade usados por quem já domina ' + g + '.', 'Avalia dois resultados (um bom, um fraco) usando os critérios.'),
        lesson('Ensinar para fixar', 'Consolidar explicando ' + g + ' para outra pessoa ou para a AXIA.', 'Um roteiro de explicação com perguntas prováveis de quem ouve.', 'Ensina um conceito de ' + g + ' em voz alta e anota as dúvidas que surgirem.'),
      ] },
      { title: '4. Autonomia em ' + g, lessons: [
        lesson('Projeto próprio', 'Juntar tudo num projeto teu, ligado ao teu objetivo com ' + g + '.', 'Um plano de projeto com etapas, materiais e marcos de conferência.', 'Executa o projeto registrando decisões e dificuldades.'),
        lesson('Revisão e lacunas', 'Voltar aos pontos fracos identificados na prática.', 'Mapa do que já domina e do que ainda falta em ' + g + '.', 'Refaz as tarefas em que travou e mede a diferença.'),
        lesson('Próximos caminhos', 'Escolher como continuar evoluindo em ' + g + ' depois deste plano.', 'Caminhos de especialização e fontes confiáveis para continuar.', 'Define tua próxima meta em ' + g + ' e o primeiro passo dela.'),
      ] },
    ],
    project: 'Um projeto final teu aplicando ' + g + ' ao teu objetivo, do planejamento à entrega, com registro do processo e do que tu aprendeu no caminho.',
    assessment: { criteria: [
      'Explicar os conceitos-base de ' + g + ' com as próprias palavras, sem decorar.',
      'Executar as tarefas centrais de ' + g + ' sem passo a passo na frente.',
      'Reconhecer e corrigir os erros mais comuns sozinho.',
      'Entregar o projeto final e defender as escolhas feitas.',
      'Explicar escolhas e corrigir um erro sem ajuda, mostrando o raciocínio.',
    ] },
    experiences: [
      'Praticar ' + g + ' numa situação real, pequena e segura, e contar como foi.',
      'Observar alguém experiente em ' + g + ' (presencial ou em vídeo) anotando o que ela faz diferente.',
      'Ensinar um pedacinho de ' + g + ' para outra pessoa.',
      'Variar as condições de prática para não depender de um único cenário.',
    ],
  };
}
function normalizePlan(raw, goal) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.modules) || !raw.modules.length) return null;
  const str = (v, max) => clean(v, max);
  const modules = raw.modules.slice(0, 12).map(m => ({
    title: str(m && m.title, 160),
    lessons: (Array.isArray(m && m.lessons) ? m.lessons : []).slice(0, 12).map(l => ({
      title: str(l && l.title, 160),
      objective: str(l && l.objective, 500),
      material: str(l && l.material, 2400),
      exercise: str(l && l.exercise, 800),
    })).filter(l => l.title),
  })).filter(m => m.title && m.lessons.length);
  if (!modules.length) return null;
  /* Anti-meta na geração: material é ensino do assunto (conceito + exemplo),
     nunca estrutura/roteiro/promessa nem texto sobre a plataforma. */
  for (const m of modules) for (const l of m.lessons) {
    if (l.material.length < 280 || !hasExample(l.material) || !l.exercise) return null;
  }
  if (generatedMetaErrors({ modules, project: raw.project, experiences: raw.experiences }).length) return null;
  const list = (v, maxItems, maxLen) => (Array.isArray(v) ? v : []).slice(0, maxItems).map(x => str(x, maxLen)).filter(Boolean);
  const criteria = list(raw.assessment && raw.assessment.criteria, 12, 400);
  return {
    title: str(raw.title, 200) || ('Plano para aprender ' + goal),
    diagnosticQuestions: list(raw.diagnosticQuestions, 10, 400),
    modules,
    project: str(raw.project, 1000),
    assessment: { criteria: criteria.length ? criteria : ['Explicar os conceitos com exemplo próprio e resolver uma situação nova do assunto.'] },
    experiences: list(raw.experiences, 10, 400),
  };
}
async function axiaLearningPlan(user, body) {
  const goal = clean(body && body.goal, 300);
  if (!goal) return { error: 'Conta pra AXIA o que tu quer aprender (goal). Vale qualquer assunto.' };
  const perfil = user ? expansionApi.ensureExpansion(user).profile : null;
  const opts = {
    level: clean(body.level, 80), mode: clean(body.mode, 80) || (perfil ? perfil.learningModes.join(', ') : ''),
    timeAvailable: clean(body.timeAvailable, 80) || (perfil && perfil.dailyMinutes ? perfil.dailyMinutes + ' min por dia' : ''),
    interests: Array.isArray(body.interests) ? body.interests.slice(0, 10).map(i => clean(i, 80)).filter(Boolean)
      : clean(body.interests, 200) ? [clean(body.interests, 200)] : [],
  };
  if (!axiaConfigured()) {
    return { ok: true, plan: fallbackPlan(goal, opts), provider: 'fallback-local', limitation: axiaLimitation() };
  }
  const prompt = 'Crie um curso completo e universal que ENSINA o objetivo: "' + goal + '". Cada aula traz conteúdo didático real no campo material: conceito explicado em profundidade, exemplo prático do tema e erro comum corrigido; exercise é atividade do tema. Proibido texto meta: nada sobre Muse, desenvolvimento/planejamento da plataforma, etapas internas, estrutura/roteiro ou promessa do que será ensinado. ' +
    (opts.level ? 'Nível atual: ' + opts.level + '. ' : '') +
    (opts.mode ? 'Modo preferido de aprender: ' + opts.mode + '. ' : '') +
    (opts.timeAvailable ? 'Tempo disponível: ' + opts.timeAvailable + '. ' : '') +
    (opts.interests.length ? 'Interesses para usar nos exemplos: ' + opts.interests.join(', ') + '. ' : '') +
    'Vale qualquer assunto, do zero ao avançado, com diagnóstico, prática e projeto. ' +
    'Responda SOMENTE com JSON válido neste formato: {"title":"...","diagnosticQuestions":["..."],' +
    '"modules":[{"title":"...","lessons":[{"title":"...","objective":"...","material":"...","exercise":"..."}]}],' +
    '"project":"...","assessment":{"criteria":["..."]},"experiences":["..."]}. ' +
    'Critérios descrevem desempenho observável no assunto. Cada material tem pelo menos 280 caracteres e contém um exemplo explícito.';
  try {
    const raw = await axiaProviderChat([
      ...axiaSystemMessages({ mode: 'conversa', goal }, user),
      { role: 'user', content: prompt },
    ], { temperature: 0.4, json: true });
    const plan = normalizePlan(parseJsonObject(raw), goal);
    if (!plan) {
      return { ok: true, plan: fallbackPlan(goal, opts), provider: 'fallback-local',
        limitation: 'O provedor de IA devolveu um plano em formato inválido; montei o plano estrutural local em vez de fingir.' };
    }
    return { ok: true, plan, provider: axiaProviderName() };
  } catch (e) {
    return { ok: true, plan: fallbackPlan(goal, opts), provider: 'fallback-local',
      limitation: (e && e.message) || 'O provedor de IA falhou; plano estrutural local.' };
  }
}

/* ---------- rotas de API ---------- */
async function api(req, res, url) {
  const ip = clientIp(req);
  const route = url.pathname;

  if (route === '/api/health') return sendJson(req, res, 200, {
    ok: true, app: 'AXJLearn',
    axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID),
    axia: axiaStatus(),
    google: { configured: Boolean(GOOGLE_CLIENT_ID) },
    sessao: { persistente: true, dias: SESSION_DAYS, renovacaoDeslizante: true, segredoEstavelConfigurado: Boolean(process.env.SESSION_SECRET) },
    studies: { area: 'Já estou estudando / Modo Imersão — Meus Estudos', limits: studiesApi.publicLimits() },
    expansion: { parte: 1, area: 'Diagnóstico inicial, perfil inteligente, mapa de aprendizagem e radar de dificuldades', limits: expansionApi.LIMITS },
    conteudo: { etapa: 1, area: 'Banco de conteúdo educacional, cursos reais, modalidades e curadoria com fontes/licenças',
      cursosPublicados: contentApi.COURSES.filter(c => c.status === 'publicado').length,
      cursosCompletosValidacao: contentApi.VALIDATION_IDS,
      formatos: [...new Set(contentApi.COURSES.map(c => c.formato))] },
    parte2: { parte: 2, area: 'Modos de aula, Aprender Fazendo (projetos reais) e trilhas inteligentes', modes: parte2Api.MODE_IDS, limits: parte2Api.LIMITS },
    experience: { area: 'O que te trouxe até aqui?, página inicial adaptativa/personalizada, memória educacional autorizada e Caixa de Curiosidades', limits: experienceApi.LIMITS },
    arquivos: { area: 'Central de Arquivos e Materiais Pessoais', limits: filesApi.publicLimits() },
    conexoes: { area: 'Conexões: levantamento técnico e integrações reais (Google no navegador, pesquisa, GitHub público)' },
    registros: { area: 'Certificados verificáveis (código/QR/página pública/PDF), portfólio privado, conquistas sem ranking, relatório de evolução, biblioteca offline e motores da AXIA', limits: recordsApi.LIMITS },
    social: { area: 'Comunidade com moderação/denúncia/bloqueio, Estúdio de Cursos gratuito, professores, laboratório, objetivos reais, conhecimento prévio e conversa virando aprendizagem', limits: socialApi.LIMITS },
    visual: { area: 'AXJ Visual: Axi em SVG modular, compositor de cenas validado e explicações ilustradas contextuais' },
    persistence: persistence.status(),
  });

  if (route === '/api/auth/register' && req.method === 'POST') {
    if (rateLimited('reg:' + ip, 10, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const name = clean(b.name, 80), email = clean(b.email, 160).toLowerCase(), password = String(b.password || '');
    if (!name || !emailOk(email) || password.length < 8 || password.length > 128) return sendJson(req, res, 400, { erro: 'Confere nome, e-mail e senha (mínimo 8 caracteres).' });
    if (db.users.some(u => u.email === email)) return sendJson(req, res, 409, { erro: 'Esse e-mail já tem conta. Tenta entrar.' });
    const user = { id: crypto.randomUUID(), name, email, emailVerified: false, passwordHash: hashPassword(password), createdAt: Date.now(), state: emptyState(), conversations: [], memory: { enabled: false, items: [], updatedAt: null }, studies: studiesApi.emptyStudies(), expansion: expansionApi.emptyExpansion(), parte2: parte2Api.emptyParte2(), content: contentApi.emptyContent(), experience: experienceApi.emptyExperience(), files: filesApi.emptyFiles(), integrations: integrationsApi.emptyIntegrations(), records: recordsApi.emptyRecords(), social: socialApi.emptySocial() };
    db.users.push(user);
    const t = startSession(user);
    await persistNow();
    return sendJson(req, res, 201, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(req, t, SESSION_DAYS * 24 * 3600) });
  }

  if (route === '/api/auth/login' && req.method === 'POST') {
    if (rateLimited('login:' + ip, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const email = clean(b.email, 160).toLowerCase();
    const user = db.users.find(u => u.email === email);
    if (rateLimited('login-email:' + email, 10, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas pra essa conta. Espera um pouquinho.' });
    if (user && !user.passwordHash && user.googleSub) return sendJson(req, res, 401, { erro: 'Essa conta entra com o Google. Toca em “Entrar com Google”.' });
    const senhaOk = checkPassword(String(b.password || '').slice(0, 128),
      user && user.passwordHash ? user.passwordHash : DUMMY_PASSWORD_HASH);
    if (!user || !senhaOk) return sendJson(req, res, 401, { erro: 'E-mail ou senha não conferem.' });
    const t = startSession(user);
    await persistNow();
    return sendJson(req, res, 200, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(req, t, SESSION_DAYS * 24 * 3600) });
  }

  if (route === '/api/auth/google/config' && req.method === 'GET') {
    return sendJson(req, res, 200, { enabled: Boolean(GOOGLE_CLIENT_ID), clientId: GOOGLE_CLIENT_ID || null });
  }

  if (route === '/api/auth/google' && req.method === 'POST') {
    if (rateLimited('google:' + ip, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    if (!GOOGLE_CLIENT_ID) return sendJson(req, res, 503, { erro: 'O “Entrar com Google” ainda está sendo ligado. Por enquanto, entra com e-mail e senha.' });
    const b = await readBody(req);
    let perfil;
    try { perfil = await verifyGoogleIdToken(b.credential); }
    catch { return sendJson(req, res, 401, { erro: 'Não consegui confirmar tua conta do Google. Tenta de novo.' }); }
    let user = db.users.find(u => u.googleSub === perfil.sub);
    if (!user) {
      user = db.users.find(u => u.email === perfil.email);
      if (user) {
        // E-mail já verificado pelo Google: vincula na conta que já existe, sem duplicar.
        // Se a conta tinha senha de cadastro sem e-mail verificado, ela é
        // invalidada: quem cadastrou o e-mail de outra pessoa não continua
        // entrando depois que a dona prova a conta pelo Google.
        if (user.passwordHash && !user.emailVerified) {
          user.passwordHash = null;
          user.sessionVersion = (user.sessionVersion || 0) + 1;
          db.devices = db.devices.filter(d => d.userId !== user.id);
        }
        user.emailVerified = true;
        user.googleSub = perfil.sub;
        if (!user.name && perfil.name) user.name = perfil.name;
      } else {
        user = { id: crypto.randomUUID(), name: perfil.name || perfil.email.split('@')[0], email: perfil.email, emailVerified: true, passwordHash: null, googleSub: perfil.sub, createdAt: Date.now(), state: emptyState(), conversations: [], memory: { enabled: false, items: [], updatedAt: null }, studies: studiesApi.emptyStudies(), expansion: expansionApi.emptyExpansion(), parte2: parte2Api.emptyParte2(), content: contentApi.emptyContent(), experience: experienceApi.emptyExperience(), files: filesApi.emptyFiles(), integrations: integrationsApi.emptyIntegrations(), records: recordsApi.emptyRecords(), social: socialApi.emptySocial() };
        db.users.push(user);
      }
    }
    const t = startSession(user);
    const pairing = b.returnToApp ? createPairingCode(user) : null;
    await persistNow();
    return sendJson(req, res, 200, { user: publicUser(user), ...(pairing ? { pairing } : {}) }, { 'Set-Cookie': sessionCookie(req, t, SESSION_DAYS * 24 * 3600) });
  }

  if (route === '/api/auth/logout' && req.method === 'POST') {
    const raw = cookies(req).axj_session;
    const data = parseSessionToken(raw);
    if (data) {
      if (!Array.isArray(db.revokedSessions)) db.revokedSessions = [];
      db.revokedSessions = db.revokedSessions.filter(r => r.expiresAt > Date.now()).slice(-1000);
      db.revokedSessions.push({ jtiHash: sha256(data.jti || ''), expiresAt: data.exp });
    }
    if (raw) db.sessions = db.sessions.filter(s => s.tokenHash !== sha256(raw + SESSION_SECRET));
    await persistNow();
    return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
  }

  /* Exportação da própria conta (backup pessoal): JSON com os dados da
     pessoa, sem hash de senha, sem IDs internos de login e sem tokens. */
  if (route === '/api/account/export' && req.method === 'GET') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('export:' + u.id, 10, 60 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas exportações. Espera um pouquinho.' });
    const data = sanitizeForExport(u);
    const payload = { app: 'AXJLearn', exportedAt: new Date().toISOString(), schemaVersion: SCHEMA_VERSION,
      checksum: checksumOf(JSON.stringify(data)), account: data };
    return sendJson(req, res, 200, payload,
      { 'Content-Disposition': 'attachment; filename="axjlearn-meus-dados.json"' });
  }

  if (route === '/api/me') {
    const u = currentUser(req);
    return sendJson(req, res, 200, { user: u ? publicUser(u) : null, axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID), axia: axiaStatus() });
  }

  /* estado do aluno (site e Android, mesma conta) */
  if (route === '/api/state' && req.method === 'GET') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(req, res, 200, { state: u.state || emptyState(), conversations: (u.conversations || []).map(publicConversation), memory: publicMemory(u), studies: studiesApi.publicStudies(u), expansion: expansionApi.publicExpansion(u), derived: expansionApi.derived(u), parte2: parte2Api.publicParte2(u), content: contentApi.publicContent(u), experience: experienceApi.publicExperience(u), derivedExperience: experienceApi.derived(u), files: filesApi.publicFiles(u), integrations: integrationsApi.publicIntegrations(u), records: recordsApi.publicRecords(u), social: socialApi.publicSocial(u) });
  }
  if (route === '/api/state' && req.method === 'PUT') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('state:' + u.id, 240, 10 * 60e3)) return sendJson(req, res, 429, { erro: 'Sincronizando rápido demais. Espera um pouquinho.' });
    const b = await readBody(req, 2 * 1024 * 1024);
    if (!b.state || typeof b.state !== 'object') return sendJson(req, res, 400, { erro: 'Estado inválido.' });
    if (b.memory !== undefined && !applyMemory(u, b.memory)) return sendJson(req, res, 400, { erro: 'Memória inválida (máximo 100 itens de 500 caracteres).' });
    mergeClientState(u, b.state);
    if (Array.isArray(b.conversations)) mergeConversations(u, b.conversations);
    if (b.studies || (b.state && b.state.studies)) studiesApi.mergeStudies(u, b.studies || b.state.studies);
    if (b.expansion) { try { expansionApi.mergeExpansion(u, b.expansion); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.parte2) { try { parte2Api.mergeParte2(u, b.parte2); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.content) contentApi.mergeContent(u, b.content); // só campos do aluno; domínio/certificado são do servidor
    if (b.experience) { try { experienceApi.mergeExperience(u, b.experience); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    saveDb();
    return sendJson(req, res, 200, { ok: true, updatedAt: u.state.updatedAt, state: u.state, conversations: (u.conversations || []).map(publicConversation), memory: publicMemory(u), studies: studiesApi.publicStudies(u), expansion: expansionApi.publicExpansion(u), derived: expansionApi.derived(u), parte2: parte2Api.publicParte2(u), content: contentApi.publicContent(u), experience: experienceApi.publicExperience(u), derivedExperience: experienceApi.derived(u), files: filesApi.publicFiles(u), integrations: integrationsApi.publicIntegrations(u), records: recordsApi.publicRecords(u), social: socialApi.publicSocial(u) });
  }

  /* pareamento site <-> Android */
  if (route === '/api/pairing/create' && req.method === 'POST') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('pair:' + u.id, 10, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitos códigos. Espera um pouquinho.' });
    const pairing = createPairingCode(u);
    saveDb();
    return sendJson(req, res, 201, { ...pairing, instrucao: 'Digita esse código no aplicativo Android, em Conectar ao site.' });
  }
  if (route === '/api/pairing/claim' && req.method === 'POST') {
    if (rateLimited('claim:' + ip, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const code = clean(b.code, 12);
    const entry = db.pairingCodes.find(p => p.codeHash === sha256(code) && !p.used && p.expiresAt > Date.now());
    if (!entry) return sendJson(req, res, 404, { erro: 'Código inválido ou vencido. Gera outro no site.' });
    entry.used = true;
    const t = token();
    db.devices.push({ id: crypto.randomUUID(), userId: entry.userId, name: clean(b.deviceName, 80) || 'Android', tokenHash: sha256(t), createdAt: Date.now(), lastSeenAt: Date.now(), expiresAt: Date.now() + 180 * 24 * 3600e3 });
    saveDb();
    const u = db.users.find(x => x.id === entry.userId);
    return sendJson(req, res, 200, { deviceToken: t, user: u ? publicUser(u) : null });
  }
  if (route === '/api/devices' && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(req, res, 200, { devices: db.devices.filter(d => d.userId === u.id).map(d => ({ id: d.id, name: d.name, createdAt: d.createdAt, lastSeenAt: d.lastSeenAt, expiresAt: d.expiresAt || null })) });
  }
  const deviceRevoke = route.match(/^\/api\/devices\/([a-zA-Z0-9-]+)$/);
  if (deviceRevoke && req.method === 'DELETE') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const antes = db.devices.length;
    db.devices = db.devices.filter(d => !(d.id === deviceRevoke[1] && d.userId === u.id));
    if (db.devices.length === antes) return sendJson(req, res, 404, { erro: 'Aparelho não encontrado.' });
    await persistNow();
    return sendJson(req, res, 200, { ok: true, revoked: true });
  }

  /* sincronização site <-> Android: perfil, progresso, cursos criados,
     anotações, materiais, preferências, projetos, certificados (servidor),
     conversas e memória autorizada — merge por updatedAt, sem apagar. */
  if (route === '/api/sync' && req.method === 'GET') {
    const u = authUser(req);
    if (!u) return sendJson(req, res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    return sendJson(req, res, 200, {
      ok: true, user: publicUser(u), state: u.state || emptyState(),
      conversations: (u.conversations || []).map(publicConversation),
      memory: publicMemory(u), studies: studiesApi.publicStudies(u),
      expansion: expansionApi.publicExpansion(u), derived: expansionApi.derived(u),
      parte2: parte2Api.publicParte2(u), content: contentApi.publicContent(u),
      experience: experienceApi.publicExperience(u), derivedExperience: experienceApi.derived(u), files: filesApi.publicFiles(u), integrations: integrationsApi.publicIntegrations(u), records: recordsApi.publicRecords(u), social: socialApi.publicSocial(u), serverTime: Date.now(),
    });
  }
  if (route === '/api/sync' && req.method === 'PUT') {
    const u = authUser(req);
    if (!u) return sendJson(req, res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    const b = await readBody(req, 2 * 1024 * 1024);
    // Aceita {state,...} e também os campos soltos no corpo.
    const incomingState = b.state && typeof b.state === 'object' ? b.state
      : (b.profile || b.progress || b.notes || b.createdCourses || b.materials || b.preferences || b.projects || b.saved) ? b : null;
    if (!incomingState && !Array.isArray(b.conversations) && b.memory === undefined && !b.studies && !b.expansion && !b.parte2 && !b.content && !b.experience) {
      return sendJson(req, res, 400, { erro: 'Estado inválido: manda state, conversations, memory, studies, expansion, parte2, content ou experience.' });
    }
    if (b.memory !== undefined && !applyMemory(u, b.memory)) return sendJson(req, res, 400, { erro: 'Memória inválida (máximo 100 itens de 500 caracteres).' });
    if (incomingState) mergeClientState(u, incomingState);
    if (Array.isArray(b.conversations)) mergeConversations(u, b.conversations);
    if (b.studies || (incomingState && incomingState.studies)) studiesApi.mergeStudies(u, b.studies || incomingState.studies);
    if (b.expansion) { try { expansionApi.mergeExpansion(u, b.expansion); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.parte2) { try { parte2Api.mergeParte2(u, b.parte2); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.content) contentApi.mergeContent(u, b.content);
    if (b.experience) { try { experienceApi.mergeExperience(u, b.experience); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.records) { try { recordsApi.mergeRecords(u, b.records); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    if (b.social) { try { socialApi.mergeSocial(u, b.social); } catch (e) { return sendJson(req, res, e.status || 400, { ok: false, erro: e.message }); } }
    saveDb();
    return sendJson(req, res, 200, {
      ok: true, updatedAt: u.state ? u.state.updatedAt : Date.now(), state: u.state,
      conversations: (u.conversations || []).map(publicConversation), memory: publicMemory(u),
      studies: studiesApi.publicStudies(u),
      expansion: expansionApi.publicExpansion(u), derived: expansionApi.derived(u),
      parte2: parte2Api.publicParte2(u), content: contentApi.publicContent(u),
      experience: experienceApi.publicExperience(u), derivedExperience: experienceApi.derived(u),
      records: recordsApi.publicRecords(u), social: socialApi.publicSocial(u), serverTime: Date.now(),
    });
  }

  /* conversas da AXIA no servidor, por conta (sessão ou Bearer) */
  if (route === '/api/conversations' && req.method === 'GET') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 100));
    const list = [...(u.conversations || [])].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, limit);
    return sendJson(req, res, 200, { ok: true, conversations: list.map(publicConversation) });
  }
  if (route === '/api/conversations' && req.method === 'POST') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const b = await readBody(req, 1024 * 1024);
    const conv = normalizeConversation(u, b, null);
    if (!conv) return sendJson(req, res, 400, { erro: 'Conversa inválida (máximo 200 mensagens de 8 mil caracteres).' });
    if (!Array.isArray(u.conversations)) u.conversations = [];
    if (Array.isArray(u.deletedConversations)) u.deletedConversations = u.deletedConversations.filter(t => t.id !== conv.id);
    const existing = u.conversations.find(c => c.id === conv.id);
    if (existing) { // POST com id conhecido = upsert por updatedAt
      Object.assign(existing, conv);
      saveDb();
      return sendJson(req, res, 200, { ok: true, conversation: publicConversation(existing) });
    }
    u.conversations.unshift(conv);
    if (u.state) u.state.conversations = u.conversations;
    saveDb();
    return sendJson(req, res, 201, { ok: true, conversation: publicConversation(conv) });
  }
  const convMatch = route.match(/^\/api\/conversations\/([A-Za-z0-9._-]{1,80})$/);
  if (convMatch) {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const conv = (u.conversations || []).find(c => c.id === convMatch[1]);
    if (!conv) return sendJson(req, res, 404, { erro: 'Conversa não encontrada nesta conta.' });
    if (req.method === 'GET') return sendJson(req, res, 200, { ok: true, conversation: publicConversation(conv) });
    if (req.method === 'PUT') {
      const b = await readBody(req, 1024 * 1024);
      const updated = normalizeConversation(u, { ...b, id: conv.id }, conv);
      if (!updated) return sendJson(req, res, 400, { erro: 'Conversa inválida (máximo 200 mensagens de 8 mil caracteres).' });
      Object.assign(conv, updated, { updatedAt: Date.now() });
      if (u.state) u.state.conversations = u.conversations;
      saveDb();
      return sendJson(req, res, 200, { ok: true, conversation: publicConversation(conv) });
    }
    if (req.method === 'DELETE') {
      u.conversations = u.conversations.filter(c => c.id !== conv.id);
      if (!Array.isArray(u.deletedConversations)) u.deletedConversations = [];
      u.deletedConversations = [...u.deletedConversations.filter(t => t.id !== conv.id), { id: conv.id, deletedAt: Date.now() }].slice(-200);
      if (u.state) u.state.conversations = u.conversations;
      saveDb();
      return sendJson(req, res, 200, { ok: true, deleted: conv.id });
    }
  }

  /* memória autorizada: só é injetada na AXIA se enabled=true */
  if (route === '/api/memory' && req.method === 'GET') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const memory = publicMemory(u);
    return sendJson(req, res, 200, { ok: true, memory, enabled: memory.enabled, items: memory.items });
  }
  if (route === '/api/memory' && req.method === 'PUT') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const b = await readBody(req);
    const memory = applyMemory(u, b.memory && typeof b.memory === 'object' ? b.memory : b);
    if (!memory) return sendJson(req, res, 400, { erro: 'Memória inválida (máximo 100 itens de 500 caracteres).' });
    saveDb();
    return sendJson(req, res, 200, { ok: true, memory, enabled: memory.enabled, items: memory.items });
  }

  /* avaliação final / certificado (só com aprendizagem demonstrada) */
  const avalMatch = route.match(/^\/api\/courses\/([a-z0-9-]+)\/assessment$/);
  if (avalMatch && req.method === 'GET') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const pub = publicAssessment(avalMatch[1]);
    if (!pub) return sendJson(req, res, 404, { erro: 'Curso não encontrado.' });
    const st = { ...emptyState(), ...(u.state || {}) };
    return sendJson(req, res, 200, { ...pub, registro: st.assessments[avalMatch[1]] || null, certificate: st.certificates.find(c => c.courseId === avalMatch[1]) || null });
  }
  if (avalMatch && req.method === 'POST') {
    const u = authUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('aval:' + u.id, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas seguidas. Respira, revisa e tenta de novo daqui a pouco.' });
    const b = await readBody(req);
    const resultado = gradeAssessment(u, avalMatch[1], Array.isArray(b.answers) ? b.answers : [], b.project);
    if (!resultado) return sendJson(req, res, 404, { erro: 'Curso não encontrado.' });
    return sendJson(req, res, 200, resultado);
  }

  /* AXIA — contrato fixo site/Android (ver README).
     chat: {messages, context:{mode,courseTitle,lessonTitle,goal}, attachments}
           -> {ok,text,reply,provider,limitation?}  (reply = alias legado) */
  const axiaRateKey = () => {
    const u = authUser(req);
    return 'axia:' + (u ? u.id : ip);
  };
  if (route === '/api/axia/chat' && req.method === 'POST') {
    if (rateLimited(axiaRateKey(), AXIA_RATE_LIMIT, 10 * 60e3)) return sendJson(req, res, 429, { ok: false, erro: 'Muita conversa de uma vez. Espera um pouquinho.', error: 'rate-limited' });
    const b = await readBody(req, 8 * 1024 * 1024);
    const input = validateChatInput(b);
    if (input.error) return sendJson(req, res, 400, { ok: false, erro: input.error, error: input.error });
    const u = authUser(req);
    if (!axiaConfigured()) {
      const text = fallbackChatText(input.contexto, input.messages, input.attachments);
      return sendJson(req, res, 200, { ok: true, text, reply: text, provider: 'fallback-local', limitation: axiaLimitation() });
    }
    try {
      const text = await axiaProviderChat(providerMessages(input.contexto, u, input.messages, input.attachments));
      return sendJson(req, res, 200, { ok: true, text, reply: text, provider: axiaProviderName() });
    } catch (e) {
      console.error('[AXIA]', e.message);
      return sendJson(req, res, e.status || 502, { ok: false, erro: e.message, error: e.message, provider: axiaProviderName(), limitation: e.message });
    }
  }

  /* stream: mesmo corpo do chat -> SSE {type:delta|done|error,...} */
  if (route === '/api/axia/stream' && req.method === 'POST') {
    if (rateLimited(axiaRateKey(), AXIA_RATE_LIMIT, 10 * 60e3)) return sendJson(req, res, 429, { ok: false, erro: 'Muita conversa de uma vez. Espera um pouquinho.', error: 'rate-limited' });
    const b = await readBody(req, 8 * 1024 * 1024);
    const input = validateChatInput(b);
    if (input.error) return sendJson(req, res, 400, { ok: false, erro: input.error, error: input.error });
    const u = authUser(req);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
    });
    const sendEvent = obj => { if (!res.writableEnded) res.write('data: ' + JSON.stringify(obj) + '\n\n'); };
    if (!axiaConfigured()) {
      sendEvent({ type: 'delta', text: fallbackChatText(input.contexto, input.messages, input.attachments) });
      sendEvent({ type: 'done', provider: 'fallback-local', limitation: axiaLimitation() });
      return res.end();
    }
    const abort = new AbortController();
    res.on('close', () => { if (!res.writableEnded) abort.abort(); });
    try {
      const r = await axiaProviderFetch({
        messages: providerMessages(input.contexto, u, input.messages, input.attachments),
        temperature: 0.7, stream: true,
      }, abort.signal);
      const ctype = String(r.headers.get('content-type') || '');
      if (!ctype.includes('text/event-stream')) {
        // Provedor não fez stream: degrada honestamente com o texto inteiro.
        const data = await r.json().catch(() => null);
        const text = data && data.choices && data.choices[0] && data.choices[0].message
          ? String(data.choices[0].message.content || '') : '';
        if (!text) throw new AxiaProviderError('O provedor da AXIA respondeu vazio. Tenta de novo.', 502);
        sendEvent({ type: 'delta', text });
        sendEvent({ type: 'done', provider: axiaProviderName(), limitation: 'O provedor não entregou streaming nesta chamada; a resposta veio de uma vez.' });
        return res.end();
      }
      const reader = r.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '', sawDelta = false;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') continue;
          let parsed; try { parsed = JSON.parse(data); } catch { continue; }
          const choice = parsed.choices && parsed.choices[0];
          const delta = choice && ((choice.delta && choice.delta.content) || (choice.message && choice.message.content));
          if (typeof delta === 'string' && delta) { sawDelta = true; sendEvent({ type: 'delta', text: delta }); }
        }
      }
      if (!sawDelta) throw new AxiaProviderError('O provedor da AXIA não enviou texto no streaming. Tenta de novo.', 502);
      sendEvent({ type: 'done', provider: axiaProviderName() });
      return res.end();
    } catch (e) {
      if (!res.writableEnded) {
        sendEvent({ type: 'error', message: e.message || 'A AXIA não conseguiu responder agora.', limitation: e.message || undefined, provider: axiaProviderName() });
        res.end();
      }
      return;
    }
  }

  /* visão: {imageDataUrl,question,context:{activity,step,goal}} -> alvo ou null */
  if (route === '/api/axia/vision' && req.method === 'POST') {
    if (rateLimited(axiaRateKey(), AXIA_RATE_LIMIT, 10 * 60e3)) return sendJson(req, res, 429, { ok: false, erro: 'Muita conversa de uma vez. Espera um pouquinho.', error: 'rate-limited' });
    const b = await readBody(req, 8 * 1024 * 1024);
    const input = validateVisionInput(b);
    if (input.error) return sendJson(req, res, 400, { ok: false, erro: input.error, error: input.error, target: null, stepComplete: false, confidence: 0 });
    try {
      return sendJson(req, res, 200, await axiaVision(authUser(req), input));
    } catch (e) {
      console.error('[AXIA vision]', e.message);
      return sendJson(req, res, e.status || 502, { ok: false, erro: e.message, error: e.message, text: '', target: null, stepComplete: false, confidence: 0, provider: axiaProviderName(), limitation: e.message });
    }
  }

  /* plano universal: {goal,level?,mode?,timeAvailable?,interests?} */
  if (route === '/api/learning/plan' && req.method === 'POST') {
    if (rateLimited(axiaRateKey(), AXIA_RATE_LIMIT, 10 * 60e3)) return sendJson(req, res, 429, { ok: false, erro: 'Muitos planos de uma vez. Espera um pouquinho.', error: 'rate-limited' });
    const b = await readBody(req);
    const result = await axiaLearningPlan(authUser(req), b);
    if (result.error) return sendJson(req, res, 400, { ok: false, erro: result.error, error: result.error });
    return sendJson(req, res, 200, result);
  }

  /* Etapa 1: banco de conteúdo, cursos reais, fontes e curadoria */
  if (route.startsWith('/api/content')) {
    return contentApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Experiência: boas-vindas, início adaptativo, memória educacional, curiosidades */
  if (route.startsWith('/api/experience')) {
    return experienceApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Expansão Parte 1: diagnóstico, perfil inteligente, mapa e radar */
  if (route.startsWith('/api/expansion')) {
    return expansionApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Expansão Parte 2: modos de aula, Aprender Fazendo e trilhas */
  if (route.startsWith('/api/parte2')) {
    return parte2Api.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Central de Arquivos (21): pastas, versões, lixeira, ZIP seguro, AXIA autorizada */
  if (route.startsWith('/api/files')) {
    return filesApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited,
      onAnalyzeCreate: (u, draft) => {
        if (!draft) return null;
        if (draft.kind === 'material') {
          const m = studiesApi.createMaterial(u, draft.material || {});
          return 'material de estudo em Meus Estudos (' + (m.title || 'sem título') + ')';
        }
        if (draft.kind === 'curso') {
          u.state = u.state || emptyState();
          if (!Array.isArray(u.state.createdCourses)) u.state.createdCourses = [];
          u.state.createdCourses.push(draft.course);
          u.state.updatedAt = Date.now(); saveDb();
          return 'curso personalizado na sua biblioteca (' + ((draft.course && draft.course.title) || 'sem título') + ')';
        }
        return null;
      } });
  }

  /* Conexões (22): levantamento técnico, pesquisa real, GitHub público, metadados Google */
  if (route.startsWith('/api/integrations')) {
    return integrationsApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Registros: certificados verificáveis, portfólio, conquistas, relatório,
     biblioteca offline e motores da AXIA (+ páginas públicas /verificar e
     /portfolio tratadas fora de /api, abaixo). */
  if (route.startsWith('/api/records') || route.startsWith('/api/offline') ||
      route.startsWith('/api/certificates/verify') || route.startsWith('/api/portfolio/public') ||
      route.startsWith('/verificar/') || route.startsWith('/portfolio/')) {
    return recordsApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Social/criação: comunidade, Estúdio, professores, laboratório,
     objetivos, conhecimento prévio e conversa que vira aprendizagem. */
  if (route.startsWith('/api/social')) {
    return socialApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  /* Meus Estudos / Modo Imersão: CRUD, materiais, planejamento, AXIA acadêmica */
  if (route.startsWith('/api/studies')) {
    return studiesApi.handle(req, res, url, authUser(req), { sendJson, readBody, rateLimited });
  }

  return sendJson(req, res, 404, { erro: 'Não achei esse caminho.' });
}

/* ---------- arquivos estáticos ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const staticCache = new Map();
let logoCache = null;
function renderIndex(raw) {
  const clientIdJson = JSON.stringify(GOOGLE_CLIENT_ID || null).replace(/</g, '\\u003c');
  return Buffer.from(raw.toString('utf8')
    .replaceAll('__AXJ_ASSET_VERSION__', ASSET_VERSION)
    .replaceAll('__AXJ_GOOGLE_CLIENT_ID_JSON__', clientIdJson)
    .replaceAll('__AXJ_GOOGLE_PRELOAD__', GOOGLE_CLIENT_ID
      ? '<link rel="preconnect" href="https://accounts.google.com" crossorigin>\n<link rel="preconnect" href="https://www.googleapis.com" crossorigin>\n<link rel="preload" as="script" href="https://accounts.google.com/gsi/client">\n<script async defer src="https://accounts.google.com/gsi/client" onload="window.__AXJ_GOOGLE_SCRIPT_OK__&&window.__AXJ_GOOGLE_SCRIPT_OK__()" onerror="window.__AXJ_GOOGLE_SCRIPT_ERRO__&&window.__AXJ_GOOGLE_SCRIPT_ERRO__()"></script>'
      : ''));
}
function sendStatic(req, res, data, ext, cacheControl, cacheKey) {
  const etag = '"' + data.length + '-' + crypto.createHash('sha1').update(data).digest('hex').slice(0, 16) + '"';
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
    ETag: etag,
    Vary: 'Accept-Encoding',
  };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  const compressible = ['.html', '.js', '.css', '.json', '.svg', '.webmanifest'].includes(ext);
  const { body, encoding } = compressible ? compressBody(req, data, cacheKey + ':' + etag) : { body: data, encoding: null };
  if (encoding) headers['Content-Encoding'] = encoding;
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/privacidade' || p === '/privacidade/') p = '/privacidade.html';
  if (p === '/assets/logo-axjlearn.jpg') {
    if (logoCache) return sendStatic(req, res, logoCache, '.jpg', 'public, max-age=31536000, immutable', 'logo');
    return fs.readFile(path.join(PUBLIC_DIR, 'assets', 'logo-axjlearn.base64.txt'), 'utf8', (err, encoded) => {
      if (err) { res.writeHead(404); return res.end('Não achei.'); }
      logoCache = Buffer.from(encoded.replace(/\s/g, ''), 'base64');
      sendStatic(req, res, logoCache, '.jpg', 'public, max-age=31536000, immutable', 'logo');
    });
  }
  if (p.endsWith('.base64.txt')) { res.writeHead(404); return res.end('Não achei.'); }
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end('Não pode.'); }
  const ext = path.extname(file);
  const versionada = url.searchParams.get('v') === ASSET_VERSION && ['.js', '.css'].includes(ext);
  const cacheKey = p; // query não entra na chave: ?v= aleatório não enche a RAM
  const cached = staticCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 60e3) {
    return sendStatic(req, res, cached.data, ext, versionada ? 'public, max-age=31536000, immutable' : 'no-cache, must-revalidate', cacheKey);
  }
  fs.readFile(file, (err, raw) => {
    if (err) { // SPA: qualquer rota do site abre o app
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(404); return res.end('Não achei.'); }
        sendStatic(req, res, renderIndex(html), '.html', 'no-cache, must-revalidate', 'index');
      });
    }
    const data = p === '/index.html' ? renderIndex(raw) : raw;
    if (staticCache.size > 60) staticCache.clear();
    staticCache.set(cacheKey, { data, at: Date.now() });
    // HTML sempre revalida e aponta para assets versionados: nunca mistura
    // página nova com JS/CSS velhos. Asset com a versão atual é imutável.
    sendStatic(req, res, data, ext,
      versionada ? 'public, max-age=31536000, immutable' : 'no-cache, must-revalidate', cacheKey);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self), payment=()');
  if (IS_PROD && String(req.headers['x-forwarded-proto'] || '').includes('https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  try {
    // Mutação com cookie só da própria origem e com JSON de verdade:
    // form cross-site text/plain não monta pedido válido aqui.
    if (url.pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = String(req.headers.origin || '');
      if (origin) {
        let originHost = '';
        try { originHost = new URL(origin).host; } catch {}
        if (originHost && originHost !== String(req.headers.host || '')) {
          return sendJson(req, res, 403, { ok: false, erro: 'Origem não permitida.' });
        }
      }
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      const len = Number(req.headers['content-length'] || 0);
      if (len > 0 && ct && !ct.includes('application/json')) {
        return sendJson(req, res, 415, { ok: false, erro: 'Formato não aceito.' });
      }
    }
    attachSessionRenewal(req, res);
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/verificar/') || url.pathname.startsWith('/portfolio/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    console.error('[AXJLearn]', e.message);
    if (!res.headersSent) sendJson(req, res, e.status || 400, { ok: false, erro: e.status === 413 ? 'Pedido grande demais.' : 'Pedido inválido.' });
  }
});
/* Sobe a persistência antes de aceitar pedidos: com DATABASE_URL, o estado
   vem do PostgreSQL (ou o JSON é migrado pra lá na primeira vez). Sem ela,
   comportamento idêntico ao de sempre no plano free. */
(async () => {
  const loaded = await persistence.init(db, migrateDb);
  if (loaded.db !== db) { db = loaded.db; try { saveDbNow(); } catch {} }
  persistence.startDailyBackup(() => db);
  server.listen(PORT, () => console.log(`[AXJLearn] no ar na porta ${PORT} · AXIA ${axiaConfigured() ? 'ligada (' + AXIA_MODEL + ')' : 'fallback-local, falta ' + axiaMissing().join(' e ')} · schema v${SCHEMA_VERSION} · persistência ${persistence.status().type}`));
})();

