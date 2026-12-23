import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {once} from 'node:events';
import {resolve} from 'node:path';

test('launcher explains how to build when the export is absent', () => {
  const result = spawnSync(process.execPath, [resolve('e2e/walkthrough-server.mjs')], {cwd: 'e2e', encoding: 'utf8'});
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Expo web export missing.*npm run app:web/);
});

test('walkthrough launcher serves the exported listener and synthetic records on loopback', {
  skip: !existsSync('apps/listener/dist/index.html') && 'Build the Expo web export first',
  timeout: 15000
}, async t => {
  const child = spawn(process.execPath, ['e2e/walkthrough-server.mjs'], {stdio: ['pipe', 'pipe', 'pipe']});
  t.after(() => { if (child.exitCode === null) child.kill(); });
  const address = await new Promise((resolve, reject) => {
    let output = '';
    child.stdout.on('data', chunk => {
      output += chunk;
      const match = /Synthetic Expo walkthrough: (http:\/\/127\.0\.0\.1:\d+)/.exec(output);
      if (match) resolve(match[1]);
    });
    child.once('error', reject);
    child.once('exit', code => reject(new Error(`launcher exited before ready: ${code}`)));
  });
  assert.equal((await fetch(address)).status, 200);
  const response = await fetch(address + '/api/albums?section=1');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.ok(data.items.some(item => item.title === 'Magnetic Fields' && item.artist === 'Juniper Relay' && item.year === 2024));
  const command = async (value, expected) => {
    const reply = new Promise(resolve => {
      const receive = chunk => {
        if (String(chunk).includes(expected)) { child.stdout.off('data', receive); resolve(); }
      };
      child.stdout.on('data', receive);
    });
    child.stdin.write(value + '\n');
    await reply;
  };
  await command('fault on', 'Synthetic track 202 fault: on');
  const failed = await fetch(address + '/api/stream/202');
  assert.ok(!failed.ok, 'faulted synthetic track must not play');
  await failed.body?.cancel();
  await command('fault off', 'Synthetic track 202 fault: off');
  const recovered = await fetch(address + '/api/stream/202');
  assert.equal(recovered.status, 200);
  await recovered.body?.cancel();
  child.kill();
  await once(child, 'exit');
});
