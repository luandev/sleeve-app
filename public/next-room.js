import {artworkBudget} from './artwork-budget.js';
const hash=text=>{let n=0;for(const c of String(text))n=(n*31+c.charCodeAt(0))>>>0;return n;};
const normal=s=>String(s||'').toLowerCase();
export function scoreConnection(current,candidate){
 const reasons=[];let score=0;
 if(current.artist&&normal(current.artist)===normal(candidate.artist)){score+=6;reasons.push('Same artist');}
 for(const [key,label,weight] of [['genres','Shared genre',3],['moods','Shared mood',2],['styles','Shared style',2]]){const tags=(current[key]||[]).map(normal);const shared=(candidate[key]||[]).filter(t=>tags.includes(normal(t)));if(shared.length){score+=weight;reasons.push(label+': '+shared[0]);}}
 if(current.bpm&&candidate.bpm){const delta=Math.abs(current.bpm-candidate.bpm);if(delta<=18){score+=Math.max(0,3-delta/6);reasons.push(Math.round(candidate.bpm)+' BPM · '+Math.round(delta)+' apart');}}
 return {score,reasons:reasons.length?reasons:['A different corner of your library']};
}
export function fadeEnvelope(position,duration,seconds){if(!seconds||!Number.isFinite(duration)||duration<=0)return 1;const span=Math.min(seconds,duration/3);return Math.max(0,Math.min(1,position/span,(duration-position)/span));}

