import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { publishImage } from '../scripts/publish-image.mjs';

const source = 'a'.repeat(40);
const repo = 'owner/example';
const image = 'ghcr.io/' + repo;
const tag = image + ':sha-' + source;
const imageId = 'sha256:' + '1'.repeat(64);
const digest = 'sha256:' + '2'.repeat(64);
const archiveDigest = 'sha256:' + '3'.repeat(64);
const testedAt = '2026-01-01T00:00:00Z';
const time = Date.parse(testedAt) + 1000;

function fixture() {
  const env = {
    GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: repo,
    GITHUB_ACTOR: 'runner', GHCR_TOKEN: 'placeholder', GITHUB_SHA: source, GITHUB_RUN_ID: '42',
    TESTED_REVISION: source, TESTED_ID: imageId, ARCHIVE_SHA: archiveDigest, TESTED_AT: testedAt,
    TEST_JOB: 'success', CONTAINER_JOB: 'success', SUITE_RESULT: 'success',
    BROWSER_RESULT: 'success', SMOKE_RESULT: 'success'
  };
  const state = {
    commands: [], exists: false, error: '', writes: 0, inspect: () => ({}),
    async publish(overrides = {}, adapters = {}) {
      return publishImage({ ...env, ...overrides }, {
        head: async () => source, checksum: async () => archiveDigest, now: () => time,
        docker(args, input) {
          const cmd = args[0];
          state.commands.push(args.join(' '));
          assert.ok(!args.includes(env.GHCR_TOKEN));
          if (cmd === 'login') assert.equal(input, env.GHCR_TOKEN);
          if (cmd === 'manifest' && !state.exists) {
            throw Object.assign(new Error('lookup failed'), { stderr: state.error || 'no such manifest: ' + tag });
          }
          if (cmd === 'push') {
            state.writes++;
            state.exists = true;
            if (state.lostAck) throw new Error('registry write interrupted');
            return 'sha-' + source + ': digest: ' + digest + ' size: 856';
          }
          if (cmd === 'image') return JSON.stringify([{
            Id: imageId,
            Config: { Labels: {
              'org.opencontainers.image.revision': source,
              'org.opencontainers.image.source': 'https://github.com/' + repo
            } },
            RepoDigests: [image + '@' + digest],
            ...state.inspect(args[2])
          }]);
          return '';
        },
        ...adapters
      });
    }
  };
  return state;
}

test('only a trusted, current source with all web results can load the archive', async () => {
  for (const key of ['TEST_JOB', 'CONTAINER_JOB', 'SUITE_RESULT', 'BROWSER_RESULT', 'SMOKE_RESULT']) {
    for (const value of ['failure', 'cancelled', 'skipped', undefined]) {
      const f = fixture();
      await assert.rejects(f.publish({ [key]: value }), /held/);
      assert.deepEqual(f.commands, []);
    }
  }
  for (const fields of [
    { GITHUB_EVENT_NAME: 'pull_request' }, { GITHUB_REF: 'refs/heads/topic' },
    { GHCR_TOKEN: '' }, { TESTED_AT: 'invalid' }, { TESTED_AT: '2025-12-29T00:00:00Z' },
    { TESTED_AT: '2026-01-02T00:00:00Z' }, { TESTED_REVISION: 'b'.repeat(40) },
    { ARCHIVE_SHA: digest }, { TESTED_ID: undefined }
  ]) {
    const f = fixture();
    await assert.rejects(f.publish(fields));
    assert.deepEqual(f.commands, []);
  }
});

test('load, publish once and verify by tag and digest even when image IDs differ from registry digests', async () => {
  const f = fixture();
  const result = await f.publish();
  assert.deepEqual(result, { schema: 1, source, image, digest, imageId, archiveDigest, testedAt, runId: '42' });
  assert.deepEqual(f.commands, [
    'load -i artifact/candidate.tar', 'image inspect sleeve:ci',
    'login ghcr.io -u runner --password-stdin', 'manifest inspect ' + tag,
    'tag sleeve:ci ' + tag, 'push ' + tag,
    'pull ' + tag, 'image inspect ' + tag,
    'pull ' + image + '@' + digest, 'image inspect ' + image + '@' + digest,
    'logout ghcr.io'
  ]);
  assert.deepEqual(await f.publish(), result);
  assert.equal(f.writes, 1);
});

test('an uncertain registry write reconciles on retry without another push', async () => {
  const f = fixture();
  f.lostAck = true;
  await assert.rejects(f.publish(), /interrupted/);
  assert.equal(f.commands.at(-1), 'logout ghcr.io');
  assert.equal((await f.publish()).digest, digest);
  assert.equal(f.writes, 1);
});

test('outage, auth failure and collision cannot turn into overwrites', async () => {
  for (const error of ['deadline exceeded', 'unauthorized', 'no such manifest: another-tag']) {
    const f = fixture();
    f.error = error;
    await assert.rejects(f.publish(), /lookup failed/);
    assert.equal(f.commands.at(-1), 'logout ghcr.io');
    assert.equal(f.writes, 0);
  }
  const f = fixture();
  f.exists = true;
  f.inspect = ref => ref === tag ? { Id: digest } : {};
  await assert.rejects(f.publish(), /image or source/);
  assert.equal(f.writes, 0);
});

test('a new main commit during lookup holds the write', async () => {
  const f = fixture();
  let requests = 0;
  await assert.rejects(f.publish({}, { head: async () => ++requests === 1 ? source : 'b'.repeat(40) }), /advanced/);
  assert.equal(f.writes, 0);
});

test('changed archive labels, registry digest or pulled image cannot produce a manifest', async () => {
  for (const [ref, changes, message] of [
    ['sleeve:ci', { Config: { Labels: {} } }, /source labels/],
    [tag, { RepoDigests: [] }, /one registry digest/],
    [tag, { RepoDigests: [image + '@' + archiveDigest] }, /digest mismatch/],
    [image + '@' + digest, { Id: archiveDigest }, /image or source/]
  ]) {
    const f = fixture();
    f.inspect = name => name === ref ? changes : {};
    await assert.rejects(f.publish(), message);
    if (ref === 'sleeve:ci') assert.equal(f.writes, 0);
  }
});

const workflow = new URL('../.github/workflows/ci.yml', import.meta.url);
test('workflow smokes reloaded bytes and isolates the only write-capable job', {
  skip: !existsSync(workflow) && 'Workflows excluded from container context'
}, () => {
  const [checks, publisher] = readFileSync(workflow, 'utf8').split('\n  publish:');
  assert.doesNotMatch(checks, /packages: write/);
  assert.match(checks, /docker save sleeve:ci[\s\S]+docker load -i[\s\S]+id: smoke[\s\S]+name: tested-image/);
  assert.match(publisher, /needs: \[test, container\]/);
  assert.match(publisher, /github.event_name == 'push' && github.ref == 'refs\/heads\/main'/);
  assert.match(publisher, /packages: write/);
  assert.match(publisher, /node scripts\/publish-image.mjs/);
  assert.doesNotMatch(publisher, /docker build|npm install/);
});
