import {test} from 'node:test';
import assert from 'node:assert/strict';
import {factory,validate,mapSignals,spectralFeatures} from '../public/mapping.js';
test('presets reject unsupported targets, duplicates and unsafe ranges',()=>{
 const p=factory();assert.deepEqual(validate(p),p);
 for(const patch of [{target:'simResolution'},{max:99999},{min:NaN},{source:'unknown'}]){const bad=structuredClone(p);Object.assign(bad.routes[0],patch);assert.throws(()=>validate(bad));}
 const duplicate=structuredClone(p);duplicate.routes.push({...duplicate.routes[0]});assert.throws(()=>validate(duplicate));
});
test('quiet, saturation and disabled routing have predictable results',()=>{
 const p=factory();p.intensity=1;const base={windStrength:.4};
 assert.equal(mapSignals(p,{bass:0},base).windStrength,5);
 assert.equal(mapSignals(p,{bass:5},base).windStrength,60);
 p.routes[0].enabled=false;assert.equal(mapSignals(p,{bass:1},base).windStrength,.4);
 p.routes[0]={source:'bass',target:'windStrength',min:60,max:5,enabled:true};assert.doesNotThrow(()=>validate(p));assert.equal(mapSignals(p,{bass:1},base).windStrength,5);
});
test('silence stays silent and low-frequency energy stays in the bass band',()=>{
 const db=new Float32Array(1024).fill(-Infinity),wave=new Float32Array(2048),previous=new Float32Array(1024);
 const silent=spectralFeatures(db,wave,previous,48000,2048);assert.equal(silent.rms,0);assert.equal(silent.bass,0);assert.equal(silent.brightness,0);assert.equal(silent.flux,0);
 for(let i=2;i<10;i++)db[i]=-20;
 const low=spectralFeatures(db,wave,previous,48000,2048);assert.ok(low.bass>.5);assert.equal(low.treble,0);assert.ok(low.flux>0);
 const held=spectralFeatures(db,wave,previous,48000,2048);assert.equal(held.flux,0);
});
