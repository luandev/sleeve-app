import {StereoAnalysis,sensitivity} from './analysis-core.js';
export class AudioAnalysis {
 constructor(context,source,{onFrame,onStatus}={}){this.context=context;this.source=source;this.onFrame=onFrame||(()=>{});this.onStatus=onStatus||(()=>{});this.generation=0;this.nodes=[];this.output=context.createGain();this.output.gain.value=0;this.nodes.push(this.output);}
 async start(){
  try{if(!this.context.audioWorklet)throw Error('AudioWorklet unavailable');await this.context.audioWorklet.addModule('/analysis-worklet.js');
   this.node=new AudioWorkletNode(this.context,'sleeve-analysis',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
   this.node.port.onmessage=e=>{if(e.data.generation===this.generation)this.onFrame(e.data);};this.node.onprocessorerror=()=>{this.node.port.onmessage=null;try{this.source.disconnect(this.node);this.node.disconnect();}catch{}this.compatibility();};
   // Analysis is a silent side branch; a processor failure cannot mute the music.
   this.source.connect(this.node);this.node.connect(this.output);this.nodes.push(this.node);this.onStatus('Audio-clock stereo · 2048 FFT · '+(512/this.context.sampleRate*1000).toFixed(1)+' ms hop');
  }catch{
   this.compatibility();
  }
  this.output.connect(this.context.destination);
 }
 compatibility(){if(this.timer)return;const upmix=this.context.createGain();upmix.channelCount=2;upmix.channelCountMode='explicit';const split=this.context.createChannelSplitter(2),l=this.context.createAnalyser(),r=this.context.createAnalyser();l.fftSize=r.fftSize=2048;l.smoothingTimeConstant=r.smoothingTimeConstant=0;this.source.connect(upmix);upmix.connect(split);split.connect(l,0);split.connect(r,1);l.connect(this.output);r.connect(this.output);this.nodes.push(upmix,split,l,r);const core=new StereoAnalysis(this.context.sampleRate,2048,1024),left=new Float32Array(2048),right=new Float32Array(2048);this.fallbackCore=core;this.timer=setInterval(()=>{l.getFloatTimeDomainData(left);r.getFloatTimeDomainData(right);this.onFrame(core.analyse(left,right,this.context.currentTime));},1024/this.context.sampleRate*1000);this.onStatus('Compatibility stereo · main-thread sampling (reduced timing precision)');}
 reset(){this.generation++;this.node?.port.postMessage({type:'reset',generation:this.generation});this.fallbackCore?.reset();}
 dispose(){if(this.timer)clearInterval(this.timer);for(const n of this.nodes){try{n.disconnect();}catch{}}if(this.node)this.node.port.onmessage=null;}
}
export function smoothSignals(previous,target,dt,smoothing=.22,gain=1){for(const key of Object.keys(previous)){const x=key==='onset'||key==='width'?target[key]||0:sensitivity(target[key]||0,gain);const attack=key==='onset'?.006:Math.min(.035,smoothing*.2),release=key==='onset'?.09:Math.max(.06,smoothing);const tau=x>previous[key]?attack:release;previous[key]+=(x-previous[key])*(1-Math.exp(-Math.max(0,Math.min(.2,dt))/tau));}return previous;}
