import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
const mock=http.createServer((req,res)=>{
 assert.equal(req.headers['x-plex-token'],'test-secret');
 if(req.url==='/library/parts/42/file.flac'){res.writeHead(206,{'Content-Type':'audio/flac','Content-Range':'bytes 0-3/12','Accept-Ranges':'bytes'});res.end('fLaC');return;}
 res.setHeader('Content-Type','application/json');
 if(req.url.startsWith('/library/sections/3/all?')){res.end(JSON.stringify({MediaContainer:{totalSize:1,Metadata:[{type:'album',ratingKey:'95',title:'Record',year:1999,originallyAvailableAt:'1999-09-13'}]}}));return;}
 if(req.url==='/library/sections')res.end(JSON.stringify({MediaContainer:{Directory:[{type:'artist',key:'3',title:'Music'},{type:'movie',key:'1',title:'Films'}]}}));
 else if(req.url==='/library/metadata/12')res.end(JSON.stringify({MediaContainer:{Metadata:[{type:'track',Media:[{Part:[{key:'/library/parts/42/file.flac'}]}]}]}}));
 else if(req.url==='/library/metadata/90')res.end(JSON.stringify({MediaContainer:{Metadata:[{type:'album',parentRatingKey:'91',Genre:[]}]}}));
 else if(req.url==='/library/metadata/91')res.end(JSON.stringify({MediaContainer:{Metadata:[{type:'artist',Genre:[{tag:'Power Metal'}]}]}}));
 else{res.writeHead(404);res.end('{}');}
});
await new Promise(r=>mock.listen(0,'127.0.0.1',r));
process.env.NODE_ENV='test';process.env.PLEX_URL='http://127.0.0.1:'+mock.address().port;process.env.PLEX_TOKEN='test-secret';
const {server}=await import('../server.mjs');await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
after(async()=>{await Promise.all([new Promise(r=>server.close(r)),new Promise(r=>mock.close(r))]);});
test('only music sections and no credential reach the browser',async()=>{const r=await fetch(url+'/api/sections');assert.deepEqual(await r.json(),[{id:'3',title:'Music'}]);const health=await(await fetch(url+'/api/health')).text();assert.ok(!health.includes('test-secret'));});
test('album releases retain available date precision for library sorting',async()=>{const data=await(await fetch(url+'/api/albums?section=3')).json();assert.equal(data.items[0].releaseDate,'1999-09-13');assert.equal(data.items[0].year,1999);});

test('only the fluid surface permits same-origin framing',async()=>{
 const surface=await fetch(url+'/atmosphere.html');
 assert.match(surface.headers.get('content-security-policy'),/frame-ancestors 'self'$/);
 for(const path of ['/','/api/health','/other.html']){
  const response=await fetch(url+path);
  assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'$/);
 }
});
test('stream preserves byte ranges for seeking',async()=>{const r=await fetch(url+'/api/stream/12',{headers:{Range:'bytes=0-3'}});assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 0-3/12');assert.equal(await r.text(),'fLaC');});
test('stream responses carry a monotonic timestamp and ephemeral generation',async()=>{
 const first=await fetch(url+'/api/stream/12');
 const second=await fetch(url+'/api/stream/12');
 const firstGeneration=Number(first.headers.get('x-sleeve-request-generation'));
 const secondGeneration=Number(second.headers.get('x-sleeve-request-generation'));
 assert.equal(first.status,206);
 assert.ok(Number.isInteger(firstGeneration)&&firstGeneration>0);
 assert.equal(secondGeneration,firstGeneration+1);
 assert.ok(Number.isInteger(Number(first.headers.get('x-sleeve-mono-ms'))));
 assert.equal(first.headers.get('x-plex-token'),null);
 await first.arrayBuffer();await second.arrayBuffer();
});
test('missing album genres fall back to artist tags with explicit provenance',async()=>{const r=await fetch(url+'/api/albums/90/look');assert.deepEqual(await r.json(),{genres:['Power Metal'],moods:[],styles:[],source:'artist'});});
test('proxy and mutation boundaries are closed',async()=>{assert.equal((await fetch(url+'/api/art?path=http://example.com')).status,400);assert.equal((await fetch(url+'/api/albums?section=oops')).status,400);assert.equal((await fetch(url+'/api/sections',{method:'POST'})).status,405);assert.equal((await fetch(url+'/private/config.json')).status,404);const code=await new Promise((resolve,reject)=>{const req=http.get(url+'/api/health',{headers:{Host:'attacker.example'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);});assert.equal(code,403);});
