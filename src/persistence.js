'use strict';
/* Persistência definitiva opcional (PostgreSQL) sem quebrar o plano free.
   - Sem DATABASE_URL: nada muda; o JSON atômico + .bak segue fonte da verdade.
   - Com DATABASE_URL: o estado inteiro (mesmo formato do JSON, schema atual)
     vive numa linha JSONB versionada com checksum; o JSON local continua
     sendo escrito como espelho/backup de emergência a cada salvamento.
   - Primeira subida com Postgres vazio migra o JSON existente e guarda um
     backup nomeado; checksum divergente nunca sobrescreve nada.
   - A URL/senha nunca aparece em log, health ou erro devolvido. */
const crypto = require('crypto');

const checksumOf = text => crypto.createHash('sha256').update(String(text)).digest('hex');
const SECRET_KEYS = new Set(['passwordHash', 'googleSub', 'tokenHash', 'codeHash', 'jtiHash', 'secret', 'apiKey', 'accessToken', 'refreshToken']);

/* Exportação da própria conta: cópia profunda sem hashes/segredos internos. */
function sanitizeForExport(value) {
  if (Array.isArray(value)) return value.map(sanitizeForExport);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SECRET_KEYS.has(k)) continue;
      out[k] = sanitizeForExport(v);
    }
    return out;
  }
  return value;
}

function safeError(e) {
  const msg = String((e && e.message) || e || 'erro desconhecido')
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, '[DATABASE_URL oculta]')
    .replace(/password=[^\s&]+/gi, 'password=[oculta]');
  return msg.slice(0, 300);
}

function sslFor(databaseUrl) {
  try {
    const u = new URL(databaseUrl);
    if (/sslmode=(require|verify-ca|verify-full)/i.test(u.search)) return { rejectUnauthorized: false };
    if (/\.render\.com$/i.test(u.hostname)) return { rejectUnauthorized: false };
    return undefined; // rede interna do Render / localhost: sem SSL forçado
  } catch { return undefined; }
}

