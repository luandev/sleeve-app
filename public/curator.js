import {rgb,fallbackPalette} from './album-look.js';
const hash=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
export const sourceColors=palette=>[...new Set((palette||[]).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>c.toLowerCase()))].slice(0,12);
export function curateTracks(albumKey,tracks,palette,overrides={}){
 const colors=sourceColors(palette);if(!colors.length)colors.push(...fallbackPalette);
 const vivid=colors.filter(c=>{const v=rgb(c);return Math.max(...v)>70&&(Math.max(...v)-Math.min(...v))/Math.max(...v)>.25;});
 const leads=vivid.length?vivid:colors;const offset=hash(albumKey)%leads.length;
 return tracks.map((track,i)=>{
  const id=String(track.id??'local-'+i),seed=hash(albumKey+':'+id),lead=leads[(offset+i)%leads.length];
  const remaining=colors.filter(c=>c!==lead);const accent=remaining[(Math.floor(i/leads.length)+i+seed)%Math.max(1,remaining.length)]||lead;
  const others=remaining.filter(c=>c!==accent);const support=others.length?others[seed%others.length]:accent;
  const last=others.filter(c=>c!==support);const deep=last.length?last[(seed>>>8)%last.length]:lead;
  const saved=overrides[id];const chosen=[lead,accent,support,deep];
  if(saved&&Array.isArray(saved.colors)&&saved.colors.length===4&&saved.colors.every(c=>colors.includes(c)))chosen.splice(0,4,...saved.colors);
  const balance=saved&&Number.isFinite(saved.balance)?Math.max(.35,Math.min(.85,saved.balance)):.48+((hash(albumKey)%31+i*7)%220)/1000;
  return {id,title:track.title,index:i,colors:chosen,balance,custom:!!saved};
 });
}
export function pigmentWeights(balance){return [1,.35+(1-balance)*1.2,.2+(1-balance)*.6,.15+(1-balance)*.4];}

