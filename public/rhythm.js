import {clamp} from './mapping.js';
// Onset-interval voting: a lightweight live estimate, not an offline beat grid.
export class TempoTracker {
 constructor(){this.reset();}
 reset(){this.events=[];this.bpm=0;this.confidence=0;this.last=0;}
 onset(time){
  if(time-this.last<.2)return;this.last=time;this.events.push(time);this.events=this.events.filter(t=>time-t<18).slice(-40);
  if(this.events.length<5)return;
  const votes=new Map();for(let i=1;i<this.events.length;i++)for(let j=Math.max(0,i-4);j<i;j++){let bpm=60/(this.events[i]-this.events[j]);while(bpm<70)bpm*=2;while(bpm>180)bpm/=2;const bin=Math.round(bpm/2)*2;votes.set(bin,(votes.get(bin)||0)+1/(i-j));}
  let best=0,score=0,total=0;for(const [b,v] of votes){const smooth=v+(votes.get(b-2)||0)*.6+(votes.get(b+2)||0)*.6;total+=v;if(smooth>score){best=b;score=smooth;}}
  this.confidence=clamp(score/Math.max(1,total)*2)*Math.min(1,(this.events.length-3)/8);
  if(this.confidence>.2)this.bpm=this.bpm&&Math.abs(this.bpm-best)<12?this.bpm*.75+best*.25:best;
 }
 read(time){const freshness=clamp(1-Math.max(0,time-this.last-2)/5);return {bpm:this.bpm,confidence:this.confidence*freshness};}
}
export const genreChaos={neutral:.4,metal:.82,rock:.65,electronic:.7,ambient:.12,jazz:.42,acoustic:.23,classical:.32,soul:.4,hiphop:.57,pop:.5,reggae:.3,latin:.48};
export function rhythmResponse({profile='neutral',bpm=0,confidence=0,energy=0,onset=0,amount=1}){
 const character=genreChaos[profile]??.4;
 const tempo=confidence>=.35&&bpm?clamp((bpm-70)/110):.35;
 const chaos=clamp((character*.45+tempo*.2+energy*.35)*amount);
 return {chaos,vorticityBoost:(chaos*8+onset*7)*amount,windBoost:(chaos*8+onset*10)*amount,composerBoost:chaos*9*amount,impulseScale:(.35+chaos*.85)*amount};
}
