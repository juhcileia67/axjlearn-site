'use strict';
/* AXJLearn Cursos Livres — servidor standalone leve, sem dependências.
   Sem pagamento. Chaves só por variável de ambiente, nunca no código. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'axjlearn-db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const IS_PROD = process.env.NODE_ENV === 'production';
const GOOGLE_CLIENT_ID = String(process.env.GOOGLE_CLIENT_ID || '').trim();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) console.warn('[AXJLearn] SESSION_SECRET não definida: sessões caem a cada reinício. Cadastre no Render.');

/* ---------- banco simples em arquivo JSON ---------- */
let db = { users: [], sessions: [], pairingCodes: [], devices: [] };
function loadDb() {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { db = { users: [], sessions: [], pairingCodes: [], devices: [] }; }
}
let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(DB_FILE, JSON.stringify(db)); }
    catch (e) { console.error('[AXJLearn] erro ao salvar banco:', e.message); }
  }, 150);
}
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
const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 160;

const buckets = new Map();
function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(key, arr);
  return arr.length > limit;
}

function sendJson(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extraHeaders });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 512 * 1024) { reject(new Error('grande demais')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('json inválido')); } });
    req.on('error', reject);
  });
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function sessionCookie(value, maxAge) {
  return `axj_session=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}` + (IS_PROD ? '; Secure' : '');
}
function currentUser(req) {
  const raw = cookies(req).axj_session;
  if (!raw) return null;
  const s = db.sessions.find(x => x.tokenHash === sha256(raw + SESSION_SECRET) && x.expiresAt > Date.now());
  return s ? db.users.find(u => u.id === s.userId) || null : null;
}
function deviceUser(req) {
  const auth = String(req.headers.authorization || '');
  if (!auth.startsWith('Bearer ')) return null;
  const d = db.devices.find(x => x.tokenHash === sha256(auth.slice(7)));
  if (!d) return null;
  d.lastSeenAt = Date.now(); saveDb();
  return db.users.find(u => u.id === d.userId) || null;
}
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt });
const emptyState = () => ({ profile: {}, progress: {}, saved: [], notes: [], projects: [], achievements: [], communityPosts: [], updatedAt: null });

function startSession(user) {
  const t = token();
  db.sessions.push({ tokenHash: sha256(t + SESSION_SECRET), userId: user.id, expiresAt: Date.now() + 30 * 24 * 3600e3 });
  return t;
}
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
let googleJwksCache = { keys: [], expiresAt: 0 };
async function googleJwks() {
  if (googleJwksCache.keys.length && googleJwksCache.expiresAt > Date.now()) return googleJwksCache.keys;
  const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!r.ok) throw new Error('jwks ' + r.status);
  const data = await r.json();
  const maxAge = Number((String(r.headers.get('cache-control') || '').match(/max-age=(\d+)/) || [])[1] || 3600);
  googleJwksCache = { keys: Array.isArray(data.keys) ? data.keys : [], expiresAt: Date.now() + Math.max(60, maxAge) * 1000 };
  return googleJwksCache.keys;
}
const b64urlJson = part => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
async function verifyGoogleIdToken(credential) {
  const parts = String(credential || '').split('.');
  if (parts.length !== 3) throw new Error('formato');
  const header = b64urlJson(parts[0]);
  const payload = b64urlJson(parts[1]);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('algoritmo');
  let jwk = (await googleJwks()).find(k => k.kid === header.kid);
  if (!jwk) { googleJwksCache.expiresAt = 0; jwk = (await googleJwks()).find(k => k.kid === header.kid); }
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

/* ---------- AXIA (provedor por variável de ambiente) ---------- */
function axiaConfigured() { return Boolean(process.env.AXIA_API_KEY && process.env.AXIA_MODEL); }
async function axiaChat(messages) {
  const base = (process.env.AXIA_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AXIA_API_KEY },
    body: JSON.stringify({
      model: process.env.AXIA_MODEL,
      messages: [
        { role: 'system', content: 'Você é a AXIA, professora particular do AXJLearn Cursos Livres. Ensine em português simples, sem vergonha e sem tratar a pessoa como criança. Adapte ao ritmo e ao modo de aprender (ler, ouvir, praticar, conversar). Nunca sugira pagamento, assinatura ou compra: tudo no AXJLearn é gratuito. Em temas de banco, documentos, saúde e segurança, avise para conferir a regra atual na fonte oficial.' },
        ...messages.slice(-12)
      ]
    })
  });
  if (!r.ok) throw new Error('provedor respondeu ' + r.status);
  const data = await r.json();
  return data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
}

