import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'tests/fixtures/edition-conflicts.json');
const docPath = resolve(root, 'docs/features/edition-conflicts.md');
const reducedTree = !existsSync(resolve(root, '.git'));
const skipDoc = !existsSync(docPath) && reducedTree && 'Edition conflict documentation is checked on a full checkout';
const allowedUnits = new Set(['ms']);
const allowedDecisions = new Set(['confirm', 'conflict']);
const libraryId = /^lib-[a-z0-9-]+$/;
const releaseId = /^rel-[a-z0-9-]+$/;
const trackId = /^trk-[a-z0-9-]+$/;
const recordingId = /^rec-[a-z0-9-]+$/;
const requiredCases = ['conflicting-disc-order', 'conflict-removed', 'track-id-change'];

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function requireId(value, pattern, label) {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error(`${label}: invalid identifier`);
}

function validateTracks(tracks, label, idPattern) {
  if (!Array.isArray(tracks) || tracks.length === 0) throw new Error(`${label}: tracks required`);
  const seen = new Set();
  for (const track of tracks) {
    if (!track || typeof track !== 'object') throw new Error(`${label}: track must be an object`);
    requireId(track.id, idPattern, label);
    if (seen.has(track.id)) throw new Error(`${label}: duplicate track id`);
    seen.add(track.id);
    if (typeof track.title !== 'string' || !track.title.trim()) throw new Error(`${label}: track title required`);
    if (!Number.isInteger(track.durationMs) || track.durationMs <= 0) throw new Error(`${label}: invalid units`);
    if (!Number.isInteger(track.disc) || track.disc < 1) throw new Error(`${label}: disc must be a positive integer`);
    if (!Number.isInteger(track.position) || track.position < 1) throw new Error(`${label}: position must be a positive integer`);
  }
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  for (const [index, entry] of fixture.cases.entries()) {
    const label = entry?.name || `case[${index}]`;
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    const library = entry.input?.library;
    if (!library || typeof library !== 'object') throw new Error(`${entry.name}: library copy required`);
    requireId(library.albumId, libraryId, entry.name);
    requireId(library.releaseId, releaseId, entry.name);
    validateTracks(library.tracks, entry.name, trackId);
    if (!Array.isArray(entry.input.candidates) || entry.input.candidates.length === 0) {
      throw new Error(`${entry.name}: candidates required`);
    }
    for (const candidate of entry.input.candidates) {
      requireId(candidate.releaseId, releaseId, entry.name);
      validateTracks(candidate.tracks, entry.name, recordingId);
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!allowedDecisions.has(expected.decision)) throw new Error(`${entry.name}: decision must be confirm or conflict`);
    requireId(expected.libraryAlbumId, libraryId, entry.name);
    if (expected.libraryAlbumId !== library.albumId) throw new Error(`${entry.name}: library album id must be preserved`);
    if (expected.decision === 'confirm') {
      requireId(expected.confirmedReleaseId, releaseId, entry.name);
      if (expected.conflictField != null) throw new Error(`${entry.name}: confirmation cannot report a conflict`);
    } else {
      if (expected.confirmedReleaseId != null) throw new Error(`${entry.name}: conflict cannot confirm a release`);
      if (typeof expected.conflictField !== 'string' || !expected.conflictField.trim()) {
        throw new Error(`${entry.name}: conflict field required`);
      }
    }
  }
  return fixture;
}

function firstConflict(libraryTracks, candidateTracks) {
  if (libraryTracks.length !== candidateTracks.length) return 'track-count';
  for (let index = 0; index < libraryTracks.length; index++) {
    const left = libraryTracks[index];
    const right = candidateTracks[index];
    if (left.disc !== right.disc) return 'disc';
    if (left.position !== right.position) return 'position';
    if (left.title !== right.title) return 'title';
    if (left.durationMs !== right.durationMs) return 'durationMs';
  }
  return null;
}

function decide(entry) {
  const {library, candidates} = entry.input;
  const exact = candidates.filter(candidate => candidate.releaseId === library.releaseId);
  if (exact.length === 1) {
    const conflictField = firstConflict(library.tracks, exact[0].tracks);
    if (!conflictField) {
      return {
        decision: 'confirm',
        confirmedReleaseId: exact[0].releaseId,
        libraryAlbumId: library.albumId,
        conflictField: null
      };
    }
    return {
      decision: 'conflict',
      confirmedReleaseId: null,
      libraryAlbumId: library.albumId,
      conflictField
    };
  }
  return {
    decision: 'conflict',
    confirmedReleaseId: null,
    libraryAlbumId: library.albumId,
    conflictField: 'releaseId'
  };
}

function assertCase(entry) {
  assert.deepEqual(decide(entry), {
    decision: entry.expected.decision,
    confirmedReleaseId: entry.expected.confirmedReleaseId ?? null,
    libraryAlbumId: entry.expected.libraryAlbumId,
    conflictField: entry.expected.conflictField ?? null
  }, entry.name);
}

test('owning document records the conflict and recovery paths', {skip: skipDoc}, () => {
  const doc = readFileSync(docPath, 'utf8');
  assert.match(doc, /```mermaid\n[\s\S]+?\n```/);
  for (const required of ['conflicting disc order', 'library album id', '#8', '#120']) {
    assert.ok(doc.includes(required), `missing ${required}`);
  }
});

test('edition conflict fixtures keep unique names and required cases', () => {
  const fixture = validateFixture(loadFixture());
  const names = fixture.cases.map(entry => entry.name);
  for (const required of requiredCases) assert.ok(names.includes(required), `missing ${required}`);
});

test('a precise identifier with conflicting disc order does not confirm, and removing the conflict recovers one match', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  const conflict = byName['conflicting-disc-order'];
  assert.equal(conflict.expected.decision, 'conflict');
  assert.equal(conflict.expected.confirmedReleaseId, null);
  assert.equal(conflict.expected.libraryAlbumId, conflict.input.library.albumId);
  assert.equal(conflict.expected.conflictField, 'disc');
  const recovered = byName['conflict-removed'];
  assert.equal(recovered.expected.decision, 'confirm');
  assert.equal(recovered.expected.confirmedReleaseId, recovered.input.library.releaseId);
  assert.equal(recovered.expected.libraryAlbumId, conflict.input.library.albumId);
  const renamed = byName['track-id-change'];
  assert.notEqual(renamed.input.library.tracks[0].id, recovered.input.library.tracks[0].id);
  assert.equal(renamed.expected.libraryAlbumId, recovered.expected.libraryAlbumId);
  for (const entry of fixture.cases) assertCase(entry);
});

test('duplicate names, invalid units and a corrupted expected result fail locally', () => {
  const fixture = validateFixture(loadFixture());
  const duplicate = structuredClone(fixture);
  duplicate.cases.push(structuredClone(duplicate.cases[0]));
  assert.throws(() => validateFixture(duplicate), /duplicate name/);

  const invalidUnits = structuredClone(fixture);
  invalidUnits.unit = 's';
  assert.throws(() => validateFixture(invalidUnits), /invalid units/);

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'conflicting-disc-order'));
  corrupted.expected.decision = 'confirm';
  corrupted.expected.confirmedReleaseId = corrupted.input.library.releaseId;
  corrupted.expected.conflictField = null;
  assert.throws(() => assertCase(corrupted), /conflicting-disc-order/);
});
