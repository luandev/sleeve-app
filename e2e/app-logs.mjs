import assert from 'node:assert/strict';
import {start} from './library.mjs';
import {launchBrowser} from './launch.mjs';
import {journey} from './journeys.mjs';

const browser = await launchBrowser();
const {urls, stop} = await start();
try {
  for (const width of [390,1311]) {
    const page = await browser.newPage({viewport:{width,height:820}, reducedMotion:'reduce', serviceWorkers:'block'});
    const click = name => page.getByRole('button',{name,exact:true}).click();
    const text = title => page.getByText(title,{exact:true});
    await page.route('**/*', r => new URL(r.request().url()).origin === urls.expo ? r.continue() : r.abort());
    await journey(page, urls.expo, 'browse', {pace:false});
    await click('Settings');
    await click('App logs');
    await text('Album requested').first().waitFor();
    await click('Clear app logs');
    await page.evaluate(() => {
      const error = new TypeError('private-log-canary');
      window.dispatchEvent(new ErrorEvent('error',{error,lineno:123,colno:7}));
      window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection',
        {promise:Promise.resolve(),reason:new RangeError('private-log-canary')}));
    });
    await text('Unhandled promise rejection').waitFor();
    await page.getByText(/TypeError · line 123, column 7/).waitFor();
    assert.equal(await page.getByText(/private-log-canary/).count(),0);
    await click('Info');
    assert.equal(await text('Unhandled promise rejection').count(),0);
    await click('Error');
    await text('Uncaught JavaScript exception').waitFor();
    await click('Close');
    await click('Settings');
    await click('App logs');
    await text('Unhandled promise rejection').waitFor();
    await click('Clear app logs');
    await text('No app logs yet.').waitFor();
    assert.ok(await page.evaluate(()=>[...window.playedMedia].some(m=>!m.paused && m.currentTime>0)));
    await page.close();
    console.log('App logs passed at '+width+'px');
  }
} finally { stop(); await browser.close(); }
