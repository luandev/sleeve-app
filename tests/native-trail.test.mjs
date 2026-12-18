import {test} from 'node:test';
import assert from 'node:assert/strict';
import {albumPicks,successorBoundary} from '../apps/listener/src/trail.mjs';
test('successor replacement preserves every remaining track of the current record',()=>{
 const entries=['a','a','a','b','b'].map(id=>({album:{id}}));
 assert.equal(successorBoundary(entries,1),3);
 assert.equal(successorBoundary(entries,3),-1);
 assert.equal(successorBoundary(entries,50),-1);
});
test('album recommendations exclude queued/history records and prioritize grounded connections',()=>{
 const current={id:'a',artist:'Artist',genres:['Metal']};
 const albums=[current,{id:'b',artist:'Other'},{id:'c',artist:'Artist'},{id:'d',artist:'Metal artist',genres:['Metal']},{id:'e',artist:'Fifth'},{id:'f',artist:'Sixth'}];
 const picks=albumPicks(albums,[{album:current},{album:albums[1]}],current);
 assert.equal(picks[0].album.id,'d');
 assert.deepEqual(new Set(picks.map(p=>p.album.id)),new Set(['d','e','f']));
 assert.deepEqual(picks.map(p=>p.score),[3,0,0]);
});
test('same-artist suggestions are excluded regardless of casing or spacing',()=>{assert.deepEqual(albumPicks([{id:'b',artist:'  ARTIST '},{id:'c',artist:'Other'}],[],{id:'a',artist:'Artist'}).map(p=>p.album.id),['c']);});

test('three picks are artist-diverse and exclude the queued successor artist',()=>{const albums=[{id:'a',artist:'New'},{id:'b',artist:'New'},{id:'c',artist:'Other'},{id:'d',artist:'Third'},{id:'e',artist:'Queued'}];const picks=albumPicks(albums,[{album:{id:'q',artist:'Queued'}}],{id:'now',artist:'Current'});assert.equal(picks.length,3);assert.equal(new Set(picks.map(p=>p.album.artist)).size,3);assert.ok(picks.every(p=>p.album.artist!=='Queued'));});
