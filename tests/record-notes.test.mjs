import test from 'node:test';
import assert from 'node:assert/strict';
import {recordNotes,listeningNotes} from '../public/record-notes.js';
import {loadContextStore} from '../context/store.mjs';
const store=await loadContextStore();
const album={id:'123',artist:' Alestorm ',title:'back through time',year:2011};
const get=async path=>path.endsWith('/albums')?store.index():store.album(path.split('/').pop());
test('local duration uses the current track list and omits incomplete totals',()=>{
  assert.deepEqual(listeningNotes([{duration:60000,title:'A'},{duration:70000,title:'B'}]),['2 tracks · 2:10 total','Longest track · B · 1:10']);
  assert.deepEqual(listeningNotes([{duration:0},{duration:20000}]),['2 tracks']);
});
test('exact album suggestion includes sourced credits only',async()=>{
  const rows=await recordNotes(album,get);
  assert.deepEqual(rows.map(c=>c.value),['Lasse Lammert']);
  assert.ok(rows[0].links[0].url.startsWith('https://'));
  for(const patch of [{artist:'Someone else'},{year:undefined},{year:2012},{title:'Back Through Time (Live)'}])
    assert.deepEqual(await recordNotes({...album,...patch},get),[]);
});
test('ambiguous index, stale details and provider failure do not invent credits',async()=>{
  assert.deepEqual(await recordNotes(album,async()=>({...store.index(),items:[...store.index().items,...store.index().items]})),[]);
  assert.deepEqual(await recordNotes(album,async path=>path.endsWith('/albums')?store.index():store.album('blackstar-2016')),[]);
  await assert.rejects(recordNotes(album,async()=>{throw Error('offline')}),/offline/);
});
