import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractPalette,genreProfile,makeLook,interpolateLook,fallbackPalette} from '../public/album-look.js';
test('cover palette preserves four distinct artwork colours and ignores transparent pixels',()=>{
 const pixels=new Uint8ClampedArray([220,15,30,255,220,15,30,255,30,40,210,255,30,40,210,255,170,80,210,255,230,190,40,255,0,255,0,0]);
 const palette=extractPalette(pixels);assert.equal(palette.length,4);assert.ok(palette.includes('#dc0f1e'));assert.ok(palette.includes('#1e28d2'));assert.ok(!palette.includes('#00ff00'));
});
test('monochrome and missing artwork do not invent a rainbow',()=>{assert.deepEqual(extractPalette(new Uint8ClampedArray()),fallbackPalette);for(const c of extractPalette(new Uint8ClampedArray([90,90,90,255]))){assert.equal(c.slice(1,3),c.slice(3,5));assert.equal(c.slice(3,5),c.slice(5,7));}});
test('small saturated yellow accent outranks large areas of brown and shadow',()=>{
 const pixels=[];for(const [n,c] of [[600,[24,18,15]],[200,[130,125,120]],[170,[115,70,45]],[30,[245,205,20]]])for(let i=0;i<n;i++)pixels.push(...c,255);
 const palette=extractPalette(new Uint8ClampedArray(pixels));assert.equal(palette[0],'#f5cd14');
});
test('single-pixel saturated noise does not become a leading pigment',()=>{
 const pixels=[];for(let i=0;i<1000;i++)pixels.push(95,90,85,255);pixels.push(255,0,255,255);
 assert.notEqual(extractPalette(new Uint8ClampedArray(pixels))[0],'#ff00ff');
});
test('specific genre wins over broad rock, mixed genres blend, unknown genre uses balanced ink',()=>{assert.equal(genreProfile(['Rock','Power Metal']).key,'metal');assert.ok(genreProfile(['Jazz','Electronic']).name.includes('+'));assert.equal(genreProfile(['Unclassified']).key,'neutral');assert.ok(genreProfile(['Metal']).metallic>genreProfile(['Folk']).metallic);});
test('album look keeps emitter references valid and transitions to exact target',()=>{const base={backgroundColor:'#10221e',materials:[{id:'one',color:'#112233',colorB:'#223344',viscosity:.5,roughness:.5,metallic:0,sheen:0,glow:0}],emitters:[{id:'emit',materialId:'one'}]};const look=makeLook(base,['#dc0f1e','#1e28d2','#aa50d2','#e6be28'],['Metal']);assert.equal(look.materials.length,4);assert.ok(look.emitters.every(e=>look.materials.some(m=>m.id===e.materialId)));assert.equal(new Set(look.materials.map(m=>m.id)).size,4);assert.deepEqual(interpolateLook(base,look,1).materials,look.materials);});
