import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRecord, assertFeatureRecord, releaseNotes } from '../scripts/workflow.mjs';
const good = {type:'added',summary:'Artist cards expand on focus.',diagram:'docs/features/artist-cards.md'};
const doc = '```mermaid\nflowchart LR\n A-->B\n```'.replaceAll('\\n','\n');
test('records require maintained diagrams and reject traversal or absent Mermaid', () => {
  assert.equal(validateRecord(good, () => doc), good);
  assert.throws(() => validateRecord({...good,diagram:'docs/../private.md'}, () => doc));
  assert.throws(() => validateRecord(good, () => '# Plain text'));
  assert.throws(() => validateRecord({...good,type:'random'}, () => doc));
});
test('feature and runtime diffs cannot pass with only an old or modified record', () => {
  assert.throws(() => assertFeatureRecord('feat: cards',['docs/features/cards.md'],[]));
  assert.throws(() => assertFeatureRecord('fix: audio',['server.mjs'],[]));
  assert.doesNotThrow(() => assertFeatureRecord('feat: cards',[],['.changes/cards.json']));
  assert.doesNotThrow(() => assertFeatureRecord('docs: typo',['docs/expo.md'],[]));
});
test('release drafts group and sort records without modifying inputs', () => {
  const records = [good,{...good,type:'fixed',summary:'Audio resumes.'}];
  const before = JSON.stringify(records);
  assert.match(releaseNotes(records),/## Added[\s\S]*## Fixed/);
  assert.equal(releaseNotes(records),releaseNotes([...records].reverse()));
  assert.equal(JSON.stringify(records),before);
});
