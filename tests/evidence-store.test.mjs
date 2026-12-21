import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {
  BYTE_QUOTA,
  LEASE_MS,
  SCHEMA_VERSION,
  openEvidenceStore,
  openEvidenceStoreSafe,
  restoreEvidenceBackup,
  subjectKey
} from '../context/evidence-store.mjs';

const root = resolve(import.meta.dirname, '..');
const docPath = resolve(root, 'docs/features/evidence-store.md');
const fixturePath = resolve(root, 'tests/fixtures/cache-events.json');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Evidence store documentation is checked on a full checkout';

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'sleeve-evidence-'));
}

function subject(overrides = {}) {
  return {
    libraryNamespace: 'local-library',
    subjectKind: 'album',
    subjectId: 'lib-amber-ledger',
    editionOrRecording: 'pressing-original',
    provider: 'local',
    locale: 'en',
    schemaRevision: 1,
    fieldScope: 'identity',
    source: 'invented-notes',
    rights: 'permitted',
    identity: 'pressing-original',
    payload: {identity: 'pressing-original'},
    revision: 1,
    ...overrides
  };
}

function recordFor(entrySubject, revision, identity) {
  return subject({
    subjectId: entrySubject,
    editionOrRecording: identity,
    identity,
    revision,
    payload: {identity}
  });
}

