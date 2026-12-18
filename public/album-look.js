// Editorial material interpretations, not claims about a genre's physical properties.
export const profiles={
 neutral:{name:'Balanced ink',viscosity:.45,roughness:.55,metallic:.12,sheen:.35,glow:.025},
 metal:{name:'Forged pigment',viscosity:.75,roughness:.38,metallic:.72,sheen:.62,glow:.025},
 rock:{name:'Grain & lacquer',viscosity:.62,roughness:.67,metallic:.25,sheen:.44,glow:.015},
 electronic:{name:'Liquid chrome',viscosity:.28,roughness:.2,metallic:.6,sheen:.8,glow:.13},
 ambient:{name:'Suspended mist',viscosity:.3,roughness:.86,metallic:.02,sheen:.24,glow:.065},
 jazz:{name:'Satin ink',viscosity:.5,roughness:.4,metallic:.18,sheen:.65,glow:.025},
 acoustic:{name:'Watercolour',viscosity:.34,roughness:.92,metallic:0,sheen:.16,glow:0},
 classical:{name:'Pearlescent wash',viscosity:.55,roughness:.3,metallic:.12,sheen:.78,glow:.035},
 soul:{name:'Velvet pigment',viscosity:.67,roughness:.64,metallic:.08,sheen:.48,glow:.03},
 hiphop:{name:'Dense enamel',viscosity:.78,roughness:.44,metallic:.25,sheen:.56,glow:.025},
 pop:{name:'Gloss pigment',viscosity:.38,roughness:.28,metallic:.23,sheen:.76,glow:.075},
 reggae:{name:'Soft resin',viscosity:.6,roughness:.55,metallic:.04,sheen:.46,glow:.02},
 latin:{name:'Layered resin',viscosity:.48,roughness:.42,metallic:.12,sheen:.6,glow:.025}
};
const rules=[['metal',/metal|grindcore|deathcore|hardcore/],['ambient',/ambient|drone|new age/],['acoustic',/folk|acoustic|country|bluegrass|singer.songwriter/],['classical',/classical|orchestral|chamber|opera|baroque/],['jazz',/jazz|bebop|swing/],['hiphop',/hip.?hop|\brap\b|trap/],['soul',/soul|funk|r&b|rhythm.*blues|disco/],['reggae',/reggae|\bdub\b|ska/],['latin',/latin|brazil|brasil|samba|bossa|\bmpb\b|salsa|cumbia|tropical/],['electronic',/electronic|electronica|techno|house|trance|\bidm\b|drum.*bass|breakbeat|synth/],['rock',/rock|punk|grunge|blues/],['pop',/pop/]];
export function genreProfile(genres=[]){
 const tags=genres.filter(x=>typeof x==='string');const matches=rules.map(([key,re])=>({key,tags:tags.filter(t=>re.test(t.toLowerCase()))})).filter(m=>m.tags.length);
 if(!matches.length)return {key:'neutral',...profiles.neutral,label:tags.length?tags.join(' · '):'No genre tags',matched:[]};
 // Blend distinct families. Broad tags contribute less when a more specific family exists.
 const specific=matches.filter(m=>!['rock','pop'].includes(m.key));const chosen=specific.length?specific:matches;
 const fields=['viscosity','roughness','metallic','sheen','glow'];const result={};
 for(const field of fields)result[field]=chosen.reduce((n,m)=>n+profiles[m.key][field],0)/chosen.length;
 return {...result,key:chosen[0].key,name:chosen.map(m=>profiles[m.key].name).join(' + '),label:tags.join(' · '),matched:chosen.flatMap(m=>m.tags)};
}
const byte=n=>Math.max(0,Math.min(255,Math.round(n)));
export const hex=rgb=>'#'+rgb.map(x=>byte(x).toString(16).padStart(2,'0')).join('');
export const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const distance=(a,b)=>a.reduce((v,x,i)=>v+(x-b[i])**2,0);
export const fallbackPalette=['#a8b29c','#415f58','#ccb995','#253c39'];
export function extractPalette(pixels,count=4){
 const bins=new Map();
 for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<128)continue;const c=[pixels[i],pixels[i+1],pixels[i+2]],key=c.map(x=>x>>4).join(',');let bin=bins.get(key);if(!bin){bin={sum:[0,0,0],count:0};bins.set(key,bin);}bin.count++;c.forEach((x,j)=>bin.sum[j]+=x);}
 if(!bins.size)return [...fallbackPalette];
 const points=[...bins.values()].map(b=>({c:b.sum.map(x=>x/b.count),n:b.count})).sort((a,b)=>b.n-a.n);
 // Reserve up to two real, saturated accents before population-based clustering.
 // A minimum coverage rejects isolated noise; brightness keeps brown shadows from
 // winning solely because HSV saturation is high near black. No hue is preferred.
 const total=points.reduce((n,p)=>n+p.n,0);
 const vividness=c=>{const max=Math.max(...c)/255,min=Math.min(...c)/255;return max?((max-min)/max)**2*max**1.5:0;};
 const accents=points.filter(p=>p.n>=Math.max(2,total*.002)&&Math.max(...p.c)>60&&vividness(p.c)>.055).sort((a,b)=>vividness(b.c)*b.n**.35-vividness(a.c)*a.n**.35);
 const anchors=[];
 for(const p of accents){if(anchors.every(c=>distance(p.c,c)>3600)){anchors.push(p.c);if(anchors.length===Math.min(2,count))break;}}
 const centers=anchors.length?anchors.map(c=>[...c]):[[...points[0].c]];
 while(centers.length<Math.min(count,points.length)){let best,score=-1;for(const p of points){const d=Math.min(...centers.map(c=>distance(p.c,c)));const s=d*Math.sqrt(p.n);if(s>score){score=s;best=p.c;}}centers.push([...best]);}
 let populations=[];
 for(let pass=0;pass<8;pass++){const sums=centers.map(()=>[0,0,0]),ns=centers.map(()=>0);for(const p of points){let index=0,d=Infinity;centers.forEach((c,i)=>{const v=distance(p.c,c);if(v<d){index=i;d=v;}});ns[index]+=p.n;p.c.forEach((x,j)=>sums[index][j]+=x*p.n);}centers.forEach((c,i)=>{if(ns[i]&&i>=anchors.length)centers[i]=sums[i].map(x=>x/ns[i]);});populations=ns;}
 // Accents occupy the first (strongest) emitter slots; retain quieter colours too.
 const colors=centers.map((c,i)=>({c,n:populations[i],accent:i<anchors.length})).sort((a,b)=>Number(b.accent)-Number(a.accent)||(a.accent?vividness(b.c)*b.n**.35-vividness(a.c)*a.n**.35:b.n-a.n)).map(x=>hex(x.c));
 // Monochrome artwork stays monochrome; don't invent unrelated accent hues.
 while(colors.length<count){const c=rgb(colors[colors.length%centers.length]);const factor=colors.length%2?.72:1.2;colors.push(hex(c.map(x=>x*factor)));}
 return colors.slice(0,count);
}
export function makeLook(base,palette,genres){
 const profile=genreProfile(genres);const colors=palette?.length?palette:fallbackPalette;
 const materials=Array.from({length:4},(_,i)=>({...base.materials[i%base.materials.length],id:base.materials[i]?.id||'album-pigment-'+i,name:['Dominant ink','Countercolour','Accent pigment','Deep pigment'][i],enabled:true,color:colors[i%colors.length],colorB:colors[i%colors.length],viscosity:Math.min(1,profile.viscosity+(i%2?.06:-.04)),roughness:profile.roughness,metallic:profile.metallic,sheen:profile.sheen,glow:profile.glow}));
 const darkest=colors.map(rgb).sort((a,b)=>a.reduce((n,x)=>n+x,0)-b.reduce((n,x)=>n+x,0))[0];
 return {profile,materials,backgroundColor:hex(darkest.map(x=>x*.13)),emitters:base.emitters.map((e,i)=>({...e,materialId:materials[i%4].id}))};
}
export function interpolateLook(from,to,t){const mix=(a,b)=>a+(b-a)*t;const color=(a,b)=>hex(rgb(a).map((x,i)=>mix(x,rgb(b)[i])));return {backgroundColor:color(from.backgroundColor,to.backgroundColor),materials:to.materials.map((m,i)=>{const old=from.materials[i]||m;const next={...m,color:color(old.color,m.color),colorB:color(old.colorB,m.colorB)};for(const k of ['viscosity','roughness','metallic','sheen','glow'])next[k]=mix(old[k],m[k]);return next;})};}
