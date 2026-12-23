'use strict';
/* Persistência Postgres opcional: migração, leitura, salvamento coalescido,
   backup, erro honesto e exportação sem segredos — com pool falso, sem rede. */
const assert = require('assert');
const { createPersistence, sanitizeForExport, checksumOf, safeError } = require('../src/persistence');
let ok = 0; const t = (name, fn) => Promise.resolve().then(fn).then(() => { ok++; console.log('OK ', name); });

function fakePool(initialRow) {
  const store = { row: initialRow || null, backups: [], queries: [] };
  return {
    store,
    on() {},
    async end() {},
    async query(sql, params = []) {
      store.queries.push(sql.trim().split('\n')[0]);
      if (/CREATE TABLE/.test(sql)) return { rows: [] };
      if (/SELECT schema_version/.test(sql)) return { rows: store.row ? [store.row] : [] };
      if (/INSERT INTO axjlearn_state/.test(sql)) {
        const revision = store.row ? store.row.revision + 1 : 1;
        store.row = { schema_version: params[0], checksum: params[1], data: JSON.parse(params[2]), revision };
        return { rows: [{ revision }] };
      }
      if (/INSERT INTO axjlearn_backups/.test(sql)) {
        store.backups.push({ schema_version: params[0], checksum: params[1], reason: params[2], data: JSON.parse(params[3]) });
        return { rows: [] };
      }
      if (/DELETE FROM axjlearn_backups/.test(sql)) { store.backups = store.backups.slice(-20); return { rows: [] }; }
      throw new Error('query inesperada: ' + sql);
    },
  };
}
const migrate = raw => ({ schemaVersion: 10, users: [], ...raw });
const quiet = { log() {}, error() {} };

(async () => {
  await t('sem DATABASE_URL: modo json, nada muda', async () => {
    const p = createPersistence({ databaseUrl: '', schemaVersion: 10, logger: quiet });
    const db = { users: [{ id: '1' }] };
    const r = await p.init(db, migrate);
    assert.strictEqual(r.db, db);
    assert.strictEqual(p.status().type, 'json-file');
    assert.strictEqual(p.status().databaseUrlConfigured, false);
    assert.strictEqual(await p.scheduleSave(() => db), false);
  });

  await t('Postgres vazio: migra o JSON e guarda backup inicial', async () => {
    const pool = fakePool(null);
    const p = createPersistence({ databaseUrl: 'postgres://u:p@host/db', schemaVersion: 10, logger: quiet, poolFactory: () => pool });
    const db = { schemaVersion: 10, users: [{ id: 'a', email: 'a@x.com' }] };
    const r = await p.init(db, migrate);
    assert.strictEqual(r.db, db);
    assert.strictEqual(p.status().type, 'postgres');
    assert.strictEqual(p.status().migratedFromJson, true);
    assert.strictEqual(pool.store.row.data.users[0].id, 'a');
    assert.strictEqual(pool.store.row.checksum, checksumOf(JSON.stringify(db)));
    assert.strictEqual(pool.store.backups.length, 1);
    assert.strictEqual(pool.store.backups[0].reason, 'migracao-json-inicial');
  });

  await t('Postgres com dados: eles vencem o JSON local', async () => {
    const saved = { schemaVersion: 10, users: [{ id: 'do-postgres' }] };
    const pool = fakePool({ schema_version: 10, revision: 7, checksum: 'x', data: saved });
    const p = createPersistence({ databaseUrl: 'postgres://u:p@host/db', schemaVersion: 10, logger: quiet, poolFactory: () => pool });
    const r = await p.init({ schemaVersion: 10, users: [{ id: 'do-json' }] }, migrate);
    assert.strictEqual(r.db.users[0].id, 'do-postgres');
    assert.strictEqual(p.status().revision, 7);
    assert.strictEqual(p.status().postgresConnected, true);
  });

  await t('linha inválida: não sobrescreve, cai pro JSON e avisa', async () => {
    const pool = fakePool({ schema_version: 10, revision: 3, checksum: 'x', data: { quebrado: true } });
    const p = createPersistence({ databaseUrl: 'postgres://u:p@host/db', schemaVersion: 10, logger: quiet, poolFactory: () => pool });
    const db = { schemaVersion: 10, users: [{ id: 'json' }] };
    const r = await p.init(db, migrate);
    assert.strictEqual(r.db, db);
    assert.strictEqual(p.status().type, 'postgres-erro-json-local');
    assert.ok(p.status().lastError);
    assert.strictEqual(pool.store.row.data.quebrado, true); // intacta
  });

  await t('salvamento coalescido grava o estado mais novo uma vez', async () => {
    const pool = fakePool(null);
    const p = createPersistence({ databaseUrl: 'postgres://u:p@host/db', schemaVersion: 10, logger: quiet, poolFactory: () => pool });
    let db = { schemaVersion: 10, users: [], n: 0 };
    await p.init(db, migrate);
    const before = pool.store.queries.filter(q => /INSERT INTO axjlearn_state/.test(q)).length;
    for (let i = 1; i <= 5; i++) { db = { schemaVersion: 10, users: [], n: i }; p.scheduleSave(() => db); }
    await p.flush();
    const writes = pool.store.queries.filter(q => /INSERT INTO axjlearn_state/.test(q)).length - before;
    assert.ok(writes >= 1 && writes <= 2, 'escritas=' + writes);
    assert.strictEqual(pool.store.row.data.n, 5);
    assert.ok(p.status().lastSavedAt);
  });

  await t('backup manual entra e poda pros últimos 20', async () => {
    const pool = fakePool(null);
    const p = createPersistence({ databaseUrl: 'postgres://u:p@host/db', schemaVersion: 10, logger: quiet, poolFactory: () => pool });
    const db = { schemaVersion: 10, users: [] };
    await p.init(db, migrate);
    for (let i = 0; i < 25; i++) await p.backup(() => db, 'teste');
    assert.ok(pool.store.backups.length <= 20);
    assert.ok(p.status().lastBackupAt);
  });

  await t('erro de conexão: honesto, sem vazar a URL', async () => {
    const p = createPersistence({
      databaseUrl: 'postgres://user:segredo@host/db', schemaVersion: 10, logger: quiet,
      poolFactory: () => ({ on() {}, async query() { throw new Error('connect postgres://user:segredo@host/db failed'); } }),
    });
    const db = { schemaVersion: 10, users: [] };
    const r = await p.init(db, migrate);
    assert.strictEqual(r.db, db);
    assert.strictEqual(p.status().type, 'postgres-erro-json-local');
    assert.ok(!JSON.stringify(p.status()).includes('segredo'));
    assert.ok(!safeError(new Error('postgres://u:segredo@h/db')).includes('segredo'));
  });

  await t('exportação remove hashes e segredos em qualquer nível', () => {
    const out = sanitizeForExport({ id: '1', passwordHash: 'x', googleSub: 'y',
      devices: [{ tokenHash: 'z', name: 'celular' }], state: { notes: [{ text: 'oi' }] } });
    const text = JSON.stringify(out);
    assert.ok(!text.includes('passwordHash') && !text.includes('googleSub') && !text.includes('tokenHash'));
    assert.ok(text.includes('celular') && text.includes('oi'));
  });

  console.log('\nTudo certo na persistência (' + ok + ' verificações).');
})().catch(e => { console.error('FALHOU:', e); process.exit(1); });
