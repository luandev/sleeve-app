import {createServer} from 'node:http';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {secret} from './sanitize.mjs';
import {longTrackTitle} from '../apps/listener/tests/track-row-fixture.mjs';

export {secret};
export const faults = {missing: new Set(), timeout: new Set()};

const albums = [
  ['Magnetic Fields', 'Juniper Relay', 2018], ['Magnetic Fields', 'Juniper Relay', 2024],
  ['Wild Atlas', 'Tidal Lab', 2022], ['Quiet Hours', 'Coral Form', 2023], ['Glasshouse', 'Cloud Loom', 2021]
].map(([title,parentTitle,year],i)=>({
  type:'album',ratingKey:String(i+1),title,parentTitle,year,
  Genre:[{tag:'Ambient'}],thumb:i===4?undefined:'/library/metadata/'+(i+1)+'/thumb'
}));

function wave(){
  const rate=16000, samples=rate*30;
  const b=Buffer.alloc(44+samples*2);
  for(const [i,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) b.write(s,i);
  for(const [i,v] of [[4,b.length-8],[16,16],[24,rate],[28,rate*2],[40,b.length-44]]) b.writeUInt32LE(v,i);
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]]) b.writeUInt16LE(v,i);
  for(let i=0;i<samples;i++) b.writeInt16LE(Math.round(600*Math.sin(440*Math.PI*i/rate)),44+i*2);
  return b;
}
const audio=wave();
const colors=['#ac4933','#3562aa','#b43664','#227569'];
function image(index){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360">'+
    '<rect width="360" height="360" fill="'+colors[index-1]+'"/>'+
    '<circle cx="215" cy="143" r="100" fill="#ffe893"/>'+
    Array.from({length:18},(_,i)=>'<path d="M0 '+(175+i*10)+' q90 -90 180 0 t180 0" fill="none" stroke="#162436" stroke-width="5"/>').join('')+'</svg>';
}

export async function fixture(req,res){
  const url=new URL(req.url,'http://localhost');
  const [,kind,id,part]=url.pathname.split('/').slice(1);
  const json=data=>res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({MediaContainer:data}));
  if(kind==='sections'){
    if(!id) return json({Directory:[{key:'1',type:'artist',title:'Demo records'}]});
    const list=albums.filter(a=>a.title.toLowerCase().includes((url.searchParams.get('title')||'').toLowerCase()));
    return json({Metadata:list.slice(Number(url.searchParams.get('X-Plex-Container-Start'))),totalSize:list.length});
  }
  if(kind==='parts'){
    if(faults.missing.has(id))return res.writeHead(404,{'content-type':'text/plain'}).end('missing '+secret);
    if(faults.timeout.has(id)){
      await delay(2000);
      return res.writeHead(504,{'content-type':'text/plain'}).end('timeout');
    }
    const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    const start=match?Number(match[1]):0, end=Math.min(Number(match?.[2]||audio.length-1),audio.length-1);
    if(start>end)return res.writeHead(416,{'content-range':'bytes */'+audio.length}).end();
    if(match)res.setHeader('content-range','bytes '+start+'-'+end+'/'+audio.length);
    return res.writeHead(match?206:200,{'content-type':'audio/wav','accept-ranges':'bytes','content-length':end-start+1}).end(audio.subarray(start,end+1));
  }
  if(kind!=='metadata')return res.writeHead(404).end();
  const album=albums.find(a=>a.ratingKey===id);
  if(part==='thumb'&&album)return res.writeHead(200,{'content-type':'image/svg+xml'}).end(image(Number(id)));
  if(part==='children'&&album)return json({Metadata:['Signal Garden','Paper Satellites','Low Orbit'].map((name,i)=>({
    ratingKey:id+'0'+i,type:'track',title:id==='5' && i===0 ? longTrackTitle : name+(id==='2'?'':' (Original)'),duration:30000,
    index:i+1,parentIndex:1,parentTitle:album.title,grandparentTitle:album.parentTitle,parentThumb:album.thumb
  }))});
  return json({Metadata:[album||{type:'track',Media:[{Part:[{key:'/library/parts/'+id+'/fixture.wav'}]}]}]});
}

async function listen(server){
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  return 'http://127.0.0.1:'+server.address().port;
}

export async function start(){
  const plex=createServer(fixture);
  const servers=[plex];
  const stop=()=>servers.forEach(s=>{s.close();s.closeAllConnections()});
  try{
    Object.assign(process.env,{NODE_ENV:'test',PLEX_URL:await listen(plex),PLEX_TOKEN:'synthetic',
      SLEEVE_CONFIG:resolve('e2e/no-config'),SLEEVE_FACTS_FILE:resolve('e2e/credits.json'),DATA_DIR:'',ALLOWED_HOSTS:''});
    const urls={};
    for(const [name,root] of [['expo','apps/listener/dist'],['reference','public']]){
      process.env.SLEEVE_WEB_ROOT=resolve(root);
      const {server}=await import('../server.mjs?'+name);
      servers.push(server);
      urls[name]=await listen(server);
    }
    return {urls,stop};
  }catch(error){stop();throw error}
}
