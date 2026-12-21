import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createImmersiveSession} from '../src/immersive-session.ts';

test('duplicate exits consume one captured restoration and retain the next entry',()=>{
 const s=createImmersiveSession();const original={opener:'immersive-key',scroll:412,card:'lyrics'};
 assert.equal(s.enter(original),true);assert.equal(s.enter({opener:'wrong'}),false);
 assert.equal(s.exit(),true);assert.equal(s.exit(),false);
 assert.equal(s.takeRestoration(),original);assert.equal(s.takeRestoration(),null);
 assert.equal(s.enter({opener:'new-key'}),true);assert.equal(s.exit(),true);
 assert.deepEqual(s.takeRestoration(),{opener:'new-key'});
});
test('a rapid re-entry invalidates an unconsumed old restoration',()=>{
 const s=createImmersiveSession();s.enter({opener:'old'});s.exit();s.enter({opener:'new'});
 assert.equal(s.takeRestoration(),null);s.exit();assert.deepEqual(s.takeRestoration(),{opener:'new'});
});

import {restoreFocus} from '../src/immersive-access.web.ts';
test('the real web focus adapter falls back for removed, inert and disabled openers',()=>{
 for(const unavailable of ['removed','inert','disabled']){
  const calls=[];
  const opener={isConnected:unavailable!=='removed',closest:()=>unavailable==='inert'?{}:null,matches:()=>unavailable==='disabled',focus:()=>calls.push('opener')};
  const heading={focus:options=>calls.push(['heading',options])};
  restoreFocus({opener},heading);
  assert.deepEqual(calls,[['heading',{preventScroll:true}]],unavailable);
 }
 const calls=[];const opener={isConnected:true,closest:()=>null,matches:()=>false,focus:options=>calls.push(options)};
 restoreFocus({opener},{focus:()=>assert.fail('must restore invoking control')});
 assert.deepEqual(calls,[{preventScroll:true}]);
});
