import assert from 'node:assert/strict';
import {setTimeout as hold} from 'node:timers/promises';
import {faults} from './library.mjs';
import {immersive} from './immersive.mjs';

// Pauses provide reading time in the video. Only assertions establish readiness.
const text=(p,name)=>p.getByText(name,{exact:true}).first();
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const playing=async p=>p.waitForFunction(()=>window.activeMedia && !window.activeMedia.paused && window.activeMedia.currentTime>0.3);
const pause=async (pace,ms)=>{if(pace)await hold(ms);};

async function browse(p,pace){
  await button(p,'Explore your albums').click();
  const search=p.getByLabel('Search your music');
  await button(p,'Explore Juniper Relay, 2 albums').waitFor();
  await pause(pace,900);
  await search.fill('Magnetic');
  await pause(pace,650);
  await button(p,'Explore Juniper Relay, 2 albums').waitFor();
  assert.equal(await p.getByRole('button',{name:'Explore Tidal Lab, 1 album'}).count(),0);
  await button(p,'Close').click();
  await button(p,'Explore your albums').click();
  assert.equal(await search.inputValue(),'Magnetic');
  await button(p,'Explore Juniper Relay, 2 albums').click();
  const edition=p.getByRole('button',{name:'Listen to Magnetic Fields by Juniper Relay'}).filter({hasText:'2024'});
  await edition.waitFor();
  assert.equal(await p.evaluate(()=>!!window.activeMedia),false);
  await pause(pace,1100);
  await edition.click();
  await text(p,'Signal Garden').waitFor();
  await playing(p);
  assert.equal(await p.evaluate(()=>new URL(window.activeMedia.currentSrc).pathname),'/api/stream/200');
  await pause(pace,1250);
}

async function credits(p,pace){
  await button(p,'Open sleeve').click();
  await text(p,'Mia North').scrollIntoViewIfNeeded();
  await text(p,'Mia North').waitFor();
  await pause(pace,1700);
  await button(p,'Close sleeve').click();
  await p.waitForFunction(()=>window.activeMedia.currentTime>1 && !window.activeMedia.paused);
  assert.equal(await p.evaluate(()=>new URL(window.activeMedia.currentSrc).pathname),'/api/stream/200');
}

async function suggestions(p){
  // Release the automatic successor so the three other artists stay eligible.
  await p.getByText(/^After this record:/).first().waitFor();
  await button(p,'Settings').click();
  await p.getByLabel('Keep listening into another album').press('Space');
  await button(p,'Close').click();
  await text(p,'Your next record will appear here.').waitFor();
  await p.waitForFunction(()=>window.activeMedia && window.activeMedia.currentTime<10);
  assert.equal(await p.getByRole('button',{name:'Play now',exact:true}).count(),0);

  await text(p,'Three connections open ten seconds into each track. Your album keeps its order.').waitFor();
  await p.waitForFunction(()=>window.activeMedia.currentTime>=10);
  await text(p,'Wild Atlas').waitFor();
  for(const artist of ['Tidal Lab','Coral Form','Cloud Loom'])await text(p,artist).waitFor();
  assert.equal(await p.getByRole('button',{name:'Play now',exact:true}).count(),3);

}

async function recoverMissing(p,stream){
  faults.missing.add(stream);
  await button(p,'Next ›').click();
  await text(p,'Playback could not start. Press Play to try again.').waitFor();
  faults.missing.delete(stream);
  await button(p,'▶ Play').click();
  await playing(p);
}

async function playback(p,pace){
  await suggestions(p);
  await button(p,'Ⅱ Pause').click();
  await p.waitForFunction(()=>window.activeMedia.paused);
  const seek=p.getByLabel('Playback position');
  await seek.focus();
  const box=await seek.boundingBox();
  await seek.click({position:{x:box.width/3,y:box.height/2}});
  await p.waitForFunction(()=>window.activeMedia.currentTime>8 && window.activeMedia.currentTime<12);
  await pause(pace,750);
  await button(p,'▶ Play').click();
  await playing(p);
  await pause(pace,800);
  faults.missing.add('202');
  await button(p,'Next ›').click();
  await text(p,'Paper Satellites').waitFor();
  await p.waitForFunction(()=>[...window.playedMedia].some(m=>m.currentSrc.endsWith('/201') && !m.paused && m.currentTime>0.3));
  await recoverMissing(p,'202');
  await text(p,'Low Orbit').waitFor();
}

