import {approvedA} from './defaults.js';
export const sources=['bass','mids','treble','rms','onset','brightness','width'];
export const targets={vorticity:[0,40,'Vorticity'],windStrength:[0,80,'Wind force'],composerStrength:[0,80,'Composer force'],dyeInject:[0,.5,'Pigment injection'],noiseTime:[0,1,'Flow evolution'],contrast:[.5,2,'Contrast'],splatForce:[0,8000,'Accent force'],wiggleAmount:[0,1,'Wiggle']};
export const factory=()=>structuredClone(approvedA);
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function validate(raw){
 if(!raw||raw.version!==1||!Array.isArray(raw.routes)||raw.routes.length>12)throw Error('Expected a Sleeve mapping preset, version 1 (up to 12 routes).');
 const out={version:1,intensity:clamp(Number(raw.intensity)||0),smoothing:clamp(Number(raw.smoothing)||0,.01,2),gain:clamp(Number(raw.gain)||1,.1,5),accent:!!raw.accent,routes:[]};
 const used=new Set();
 for(const r of raw.routes){if(!sources.includes(r.source)||!targets[r.target]||used.has(r.target)||!Number.isFinite(r.min)||!Number.isFinite(r.max))throw Error('Invalid or duplicate mapping target.');const [lo,hi]=targets[r.target];if(r.min<lo||r.min>hi||r.max<lo||r.max>hi)throw Error('Mapping range out of bounds.');used.add(r.target);out.routes.push({source:r.source,target:r.target,min:r.min,max:r.max,enabled:!!r.enabled});}return out;
}
export function mapSignals(preset,signals,base){const patch={};for(const r of preset.routes){patch[r.target]=r.enabled?r.min+(r.max-r.min)*clamp(signals[r.source]*preset.intensity):base[r.target];}return patch;}
export function spectralFeatures(db,wave,previous,sampleRate,fftSize){
 let bass=0,mids=0,treble=0,bn=0,mn=0,tn=0,weight=0,total=0,flux=0,rms=0;
 for(let i=1;i<db.length;i++){const hz=i*sampleRate/fftSize;const a=clamp((db[i]+85)/65);if(hz>=30&&hz<250){bass+=a;bn++;}else if(hz<4000){mids+=a;mn++;}else if(hz<=14000){treble+=a;tn++;}const mag=Math.pow(10,db[i]/20)||0;weight+=hz*mag;total+=mag;flux+=Math.max(0,a-previous[i]);previous[i]=a;}
 for(const x of wave)rms+=x*x;
 return {bass:bass/Math.max(1,bn),mids:mids/Math.max(1,mn),treble:treble/Math.max(1,tn),rms:clamp(Math.sqrt(rms/wave.length)*3),brightness:total?clamp(weight/total/8000):0,flux:flux/db.length};
}
