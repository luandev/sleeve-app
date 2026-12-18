import {readdir,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
async function files(path){const entries=await readdir(path,{withFileTypes:true});const result=[];for(const e of entries){if(['.git','node_modules','vendor','private','dist','.expo'].includes(e.name))continue;const p=join(path,e.name);if(e.isDirectory())result.push(...await files(p));else if(/\.(m?js)$/.test(p))result.push(p);}return result;}
for(const file of await files('.')){const result=spawnSync(process.execPath,['--check',file],{stdio:'inherit'});if(result.status)process.exit(result.status);}
const manifest=JSON.parse(await readFile('public/vendor/manifest.json','utf8'));
for(const [file,expected] of Object.entries(manifest.files)){const actual=createHash('sha256').update(await readFile(join('public/vendor',file))).digest('hex');if(actual!==expected)throw Error('Vendored engine integrity mismatch: '+file);}
console.log('Syntax and vendored engine integrity checked.');
