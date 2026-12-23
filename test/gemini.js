'use strict';
/* Preset Gemini gratuito: sem chave = fallback honesto pedindo só a chave;
   com chave = provider gemini consistente, sem fingir verificação. */
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
let falhas = 0;
const check = (n, ok) => { console.log((ok ? 'OK  ' : 'FALHOU  ') + n); if (!ok) falhas++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function subir(porta, extraEnv) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axjlearn-gemini-'));
  const env = { ...process.env, PORT: String(porta), DATA_DIR: dataDir, SESSION_SECRET: 'teste' };
  delete env.AXIA_API_KEY; delete env.AXIA_MODEL; delete env.AXIA_BASE_URL; delete env.DATABASE_URL;
  Object.assign(env, extraEnv);
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`http://localhost:${porta}/api/health`); if (r.ok) return { srv, health: await r.json() }; } catch {}
    await sleep(200);
  }
  srv.kill(); throw new Error('servidor não subiu na porta ' + porta);
}

(async () => {
  let { srv, health } = await subir(3341, { AXIA_PROVIDER: 'gemini' });
  try {
    check('gemini sem chave: fallback honesto', health.axia.configured === false && health.axia.provider === 'fallback-local');
    check('gemini sem chave: falta só a chave', JSON.stringify(health.axia.missing) === JSON.stringify(['AXIA_API_KEY']));
    check('gemini sem chave: modelo e base oficiais prontos',
      health.axia.model === 'gemini-3.5-flash-lite' &&
      health.axia.baseUrl === 'https://generativelanguage.googleapis.com/v1beta/openai');
    check('gemini sem chave: nota free tier presente', /free tier/i.test(health.axia.freeTierNote || ''));
  } finally { srv.kill(); }

  ({ srv, health } = await subir(3342, { AXIA_PROVIDER: 'gemini', AXIA_API_KEY: 'chave-falsa-de-teste' }));
  try {
    check('gemini com chave: provider gemini', health.axia.configured === true && health.axia.provider === 'gemini');
    check('gemini com chave: sem nota de sem-chave', !health.axia.freeTierNote);
    check('gemini com chave: verificação não fingida', health.axia.verified === false);
  } finally { srv.kill(); }

  ({ srv, health } = await subir(3343, { AXIA_PROVIDER: 'google' }));
  try {
    check('provider desconhecido avisa no health', /não é reconhecido/.test(health.axia.providerWarning || ''));
  } finally { srv.kill(); }

  console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo no preset Gemini.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
