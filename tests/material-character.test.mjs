import {test} from 'node:test';
import assert from 'node:assert/strict';
import {materialPalette,expressiveLook} from '../public/material-character.js';
import {rgb} from '../public/album-look.js';
const palette=['#c7a321','#924623','#777777','#20394e'];
const base={backgroundColor:'#112233',materials:[{id:'one',color:'#112233',colorB:'#112233'}],emitters:[]};
const saturation=color=>{const c=rgb(color),max=Math.max(...c),min=Math.min(...c);return max?1-min/max:0;};
test('metal is oily and shiny while acoustic and ambient are softer',()=>{const metal=expressiveLook(base,palette,['Metal'],.8),folk=expressiveLook(base,palette,['Acoustic'],.2);assert.ok(metal.materials[0].roughness<folk.materials[0].roughness);assert.ok(metal.materials[0].sheen>folk.materials[0].sheen);assert.ok(metal.materials[0].metallic>folk.materials[0].metallic);assert.ok(metal.motion.composerFine>folk.motion.composerFine);assert.ok(saturation(metal.materials[0].color)>saturation(folk.materials[0].color));});
test('acoustic colours become lighter; monochrome never gets an invented hue',()=>{const pastel=materialPalette(palette,'acoustic',.1);assert.ok(rgb(pastel[0]).reduce((a,b)=>a+b)>rgb(palette[0]).reduce((a,b)=>a+b));const grey=materialPalette(['#555555'],'metal',1)[0];assert.equal(grey.slice(1,3),grey.slice(3,5));assert.equal(grey.slice(3,5),grey.slice(5,7));});
