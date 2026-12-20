const CHANNELS = ['web', 'native-preview', 'stable'];
const OUTCOMES = ['pass', 'fail', 'skip', 'cancelled', 'missing'];
const REQUIRED = {
  web: ['domain', 'api', 'browser', 'container'],
  'native-preview': ['domain', 'api', 'browser', 'container', 'compile', 'install', 'smoke'],
  stable: ['domain', 'api', 'browser', 'container', 'compile', 'install', 'smoke', 'physicalAndroid']
};

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} required`);
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object') throw new Error('manifest required');
  if (manifest.version !== '1.0.0') throw new Error('manifest version must be 1.0.0');
  for (const key of ['sourceRevision', 'digest', 'channel', 'testProfile', 'expiresAt', 'evidenceRevision', 'evidenceDigest']) {
    requireText(manifest[key], key);
  }
  if (!CHANNELS.includes(manifest.channel)) throw new Error('channel invalid');
  if (!manifest.checks || typeof manifest.checks !== 'object') throw new Error('checks required');
  for (const [name, outcome] of Object.entries(manifest.checks)) {
    if (!OUTCOMES.includes(outcome)) throw new Error(`${name} outcome invalid`);
  }
  return manifest;
}

function channelResult(manifest, channel, now) {
  if (manifest.sourceRevision !== manifest.evidenceRevision) return 'hold';
  if (manifest.digest !== manifest.evidenceDigest) return 'hold';
  if (Date.parse(now) > Date.parse(manifest.expiresAt)) return 'hold';
  const required = REQUIRED[channel];
  if (required.some(name => manifest.checks[name] !== 'pass')) return 'hold';
  return 'pass';
}

export function evaluateChannel(manifest, now) {
  validateManifest(manifest);
  if (typeof now !== 'string' || Number.isNaN(Date.parse(now))) throw new Error('now required');
  return {
    web: channelResult(manifest, 'web', now),
    nativePreview: channelResult(manifest, 'native-preview', now),
    stable: channelResult(manifest, 'stable', now)
  };
}

export {CHANNELS, REQUIRED};
