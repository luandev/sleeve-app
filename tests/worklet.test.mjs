import {test} from 'node:test';
import assert from 'node:assert/strict';
let Processor;const messages=[];
globalThis.sampleRate=48000;globalThis.currentFrame=0;
globalThis.AudioWorkletProcessor=class {constructor(){this.port={onmessage:null,postMessage:data=>messages.push(data)};}};
globalThis.registerProcessor=(name,ctor)=>{assert.equal(name,'sleeve-analysis');Processor=ctor;};
await import('../public/analysis-worklet.js');
test('worklet accepts variable block sizes, preserves its side-branch samples and timestamps by audio frames',()=>{
 const processor=new Processor();for(let block=0;block<24;block++){const size=block%2?256:128,l=Float32Array.from({length:size},(_,i)=>.2*Math.sin((currentFrame+i)*.2)),r=Float32Array.from(l,x=>-x),output=[new Float32Array(size),new Float32Array(size)];assert.equal(processor.process([[l,r]],[output]),true);assert.deepEqual(output[0],l);assert.deepEqual(output[1],r);globalThis.currentFrame+=size;}
 assert.ok(messages.length>0);assert.ok(messages.every(m=>m.time>0&&m.time<=currentFrame/sampleRate));
 const count=messages.length;processor.port.onmessage({data:{type:'reset',generation:7}});for(let block=0;block<30;block++){const input=new Float32Array(128);processor.process([[input,input]],[[new Float32Array(128),new Float32Array(128)]]);globalThis.currentFrame+=128;}
 assert.ok(messages.length>count);assert.ok(messages.slice(count).every(m=>m.generation===7&&m.sequence===0&&m.signals.rms===0));
});
