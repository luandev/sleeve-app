import {Engine} from './vendor/engine.js';
import {defaultConfig,cloneConfig} from './vendor/config.js';
import {factory,validate,sources,targets,clamp,mapSignals} from './mapping.js';
import {extractPalette,fallbackPalette,makeLook,interpolateLook,profiles} from './album-look.js';
import {TempoTracker,rhythmResponse} from './rhythm.js';
import {PaletteCurator,pigmentWeights} from './curator.js';
import {NextRoom,fadeEnvelope} from './next-room.js';
import {expressiveLook} from './material-character.js';
import {smoothSignals} from './audio-analysis.js';
import {BrowserPlayback} from './browser-playback.js';
import {GenreAtlas} from './genre-atlas.js';
import {atmosphereDefaults} from './defaults.js';
import {artworkBudget} from './artwork-budget.js';
import {createQueueSession} from './queue-session.js';
import {playbackMeasure} from './playback-measure.js';
import {createPlaybackRecovery} from './playback-recovery.js';
const $=id=>document.getElementById(id), audio=$('audio');
const status=message=>$('status').textContent=message;
let slots={A:factory(),B:{...factory(),intensity:.35,smoothing:.65}},slot='A';
try{const saved=JSON.parse(localStorage.getItem('sleeve-lab-v1'));if(saved){slots={A:validate(saved.A),B:validate(saved.B)};}}catch{}
let engine,base=cloneConfig(defaultConfig),visualPaused=matchMedia('(prefers-reduced-motion: reduce)').matches;
base={...base,pointerEnabled:true,backgroundMode:'solid',backgroundColor:'#10221e',valueEmitters:[],valueBindings:[],warmupSteps:16};
base.materials=base.materials.map((m,i)=>({...m,color:i?'#526d61':'#adb98c',colorB:i?'#233d37':'#dbc795',glow:.01}));
try{engine=new Engine($('fluid'),base,{eco:true,ecoSimulationResolution:128,onError:e=>{$('engineStatus').textContent='Fluid stopped: '+e.message;}});base=engine.getConfig();if(!visualPaused)engine.start();$('engineStatus').textContent='fluid-wallpaper · WebGL2 · adaptive eco';}catch(e){$('engineStatus').textContent='Fluid unavailable: '+e.message;}
function motionLabel(){$('motion').textContent=visualPaused?'Resume visuals':'Pause visuals';$('motion').setAttribute('aria-pressed',String(visualPaused));}motionLabel();
$('motion').onclick=()=>{visualPaused=!visualPaused;if(visualPaused)engine?.pause();else engine?.resume();motionLabel();};
const exit=document.createElement('button');exit.id='immersiveExit';exit.textContent='Exit immersive ↙';document.body.append(exit);
function immersive(){document.body.classList.toggle('immersed');window.dispatchEvent(new Event('resize'));}exit.onclick=immersive;$('immersive').onclick=immersive;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('immersed'))immersive();});
let latestFrame=null,lastAnalysisTime=0,lastAnalysisAt=0;
const signals=Object.fromEntries(sources.map(s=>[s,0])),silentSignals=Object.fromEntries(sources.map(s=>[s,0]));
function resetAnalysis(){playback.resetAnalysis();latestFrame=null;lastAnalysisTime=0;lastAnalysisAt=0;for(const key of sources)signals[key]=0;tempoTracker.reset();}
function acceptAnalysis(frame){
 latestFrame=frame;lastAnalysisAt=performance.now();const dt=lastAnalysisTime?frame.time-lastAnalysisTime:.02;lastAnalysisTime=frame.time;
 if(audio.paused||audio.seeking||audio.ended)return;
 smoothSignals(signals,frame.signals,dt,current().smoothing,current().gain);
 if(frame.beat){tempoTracker.onset(frame.eventTime);beatSerial++;
  if(beatEnabled&&!visualPaused){const tempo=tempoTracker.read(frame.time),response=rhythmResponse({profile:profileKey,...tempo,energy:signals.rms,onset:frame.strength,amount:rhythmEnabled?rhythmAmount:0});const strength=.025*current().intensity*(rhythmEnabled?response.impulseScale:rhythmAmount)*(.35+frame.strength*.65),angle=beatSerial*2.39996;
   engine?.inject({uv:[.5+Math.cos(angle)*.3,.5+Math.sin(angle)*.3],delta:[Math.cos(angle+Math.PI/2)*strength,Math.sin(angle+Math.PI/2)*strength]});}
 }
}
function renderDiagnostics(){const snap=playbackMeasure.snapshot();$('diagnosticSummary').textContent=`${snap.events.length} of ${snap.limit} redacted events · stall ${snap.stalledMs} ms · first byte ${snap.unknown.firstByte}`;}
playbackMeasure.subscribe(renderDiagnostics);renderDiagnostics();$('clearDiagnostics').onclick=()=>playbackMeasure.clear();
const playback=new BrowserPlayback(audio,{
 getVolume:()=>Number($('volume').value),onFrame:acceptAnalysis,onStatus:message=>{$('analysisMode').textContent=message;},
 actions:{play:()=>{playback.declarePlayback();void audio.play().catch(()=>status('Press Play to resume playback.'));},pause:()=>audio.pause(),previoustrack:()=> $('previous').click(),nexttrack:()=> $('next').click(),seekto:event=>{if(Number.isFinite(event.seekTime))audio.currentTime=event.seekTime;}}
});
import {bindRecord} from './record-panel.js';
let tracks=[],trackIndex=-1,localURL,loadVersion=0;
const queueSession=createQueueSession();
const recovery=createPlaybackRecovery({
 onResume:detail=>resumeSamePart(detail),
 onTerminal:snap=>{if(snap.failure?.class==='transient')status(snap.failure.reason+' Choose Retry or Next.');}
});
function resumeSamePart(detail){
 if(!audio.src||!recovery.snapshot().playIntent)return;
 const position=detail.seekable?detail.position:0;
 const src=audio.src;audio.pause();audio.src=src;audio.load();
 const restore=()=>{if(!recovery.snapshot().playIntent)return;if(detail.seekable){try{audio.currentTime=position;}catch{}}void audio.play().catch(()=>status('Playback could not start. Press Play to try again.'));};
 if(audio.readyState>=1)restore();else audio.addEventListener('loadedmetadata',restore,{once:true});
}
function showRetry(visible){if($('retry'))$('retry').hidden=!visible;}
recovery.subscribe(snap=>showRetry(snap.state==='failed'));
function fmt(t){if(!Number.isFinite(t))return '0:00';return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');}
let materialSource=null;
let appearanceVersion=0, appearanceKey='', appearanceTransition=null, recordPalette=[...fallbackPalette], recordGenres=[], genreSource='none', profileKey='neutral';
const paletteCache=new Map(), tempoTracker=new TempoTracker();
const authoredEmitterRates=base.emitters.map(e=>e.rate);
const curator=new PaletteCurator({onChange:()=>{applyAtmosphere();queue();}});
const nextRoom=new NextRoom({api,library:()=>({items:albumItems,total:albumTotal,section:$('sections').value}),onChangeNow:changeNow});
const curatorButton=document.createElement('button');curatorButton.id='curatorBtn';curatorButton.textContent='Curate track colours';curatorButton.onclick=()=>curator.open();document.querySelector('.under').insertBefore(curatorButton,$('status'));
const identityLabel=document.createElement('p');identityLabel.id='trackIdentity';identityLabel.className='hint';document.querySelector('.record-info').append(identityLabel);
let rhythmEnabled=true,beatEnabled=true,rhythmAmount=atmosphereDefaults.rhythmAmount,beatSerial=0;
const appearance=document.createElement('section');appearance.className='appearance';
appearance.innerHTML=`<div class="subhead"><h3>Record atmosphere</h3><span>cover + genre</span></div><div id="paletteSwatches" class="swatches"></div><p id="genreInfo" class="hint">Choose a record to colour the room.</p><label class="appearance-select">Material character<select id="genreOverride" aria-label="Material character"><option value="auto">Automatic · Plex genres</option></select></label><p id="materialInfo" class="hint"></p><label class="check"><input id="coverColors" type="checkbox" checked> Use album artwork colours</label><label class="check"><input id="rhythmEnabled" type="checkbox" checked> Genre + tempo shape the motion</label><label class="check"><input id="beatEnabled" type="checkbox" checked> React to detected beats</label><label class="rhythm-amount">Rhythmic energy<input id="rhythmAmount" type="range" min="0" max="1" value=".65" step=".01" aria-label="Rhythmic energy"></label><div class="rhythm-readout"><span id="tempoReadout">Tempo · listening</span><span id="beatLight" aria-hidden="true"></span><span id="chaosReadout">Motion · waiting</span></div><p class="hint">Live tempo estimate; half/double-time ambiguity is possible. Beat accents follow detected onsets, not a synthetic clock.</p>`;
document.querySelector('#panel .subhead').before(appearance);$('rhythmAmount').value=atmosphereDefaults.rhythmAmount;
for(const [key,value] of Object.entries(profiles))$('genreOverride').add(new Option(value.name,key));
$('genreOverride').onchange=()=>applyAtmosphere();$('coverColors').onchange=()=>applyAtmosphere();
$('rhythmEnabled').onchange=()=>rhythmEnabled=$('rhythmEnabled').checked;
$('beatEnabled').onchange=()=>{beatEnabled=$('beatEnabled').checked;current().accent=beatEnabled;};
$('accent').closest('label').hidden=true;
$('rhythmAmount').oninput=()=>rhythmAmount=Number($('rhythmAmount').value);
function applyAtmosphere(){
 const override=$('genreOverride').value;
 const effectiveGenres=override==='auto'?recordGenres:[override==='hiphop'?'hip hop':override==='acoustic'?'acoustic':override==='neutral'?'':override];
 const identity=curator.active();const activePalette=identity?.colors||recordPalette;
 materialSource={palette:$('coverColors').checked?activePalette:fallbackPalette,genres:effectiveGenres};
 const target=expressiveLook(base,materialSource.palette,effectiveGenres,signals.rms);profileKey=target.profile.key;
 const weights=pigmentWeights(identity?.balance??.6);target.emitters=target.emitters.map((e,i)=>({...e,rate:authoredEmitterRates[i]*weights[i%4]}));
 $('trackIdentity').textContent=identity?'Colour identity · '+identity.title+(curator.preview>=0?' · preview':''):'';
 $('genreInfo').textContent=recordGenres.length?recordGenres.join(' · ')+' · '+(genreSource==='artist'?'artist tags':'album tags'):'No Plex genre tags · balanced default';
 $('materialInfo').textContent=target.profile.name+' · '+target.description+' · '+(override==='auto'?'automatic':'manual');
 $('paletteSwatches').replaceChildren();for(const color of target.materials.map(m=>m.color)){const swatch=document.createElement('span');swatch.style.backgroundColor=color;swatch.title=color;swatch.setAttribute('aria-label',color);$('paletteSwatches').append(swatch);}
 materialSource.weights=weights;
 const from=engine?.getConfig()||base;
 base={...base,materials:target.materials,emitters:target.emitters,backgroundColor:target.backgroundColor};
 appearanceTransition={from,to:target,start:performance.now()};
 engine?.applyConfig({...interpolateLook(from,target,0),emitters:target.emitters});
}
function artwork(thumb,genres=[],source='none'){
 const key=JSON.stringify([thumb||'',genres,source]);if(key===appearanceKey){curator.setSource(paletteCache.get(thumb)||recordPalette);return;}appearanceKey=key;const version=++appearanceVersion;
 recordGenres=genres;genreSource=source;recordPalette=[...fallbackPalette];
 const img=$('cover');img.hidden=true;$('emptycover').hidden=false;
 if(!thumb){img.removeAttribute('src');artworkBudget.setCurrent('');curator.setSource(recordPalette);return;}
 const url='/api/art?path='+encodeURIComponent(thumb),probe=new Image();
 artworkBudget.setCurrent(url);artworkBudget.retainMedia(audio.currentSrc||audio.src||'idle');
 probe.onload=()=>{if(version!==appearanceVersion)return;img.src=url;img.hidden=false;$('emptycover').hidden=true;
  artworkBudget.retain(url,{width:probe.naturalWidth,height:probe.naturalHeight,consumer:'sleeve',essential:true});
  try{if(paletteCache.has(thumb))recordPalette=paletteCache.get(thumb);else{const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(probe,0,0,64,64);artworkBudget.retain(url+':extract',{width:64,height:64,consumer:'extraction'});recordPalette=extractPalette(context.getImageData(0,0,64,64).data,10);paletteCache.set(thumb,recordPalette);if(paletteCache.size>80)paletteCache.delete(paletteCache.keys().next().value);}}catch{recordPalette=[...fallbackPalette];}
  curator.setSource(recordPalette);
 };
 probe.onerror=()=>{if(version!==appearanceVersion)return;curator.setSource(recordPalette);};probe.src=url;
}

function queue(){const root=$('queue');root.replaceChildren();$('queueCount').textContent=tracks.length;tracks.forEach((t,i)=>{const b=document.createElement('button');b.setAttribute('aria-current',String(i===trackIndex));if(i===trackIndex)b.classList.add('selected');const name=document.createElement('span');name.textContent=String(i+1).padStart(2,'0')+'  '+t.title;const time=document.createElement('span');time.textContent=fmt(t.duration/1000);b.append(name,time);b.onclick=()=>playTrack(i);root.append(b);});}
async function playTrack(index){
 if(!tracks[index]||queueSession.snapshot().state==='stopped')return;const version=++loadVersion;queueSession.play();recovery.skip();trackIndex=index;curator.follow(index);const t=tracks[index];nextRoom.start(t);audio.pause();playbackMeasure.record({type:'request'});audio.src=t.local||'/api/stream/'+t.id;audio.load();$('title').textContent=t.title;$('artist').textContent=t.artist||'Local audio';$('album').textContent=t.album||'';$('origin').textContent=t.local?'LOCAL FILE':'PLEX LIBRARY';artwork(t.thumb,[...(t.genres||[]),...(t.styles||[])],t.genreSource);resetAnalysis();queue();
 try{playback.declarePlayback();playback.setMetadata({title:t.title,artist:t.artist||'Local audio',album:t.album||''});recovery.play();await audio.play();if(version===loadVersion)status('Playing in this browser');}catch(e){if(version===loadVersion&&e.name!=='AbortError')status('Playback could not start. Try another track or a browser-supported audio file.');}
}
function stopPlayback(){
 queueSession.stop();recovery.stop();loadVersion=queueSession.generation;audio.pause();audio.removeAttribute('src');audio.load();tracks=[];trackIndex=-1;queue();$('play').textContent='Play';$('title').textContent='Find a record.';$('artist').textContent='Choose an album from Plex, or open an audio file.';$('album').textContent='';status('Stopped. Choose a record to begin.');
}
$('play').onclick=async()=>{if(queueSession.snapshot().state==='stopped'||!audio.src){$('library').showModal();return;}try{playback.declarePlayback();if(audio.paused){queueSession.play();if(recovery.snapshot().state==='failed')recovery.explicitRetry();else recovery.play();await audio.play();}else{queueSession.pause();recovery.pause();audio.pause();}}catch{status('Playback could not start. Choose another track or local file.');}};
$('stop').onclick=()=>stopPlayback();
$('previous').onclick=()=>audio.currentTime>3?audio.currentTime=0:playTrack(trackIndex-1);
$('next').onclick=()=>playTrack(trackIndex+1);
if($('retry'))$('retry').onclick=()=>{if(!audio.src)return;queueSession.play();recovery.explicitRetry();};
$('queueBtn').onclick=()=>{$('queue').hidden=!$('queue').hidden;};
audio.onplay=()=>{$('play').textContent='Pause';scheduleOutputGain();};audio.onpause=()=>{scheduleOutputGain();$('play').textContent='Play';if(audio.src)status('Paused · audio signals settling');};audio.onended=()=>{if(!queueSession.accept(queueSession.generation)||!queueSession.snapshot().playIntent)return;const detour=nextRoom.take();if(detour)loadRecord(detour.album,true,detour);else if(queueSession.ended(queueSession.generation,trackIndex+1))playTrack(trackIndex+1);else status('Record finished. Choose what comes next.');};

audio.onwaiting=()=>recovery.waiting();
audio.ontimeupdate=()=>{$('time').textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration);$('seek').value=audio.duration?audio.currentTime/audio.duration*100:0;if(audio.currentTime>0)recovery.progress(audio.currentTime);};
audio.onerror=()=>{
 const code=audio.error?.code;
 recovery.fail({code:code??2,position:audio.currentTime||0,seekable:Number.isFinite(audio.duration)&&audio.duration>0});
 if(recovery.snapshot().state==='interrupted')status('The stream was interrupted. Retrying.');
 else status('This audio could not be decoded or streamed. Try another track or a local MP3/FLAC file.');
};
audio.onseeking=resetAnalysis;audio.addEventListener('pause',resetAnalysis);audio.addEventListener('play',resetAnalysis);
$('seek').oninput=()=>{if(!Number.isFinite(audio.duration))return;queueSession.seek();audio.currentTime=Number($('seek').value)/100*audio.duration;if(queueSession.snapshot().playIntent)queueSession.play();else queueSession.pause();};
// Foreground fades are cosmetic. Hidden playback always retains the chosen volume.
$('volume').oninput=scheduleOutputGain;
function scheduleOutputGain(){
 const fade=playback.hidden?0:nextRoom.fadeSeconds;
 playback.setVolume(Number($('volume').value)*fadeEnvelope(audio.currentTime,audio.duration,fade));
}
for(const event of ['seeked','loadedmetadata','timeupdate'])audio.addEventListener(event,scheduleOutputGain);
$('fadeSeconds').addEventListener('change',scheduleOutputGain);