test('schema keys, separate tables and stored evidence fields', () => {
  const dir = tempDir();
  const file = join(dir, 'evidence.sqlite');
  const store = openEvidenceStore(file, {now: () => 0});
  try {
    assert.equal(store.available, true);
    assert.equal(store.schemaVersion, SCHEMA_VERSION);
    const tables = store.tables();
    for (const name of ['claims', 'sources', 'assets', 'jobs', 'corrections', 'evidence', 'revisions']) {
      assert.ok(tables.includes(name), name);
    }
    const row = subject({assetRef: 'cover-amber', retrievedAt: 12, expiry: 99});
    store.lease(subjectKey(row), 'worker-a', 1);
    const committed = store.commitEvidence({...row, worker: 'worker-a', jobKey: subjectKey(row)});
    assert.equal(committed.committed, true);
    const visible = store.read(row);
    assert.equal(visible.revision, 1);
    assert.equal(visible.identity, 'pressing-original');
    assert.equal(visible.fieldScope, 'identity');
    assert.equal(visible.source, 'invented-notes');
    assert.equal(visible.rights, 'permitted');
    assert.equal(visible.retrievedAt, 12);
    assert.equal(visible.expiry, 99);
    const otherEdition = subject({editionOrRecording: 'pressing-reissue', identity: 'pressing-reissue', payload: {identity: 'pressing-reissue'}});
    store.lease(subjectKey(otherEdition), 'worker-a', 1);
    store.commitEvidence({...otherEdition, worker: 'worker-a', jobKey: subjectKey(otherEdition)});
    assert.equal(store.read(row).identity, 'pressing-original');
    assert.equal(store.read(otherEdition).identity, 'pressing-reissue');
  } finally {
    store.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('kill during commit reopens one valid revision, keeps the correction and replays once', async () => {
  const dir = tempDir();
  const file = join(dir, 'evidence.sqlite');
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    import {openEvidenceStore, subjectKey} from ${JSON.stringify(pathToFileURL(resolve(root, 'context/evidence-store.mjs')).href)};
    import {DatabaseSync} from 'node:sqlite';
    const file = ${JSON.stringify(file)};
    const store = openEvidenceStore(file, {now: () => 40});
    const record = ${JSON.stringify(subject())};
    store.lease(subjectKey(record), 'worker-a', 1);
    store.commitEvidence({...record, worker: 'worker-a', jobKey: subjectKey(record)});
    store.correct(record, 2, 'pressing-corrected');
    store.close();
    const db = new DatabaseSync(file);
    db.exec('BEGIN IMMEDIATE');
    db.prepare("UPDATE evidence SET payload = ? WHERE subject_key = ?").run('{"identity":"partial"}', subjectKey(record));
    process.exit(1);
  `], {stdio: 'ignore'});
  const code = await new Promise(resolveExit => child.on('exit', resolveExit));
  assert.equal(code, 1);
  const store = openEvidenceStore(file, {now: () => 80});
  try {
    const visible = store.read(subject());
    assert.equal(visible.revision, 2);
    assert.equal(visible.identity, 'pressing-corrected');
    const replay = store.commitEvidence({...subject({revision: 2, identity: 'pressing-corrected', payload: {identity: 'pressing-corrected'}}), worker: 'worker-a'});
    assert.equal(replay.committed, true);
    assert.equal(store.read(subject()).identity, 'pressing-corrected');
    assert.equal(store.revisions(subject()).filter(row => row.revision === 2).length, 1);
  } finally {
    store.close();
    rmSync(dir, {recursive: true, force: true});
  }
});

test('lease fixture replays against actual storage and keeps the correction', () => {
  const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));
  assert.equal(fixture.leaseMs, LEASE_MS);
  for (const entry of fixture.cases) {
    const dir = tempDir();
    const file = join(dir, 'evidence.sqlite');
    let now = 0;
    let store = openEvidenceStore(file, {now: () => now, leaseMs: fixture.leaseMs});
    let providerRequests = 0;
    let recoveries = 0;
    const jobKey = entry.input.subject;
    const base = subject({subjectId: entry.input.subject});
    try {
      for (const event of entry.input.events) {
        now = event.t;
        if (event.type === 'lease') {
          const leased = store.lease(jobKey, event.worker, event.revision);
          if (leased.recovered) recoveries += 1;
        }
        if (event.type === 'provider') {
          const job = store.job(jobKey);
          if (job && job.lease_holder === event.worker && job.lease_until > now) providerRequests += 1;
        }
        if (event.type === 'write') {
          store.commitEvidence({
            ...recordFor(entry.input.subject, event.revision, event.identity),
            worker: event.worker,
            jobKey
          });
        }
        if (event.type === 'correct') {
          store.correct(base, event.revision, event.identity);
        }
        if (event.type === 'restart') {
          store.close();
          store = openEvidenceStore(file, {now: () => now, leaseMs: fixture.leaseMs});
        }
      }
      const visible = store.read(base);
      const job = store.job(jobKey);
      const holder = job && job.lease_until > now ? job.lease_holder : null;
      assert.equal(visible.revision, entry.expected.visibleRevision, entry.name);
      assert.equal(visible.identity, entry.expected.visibleIdentity, entry.name);
      assert.equal(providerRequests, entry.expected.providerRequests, entry.name);
      assert.equal(recoveries, entry.expected.recoveries, entry.name);
      assert.equal(holder, entry.expected.leaseHolder, entry.name);
    } finally {
      store.close();
      rmSync(dir, {recursive: true, force: true});
    }
  }
});

test('corrupt or newer data is refused without overwrite and a compatible backup restores', () => {
  const dir = tempDir();
  const file = join(dir, 'evidence.sqlite');
  const backup = join(dir, 'evidence.bak');
  const store = openEvidenceStore(file, {now: () => 0});
  const row = subject();
  store.lease(subjectKey(row), 'worker-a', 1);
  store.commitEvidence({...row, worker: 'worker-a', jobKey: subjectKey(row)});
  store.backup(backup);
  store.close();

  writeFileSync(file, 'not-a-database');
  const corrupt = openEvidenceStore(file);
  assert.equal(corrupt.available, false);
  assert.equal(corrupt.reason, 'corrupt');
  assert.equal(readFileSync(file, 'utf8'), 'not-a-database');
  const restored = restoreEvidenceBackup(file, backup);
  assert.equal(restored.restored, true);
  const reopened = openEvidenceStore(file, {now: () => 0});
  assert.equal(reopened.read(row).identity, 'pressing-original');
  reopened.close();

  const newer = join(dir, 'newer.sqlite');
  const newerStore = openEvidenceStore(newer, {now: () => 0});
  newerStore.close();
  const db = new DatabaseSync(newer);
  db.prepare("UPDATE meta SET value = '2' WHERE key = 'schema_version'").run();
  db.close();
  const before = readFileSync(newer);
  const refused = openEvidenceStore(newer);
  assert.equal(refused.available, false);
  assert.equal(refused.reason, 'newer-schema');
  assert.deepEqual(readFileSync(newer), before);

  const corruptBackup = join(dir, 'corrupt.bak');
  writeFileSync(corruptBackup, 'broken-backup');
  const kept = restoreEvidenceBackup(file, corruptBackup);
  assert.equal(kept.restored, false);
  const still = openEvidenceStore(file, {now: () => 0});
  assert.equal(still.read(row).identity, 'pressing-original');
  still.close();
  rmSync(dir, {recursive: true, force: true});
});

test('quota, disk full, expired lease, readers, partial write, deletion and last good data', async () => {
  const dir = tempDir();
  const file = join(dir, 'evidence.sqlite');
  let now = 0;
  const store = openEvidenceStore(file, {now: () => now, byteQuota: 64});
  const row = subject({payload: {identity: 'pressing-original', note: 'short'}});
  store.lease(subjectKey(row), 'worker-a', 1);
  assert.equal(store.commitEvidence({...row, worker: 'worker-a', jobKey: subjectKey(row)}).committed, true);
  const tooBig = store.commitEvidence({
    ...row,
    revision: 2,
    identity: 'pressing-wide',
    payload: {identity: 'pressing-wide', note: 'x'.repeat(80)},
    worker: 'worker-a',
    jobKey: subjectKey(row)
  });
  assert.equal(tooBig.committed, false);
  assert.equal(tooBig.reason, 'quota');
  assert.equal(store.read(row).revision, 1);

  now = LEASE_MS;
  const expired = store.commitEvidence({...row, revision: 2, identity: 'pressing-next', payload: {identity: 'pressing-next'}, worker: 'worker-a', jobKey: subjectKey(row)});
  assert.equal(expired.committed, false);
  assert.equal(expired.reason, 'lease-expired');
  assert.equal(store.recoverExpired(subjectKey(row)).recovered, true);

  const reader = new DatabaseSync(file);
  const seen = reader.prepare('SELECT evidence_version FROM evidence WHERE subject_key = ?').get(subjectKey(row));
  assert.equal(seen.evidence_version, 1);
  reader.close();

  store.correct(row, 2, 'pressing-corrected');
  store.invalidateDerived(row, 'changed-file');
  assert.equal(store.read(row).identity, 'pressing-corrected');
  assert.equal(store.lastGood(row).identity, 'pressing-corrected');
  store.withdraw(row);
  assert.equal(store.read(row).withdrawn, true);
  store.close();

  const partial = join(dir, 'partial.sqlite');
  writeFileSync(partial, readFileSync(file).subarray(0, 20));
  const interrupted = openEvidenceStore(partial);
  assert.equal(interrupted.available, false);
  assert.equal(readFileSync(partial).length, 20);

  const safe = openEvidenceStoreSafe(partial);
  assert.equal(safe.available, false);

  rmSync(file);
  rmSync(`${file}-wal`, {force: true});
  rmSync(`${file}-shm`, {force: true});
  const emptied = openEvidenceStore(file, {now: () => 0});
  assert.equal(emptied.read(row), null);
  emptied.close();

  const fullFile = join(dir, 'full.sqlite');
  const full = openEvidenceStore(fullFile, {now: () => 0, byteQuota: BYTE_QUOTA});
  const first = subject({subjectId: 'lib-full-one'});
  full.lease(subjectKey(first), 'worker-a', 1);
  full.commitEvidence({...first, worker: 'worker-a', jobKey: subjectKey(first)});
  full.limitPages(full.pageCount());
  const blocked = full.commitEvidence({
    ...subject({
      subjectId: 'lib-full-two',
      payload: {identity: 'pressing-original', blob: 'y'.repeat(4000)}
    }),
    worker: 'worker-a',
    jobKey: subjectKey(subject({subjectId: 'lib-full-two'}))
  });
  assert.equal(blocked.committed, false);
  assert.equal(blocked.reason, 'disk-full');
  assert.equal(full.read(first).identity, 'pressing-original');
  full.close();
  rmSync(dir, {recursive: true, force: true});
});

test('failed evidence database leaves health and stream routes available', async () => {
  const dir = tempDir();
  writeFileSync(join(dir, 'evidence.sqlite'), 'not-a-database');
  const child = spawn(process.execPath, ['--input-type=module', '-e', `
    process.env.NODE_ENV = 'test';
    process.env.DATA_DIR = ${JSON.stringify(dir)};
    process.env.HOST = '127.0.0.1';
    const {server} = await import(${JSON.stringify(pathToFileURL(resolve(root, 'server.mjs')).href)});
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const health = await fetch('http://127.0.0.1:' + port + '/api/health');
    const stream = await fetch('http://127.0.0.1:' + port + '/api/stream/12');
    console.log(JSON.stringify({health: health.status, stream: stream.status}));
    server.close();
  `], {stdio: ['ignore', 'pipe', 'pipe']});
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', chunk => { stdout += chunk; });
  child.stderr.on('data', chunk => { stderr += chunk; });
  const code = await new Promise(resolveExit => child.on('exit', resolveExit));
  assert.equal(code, 0, stderr);
  const result = JSON.parse(stdout.trim().split('\n').at(-1));
  assert.equal(result.health, 200);
  assert.ok([404, 502].includes(result.stream));
  rmSync(dir, {recursive: true, force: true});
});

test('owning document records schema, recovery and streaming independence', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#72',
    '#91',
    'schema version',
    'atomic commit',
    'byte quota',
    'retention',
    'backup',
    'lease',
    'correction',
    'corrupt',
    'newer',
    'streaming'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
