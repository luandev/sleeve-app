// Fixed-window stereo analysis. No DOM or renderer dependency.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const dbfs=power=>power>1e-16?10*Math.log10(power):-160;
export const level=power=>{const db=dbfs(power);return db<=-70?0:Math.pow(clamp((db+70)/70),1.6);};
export function sensitivity(value,gain=1){const x=clamp(value),g=Math.sqrt(clamp(gain,.1,5));return x/(x+(1-x)/g)||0;}
const median=values=>{if(!values.length)return 0;const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.floor(sorted.length/2)];};
export class StereoAnalysis {
 constructor(sampleRate=48000,size=2048,hop=512){
  this.rate=sampleRate;this.size=size;this.hop=hop;this.real=new Float64Array(size);this.imag=new Float64Array(size);this.power=new Float64Array(size/2);this.window=new Float64Array(size);this.logIndex=new Int16Array(size/2).fill(-1);this.reverse=new Uint32Array(size);this.cos=new Float64Array(size/2);this.sin=new Float64Array(size/2);let windowPower=0;
  for(let i=0;i<size;i++){this.window[i]=.5-.5*Math.cos(2*Math.PI*i/(size-1));windowPower+=this.window[i]**2;let x=i,r=0;for(let bit=1;bit<size;bit<<=1){r=(r<<1)|(x&1);x>>=1;}this.reverse[i]=r;}
  for(let i=0;i<size/2;i++){this.cos[i]=Math.cos(-2*Math.PI*i/size);this.sin[i]=Math.sin(-2*Math.PI*i/size);const hz=i*sampleRate/size;if(hz>=30&&hz<=14000)this.logIndex[i]=Math.min(31,Math.floor(Math.log(hz/30)/Math.log(14000/30)*32));}
  this.scale=1/(size*windowPower);this.previous=new Float64Array(32);this.reset();
 }
 reset(){this.previous.fill(0);this.history=[];this.prevFlux=0;this.prevPrevFlux=0;this.prevLow=0;this.prevTime=0;this.prevLevel=-160;this.lastTransient=-100;this.lastBeat=-100;this.pulse=0;this.frames=0;this.sequence=0;}
 fft(samples,mean,add){const n=this.size,re=this.real,im=this.imag;for(let i=0;i<n;i++){re[this.reverse[i]]=(samples[i]-mean)*this.window[i];im[this.reverse[i]]=0;}
  for(let span=2;span<=n;span*=2){const half=span/2,step=n/span;for(let start=0;start<n;start+=span)for(let j=0;j<half;j++){const a=start+j,b=a+half,k=j*step,tr=this.cos[k]*re[b]-this.sin[k]*im[b],ti=this.sin[k]*re[b]+this.cos[k]*im[b];re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;}}
  for(let i=1;i<n/2;i++){const p=(re[i]**2+im[i]**2)*this.scale;this.power[i]=add?this.power[i]+p:p;}
 }
 analyse(left,right,endTime){
  const n=this.size,dt=this.hop/this.rate;let meanL=0,meanR=0;for(let i=0;i<n;i++){meanL+=left[i];meanR+=right[i];}meanL/=n;meanR/=n;
  let lp=0,rp=0,cross=0,side=0,peak=0,clip=0;
  for(let i=0;i<n;i++){const l=left[i]-meanL,r=right[i]-meanR;lp+=l*l;rp+=r*r;cross+=l*r;side+=(l-r)**2;peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));if(Math.abs(left[i])>=.999||Math.abs(right[i])>=.999)clip++;}
  const rmsPower=(lp+rp)/(2*n),rmsDb=dbfs(rmsPower);this.fft(left,meanL,false);this.fft(right,meanR,true);
  // Each channel contributes half its one-sided spectrum: anti-phase audio cannot cancel.
  const bands=new Float64Array(32);let bass=0,mids=0,treble=0,weighted=0,total=0;
  for(let i=1;i<n/2;i++){const hz=i*this.rate/n,p=this.power[i];if(hz>=30&&hz<250)bass+=p;else if(hz>=250&&hz<4000)mids+=p;else if(hz>=4000&&hz<=14000)treble+=p;if(hz>=30&&hz<=14000){weighted+=hz*p;total+=p;bands[this.logIndex[i]]+=p;}}
  let flux=0,lowFlux=0;
  for(let i=0;i<32;i++){const value=Math.log1p(bands[i]*1e6),delta=Math.max(0,value-this.previous[i]);this.previous[i]=value;flux+=delta/32;if(i<12)lowFlux+=delta/32;}
  if(rmsDb<-65)flux=lowFlux=0;
  const centerTime=endTime-n/(2*this.rate),baseline=median(this.history),mad=median(this.history.map(x=>Math.abs(x-baseline))),threshold=Math.max(.035,baseline+3*mad+.015);
  const warm=this.frames*dt>.3;const transient=warm&&this.prevLevel>-60&&this.prevFlux>threshold&&this.prevFlux>this.prevPrevFlux&&this.prevFlux>=flux&&centerTime-this.lastTransient>.14;
  let beat=false,strength=0;this.pulse*=Math.exp(-dt/.1);
  if(transient){strength=clamp((this.prevFlux-threshold)/(threshold+.15),.15,1);this.pulse=strength;this.lastTransient=this.prevTime;
   if((this.prevLow>this.prevFlux*.1||strength>.65)&&this.prevTime-this.lastBeat>.24){beat=true;this.lastBeat=this.prevTime;this.sequence++;}}
  this.history.push(flux);if(this.history.length>Math.ceil(.9/dt))this.history.shift();this.prevPrevFlux=this.prevFlux;this.prevFlux=flux;this.prevLow=lowFlux;this.prevTime=centerTime;this.prevLevel=rmsDb;this.frames++;
  const gate=rmsDb>-65,centroid=total>1e-14?weighted/total:0;
  return {time:endTime,eventTime:this.lastBeat,sequence:this.sequence,beat,transient,strength,rmsDb,peakDb:peak>0?20*Math.log10(peak):-160,clipFraction:clip/n,correlation:lp*rp>1e-15?clamp(cross/Math.sqrt(lp*rp),-1,1):1,novelty:flux,threshold,centroid,
   signals:{bass:gate?level(bass):0,mids:gate?level(mids):0,treble:gate?level(treble):0,rms:gate?level(rmsPower):0,onset:gate?this.pulse:0,brightness:gate&&centroid>0?clamp(Math.log2(Math.max(200,centroid)/200)/Math.log2(10000/200)):0,width:gate&&lp+rp>1e-15?clamp(Math.sqrt(side/(2*(lp+rp)))):0},bandDb:{bass:dbfs(bass),mids:dbfs(mids),treble:dbfs(treble)}};
 }
}
