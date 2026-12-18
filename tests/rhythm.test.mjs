import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TempoTracker,rhythmResponse} from '../public/rhythm.js';
test('steady onsets converge around 120 BPM and stale confidence expires',()=>{const t=new TempoTracker();for(let i=0;i<25;i++)t.onset(i*.5);assert.ok(Math.abs(t.bpm-120)<3);assert.ok(t.read(12).confidence>.35);assert.equal(t.read(22).confidence,0);t.reset();assert.equal(t.bpm,0);});
test('tempo needs evidence; isolated attacks do not create a BPM claim',()=>{const t=new TempoTracker();t.onset(1);t.onset(3);assert.equal(t.read(3).bpm,0);});
test('genre, reliable tempo, energy and beats increase bounded motion',()=>{const calm=rhythmResponse({profile:'ambient',bpm:80,confidence:.9,energy:.1,onset:0,amount:1});const loud=rhythmResponse({profile:'metal',bpm:170,confidence:.9,energy:.9,onset:1,amount:1});assert.ok(loud.chaos>calm.chaos);assert.ok(loud.windBoost>calm.windBoost);assert.ok(loud.chaos<=1);assert.equal(rhythmResponse({amount:0}).windBoost,0);const a=rhythmResponse({bpm:75,confidence:.1});const b=rhythmResponse({bpm:175,confidence:.1});assert.equal(a.chaos,b.chaos);});
