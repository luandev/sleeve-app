// Isolated loopback-only Chromium check. Requires listener dependencies and SLEEVE_TEST_BROWSER.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
const executable=process.env.SLEEVE_TEST_BROWSER;
if(!executable)throw Error('Set SLEEVE_TEST_BROWSER to an installed Chromium executable.');
const root=resolve('.'),temporaryRoot=resolve(tmpdir()),temporary=await mkdtemp(join(temporaryRoot,'sleeve-playback-'));
const temporaryRelative=relative(temporaryRoot,temporary);
if(isAbsolute(temporaryRelative)||temporaryRelative.startsWith('..')||!temporaryRelative.startsWith('sleeve-playback-'))throw Error('Unexpected temporary profile path');
const require=createRequire(join(root,'apps/listener/package.json'));
const {build}=require('esbuild');
function wave(seconds){
 const rate=16000,n=rate*seconds,b=Buffer.alloc(44+n*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/rate*440*Math.PI*2)*5000),44+i*2);
 return b;
}
const audio=wave(20),audioFile=join(temporary,'synthetic.wav');await writeFile(audioFile,audio);
const bundle=await build({stdin:{contents:'import {WebQueue} from "./apps/listener/src/useTransport.web.ts"; globalThis.WebQueue=WebQueue;',resolveDir:root},bundle:true,write:false,format:'iife',platform:'browser'});
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/synthetic.wav'){
   res.setHeader('Content-Type','audio/wav');res.setHeader('Accept-Ranges','bytes');
   const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
   if(range){const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),audio.length-1):audio.length-1;res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+audio.length,'Content-Length':end-start+1});res.end(audio.subarray(start,end+1));}
   else{res.setHeader('Content-Length',audio.length);res.end(audio);}return;
  }
  if(url.pathname==='/queue.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
  if(url.pathname==='/queue.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Synthetic queue</title><script src="/queue.js"></script>');return;}
  if(url.pathname==='/api/sections'){res.setHeader('Content-Type','application/json');res.end('[]');return;}
  const path=resolve(root,'public','.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
  if(relative(resolve(root,'public'),path).startsWith('..'))throw Error('Outside fixture root');
  const type=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':'application/octet-stream';
  res.setHeader('Content-Type',type);res.end(await readFile(path));
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=spawn(executable,['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+temporary,'--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-default-browser-check','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
let browserError='',browserExited=false;
browser.stderr.on('data',chunk=>{browserError=(browserError+chunk.toString()).slice(-4000);});
browser.on('exit',()=>{browserExited=true;});
let socket,sequence=0,closing=false;const pending=new Map(),exceptions=[];
browser.on('error',error=>{for(const waiter of pending.values())waiter.reject(error);});
async function until(fn,label,timeout=15000){const deadline=Date.now()+timeout;while(Date.now()<deadline){try{const value=await fn();if(value)return value;}catch{}if(label==='Chromium startup'&&browserExited)throw Error('Chromium exited during startup: '+browserError);await delay(100);}throw Error('Timed out: '+label+(label==='Chromium startup'?': '+browserError:''));}
function send(method,params={}){return new Promise((resolve,reject)=>{const id=++sequence;const timeout=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},15000);pending.set(id,{resolve:value=>{clearTimeout(timeout);resolve(value);},reject:error=>{clearTimeout(timeout);reject(error);}});socket.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.text+': '+result.exceptionDetails.exception?.description);return result.result?.value;}
try{
 const port=await until(async()=>Number((await readFile(join(temporary,'DevToolsActivePort'),'utf8')).split('\n')[0]),'Chromium startup',30000);
 const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
 socket.addEventListener('close',()=>{for(const waiter of pending.values())waiter.reject(Error('CDP connection closed'));pending.clear();});
 socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id){const waiter=pending.get(m.id);pending.delete(m.id);if(m.error)waiter?.reject(Error(m.error.message));else waiter?.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);else if(m.method==='Fetch.requestPaused'&&!closing){void send(m.params.request.url.startsWith(origin+'/')?'Fetch.continueRequest':'Fetch.failRequest',{requestId:m.params.requestId,...(m.params.request.url.startsWith(origin+'/')?{}:{errorReason:'BlockedByClient'})}).catch(error=>{if(!closing&&!/Invalid [Ii]nterception[Ii]d/.test(error.message))exceptions.push('Fixture interception failed: '+error.message);});}});
 await send('Runtime.enable');await send('Page.enable');await send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
 await send('Page.navigate',{url:origin+'/'});
 await until(()=>evaluate('!!document.querySelector("#analysisMode")'),'reference initialization');
 const dom=await send('DOM.getDocument');const input=await send('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#file'});
 await send('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[audioFile]});
 await until(()=>evaluate('!document.querySelector("audio").paused && document.querySelector("audio").currentTime>0.3'),'reference Play');
 const before=await evaluate('document.querySelector("audio").currentTime');
 await evaluate('window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}))');
 await delay(1200);
 await evaluate('window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}))');
 const reference=await evaluate('({time:document.querySelector("audio").currentTime,volume:document.querySelector("audio").volume,playing:!document.querySelector("audio").paused})');
 assert.ok(reference.time>before+0.5,'media clock advances through preserved-page lifecycle events');assert.equal(reference.playing,true);assert.ok(reference.volume>0);
 await evaluate('document.querySelector("#play").click();window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}))');
 assert.equal(await evaluate('document.querySelector("audio").paused'),true);
 // Force optional analysis failure and verify a fresh Play remains audible.
 await evaluate('HTMLMediaElement.prototype.captureStream=undefined;document.querySelector("#play").click()');
 await until(()=>evaluate('document.querySelector("#analysisMode").textContent.includes("analysis unavailable")'),'unavailable analysis fallback');
 assert.equal(await evaluate('document.querySelector("audio").paused'),false);
 await send('Page.navigate',{url:origin+'/queue.html'});
 await until(()=>evaluate('typeof WebQueue!=="undefined"'),'queue fixture');
 await evaluate('globalThis.q=new WebQueue();q.start();clearInterval(q.timer);q.add("/synthetic.wav?first");q.add("/synthetic.wav?next");q.volume=0.6;q.play()');
 await until(()=>evaluate('q.playing && q.ahead.readyState>=3'),'buffered queue');
 await evaluate('q.next();window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}))');
 assert.deepEqual(await evaluate('({volume:q.media.volume,blend:q.blend,playing:q.playing})'),{volume:0.6,blend:null,playing:true});
 // A real ended event advances a hidden queue with polling disabled.
 await evaluate('q.clear();q.add("/synthetic.wav?first");q.add("/synthetic.wav?next");q.play()');
 await until(()=>evaluate('q.media.readyState>=3'),'queued media loaded');
 await evaluate('globalThis.active=q.media;q.media.currentTime=19.7');
 await until(()=>evaluate('q.currentIndex===1 && q.playing && q.media.currentTime>0.1'),'hidden media-event handoff');
 assert.equal(await evaluate('q.media===active && q.media.volume===0.6 && q.blend===null'),true);
 await evaluate('q.pause();window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}))');assert.equal(await evaluate('q.playing'),false);
 assert.deepEqual(exceptions,[],'no application runtime exceptions');
 console.log('PASS: synthetic reference playback, preserved-page lifecycle, pause intent, analysis failure, timer-free overlap settlement and real ended-event queue handoff.');
 console.log('Desktop Chromium only; this is not physical iPad/Android lock-screen evidence.');
}finally{
 closing=true;socket?.close();browser.kill();await new Promise(r=>server.close(r));
 await until(async()=>{await rm(temporary,{recursive:true,force:true});return true;},'temporary browser cleanup');
}
