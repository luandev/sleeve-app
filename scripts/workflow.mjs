import { readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const types = ['added', 'changed', 'deprecated', 'removed', 'fixed', 'security'];
export function validateRecord(record, readDocument) {
  if (!record || !types.includes(record.type)) throw new Error('Unknown change type');
  if (typeof record.summary !== 'string' || !record.summary.trim() || /[\r\n]/.test(record.summary)) throw new Error('Summary must be one nonempty line');
  if (typeof record.diagram !== 'string' || !/^(docs\/.+|plan)\.md$/.test(record.diagram) || record.diagram.split('/').includes('..')) throw new Error('Diagram must be a repository Markdown path');
  const doc = readDocument(record.diagram);
  if (!/```mermaid\s*\r?\n[\s\S]+?\r?\n```/.test(doc)) throw new Error(`Missing Mermaid diagram in ${record.diagram}`);
  return record;
}
export function featureNeedsRecord(title, files) {
  return /^feat(?:\([^\r\n)]+\))?!?:/.test(title) || files.some(f => /^(apps\/listener\/src\/|public\/|server\.mjs$|trail\/)/.test(f));
}
export function assertFeatureRecord(title, files, addedRecords) {
  if (featureNeedsRecord(title, files) && !addedRecords.some(f => /^\.changes\/[^/]+\.json$/.test(f))) throw new Error('Feature/runtime changes require a new .changes JSON record linking the owning diagram');
}
export function releaseNotes(records) {
  return '# Release draft\n\n' + types.map(type => {
    const matching = records.filter(r => r.type === type).sort((a,b) => a.summary.localeCompare(b.summary, 'en'));
    return matching.length ? `## ${type[0].toUpperCase() + type.slice(1)}\n\n` + matching.map(r => `- ${r.summary} ([documentation](${r.diagram}))`).join('\n') + '\n' : '';
  }).filter(Boolean).join('\n');
}
export function run(root, { base, title = '', notes = false } = {}) {
  const directory = resolve(root, '.changes');
  const records = readdirSync(directory).filter(n => n.endsWith('.json')).sort().map(n => {
    return validateRecord(JSON.parse(readFileSync(resolve(directory,n),'utf8')), path => {
      const target = resolve(root,path), rel = relative(root,target);
      if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Diagram outside repository');
      return readFileSync(target,'utf8');
    });
  });
  if (base) {
    if (!/^[a-f0-9]{40}$/i.test(base)) throw new Error('Base must be a full commit SHA');
    const diff = args => execFileSync('git', ['diff', ...args, `${base}...HEAD`, '--'], {cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
    assertFeatureRecord(title, diff(['--name-only']), diff(['--name-only','--diff-filter=A']));
  }
  return notes ? releaseNotes(records) : `Validated ${records.length} change records and their diagrams.`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { console.log(run(process.cwd(), {base:process.env.PR_BASE_SHA, title:process.env.PR_TITLE, notes:process.argv.includes('--notes')})); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
