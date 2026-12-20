import {AudioAnalysis} from './audio-analysis.js';
import {observeMedia,observeVisibility,playbackMeasure} from './playback-measure.js';

// Audible output never enters Web Audio. Analysis is optional and silent.
export class BrowserPlayback {
 constructor(audio,{getVolume,onFrame,onStatus,actions={},scope=window,page=document,platform=navigator,createContext=()=>new AudioContext(),createAnalysis=(...args)=>new AudioAnalysis(...args)}={}){
  Object.assign(this,{audio,getVolume,onFrame,onStatus,scope,page,platform,createContext,createAnalysis});
  this.generation=0;this.bindings=[];this.background=false;
  this.bindings.push(observeMedia(audio,playbackMeasure));
  this.bindings.push(observeVisibility(page,playbackMeasure));
  const bind=(target,event,handler)=>{target.addEventListener(event,handler);this.bindings.push(()=>target.removeEventListener(event,handler));};
  bind(audio,'playing',()=>{this.declarePlayback();void this.startAnalysis();});
  for(const event of ['play','pause','ended','timeupdate','durationchange'])bind(audio,event,()=>this.syncSession());
  bind(page,'visibilitychange',()=>this.lifecycle());
  bind(scope,'pagehide',()=>{this.background=true;this.setVolume(this.getVolume());this.stopAnalysis();});
  bind(scope,'pageshow',()=>this.lifecycle());
  this.actions=actions;
  for(const [action,handler] of Object.entries(actions)){try{platform.mediaSession?.setActionHandler(action,handler);}catch{}}
  this.setVolume(getVolume());
 }
 get hidden(){return this.background||this.page.hidden;}
 declarePlayback(){try{if(this.platform.audioSession)this.platform.audioSession.type='playback';}catch{}}
 setVolume(value){this.audio.volume=Math.max(0,Math.min(1,value));}
 setMetadata(metadata){try{if(this.platform.mediaSession&&globalThis.MediaMetadata)this.platform.mediaSession.metadata=new MediaMetadata(metadata);}catch{}}
 syncSession(){
  const session=this.platform.mediaSession;if(!session)return;
  try{session.playbackState=!this.audio.src?'none':this.audio.paused||this.audio.ended?'paused':'playing';
   if(Number.isFinite(this.audio.duration)&&this.audio.duration>0)session.setPositionState({duration:this.audio.duration,position:Math.max(0,Math.min(this.audio.duration,this.audio.currentTime)),playbackRate:this.audio.playbackRate||1});
  }catch{}
 }
 lifecycle(){
  // Never call play here: a user/OS pause must survive restoration.
  this.background=this.page.hidden;this.setVolume(this.getVolume());this.syncSession();
  if(this.hidden)this.stopAnalysis();
  else if(!this.audio.paused&&!this.audio.ended)void this.startAnalysis();
 }
 resetAnalysis(){this.analysis?.reset();}
 stopAnalysis(){
  this.generation++;this.analysis?.dispose();this.analysis=null;
  this.source?.disconnect();this.source=null;
  const context=this.context;this.context=null;void context?.close().catch(()=>{});
 }
 async startAnalysis(){
  this.stopAnalysis();if(this.hidden||this.audio.paused||this.audio.ended)return;
  const generation=this.generation;let analysis;
  try{
   if(!this.audio.captureStream)throw Error('Live analysis unavailable in this browser; playback remains independent.');
   const stream=this.audio.captureStream();
   if(!stream.getAudioTracks().length)throw Error('Waiting for an audio capture stream; playback remains independent.');
   const context=this.createContext();this.context=context;await context.resume();
   if(generation!==this.generation)return;
   const source=context.createMediaStreamSource(stream);this.source=source;
   analysis=this.createAnalysis(context,source,{onFrame:frame=>{if(generation===this.generation)this.onFrame?.(frame);},onStatus:status=>{if(generation===this.generation)this.onStatus?.(status);}});
   this.analysis=analysis;await analysis.start();
   if(generation!==this.generation)analysis.dispose();
  }catch(error){analysis?.dispose();if(generation===this.generation){this.stopAnalysis();this.onStatus?.(String(error));}}
 }
 dispose(){for(const unbind of this.bindings)unbind();this.stopAnalysis();for(const action of Object.keys(this.actions)){try{this.platform.mediaSession?.setActionHandler(action,null);}catch{}}}
}
