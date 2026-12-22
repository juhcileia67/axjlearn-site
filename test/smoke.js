'use strict';
/* Teste rápido local: sobe o servidor numa porta temporária e confere o essencial. */
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3217; const BASE = 'http://127.0.0.1:' + PORT;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-test-'));
const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
  env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, SESSION_SECRET: 'teste-local', GOOGLE_CLIENT_ID: '' }, stdio: 'pipe'
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
function check(nome, ok) { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; }
(async () => {
  try {
    let r, d;
    for (let i = 0; i < 30; i++) { try { r = await fetch(BASE + '/api/health'); if (r.ok) break; } catch {} await sleep(200); }
    d = await r.json();
    check('health responde', r.ok && d.ok === true);
    check('AXIA desligada sem variável (honesto)', d.axiaLigada === false);
    check('Google desligado sem GOOGLE_CLIENT_ID (honesto)', d.googleLigado === false);
    r = await fetch(BASE + '/api/auth/google/config'); d = await r.json();
    check('config do Google não expõe ID quando desligado', r.ok && d.enabled === false && d.clientId === null);
    r = await fetch(BASE + '/api/auth/google', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ credential:'token-falso' }) });
    d = await r.json();
    check('endpoint Google recusa honesto sem Client ID (503)', r.status === 503 && /sendo ligado/.test(d.erro || ''));
    r = await fetch(BASE + '/'); const html = await r.text();
    check('página inicial abre', r.ok && html.includes('AXJLearn'));
    r = await fetch(BASE + '/assets/logo-axjlearn.jpg');
    const logoBytes = Buffer.from(await r.arrayBuffer());
    const logoOriginal = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'logo-axjlearn.jpg'));
    check('logo serve exata, sem alteração', r.ok && (r.headers.get('content-type') || '').includes('image/jpeg') && logoBytes.equals(logoOriginal));
    r = await fetch(BASE + '/catalog.js'); const cat = await r.text();
    check('catálogo com Mãe, como faz?', cat.includes('lavar calcinha') && cat.includes('cozinhar arroz'));
    check('sem pagamento no catálogo', !/R\$|checkout|assinatura paga/i.test(cat));

    r = await fetch(BASE + '/api/auth/register', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ name:'Teste', email:'teste@exemplo.com', password:'senha-teste-123' }) });
    d = await r.json(); const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    check('cria conta gratuita', r.status === 201 && !!cookie);
    r = await fetch(BASE + '/api/auth/login', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ email:'teste@exemplo.com', password:'senha-teste-123' }) });
    check('login por e-mail continua funcionando', r.ok);

    r = await fetch(BASE + '/api/pairing/create', { method:'POST', headers:{'Content-Type':'application/json', Cookie: cookie}, body:'{}' });
    d = await r.json(); check('gera código de pareamento', r.status === 201 && /^\d{6}$/.test(d.code || ''));

    r = await fetch(BASE + '/api/pairing/claim', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ code: d.code, deviceName: 'Android de teste' }) });
    d = await r.json(); check('Android reclama o código e recebe token', r.ok && !!d.deviceToken);
    const tokenAndroid = d.deviceToken;

    r = await fetch(BASE + '/api/sync', { method:'PUT', headers:{'Content-Type':'application/json', Authorization:'Bearer ' + tokenAndroid},
      body: JSON.stringify({ state:{ profile:{}, progress:{'guia:arroz':'done'}, saved:[], notes:['nota do celular'], projects:[], achievements:[], communityPosts:[] } }) });
    check('Android sincroniza progresso', r.ok);

    r = await fetch(BASE + '/api/state', { headers:{ Cookie: cookie } }); d = await r.json();
    check('site enxerga o progresso do Android', d.state && d.state.progress['guia:arroz'] === 'done');

    r = await fetch(BASE + '/api/axia/chat', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ messages:[{ role:'user', content:'oi' }] }) });
    d = await r.json();
    check('AXIA sem chave responde honesto (503)', r.status === 503 && /ligada no servidor/.test(d.erro || ''));
  } catch (e) { console.error('Erro no teste:', e.message); falhas++; }
  child.kill(); fs.rmSync(dataDir, { recursive:true, force:true });
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo ✓');
  process.exit(falhas ? 1 : 0);
})();
