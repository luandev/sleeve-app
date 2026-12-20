import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/research-order.json');
const docPath = resolve(root, 'docs/features/research-order.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Research-order documentation is checked on a full checkout';
const requiredCases = [
  'confirmed-play-promotes-unique-job',
  'preload-never-marks-listen',
  'skip-and-restart-keeps-one-job',
  'aged-job-runs',
  'disabled-provider-zero-calls',
  'deterministic-overnight-live-order'
];
const rankIndex = {foreground: 0, recent: 1, overnight: 2, preload: 3};

function loadFixture() {
  return JSON.parse(readFileSync(fixturePath, 'utf8'));
}

function hashSnapshot(snapshot) {
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

function requireInteger(value, label) {
  if (!Number.isInteger(value)) throw new Error(`${label} integer ms required`);
}

function jobKey(subject, provider) {
  return `${subject}|${provider}`;
}

function inOvernightWindow(localTime, window) {
  return localTime >= window.start && localTime < window.end;
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (fixture.unit !== 'ms') throw new Error('integer milliseconds required');
  if (fixture.timezone !== 'configured-local') throw new Error('configured local timezone required');
  if (fixture.overnightWindow?.start !== '01:00' || fixture.overnightWindow?.end !== '05:00') {
    throw new Error('overnight window required');
  }
  requireInteger(fixture.retryMs, 'retry clock');
  requireInteger(fixture.agedMs, 'aged threshold');
  if (!Array.isArray(fixture.rank) || fixture.rank.join() !== 'foreground,recent,overnight,preload') {
    throw new Error('deterministic ordering required');
  }
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('cases required');
  const names = new Set();
  for (const entry of fixture.cases) {
    if (!entry?.name || names.has(entry.name)) throw new Error('duplicate or missing case name');
    names.add(entry.name);
    requireText(entry.reason, `${entry.name}: reason`);
    requireText(entry.localTime, `${entry.name}: local time`);
    if (!Array.isArray(entry.events) || entry.events.length === 0) throw new Error(`${entry.name}: explicit input required`);
    if (!entry.expected || typeof entry.expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    for (const event of entry.events) {
      requireInteger(event.t, `${entry.name}: event time`);
      requireText(event.type, `${entry.name}: event type`);
    }
  }
  for (const required of requiredCases) {
    if (!names.has(required)) throw new Error(`missing ${required}`);
  }
  return fixture;
}

function replay(fixture, entry) {
  const jobs = new Map();
  const disabled = new Set();
  const completed = new Map();
  let listens = 0;
  let providerCalls = 0;
  let liveIntent = false;
  const inputHash = hashSnapshot(entry.events);

  function ensureJob(subject, provider, priority) {
    const key = jobKey(subject, provider);
    const current = jobs.get(key);
    if (!current) {
      jobs.set(key, {subject, provider, priority, createdAt: 0, ran: false});
      return jobs.get(key);
    }
    if (rankIndex[priority] < rankIndex[current.priority]) current.priority = priority;
    return current;
  }

  for (const event of entry.events) {
    if (event.type === 'disable-provider') {
      disabled.add(event.provider);
      continue;
    }
    if (event.type === 'preload') {
      ensureJob(event.subject, event.provider, 'preload');
      continue;
    }
    if (event.type === 'overnight') {
      if (!inOvernightWindow(entry.localTime, fixture.overnightWindow)) {
        throw new Error(`${entry.name}: overnight job outside window`);
      }
      const job = ensureJob(event.subject, event.provider, 'overnight');
      job.createdAt = event.createdAt ?? event.t;
      continue;
    }
    if (event.type === 'recent') {
      ensureJob(event.subject, event.provider, 'recent');
      continue;
    }
    if (event.type === 'confirmed-play') {
      liveIntent = true;
      listens += 1;
      ensureJob(event.subject, event.provider, 'foreground');
      continue;
    }
    if (event.type === 'complete') {
      const key = jobKey(event.subject, event.provider);
      completed.set(key, event.identity);
      continue;
    }
    if (event.type === 'skip') {
      const job = jobs.get(jobKey(event.subject, event.provider));
      if (job && job.priority === 'foreground') job.priority = 'recent';
      liveIntent = false;
      continue;
    }
    if (event.type === 'restart') {
      const snapshot = [...jobs.values()];
      jobs.clear();
      for (const job of snapshot) {
        const restored = ensureJob(job.subject, job.provider, liveIntent ? 'foreground' : job.priority);
        restored.createdAt = job.createdAt;
        restored.ran = job.ran;
      }
      if (liveIntent) {
        for (const job of jobs.values()) {
          if (job.priority !== 'preload') job.priority = job.priority === 'foreground' ? 'foreground' : job.priority;
        }
      } else if ([...completed.keys()].length > 0) {
        for (const job of jobs.values()) job.priority = 'foreground';
      }
      continue;
    }
    if (event.type === 'tick') {
      for (const job of jobs.values()) {
        if (job.ran) continue;
        if (disabled.has(job.provider)) continue;
        if (event.t - job.createdAt >= fixture.agedMs || job.priority === 'foreground') {
          job.ran = true;
          providerCalls += 1;
        }
      }
    }
  }

  const order = [...jobs.values()]
    .sort((left, right) => {
      const rank = rankIndex[left.priority] - rankIndex[right.priority];
      if (rank !== 0) return rank;
      return jobKey(left.subject, left.provider).localeCompare(jobKey(right.subject, right.provider));
    })
    .map(job => jobKey(job.subject, job.provider));

  const priorities = [...jobs.values()].map(job => job.priority);
  const priority = priorities.includes('foreground')
    ? 'foreground'
    : priorities.includes('recent')
      ? 'recent'
      : priorities.includes('overnight')
        ? 'overnight'
        : priorities.includes('preload')
          ? 'preload'
          : 'none';

  if (hashSnapshot(entry.events) !== inputHash) throw new Error(`${entry.name}: invented inputs changed`);
  return {
    jobs: jobs.size,
    priority,
    listens,
    completedKept: completed.size > 0,
    providerCalls,
    order
  };
}

test('research order fixtures use a fake timezone, retry clock and deterministic rank', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.timezone, 'configured-local');
  assert.equal(fixture.retryMs, 1000);
  assert.deepEqual(fixture.rank, ['foreground', 'recent', 'overnight', 'preload']);
});

test('skip, restart, preload, aged jobs and a disabled provider match the fixture', () => {
  const fixture = validateFixture(loadFixture());
  const before = hashSnapshot(fixture);
  for (const entry of fixture.cases) {
    const result = replay(fixture, entry);
    assert.equal(result.jobs, entry.expected.jobs, entry.name);
    assert.equal(result.priority, entry.expected.priority, entry.name);
    assert.equal(result.listens, entry.expected.listens, entry.name);
    assert.equal(result.completedKept, entry.expected.completedKept, entry.name);
    assert.equal(result.providerCalls, entry.expected.providerCalls, entry.name);
    assert.deepEqual(result.order, entry.expected.order, entry.name);
  }
  assert.equal(hashSnapshot(fixture), before);
});

test('a missing case and a mutated expected listen count fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const missing = structuredClone(fixture);
  missing.cases = missing.cases.filter(entry => entry.name !== 'preload-never-marks-listen');
  assert.throws(() => validateFixture(missing), /missing preload-never-marks-listen/);

  const preload = fixture.cases.find(entry => entry.name === 'preload-never-marks-listen');
  const result = replay(fixture, preload);
  assert.equal(result.listens, preload.expected.listens);
  const mutated = structuredClone(preload);
  mutated.expected.listens = 1;
  assert.notEqual(result.listens, mutated.expected.listens);
});

test('owning document records skip, restart, preload, aged jobs and disabled providers', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of [
    '#123',
    '#91',
    '#73',
    'skip and restart',
    'one job per subject and provider',
    'foreground preference',
    'retained completed evidence',
    'preload never marks a listen',
    'aged job runs',
    'disabled provider',
    'zero calls',
    'fake timezone',
    'retry clock',
    'deterministic'
  ]) {
    assert.ok(doc.toLowerCase().includes(required.toLowerCase()), `missing ${required}`);
  }
});
