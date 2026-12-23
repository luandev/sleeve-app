// A local-only, synthetic session for a facilitator; no private configuration is read.
import {access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {faults, start} from './library.mjs';

try {
  await access(resolve('apps/listener/dist/index.html'));
} catch {
  console.error('Expo web export missing. Run npm run app:web before starting the walkthrough.');
  process.exitCode = 1;
  process.exit();
}

// The facilitator session must not enable live metadata providers from the parent shell.
process.env.SLEEVE_PROVIDER_LOOKUP = 'disabled';
process.env.SLEEVE_PROVIDER_OPTOUT = '1';
const {urls, stop} = await start();
console.log('Synthetic Expo walkthrough: ' + urls.expo);
console.log('Open the address locally in a fresh private browser session. Press Ctrl+C to stop.');
console.log('Facilitator commands: fault on, fault off, status. The fault affects synthetic track 202 only.');
const input = createInterface({input: process.stdin, terminal: false});
input.on('line', line => {
  switch (line.trim()) {
    case 'fault on': faults.missing.add('202'); console.log('Synthetic track 202 fault: on'); break;
    case 'fault off': faults.missing.delete('202'); console.log('Synthetic track 202 fault: off'); break;
    case 'status': console.log('Synthetic track 202 fault: ' + (faults.missing.has('202') ? 'on' : 'off')); break;
    default: console.log('Use fault on, fault off, or status.');
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => { input.close(); stop(); process.exit(0); });
}
