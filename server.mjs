import {loadContextStore,contextResponse} from './context/store.mjs';
import {openEvidenceStoreSafe} from './context/evidence-store.mjs';
import {createLibraryStore,clampPageSize,normalizeQuery} from './context/library-pages.mjs';
import {createProviderLayer} from './context/metadata-provider.mjs';
import {createCardStatusStore, SCHEMA_VERSION as CARD_STATUS_VERSION} from './context/card-status.mjs';
import {attachIdleTimeout,createStreamDelivery} from './stream-delivery.mjs';
import http from 'node:http';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {Readable} from 'node:stream';
const root=dirname(fileURLToPath(import.meta.url));
const webRoot=process.env.SLEEVE_WEB_ROOT||join(root,'public');
let config={};
try { config=JSON.parse(await readFile(process.env.SLEEVE_CONFIG||join(root,'private/config.json'),'utf8')); } catch {}
const plex=(process.env.PLEX_URL||config.url||'http://127.0.0.1:32400').replace(/\/$/,'');
const token=process.env.PLEX_TOKEN||config.token||'';
const envMs=(name,fallback)=>{const value=Number(process.env[name]);return Number.isFinite(value)&&value>0?value:fallback;};
export const streamDelivery=createStreamDelivery({headerTimeoutMs:envMs('SLEEVE_HEADER_TIMEOUT_MS',15000),bodyIdleMs:envMs('SLEEVE_BODY_IDLE_MS',15000),artworkWaitMs:envMs('SLEEVE_ARTWORK_WAIT_MS',250)});
let streamGeneration=0;
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
async function upstream(path,headers={},options={}) {
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),options.timeoutMs??15000);
  const onAbort=()=>controller.abort();
  if(options.signal){if(options.signal.aborted)controller.abort();else options.signal.addEventListener('abort',onAbort,{once:true});}
  try{return await fetch(plex+path,{headers:{Accept:'application/json','X-Plex-Token':token,...headers},redirect:'error',signal:controller.signal});}finally{clearTimeout(timeout);options.signal?.removeEventListener('abort',onAbort);}
}
async function json(path,options) {const r=await upstream(path,{},options);if(!r.ok)throw Error('Library request failed ('+r.status+')');return (await r.json()).MediaContainer||{};}
const valid=id=>/^\d+$/.test(id||'');
const tags=(x,key)=>(x[key]||[]).map(t=>t.tag).filter(t=>typeof t==='string');
const clean=x=>({id:x.ratingKey,title:x.title,artist:x.grandparentTitle||x.parentTitle||'',album:x.parentTitle||'',year:x.year,releaseDate:/^\d{4}-\d{2}-\d{2}$/.test(x.originallyAvailableAt||'')?x.originallyAvailableAt:undefined,duration:x.duration,index:x.index,disc:x.parentIndex||1,thumb:x.thumb||x.parentThumb||x.grandparentThumb,genres:tags(x,'Genre'),moods:tags(x,'Mood'),styles:tags(x,'Style'),bpm:Number(x.bpm||x.tempo)||undefined});
const genreCache=new Map();
const contextStore=await loadContextStore(process.env.SLEEVE_FACTS_FILE);
const libraryStore=createLibraryStore();
const providers=createProviderLayer({allowLive:process.env.SLEEVE_PROVIDER_LOOKUP==='enabled',optOut:process.env.SLEEVE_PROVIDER_OPTOUT==='1'});
const cardStatus=createCardStatusStore();
export {cardStatus};
const host=process.env.HOST||'127.0.0.1';
const allowedHosts=new Set(['127.0.0.1','localhost','[::1]',...(process.env.ALLOWED_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)]);
const dataDir=process.env.DATA_DIR;
if(dataDir){try{const entries=JSON.parse(await readFile(join(dataDir,'look-cache.json'),'utf8'));if(Array.isArray(entries))for(const [key,value] of entries.slice(-100))if(/^\d+$/.test(key)&&value&&typeof value.time==='number')genreCache.set(key,value);}catch{}}
export const evidenceStore=dataDir?openEvidenceStoreSafe(join(dataDir,'evidence.sqlite')):{available:false,reason:'no-data-dir'};
let cacheWrite;
function persistCache(){if(!dataDir)return;clearTimeout(cacheWrite);cacheWrite=setTimeout(async()=>{try{await mkdir(dataDir,{recursive:true});const file=join(dataDir,'look-cache.json');await writeFile(file+'.tmp',JSON.stringify([...genreCache]));await rename(file+'.tmp',file);}catch{}},1000);cacheWrite.unref();}

