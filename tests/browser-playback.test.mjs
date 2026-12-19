import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BrowserPlayback} from '../public/browser-playback.js';
class Media extends EventTarget {
 src='synthetic:audio'; volume=1; paused=true; ended=false; currentTime=4; duration=20;
 play(){this.paused=false;this.dispatchEvent(new Event('play'));this.dispatchEvent(new Event('playing'));return Promise.resolve();}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup(extra={}){
 const audio=new Media(),page=Object.assign(new EventTarget(),{hidden:false}),scope=new EventTarget(),statuses=[],actions={};
 const platform={audioSession:{type:'auto'},mediaSession:{setActionHandler:(a,h)=>actions[a]=h,setPositionState:()=>{}}};
 const player=new BrowserPlayback(audio,{page,scope,platform,getVolume:()=>0.6,onStatus:s=>statuses.push(s),actions:{pause:()=>audio.pause(),play:()=>audio.play()},...extra});
 return {audio,page,scope,platform,statuses,player,actions};
}
test('unsupported analysis never creates an audio context or blocks media playback',async()=>{
 const f=setup({createContext:()=>{throw Error('must not create');}});await f.audio.play();await flush();
 assert.equal(f.audio.paused,false);assert.equal(f.audio.volume,0.6);assert.match(f.statuses[0],/analysis unavailable/);
 assert.equal(f.platform.audioSession.type,'playback');f.player.dispose();
});
test('failed analysis leaves audible output and reports failure',async()=>{
 const f=setup({createContext:()=>{throw Error('synthetic analysis failure');}});f.audio.captureStream=()=>({getAudioTracks:()=>[{}]});
 await f.audio.play();await flush();assert.equal(f.audio.paused,false);assert.equal(f.audio.volume,0.6);assert.match(f.statuses[0],/synthetic analysis failure/);f.player.dispose();
});
test('page hiding and restoration preserve media without calling play again',async()=>{
 const f=setup();await f.audio.play();f.audio.volume=0;
 f.page.hidden=true;f.page.dispatchEvent(new Event('visibilitychange'));
 assert.equal(f.audio.volume,0.6);assert.equal(f.audio.paused,false);
 f.audio.pause();f.page.hidden=false;f.page.dispatchEvent(new Event('visibilitychange'));
 f.scope.dispatchEvent(new Event('pageshow'));assert.equal(f.audio.paused,true);assert.equal(f.platform.mediaSession.playbackState,'paused');f.player.dispose();
});
test('page-cache lifecycle restores volume and retains the playable source',async()=>{
 const f=setup();await f.audio.play();f.audio.volume=0;f.scope.dispatchEvent(new Event('pagehide'));
 assert.equal(f.player.hidden,true);assert.equal(f.audio.volume,0.6);assert.equal(f.audio.src,'synthetic:audio');
 f.scope.dispatchEvent(new Event('pageshow'));assert.equal(f.player.hidden,false);assert.equal(f.audio.paused,false);f.player.dispose();
});
test('a pending analysis resume cannot attach after hiding',async()=>{
 let resume,created=0,closed=0;
 const f=setup({createContext:()=>({resume:()=>new Promise(resolve=>resume=resolve),close:async()=>{closed++;},createMediaStreamSource:()=>{created++;}})});
 f.audio.captureStream=()=>({getAudioTracks:()=>[{}]});await f.audio.play();
 f.page.hidden=true;f.page.dispatchEvent(new Event('visibilitychange'));resume();await flush();
 assert.equal(created,0);assert.equal(closed,1);assert.equal(f.audio.paused,false);f.player.dispose();
});
test('media actions reflect pause intent and disposal removes owned handlers',async()=>{
 const f=setup();await f.actions.play();f.actions.pause();f.scope.dispatchEvent(new Event('pageshow'));
 assert.equal(f.audio.paused,true);f.player.dispose();assert.equal(f.actions.play,null);assert.equal(f.actions.pause,null);
});

test('analysis startup rejection disposes its branch and leaves media playing',async()=>{
 let disposed=0,closed=0;
 const f=setup({createContext:()=>({resume:async()=>{},close:async()=>{closed++;},createMediaStreamSource:()=>({disconnect(){}})}),createAnalysis:()=>({start:async()=>{throw Error('synthetic worklet failure');},dispose:()=>{disposed++;}})});
 f.audio.captureStream=()=>({getAudioTracks:()=>[{}]});await f.audio.play();await flush();
 assert.ok(disposed>0);assert.equal(closed,1);assert.equal(f.audio.paused,false);assert.match(f.statuses[0],/synthetic worklet failure/);f.player.dispose();
});
