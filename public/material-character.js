import {rgb,hex,makeLook} from './album-look.js';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const characters={neutral:{extreme:.25,soft:.45,pastel:.08},metal:{extreme:1,soft:0,pastel:0},rock:{extreme:.65,soft:.15,pastel:.02},electronic:{extreme:.7,soft:.2,pastel:0},ambient:{extreme:0,soft:1,pastel:.22},acoustic:{extreme:0,soft:.9,pastel:.28},classical:{extreme:.15,soft:.75,pastel:.18},jazz:{extreme:.3,soft:.5,pastel:.1},soul:{extreme:.3,soft:.4,pastel:.06},hiphop:{extreme:.6,soft:.15,pastel:.02},pop:{extreme:.45,soft:.35,pastel:.08},reggae:{extreme:.2,soft:.5,pastel:.1},latin:{extreme:.4,soft:.4,pastel:.06}};
function toHsl(color){const c=rgb(color).map(x=>x/255),max=Math.max(...c),min=Math.min(...c),d=max-min,l=(max+min)/2;let h=0;if(d){if(max===c[0])h=((c[1]-c[2])/d)%6;else if(max===c[1])h=(c[2]-c[0])/d+2;else h=(c[0]-c[1])/d+4;h=((h/6)%1+1)%1;}return [h,d?d/(1-Math.abs(2*l-1)):0,l];}
function fromHsl([h,s,l]){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h*6)%2-1)),m=l-c/2;const parts=h<1/6?[c,x,0]:h<2/6?[x,c,0]:h<3/6?[0,c,x]:h<4/6?[0,x,c]:h<5/6?[x,0,c]:[c,0,x];return hex(parts.map(v=>(v+m)*255));}
export function materialPalette(palette,profile,energy=0){const c=characters[profile]||characters.neutral,e=clamp(energy);return palette.map(color=>{let [h,s,l]=toHsl(color);s=clamp(s*(.9+c.extreme*.5-c.soft*.25+e*.15*(1-c.soft)));const wash=c.pastel*(1-e*.25);l=clamp(l+(1-l)*wash,.015,.97);return fromHsl([h,s,l]);});}
export function expressiveLook(base,palette,genres,energy=0){
 const initial=makeLook(base,palette,genres),key=initial.profile.key,c=characters[key]||characters.neutral,e=clamp(energy);
 const look=makeLook(base,materialPalette(palette,key,e),genres);
 const calm=clamp(c.soft*.8+(1-e)*.2*(1-c.extreme));
 look.materials=look.materials.map(m=>({...m,
  viscosity:clamp(key==='metal'?.88:m.viscosity),
  roughness:clamp(key==='metal'?.08+(1-e)*.08:m.roughness+calm*.12),
  metallic:key==='metal'?.82:m.metallic,
  sheen:key==='metal'?.96:clamp(m.sheen-calm*.12),
  glow:clamp(m.glow*(1-calm*.55))}));
 look.motion={noiseScale:3+3.5*c.extreme+e*.6,composerFine:.3+c.extreme*1.1+e*.35,contrast:.9+c.extreme*.5+e*.12,dyeDecay:.04+calm*.045};
 look.description=key==='metal'?'Oily · glossy · saturated':c.soft>=.75?'Soft · cloudlike · pastel':c.extreme>=.6?'Dense · vivid · energetic':'Layered · balanced · responsive';
 return look;
}
