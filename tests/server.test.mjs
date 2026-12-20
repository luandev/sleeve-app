import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
let libraryDown=false;
const catalog=[
 {type:'album',ratingKey:'95',title:'Record',year:1999,originallyAvailableAt:'1999-09-13'},
 {type:'album',ratingKey:'205',title:'Amber Ledger',grandparentTitle:'North Relay'},
 {type:'album',ratingKey:'201',title:'Amber Ledger',grandparentTitle:'Copper Ensemble'},
 {type:'album',ratingKey:'203',title:'Amber Ledger',grandparentTitle:'Copper Ensemble'},
 {type:'album',ratingKey:'202',title:'Amber Ledger',grandparentTitle:'Copper Ensemble'},
 {type:'album',ratingKey:'204',title:'Amber Ledger',grandparentTitle:'North Relay'}
];
const mock=http.createServer((req,res)=>{
 assert.equal(req.headers['x-plex-token'],'test-secret');
 if(req.url==='/library/parts/42/file.flac'){res.writeHead(206,{'Content-Type':'audio/flac','Content-Range':'bytes 0-3/12','Accept-Ranges':'bytes'});res.end('fLaC');return;}
 res.setHeader('Content-Type','application/json');
 if(libraryDown){res.writeHead(503);res.end('{}');return;}
 if(req.url.startsWith('/library/sections/3/all?')){
  const url=new URL(req.url,'http://plex');
  const start=Number(url.searchParams.get('X-Plex-Container-Start')||0);
  const size=Number(url.searchParams.get('X-Plex-Container-Size')||36);
  const title=(url.searchParams.get('title')||'').toLowerCase();
  const rows=title?catalog.filter(album=>album.title.toLowerCase().includes(title)):catalog;
  const slice=rows.slice(start,start+size);
  res.end(JSON.stringify({MediaContainer:{totalSize:rows.length,size:slice.length,Metadata:slice}}));
  return;
 }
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
test('library pages stay bounded and recover repeated titles without duplicates',async()=>{
 const first=await(await fetch(url+'/api/albums?section=3&size=2')).json();
 assert.equal(first.items.length,2);
 assert.ok(first.items.length<=first.pageSize);
 assert.equal(first.total,6);
 assert.equal(first.partial,true);
 assert.ok(first.nextCursor);
 const second=await(await fetch(url+'/api/albums?section=3&size=2&cursor='+encodeURIComponent(first.nextCursor))).json();
 const third=await(await fetch(url+'/api/albums?section=3&size=2&cursor='+encodeURIComponent(second.nextCursor))).json();
 const ids=[...first.items,...second.items,...third.items].map(album=>album.id);
 assert.deepEqual(ids,['95','201','202','203','204','205']);
 assert.equal(new Set(ids).size,6);
 assert.equal(third.nextCursor,null);
 const filtered=await(await fetch(url+'/api/albums?section=3&q=amber&size=2')).json();
 assert.equal(filtered.total,5);
 assert.deepEqual(filtered.items.map(album=>album.id),['201','202']);
});
test('refresh recovers a same-timestamp deletion and addition without duplicate pages',async()=>{
 const first=await(await fetch(url+'/api/albums?section=3&q=amber&size=2')).json();
 const removed=catalog.findIndex(album=>album.ratingKey==='202');
 const [gone]=catalog.splice(removed,1);
 catalog.push({type:'album',ratingKey:'206',title:'Amber Ledger',grandparentTitle:'West Relay'});
 const stale=await fetch(url+'/api/albums?section=3&q=amber&size=2&cursor='+encodeURIComponent(first.nextCursor));
 assert.equal(stale.status,409);
 const refreshed=await(await fetch(url+'/api/albums?section=3&q=amber&size=2&refresh=1')).json();
 const second=await(await fetch(url+'/api/albums?section=3&q=amber&size=2&cursor='+encodeURIComponent(refreshed.nextCursor))).json();
 const third=await(await fetch(url+'/api/albums?section=3&q=amber&size=2&cursor='+encodeURIComponent(second.nextCursor))).json();
 const ids=[...refreshed.items,...second.items,...third.items].map(album=>album.id);
 assert.equal(ids.includes('202'),false);
 assert.equal(ids.includes('206'),true);
 assert.equal(new Set(ids).size,ids.length);
 catalog.splice(catalog.findIndex(album=>album.ratingKey==='206'),1);
 catalog.splice(removed,0,gone);
});
test('library unavailable keeps the read-only albums route closed to writes',async()=>{
 libraryDown=true;
 const failed=await fetch(url+'/api/albums?section=3&refresh=1');
 libraryDown=false;
 assert.equal(failed.status,502);
 assert.equal((await fetch(url+'/api/albums?section=3',{method:'POST'})).status,405);
});
test('stale or invalid library cursors require restart and return no page',async()=>{
 const first=await(await fetch(url+'/api/albums?section=3&size=2')).json();
 const invalid=await fetch(url+'/api/albums?section=3&cursor=not-a-cursor');
 assert.equal(invalid.status,409);
 assert.deepEqual((await invalid.json()).items,[]);
 const stale=await fetch(url+'/api/albums?section=3&size=2&cursor='+encodeURIComponent('deadbeef:2:'+first.items[1].id));
 assert.equal(stale.status,409);
 assert.equal((await stale.json()).restartRequired,true);
});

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
test('card status stays read-only, returns ETag and answers 304',async()=>{
  const first=await fetch(url+'/api/card-status?album=95');
  assert.equal(first.status,200);
  const body=await first.json();
  assert.equal(body.albumId,'95');
  assert.equal(body.schemaVersion,1);
  assert.equal(body.eligible,5);
  assert.ok(body.etag);
  assert.equal(first.headers.get('etag'),body.etag);
  const cached=await fetch(url+'/api/card-status?album=95',{headers:{'If-None-Match':body.etag}});
  assert.equal(cached.status,304);
  assert.equal((await fetch(url+'/api/card-status?album=95&version=2')).status,409);
  assert.equal((await fetch(url+'/api/card-status?album=95&url=https://example.com')).status,400);
  assert.equal((await fetch(url+'/api/card-status?album=95',{method:'POST'})).status,405);
  assert.equal(body.identity.libraryAlbumId,'95');
  assert.equal(body.identity.decision,'abstain');
  const track=await fetch(url+'/api/card-status?album=95&track=12');
  assert.equal(track.status,200);
  const trackBody=await track.json();
  assert.equal(trackBody.trackId,'12');
  assert.equal((await fetch(url+'/api/card-status?album=95&track=bad id')).status,400);
});
test('metadata route stays read-only and does not fetch while lookup is disabled',async()=>{
 const disabled=await(await fetch(url+'/api/metadata?source=musicbrainz-core&field=local-metadata&release=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee')).json();
 assert.equal(disabled.status,'unavailable');
 assert.equal(disabled.reason,'provider-disabled');
 assert.equal((await fetch(url+'/api/metadata?source=musicbrainz-core&field=local-metadata&release=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',{method:'POST'})).status,405);
 assert.equal((await fetch(url+'/api/metadata?url=https://example.com')).status,200);
});
