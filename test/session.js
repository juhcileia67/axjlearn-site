'use strict';
/* Sessão persistente: fechar/reabrir, reinício/deploy simulado, sessão
   antiga convertida, renovação deslizante, logout revoga, Bearer intacto. */
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const crypto = require('crypto');
let falhas = 0;
const check = (n, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + n); if (!ok) falhas++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-session-'));
const SECRET = 'segredo-estavel-de-teste';
let port = 18761;
async function start(secret) {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')],
    { env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, SESSION_SECRET: secret || SECRET, NODE_ENV: 'production' }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return { srv, base }; } catch {}
    await sleep(100);
  }
  throw new Error('servidor não subiu');
}
async function req(base, method, p, body, cookie, headers) {
  const r = await fetch(base + p, { method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...(headers || {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})),
    setCookie: r.headers.get('set-cookie') || '' };
}
const cookieOf = sc => (sc.match(/axj_session=[^;]+/) || [''])[0];

async function main() {
  let { srv, base } = await start();
  const reg = await req(base, 'POST', '/api/auth/register',
    { name: 'Ju Teste', email: 'ju@exemplo.com', password: 'senha-teste-123' });
  check('conta criada', reg.status === 201);
  const sc = reg.setCookie;
  check('cookie persistente 180 dias com Expires/HttpOnly/SameSite/Secure',
    /Max-Age=15552000/.test(sc) && /Expires=/.test(sc) && /HttpOnly/.test(sc) &&
    /SameSite=Lax/.test(sc) && /Secure/.test(sc) && /Path=\//.test(sc));
  let cookie = cookieOf(sc);
  check('token assinado v2, sem senha', decodeURIComponent(cookie).includes('v2.') && !cookie.includes('senha'));
  check('fechar/reabrir: /api/me reconhece', (await req(base, 'GET', '/api/me', null, cookie)).data.user.email === 'ju@exemplo.com');
  const health = await req(base, 'GET', '/api/health');
  check('health anuncia sessão persistente', health.data.sessao && health.data.sessao.dias === 180 && health.data.sessao.segredoEstavelConfigurado === true);

  /* reinício/deploy simulado: mesmo DATA_DIR e mesmo segredo */
  srv.kill(); await sleep(300); port++;
  ({ srv, base } = await start());
  check('reinício com mesmo segredo mantém login', (await req(base, 'GET', '/api/me', null, cookie)).data.user !== null);

  /* tabela de sessões apagada (JSON parcial): token assinado sobrevive */
  srv.kill(); await sleep(300);
  const dbFile = path.join(dataDir, 'axjlearn-db.json');
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  const userId = db.users[0].id;
  db.sessions = [];
  fs.writeFileSync(dbFile, JSON.stringify(db)); port++;
  ({ srv, base } = await start());
  check('sessões apagadas no deploy não deslogam', (await req(base, 'GET', '/api/me', null, cookie)).data.user !== null);

  /* sessão antiga opaca: aceita e convertida pra v2 na resposta */
  const legacy = 'token-antigo-opaco-de-teste';
  srv.kill(); await sleep(300);
  const db2 = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  db2.sessions = [{ tokenHash: crypto.createHash('sha256').update(legacy + SECRET).digest('hex'),
    userId, expiresAt: Date.now() + 86400e3 }];
  fs.writeFileSync(dbFile, JSON.stringify(db2)); port++;
  ({ srv, base } = await start());
  const mig = await req(base, 'GET', '/api/me', null, 'axj_session=' + legacy);
  check('sessão antiga aceita e convertida (renovação deslizante)',
    mig.data.user !== null && mig.setCookie.includes('v2.') && /Max-Age=15552000/.test(mig.setCookie));
  cookie = cookieOf(mig.setCookie);

  /* Bearer Android continua: pareamento + sync */
  const pair = await req(base, 'POST', '/api/pairing/create', {}, cookie);
  const claim = await req(base, 'POST', '/api/pairing/claim', { code: pair.data.code, deviceName: 'teste' });
  check('pareamento Android gera Bearer', claim.status === 200 && Boolean(claim.data.deviceToken));
  const sync = await req(base, 'GET', '/api/sync', null, null, { Authorization: 'Bearer ' + claim.data.deviceToken });
  check('Bearer acessa sync', sync.status === 200);

  /* logout manual revoga de verdade */
  await req(base, 'POST', '/api/auth/logout', {}, cookie);
  check('logout revoga token assinado', (await req(base, 'GET', '/api/me', null, cookie)).data.user === null);
  const login = await req(base, 'POST', '/api/auth/login', { email: 'ju@exemplo.com', password: 'senha-teste-123' });
  check('login de novo emite sessão longa', login.status === 200 && /Max-Age=15552000/.test(login.setCookie));
  cookie = cookieOf(login.setCookie);

  /* segredo trocado invalida (por isso SESSION_SECRET precisa ser estável) */
  srv.kill(); await sleep(300); port++;
  ({ srv, base } = await start('outro-segredo'));
  check('segredo diferente não aceita token', (await req(base, 'GET', '/api/me', null, cookie)).data.user === null);
  srv.kill();

  const app = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  check('cliente: credentials same-origin + retry do /api/me no boot',
    app.includes("credentials: 'same-origin'") && app.includes('buscarMeComRetry'));
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo na sessão persistente.');
  process.exit(falhas ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
