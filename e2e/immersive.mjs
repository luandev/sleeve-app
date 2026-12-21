import assert from 'node:assert/strict';
import {join} from 'node:path';

export async function immersive(page, {pace=false}={}) {
  const opener=page.getByRole('button',{name:'Immersive',exact:true});
  const exit=page.getByRole('button',{name:'Exit immersive mode',exact:true});
  const chrome=page.getByTestId('room-chrome');
  const scroll=page.getByTestId('room-scroll');
  await page.getByRole('button',{name:'Inspect Paper Satellites, disc 1',exact:true}).click();
  await page.getByText('Inspecting Paper Satellites',{exact:true}).waitFor();
  await scroll.evaluate(node=>{node.scrollTop=40;});
  const offset=await scroll.evaluate(node=>node.scrollTop);
  await page.evaluate(()=>{
    window.immersiveMedia=window.activeMedia;
    window.immersiveCalls={play:0,pause:0};
    for(const name of ['play','pause'])window.activeMedia.addEventListener(name,()=>window.immersiveCalls[name]++);
  });
  for(const action of ['tap','escape','back','accessible']){
    await opener.click();
    await exit.waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="room-chrome"]')].every(node=>node.inert&&getComputedStyle(node).opacity==='0'));
    assert.ok(await chrome.count()>=5,'all chrome regions wrapped');
    assert.equal(await page.getByRole('button',{name:'Settings',exact:true}).count(),0,'chrome absent from accessible traversal');
    const blocked=await chrome.evaluateAll(nodes=>{
      const control=nodes.flatMap(node=>[...node.querySelectorAll('[role="button"]')])[0];
      control?.focus();
      return !document.activeElement?.closest('[data-testid="room-chrome"]');
    });
    assert.equal(blocked,true,'hidden control refuses programmatic focus');
    for(let i=0;i<3;i++){
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>!!document.activeElement?.closest('[data-testid="room-chrome"]')),false,'Tab cannot enter hidden chrome');
    }
    const before=await page.evaluate(()=>window.activeMedia.currentTime);
    await page.waitForFunction(time=>window.activeMedia.currentTime>time+0.3,before);
    if(action==='tap')await page.screenshot({path:join(process.env.PREVIEW_DIR||'dist/preview','immersive-hidden-'+page.viewportSize().width+'.png')});
    if(pace)await page.waitForTimeout(400);
    if(action==='tap')await page.mouse.click(page.viewportSize().width/2,page.viewportSize().height-24);
    else if(action==='escape')await page.keyboard.press('Escape');
    else if(action==='back')await page.keyboard.press('Alt+ArrowLeft');
    else await exit.click();
    await exit.waitFor({state:'detached'});
    assert.equal(await opener.evaluate(node=>document.activeElement===node),true,'invoking focus restored');
    assert.equal(await scroll.evaluate(node=>node.scrollTop),offset,'scroll retained');
    if(action==='tap')await page.screenshot({path:join(process.env.PREVIEW_DIR||'dist/preview','immersive-restored-'+page.viewportSize().width+'.png')});
    await page.getByText('Inspecting Paper Satellites',{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>({same:window.activeMedia===window.immersiveMedia,paused:window.activeMedia.paused,...window.immersiveCalls})),{same:true,paused:false,play:0,pause:0});
  }
  // A preference arriving during the real fade settles every chrome wrapper.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await opener.click();
  await page.waitForTimeout(70);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="room-chrome"]')].every(node=>getComputedStyle(node).opacity==='0'));
  await page.keyboard.press('Escape');
  await exit.waitFor({state:'detached'});
  await page.waitForFunction(()=>[...document.querySelectorAll('[data-testid="room-chrome"]')].every(node=>getComputedStyle(node).opacity==='1'));
  // Removing the opener must restore the room heading, with one focus event.
  await opener.click();
  await exit.waitFor();
  await page.getByRole('button',{name:'Immersive',exact:true,includeHidden:true}).evaluate(node=>node.remove());
  await page.getByTestId('room-heading').evaluate(node=>{window.immersiveFocus=0;node.addEventListener('focus',()=>window.immersiveFocus++);});
  await page.keyboard.press('Escape');
  await exit.waitFor({state:'detached'});
  assert.equal(await page.getByTestId('room-heading').evaluate(node=>document.activeElement===node),true,'removed opener falls back to heading');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>window.immersiveFocus),1,'duplicate exit does not restore focus twice');
  assert.deepEqual(await page.evaluate(()=>window.immersiveCalls),{play:0,pause:0});
}