export const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  const ancestors=url.pathname==='/atmosphere.html'?"'self'":"'none'";
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors "+ancestors);
  if(!req.headers.host||!allowedHosts.has(req.headers.host.replace(/:\d+$/,'').toLowerCase()))return send(res,403,{error:'Host not allowed'});
  if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'Read-only service'});
  try {
    const context=contextResponse(contextStore,url.pathname,url.searchParams);
    if(context){res.writeHead(context.status,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(req.method==='HEAD'?undefined:JSON.stringify(context.data));}
    if(url.pathname==='/api/health')return send(res,200,{status:'ok',version:'0.2.0-poc.2',configured:!!token,engine:'fluid-wallpaper',playback:'browser'});
    if(url.pathname==='/api/ready'){if(!token)return send(res,503,{ready:false});await json('/library/sections');return send(res,200,{ready:true});}
    if(url.pathname==='/api/sections') {
      if(!token)return send(res,503,{error:'Plex credentials not configured. You can still open a local audio file.'});
      const data=await json('/library/sections');
      return send(res,200,(data.Directory||[]).filter(x=>x.type==='artist').map(x=>({id:x.key,title:x.title})));
    }
    if(url.pathname==='/api/albums') {
      const id=url.searchParams.get('section');if(!valid(id))return send(res,400,{error:'Invalid music section'});
      const offset=Number(url.searchParams.get('start'));const start=Number.isFinite(offset)?Math.max(0,Math.min(1000000,Math.floor(offset))):0;
      const q=normalizeQuery(url.searchParams.get('q')||'');
      const cursor=url.searchParams.get('cursor');
      const pageSize=clampPageSize(url.searchParams.get('size')||36);
      const refresh=url.searchParams.get('refresh')==='1';
      const abort=new AbortController();
      const onClose=()=>{if(!res.writableEnded)abort.abort();};
      req.on('close',onClose);
      try{
        const page=await libraryStore.page({
          section:id,query:q,cursor,start,pageSize,signal:abort.signal,refresh,
          fetchPage:async(plexStart,size,signal)=>{
            const p=new URLSearchParams({type:'9',sort:'artist.titleSort:asc,album.titleSort:asc','X-Plex-Container-Start':String(plexStart),'X-Plex-Container-Size':String(size)});
            if(q)p.set('title',q);
            const data=await json('/library/sections/'+id+'/all?'+p,{signal});
            return {items:(data.Metadata||[]).map(clean),total:data.totalSize||data.size||0};
          }
        });
        if(page.cancelled||abort.signal.aborted){if(!res.writableEnded&&!res.destroyed)return send(res,499,{error:'Library query cancelled'});return;}
        if(page.restartRequired)return send(res,409,{error:'Library cursor expired',restartRequired:true,items:[],total:page.total,nextCursor:null,snapshot:null,generation:page.generation});
        return send(res,200,{items:page.items,total:page.total,pageSize:page.pageSize,loaded:page.loaded,partial:page.partial,nextCursor:page.nextCursor,snapshot:page.snapshot,restartRequired:false,generation:page.generation});
      }catch(error){if(abort.signal.aborted){if(!res.writableEnded&&!res.destroyed)return send(res,499,{error:'Library query cancelled'});return;}throw error;}
      finally{req.off('close',onClose);}
    }
    const look=url.pathname.match(/^\/api\/albums\/(\d+)\/look$/);
    if(look){
      const id=look[1],cached=genreCache.get(id);if(cached&&Date.now()-cached.time<300000)return send(res,200,cached.data);
      const data=await json('/library/metadata/'+id);const album=data.Metadata?.[0];
      if(album?.type!=='album')return send(res,404,{error:'Album unavailable'});
      let genres=(album.Genre||[]).map(x=>x.tag).filter(x=>typeof x==='string');let source=genres.length?'album':'none';
      if(!genres.length&&valid(album.parentRatingKey)){const parent=await json('/library/metadata/'+album.parentRatingKey);genres=(parent.Metadata?.[0]?.Genre||[]).map(x=>x.tag).filter(x=>typeof x==='string');if(genres.length)source='artist';}
      const result={genres:[...new Set(genres)].slice(0,20),moods:tags(album,'Mood').slice(0,20),styles:tags(album,'Style').slice(0,20),source};if(genreCache.size>=100)genreCache.delete(genreCache.keys().next().value);genreCache.set(id,{time:Date.now(),data:result});persistCache();return send(res,200,result);
    }
    const tracks=url.pathname.match(/^\/api\/albums\/(\d+)\/tracks$/);
    if(tracks){const data=await json('/library/metadata/'+tracks[1]+'/children');return send(res,200,(data.Metadata||[]).filter(x=>x.type==='track').sort((a,b)=>(a.parentIndex||1)-(b.parentIndex||1)||a.index-b.index).map(clean));}
    const stream=url.pathname.match(/^\/api\/stream\/(\d+)$/);
    if(stream){
      if(req.headers.range&&!/^bytes=\d*-\d*$/.test(req.headers.range))return send(res,400,{error:'Invalid byte range'});
      const reader=streamDelivery.acquire('audio');
      const stop=()=>{reader.abort('cancelled');};
      res.on('close',stop);
      try{
        const generation=++streamGeneration;const monoMs=Math.round(Number(process.hrtime.bigint()/1000000n));
        const data=await json('/library/metadata/'+stream[1],{signal:reader.controller.signal,timeoutMs:streamDelivery.headerTimeoutMs});const track=data.Metadata?.[0];
        if(track?.type!=='track'){streamDelivery.release(reader);return send(res,404,{error:'Track unavailable'});}
        const part=track.Media?.[0]?.Part?.[0]?.key;
        if(!/^\/library\/parts\/\d+\//.test(part||'')){streamDelivery.release(reader);return send(res,404,{error:'Audio file unavailable'});}
        const r=await upstream(part,req.headers.range?{Range:req.headers.range}:{},{signal:reader.controller.signal,timeoutMs:streamDelivery.headerTimeoutMs});
        res.writeHead(r.status,{...Object.fromEntries(['content-type','content-length','content-range','accept-ranges'].map(k=>[k,r.headers.get(k)]).filter(x=>x[1])),'x-sleeve-request-generation':String(generation),'x-sleeve-mono-ms':String(monoMs)});
        if(req.method==='HEAD'){await r.body?.cancel();streamDelivery.release(reader);return res.end();}
        const body=Readable.fromWeb(r.body);
        const finish=()=>{clearIdle();streamDelivery.release(reader);};
        const clearIdle=attachIdleTimeout(body,streamDelivery.bodyIdleMs,()=>{reader.abort('idle');body.destroy();res.destroy();finish();});
        res.on('close',()=>{body.destroy();finish();});
        body.on('end',finish);body.on('close',finish);body.on('error',()=>{finish();res.destroy();});
        body.pipe(res);return;
      }catch(error){streamDelivery.release(reader);throw error;}
    }
    if(url.pathname==='/api/card-status') {
      const allowed=new Set(['album','track','version']);
      if([...url.searchParams.keys()].some(key=>!allowed.has(key)))return send(res,400,{error:'Invalid status request'});
      const album=url.searchParams.get('album')||'';
      const track=url.searchParams.get('track');
      const version=url.searchParams.get('version');
      if(version!=null && Number(version)!==CARD_STATUS_VERSION)return send(res,409,{error:'Wrong status version'});
      let snapshot;
      try{
        const evidenceRows=evidenceStore.available&&typeof evidenceStore.listBySubjectId==='function'?evidenceStore.listBySubjectId(album):[];
        snapshot=cardStatus.get(album,track,{
          artworkReady:false,
          providersDisabled:process.env.SLEEVE_PROVIDER_LOOKUP!=='enabled'||process.env.SLEEVE_PROVIDER_OPTOUT==='1',
          evidenceRows,
          identity:{decision:'abstain',mappingRevision:1}
        });
      }catch{
        return send(res,400,{error:'Invalid status request'});
      }
      const etag=snapshot.etag;
      res.setHeader('ETag',etag);
      res.setHeader('Cache-Control','private, max-age=0, must-revalidate');
      if(req.headers['if-none-match']===etag){res.writeHead(304);return res.end();}
      res.writeHead(200,{'Content-Type':'application/json'});
      return res.end(req.method==='HEAD'?undefined:JSON.stringify(snapshot));
    }
    if(url.pathname==='/api/metadata') {
      const source=url.searchParams.get('source')||'';
      const field=url.searchParams.get('field')||'';
      const release=url.searchParams.get('release')||'';
      return send(res,200,await providers.lookup({source,field,releaseId:release}));
    }
    if(url.pathname==='/api/art') {
      const path=url.searchParams.get('path')||'';
      if(!/^\/library\/metadata\/\d+\/(thumb|art)(\/\d+)?$/.test(path))return send(res,400,{error:'Invalid artwork'});
      await streamDelivery.waitForArtworkSlot();
      const r=await upstream(path);if(!r.ok)return send(res,404,{error:'Artwork unavailable'});
      res.writeHead(200,{'Content-Type':r.headers.get('content-type')||'image/jpeg','Cache-Control':'private,max-age=3600'});const body=Readable.fromWeb(r.body);res.on('close',()=>body.destroy());body.on('error',()=>res.destroy());body.pipe(res);return;
    }
    const path=url.pathname==='/'?'/index.html':url.pathname;
    if(!/^\/[a-zA-Z0-9_./-]+$/.test(path)||path.split('/').includes('..'))return send(res,404,{error:'Not found'});
    const file=await readFile(join(webRoot,path));
    const ext=path.split('.').pop();res.writeHead(200,{'Content-Type':({html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webmanifest:'application/manifest+json'})[ext]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:file);
  }catch(error){if(res.destroyed||res.writableEnded)return;if(res.headersSent)res.destroy();else send(res,error.code==='ENOENT'?404:502,{error:error.code==='ENOENT'?'Not found':'Cannot reach the library. Check Plex or try a local audio file.'});}
});
if(process.env.NODE_ENV!=='test'){
 const port=Number(process.env.PORT)||8787;
 server.listen(port,host,()=>console.log('Sleeve 0.2.0-poc.2 listening on '+host+':'+port));
 const stop=()=>{server.close(()=>process.exit(0));server.closeIdleConnections();setTimeout(()=>process.exit(0),8000).unref();};
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
