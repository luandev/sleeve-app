import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const fixturePath = resolve(import.meta.dirname, 'fixtures/edition-cases.json');
const allowedUnits = new Set(['ms']);
const allowedDecisions = new Set(['confirm', 'abstain']);
const libraryId = /^lib-[a-z0-9-]+$/;
const releaseId = /^rel-[a-z0-9-]+$/;
const trackId = /^trk-[a-z0-9-]+$/;
const recordingId = /^rec-[a-z0-9-]+$/;

function loadFixture(path = fixturePath) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function caseLabel(entry, index) {
  return entry?.name || `case[${index}]`;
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
    if (track.durationSec != null && track.durationMs != null) {
      throw new Error(`${label}: mixed duration fields`);
    }
    if (!Number.isInteger(track.durationMs) || track.durationMs <= 0) {
      throw new Error(`${label}: invalid units`);
    }
    if (!Number.isInteger(track.disc) || track.disc < 1) throw new Error(`${label}: disc must be a positive integer`);
    if (!Number.isInteger(track.position) || track.position < 1) throw new Error(`${label}: position must be a positive integer`);
  }
}

function validateFixture(fixture) {
  if (!fixture || typeof fixture !== 'object') throw new Error('fixture must be an object');
  if (!allowedUnits.has(fixture.unit)) throw new Error(`invalid units: ${fixture.unit}`);
  if (!Array.isArray(fixture.cases) || fixture.cases.length === 0) throw new Error('fixture needs cases');
  const names = new Set();
  fixture.cases.forEach((entry, index) => {
    const label = caseLabel(entry, index);
    if (!entry || typeof entry !== 'object') throw new Error(`${label}: case must be an object`);
    if (typeof entry.name !== 'string' || !entry.name.trim()) throw new Error(`${label}: unique name required`);
    if (names.has(entry.name)) throw new Error(`${entry.name}: duplicate name`);
    names.add(entry.name);
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) throw new Error(`${entry.name}: reason required`);
    const input = entry.input;
    if (!input || typeof input !== 'object') throw new Error(`${entry.name}: explicit input required`);
    const library = input.library;
    if (!library || typeof library !== 'object') throw new Error(`${entry.name}: library copy required`);
    requireId(library.albumId, libraryId, entry.name);
    if (typeof library.title !== 'string' || !library.title.trim()) throw new Error(`${entry.name}: library title required`);
    if (typeof library.artist !== 'string' || !library.artist.trim()) throw new Error(`${entry.name}: library artist required`);
    if (library.year != null && (!Number.isInteger(library.year) || library.year < 1)) {
      throw new Error(`${entry.name}: year must be an integer or missing`);
    }
    if (library.releaseId != null) requireId(library.releaseId, releaseId, entry.name);
    validateTracks(library.tracks, entry.name, trackId);
    if (!Array.isArray(input.candidates) || input.candidates.length === 0) {
      throw new Error(`${entry.name}: candidates required`);
    }
    const candidateIds = new Set();
    for (const candidate of input.candidates) {
      if (!candidate || typeof candidate !== 'object') throw new Error(`${entry.name}: candidate must be an object`);
      requireId(candidate.releaseId, releaseId, entry.name);
      if (candidateIds.has(candidate.releaseId)) throw new Error(`${entry.name}: duplicate candidate release`);
      candidateIds.add(candidate.releaseId);
      if (typeof candidate.title !== 'string' || !candidate.title.trim()) throw new Error(`${entry.name}: candidate title required`);
      if (candidate.year != null && (!Number.isInteger(candidate.year) || candidate.year < 1)) {
        throw new Error(`${entry.name}: candidate year must be an integer or missing`);
      }
      validateTracks(candidate.tracks, entry.name, recordingId);
    }
    const expected = entry.expected;
    if (!expected || typeof expected !== 'object') throw new Error(`${entry.name}: expected result required`);
    if (!allowedDecisions.has(expected.decision)) throw new Error(`${entry.name}: decision must be confirm or abstain`);
    if (!Array.isArray(expected.abstainedReleaseIds)) throw new Error(`${entry.name}: abstainedReleaseIds required`);
    if (expected.decision === 'confirm') {
      requireId(expected.confirmedReleaseId, releaseId, entry.name);
      if (!candidateIds.has(expected.confirmedReleaseId)) throw new Error(`${entry.name}: confirmed release is not a candidate`);
    } else if (expected.confirmedReleaseId != null) {
      throw new Error(`${entry.name}: abstention cannot confirm a release`);
    }
    for (const id of expected.abstainedReleaseIds) {
      requireId(id, releaseId, entry.name);
      if (!candidateIds.has(id)) throw new Error(`${entry.name}: abstained release is not a candidate`);
    }
  });
  return fixture;
}