$('file').onchange=()=>{const f=$('file').files[0];if(!f)return;if(localURL)URL.revokeObjectURL(localURL);bindRecord(null,[]);localURL=URL.createObjectURL(f);const token=queueSession.select('local:'+f.name);tracks=[{title:f.name.replace(/\.[^.]+$/,''),artist:'Local audio',local:localURL,album:{id:'local:'+f.name}}];queueSession.commit(token,tracks.map(track=>({album:track.album,track})));curator.setAlbum('local:'+f.name,f.name,tracks);playTrack(0);};
const meterNodes={};for(const name of sources){const row=document.createElement('div');row.className='meter';const label=document.createElement('span');label.textContent=name;const track=document.createElement('div');track.className='meter-track';const fill=document.createElement('div');fill.className='meter-fill';track.append(fill);const out=document.createElement('output');row.append(label,track,out);$('meters').append(row);meterNodes[name]={fill,out};}
const analysisHealth=document.createElement('div');analysisHealth.className='analysis-health';analysisHealth.innerHTML='<p id="analysisMode">Ready · audio-clock stereo analysis</p><div class="analysis-readouts"><span id="analysisRms">RMS — dBFS</span><span id="analysisPeak">Peak — dBFS</span><span id="analysisDetail">Waiting for audio</span></div><button id="resetAnalysis">Reset analysis</button>';$('meters').after(analysisHealth);$('resetAnalysis').onclick=resetAnalysis;document.querySelector('#meters').previousElementSibling.querySelector('span').textContent='stereo · before volume';
function current(){return slots[slot];}
function render(){
 for(const name of ['intensity','smoothing','gain']){$(name).value=current()[name];$(name+'Value').textContent=name==='smoothing'?Math.round(current()[name]*1000)+' ms':current()[name].toFixed(2)+'×';}
 $('accent').checked=current().accent;beatEnabled=current().accent;$('beatEnabled').checked=beatEnabled;
 for(const s of ['A','B']){$('slot'+s).classList.toggle('selected',slot===s);$('slot'+s).setAttribute('aria-pressed',String(slot===s));}
 $('routes').replaceChildren();
 current().routes.forEach((r,index)=>{
 const row=document.createElement('div');row.className='route';const top=document.createElement('div');top.className='route-top';
 const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=r.enabled;enabled.setAttribute('aria-label','Enable '+targets[r.target][2]);enabled.onchange=()=>r.enabled=enabled.checked;
 const source=document.createElement('select');source.setAttribute('aria-label','Audio signal for route '+(index+1));sources.forEach(s=>source.add(new Option(s,s)));source.value=r.source;source.onchange=()=>r.source=source.value;
 const arrow=document.createElement('span');arrow.textContent='→';const target=document.createElement('select');target.setAttribute('aria-label','Fluid parameter for route '+(index+1));Object.entries(targets).forEach(([key,value])=>{if(key===r.target||!current().routes.some(x=>x.target===key))target.add(new Option(value[2],key));});target.value=r.target;target.onchange=()=>{engine?.applyConfig({[r.target]:base[r.target]});r.target=target.value;const [lo,hi]=targets[r.target];r.min=lo;r.max=hi;render();};const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Remove route '+(index+1));remove.onclick=()=>{engine?.applyConfig({[r.target]:base[r.target]});current().routes.splice(index,1);render();};top.append(enabled,source,arrow,target,remove);
 const bottom=document.createElement('div');bottom.className='range-row';for(const key of ['min','max']){const label=document.createElement('label');label.textContent=key==='min'?'Quiet':'Active';const inp=document.createElement('input');inp.type='number';inp.min=targets[r.target][0];inp.max=targets[r.target][1];inp.step=(targets[r.target][1]-targets[r.target][0])/100;inp.value=r[key];inp.setAttribute('aria-label',targets[r.target][2]+' '+label.textContent);inp.onchange=()=>{const n=Number(inp.value);if(!Number.isFinite(n)||n<Number(inp.min)||n>Number(inp.max)){inp.value=r[key];status('Keep mapping values within the allowed bounds. Reversed ranges are supported.');return;}r[key]=n;};label.append(inp);bottom.append(label);}const out=document.createElement('output');out.className='route-live';out.id='route-'+index;bottom.append(out);row.append(top,bottom);$('routes').append(row);
 });$('addRoute').disabled=current().routes.length>=Object.keys(targets).length;
}
for(const name of ['intensity','smoothing','gain'])$(name).oninput=()=>{current()[name]=Number($(name).value);$(name+'Value').textContent=name==='smoothing'?Math.round(current()[name]*1000)+' ms':current()[name].toFixed(2)+'×';};
$('accent').onchange=()=>current().accent=$('accent').checked;
function switchSlot(next){if(engine)engine.applyConfig(Object.fromEntries(Object.keys(targets).map(k=>[k,base[k]])));slot=next;render();}
$('slotA').onclick=()=>switchSlot('A');$('slotB').onclick=()=>switchSlot('B');$('copyAB').onclick=()=>{slots[slot==='A'?'B':'A']=structuredClone(current());status('Copied '+slot+' to '+(slot==='A'?'B':'A')+'. Edit either slot to compare.');};
$('addRoute').onclick=()=>{const target=Object.keys(targets).find(t=>!current().routes.some(r=>r.target===t));if(target){current().routes.push({source:'rms',target,min:targets[target][0],max:targets[target][1],enabled:true});render();}};
$('save').onclick=()=>{try{localStorage.setItem('sleeve-lab-v1',JSON.stringify(slots));status('Both mapping slots saved in this browser.');}catch{status('Browser storage unavailable. Export JSON to keep your mapping.');}};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(current(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sleeve-mapping-'+slot+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('import').onchange=async()=>{try{const file=$('import').files[0];if(!file)return;if(file.size>100000)throw Error('Preset is too large.');const next=validate(JSON.parse(await file.text()));slots[slot]=next;switchSlot(slot);status('Imported mapping into slot '+slot+'.');}catch(e){status(e.message);}$('import').value='';};
$('reset').onclick=()=>{slots[slot]=factory();switchSlot(slot);status('Current mapping reset.');};render();
let albumOffset=0,albumTotal=0,searchVersion=0,albumLoading=false,albumItems=[];
const atlas=new GenreAtlas({host:$('library'),onPick:loadRecord,onFilter:items=>{$('albums').replaceChildren(...items.map(albumCard));}});
async function changeNow(pick){await loadRecord(pick.album,true,pick);}

async function api(path){const r=await fetch(path);const data=await r.json();if(!r.ok)throw Error(data.error||'Library unavailable');return data;}
async function loadRecord(a,autoplay=false,provided=null){
 const token=queueSession.select(a.id);loadVersion=token;
 try{$('libraryStatus').textContent='Loading tracks…';const [list,look]=provided?[provided.list,provided.look]:await Promise.all([api('/api/albums/'+a.id+'/tracks'),api('/api/albums/'+a.id+'/look').catch(()=>({genres:[],moods:[],styles:[],source:'none'}))]);if(!queueSession.accept(token))return;if(!list.length)throw Error('This album has no available tracks.');
 const next=list.map(t=>({...t,albumId:a.id,thumb:a.thumb||t.thumb,genres:look.genres,moods:look.moods||[],styles:look.styles||[],genreSource:look.source,album:a}));
 if(!queueSession.commit(token,next.map(track=>({album:a,track}))))return;
 if(!autoplay)queueSession.pause();
 bindRecord(a,list);tracks=next;trackIndex=-1;curator.setAlbum('plex:'+a.id,a.title+' · '+a.artist,tracks);queue();$('title').textContent=a.title;$('artist').textContent=a.artist;$('album').textContent=list.length+' tracks · Choose Play to begin';$('origin').textContent='PLEX LIBRARY';artwork(a.thumb,[...(look.genres||[]),...(look.styles||[])],look.source);tempoTracker.reset();audio.pause();audio.removeAttribute('src');audio.load();$('play').textContent='Play';if($('library').open)$('library').close();$('queue').hidden=false;nextRoom.start(tracks[0]);status('Album loaded. Choose a track, or Play to start.');if(autoplay&&queueSession.snapshot().playIntent)await playTrack(provided?.index||0);else $('play').focus();
 }catch(e){if(!queueSession.accept(token))return;$('libraryStatus').textContent=e.message;status('Could not load the next record. '+e.message);}
}
const gridObserver=new IntersectionObserver(entries=>{for(const entry of entries){const img=entry.target;const url=img.dataset.art;if(!url)continue;if(entry.isIntersecting){if(!img.getAttribute('src'))img.src=url;}else{artworkBudget.release(url,'grid');img.removeAttribute('src');}}},{root:$('library'),rootMargin:'200px'});
function albumCard(a){const card=document.createElement('button');card.className='albumcard';if(a.thumb){const img=document.createElement('img');const url='/api/art?path='+encodeURIComponent(a.thumb);img.dataset.art=url;img.alt='';img.loading='lazy';img.onload=()=>artworkBudget.retain(url,{width:img.naturalWidth,height:img.naturalHeight,consumer:'grid'});img.onerror=()=>{artworkBudget.release(url,'grid');img.removeAttribute('src');img.className='missing';};card.append(img);gridObserver.observe(img);}else{const missing=document.createElement('div');missing.className='missing';card.append(missing);}const title=document.createElement('strong');title.textContent=a.title;const artist=document.createElement('small');artist.textContent=a.artist;card.append(title,artist);card.onclick=()=>loadRecord(a);return card;}
artworkBudget.subscribe(snap=>{if(snap.usedBytes<=snap.limitBytes&&snap.evicted.length===0)return;for(const img of document.querySelectorAll('#albums img[data-art]')){if(!artworkBudget.has(img.dataset.art)&&img.getAttribute('src')&&artworkBudget.snapshot().currentKey!==img.dataset.art)img.removeAttribute('src');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)artworkBudget.pressure();});
let albumGeneration=0;
async function albums(append=false,refresh=false){
 const section=$('sections').value;if(!section)return;if(append&&(albumLoading||albumOffset>=albumTotal))return;
 if(!append){albumOffset=0;albumItems=[];for(const img of $('albums').querySelectorAll('img'))gridObserver.unobserve(img);$('albums').replaceChildren();}
 const version=++searchVersion;albumLoading=true;$('libraryStatus').textContent=append?'Loading more records…':refresh?'Refreshing records…':'Loading records…';
 try{const data=await api('/api/albums?section='+section+'&start='+albumOffset+'&q='+encodeURIComponent($('search').value)+(refresh&&!append?'&refresh=1':''));if(version!==searchVersion)return;if(data.generation&&albumGeneration&&data.generation<albumGeneration)return;if(data.generation)albumGeneration=data.generation;albumTotal=data.total;albumOffset+=data.items.length;albumItems.push(...data.items);atlas.setAlbums(albumItems);$('libraryStatus').textContent=albumItems.length?'Select a record to load its track list.':'No albums found.';$('pageInfo').textContent=albumItems.length+' of '+albumTotal+' albums';$('loadMoreAlbums').hidden=albumOffset>=albumTotal||!data.items.length;
 }catch(e){if(version===searchVersion)$('libraryStatus').textContent=e.message;}finally{if(version===searchVersion){albumLoading=false;$('loadMoreAlbums').disabled=false;}}
}
$('pagePrev').hidden=true;$('pageNext').hidden=true;
const loadMoreAlbums=document.createElement('button');loadMoreAlbums.id='loadMoreAlbums';loadMoreAlbums.textContent='Load more records';loadMoreAlbums.onclick=()=>albums(true);document.querySelector('.pages').append(loadMoreAlbums);
const albumObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&$('library').open&&albumOffset<albumTotal&&!albumLoading)albums(true);},{root:$('library'),rootMargin:'300px'});albumObserver.observe(document.querySelector('.pages'));
const playHandler=$('play').onclick;$('play').onclick=()=>{if(!audio.src&&tracks.length)return playTrack(0);return playHandler();};
$('libraryBtn').onclick=()=>{$('library').showModal();if(!$('albums').children.length)albums();};$('closeLibrary').onclick=()=>$('library').close();$('searchBtn').onclick=()=>{albumOffset=0;albums();};$('refreshLibrary').onclick=()=>{albumOffset=0;albums(false,true);};$('search').onkeydown=e=>{if(e.key==='Enter'){albumOffset=0;albums();}};$('sections').onchange=()=>{albumOffset=0;albums();};
try{const sections=await api('/api/sections');for(const s of sections)$('sections').add(new Option(s.title,s.id));if(sections.length){status('Plex connected. Choose a record to start.');await albums();}else status('Plex connected, but no music library was found. Open a local audio file.');}catch(e){status(e.message);$('libraryStatus').textContent=e.message;}
let last=performance.now(),lastUI=0,lastPatch=0;
function tick(now){const dt=Math.min(.1,(now-last)/1000);last=now;const p=current();
 if(audio.paused||audio.seeking||now-lastAnalysisAt>250)smoothSignals(signals,silentSignals,dt,p.smoothing,1);
 const patch=mapSignals(p,signals,base);
 const tempo=tempoTracker.read(playback.context?.currentTime||0);if(audio.paused)tempo.confidence=0;
 const response=rhythmResponse({profile:profileKey,...tempo,energy:signals.rms,onset:beatEnabled?signals.onset:0,amount:rhythmEnabled?rhythmAmount:0});
 for(const k of ['vorticity','windStrength','composerStrength'])if(!(k in patch))patch[k]=base[k];
 if(rhythmEnabled){patch.vorticity=clamp((patch.vorticity??base.vorticity)+response.vorticityBoost,0,40);patch.windStrength=clamp((patch.windStrength??base.windStrength)+response.windBoost,0,80);patch.composerStrength=clamp((patch.composerStrength??base.composerStrength)+response.composerBoost,0,80);}
 if(materialSource&&!appearanceTransition&&now-lastPatch>50){const styled=expressiveLook(base,materialSource.palette,materialSource.genres,signals.rms);patch.materials=styled.materials;Object.assign(patch,{noiseScale:styled.motion.noiseScale,composerFine:styled.motion.composerFine,dyeDecay:styled.motion.dyeDecay});if(!current().routes.some(r=>r.target==='contrast'&&r.enabled))patch.contrast=styled.motion.contrast;}
 if(appearanceTransition){const t=clamp((now-appearanceTransition.start)/2400);Object.assign(patch,interpolateLook(appearanceTransition.from,appearanceTransition.to,t*t*(3-2*t)));if(t>=1)appearanceTransition=null;}
if(engine&&!visualPaused&&now-lastPatch>50){try{engine.applyConfig(patch);}catch(e){status('Mapping error: '+e.message);}lastPatch=now;}

 if(now-lastUI>100){const frame=latestFrame,active=!audio.paused&&!audio.seeking&&now-lastAnalysisAt<250;const showDb=x=>!active||!Number.isFinite(x)||x<=-100?'−∞':x.toFixed(1);$('analysisRms').textContent='RMS '+showDb(frame?.rmsDb)+' dBFS';$('analysisPeak').textContent='Peak '+showDb(frame?.peakDb)+' dBFS';$('analysisDetail').textContent=active&&frame?(frame.rmsDb<-65?'Below noise gate':frame.clipFraction>.01?'Frequent full-scale samples':'Headroom '+Math.max(0,-frame.peakDb).toFixed(1)+' dB'):'Waiting for audio';nextRoom.update(tracks[trackIndex],audio.currentTime,audio.duration,tempo.bpm,tempo.confidence);$('tempoReadout').textContent=tempo.bpm&&tempo.confidence>=.35&&!audio.paused?Math.round(tempo.bpm)+' BPM · '+(tempo.confidence>.65?'steady':'estimated'):'Tempo · '+(audio.paused?'waiting':'listening');$('chaosReadout').textContent=rhythmEnabled?'Chaos '+Math.round(response.chaos*100)+'%':'Genre motion off';$('beatLight').style.opacity=String(.15+signals.onset*.85);for(const s of sources){meterNodes[s].fill.style.width=(signals[s]*100)+'%';meterNodes[s].out.textContent=Math.round(signals[s]*100);}p.routes.forEach((r,i)=>{const out=$('route-'+i);if(out)out.textContent=Number(patch[r.target]).toFixed(r.target==='splatForce'?0:2);});const perf=engine?.getPerfSample();if(perf)$('fps').textContent=Math.round(perf.fps)+' FPS · '+perf.simWidth+'×'+perf.simHeight;lastUI=now;}requestAnimationFrame(tick);
}requestAnimationFrame(tick);
// Preserved pages keep their media and visual resources; restoration must not inherit a closed audio route.
window.addEventListener('pagehide',event=>{if(event.persisted)return;atlas.dispose();playback.dispose();engine?.dispose();if(localURL)URL.revokeObjectURL(localURL);});
