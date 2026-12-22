'use strict';
/* Teste rápido local: sobe o servidor numa porta temporária e confere o essencial. */
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs'); const os = require('os'); const path = require('path');
const PORT = 3217; const BASE = 'http://127.0.0.1:' + PORT;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-test-'));
const promptsAxia = [];
const mockAxia = http.createServer((req, res) => {
  let body=''; req.on('data', c=>body+=c); req.on('end', () => {
    promptsAxia.push(JSON.parse(body || '{}').messages || []);
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify({ choices:[{ message:{ content:'resposta do provedor de teste' } }] }));
  });
});
let child;
async function startServer(){
  await new Promise(r => mockAxia.listen(0, '127.0.0.1', r));
  child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, SESSION_SECRET: 'teste-local', GOOGLE_CLIENT_ID: '',
      AXIA_API_KEY:'chave-de-teste', AXIA_MODEL:'modelo-teste', AXIA_BASE_URL:'http://127.0.0.1:'+mockAxia.address().port+'/v1' }, stdio: 'pipe'
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
function check(nome, ok) { console.log((ok ? 'OK  ' : 'FALHOU  ') + nome); if (!ok) falhas++; }
(async () => {
  try {
    await startServer();
    let r, d;
    for (let i = 0; i < 30; i++) { try { r = await fetch(BASE + '/api/health'); if (r.ok) break; } catch {} await sleep(200); }
    d = await r.json();
    check('health responde', r.ok && d.ok === true);
    check('AXIA ligada no provedor de teste', d.axiaLigada === true);
    check('Google desligado sem GOOGLE_CLIENT_ID (honesto)', d.googleLigado === false);
    r = await fetch(BASE + '/api/auth/google/config'); d = await r.json();
    check('config do Google não expõe ID quando desligado', r.ok && d.enabled === false && d.clientId === null);
    r = await fetch(BASE + '/api/auth/google', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ credential:'token-falso' }) });
    d = await r.json();
    check('endpoint Google recusa honesto sem Client ID (503)', r.status === 503 && /sendo ligado/.test(d.erro || ''));
    r = await fetch(BASE + '/'); const html = await r.text();
    check('página inicial abre', r.ok && html.includes('AXJLearn'));
    check('esqueleto honesto de cold start na primeira resposta', html.includes('boot-skeleton') && html.includes('servidor gratuito acordando'));
    check('sem Client ID não carrega script do Google à toa', !html.includes('accounts.google.com/gsi/client'));
    r = await fetch(BASE + '/app.js?v=20261222-6', { headers:{ 'Accept-Encoding':'gzip' } });
    const appComprimido = Buffer.from(await r.arrayBuffer());
    check('asset versionado comprimido e imutável', r.headers.get('content-encoding') === 'gzip' && /immutable/.test(r.headers.get('cache-control') || '') && Number(r.headers.get('content-length') || 999999) < 30000);
    r = await fetch(BASE + '/styles.css?v=20261222-6', { headers:{ 'Accept-Encoding':'br' } });
    await r.arrayBuffer();
    check('CSS aceita Brotli', r.headers.get('content-encoding') === 'br');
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

    r = await fetch(BASE + '/'); const home = await r.text();
    check('bolha flutuante da AXIA no site', home.includes('id="axiaBolha"') && home.includes('id="bolhaPainel"') && home.includes('20261222-6'));
    const appJs = await (await fetch(BASE + '/app.js?v=20261222-6')).text();
    check('fallback local não dá resposta na lata em curso', appJs.includes('não vou te dar a resposta na lata'));
    check('fallback cotidiano responde direto', appJs.includes('Arroz soltinho: 1 xícara'));

    r = await fetch(BASE + '/api/axia/chat', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ messages:[{ role:'user', content:'me dá a resposta do exercício' }], contexto:{ modo:'curso', curso:'Programação do Zero' } }) });
    d = await r.json();
    const promptCurso = (promptsAxia.at(-1) || []).map(m=>m.content).join(' ');
    check('prompt em curso proíbe resposta na lata', r.ok && /NUNCA entrega a resposta pronta/.test(promptCurso) && /Programação do Zero/.test(promptCurso));
    r = await fetch(BASE + '/api/axia/chat', { method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ messages:[{ role:'user', content:'como cozinha arroz?' }], contexto:{ modo:'cotidiano' } }) });
    const promptDia = (promptsAxia.at(-1) || []).map(m=>m.content).join(' ');
    check('prompt cotidiano é direto', /conversa cotidiana/.test(promptDia) && /direto e tranquilo/.test(promptDia));

    r = await fetch(BASE + '/api/state', { method:'PUT', headers:{'Content-Type':'application/json', Cookie: cookie},
      body: JSON.stringify({ state:{ profile:{}, progress:{'curso:programacao-zero':'done'}, saved:[], notes:[], projects:[], achievements:[], communityPosts:[], certificates:[{courseId:'programacao-zero',title:'forjado',score:100}] } }) });
    r = await fetch(BASE + '/api/state', { headers:{ Cookie: cookie } }); d = await r.json();
    check('certificado forjado pelo cliente é recusado', !(d.state.certificates || []).length && d.state.progress['curso:programacao-zero'] !== 'done');

    r = await fetch(BASE + '/api/courses/programacao-zero/assessment', { headers:{ Cookie: cookie } }); d = await r.json();
    check('avaliação final sem gabarito exposto', r.ok && d.passScore === 70 && d.questions.length === 4 && d.questions.every(q => !('answer' in q)));
    r = await fetch(BASE + '/api/courses/programacao-zero/assessment', { method:'POST', headers:{'Content-Type':'application/json', Cookie: cookie},
      body: JSON.stringify({ answers:[1,0,1,0], project:'não sei ainda, vou revisar e tentar de novo com calma depois de estudar mais um pouco.' }) });
    d = await r.json();
    check('sem demonstrar, certificado fica bloqueado', r.ok && d.passed === false && !d.certificate && d.revisar.length > 0);
    r = await fetch(BASE + '/api/courses/programacao-zero/assessment', { method:'POST', headers:{'Content-Type':'application/json', Cookie: cookie},
      body: JSON.stringify({ answers:[0,1,0,1], project:'Meu programa recebe a nota que o usuário digita, se a nota for maior que sete ele mostra aprovado, senão mostra revisar; eu testo com notas diferentes pra conferir o resultado.' }) });
    d = await r.json();
    check('com domínio demonstrado, certificado libera', r.ok && d.passed === true && d.score >= 70 && !!d.certificate);
    r = await fetch(BASE + '/api/state', { headers:{ Cookie: cookie } }); d = await r.json();
    check('certificado e conclusão registrados no servidor', d.state.certificates.some(c=>c.courseId==='programacao-zero') && d.state.progress['curso:programacao-zero'] === 'done');
  } catch (e) { console.error('Erro no teste:', e.message); falhas++; }
  if (child) child.kill(); mockAxia.close(); fs.rmSync(dataDir, { recursive:true, force:true });
  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo ✓');
  process.exit(falhas ? 1 : 0);
})();
