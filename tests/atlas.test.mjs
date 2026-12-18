import {test} from 'node:test';
import assert from 'node:assert/strict';
import {genreGroups,projectPoint} from '../public/genre-atlas.js';
import {factory} from '../public/mapping.js';
test('genre grouping merges case variants and includes untagged music',()=>{const groups=genreGroups([{id:'1',genres:['Metal']},{id:'2',genres:['metal','Rock']},{id:'3',genres:[]}]);assert.equal(groups.find(g=>g.key==='metal').albums.length,2);assert.equal(groups.find(g=>g.key==='unsorted').albums.length,1);});
test('3D projection stays finite across phone, tablet and TV sizes',()=>{for(const [w,h] of [[390,320],[1024,500],[1920,720]])for(const yaw of [0,1,3]){const p=projectPoint({x:.6,y:.3,z:.7},yaw,.5,1,w,h);assert.ok([p.x,p.y,p.z,p.scale].every(Number.isFinite));assert.ok(p.scale>0);}});
test('approved A settings are fresh-client defaults',()=>{const a=factory();assert.equal(a.intensity,.87);assert.equal(a.smoothing,.06);assert.equal(a.gain,1.2);assert.equal(a.accent,true);assert.equal(a.routes.length,5);const b=factory();a.routes[0].max=10;assert.equal(b.routes[0].max,60);});