/* ---------- rotas de API ---------- */
async function api(req, res, url) {
  const ip = req.socket.remoteAddress || 'ip';
  const route = url.pathname;

  if (route === '/api/health') return sendJson(res, 200, { ok: true, app: 'AXJLearn', axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID) });

  if (route === '/api/auth/register' && req.method === 'POST') {
    if (rateLimited('reg:' + ip, 10, 15 * 60e3)) return sendJson(res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const name = clean(b.name, 80), email = clean(b.email, 160).toLowerCase(), password = String(b.password || '');
    if (!name || !emailOk(email) || password.length < 8) return sendJson(res, 400, { erro: 'Confere nome, e-mail e senha (mínimo 8 caracteres).' });
    if (db.users.some(u => u.email === email)) return sendJson(res, 409, { erro: 'Esse e-mail já tem conta. Tenta entrar.' });
    const user = { id: crypto.randomUUID(), name, email, passwordHash: hashPassword(password), createdAt: Date.now(), state: emptyState() };
    db.users.push(user);
    const t = startSession(user);
    saveDb();
    return sendJson(res, 201, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
  }

  if (route === '/api/auth/login' && req.method === 'POST') {
    if (rateLimited('login:' + ip, 20, 15 * 60e3)) return sendJson(res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const email = clean(b.email, 160).toLowerCase();
    const user = db.users.find(u => u.email === email);
    if (user && !user.passwordHash && user.googleSub) return sendJson(res, 401, { erro: 'Essa conta entra com o Google. Toca em “Entrar com Google”.' });
    if (!user || !checkPassword(String(b.password || ''), user.passwordHash)) return sendJson(res, 401, { erro: 'E-mail ou senha não conferem.' });
    const t = startSession(user);
    saveDb();
    return sendJson(res, 200, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
  }

  if (route === '/api/auth/google/config' && req.method === 'GET') {
    return sendJson(res, 200, { enabled: Boolean(GOOGLE_CLIENT_ID), clientId: GOOGLE_CLIENT_ID || null });
  }

  if (route === '/api/auth/google' && req.method === 'POST') {
    if (rateLimited('google:' + ip, 20, 15 * 60e3)) return sendJson(res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    if (!GOOGLE_CLIENT_ID) return sendJson(res, 503, { erro: 'O “Entrar com Google” ainda está sendo ligado. Por enquanto, entra com e-mail e senha.' });
    const b = await readBody(req);
    let perfil;
    try { perfil = await verifyGoogleIdToken(b.credential); }
    catch { return sendJson(res, 401, { erro: 'Não consegui confirmar tua conta do Google. Tenta de novo.' }); }
    let user = db.users.find(u => u.googleSub === perfil.sub);
    if (!user) {
      user = db.users.find(u => u.email === perfil.email);
      if (user) {
        // E-mail já verificado pelo Google: vincula na conta que já existe, sem duplicar.
        user.googleSub = perfil.sub;
        if (!user.name && perfil.name) user.name = perfil.name;
      } else {
        user = { id: crypto.randomUUID(), name: perfil.name || perfil.email.split('@')[0], email: perfil.email, passwordHash: null, googleSub: perfil.sub, createdAt: Date.now(), state: emptyState() };
        db.users.push(user);
      }
    }
    const t = startSession(user);
    const pairing = b.returnToApp ? createPairingCode(user) : null;
    saveDb();
    return sendJson(res, 200, { user: publicUser(user), ...(pairing ? { pairing } : {}) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
  }

  if (route === '/api/auth/logout' && req.method === 'POST') {
    const raw = cookies(req).axj_session;
    if (raw) db.sessions = db.sessions.filter(s => s.tokenHash !== sha256(raw + SESSION_SECRET));
    saveDb();
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });
  }

  if (route === '/api/me') {
    const u = currentUser(req);
    return sendJson(res, 200, { user: u ? publicUser(u) : null, axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID) });
  }

  /* estado do aluno (site) */
  if (route === '/api/state' && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(res, 200, { state: u.state || emptyState() });
  }
  if (route === '/api/state' && req.method === 'PUT') {
    const u = currentUser(req); if (!u) return sendJson(res, 401, { erro: 'Entra na tua conta primeiro.' });
    const b = await readBody(req);
    if (!b.state || typeof b.state !== 'object') return sendJson(res, 400, { erro: 'Estado inválido.' });
    u.state = { ...emptyState(), ...b.state, updatedAt: Date.now() };
    saveDb();
    return sendJson(res, 200, { ok: true, updatedAt: u.state.updatedAt });
  }

  /* pareamento site <-> Android */
  if (route === '/api/pairing/create' && req.method === 'POST') {
    const u = currentUser(req); if (!u) return sendJson(res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('pair:' + u.id, 10, 15 * 60e3)) return sendJson(res, 429, { erro: 'Muitos códigos. Espera um pouquinho.' });
    const pairing = createPairingCode(u);
    saveDb();
    return sendJson(res, 201, { ...pairing, instrucao: 'Digita esse código no aplicativo Android, em Conectar ao site.' });
  }
  if (route === '/api/pairing/claim' && req.method === 'POST') {
    if (rateLimited('claim:' + ip, 20, 15 * 60e3)) return sendJson(res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const code = clean(b.code, 12);
    const entry = db.pairingCodes.find(p => p.codeHash === sha256(code) && !p.used && p.expiresAt > Date.now());
    if (!entry) return sendJson(res, 404, { erro: 'Código inválido ou vencido. Gera outro no site.' });
    entry.used = true;
    const t = token();
    db.devices.push({ id: crypto.randomUUID(), userId: entry.userId, name: clean(b.deviceName, 80) || 'Android', tokenHash: sha256(t), createdAt: Date.now(), lastSeenAt: Date.now() });
    saveDb();
    const u = db.users.find(x => x.id === entry.userId);
    return sendJson(res, 200, { deviceToken: t, user: u ? publicUser(u) : null });
  }
  if (route === '/api/devices' && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(res, 200, { devices: db.devices.filter(d => d.userId === u.id).map(d => ({ id: d.id, name: d.name, createdAt: d.createdAt, lastSeenAt: d.lastSeenAt })) });
  }

  /* sincronização do Android */
  if (route === '/api/sync' && req.method === 'GET') {
    const u = deviceUser(req) || currentUser(req);
    if (!u) return sendJson(res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    return sendJson(res, 200, { user: publicUser(u), state: u.state || emptyState(), serverTime: Date.now() });
  }
  if (route === '/api/sync' && req.method === 'PUT') {
    const u = deviceUser(req) || currentUser(req);
    if (!u) return sendJson(res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    const b = await readBody(req);
    if (!b.state || typeof b.state !== 'object') return sendJson(res, 400, { erro: 'Estado inválido.' });
    u.state = { ...emptyState(), ...b.state, updatedAt: Date.now() };
    saveDb();
    return sendJson(res, 200, { ok: true, updatedAt: u.state.updatedAt });
  }

  /* AXIA */
  if (route === '/api/axia/chat' && req.method === 'POST') {
    if (!axiaConfigured()) return sendJson(res, 503, { erro: 'A AXIA ainda precisa ser ligada no servidor (variáveis AXIA_API_KEY e AXIA_MODEL no Render). O resto do site funciona normalmente.' });
    if (rateLimited('axia:' + ip, 30, 10 * 60e3)) return sendJson(res, 429, { erro: 'Muita conversa de uma vez. Espera um pouquinho.' });
    const b = await readBody(req);
    const messages = Array.isArray(b.messages) ? b.messages.filter(m => m && ['user', 'assistant'].includes(m.role)).map(m => ({ role: m.role, content: clean(m.content, 4000) })) : [];
    if (!messages.length) return sendJson(res, 400, { erro: 'Manda uma mensagem pra AXIA.' });
    try { return sendJson(res, 200, { reply: await axiaChat(messages) }); }
    catch (e) { console.error('[AXIA]', e.message); return sendJson(res, 502, { erro: 'A AXIA não conseguiu responder agora. Tenta de novo em instantes.' }); }
  }

  return sendJson(res, 404, { erro: 'Não achei esse caminho.' });
}

/* ---------- arquivos estáticos ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  if (p === '/privacidade' || p === '/privacidade/') p = '/privacidade.html';
  if (p === '/assets/logo-axjlearn.jpg') {
    return fs.readFile(path.join(PUBLIC_DIR, 'assets', 'logo-axjlearn.base64.txt'), 'utf8', (err, encoded) => {
      if (err) { res.writeHead(404); return res.end('Não achei.'); }
      res.writeHead(200, { 'Content-Type': MIME['.jpg'], 'Cache-Control': 'public, max-age=86400' });
      res.end(Buffer.from(encoded.replace(/\s/g, ''), 'base64'));
    });
  }
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Não pode.'); }
  fs.readFile(file, (err, data) => {
    if (err) { // SPA: qualquer rota do site abre o app
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(404); return res.end('Não achei.'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache, must-revalidate' }); res.end(html);
      });
    }
    const ext = path.extname(file);
    // HTML/JS/CSS sempre revalidam: nunca misturar página nova com código velho em cache.
    const revalida = ['.html', '.js', '.css'].includes(ext);
    const etag = '"' + data.length + '-' + crypto.createHash('sha1').update(data).digest('hex').slice(0, 16) + '"';
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': revalida ? 'no-cache, must-revalidate' : 'public, max-age=86400',
      ETag: etag,
    };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, headers);
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    console.error('[AXJLearn]', e.message);
    if (!res.headersSent) sendJson(res, 400, { erro: 'Pedido inválido.' });
  }
});
server.listen(PORT, () => console.log(`[AXJLearn] no ar na porta ${PORT} · AXIA ${axiaConfigured() ? 'ligada' : 'aguardando variáveis no Render'}`));
