import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterAlbums,facets} from '../apps/listener/src/catalog.mjs';
const albums=[{id:'1',title:'Early',artist:'A',genres:['Metal'],moods:['Dark'],year:1993,bpm:120,thumb:'cover'},{id:'2',title:'Late',artist:'B',genres:['Ambient'],moods:['Calm'],year:2004},{id:'3',title:'Lost',artist:'C',genres:['Metal'],moods:[],bpm:129}];
const filters={query:'',genre:'',mood:'',decade:'',smart:'',sort:'artist'};
test('pre-epoch and epoch releases remain dated records, ahead of unknown dates',()=>{const records=[{id:'unknown',title:'Unknown'},{id:'epoch',title:'Epoch',year:1970,releaseDate:'1970-01-01'},{id:'older',title:'Older',year:1950}];assert.deepEqual(filterAlbums(records,{...filters,sort:'oldest'}).map(a=>a.id),['older','epoch','unknown']);assert.deepEqual(filterAlbums(records,{...filters,sort:'newest'}).map(a=>a.id),['epoch','older','unknown']);});
test('release sorting respects day precision when the library provides it',()=>{const records=[{id:'a',title:'A',year:2000,releaseDate:'2000-12-01'},{id:'b',title:'B',year:2000,releaseDate:'2000-02-01'}];assert.deepEqual(filterAlbums(records,{...filters,sort:'oldest'}).map(a=>a.id),['b','a']);});
test('combined genre, mood and decade filters match actual tags and dates',()=>{assert.deepEqual(filterAlbums(albums,{...filters,genre:'Metal',mood:'Dark',decade:'1990'}).map(a=>a.id),['1']);assert.deepEqual(facets(albums,'moods'),['Calm','Dark']);assert.deepEqual(filterAlbums(albums,{...filters,decade:'unknown'}).map(a=>a.id),['3']);});
test('unknown release years stay last in either date ordering',()=>{assert.deepEqual(filterAlbums(albums,{...filters,sort:'newest'}).map(a=>a.id),['2','1','3']);assert.deepEqual(filterAlbums(albums,{...filters,sort:'oldest'}).map(a=>a.id),['1','2','3']);});
test('equal titles keep a stable id order',()=>{const records=[{id:'b',title:'Amber Ledger',artist:'Copper Ensemble'},{id:'a',title:'Amber Ledger',artist:'Copper Ensemble'}];assert.deepEqual(filterAlbums(records,{...filters,sort:'title'}).map(a=>a.id),['a','b']);});
test('smart filters use listening history and known tempo instead of invented values',()=>{assert.deepEqual(filterAlbums(albums,{...filters,smart:'unplayed'},albums[0],['1']).map(a=>a.id),['2','3']);assert.deepEqual(filterAlbums(albums,{...filters,smart:'tempo'},albums[0]).map(a=>a.id),['1','3']);assert.equal(filterAlbums(albums,{...filters,smart:'tempo'},albums[1]).length,0);});

// Grouping preserves album identity and caller order across artist spelling variations.
test('artist grouping normalizes names without collapsing editions or unknown artists', async () => {
  const {groupAlbumsByArtist} = await import('../apps/listener/src/catalog.mjs');
  const albums = [
    {id:'1',artist:'  ACDC ',title:'Live',genres:['Rock']},
    {id:'2',artist:'acdc',title:'Live',genres:['Metal']},
    {id:'3',artist:'',title:'Unknown'},
    {id:'4',title:'Another unknown'},
  ];
  const before = JSON.stringify(albums);
  const groups = groupAlbumsByArtist([...albums,albums[0]]);
  assert.equal(groups.length,3);
  assert.deepEqual(groups[0].albums.map(a=>a.id),['1','2']);
  assert.deepEqual(groups[0].genres,['Rock','Metal']);
  assert.equal(JSON.stringify(albums),before);
});
