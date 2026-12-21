import {appendFile, rm, mkdir, mkdtemp, stat, copyFile, writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {start} from './library.mjs';
import {journey} from './journeys.mjs';
import {launchBrowser} from './launch.mjs';
import {sanitizeEvidence, sanitizeText} from './sanitize.mjs';
import {designatedOutcome} from './outcome.mjs';

const selected=process.argv.slice(2);
if(!selected.length || selected.some(s=>!['browse','context','settings','playback','reference','immersive','immersive-wide'].includes(s)))throw Error('Invalid scenario');
const dir=resolve(process.env.PREVIEW_DIR||'dist/preview');
await mkdir(dir,{recursive:true});
const scratch=await mkdtemp(join(tmpdir(),'sleeve-video-'));

async function validate(browser,file){
  const bytes=(await stat(file)).size;
  if(bytes<1024||bytes>15*1024*1024)throw Error('Video size out of bounds');
  const page=await browser.newPage();
  try{
    await page.setContent('<input type=file>');
    await page.locator('input').setInputFiles(file);
    await page.evaluate(async()=>{
      const v=document.createElement('video');
      v.muted=true;
      v.src=URL.createObjectURL(document.querySelector('input').files[0]);
      await Promise.race([v.play(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Decode timeout')),4000))]);
      if(!v.videoWidth||!v.videoHeight)throw Error('No frames');
    });
  }finally{await page.close()}
}

const browser=await launchBrowser();
const results=[];
try{
  const {urls,stop}=await start();
  try{
    for(const name of selected){
      const wide=['reference','settings','immersive-wide'].includes(name);
      const viewport=wide?{width:1280,height:800}:{width:430,height:880};
      const origin=wide&&name==='reference'?urls.reference:urls.expo;
      const context=await browser.newContext({viewport,reducedMotion:"reduce",serviceWorkers:'block',recordVideo:{dir:scratch,size:viewport}});
      const outcome={name,viewport,assertions:'failed',recording:'failed'};
      results.push(outcome);
      const p=await context.newPage();
      await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      const video=p.video();
      try{
        await journey(p,origin,name);
        outcome.assertions='passed';
      }catch(error){
        outcome.error=sanitizeText(error.message.slice(0,600));
        console.error(name,outcome.error);
        await p.screenshot({path:join(dir,name+'.png'),timeout:3000}).catch(()=>{});
      }finally{await context.close()}
      try{
        const file=await video.path();
        await validate(browser,file);
        await copyFile(file,join(dir,name+'.webm'));
        outcome.recording='ready';
      }catch(error){console.error(name,sanitizeText(error.message))}
      console.log(outcome);
    }
  }finally{stop()}
}finally{await browser.close();await rm(scratch,{recursive:true,force:true})}
await writeFile(join(dir,'results.json'),JSON.stringify(sanitizeEvidence(results),null,2));
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,
  results.map(r=>'\n- '+r.name+' · assertions '+r.assertions+' · recording '+r.recording).join('')+'\n\n');
process.exitCode=designatedOutcome(results).exitCode;
