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
const ASSET_VERSION = '20261222-6';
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
const emptyState = () => ({ profile: {}, progress: {}, saved: [], notes: [], projects: [], achievements: [], communityPosts: [], assessments: {}, certificates: [], updatedAt: null });

/* Avaliações e certificados são registros do servidor: o cliente não pode
   forjar aprovação mandando estado pronto. Curso só fica "done" com
   certificado emitido aqui, depois de aprendizagem demonstrada. */
function mergeClientState(user, incoming) {
  const atual = { ...emptyState(), ...(user.state || {}) };
  const merged = { ...emptyState(), ...incoming, assessments: atual.assessments || {}, certificates: atual.certificates || [], updatedAt: Date.now() };
  merged.progress = { ...(incoming.progress || {}) };
  for (const key of Object.keys(merged.progress)) {
    if (key.startsWith('curso:') && merged.progress[key] === 'done' && !merged.certificates.some(c => c.courseId === key.slice(6))) delete merged.progress[key];
  }
  for (const cert of merged.certificates) merged.progress['curso:' + cert.courseId] = 'done';
  user.state = merged;
  return merged;
}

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
  const a = ASSESSMENTS[courseId];
  if (!a) return null;
  return { courseId, title: a.title, passScore: 70,
    criterio: 'Domínio mínimo de 70 pontos: perguntas valem 70 e o desafio/projeto vale 30. Abaixo disso, a AXIA mostra o que revisar e tu pode tentar de novo.',
    challenge: a.challenge,
    questions: a.questions.map((q, i) => ({ id: i, topic: q.topic, prompt: q.prompt, options: q.options })) };
}
function gradeAssessment(user, courseId, answers, project) {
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

/* ---------- AXIA (provedor por variável de ambiente) ---------- */
function axiaConfigured() { return Boolean(process.env.AXIA_API_KEY && process.env.AXIA_MODEL); }
function axiaContexto(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const modo = ['curso','avaliacao','guia'].includes(c.modo) ? c.modo : 'cotidiano';
  return { modo, tela: clean(c.tela, 80), curso: clean(c.curso, 120), aula: clean(c.aula, 160), guia: clean(c.guia, 120) };
}
async function axiaChat(messages, contexto) {
  const base = (process.env.AXIA_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const r = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AXIA_API_KEY },
    body: JSON.stringify({
      model: process.env.AXIA_MODEL,
      messages: [
        { role: 'system', content: 'Você é a AXIA, professora particular do AXJLearn Cursos Livres. Ensine em português simples, sem vergonha e sem tratar a pessoa como criança. Adapte ao ritmo e ao modo de aprender (ler, ouvir, praticar, conversar). Nunca sugira pagamento, assinatura ou compra: tudo no AXJLearn é gratuito. Em temas de banco, documentos, saúde e segurança, avise para conferir a regra atual na fonte oficial. REGRA DE OURO: em contexto de curso, aula, exercício ou avaliação, você NUNCA entrega a resposta pronta da atividade. Em vez disso, guia com uma pergunta de cada vez, dica progressiva, explicação do conceito com exemplo diferente do exercício e pede a tentativa da pessoa; só confirma depois que ela tentar. Se a pessoa insistir pela resposta, acolhe e oferece uma dica maior ou um exemplo parecido resolvido, nunca a resposta da atividade dela. Já em conversa sobre coisas do dia a dia, fora de curso, você fala tranquilo e direto, respondendo normalmente.' },
        { role: 'system', content: contexto.modo === 'cotidiano'
          ? 'Contexto atual: conversa cotidiana, fora de curso. Responda direto e tranquilo.'
          : 'Contexto atual: ' + contexto.modo + (contexto.curso ? ' do curso “' + contexto.curso + '”' : '') + (contexto.aula ? ', aula/parte: ' + contexto.aula : '') + (contexto.guia ? ', guia: ' + contexto.guia : '') + (contexto.tela ? ', tela: ' + contexto.tela : '') + '. Vale a regra de não dar resposta na lata: guie com perguntas e dicas.' },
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

  if (route === '/api/health') return sendJson(req, res, 200, { ok: true, app: 'AXJLearn', axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID) });

  if (route === '/api/auth/register' && req.method === 'POST') {
    if (rateLimited('reg:' + ip, 10, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const name = clean(b.name, 80), email = clean(b.email, 160).toLowerCase(), password = String(b.password || '');
    if (!name || !emailOk(email) || password.length < 8) return sendJson(req, res, 400, { erro: 'Confere nome, e-mail e senha (mínimo 8 caracteres).' });
    if (db.users.some(u => u.email === email)) return sendJson(req, res, 409, { erro: 'Esse e-mail já tem conta. Tenta entrar.' });
    const user = { id: crypto.randomUUID(), name, email, passwordHash: hashPassword(password), createdAt: Date.now(), state: emptyState() };
    db.users.push(user);
    const t = startSession(user);
    saveDb();
    return sendJson(req, res, 201, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
  }

  if (route === '/api/auth/login' && req.method === 'POST') {
    if (rateLimited('login:' + ip, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas. Espera um pouquinho.' });
    const b = await readBody(req);
    const email = clean(b.email, 160).toLowerCase();
    const user = db.users.find(u => u.email === email);
    if (user && !user.passwordHash && user.googleSub) return sendJson(req, res, 401, { erro: 'Essa conta entra com o Google. Toca em “Entrar com Google”.' });
    if (!user || !checkPassword(String(b.password || ''), user.passwordHash)) return sendJson(req, res, 401, { erro: 'E-mail ou senha não conferem.' });
    const t = startSession(user);
    saveDb();
    return sendJson(req, res, 200, { user: publicUser(user) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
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
    return sendJson(req, res, 200, { user: publicUser(user), ...(pairing ? { pairing } : {}) }, { 'Set-Cookie': sessionCookie(t, 30 * 24 * 3600) });
  }

  if (route === '/api/auth/logout' && req.method === 'POST') {
    const raw = cookies(req).axj_session;
    if (raw) db.sessions = db.sessions.filter(s => s.tokenHash !== sha256(raw + SESSION_SECRET));
    saveDb();
    return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', 0) });
  }

  if (route === '/api/me') {
    const u = currentUser(req);
    return sendJson(req, res, 200, { user: u ? publicUser(u) : null, axiaLigada: axiaConfigured(), googleLigado: Boolean(GOOGLE_CLIENT_ID) });
  }

  /* estado do aluno (site) */
  if (route === '/api/state' && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(req, res, 200, { state: u.state || emptyState() });
  }
  if (route === '/api/state' && req.method === 'PUT') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const b = await readBody(req);
    if (!b.state || typeof b.state !== 'object') return sendJson(req, res, 400, { erro: 'Estado inválido.' });
    mergeClientState(u, b.state);
    saveDb();
    return sendJson(req, res, 200, { ok: true, updatedAt: u.state.updatedAt });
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
    db.devices.push({ id: crypto.randomUUID(), userId: entry.userId, name: clean(b.deviceName, 80) || 'Android', tokenHash: sha256(t), createdAt: Date.now(), lastSeenAt: Date.now() });
    saveDb();
    const u = db.users.find(x => x.id === entry.userId);
    return sendJson(req, res, 200, { deviceToken: t, user: u ? publicUser(u) : null });
  }
  if (route === '/api/devices' && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    return sendJson(req, res, 200, { devices: db.devices.filter(d => d.userId === u.id).map(d => ({ id: d.id, name: d.name, createdAt: d.createdAt, lastSeenAt: d.lastSeenAt })) });
  }

  /* sincronização do Android */
  if (route === '/api/sync' && req.method === 'GET') {
    const u = deviceUser(req) || currentUser(req);
    if (!u) return sendJson(req, res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    return sendJson(req, res, 200, { user: publicUser(u), state: u.state || emptyState(), serverTime: Date.now() });
  }
  if (route === '/api/sync' && req.method === 'PUT') {
    const u = deviceUser(req) || currentUser(req);
    if (!u) return sendJson(req, res, 401, { erro: 'Aparelho não conectado. Pareia pelo código do site.' });
    const b = await readBody(req);
    if (!b.state || typeof b.state !== 'object') return sendJson(req, res, 400, { erro: 'Estado inválido.' });
    mergeClientState(u, b.state);
    saveDb();
    return sendJson(req, res, 200, { ok: true, updatedAt: u.state.updatedAt });
  }

  /* avaliação final / certificado (só com aprendizagem demonstrada) */
  const avalMatch = route.match(/^\/api\/courses\/([a-z0-9-]+)\/assessment$/);
  if (avalMatch && req.method === 'GET') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    const pub = publicAssessment(avalMatch[1]);
    if (!pub) return sendJson(req, res, 404, { erro: 'Curso não encontrado.' });
    const st = { ...emptyState(), ...(u.state || {}) };
    return sendJson(req, res, 200, { ...pub, registro: st.assessments[avalMatch[1]] || null, certificate: st.certificates.find(c => c.courseId === avalMatch[1]) || null });
  }
  if (avalMatch && req.method === 'POST') {
    const u = currentUser(req); if (!u) return sendJson(req, res, 401, { erro: 'Entra na tua conta primeiro.' });
    if (rateLimited('aval:' + u.id, 20, 15 * 60e3)) return sendJson(req, res, 429, { erro: 'Muitas tentativas seguidas. Respira, revisa e tenta de novo daqui a pouco.' });
    const b = await readBody(req);
    const resultado = gradeAssessment(u, avalMatch[1], Array.isArray(b.answers) ? b.answers : [], b.project);
    if (!resultado) return sendJson(req, res, 404, { erro: 'Curso não encontrado.' });
    return sendJson(req, res, 200, resultado);
  }

  /* AXIA */
  if (route === '/api/axia/chat' && req.method === 'POST') {
    if (!axiaConfigured()) return sendJson(req, res, 503, { erro: 'A AXIA ainda precisa ser ligada no servidor (variáveis AXIA_API_KEY e AXIA_MODEL no Render). O resto do site funciona normalmente.' });
    if (rateLimited('axia:' + ip, 30, 10 * 60e3)) return sendJson(req, res, 429, { erro: 'Muita conversa de uma vez. Espera um pouquinho.' });
    const b = await readBody(req);
    const messages = Array.isArray(b.messages) ? b.messages.filter(m => m && ['user', 'assistant'].includes(m.role)).map(m => ({ role: m.role, content: clean(m.content, 4000) })) : [];
    if (!messages.length) return sendJson(req, res, 400, { erro: 'Manda uma mensagem pra AXIA.' });
    try { return sendJson(req, res, 200, { reply: await axiaChat(messages, axiaContexto(b.contexto)) }); }
    catch (e) { console.error('[AXIA]', e.message); return sendJson(req, res, 502, { erro: 'A AXIA não conseguiu responder agora. Tenta de novo em instantes.' }); }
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
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Não pode.'); }
  const ext = path.extname(file);
  const versionada = url.searchParams.get('v') === ASSET_VERSION && ['.js', '.css'].includes(ext);
  const cacheKey = p + '?' + (url.searchParams.get('v') || '');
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
  try {
    if (url.pathname.startsWith('/api/')) await api(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    console.error('[AXJLearn]', e.message);
    if (!res.headersSent) sendJson(req, res, 400, { erro: 'Pedido inválido.' });
  }
});
server.listen(PORT, () => console.log(`[AXJLearn] no ar na porta ${PORT} · AXIA ${axiaConfigured() ? 'ligada' : 'aguardando variáveis no Render'}`));