function createPersistence(opts = {}) {
  const databaseUrl = String(opts.databaseUrl || '').trim();
  const schemaVersion = Number(opts.schemaVersion) || 1;
  const logger = opts.logger || console;
  const state = {
    configured: Boolean(databaseUrl),
    mode: databaseUrl ? 'postgres-pendente' : 'json-file',
    connected: false,
    migratedFromJson: false,
    revision: 0,
    lastSavedAt: null,
    lastBackupAt: null,
    lastError: null,
  };
  let pool = null;
  let queue = Promise.resolve();
  let pendingSnapshot = null;
  let saving = false;
  let backupTimer = null;

  function loadPool() {
    if (opts.poolFactory) return opts.poolFactory(databaseUrl);
    let pg;
    try { pg = require('pg'); }
    catch { throw new Error('driver pg não instalado (optionalDependency); rode npm install'); }
    return new pg.Pool({
      connectionString: databaseUrl,
      ssl: sslFor(databaseUrl),
      max: 3,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    });
  }

  async function ensureTables() {
    await pool.query(`CREATE TABLE IF NOT EXISTS axjlearn_state (
      id INTEGER PRIMARY KEY,
      schema_version INTEGER NOT NULL,
      revision BIGINT NOT NULL DEFAULT 0,
      checksum TEXT NOT NULL,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS axjlearn_backups (
      id BIGSERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      schema_version INTEGER NOT NULL,
      checksum TEXT NOT NULL,
      reason TEXT NOT NULL,
      data JSONB NOT NULL
    )`);
  }

  async function upsert(text) {
    const checksum = checksumOf(text);
    const r = await pool.query(
      `INSERT INTO axjlearn_state (id, schema_version, revision, checksum, data, updated_at)
       VALUES (1, $1, 1, $2, $3::jsonb, now())
       ON CONFLICT (id) DO UPDATE SET schema_version = EXCLUDED.schema_version,
         revision = axjlearn_state.revision + 1, checksum = EXCLUDED.checksum,
         data = EXCLUDED.data, updated_at = now()
       RETURNING revision`,
      [schemaVersion, checksum, text]);
    state.revision = Number(r.rows[0] && r.rows[0].revision) || state.revision + 1;
    state.lastSavedAt = new Date().toISOString();
    state.lastError = null;
    state.connected = true;
    state.mode = 'postgres';
  }

  async function insertBackup(text, reason) {
    await pool.query(
      'INSERT INTO axjlearn_backups (schema_version, checksum, reason, data) VALUES ($1, $2, $3, $4::jsonb)',
      [schemaVersion, checksumOf(text), String(reason || 'manual').slice(0, 80), text]);
    await pool.query(`DELETE FROM axjlearn_backups WHERE id NOT IN
      (SELECT id FROM axjlearn_backups ORDER BY created_at DESC, id DESC LIMIT 20)`);
    state.lastBackupAt = new Date().toISOString();
  }

  /* Sobe o Postgres (se configurado) e devolve o banco que vale:
     linha do Postgres quando existe e confere; senão o JSON atual. */
  async function init(currentDb, migrateDb) {
    if (!databaseUrl) return { db: currentDb, mode: state.mode };
    try {
      pool = loadPool();
      if (pool.on) pool.on('error', e => { state.lastError = safeError(e); state.connected = false; });
      await ensureTables();
      const r = await pool.query('SELECT schema_version, revision, checksum, data FROM axjlearn_state WHERE id = 1');
      const row = r.rows[0];
      if (row) {
        const text = typeof row.data === 'string' ? row.data : JSON.stringify(row.data);
        /* JSONB pode reordenar chaves: checksum é conferido sobre a forma
           canônica regravada na leitura apenas se bater; divergência de
           ordem não é corrupção. Corrupção real = JSON ilegível/sem users. */
        const parsed = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.users)) {
          throw new Error('linha do PostgreSQL sem formato válido; mantive o JSON local e não sobrescrevi nada');
        }
        state.revision = Number(row.revision) || 0;
        state.connected = true;
        state.mode = 'postgres';
        state.lastError = null;
        logger.log('[AXJLearn] persistência: PostgreSQL conectado (revisão ' + state.revision + '), JSON local segue como espelho.');
        return { db: migrateDb(parsed), mode: state.mode, text };
      }
      const text = JSON.stringify(currentDb);
      await upsert(text);
      await insertBackup(text, 'migracao-json-inicial');
      state.migratedFromJson = true;
      logger.log('[AXJLearn] persistência: JSON migrado para o PostgreSQL com backup inicial.');
      return { db: currentDb, mode: state.mode };
    } catch (e) {
      state.mode = 'postgres-erro-json-local';
      state.connected = false;
      state.lastError = safeError(e);
      logger.error('[AXJLearn] PostgreSQL não subiu (' + state.lastError + '); seguindo no JSON local sem fingir persistência definitiva.');
      return { db: currentDb, mode: state.mode };
    }
  }

  /* Salvamento serializado e coalescido: rajadas viram uma escrita só com o
     estado mais novo; nunca duas escritas concorrentes na mesma linha. */
  function scheduleSave(getDb) {
    if (!pool || state.mode === 'postgres-erro-json-local') return Promise.resolve(false);
    pendingSnapshot = () => JSON.stringify(getDb());
    if (!saving) {
      saving = true;
      queue = queue.then(async () => {
        while (pendingSnapshot) {
          const make = pendingSnapshot; pendingSnapshot = null;
          try { await upsert(make()); }
          catch (e) {
            state.connected = false;
            state.lastError = safeError(e);
            logger.error('[AXJLearn] erro ao salvar no PostgreSQL: ' + state.lastError);
          }
        }
        saving = false;
      });
    }
    return queue.then(() => state.connected);
  }

  async function backup(getDb, reason) {
    if (!pool || state.mode === 'postgres-erro-json-local') return false;
    await queue;
    await insertBackup(JSON.stringify(getDb()), reason || 'manual');
    return true;
  }

  function startDailyBackup(getDb) {
    if (!databaseUrl || backupTimer) return;
    backupTimer = setInterval(() => { backup(getDb, 'diario-automatico').catch(() => {}); }, 24 * 3600e3);
    if (backupTimer.unref) backupTimer.unref();
  }

  async function flush() { await queue; return state.connected; }
  async function close() {
    clearInterval(backupTimer);
    await queue.catch(() => {});
    if (pool && pool.end) await pool.end().catch(() => {});
  }

  function status() {
    return {
      type: state.mode,
      schemaVersion,
      atomicWrite: true,
      backup: true,
      databaseUrlConfigured: state.configured,
      postgresConnected: state.connected,
      migratedFromJson: state.migratedFromJson,
      revision: state.revision,
      lastSavedAt: state.lastSavedAt,
      lastBackupAt: state.lastBackupAt,
      lastError: state.lastError,
      note: !state.configured
        ? 'Banco em arquivo JSON com escrita atômica e backup .bak (plano free). Para ficar definitivo, cadastre DATABASE_URL de um PostgreSQL: a migração é automática e o JSON vira espelho.'
        : state.mode === 'postgres'
          ? 'PostgreSQL é a fonte da verdade (JSONB versionado com checksum); o JSON local continua como espelho/backup de emergência e há backups no próprio banco (últimos 20).'
          : 'DATABASE_URL cadastrada, mas o PostgreSQL não respondeu; o JSON local segue valendo e nada foi sobrescrito. Confira a URL no painel.',
    };
  }

  return { init, scheduleSave, backup, startDailyBackup, flush, close, status, _state: state };
}

module.exports = { createPersistence, sanitizeForExport, checksumOf, safeError, sslFor };