export class NextRoom {
 constructor({api,library,onReady=()=>{},onChangeNow=async()=>{}}){
  this.api=api;this.library=library;this.onChangeNow=onChangeNow;this.onReady=onReady;this.key='';this.pending=null;this.version=0;this.fadeSeconds=3;this.measured={};
  try{const data=JSON.parse(localStorage.getItem('sleeve-tempos-v2'));if(data&&typeof data==='object')this.measured=data;}catch{}
  this.panel=document.createElement('section');this.panel.id='nextRoom';this.panel.hidden=true;
  this.panel.innerHTML=`<div class="subhead"><h3>Where next?</h3><span>Optional detours</span></div><p id="nextStatus" class="hint">Keep listening: the album continues unless you choose a detour.</p><div id="nextPicks"></div><div class="next-tools"><button id="keepAlbum">Continue this album</button><label>Track fade<select id="fadeSeconds" aria-label="Track fade"><option value="0">Off</option><option value="2">2 seconds</option><option value="3" selected>3 seconds</option><option value="5">5 seconds</option></select></label></div>`;
  document.querySelector('#queue').before(this.panel);
  this.el=id=>this.panel.querySelector('#'+id);
  this.el('keepAlbum').onclick=()=>{this.pending=null;this.el('nextStatus').textContent='The album will continue. No detour selected.';this.panel.querySelectorAll('#nextPicks .next-queue').forEach(b=>b.setAttribute('aria-pressed','false'));};
  this.el('fadeSeconds').onchange=()=>this.fadeSeconds=Number(this.el('fadeSeconds').value);
 }
 remember(id,bpm,confidence){if(!id||confidence<.65||!Number.isFinite(bpm)||bpm<50||bpm>220)return;const previous=this.measured[id];if(previous&&Math.abs(previous-bpm)<2)return;this.measured[id]=Math.round(bpm);try{const entries=Object.entries(this.measured).slice(-500);this.measured=Object.fromEntries(entries);localStorage.setItem('sleeve-tempos-v2',JSON.stringify(this.measured));}catch{}}
 start(track){this.key=String(track.id||track.local||track.title);this.version++;this.pending=null;this.panel.hidden=true;this.el('nextPicks').replaceChildren();this.el('nextStatus').textContent='The album continues unless you choose a detour.';this.requested=false;}
 take(){const pick=this.pending;this.pending=null;return pick;}
 async prepare(track,bpm=0){
  if(this.requested||track.local)return;this.requested=true;const version=this.version;const library=this.library();
  this.el('nextStatus').textContent='Finding three connections in your library…';
  try{
   let pool=[...library.items];
   if(library.section&&library.total>36){const pages=Math.ceil(library.total/36),start=(hash(this.key)%pages)*36;const extra=await this.api('/api/albums?section='+library.section+'&start='+start);pool.push(...extra.items);}
   const unique=[...new Map(pool.filter(a=>String(a.id)!==String(track.albumId)).map(a=>[String(a.id),a])).values()];
   const current={...track,bpm:this.measured[track.id]||bpm||track.bpm};
   unique.sort((a,b)=>scoreConnection(current,b).score-scoreConnection(current,a).score||(hash(a.id+this.key)%997)-(hash(b.id+this.key)%997));
   const shortlist=unique.slice(0,8);
   const enriched=await Promise.all(shortlist.map(async album=>{try{const look=await this.api('/api/albums/'+album.id+'/look');return {...album,...look};}catch{return album;}}));
   enriched.sort((a,b)=>scoreConnection(current,b).score-scoreConnection(current,a).score);
   const picks=(await Promise.all(enriched.slice(0,3).map(async album=>{try{const list=await this.api('/api/albums/'+album.id+'/tracks');if(!list.length)return null;const ranked=list.map((t,index)=>({...t,bpm:this.measured[t.id]||t.bpm,index})).sort((a,b)=>scoreConnection(current,{...album,...b,genres:album.genres,moods:album.moods,styles:album.styles}).score-scoreConnection(current,{...album,...a,genres:album.genres,moods:album.moods,styles:album.styles}).score);const first=ranked[0];return {album,list,look:{genres:album.genres||[],moods:album.moods||[],styles:album.styles||[],source:album.source||'none'},index:first.index,track:first,...scoreConnection(current,{...album,...first,genres:album.genres,moods:album.moods,styles:album.styles})};}catch{return null;}}))).filter(Boolean);
   if(version!==this.version)return;
   this.el('nextPicks').replaceChildren();
   for(const pick of picks){
    const card=document.createElement('article');card.className='next-pick';if(pick.album.thumb){const image=document.createElement('img');const url='/api/art?path='+encodeURIComponent(pick.album.thumb);image.onload=()=>artworkBudget.retain(url,{width:image.naturalWidth,height:image.naturalHeight,consumer:'next-room'});image.src=url;image.alt='';image.loading='lazy';card.append(image);}
    const text=document.createElement('div');text.className='next-copy';const title=document.createElement('strong');title.textContent=pick.track.title;const artist=document.createElement('small');artist.textContent=pick.album.artist+' · '+pick.album.title;const reason=document.createElement('small');reason.textContent=pick.reasons.join(' · ');text.append(title,artist,reason);
    const controls=document.createElement('div');controls.className='next-actions';const queue=document.createElement('button');queue.className='next-queue';queue.textContent='After this track';queue.setAttribute('aria-pressed','false');queue.setAttribute('aria-label','Play '+pick.track.title+' after this track');queue.onclick=()=>{this.pending=pick;this.panel.querySelectorAll('#nextPicks .next-queue').forEach(b=>b.setAttribute('aria-pressed',String(b===queue)));this.el('nextStatus').textContent='After this track: '+pick.track.title+'. Continue this album cancels the detour.';};
    const now=document.createElement('button');now.className='next-now';now.textContent='Change now';now.setAttribute('aria-label','Change now to '+pick.track.title);now.onclick=async()=>{now.disabled=true;now.textContent='Changing…';try{await this.onChangeNow(pick);}catch{now.disabled=false;now.textContent='Change now';this.el('nextStatus').textContent='Could not change tracks. Your current album continues.';}};
    controls.append(queue,now);text.append(controls);card.append(text);this.el('nextPicks').append(card);
   }
   this.el('nextStatus').textContent=picks.length?'Pick a track to play after this one, or let the album continue.':'No connections available right now. The album will continue.';this.onReady();
  }catch{if(version===this.version)this.el('nextStatus').textContent='Suggestions unavailable. The album will continue.';}
 }
 update(track,position,duration,bpm,confidence){if(!track||!Number.isFinite(duration)||duration<=0)return;this.remember(track.id,bpm,confidence);if(position>=1)this.prepare(track,confidence>=.35?bpm:0);if(position>=10&&!track.local)this.panel.hidden=false;}
}
