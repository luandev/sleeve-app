import assert from 'node:assert/strict';
import {start} from './library.mjs';
import {launchBrowser} from './launch.mjs';
import {journey} from './journeys.mjs';

const browser = await launchBrowser();
const {urls, stop} = await start();
const problems = [];
const check = (ok, reason) => { if (!ok) problems.push(reason); };

async function verify(width) {
  const p = await browser.newPage({viewport:{width,height:820}, reducedMotion:'reduce', serviceWorkers:'block'});
  await p.route('**/*', r => new URL(r.request().url()).origin === urls.expo ? r.continue() : r.abort());
  const button = name => p.getByRole('button',{name,exact:true});
  const browse = button(width < 600 ? 'Library' : 'Browse records');
  const search = p.getByLabel('Search your music');
  const active = async id => {
    await p.waitForFunction(id => [...window.playedMedia].some(m =>
      m.currentSrc.endsWith('/'+id) && !m.paused && m.currentTime > .2), id, {timeout:7000});
  };
  try {
    await journey(p,urls.expo,'browse',{pace:false});
    await p.getByText(/^After this record:/).first().waitFor();
    for (const name of ['Signal Garden','Paper Satellites','Low Orbit']) {
      const inspect = button('Inspect '+name+', disc 1'+(name === 'Signal Garden' ? ', playing' : ''));
      const play = button('Play '+name+', disc 1');
      const box = await inspect.boundingBox();
      const action = await play.boundingBox();
      const title = await inspect.getByText(name,{exact:true}).boundingBox();
      check(title.width >= 75 && title.height <= 46 && box.x+box.width <= action.x &&
        action.x+action.width <= width && action.width >= 44 && action.height >= 44,
        width+'px: squeezed title or overlapping action for '+name+' '+JSON.stringify(title));
    }
    await button('Inspect Paper Satellites, disc 1').click();
    await p.getByText('Inspecting Paper Satellites',{exact:true}).waitFor();
    await active(200);
    await button('Play Paper Satellites, disc 1').click();
    await active(201);
    await button('Next ›').click();
    await active(202);
    await p.waitForFunction(()=>[...window.playedMedia].some(m=>m.currentSrc.endsWith('/202')&&m.currentTime>3.1));
    await button('‹ Previous').click();
    await active(201);
    await browse.click();
    assert.equal(await search.inputValue(),'Magnetic');
    const artist = button('Explore Juniper Relay, 2 albums');
    const choices = button('Listen to Magnetic Fields by Juniper Relay');
    await search.waitFor();
    check(await choices.count()===2, width+'px: lost expanded artist after selecting a record');
    if (!(await choices.count())) await artist.click();
    await choices.filter({hasText:'2018'}).click();
    await active(100);
    await p.waitForFunction(()=>[...window.playedMedia].filter(m=>!m.paused).length===1);
    await active(100);
    await p.getByText(/2018 · 3 tracks/).waitFor();
    await p.getByLabel('Magnetic Fields cover').waitFor();
    await button('Play Low Orbit (Original), disc 1').click();
    await active(102);
    await button('Next ›').click();
    await p.waitForFunction(()=>[...window.playedMedia].some(m =>
      /\/(300|400|500)$/.test(m.currentSrc) && !m.paused && m.currentTime>.3));
    await p.getByText(/^After this record:/).first().waitFor();
    await button('Next ›').click();
    await p.waitForFunction(()=>[...window.playedMedia].some(m =>
      /\/(301|401|501)$/.test(m.currentSrc) && !m.paused && m.currentTime>.3));
    // A third switch during an overlap must settle on the final selection.
    await button('Next ›').click();
    await button('‹ Previous').click();
    await p.waitForFunction(()=>{
      const sounding=[...window.playedMedia].filter(m=>!m.paused);
      return sounding.length===1 && /\/(301|401|501)$/.test(sounding[0].currentSrc) && sounding[0].currentTime>.3;
    });
    await button('Stop').click();
    await p.waitForFunction(()=>[...window.playedMedia].every(m=>m.paused));
  } finally { await p.close(); }
}

async function verifyLibrary(width) {
  const p = await browser.newPage({viewport:{width,height:790},reducedMotion:'reduce',serviceWorkers:'block'});
  const button = name => p.getByRole('button',{name,exact:true});
  const browse = button('Explore your albums');
  const search = p.getByLabel('Search your music');
  p.setDefaultTimeout(8000);
  await p.route('**/*', async route=>{
    const url = new URL(route.request().url());
    if(url.origin!==urls.expo)return route.abort();
    if(url.pathname!=='/api/albums')return route.continue();
    const response = await route.fetch();
    const page = await response.json();
    if(!url.searchParams.get('q')){
      for(let i=0;i<12;i++)page.items.push({...page.items[0],id:String(80+i),artist:'Zephyr '+i});
      page.total=page.items.length;
    }
    await route.fulfill({response,json:page});
  });
  try {
    await p.goto(urls.expo);
    await browse.click();
    const artist = button('Explore Juniper Relay, 2 albums');
    const choices = button('Listen to Magnetic Fields by Juniper Relay');
    const marker = button('Explore Zephyr 2, 1 albums');
    await artist.waitFor();
    await artist.scrollIntoViewIfNeeded();
    const top = async target => (await target.boundingBox()).y;
    const before = await top(marker);
    await artist.hover();
    assert.equal(await choices.count(),0,'hover must not open an artist');
    await artist.click();
    await choices.first().waitFor();
    assert.ok(Math.abs(await top(marker)-before)<2,'expansion displaced the next row');
    const rect = await artist.boundingBox();
    for(const choice of await choices.all()){
      const box=await choice.boundingBox();
      assert.ok(box.width>0 && box.y>=rect.y && box.y<rect.y+rect.height,'record escaped its tile');
    }
    const count = await p.getByText(/matches ·/).innerText();
    await marker.scrollIntoViewIfNeeded();
    await marker.evaluate(node=>node.scrollIntoView({block:'center'}));
    await p.waitForFunction(()=>document.querySelector('[aria-label="Search your music"]').getBoundingClientRect().y<0);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const offset = await top(search);
    await button('Close').click();
    await browse.click();
    await choices.first().waitFor();
    await p.waitForFunction(y=>Math.abs(document.querySelector('[aria-label="Search your music"]').getBoundingClientRect().y-y)<3,offset);
    assert.equal(await p.getByText(/matches ·/).innerText(),count);
    await search.fill('Magnetic');
    await p.getByText(/2 matches ·/).waitFor();
    await button('Close').click();
    await browse.click();
    assert.equal(await search.inputValue(),'Magnetic');
    await p.getByText(/2 matches ·/).waitFor();
    await p.reload();
    await browse.click();
    assert.equal(await search.inputValue(),'');
    await artist.waitFor();
    assert.equal(await choices.count(),0);
  } finally {await p.close();}
}

try {
  for (const width of [1311,390]) {
    try {await verifyLibrary(width);}
    catch(e){problems.push(width+'px library: '+e.message.slice(0,260)+' '+e.stack.match(/listener-review\.mjs:\d+/g)?.join(' '));}
    try {await verify(width);}
    catch(e){problems.push(width+'px: '+e.message.slice(0,260)+' '+e.stack.match(/listener-review\.mjs:\d+/g)?.join(' '));}
  }
  assert.deepEqual(problems,[]);
  console.log('Listener review passed at compact and desktop widths.');
} finally { stop(); await browser.close(); }
