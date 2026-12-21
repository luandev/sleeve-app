import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { appendFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { evaluateChannel } from './channel-gate.mjs';

const sha256 = /^sha256:[0-9a-f]{64}$/;
const archive = 'artifact/candidate.tar';
const lifetime = 72 * 60 * 60 * 1000;

function requireCheck(ok, message) {
  if (!ok) throw new Error(message);
}

async function fileDigest() {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(archive)) hash.update(chunk);
  return 'sha256:' + hash.digest('hex');
}

async function currentMain({ GITHUB_REPOSITORY, GHCR_TOKEN }) {
  const response = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + '/git/ref/heads/main', {
    headers: { Authorization: 'Bearer ' + GHCR_TOKEN },
    redirect: 'error', signal: AbortSignal.timeout(15000)
  });
  requireCheck(response.ok, 'Cannot confirm current main');
  return (await response.json()).object.sha;
}

function runDocker(args, input) {
  const { GHCR_TOKEN, ...env } = process.env;
  return execFileSync('docker', args, {
    input, env, encoding: 'utf8', stdio: 'pipe', maxBuffer: 8 * 1024 * 1024
  }).trim();
}

function hasTag(docker, tag) {
  try {
    docker(['manifest', 'inspect', tag]);
    return true;
  } catch (error) {
    // A timeout, authorization failure or ambiguous lookup must never permit a write.
    const message = String(error.stderr ?? '').trim();
    if (message === 'no such manifest: ' + tag || message === 'manifest unknown: manifest unknown') return false;
    throw new Error('Registry lookup failed without a confirmed missing manifest');
  }
}

export async function publishImage(env, {
  docker = runDocker, head = currentMain, checksum = fileDigest, now = Date.now
} = {}) {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: source, TESTED_ID: imageId, ARCHIVE_SHA: archiveDigest } = env;
  requireCheck(env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === 'refs/heads/main', 'Trusted main push required');
  requireCheck(/^[\w.-]+\/[\w.-]+$/.test(repo) && /^[a-f0-9]{40}$/.test(source), 'Invalid repository or revision');
  requireCheck(env.GHCR_TOKEN && env.GITHUB_ACTOR, 'Missing publication credentials');
  requireCheck(sha256.test(imageId) && sha256.test(archiveDigest), 'Missing tested image or archive identity');
  const tested = Date.parse(env.TESTED_AT);
  const time = now();
  requireCheck(Number.isFinite(tested) && tested <= time && time - tested < lifetime, 'Stale or invalid test time');
  const image = 'ghcr.io/' + repo.toLowerCase();
  const tag = image + ':sha-' + source;
  const suite = env.SUITE_RESULT === 'success' ? 'pass' : 'fail';
  // The domain and API tests share the same required npm test command.
  const evidence = {
    version: '1.0.0', channel: 'web', testProfile: 'browser-reference',
    sourceRevision: source, evidenceRevision: env.TESTED_REVISION,
    digest: await checksum(), evidenceDigest: archiveDigest,
    expiresAt: new Date(tested + lifetime).toISOString(),
    checks: {
      domain: suite, api: suite, browser: env.BROWSER_RESULT === 'success' ? 'pass' : 'fail',
      container: env.SMOKE_RESULT === 'success' ? 'pass' : 'fail'
    }
  };
  requireCheck(env.TEST_JOB === 'success' && env.CONTAINER_JOB === 'success' &&
    evaluateChannel(evidence, new Date(time).toISOString()).web === 'pass', 'Web publication held');

  function inspect(ref) {
    const [record] = JSON.parse(docker(['image', 'inspect', ref]));
    const labels = record.Config?.Labels;
    requireCheck(record.Id === imageId &&
      labels?.['org.opencontainers.image.revision'] === source &&
      labels?.['org.opencontainers.image.source'] === 'https://github.com/' + repo,
    'Tested image or source labels differ for ' + ref);
    return record;
  }
  async function checkHead() {
    requireCheck(await head(env) === source, 'Main has advanced');
    requireCheck(now() < tested + lifetime, 'Test evidence expired');
  }

  await checkHead();
  docker(['load', '-i', archive]);
  inspect('sleeve:ci');
  docker(['login', 'ghcr.io', '-u', env.GITHUB_ACTOR, '--password-stdin'], env.GHCR_TOKEN);
  try {
    let pushed;
    if (!hasTag(docker, tag)) {
      docker(['tag', 'sleeve:ci', tag]);
      await checkHead();
      const output = docker(['push', tag]);
      pushed = output.match(/digest: (sha256:[0-9a-f]{64})\b/)?.[1];
      requireCheck(pushed, 'Missing push digest');
    }
    docker(['pull', tag]);
    const tagged = inspect(tag);
    const refs = tagged.RepoDigests.filter(ref => ref.startsWith(image + '@'));
    requireCheck(refs.length === 1, 'Expected one registry digest for the tested image');
    const digest = refs[0].split('@')[1];
    requireCheck(sha256.test(digest) && (!pushed || digest === pushed), 'Registry digest mismatch');
    docker(['pull', refs[0]]);
    inspect(refs[0]);
    await checkHead();
    return { schema: 1, source, image, digest, imageId, archiveDigest, testedAt: env.TESTED_AT, runId: env.GITHUB_RUN_ID };
  } finally {
    docker(['logout', 'ghcr.io']);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await publishImage(process.env);
  await writeFile('published-image.json', JSON.stringify(result, null, 2) + '\n');
  await appendFile(process.env.GITHUB_STEP_SUMMARY, [
    '### Tested browser image', '', 'Source `' + result.source + '`',
    'Image `' + result.image + '@' + result.digest + '`',
    'Installation is manual. Native and stable releases require separate evidence.', ''
  ].join('\n'));
}
