import {DatabaseSync} from 'node:sqlite';
import {copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync} from 'node:fs';
import {dirname} from 'node:path';

export const SCHEMA_VERSION = 1;
export const LEASE_MS = 5000;
export const RETENTION_REVISIONS = 8;
export const BYTE_QUOTA = 65536;

const SQLITE_HEADER = 'SQLite format 3';

export function subjectKey(parts) {
  return [
    parts.libraryNamespace,
    parts.subjectKind,
    parts.subjectId,
    parts.editionOrRecording,
    parts.provider,
    parts.locale,
    String(parts.schemaRevision)
  ].join('|');
}

function unavailable(reason) {
  return {available: false, reason};
}

function readHeader(file) {
  if (!existsSync(file)) return '';
  return readFileSync(file).subarray(0, 16).toString('utf8');
}

function fileBytes(file) {
  return existsSync(file) ? readFileSync(file) : Buffer.alloc(0);
}

function currentVersion(db) {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get();
  return row ? Number(row.value) : 0;
}

function currentVersionSafe(db) {
  try {
    return currentVersion(db);
  } catch {
    return 0;
  }
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS evidence (
      subject_key TEXT PRIMARY KEY,
      library_namespace TEXT NOT NULL,
      subject_kind TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      edition_or_recording TEXT NOT NULL,
      provider TEXT NOT NULL,
      locale TEXT NOT NULL,
      schema_revision INTEGER NOT NULL,
      field_scope TEXT NOT NULL,
      source TEXT NOT NULL,
      rights TEXT NOT NULL,
      retrieved_at INTEGER NOT NULL,
      expiry INTEGER,
      evidence_version INTEGER NOT NULL,
      payload TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      negative INTEGER NOT NULL DEFAULT 0,
      withdrawn INTEGER NOT NULL DEFAULT 0,
      file_fingerprint TEXT
    );
    CREATE TABLE IF NOT EXISTS claims (
      subject_key TEXT NOT NULL,
      field TEXT NOT NULL,
      value TEXT NOT NULL,
      revision INTEGER NOT NULL,
      PRIMARY KEY (subject_key, field, revision)
    );
    CREATE TABLE IF NOT EXISTS sources (
      subject_key TEXT NOT NULL,
      source TEXT NOT NULL,
      rights TEXT NOT NULL,
      retrieved_at INTEGER NOT NULL,
      expiry INTEGER,
      field_scope TEXT NOT NULL,
      PRIMARY KEY (subject_key, source)
    );
    CREATE TABLE IF NOT EXISTS assets (
      subject_key TEXT NOT NULL,
      asset_ref TEXT NOT NULL,
      rights TEXT NOT NULL,
      permitted INTEGER NOT NULL,
      PRIMARY KEY (subject_key, asset_ref)
    );
    CREATE TABLE IF NOT EXISTS revisions (
      subject_key TEXT NOT NULL,
      revision INTEGER NOT NULL,
      identity TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (subject_key, revision)
    );
    CREATE TABLE IF NOT EXISTS jobs (
      job_key TEXT PRIMARY KEY,
      lease_holder TEXT,
      lease_until INTEGER NOT NULL DEFAULT 0,
      revision INTEGER NOT NULL,
      status TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS corrections (
      subject_key TEXT PRIMARY KEY,
      revision INTEGER NOT NULL,
      identity TEXT NOT NULL
    );
  `);
  db.prepare("INSERT OR REPLACE INTO meta(key, value) VALUES ('schema_version', ?)").run(String(SCHEMA_VERSION));
}

function usedBytes(db) {
  const row = db.prepare('SELECT COALESCE(SUM(bytes), 0) AS total FROM evidence').get();
  return Number(row.total);
}

function diskFull(error) {
  const text = String(error?.message || error || '');
  return /disk is full|SQLITE_FULL/i.test(text);
}

function inspectFile(file) {
  if (!existsSync(file)) return {ok: true, version: 0};
  if (!readHeader(file).startsWith(SQLITE_HEADER)) return {ok: false, reason: 'corrupt'};
  let db;
  try {
    db = new DatabaseSync(file, {readOnly: true});
    const version = currentVersionSafe(db);
    if (version > SCHEMA_VERSION) return {ok: false, reason: 'newer-schema'};
    return {ok: true, version};
  } catch {
    return {ok: false, reason: 'corrupt'};
  } finally {
    try { db?.close(); } catch {}
  }
}

export function restoreEvidenceBackup(file, backup) {
  const current = inspectFile(file);
  const candidate = inspectFile(backup);
  if (!candidate.ok) {
    return {restored: false, reason: candidate.reason, kept: current.ok};
  }
  if (existsSync(file) && current.ok === false && current.reason === 'newer-schema') {
    return {restored: false, reason: 'newer-schema', kept: false};
  }
  copyFileSync(backup, file);
  for (const extra of [`${file}-wal`, `${file}-shm`]) {
    if (existsSync(extra)) rmSync(extra);
  }
  return {restored: true, schemaVersion: candidate.version || SCHEMA_VERSION};
}

export function openEvidenceStore(file, {now = () => Date.now(), byteQuota = BYTE_QUOTA, leaseMs = LEASE_MS} = {}) {
  const before = fileBytes(file);
  if (existsSync(file) && !readHeader(file).startsWith(SQLITE_HEADER)) {
    return unavailable('corrupt');
  }
  mkdirSync(dirname(file), {recursive: true});
  let db;
  try {
    db = new DatabaseSync(file);
    db.exec('PRAGMA journal_mode=WAL');
    db.exec('PRAGMA foreign_keys=ON');
    const version = existsSync(file) ? currentVersionSafe(db) : 0;
    if (version > SCHEMA_VERSION) {
      db.close();
      if (before.length && !fileBytes(file).equals(before)) {
        throw new Error('newer schema was overwritten');
      }
      return unavailable('newer-schema');
    }
    migrate(db);
  } catch {
    try { db?.close(); } catch {}
    return unavailable(existsSync(file) && before.length ? 'corrupt' : 'unavailable');
  }

  const api = {
    available: true,
    schemaVersion: SCHEMA_VERSION,
    close() {
      db.close();
    },
    job(jobKey) {
      return db.prepare('SELECT job_key, lease_holder, lease_until, revision, status FROM jobs WHERE job_key = ?').get(jobKey) || null;
    },
    lease(jobKey, worker, revision) {
      const current = db.prepare('SELECT lease_holder, lease_until, revision FROM jobs WHERE job_key = ?').get(jobKey);
      const time = now();
      if (current && current.lease_holder && current.lease_holder !== worker && current.lease_until > time) {
        return {leased: false, holder: current.lease_holder};
      }
      const recovered = Boolean(current && current.lease_holder && current.lease_until <= time);
      db.prepare(`
        INSERT INTO jobs(job_key, lease_holder, lease_until, revision, status)
        VALUES (?, ?, ?, ?, 'leased')
        ON CONFLICT(job_key) DO UPDATE SET
          lease_holder = excluded.lease_holder,
          lease_until = excluded.lease_until,
          revision = excluded.revision,
          status = 'leased'
      `).run(jobKey, worker, time + leaseMs, revision);
      return {leased: true, holder: worker, leaseUntil: time + leaseMs, recovered};
    },
    commitEvidence(record) {
      const key = subjectKey(record);
      const correction = db.prepare('SELECT revision, identity FROM corrections WHERE subject_key = ?').get(key);
      if (correction && record.revision < correction.revision) {
        return {committed: false, reason: 'stale-revision', visibleRevision: correction.revision};
      }
      const visible = db.prepare('SELECT evidence_version, payload FROM evidence WHERE subject_key = ?').get(key);
      if (visible && record.revision < visible.evidence_version) {
        return {committed: false, reason: 'stale-revision', visibleRevision: visible.evidence_version};
      }
      if (visible && record.revision === visible.evidence_version) {
        const identity = JSON.parse(visible.payload).identity;
        if (!record.identity || record.identity === identity) {
          return {committed: true, visibleRevision: record.revision, identity, idempotent: true};
        }
        return {committed: false, reason: 'stale-revision', visibleRevision: visible.evidence_version};
      }
      const payload = JSON.stringify(record.payload ?? {identity: record.identity});
      const bytes = Buffer.byteLength(payload);
      const previous = db.prepare('SELECT bytes FROM evidence WHERE subject_key = ?').get(key);
      const nextTotal = usedBytes(db) - (previous ? Number(previous.bytes) : 0) + bytes;
      if (nextTotal > byteQuota) return {committed: false, reason: 'quota'};
      const job = db.prepare('SELECT lease_holder, lease_until FROM jobs WHERE job_key = ?').get(record.jobKey || key);
      if (record.worker && job && job.lease_holder && job.lease_holder !== record.worker) {
        return {committed: false, reason: 'lease-holder'};
      }
      if (record.worker && job && job.lease_until <= now()) {
        return {committed: false, reason: 'lease-expired'};
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(`
          INSERT INTO evidence(
            subject_key, library_namespace, subject_kind, subject_id, edition_or_recording,
            provider, locale, schema_revision, field_scope, source, rights, retrieved_at,
            expiry, evidence_version, payload, bytes, negative, withdrawn, file_fingerprint
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
          ON CONFLICT(subject_key) DO UPDATE SET
            field_scope = excluded.field_scope,
            source = excluded.source,
            rights = excluded.rights,
            retrieved_at = excluded.retrieved_at,
            expiry = excluded.expiry,
            evidence_version = excluded.evidence_version,
            payload = excluded.payload,
            bytes = excluded.bytes,
            negative = excluded.negative,
            withdrawn = 0,
            file_fingerprint = excluded.file_fingerprint
        `).run(
          key,
          record.libraryNamespace,
          record.subjectKind,
          record.subjectId,
          record.editionOrRecording,
          record.provider,
          record.locale,
          record.schemaRevision,
          record.fieldScope,
          record.source,
          record.rights,
          record.retrievedAt ?? now(),
          record.expiry ?? null,
          record.revision,
          payload,
          bytes,
          record.negative ? 1 : 0,
          record.fileFingerprint ?? null
        );
        db.prepare(`
          INSERT INTO claims(subject_key, field, value, revision)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(subject_key, field, revision) DO UPDATE SET value = excluded.value
        `).run(key, record.fieldScope, record.identity || '', record.revision);
        db.prepare(`
          INSERT INTO sources(subject_key, source, rights, retrieved_at, expiry, field_scope)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(subject_key, source) DO UPDATE SET
            rights = excluded.rights,
            retrieved_at = excluded.retrieved_at,
            expiry = excluded.expiry,
            field_scope = excluded.field_scope
        `).run(key, record.source, record.rights, record.retrievedAt ?? now(), record.expiry ?? null, record.fieldScope);
        if (record.assetRef) {
          db.prepare(`
            INSERT INTO assets(subject_key, asset_ref, rights, permitted)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(subject_key, asset_ref) DO UPDATE SET
              rights = excluded.rights,
              permitted = excluded.permitted
          `).run(key, record.assetRef, record.rights, record.rights === 'permitted' ? 1 : 0);
        }
        db.prepare(`
          INSERT INTO revisions(subject_key, revision, identity, payload, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(subject_key, revision) DO UPDATE SET
            identity = excluded.identity,
            payload = excluded.payload
        `).run(key, record.revision, record.identity, payload, now());
        db.prepare(`
          DELETE FROM revisions
          WHERE subject_key = ? AND revision NOT IN (
            SELECT revision FROM revisions WHERE subject_key = ? ORDER BY revision DESC LIMIT ?
          )
        `).run(key, key, RETENTION_REVISIONS);
        db.exec('COMMIT');
      } catch (error) {
        try { db.exec('ROLLBACK'); } catch {}
        if (diskFull(error)) return {committed: false, reason: 'disk-full'};
        throw error;
      }
      return {committed: true, visibleRevision: record.revision, identity: record.identity};
    },
    correct(record, revision, identity) {
      const key = subjectKey(record);
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(`
          INSERT INTO corrections(subject_key, revision, identity)
          VALUES (?, ?, ?)
          ON CONFLICT(subject_key) DO UPDATE SET revision = excluded.revision, identity = excluded.identity
        `).run(key, revision, identity);
        const payload = JSON.stringify({identity});
        db.prepare('UPDATE evidence SET evidence_version = ?, payload = ?, bytes = ? WHERE subject_key = ?')
          .run(revision, payload, Buffer.byteLength(payload), key);
        db.prepare(`
          INSERT INTO revisions(subject_key, revision, identity, payload, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(subject_key, revision) DO UPDATE SET identity = excluded.identity
        `).run(key, revision, identity, JSON.stringify({identity}), now());
        db.exec('COMMIT');
      } catch (error) {
        try { db.exec('ROLLBACK'); } catch {}
        throw error;
      }
      return {revision, identity};
    },
    read(record) {
      const key = typeof record === 'string' ? record : subjectKey(record);
      const correction = db.prepare('SELECT revision, identity FROM corrections WHERE subject_key = ?').get(key);
      const row = db.prepare('SELECT * FROM evidence WHERE subject_key = ?').get(key);
      if (!row) return correction ? {revision: correction.revision, identity: correction.identity} : null;
      if (row.withdrawn) return {withdrawn: true, revision: row.evidence_version};
      return {
        revision: correction ? correction.revision : row.evidence_version,
        identity: correction ? correction.identity : JSON.parse(row.payload).identity,
        payload: JSON.parse(row.payload),
        rights: row.rights,
        negative: Boolean(row.negative),
        fieldScope: row.field_scope,
        source: row.source,
        retrievedAt: row.retrieved_at,
        expiry: row.expiry,
        fileFingerprint: row.file_fingerprint
      };
    },
    lastGood(record) {
      const current = api.read(record);
      if (!current || current.withdrawn) return current;
      if (current.rights && current.rights !== 'permitted' && current.rights !== 'unknown') {
        const key = typeof record === 'string' ? record : subjectKey(record);
        const previous = db.prepare(`
          SELECT revision, identity, payload FROM revisions
          WHERE subject_key = ? ORDER BY revision DESC
        `).all(key);
        for (const row of previous) {
          const payload = JSON.parse(row.payload);
          if (payload.rights === 'permitted' || !payload.rights) {
            return {revision: row.revision, identity: row.identity, payload, lastGood: true};
          }
        }
      }
      return {...current, lastGood: true};
    },
    invalidateDerived(record, fileFingerprint) {
      const key = typeof record === 'string' ? record : subjectKey(record);
      const row = db.prepare('SELECT file_fingerprint FROM evidence WHERE subject_key = ?').get(key);
      if (!row || row.file_fingerprint === fileFingerprint) return {invalidated: false};
      db.prepare('UPDATE evidence SET payload = ?, bytes = ?, negative = 0 WHERE subject_key = ?')
        .run(JSON.stringify({invalidated: true}), Buffer.byteLength('{"invalidated":true}'), key);
      db.prepare('DELETE FROM claims WHERE subject_key = ?').run(key);
      return {invalidated: true};
    },
    rollbackRevision(record, revision) {
      const key = typeof record === 'string' ? record : subjectKey(record);
      const snapshot = db.prepare('SELECT revision, identity, payload FROM revisions WHERE subject_key = ? AND revision = ?').get(key, revision);
      if (!snapshot) return {rolledBack: false, reason: 'missing-revision'};
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE evidence SET evidence_version = ?, payload = ?, bytes = ? WHERE subject_key = ?')
          .run(snapshot.revision, snapshot.payload, Buffer.byteLength(snapshot.payload), key);
        db.exec('COMMIT');
      } catch (error) {
        try { db.exec('ROLLBACK'); } catch {}
        throw error;
      }
      return {rolledBack: true, revision: snapshot.revision, identity: snapshot.identity};
    },
    revisions(record) {
      const key = typeof record === 'string' ? record : subjectKey(record);
      return db.prepare('SELECT revision, identity FROM revisions WHERE subject_key = ? ORDER BY revision').all(key);
    },
    listBySubjectId(subjectId) {
      return db.prepare('SELECT * FROM evidence WHERE subject_id = ?').all(String(subjectId)).map(row => ({
        revision: row.evidence_version,
        identity: JSON.parse(row.payload).identity,
        payload: JSON.parse(row.payload),
        rights: row.rights,
        negative: Boolean(row.negative),
        withdrawn: Boolean(row.withdrawn),
        fieldScope: row.field_scope,
        source: row.source,
        retrievedAt: row.retrieved_at,
        expiry: row.expiry,
        subjectId: row.subject_id,
        editionOrRecording: row.edition_or_recording
      }));
    },
    tables() {
      return db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map(row => row.name);
    },
    withdraw(record) {
      const key = typeof record === 'string' ? record : subjectKey(record);
      db.prepare('UPDATE evidence SET withdrawn = 1 WHERE subject_key = ?').run(key);
    },
    backup(dest) {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      copyFileSync(file, dest);
      return dest;
    },
    recoverExpired(jobKey) {
      const job = db.prepare('SELECT lease_until FROM jobs WHERE job_key = ?').get(jobKey);
      if (!job || job.lease_until > now()) return {recovered: false};
      db.prepare("UPDATE jobs SET lease_holder = NULL, status = 'queued' WHERE job_key = ?").run(jobKey);
      return {recovered: true};
    },
    pageCount() {
      return Number(db.prepare('PRAGMA page_count').get().page_count);
    },
    limitPages(count) {
      db.exec(`PRAGMA max_page_count=${Number(count)}`);
    }
  };
  return api;
}

export function openEvidenceStoreSafe(file, options) {
  try {
    return openEvidenceStore(file, options);
  } catch {
    return unavailable('unavailable');
  }
}

export function evidenceFileSize(file) {
  return existsSync(file) ? statSync(file).size : 0;
}
