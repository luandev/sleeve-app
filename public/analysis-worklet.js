import {StereoAnalysis} from './analysis-core.js';
class SleeveAnalysis extends AudioWorkletProcessor {
 constructor(){super();this.analysis=new StereoAnalysis(sampleRate);this.left=new Float32Array(2048);this.right=new Float32Array(2048);this.windowL=new Float32Array(2048);this.windowR=new Float32Array(2048);this.cursor=0;this.samples=0;this.hop=0;this.generation=0;this.messages=0;
  this.port.onmessage=e=>{if(e.data.type==='reset'){this.analysis.reset();this.left.fill(0);this.right.fill(0);this.samples=this.hop=0;this.generation=e.data.generation;}};
 }
 process(inputs,outputs){const input=inputs[0]||[],output=outputs[0]||[];if(!input.length)return true;
  for(let c=0;c<output.length;c++)output[c].set(input[c]||input[0]);
  const l=input[0],r=input[1]||l;
  for(let i=0;i<l.length;i++){this.left[this.cursor]=l[i];this.right[this.cursor]=r[i];this.cursor=(this.cursor+1)%2048;this.samples++;this.hop++;
   if(this.samples>=2048&&this.hop>=512){this.hop=0;for(let j=0;j<2048;j++){const k=(this.cursor+j)%2048;this.windowL[j]=this.left[k];this.windowR[j]=this.right[k];}const frame=this.analysis.analyse(this.windowL,this.windowR,(currentFrame+i+1)/sampleRate);if(++this.messages%2===0||frame.beat||frame.transient)this.port.postMessage({generation:this.generation,...frame});}
  }return true;
 }
}
registerProcessor('sleeve-analysis',SleeveAnalysis);