function tracksConsistent(libraryTracks, candidateTracks) {
  if (libraryTracks.length !== candidateTracks.length) return false;
  return libraryTracks.every((track, index) => {
    const other = candidateTracks[index];
    return track.disc === other.disc && track.position === other.position &&
      track.title === other.title && track.durationMs === other.durationMs;
  });
}

function decide(entry) {
  const {library, candidates} = entry.input;
  if (library.releaseId) {
    const exact = candidates.filter(candidate => candidate.releaseId === library.releaseId);
    if (exact.length === 1 && tracksConsistent(library.tracks, exact[0].tracks)) {
      return {
        decision: 'confirm',
        confirmedReleaseId: exact[0].releaseId,
        abstainedReleaseIds: candidates.filter(candidate => candidate.releaseId !== exact[0].releaseId).map(candidate => candidate.releaseId)
      };
    }
  }
  return {
    decision: 'abstain',
    confirmedReleaseId: null,
    abstainedReleaseIds: candidates.map(candidate => candidate.releaseId)
  };
}

function assertCase(entry) {
  assert.deepEqual(decide(entry), {
    decision: entry.expected.decision,
    confirmedReleaseId: entry.expected.confirmedReleaseId ?? null,
    abstainedReleaseIds: entry.expected.abstainedReleaseIds
  }, entry.name);
}

function orderedTrackEvidence(tracks) {
  return tracks.map(track => ({
    title: track.title,
    disc: track.disc,
    position: track.position,
    durationMs: track.durationMs
  }));
}

function assertIndistinguishablePressings(entry) {
  const {library, candidates} = entry.input;
  assert.equal(library.releaseId ?? null, null, `${entry.name}: library release ID must be absent`);
  assert.equal(candidates.length, 2, `${entry.name}: two pressings required`);
  assert.notEqual(candidates[0].releaseId, candidates[1].releaseId, `${entry.name}: release IDs must be distinct`);
  const libraryTracks = orderedTrackEvidence(library.tracks);
  for (const candidate of candidates) {
    assert.equal(candidate.title, library.title, `${entry.name}: candidate title must match the library`);
    assert.equal(candidate.year, library.year, `${entry.name}: candidate year must match the library`);
    assert.deepEqual(orderedTrackEvidence(candidate.tracks), libraryTracks, `${entry.name}: ordered track evidence must match the library`);
  }
}

test('edition case fixtures load with unique names, millisecond units and expected decisions', () => {
  const fixture = validateFixture(loadFixture());
  assert.equal(fixture.unit, 'ms');
  const names = fixture.cases.map(entry => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const required of ['duplicate-title', 'remaster-bonus-disc', 'live-version', 'compilation', 'missing-date', 'same-year-pressings', 'exact-identifier']) {
    assert.ok(names.includes(required), `missing ${required}`);
  }
});

test('same-year indistinguishable pressings abstain twice and one exact identifier confirms only that copy', () => {
  const fixture = validateFixture(loadFixture());
  const byName = Object.fromEntries(fixture.cases.map(entry => [entry.name, entry]));
  const sameYear = byName['same-year-pressings'];
  assertIndistinguishablePressings(sameYear);
  assert.equal(sameYear.expected.decision, 'abstain');
  assert.equal(sameYear.expected.confirmedReleaseId, null);
  assert.equal(sameYear.expected.abstainedReleaseIds.length, 2);

  const exact = byName['exact-identifier'];
  assert.equal(exact.expected.decision, 'confirm');
  assert.equal(exact.expected.confirmedReleaseId, exact.input.library.releaseId);
  assert.equal(exact.input.candidates.filter(candidate => candidate.releaseId === exact.expected.confirmedReleaseId).length, 1);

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

  const durationUnits = structuredClone(fixture);
  delete durationUnits.cases[0].input.library.tracks[0].durationMs;
  durationUnits.cases[0].input.library.tracks[0].durationSec = 180;
  assert.equal(durationUnits.unit, 'ms');
  assert.throws(() => validateFixture(durationUnits), /invalid units/);

  const mixedDurations = structuredClone(fixture);
  mixedDurations.cases[0].input.library.tracks[0].durationSec = 180;
  assert.equal(mixedDurations.unit, 'ms');
  assert.throws(() => validateFixture(mixedDurations), /mixed duration fields/);

  const distinguished = structuredClone(fixture.cases.find(entry => entry.name === 'same-year-pressings'));
  distinguished.input.candidates[1].tracks[0].durationMs += 30000;
  assert.throws(() => assertIndistinguishablePressings(distinguished), /ordered track evidence must match the library/);
  assert.equal(decide(distinguished).decision, 'abstain');

  const corrupted = structuredClone(fixture.cases.find(entry => entry.name === 'same-year-pressings'));
  corrupted.expected.decision = 'confirm';
  corrupted.expected.confirmedReleaseId = corrupted.input.candidates[0].releaseId;
  corrupted.expected.abstainedReleaseIds = [corrupted.input.candidates[1].releaseId];
  assert.throws(() => assertCase(corrupted), /same-year-pressings/);
});
