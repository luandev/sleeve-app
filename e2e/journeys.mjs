import assert from 'node:assert/strict';
import {setTimeout as hold} from 'node:timers/promises';

// Pauses provide reading time in the video. Only assertions establish readiness.
const text=(p,name)=>p.getByText(name,{exact:true}).first();
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first();
const playing=async p=>p.waitForFunction(()=>window.activeMedia && !window.activeMedia.paused && window.activeMedia.currentTime>0.3);

async function browse(p){
  await button(p,'Explore your albums').click();
  const search=p.getByLabel('Search your music');
  await button(p,'Explore Juniper Relay, 2 albums').waitFor();
  await hold(900);
  await search.fill('Magnetic');
  await hold(650);
  await button(p,'Explore Juniper Relay, 2 albums').click();
  const edition=p.getByRole('button',{name:'Listen to Magnetic Fields by Juniper Relay'}).filter({hasText:'2024'});
  await edition.waitFor();
  assert.equal(await p.evaluate(()=>!!window.activeMedia),false);
  await hold(1100);
  await edition.click();
  await text(p,'Signal Garden').waitFor();
  await playing(p);
  assert.equal(await p.evaluate(()=>new URL(window.activeMedia.currentSrc).pathname),'/api/stream/200');
  await hold(1250);
}

async function credits(p){
  await button(p,'Open sleeve').click();
  await text(p,'Mia North').scrollIntoViewIfNeeded();
  await text(p,'Mia North').waitFor();
  await hold(1700);
  await button(p,'Close sleeve').click();
  await p.waitForFunction(()=>window.activeMedia.currentTime>1 && !window.activeMedia.paused);
  assert.equal(await p.evaluate(()=>new URL(window.activeMedia.currentSrc).pathname),'/api/stream/200');
}

async function playback(p){
  await button(p,'Ⅱ Pause').click();
  await p.waitForFunction(()=>window.activeMedia.paused);
  const seek=p.getByLabel('Playback position');
  await seek.focus();
  const box=await seek.boundingBox();
  await seek.click({position:{x:box.width/3,y:box.height/2}});
  await p.waitForFunction(()=>window.activeMedia.currentTime>8 && window.activeMedia.currentTime<12);
  await hold(750);
  await button(p,'▶ Play').click();
  await playing(p);
  await hold(800);
  await button(p,'Next ›').click();
  await text(p,'Paper Satellites').waitFor();
  await p.waitForFunction(()=>[...window.playedMedia].some(m=>m.currentSrc.endsWith('/201') && !m.paused && m.currentTime>0.3));
}

async function settings(p){
  await button(p,'Settings').click();
  const level=p.getByLabel('Volume').last();
  await level.waitFor();
  const original=await level.inputValue();
  await level.press('Home');
  await hold(850);
  await button(p,'Close').click();
  await button(p,'Settings').click();
  assert.notEqual(await level.inputValue(),original);
  assert.equal(Number(await level.inputValue()),0);
  await hold(700);
  await button(p,'Close').click();
  await playing(p);
}

async function reference(p){
  await p.locator('#libraryBtn').click();
  await p.locator('.albumcard').first().waitFor();
  await hold(1000);
  await p.locator('.albumcard').filter({hasText:'Magnetic Fields'}).nth(1).click();
  await p.locator('#library').waitFor({state:'hidden'});
  await hold(800);
  await p.locator('#play').click();
  await playing(p);
  await p.locator('#notesButton').click();
  await text(p,'Mia North').waitFor();
  await hold(1600);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#recordNotes').isVisible(),false);
  await playing(p);
}

export async function journey(p,origin,name){
  p.setDefaultTimeout(8000);
  // Observe the real media clock, including Expo's detached HTMLAudioElement.
  await p.addInitScript(()=>{
    window.playedMedia=new Set();
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.playedMedia.add(this);window.activeMedia=this;return play.call(this)};
  });
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await hold(700);
  if(name==='reference')return reference(p);
  if(name==='playback'){
    await p.route(origin+'/api/stream/201',async route=>{
      await hold(1800);
      await route.continue().catch(()=>{});
    });
  }
  await browse(p);
  if(name==='playback')await playback(p);
  else if(name==='settings')await settings(p);
  else {
    await credits(p);
    if(name==='context'){
      await p.route(origin+'/api/v1/context/albums',r=>r.fulfill({status:503,body:'{}'}));
      await button(p,'Open sleeve').click();
      await text(p,'Credits unavailable right now.').scrollIntoViewIfNeeded();
      await playing(p);
    }
  }
  await hold(900);
}
