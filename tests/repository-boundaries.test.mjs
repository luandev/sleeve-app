import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
test('tracked source and docs do not embed private deployment endpoints or personal home paths', { skip: !existsSync(resolve(root, '.git')) && 'Source-checkout inventory is checked before container builds' }, () => {
 const files = execFileSync('git', ['ls-files','-z'], {cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
 const endpoint = /https?:\/\/(?:192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(?=[:/\s"'])/i;
 const personalPath = /(?:[A-Z]:[\\/]Users[\\/][^\s/\\]+|\/home\/[^\s/]+|\/opt\/[a-z0-9_-]+\/)/i;
 const privateAddress = /\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b/;
 const privateName = /\.(?:home\.arpa|ts\.net)\b/i;
 const credential = /(?:ghp|github_pat)_[a-zA-Z0-9_]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/;
 const violations=[];
 for (const file of files) {
  if (!/\.(?:md|json|ya?ml|m?js|tsx?|py|ps1|example)$/.test(file) || file.startsWith('public/vendor/') || !existsSync(resolve(root,file))) continue;
  const text=readFileSync(resolve(root,file),'utf8');
  if(endpoint.test(text)||personalPath.test(text)||privateAddress.test(text)||privateName.test(text)||credential.test(text))violations.push(file);
 }
 assert.deepEqual(violations,[], 'Keep installation topology and home paths outside the repository');
});