async function settings(p,pace){
  await button(p,'Settings').click();
  const level=p.getByLabel('Volume').last();
  await level.waitFor();
  const original=await level.inputValue();
  await level.press('Home');
  await pause(pace,850);
  await button(p,'Close').click();
  await button(p,'Settings').click();
  assert.notEqual(await level.inputValue(),original);
  assert.equal(Number(await level.inputValue()),0);
  await button(p,'Studio').click();
  const intensity=p.getByLabel('Intensity');
  await intensity.waitFor();
  const approved=await intensity.inputValue();
  await intensity.press('Home');
  await intensity.dispatchEvent('pointerup');
  assert.notEqual(await intensity.inputValue(),approved);
  await button(p,'Reset active mapping').click();
  assert.equal(await intensity.inputValue(),approved);
  await button(p,'Palette').click();
  const balance=p.getByLabel('Lead pigment emphasis');
  const initial=await balance.inputValue();
  await balance.press(Number(initial)>0.5?'Home':'End');
  await balance.dispatchEvent('pointerup');
  assert.notEqual(await balance.inputValue(),initial);
  await button(p,'Restore this track identity').click();
  assert.equal(await balance.inputValue(),initial);
  await pause(pace,700);
  await button(p,'Close').click();
  await playing(p);
}

async function reference(p,pace){
  await p.locator('#libraryBtn').click();
  await p.locator('.albumcard').first().waitFor();
  await pause(pace,1000);
  await p.locator('#search').fill('Magnetic');
  await p.locator('#searchBtn').click();
  await p.locator('.albumcard').filter({hasText:'Magnetic Fields'}).first().waitFor();
  assert.equal(await p.locator('.albumcard').filter({hasText:'Wild Atlas'}).count(),0);
  await p.locator('#closeLibrary').click();
  await p.locator('#libraryBtn').click();
  assert.equal(await p.locator('#search').inputValue(),'Magnetic');
  await p.locator('.albumcard').filter({hasText:'Magnetic Fields'}).nth(1).click();
  await p.locator('#library').waitFor({state:'hidden'});
  await pause(pace,800);
  faults.missing.add('201');
  await p.locator('#play').click();
  await playing(p);
  await p.waitForFunction(()=>document.querySelector('#audio').currentTime>=10);
  await p.locator('#nextRoom').waitFor({state:'visible'});
  const intensity=p.locator('#intensity');
  const approved=await intensity.inputValue();
  await intensity.fill('0.2');
  await intensity.dispatchEvent('input');
  await p.locator('#reset').click();
  assert.equal(await intensity.inputValue(),approved);
  await p.locator('#next').click();
  await p.waitForFunction(()=>document.querySelector('#audio').paused && document.querySelector('#play').textContent==='Play');
  await text(p,'Paused · audio signals settling').waitFor();
  faults.missing.delete('201');
  await p.locator('#previous').click();
  await text(p,'Signal Garden').waitFor();
  await p.locator('#next').click();
  await text(p,'Paper Satellites').waitFor();
  await playing(p);
  await p.locator('#notesButton').click();
  await text(p,'Mia North').waitFor();
  await pause(pace,1600);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#recordNotes').isVisible(),false);
  await playing(p);
}

async function response(p) {
  // Observe the real capture path and renderer acknowledgement, never inject fake features.
  await p.waitForFunction(()=>document.querySelector('iframe[title="Fluid atmosphere"]')
    ?.contentWindow?.receivedSignal && window.fluidResponded);
  await button(p,'Next ›').click();
  await p.waitForFunction(()=>[...window.playedMedia].filter(m=>
    !m.paused && m.volume>0 && m.currentTime>0).length===2);
  // The outgoing element also receives play(), so inspect every observed player.
  await p.waitForFunction(()=>{
    const active=[...window.playedMedia].filter(m=>!m.paused);
    return active.length===1 && active[0].currentSrc.endsWith('/201') && active[0].volume>0;
  });
}

export async function journey(p,origin,name,{pace=true}={}){
  faults.missing.clear();
  faults.timeout.clear();
  p.setDefaultTimeout(15000);
  // Observe the real media clock, including Expo's detached HTMLAudioElement.
  await p.addInitScript(()=>{
    window.playedMedia=new Set();
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.playedMedia.add(this);window.activeMedia=this;return play.call(this)};
  });
  if(name==='response')await p.addInitScript(()=>{
    window.addEventListener('message',event=>{
      if(event.source===parent && event.data?.type==='sleeve:features' && event.data.frame?.signals?.rms>0)
        window.receivedSignal=true;
    });
    window.addEventListener('sleeve:rhythm',()=>{window.fluidResponded=true});
  });
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await pause(pace,700);
  if(name==='reference')return reference(p,pace);
  if(name==='playback'){
    await p.route(origin+'/api/stream/201',async route=>{
      await hold(1800);
      await route.continue().catch(()=>{});
    });
  }
  await browse(p,pace);
  if(name==='response')await response(p);
  else if(name.startsWith('immersive'))await immersive(p,{pace});
  else if(name==='playback')await playback(p,pace);
  else if(name==='settings')await settings(p,pace);
  else {
    await credits(p,pace);
    if(name==='context'){
      await p.route(origin+'/api/v1/context/albums',r=>r.fulfill({status:503,body:'{}'}));
      await button(p,'Open sleeve').click();
      await text(p,'Credits unavailable right now.').scrollIntoViewIfNeeded();
      await playing(p);
    }
  }
  await pause(pace,900);
}
