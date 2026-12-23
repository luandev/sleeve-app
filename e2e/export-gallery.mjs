import {spawn} from 'node:child_process';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const listener = resolve(root, 'apps/listener');
const packagePath = resolve(listener, 'package.json');
const appPath = resolve(listener, 'app.json');

function run(command, args, cwd) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {cwd, stdio: 'inherit', env: process.env});
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolvePromise() : reject(new Error(`${command} ${args.join(' ')} failed`)));
  });
}

export async function exportGallery(outDir) {
  const originalPackage = await readFile(packagePath, 'utf8');
  const originalApp = await readFile(appPath, 'utf8');
  await mkdir(outDir, {recursive: true});
  try {
    const pkg = JSON.parse(originalPackage);
    pkg.main = 'gallery/index.tsx';
    await writeFile(packagePath, JSON.stringify(pkg, null, 2) + '\n');
    const app = JSON.parse(originalApp);
    app.expo.plugins = (app.expo.plugins || []).filter(plugin => plugin !== 'expo-router' && plugin?.[0] !== 'expo-router');
    await writeFile(appPath, JSON.stringify(app, null, 2) + '\n');
    await run(process.execPath, [resolve(listener, 'scripts/build-fluid.mjs')], listener);
    await run(process.execPath, [resolve(listener, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', outDir], listener);
  } finally {
    await writeFile(packagePath, originalPackage);
    await writeFile(appPath, originalApp);
  }
  return outDir;
}