export class PaletteCurator {
 constructor({onChange=()=>{}}={}){
  this.onChange=onChange;this.key='';this.tracks=[];this.source=[];this.rows=[];this.overrides={};this.playing=-1;this.selected=0;this.preview=-1;this.saved={};
  try{const data=JSON.parse(localStorage.getItem('sleeve-curator-v1'));if(data&&typeof data==='object'&&!Array.isArray(data))this.saved=data;}catch{}
  this.dialog=document.createElement('dialog');this.dialog.id='curator';
  this.dialog.innerHTML=`<div class="dialoghead"><div><span class="eyebrow">COVER → ALBUM PALETTE → TRACK IDENTITY → FLUID</span><h2>One cover. A colour story for every track.</h2></div><button id="curatorClose">Close ✕</button></div><p id="curatorAlbum" class="muted"></p><div id="curatorSource" class="curator-source"></div><p class="hint">All pigments come from this cover. Each track gets its own lead, accent, supporting inks and balance. Preview changes only the fluid.</p><div class="curator-tools"><button id="curatorReturn">Follow playing track</button><button id="curatorSave">Save album identities</button><button id="curatorReset">Reset album identities</button></div><p id="curatorStatus" role="status"></p><div class="curator-layout"><div id="curatorTracks"></div><section id="curatorEditor"></section></div>`;
  document.body.append(this.dialog);
  this.el=id=>this.dialog.querySelector('#'+id);
  this.el('curatorClose').onclick=()=>this.dialog.close();
  this.dialog.addEventListener('close',()=>{this.preview=-1;this.onChange();});
  this.el('curatorReturn').onclick=()=>{this.preview=-1;this.selected=Math.max(0,this.playing);this.render();this.onChange();};
  this.el('curatorSave').onclick=()=>{try{this.saved[this.key]=structuredClone(this.overrides);const entries=Object.entries(this.saved).slice(-80);this.saved=Object.fromEntries(entries);localStorage.setItem('sleeve-curator-v1',JSON.stringify(this.saved));this.el('curatorStatus').textContent='Album identities saved in this browser.';}catch{this.el('curatorStatus').textContent='Browser storage is unavailable; edits remain for this session.';}};
  this.el('curatorReset').onclick=()=>{this.overrides={};this.rebuild();this.render();this.onChange();this.el('curatorStatus').textContent='Automatic identities restored. Save to keep this reset.';};
 }
 setAlbum(key,title,tracks){const overrides=this.key===key?this.overrides:this.saved[key];this.key=key;this.title=title;this.tracks=tracks;this.overrides=structuredClone(overrides||{});this.source=[];this.playing=-1;this.selected=0;this.preview=-1;this.rebuild();this.render();this.el('curatorStatus').textContent='';}
 setSource(palette){this.source=sourceColors(palette);this.rebuild();this.render();this.onChange();}
 rebuild(){this.rows=curateTracks(this.key,this.tracks,this.source,this.overrides);}
 follow(index){this.playing=index;this.preview=-1;this.selected=Math.max(0,index);this.render();this.onChange();}
 active(){return this.rows[this.preview>=0?this.preview:Math.max(0,this.playing)];}
 open(){this.render();this.dialog.showModal();}
 edit(colors,balance){const row=this.rows[this.selected];if(!row)return;this.overrides[row.id]={colors:[...colors],balance};this.preview=this.selected;this.rebuild();this.render();this.onChange();this.el('curatorStatus').textContent='Previewing '+row.title+' · audio continues unchanged. Save to keep edits.';}
 render(){
  this.el('curatorAlbum').textContent=this.title||'Choose an album first.';
  const source=this.el('curatorSource');source.replaceChildren();for(const c of this.source){const swatch=document.createElement('span');swatch.style.background=c;swatch.title=c;swatch.setAttribute('aria-label','Cover colour '+c);source.append(swatch);}
  const list=this.el('curatorTracks');list.replaceChildren();
  for(const row of this.rows){const b=document.createElement('button');b.className='curator-track';b.setAttribute('aria-pressed',String(row.index===this.selected));const name=document.createElement('span');name.textContent=String(row.index+1).padStart(2,'0')+'  '+row.title+(row.index===this.playing?' · playing':'');const palette=document.createElement('span');palette.className='mini-palette';for(const c of row.colors){const s=document.createElement('i');s.style.background=c;s.title=c;palette.append(s);}b.append(name,palette);b.onclick=()=>{this.selected=row.index;this.preview=row.index;this.render();this.onChange();this.el('curatorStatus').textContent='Previewing '+row.title+' · audio unchanged.';};list.append(b);}
  const editor=this.el('curatorEditor');editor.replaceChildren();const row=this.rows[this.selected];
  if(!row){editor.textContent='Load an album to curate its tracks.';return;}
  const title=document.createElement('h3');title.textContent=row.title;editor.append(title);
  const note=document.createElement('p');note.className='hint';note.textContent=row.custom?'Your curated identity':'Automatic identity · repeatable for this track';editor.append(note);
  const gradient=document.createElement('div');gradient.className='curator-gradient';gradient.style.background=`linear-gradient(115deg,${row.colors[0]} 0%,${row.colors[0]} ${row.balance*65}%,${row.colors[1]} 65%,${row.colors[2]} 85%,${row.colors[3]} 100%)`;editor.append(gradient);
  const options=this.source.length?this.source:fallbackPalette;
  ['Lead pigment','Accent pigment','Supporting pigment','Deep pigment'].forEach((name,i)=>{const label=document.createElement('label');label.className='curator-field';label.textContent=name;const select=document.createElement('select');select.setAttribute('aria-label',name);for(const c of options)select.add(new Option(c,c));select.value=row.colors[i];select.onchange=()=>{const next=[...row.colors];next[i]=select.value;this.edit(next,row.balance);};label.append(select);editor.append(label);});
  const label=document.createElement('label');label.className='curator-field';label.textContent='Lead emphasis';const slider=document.createElement('input');slider.type='range';slider.min='.35';slider.max='.85';slider.step='.01';slider.value=row.balance;slider.setAttribute('aria-label','Lead emphasis');slider.onchange=()=>this.edit(row.colors,Number(slider.value));label.append(slider);editor.append(label);
  const hint=document.createElement('p');hint.className='hint';hint.textContent='Changing tracks applies its identity automatically. Closing this curator returns the fluid to the playing track. Monochrome covers vary ink emphasis rather than inventing new hues.';editor.append(hint);
 }
}
